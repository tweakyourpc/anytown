import {enrich} from './sarasota.js'
import {politeFetch} from './polite.js'
import {VectorTile} from '@mapbox/vector-tile'
import Pbf from 'pbf'
import {DEG,Grid,bounds,clamp,inside,project} from './math.js'
import {connect} from './junctions.js'
import {clip,gravel} from './maps.js'
import {km,mapPoint,position} from './geography.js'
import {patch,survey} from './heights.js'
import {picture} from './aerial-paint.js'
import {joinRunways} from './runways.js'
import {natural} from './land.js'
import {lead} from './guide.js'
import {fill,flowing,readArea} from './tile-water.js'
import {coverOf} from './wild.js'
import {nationIn} from './nation-of.js'
import {Overture,footprints,merge} from './overture.js'

const memory=new Map(), ttl=14*86400000
// Which map is the newest is asked again after an hour. Its tiles have the date in their address,
// so a new map brings new tiles and an old one keeps the saved ones.
const newest=()=>resource('source','https://tiles.openfreemap.org/planet',true,undefined,3600000)
let db
async function cache(key,value){
  try{
    db??=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('anytown-map',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('tiles').createIndex('time','time')
      req.onerror=()=>reject(req.error)
      req.onsuccess=()=>resolve(req.result)
    })
    const store=db.transaction('tiles',value?'readwrite':'readonly').objectStore('tiles')
    if(value){
      store.put({value,time:Date.now()},key)
      const count=store.count()
      count.onsuccess=()=>{
        let extra=count.result-640
        if(extra<=0)return
        const cursor=store.index('time').openCursor()
        cursor.onsuccess=()=>{
          const item=cursor.result
          if(item&&extra-->0){item.delete();item.continue()}
        }
      }
    }else return await new Promise((resolve,reject)=>{
      const request=store.get(key)
      request.onsuccess=()=>resolve(request.result)
      request.onerror=()=>reject(request.error)
    })
  }catch{ /* Private browser windows may only support memory caching. */ }
}
async function resource(key,url,json=false,headers=undefined,fresh=ttl){
  if(memory.has(key))return memory.get(key)
  const hit=await cache(key)
  let value=hit?.value
  if(!hit||Date.now()-hit.time>fresh){
    try{
      const res=await politeFetch(url,{signal:AbortSignal.timeout(15500),...(headers&&{headers})})
      if(!res.ok && res.status!==204)throw Error('Tile service returned '+res.status)
      if(headers&&res.status!==206)throw Error('The service cannot send parts of a file')
      value=json==='text'?await res.text():json?await res.json():await res.arrayBuffer()
      await cache(key,value)
    }catch(e){if(!hit)throw e}
  }
  if(memory.size>=96)memory.delete(memory.keys().next().value)
  memory.set(key,value)
  return value
}
const widths={motorway:14,trunk:12,primary:10,secondary:9,tertiary:8,minor:6,service:4,track:4,unclassified:6,residential:6}
function decode(buffer,x,y,world){
  if(!buffer.byteLength)return
  const layers=new VectorTile(new Pbf(new Uint8Array(buffer))).layers
  const {scale,ox,oy}=world.projection
  const {limit}=world
  const tile={x0:Math.max(limit.x0,(x-ox)*scale),x1:Math.min(limit.x1,(x+1-ox)*scale),
    z0:Math.max(limit.z0,(y-oy)*scale),z1:Math.min(limit.z1,(y+1-oy)*scale)}
  const names=new Grid(40),refs=new Map()
  const paved=t=>Object.hasOwn(widths,t.class)&&t.brunnel!=='tunnel'&&t.service!=='parking_aisle'
  function visit(id,fn,wanted=id==='transportation'?paved:()=>true){
    const layer=layers[id]
    if(!layer)return
    for(let i=0;i<layer.length;i++){
      const feature=layer.feature(i),t=feature.properties
      if(!wanted(t))continue
      for(const part of feature.loadGeometry()){
        const points=part.map(p=>({x:(x+p.x/feature.extent-ox)*scale,z:(y+p.y/feature.extent-oy)*scale}))
        fn(points,t)
      }
    }
  }
  function visitFeatures(id,fn){
    const layer=layers[id]
    for(let i=0;i<(layer?.length||0);i++){
      const feature=layer.feature(i)
      fn(feature.loadGeometry().map(part=>part.map(p=>({x:(x+p.x/feature.extent-ox)*scale,z:(y+p.y/feature.extent-oy)*scale}))),feature.properties)
    }
  }
  const key=p=>Math.round(p.x)+','+Math.round(p.z)
  visit('transportation_name',(pts,t)=>{
    if(t.subclass==='junction'){
      if(t.class==='motorway'&&t.ref&&pts.length===1)world.exitRefs.push({...pts[0],ref:t.ref})
      return
    }
    if(t.name&&Object.hasOwn(widths,t.class))for(let i=1;i<pts.length;i++)names.add({a:pts[i-1],b:pts[i],name:t.name,kind:t.class},bounds([pts[i-1],pts[i]]))
    if(t.ref&&t.network)for(const p of pts)refs.set(key(p),{ref:t.ref,network:t.network})
  })
  // Names come as lines of their own, cut and simplified in other places than the
  // streets. A piece of street takes the name that runs along it.
  const nameOf=(a,b,kind)=>{
    const mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2},yaw=Math.atan2(b.x-a.x,b.z-a.z)
    let best='',score=5
    for(const n of names.near(mid,5)){
      const d=project(mid,n.a,n.b).d+(n.kind===kind?0:1.5)
      if(d<score&&Math.abs(Math.sin(Math.atan2(n.b.x-n.a.x,n.b.z-n.a.z)-yaw))<.3){score=d;best=n.name}
    }
    return best
  }
  visit('transportation',pts=>{
    const inner=pts.filter(p=>p.x>=tile.x0&&p.x<tile.x1&&p.z>=tile.z0&&p.z<tile.z1)
    if(inner.length>1&&world.aisles.length<4000)world.aisles.push({points:inner})
  },t=>t.service==='parking_aisle'&&t.brunnel!=='tunnel')
  // Trains under the street, for the vents above them.
  visit('transportation',pts=>{
    for(let i=1;i<pts.length&&world.subways.length<20000;i++){
      const edge=clip(pts[i-1],pts[i],tile)
      if(edge)world.subways.push(edge)
    }
  },t=>t.class==='transit'&&t.brunnel==='tunnel'&&!t.service)
  // Open tracks, so a bridge over a railroad keeps its height.
  visit('transportation',(pts,t)=>{
    for(let i=1;i<pts.length&&world.rails.length<20000;i++){
      const edge=clip(pts[i-1],pts[i],tile)
      if(edge)world.rails.push({a:edge[0],b:edge[1],layer:Number(t.layer)||(t.brunnel==='bridge'?1:0)})
    }
  },t=>(t.class==='rail'||t.class==='transit')&&t.brunnel!=='tunnel')
  visit('transportation',(pts,t)=>{
    let path,name
    const big=t.class==='motorway'||t.class==='trunk'
    const kind=big&&Number(t.ramp)===1?'ramp':t.class
    const mark=big?refs.get(key(pts[pts.length>>1]))||refs.get(key(pts[0])):null
    for(let i=1;i<pts.length;i++){
      const edge=clip(pts[i-1],pts[i],tile)
      if(!edge)continue
      const [a,b]=edge
      for(const p of edge){
        if(Math.abs(p.x-tile.x0)<.01||Math.abs(p.x-tile.x1)<.01)p.z=Math.round(p.z/scale*4096)/4096*scale
        if(Math.abs(p.z-tile.z0)<.01||Math.abs(p.z-tile.z1)<.01)p.x=Math.round(p.x/scale*4096)/4096*scale
      }
      if(key(a)===key(b))continue
      const now=t.name||nameOf(pts[i-1],pts[i],t.class)
      if(!path||now!==name||key(path.at(-1))!==key(a)){
        name=now
        path=[a];world.roads.push({points:path,bridge:t.brunnel==='bridge',layer:Number(t.layer)||(t.brunnel==='bridge'?1:0),width:kind==='ramp'?6:widths[t.class],gravel:gravel(t),oneway:Math.sign(Number(t.oneway)||0),name,kind,ref:mark?.ref,network:mark?.network})
      }
      path.push(b)
    }
  })
  // Tunnels are not built, but the streets at both ends stay connected (tunnels.js).
  visit('transportation',(pts,t)=>{
    let part=null
    for(let i=1;i<pts.length&&world.tunnels.length<4000;i++){
      const edge=clip(pts[i-1],pts[i],tile)
      if(!edge){part=null;continue}
      if(!part||key(part.at(-1))!==key(edge[0]))world.tunnels.push({points:part=[edge[0]],width:Number(t.ramp)===1?6:widths[t.class],oneway:Math.sign(Number(t.oneway)||0),kind:t.class,name:t.name||nameOf(pts[i-1],pts[i],t.class)||''})
      part.push(edge[1])
    }
  },t=>t.brunnel==='tunnel'&&Object.hasOwn(widths,t.class)&&!/service|track/.test(t.class))
  visit('building',(points,t)=>{
    if(points.length<4||points.length>513||t.render_min_height>0)return
    points.pop()
    const box=bounds(points)
    if(box.x<tile.x0||box.x>=tile.x1||box.z<tile.z0||box.z>=tile.z1)return
    const width=box.x1-box.x0,depth=box.z1-box.z0
    if(Math.min(width,depth)<1||Math.max(width,depth)>540)return
    const height=clamp(+t.render_height||6,2,400)
    const house=height<=7&&width*depth<290
    world.buildings.push({points,height,kind:house?1:0,rise:house?1.37:0,name:'',plain:!(t.render_height>6)})
  })
  // Forest, rock, sand and grass, as a coarse picture of the district.
  visitFeatures('landcover',(rings,t)=>{
    const c=coverOf(t)
    if(c)for(const a of readArea(rings,t,tile))fill(world.cover,a,k=>{world.cover.data[k]=c})
  })
  // Public lawns, work yards and ground that must stay clear, in priority order.
  function use(rings,t){
    const code=/^(pitch|parking|track|stadium|runway)$/.test(t.class)?3:
      /^(industrial|railway|quarry)$/.test(t.class)?2:/^(park|school|college|university|cemetery|garden)$/.test(t.class)?1:0
    if(!code)return
    const map=world.landuse
    for(const a of readArea(rings,t,tile))fill(map,a,k=>{map.data[k]=Math.max(map.data[k],code)})
  }
  visitFeatures('landuse',use)
  // Airfields: runway and taxiway centre lines with the airport aprons. Stamped into the
  // keep-clear grid so nothing plants on them, and kept to paint the near-ground plan.
  // Widths are the usual built widths; the tiles carry no width of their own.
  visit('aeroway',(pts,t)=>{
    world.airfield??=[]
    if(!/runway|taxiway/.test(t.class)||pts.length<2||world.airfield.length>4000)return
    const width=t.class==='runway'?45:23
    world.airfield.push({points:pts,width,ref:t.ref||''})
    // Trees keep out of the runway safety area (250 ft from the centre line) and the taxiway object-free area.
    const clear=t.class==='runway'?76:40,{x0,z0,cell,w,h,data}=world.landuse,spread=Math.ceil(clear/cell)
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/cell))
      for(let s=0;s<=steps;s++){
        const x=a.x+(b.x-a.x)*s/steps,z=a.z+(b.z-a.z)*s/steps,ci=Math.round((x-x0)/cell),cj=Math.round((z-z0)/cell)
        for(let j=Math.max(0,cj-spread);j<=Math.min(h-1,cj+spread);j++)for(let u=Math.max(0,ci-spread);u<=Math.min(w-1,ci+spread);u++)
          if(Math.hypot(x0+u*cell-x,z0+j*cell-z)<=clear)data[j*w+u]=3
      }
    }
  })
  visitFeatures('aeroway',(rings,t)=>{
    world.aprons??=[]
    // Inside an airport's boundary (the fenced airfield) nothing is planted: no trees or bushes near runways, taxiways or aprons.
    if(t.class==='aerodrome'){
      for(const a of readArea(rings,t,tile)){
        fill(world.landuse,a,k=>{world.landuse.data[k]=3})
        if((world.aerodromes??=[]).length<60)world.aerodromes.push(a.ring)
      }
      return
    }
    if(t.class!=='apron')return
    for(const a of readArea(rings,t,tile)){
      if(world.aprons.length<600)world.aprons.push(a.ring)
      fill(world.landuse,a,k=>{world.landuse.data[k]=Math.max(world.landuse.data[k],3)})
    }
  })
  visitFeatures('park',(rings,t)=>{
    use(rings,t)
    if(t.class!=='national_park'||!t.name||/National/.test(world.park||''))return
    if(readArea(rings,t,tile).some(a=>inside(world.center,a.ring)&&!a.holes.some(h=>inside(world.center,h))))world.park=t.name
  })
  visit('boundary',()=>{world.border=true},t=>Number(t.admin_level)===2&&!Number(t.maritime))
  visitFeatures('water',(rings,t)=>world.wet.areas.push(...readArea(rings,t,tile)))
  visit('waterway',(pts,t)=>{
    let part=null
    for(let i=1;i<pts.length;i++){
      const edge=clip(pts[i-1],pts[i],tile)
      if(!edge){part=null;continue}
      if(!part||key(part.at(-1))!==key(edge[0]))world.wet.lines.push({kind:t.class,name:t.name||'',points:part=[edge[0]]})
      if(key(edge[0])!==key(edge[1]))part.push(edge[1])
    }
  },flowing)
  visit('housenumber',(pts,t)=>{
    const p=pts[0],number=String(t.housenumber||'').match(/^[1-9]\d{0,4}$/)?.[0]
    if(number&&p&&world.addresses.length<40000&&p.x>=tile.x0&&p.x<tile.x1&&p.z>=tile.z0&&p.z<tile.z1)world.addresses.push({...p,number})
  })
  visit('place',(pts,t)=>{
    if(t.name&&['city','town','village','hamlet'].includes(t.class))world.towns.push({...pts[0],name:t.name,size:t.class})
  })
  visit('poi',(pts,t)=>{
    const p=pts[0]
    if(t.name&&t.class!=='parking'&&p&&p.x>=tile.x0&&p.x<tile.x1&&p.z>=tile.z0&&p.z<tile.z1)
      world.pois.push({...p,name:t.name,role:'mapped',trade:t.subclass||t.class,wikipedia:t.wikipedia,wikidata:t.wikidata})
  })
}
// The buildings OpenStreetMap lacks. Optional too: without them the game makes up houses.
const overture=new Overture((key,url,from,length)=>resource(key,url,false,{Range:'bytes='+from+'-'+(from+length-1)}),url=>resource('overture/releases',url,'text'))
async function shapes(world,list){
  const {scale,ox,oy}=world.projection,{limit}=world
  try{
    const parts=await Promise.all(list.map(async([i,j])=>{
      const bytes=await overture.tile(i,j)
      return bytes?footprints(bytes,(u,v)=>({x:(i+u-ox)*scale,z:(j+v-oy)*scale}),{x0:Math.max(limit.x0,(i-ox)*scale),x1:Math.min(limit.x1,(i+1-ox)*scale),
        z0:Math.max(limit.z0,(j-oy)*scale),z1:Math.min(limit.z1,(j+1-oy)*scale)}):[]
    }))
    return parts.flat()
  }catch{return null}
}
// Building use and height from FEMA's USA Structures. Optional: a slow or
// missing answer leaves the map as OpenStreetMap has it.
const fema='https://services2.arcgis.com/FiaPA4ga0iQKduv3/arcgis/rest/services/USA_Structures_View/FeatureServer/0/query?'
async function structures(world){
  const {lat,lon,limit}=world
  if(lat<17||lat>72||lon>-64||lon<-180)return
  const a=position(world,{x:limit.x0,z:limit.z1}),b=position(world,{x:limit.x1,z:limit.z0})
  const box=[a.lon,a.lat,b.lon,b.lat].map(v=>v.toFixed(4)).join(',')
  const page=n=>resource('fema/'+box+'/'+n,fema+new URLSearchParams({geometry:box,geometryType:'esriGeometryEnvelope',inSR:4326,
    outFields:'OCC_CLS,PRIM_OCC,HEIGHT,LATITUDE,LONGITUDE',returnGeometry:false,orderByFields:'OBJECTID',resultOffset:n*2000,resultRecordCount:2000,f:'json'}),true)
  const found=[]
  try{
    for(let n=0;n<10;n+=3){
      const pages=await Promise.all([n,n+1,n+2].map(page))
      for(const {features=[]} of pages)for(const {attributes:t} of features)if(t.LATITUDE)
        found.push({...mapPoint(world,{lat:t.LATITUDE,lon:t.LONGITUDE}),use:(t.OCC_CLS||'')+' '+(t.PRIM_OCC||''),height:t.HEIGHT||0})
      if(pages.some(p=>!p.exceededTransferLimit))break
    }
  }catch{ /* keep what arrived */ }
  world.structures=found
}
// Which of the far country around a district is water, from one coarse map tile.
async function distant(world){
  const {far}=world.land,{scale,ox,oy}=world.projection,zoom=world.wild?11:8,k=2**(14-zoom),wet=new Uint8Array(far.n*far.n),side=(far.n-1)*far.step
  const grid={x0:far.x0,z0:far.z0,cell:far.step,w:far.n,h:far.n,data:new Uint8Array(far.n*far.n)}
  try{
    const jobs=[]
    for(let i=Math.floor((ox+far.x0/scale)/k);i<=Math.floor((ox+(far.x0+side)/scale)/k);i++)
      for(let j=Math.floor((oy+far.z0/scale)/k);j<=Math.floor((oy+(far.z0+side)/scale)/k);j++){
        const url=world.template.replace('{z}',zoom).replace('{x}',i).replace('{y}',j)
        jobs.push(resource(url,url).then(buffer=>{
          const layers=buffer.byteLength?new VectorTile(new Pbf(new Uint8Array(buffer))).layers:{},layer=layers.water,land=layers.landcover
          const tile={x0:(i*k-ox)*scale,x1:((i+1)*k-ox)*scale,z0:(j*k-oy)*scale,z1:((j+1)*k-oy)*scale}
          for(let n=0;n<(layer?.length||0);n++){
            const f=layer.feature(n),rings=f.loadGeometry().map(r=>r.map(p=>({x:((i+p.x/f.extent)*k-ox)*scale,z:((j+p.y/f.extent)*k-oy)*scale})))
            for(const a of readArea(rings,f.properties,tile))fill(grid,a,c=>{wet[c]=1})
          }
          for(let n=0;n<(land?.length||0);n++){
            const f=land.feature(n),c=coverOf(f.properties)
            if(c)for(const a of readArea(f.loadGeometry().map(r=>r.map(p=>({x:((i+p.x/f.extent)*k-ox)*scale,z:((j+p.y/f.extent)*k-oy)*scale}))),f.properties,tile))fill(grid,a,q=>{grid.data[q]=c})
          }
        }))
      }
    await Promise.all(jobs)
    far.wet=wet
    far.cover=grid
  }catch{ /* Keep the regional ground colour. */ }
}
// One zero level per trip, so the ground meets itself when more streets load.
const datums=new Map()
async function land(world){
  try{
    const {projection,limit,center}=world,get=url=>resource(url,url)
    const found=await survey(projection,limit,center,get,undefined,world.wild)
    if(!datums.has(world.id)){
      const home=center.x||center.z?await survey(projection,{x0:0,x1:0,z0:0,z1:0},{x:0,z:0},get):found
      datums.set(world.id,natural({...home,datum:0})(0,0))
    }
    world.land={...found,datum:datums.get(world.id)}
    await distant(world)
  }catch{ /* The town keeps its gentle made-up hills. */ }
}
// Whose country this is. The map draws the borders but does not say what lies between them,
// so that is asked where nobody knows it, near a border, and after a long way.
let home=null
async function nation(world){
  const here=position(world,world.center)
  if(!home&&world.nation&&!world.border)return
  if(!home||world.border||km(home,here)>40){
    const lat=here.lat.toFixed(2),lon=here.lon.toFixed(2)
    try{
      const found=nationIn(await resource('nation/'+lat+','+lon,'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=5&accept-language=en&lat='+lat+'&lon='+lon,true))
      if(found)home={...here,...found}
    }catch{ /* Stay with what the trip began with. */ }
  }
  if(home)Object.assign(world,{country:home.country,nation:home.nation,region:home.region,asked:true})
}
async function stream(meta,center,half){
  const {lat,lon}=meta
  if(Math.abs(lat)>78||Math.abs(lon)>179.8)throw Error('Choose a location away from the polar and date-line boundaries.')
  const scale=40075016.686*Math.cos(lat*DEG)/16384
  const ox=(lon+180)/360*16384,oy=(1-Math.asinh(Math.tan(lat*DEG))/Math.PI)*8192
  const limit={x0:center.x-half,z0:center.z-half,x1:center.x+half,z1:center.z+half}
  const world={...meta,osm:true,projection:{scale,ox,oy},center,limit,roads:[],buildings:[],signals:[],lots:[],aisles:[],tunnels:[],rails:[],subways:[],addresses:[],exitRefs:[],pois:[],towns:[],airfield:[],aprons:[],wet:{areas:[],lines:[]},park:null}
  world.cover={x0:limit.x0,z0:limit.z0,cell:8,w:Math.ceil(2*half/8)+1,h:Math.ceil(2*half/8)+1};world.cover.data=new Uint8Array(world.cover.w*world.cover.h)
  world.landuse={...world.cover,data:new Uint8Array(world.cover.data.length)}
  const source=await newest()
  const template=source.tiles[0]
  if(!template.startsWith('https://tiles.openfreemap.org/'))throw Error('Unknown map source')
  world.template=template
  const list=[]
  for(let i=Math.floor(ox+limit.x0/scale);i<=Math.floor(ox+limit.x1/scale);i++)
    for(let j=Math.floor(oy+limit.z0/scale);j<=Math.floor(oy+limit.z1/scale);j++)list.push([i,j])
  if(list.length>49)throw Error('Try the compact map size at this latitude.')
  const extra=shapes(world,list)
  for(let k=0;k<list.length;k+=4){
    const group=list.slice(k,k+4)
    const bytes=await Promise.all(group.map(([i,j])=>{
      const url=template.replace('{z}',14).replace('{x}',i).replace('{y}',j)
      return resource(url,url)
    }))
    group.forEach(([i,j],n)=>decode(bytes[n],i,j,world))
    globalThis.postMessage({progress:Math.min(k+4,list.length)+' / '+list.length})
  }
  // Runways: the map also outlines each runway as a closed area, which is not a runway of its own.
  // A runway arrives cut into overlapping pieces at tile edges; pieces with one designation that
  // lie along one line become one straight strip, so each threshold gets its bars and number once.
  world.airfield=joinRunways(world.airfield)
  const found=await extra
  if(found?.length){world.found=merge(world,found);world.surveyedAll=true}
  // A visitor center may stand just outside its park.
  if(!center.x&&!center.z)world.park||=meta.park||null
  // Open country: nothing hides the hills, so they are drawn as far as one can see.
  world.wild=world.buildings.length<(world.park?1100:60)
  await Promise.all([enrich(world),structures(world),land(world),nation(world)])
  // The densest cities keep the nearest buildings instead of refusing to load.
  const most=16000
  if(world.buildings.length>most){
    const far=b=>Math.max(Math.abs(b.points[0].x-center.x),Math.abs(b.points[0].z-center.z))
    world.buildings.sort((a,b)=>far(a)-far(b));world.buildings.length=most
  }
  if(world.roads.length>30000)throw Error('Dense district. Choose the compact area.')
  connect(world.roads)
  // Out at sea or in the wild there may be none, once a trip is under way.
  if(!world.roads.length&&!center.x&&!center.z)throw Error('No streets found. Try another location.')
  return world
}
async function around({scale,ox,oy},box,zoom,template){
  const k=2**(14-zoom),count=2**zoom,jobs=[]
  for(let i=Math.floor((ox+box.x0/scale)/k);i<=Math.floor((ox+(box.x0+box.side)/scale)/k);i++)
    for(let j=Math.max(0,Math.floor((oy+box.z0/scale)/k));j<=Math.min(count-1,Math.floor((oy+(box.z0+box.side)/scale)/k));j++){
      const url=template.replace('{z}',zoom).replace('{x}',(i%count+count)%count).replace('{y}',j)
      jobs.push(resource(url,url).then(b=>b.byteLength?{layers:new VectorTile(new Pbf(new Uint8Array(b))).layers,x:(i*k-ox)*scale,z:(j*k-oy)*scale,side:k*scale}:null))
    }
  return (await Promise.all(jobs)).filter(Boolean)
}
// The country from the air: heights and a painted map of one square, from coarse tiles.
async function country({projection,center,half,zoom,heights,n,level,soil,template:known}){
  const {scale,ox,oy}=projection,k=2**(14-zoom),count=2**zoom,box={x0:center.x-half,z0:center.z-half,side:half*2},jobs=[]
  const template=known||(await newest()).tiles[0]
  if(!template.startsWith('https://tiles.openfreemap.org/'))throw Error('Unknown map source')
  for(let i=Math.floor((ox+box.x0/scale)/k);i<=Math.floor((ox+(box.x0+box.side)/scale)/k);i++)
    for(let j=Math.max(0,Math.floor((oy+box.z0/scale)/k));j<=Math.min(count-1,Math.floor((oy+(box.z0+box.side)/scale)/k));j++){
      const url=template.replace('{z}',zoom).replace('{x}',(i%count+count)%count).replace('{y}',j)
      jobs.push(resource(url,url).then(b=>b.byteLength?{layers:new VectorTile(new Pbf(new Uint8Array(b))).layers,x:(i*k-ox)*scale,z:(j*k-oy)*scale,side:k*scale}:null).catch(()=>null))
    }
  const [tiles,ground]=await Promise.all([Promise.all(jobs),patch(projection,box,n,heights,url=>resource(url,url)).catch(()=>null)])
  if(!tiles.some(Boolean))throw Error('No map of the country here.')
  return {level,center,half,n,ground,...picture(tiles.filter(Boolean),box,zoom,([lat,lon])=>({x:((lon+180)/360*16384-ox)*scale,z:((1-Math.asinh(Math.tan(lat*DEG))/Math.PI)*8192-oy)*scale}),soil)}
}
globalThis.onmessage=async({data})=>{
  if(data.guide){
    const {projection,template,from,to}=data.guide
    try{const guide=await lead((box,zoom)=>around(projection,box,zoom,template),from,to);globalThis.postMessage({guide},[guide.far.buffer])}
    catch(e){globalThis.postMessage({error:e.message})}
    return
  }
  if(data.aerial){
    try{const aerial=await country(data.aerial);globalThis.postMessage({aerial},[aerial.paint,aerial.lights])}
    catch(e){globalThis.postMessage({failed:data.aerial.level,error:e.message})}
    return
  }
  try{globalThis.postMessage({world:await stream(data.meta,data.center,data.half)})}
  catch(e){globalThis.postMessage({error:e.message})}
}

