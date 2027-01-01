import {bounds, clamp, distance, Grid, inside} from './math.js'

export const builtins = {
  tipton:{id:'tipton',name:'Tipton, Iowa',zone:'America/Chicago'},
  washington:{id:'washington',name:'Washington, DC',zone:'America/New_York'}
}

// The date of a map from OpenFreeMap, from the address of its tiles, and the last day whose
// OpenStreetMap edits are in it: the Monday before (right for 8 of 9 maps in 2026, one day off for the other).
export function mapDates(template=''){
  const m=/\/planet\/(\d{4})(\d\d)(\d\d)_/.exec(template)
  if(!m)return null
  const built=new Date(Date.UTC(m[1],m[2]-1,m[3])),edits=new Date(built-((built.getUTCDay()+6)%7||7)*86400000)
  return {built,edits}
}
function check(ok,reason='This map is incomplete or damaged.'){
  if(!ok) throw new Error(reason)
}
function validLocation({lat,lon}) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat)<85 && Math.abs(lon)<=180
}
export function coordinates(text){
  const match=/^\s*(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text)
  if(!match) return null
  const result={lat:Number(match[1]),lon:Number(match[2])}
  check(validLocation(result),'Enter a latitude between −85 and 85 and a longitude between −180 and 180.')
  return result
}

export async function embeddedMap(id){
  const raw=atob(__MAPS__[id])
  const compressed=Uint8Array.from(raw,c=>c.charCodeAt(0))
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
  return readPack(await new Response(stream).arrayBuffer(),builtins[id])
}

export function gravel(tags){
  return ['gravel','fine_gravel','pebblestone','unpaved','compacted'].includes(tags.surface)||
    !tags.surface&&(tags.highway||tags.class)==='track'
}
export function clip(a,b,limit){
  const dx=b.x-a.x, dz=b.z-a.z
  let lo=0,hi=1
  for(const [p,q] of [[-dx,a.x-limit.x0],[dx,limit.x1-a.x],[-dz,a.z-limit.z0],[dz,limit.z1-a.z]]){
    if(p===0 && q<0) return null
    if(p<0) lo=Math.max(lo,q/p)
    if(p>0) hi=Math.min(hi,q/p)
  }
  if(hi<=lo) return null
  const point=t=>({x:a.x+t*dx,z:a.z+t*dz})
  return [point(lo),point(hi)]
}
function addRoad(world,points,road){
  let path
  for(let i=1;i<points.length;i++){
    const segment=clip(points[i-1],points[i],world.limit)
    if(!segment || distance(...segment)<.08) continue
    const [a,b]=segment
    if(!path || distance(path.at(-1),a)>.1){
      path=[a];world.roads.push({...road,points:path})
    }
    path.push(b)
  }
}
function usable(points,limit){
  const box=bounds(points)
  return box.x1>=limit.x0 && box.x0<=limit.x1 && box.z1>=limit.z0 && box.z0<=limit.z1 &&
    box.x1-box.x0<1000 && box.z1-box.z0<1000 && box.x1-box.x0>.2 && box.z1-box.z0>.2
}

function empty(meta,lat,lon,limit){
  check(validLocation({lat,lon}),'Choose a district inside this map.')
  return {...meta,lat,lon,limit,roads:[],buildings:[],signals:[],lots:[],osm:true}
}
function complete(world){
  check(world.roads.length,'No drivable streets here. Try a nearby town center.')
  check(world.roads.length<25000 && world.buildings.length<30000,
    'This district is too dense. Try a smaller extract.')
  return world
}

