import {position,mapPoint} from './geography.js'

// ALPR (Flock Safety etc.) camera locations from OpenStreetMap — the same
// volunteer-mapped data behind deflock.org — queried by district bounds and
// cached for a week. Locations (c) OpenStreetMap contributors (ODbL).
export async function fetchFlock(world){
  if(!world.osm||!world.limit)return []
  const corners=[[world.limit.x0,world.limit.z0],[world.limit.x1,world.limit.z1]]
    .map(([x,z])=>position(world,{x,z})).filter(c=>c&&Number.isFinite(c.lat))
  if(corners.length<2)return []
  const south=Math.min(...corners.map(c=>c.lat)),north=Math.max(...corners.map(c=>c.lat))
  const west=Math.min(...corners.map(c=>c.lon)),east=Math.max(...corners.map(c=>c.lon))
  const key=`anytown-flock-${south.toFixed(2)},${west.toFixed(2)},${north.toFixed(2)},${east.toFixed(2)}`
  try{
    const raw=localStorage.getItem(key)
    if(raw){const c=JSON.parse(raw);if(Date.now()-c.t<7*864e5)return c.pts}
  }catch{}
  const q=`[out:json][timeout:25];node["surveillance:type"="ALPR"](${south},${west},${north},${east});out body;`
  const r=await fetch('https://overpass-api.de/api/interpreter',{
    method:'POST',
    headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'AnytownUSA/0.1 (open data in game)'},
    body:new URLSearchParams({data:q}),
  })
  if(!r.ok)throw new Error('overpass '+r.status)
  const d=await r.json()
  const pts=[]
  for(const e of d.elements||[]){
    if(!Number.isFinite(e.lat)||!Number.isFinite(e.lon))continue
    const p=mapPoint(world,{lat:e.lat,lon:e.lon})
    if(p.x<world.limit.x0||p.x>world.limit.x1||p.z<world.limit.z0||p.z>world.limit.z1)continue
    const dir=parseInt(e.tags?.direction,10)
    pts.push({x:p.x,z:p.z,yaw:Number.isFinite(dir)?Math.PI-dir*Math.PI/180:null})
  }
  try{localStorage.setItem(key,JSON.stringify({t:Date.now(),pts}))}catch{}
  return pts
}
