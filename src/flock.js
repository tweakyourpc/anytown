import {position,mapPoint} from './geography.js'

// License plate camera (ALPR) locations from OpenStreetMap, the same volunteer-mapped data
// that is behind deflock.org. Locations (c) OpenStreetMap contributors (ODbL).
// They are asked for in blocks of a tenth of a degree and kept for a week, so a drive
// through town asks only once or twice.
const block=.1,week=7*864e5
export function area(world){
  if(!world.osm||!world.limit)return null
  const {x0,z0,x1,z1}=world.limit,corners=[{x:x0,z:z0},{x:x1,z:z1}].map(p=>position(world,p))
  if(corners.some(c=>!c||!Number.isFinite(c.lat)||!Number.isFinite(c.lon)))return null
  const down=v=>(Math.floor(v/block)*block).toFixed(1),up=v=>(Math.ceil(v/block)*block).toFixed(1)
  const lats=corners.map(c=>c.lat),lons=corners.map(c=>c.lon)
  return [down(Math.min(...lats)),down(Math.min(...lons)),up(Math.max(...lats)),up(Math.max(...lons))].join()
}
// The cameras that stand on this piece of the map. Without a mapped direction one looks at its road.
export function cameras(world,rows){
  const {x0,z0,x1,z1}=world.limit,list=[]
  for(const [lat,lon,toward] of rows){
    const p=mapPoint(world,{lat,lon})
    if(p.x<x0||p.x>x1||p.z<z0||p.z>z1)continue
    list.push({type:'flockcam',x:p.x,z:p.z,yaw:toward==null?atRoad(world,p):Math.PI-toward*Math.PI/180})
  }
  return list
}
function atRoad(world,p){
  let best=null,near=Infinity
  for(const {a,b} of world.streets.near(p,30)){
    const dx=b.x-a.x,dz=b.z-a.z,t=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)))
    const x=a.x+dx*t-p.x,z=a.z+dz*t-p.z,d=Math.hypot(x,z)
    if(d<near){near=d;best={x,z}}
  }
  return best?Math.atan2(best.x,best.z):0
}
export async function fetchFlock(world){
  const box=area(world)
  if(!box)return []
  const key='anytown-cameras-'+box
  try{
    const kept=JSON.parse(localStorage.getItem(key))
    if(Date.now()-kept?.t<week)return cameras(world,kept.rows)
  }catch{}
  const r=await fetch('https://overpass-api.de/api/interpreter',{
    method:'POST',
    body:new URLSearchParams({data:`[out:json][timeout:25];node["surveillance:type"="ALPR"](${box});out body;`}),
  })
  if(!r.ok)throw new Error('overpass '+r.status)
  const rows=((await r.json()).elements||[]).filter(e=>Number.isFinite(e.lat)&&Number.isFinite(e.lon)).map(e=>{
    const toward=parseInt(e.tags?.direction??e.tags?.['camera:direction'],10)
    return [e.lat,e.lon,Number.isFinite(toward)?toward:null]
  })
  try{localStorage.setItem(key,JSON.stringify({t:Date.now(),rows}))}catch{}
  return cameras(world,rows)
}