// OPC1 v1–4. Native north-positive Z becomes south-positive once, at the boundary.
// Large regional packs are windowed while decoding, before building the road graph.
export function readPack(buffer,meta={},focus=null){
  check(buffer.byteLength>=88 && buffer.byteLength<=32*1024*1024,'Choose a .osmcity map under 32 MB.')
  const dv=new DataView(buffer),decoder=new TextDecoder()
  let at=0
  function read(type,width){
    check(at+width<=dv.byteLength)
    const value=dv[type](at,true)
    at+=width
    check(Number.isFinite(value))
    return value
  }
  const byte=()=>read('getUint8',1),u16=()=>read('getUint16',2),u32=()=>read('getUint32',4)
  const f=()=>read('getFloat32',4), d=()=>read('getFloat64',8)
  function name(max){
    const n=u16()
    check(n<=max && at+n<=dv.byteLength)
    const result=decoder.decode(new Uint8Array(buffer,at,n))
    at+=n
    return result.trim()
  }
  check(u32()===0x3143504f,'Select a native OPC1 .osmcity file or Overpass JSON.')
  const v=u32();u32()
  check(v>=1 && v<=4,'Unsupported map version. Use OPC1 versions 1 to 4.')
  const origin={lat:d(),lon:d()},south=d(),west=d(),north=d(),east=d(),ym=d(),xm=d()
  check(validLocation(origin) && ym>10000 && ym<120000 && xm>1000 && xm<120000)
  const {lat,lon}=focus || origin
  const dx=(lon-origin.lon)*xm,dz=(lat-origin.lat)*ym
  const R=Math.max(1500,Math.min(2300,Math.ceil(Math.max((east-west)*xm,(north-south)*ym)/2)))
  const limit={x0:Math.max(-R,(west-lon)*xm),z0:Math.max(-R,(lat-north)*ym),
    x1:Math.min(R,(east-lon)*xm),z1:Math.min(R,(lat-south)*ym)}
  check(limit.x0<=0 && limit.z0<=0 && limit.x1>=0 && limit.z1>=0,'Those coordinates are outside this file.')
  const world=empty(meta,lat,lon,limit)
  const nb=u32(), nr=u32(), ns=u32()
  check(nb<350000 && nr<350000 && ns<100000)
  function point(){
    const x=f()-dx,z=dz-f()
    check(Math.abs(x)<500000 && Math.abs(z)<500000)
    return {x,z}
  }
  function path(min){
    const count=u16()
    check(count>=min && count<=12000)
    const pts=Array.from({length:count},point)
    if(min===3 && pts.length>3 && distance(pts[0],pts.at(-1))<.01) pts.pop()
    return pts
  }
  const byIndex=new Map()
  for(let i=0;i<nb;i++){
    const height=f(),points=path(3)
    if(!usable(points,limit) || points.length>512) continue
    check(height>0 && height<=500)
    const block={height,points,name:'',kind:0,rise:0}
    byIndex.set(i,block)
    world.buildings.push(block)
  }
  for(let i=0;i<nr;i++){
    const kind=byte(),oneway=read('getInt8',1),flags=u16(),width=f(),points=path(2)
    const label=v>=2?name(63):''
    check(width>=1 && width<=80 && Math.abs(oneway)<=1)
    const highway=packKinds[kind]||''
    addRoad(world,points,{kind:/^(motorway|trunk)_link$/.test(highway)?'ramp':highway,oneway,flags,width,name:label})
  }
  for(let i=0;i<ns;i++){
    const p=point(), phase=u32()&255
    if(Math.abs(p.x)<1600 && Math.abs(p.z)<1600) world.signals.push({...p,phase})
  }
  if(v>=3){
    const n=u32();check(n<=50000)
    for(let i=0;i<n;i++){
      const points=path(3)
      if(points.length<=512 && usable(points,limit)) world.lots.push({points})
    }
  }
  if(v>=4){
    check(u32()===nb)
    for(let i=0;i<nb;i++){
      const kind=byte(),roof=byte(),rise=f(),label=name(95)
      const block=byIndex.get(i)
      check(kind<=6 && roof<=1 && rise>=0)
      if(block) Object.assign(block,{kind,rise:roof?Math.min(rise,block.height*.5):0,name:label})
    }
  }
  check(at===dv.byteLength)
  return complete(world)
}

const packKinds=['living_street','motorway','motorway_link','primary','primary_link','residential','secondary',
  'secondary_link','service','tertiary','tertiary_link','trunk','trunk_link','unclassified']
const widths={motorway:16,trunk:14,primary:12,secondary:10,tertiary:8,residential:6,
  living_street:5,unclassified:6,service:4,motorway_link:8,trunk_link:8,primary_link:7,secondary_link:6,tertiary_link:5}
