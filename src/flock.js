import {position,mapPoint} from './geography.js'

// License plate camera (ALPR) locations from OpenStreetMap, the volunteer-mapped data that is
// behind deflock.org. Locations (c) OpenStreetMap contributors (ODbL).
// scripts/cameras.mjs packs them into docs/cameras, one file per degree, so no outside server has to answer.
const home='https://tweakyourpc.github.io/anytown/',tiles=new Map()
export function area(world){
  if(!world.osm||!world.limit)return []
  const {x0,z0,x1,z1}=world.limit,corners=[{x:x0,z:z0},{x:x1,z:z1}].map(p=>position(world,p))
  if(corners.some(c=>!c||!Number.isFinite(c.lat)||!Number.isFinite(c.lon)))return []
  const span=k=>{const v=corners.map(c=>Math.floor(c[k])),low=Math.min(...v);return Array.from({length:Math.max(...v)-low+1},(_,i)=>low+i)}
  return span('lat').flatMap(lat=>span('lon').map(lon=>lat+'_'+lon))
}
// The cameras that stand on this piece of the map. Without a mapped direction one looks at its road.
export function cameras(world,rows){
  const {x0,z0,x1,z1}=world.limit,list=[]
  for(const [lat,lon,toward,id,maker,operator,ways] of rows){
    const p=mapPoint(world,{lat,lon})
    if(p.x<x0||p.x>x1||p.z<z0||p.z>z1)continue
    list.push({type:'flockcam',x:p.x,z:p.z,id,maker,operator,toward,ways,yaw:toward==null?atRoad(world,p):Math.PI-toward*Math.PI/180})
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
// The map writes "246", a range such as "320-5" (its middle counts) or a list for poles with several cameras.
export function directions(text){
  const all=String(text??'').split(';').map(d=>d.match(/^\s*(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*$/)).filter(Boolean)
  if(!all.length)return {toward:null,ways:0}
  const [,a,b]=all[0]
  return {toward:b==null?+a:(+a+((b-a)%360+360)%360/2)%360,ways:all.length}
}
// The page's own site first; a downloaded copy asks the public one. The list says which degrees have cameras.
async function read(name){
  for(const base of globalThis.location?.protocol==='file:'?[home]:['',home]){
    try{const r=await fetch(base+'cameras/'+name+'.json');if(r.ok)return await r.json()}catch{/* The next place may have it. */}
  }
  return null
}
// What could not be read is asked again on the next piece of map.
function once(name){
  if(!tiles.has(name))tiles.set(name,read(name).then(data=>{if(!data)tiles.delete(name);return data}))
  return tiles.get(name)
}
export async function fetchFlock(world){
  const keys=area(world),list=keys.length?await once('list'):null
  const found=await Promise.all(keys.filter(key=>list?.includes(key)).map(once))
  return cameras(world,found.filter(Boolean).flatMap(({names,rows})=>
    rows.map(([lat,lon,toward,id,maker,operator,ways])=>[lat,lon,toward,id,names[maker]||'',names[operator]||'',ways])))
}
// What its card says: the same words for every camera, then what the map knows about this one.
export const plateCard={
  title:'Automated License Plate Reader (ALPR)',
  text:'Street cameras, often solar-powered, that photograph passing vehicles, read license plates, and log time, location, and vehicle details into searchable networks, often shared across jurisdictions without a warrant.',
}
const compass=['north','northeast','east','southeast','south','southwest','west','northwest']
export function plateFacts(c){
  return [c.maker&&'Made by '+c.maker,c.operator&&'Operated by '+c.operator.replace(/([a-z])([A-Z])/g,'$1 $2'),
    c.ways>1?'Looks '+c.ways+' ways':c.toward!=null&&'Faces '+compass[Math.round((c.toward%360+360)%360/45)%8]].filter(Boolean)
}
export function plateLinks(c){
  return [['About these cameras · DeFlock','https://deflock.org'],
    c.id&&['This camera on OpenStreetMap','https://www.openstreetmap.org/node/'+c.id],
    ['How they are mapped','https://wiki.openstreetmap.org/wiki/Tag:surveillance:type%3DALPR']].filter(Boolean)
}
// The camera a click points at. Thin poles get a little more room the farther away they are.
export function cameraAlongRay(list,pos,ray,ground=()=>0){
  let best=null,near=140
  const flat=ray[0]*ray[0]+ray[2]*ray[2]
  if(flat<1e-4)return null
  for(const c of list||[]){
    const t=((c.x-pos.x)*ray[0]+(c.z-pos.z)*ray[2])/flat
    if(t<=0||t>=near)continue
    const room=Math.max(.6,t*.012),y=pos.y+ray[1]*t-ground(c)
    if(Math.hypot(pos.x+ray[0]*t-c.x,pos.z+ray[2]*t-c.z)<=room&&y>-room&&y<5+room){near=t;best=c}
  }
  return best&&{camera:best,t:near}
}
