// Ask public services what water is at a place. Shared by the browser (on the
// fly) and scripts/water-snapshot.mjs (bundled, offline). No AI, no keys.
//   OSM via Overpass: water areas, waterway lines, falls, weirs, dams, fountains.
//   Wikidata: height, width and discharge for falls the OSM data links to.
//   USGS 3DEP: bare-earth heights, US only (lidar water surfaces are flattened).
import {seamark} from './maps.js'
const overpass=['https://overpass-api.de/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass.private.coffee/api/interpreter']
const dem='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'
const agent={'User-Agent':'anytown-water/0.2'}
const round=v=>Math.round(v*1e6)/1e6
const ll=p=>[round(p.lat),round(p.lon)]
const FT=.3048
// Wikidata unit items: metre, foot, centimetre, cubic metre per second, cubic foot per second.
const units={Q11573:1,Q3710:FT,Q174728:.01,Q794261:1,Q1137675:FT**3}

export function box(lat,lon,radius){
  const dLat=radius/111132,dLon=radius/(111320*Math.cos(lat*Math.PI/180))
  return {south:lat-dLat,west:lon-dLon,north:lat+dLat,east:lon+dLon}
}
function query({south,west,north,east},streets){
  const b=[south,west,north,east].map(v=>v.toFixed(6)).join(',')
  return `[out:json][timeout:60];(
    node["seamark:type"~"^(buoy|beacon)_"](${b});
    nwr["natural"="water"](${b});way["natural"="coastline"](${b});nwr["waterway"](${b});nwr["natural"="waterfall"](${b});
    nwr["amenity"="fountain"](${b});nwr["landuse"="reservoir"](${b});nwr["leisure"="swimming_pool"]["access"!="private"](${b});
    ${streets?`way["highway"](${b});way["building"](${b});node["highway"="traffic_signals"](${b});`:''}
  );out tags geom;`
}
// Join a multipolygon's member ways into closed rings by matching ends.
function rings(members){
  const open=members.filter(m=>m.geometry?.length>1).map(m=>m.geometry.slice()),out=[]
  const same=(a,b)=>Math.abs(a.lat-b.lat)<1e-7&&Math.abs(a.lon-b.lon)<1e-7
  while(open.length){
    let ring=open.shift(),grew=true
    while(!same(ring[0],ring.at(-1))&&grew){
      grew=false
      for(let i=0;i<open.length;i++){
        const w=open[i]
        if(same(ring.at(-1),w[0]))ring=ring.concat(w.slice(1))
        else if(same(ring.at(-1),w.at(-1)))ring=ring.concat(w.slice(0,-1).reverse())
        else continue
        open.splice(i,1);grew=true;break
      }
    }
    if(ring.length>3)out.push(ring)
  }
  return out
}
const number=v=>{
  const m=/^\s*(\d+(?:\.\d+)?)\s*(m|ft|')?/.exec(String(v??''))
  return m?+m[1]*(m[2]&&m[2]!=='m'?FT:1):null
}
const still=t=>t.natural==='water'||t.landuse==='reservoir'||t.leisure==='swimming_pool'||t.amenity==='fountain'||t.waterway==='riverbank'
function areaClass(t){
  if(t.amenity==='fountain')return 'fountain'
  if(t.leisure==='swimming_pool')return 'pool'
  if(t.waterway==='riverbank')return 'river'
  return t.water||(t.landuse==='reservoir'?'reservoir':'lake')
}

export function parseWater(data){
  const lines=[],areas=[],points=[],streets=[],coast=[],marks=[]
  for(const e of data.elements||[]){
    const t=e.tags||{},name=t.name||''
    if(t['seamark:type']){
      const mark=seamark(e)
      if(mark)marks.push(mark)
    }
    if(t.highway||t.building){if(e.type!=='relation')streets.push(e);continue}
    // OSM coastlines run with the land on the left and the sea on the right.
    if(t.natural==='coastline'){if(e.geometry?.length>1)coast.push(e.geometry.map(ll));continue}
    const fall=t.waterway==='waterfall'||t.natural==='waterfall'
    const feature={name,wikidata:t.wikidata,height:number(t.height),width:number(t.width)}
    if(e.type==='node'){
      if(fall||['weir','dam','rapids','lock_gate'].includes(t.waterway)||t.amenity==='fountain')
        points.push({...feature,kind:fall?'waterfall':t.waterway||'fountain',p:ll(e)})
      continue
    }
    const geom=e.type==='way'?[e.geometry]:rings(e.members?.filter(m=>m.role!=='inner')||[])
    const holes=e.type==='relation'?rings(e.members?.filter(m=>m.role==='inner')||[]).map(r=>r.map(ll)):[]
    for(const g of geom){
      if(!g||g.length<2)continue
      const closed=g.length>3&&g[0].lat===g.at(-1).lat&&g[0].lon===g.at(-1).lon
      if(fall||['weir','dam'].includes(t.waterway)){
        // A mapped crest line (Horseshoe Falls) or a dam outline.
        points.push({...feature,kind:fall?'waterfall':t.waterway,line:g.map(ll)})
      }else if(still(t)||closed&&(t.natural==='water'||t.waterway==='riverbank')){
        if(closed||e.type==='relation')areas.push({...feature,kind:areaClass(t),ring:g.map(ll),holes})
      }else if(t.waterway&&t.tunnel!=='yes'&&t.tunnel!=='culvert'){
        lines.push({...feature,kind:t.waterway,intermittent:t.intermittent==='yes',p:g.map(ll)})
      }
    }
  }
  return {lines,areas,points,streets,coast,marks}
}

async function facts(ids,get){
  const out={}
  for(const id of [...new Set(ids)].filter(id=>/^Q\d+$/.test(id)).slice(0,12)){
    try{
      const res=await get(`https://www.wikidata.org/wiki/Special:EntityData/${id}.json`)
      const claims=Object.values((await res.json()).entities)[0].claims
      const read=p=>{
        for(const s of claims[p]||[]){
          const v=s.mainsnak?.datavalue?.value,u=units[v?.unit?.split('/').pop()]
          if(v?.amount&&u)return +v.amount*u
        }
        return null
      }
      out[id]={height:read('P2048'),width:read('P2049'),discharge:read('P2225')}
    }catch{ /* facts are optional */ }
  }
  return out
}

// Raw little-endian float32 rows, north first. NaN where 3DEP has no data.
export async function terrain(b,step,get){
  const metresX=(b.east-b.west)*111320*Math.cos((b.north+b.south)*Math.PI/360),metresZ=(b.north-b.south)*111132
  const w=Math.min(2000,Math.round(metresX/step)),h=Math.min(2000,Math.round(metresZ/step))
  // The service times out on big exports: ask in tiles of at most 256 pixels.
  const dLon=(b.east-b.west)/w,dLat=(b.north-b.south)/h,dm=new Array(w*h).fill(null),T=256
  let failed=0,tiles=0
  for(let j0=0;j0<h;j0+=T)for(let i0=0;i0<w;i0+=T){
    const i1=Math.min(w,i0+T),j1=Math.min(h,j0+T),tw=i1-i0,th=j1-j0;tiles++
    const url=dem+'?'+new URLSearchParams({bbox:[b.west+i0*dLon,b.north-j1*dLat,b.west+i1*dLon,b.north-j0*dLat].join(','),bboxSR:4326,imageSR:4326,
      size:tw+','+th,format:'bsq',pixelType:'F32',interpolation:'RSP_BilinearInterpolation',f:'image'})
    let buf=null
    for(let tries=0;tries<4&&!buf;tries++){
      try{const res=await get(url);if(res.ok){const got=await res.arrayBuffer();if(got.byteLength>=tw*th*4)buf=got}}catch{ /* retry */ }
      if(!buf)await new Promise(r=>setTimeout(r,2000*(tries+1)))
    }
    if(!buf){failed++;continue}
    const raw=new Float32Array(buf,0,tw*th)
    for(let j=0;j<th;j++)for(let i=0;i<tw;i++){const v=raw[j*tw+i];dm[(j0+j)*w+i0+i]=Number.isFinite(v)&&v>-500?Math.round(v*10):null}
  }
  if(failed===tiles)throw Error('Elevation service unavailable')
  return {...b,w,h,dm}
}

// NOAA tide predictions for a day, metres above NAVD88 (the USGS height datum).
export async function tides(station,ms,get){
  const day=new Date(ms-86400000).toISOString().slice(0,10).replaceAll('-',''),end=new Date(ms+86400000).toISOString().slice(0,10).replaceAll('-','')
  for(const datum of ['NAVD','MSL']){
    try{
      const url='https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?'+new URLSearchParams({product:'predictions',station,begin_date:day,end_date:end,
        datum,time_zone:'gmt',units:'metric',interval:'6',format:'json',application:'anytown'})
      const data=await (await get(url)).json()
      if(data.predictions?.length)return {station,datum,points:data.predictions.map(p=>[Date.parse(p.t.replace(' ','T')+'Z'),+p.v])}
    }catch{ /* try the next datum */ }
  }
  return null
}
export async function waterSnapshot({lat,lon,radius=500,step=0,streets=false,tideStation=null,opening=Date.now(),fetch:get=(u,o)=>fetch(u,o),progress=()=>{}}){
  const b=box(lat,lon,radius)
  progress('OpenStreetMap water')
  let data=null
  for(let round=0;round<4&&!data;round++)for(const url of overpass){
    if(data)break
    if(round)await new Promise(r=>setTimeout(r,8000*round))
    try{
      const res=await get(url,{method:'POST',headers:{...agent,'Content-Type':'application/x-www-form-urlencoded'},
        body:new URLSearchParams({data:query(b,streets)})})
      if(res.ok){data=await res.json()}
    }catch{ /* busy server: try the next mirror */ }
  }
  if(!data)throw Error('OpenStreetMap water servers are busy')
  const parsed=parseWater(data)
  progress('Wikidata facts')
  const known=await facts(parsed.points.map(p=>p.wikidata),u=>get(u,{headers:agent}))
  for(const p of parsed.points)if(known[p.wikidata])p.facts=known[p.wikidata]
  let grid=null
  if(step){
    progress('USGS elevation')
    try{grid=await terrain(b,step,u=>get(u,{headers:agent}))}catch{grid=null}
  }
  let tide=null
  if(tideStation){progress('NOAA tides');tide=await tides(tideStation,opening,u=>get(u,{headers:agent}))}
  const snapshot={lat,lon,radius,tide,fetched:new Date().toISOString().slice(0,10),
    credit:'Water © OpenStreetMap contributors (ODbL). Facts from Wikidata (CC0). Elevation USGS 3DEP (public domain).',
    marks:parsed.marks,lines:parsed.lines,areas:parsed.areas,points:parsed.points,coast:parsed.coast,terrain:grid}
  if(streets)snapshot.overpass={elements:parsed.streets}
  return snapshot
}