function kindOf(t){
  if(/^(school|college|university|church|civic|hospital|public|government)$/.test(t.building)
    || /^(police|fire_station|post_office|library|school|hospital|community_centre|townhall|place_of_worship)$/.test(t.amenity)) return 5
  if(t.shop || t.office || /^(restaurant|fast_food|bar|cafe|pub|bank|fuel|pharmacy|cinema|theatre)$/.test(t.amenity)
    || /^(retail|commercial|supermarket|hotel)$/.test(t.building)) return 3
  if(/^(house|detached|terrace|cabin|semidetached_house|bungalow)$/.test(t.building)) return 1
  if(/^(apartments|residential|dormitory)$/.test(t.building)) return 2
  if(/^(industrial|warehouse|barn)$/.test(t.building)) return 4
  if(/^(garages?|shed|carport|roof)$/.test(t.building)) return 6
  return 0
}
const label = t=>String(t.name || t['name:en'] || t.brand || '').trim().slice(0,95)
export function seamark(node){
  const {lat,lon,tags}=node
  const type=tags?.['seamark:type']
  if(node.type!=='node'||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return
  if(!/^(buoy|beacon)_(lateral|cardinal|safe_water|isolated_danger|special_purpose|installation|emergency_wreck_marking)$/.test(type))return
  const prefix='seamark:'+type+':'
  const category=tags[prefix+'category']||tags['seamark:category']
  const mark={lat,lon,type,category,colour:tags[prefix+'colour'],shape:tags[prefix+'shape']}
  if(type.endsWith('_special_purpose')&&!category)mark.name=tags['seamark:name']||tags.name
  return mark
}

export function fromOverpass(data,meta){
  check(Array.isArray(data?.elements) && data.elements.length<=150000,
    'Choose a small Overpass JSON extract with way geometry.')
  const coords=data.elements.flatMap(e=>e.geometry?.length?[e.geometry[0]]:[]).filter(validLocation)
  check(coords.length,'This file needs street geometry. Use “out geom” in Overpass.')
  const {lat,lon}=validLocation(meta)?meta:coords[Math.floor(coords.length/2)]
  const limit={x0:-600,z0:-600,x1:600,z1:600}
  const world=empty(meta,lat,lon,limit)
  const convert=p=>({x:(p.lon-lon)*111320*Math.cos(lat*Math.PI/180),z:(lat-p.lat)*111132})
  const index=new Grid(64), occupants=[]
  world.addresses=[]
  world.exitRefs=[]
  world.mileposts=[]
  for(const el of data.elements){
    const t=el.tags || {}
    if(el.type==='node' && validLocation(el)){
      const p=convert(el)
      const mark=seamark(el)
      if(mark)(world.marks??=[]).push(mark)
      if(t.highway==='motorway_junction'&&t.ref)world.exitRefs.push({...p,ref:t.ref})
      if(t.highway==='milestone'){
        const match=/^(\d{1,3}(?:\.\d)?)\s*(mi|miles?)?$/i.exec(String(t.distance??'').trim())
        if(match&&(match[2]||world.country==='United States'))world.mileposts.push({...p,mile:+match[1]})
      }
      if(/^[1-9]\d{0,4}$/.test(t['addr:housenumber']))world.addresses.push({...p,number:String(t['addr:housenumber'])})
      if(t.highway==='traffic_signals') world.signals.push({...p,phase:0})
      if(label(t) && [3,5].includes(kindOf(t))) occupants.push({p,t})
    }
    if(el.type!=='way' || !Array.isArray(el.geometry) || el.geometry.length>12000) continue
    const points=el.geometry.filter(p=>p && validLocation(p)).map(convert)
    if(points.length<2) continue
    if(Object.hasOwn(widths,t.highway) && !['parking_aisle','drive-through'].includes(t.service) && t.tunnel!=='yes'){
      addRoad(world,points,{width:widths[t.highway],gravel:gravel(t),name:label(t),ref:t.ref,
        network:/^I[\s-]?\d/.test(t.ref||'')?'us-interstate':/^US[\s-]?\d/.test(t.ref||'')?'us-highway':'',
        kind:/^(motorway|trunk)_link$/.test(t.highway)?'ramp':t.highway,
        oneway:['yes','1','true'].includes(t.oneway)||t.junction==='roundabout'?1:t.oneway==='-1'?-1:0})
    }
    if(distance(points[0],points.at(-1))<.01) points.pop()
    if(points.length<3 || points.length>512 || !usable(points,limit)) continue
    if(t.building && t.building!=='no'){
      const kind=kindOf(t)
      const pitched=t['roof:shape']!=='flat' && ([1,6].includes(kind) || /gabled|hipped|pyramidal|gambrel/.test(t['roof:shape']))
      const rise=pitched?clamp(parseFloat(t['roof:height']) || (kind===6?.8:1.8),0,18):0
      const h=(parseFloat(t.height) || 0)*(/ft|feet|'/.test(t.height)?.3048:1)
      const height=clamp(h || parseFloat(t['building:levels'])*3.2+rise || [6,5.2,9.6,4.2,6,7,3.4][kind],1,400)
      const block={height,points,kind,rise:Math.min(height/2,rise),name:label(t),wikipedia:t.wikipedia,wikidata:t.wikidata}
      if(kind===1&&/^[1-9]\d{0,4}$/.test(t['addr:housenumber']))block.address=String(t['addr:housenumber'])
      world.buildings.push(block);index.add(block,bounds(points))
    }else if(t.amenity==='parking' && !/underground|multi-storey|rooftop/.test(t.parking)) world.lots.push({points})
  }
  for(const {p,t} of occupants){
    for(const b of index.near(p,0)) if(!b.name && inside(p,b.points)){
      b.name=label(t);b.kind=kindOf(t);b.wikipedia=t.wikipedia;b.wikidata=t.wikidata;break
    }
  }
  return complete(world)
}

