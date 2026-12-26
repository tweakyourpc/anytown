import {distance,inside,project} from './math.js'
import {position,mapPoint} from './geography.js'
import {politeFetch} from './polite.js'

// The map gives house numbers as points without a street. A house belongs to a street
// close by, and on a corner to the one along which its neighbors count in step with it.
const fast=/^(motorway|ramp|trunk|service)$/,reach=70,block=140
function streets(world,p){
  const near=new Map()
  for(const s of world.streets.near(p,reach)){
    if(!s.name||fast.test(s.kind||''))continue
    const d=Math.max(0,project(p,s.a,s.b).d-(s.width||8)/2)
    if(d<reach&&d<(near.get(s.name)??Infinity))near.set(s.name,d)
  }
  return [...near].sort((a,b)=>a[1]-b[1])
}
export function streetOf(world,p,number){
  const own={x:p.x,z:p.z,number,near:streets(world,p)}
  if(own.near.length<2||!number)return own.near[0]?.[0]||''
  const all=[own]
  for(const a of world.addresses||[])
    if(Math.abs(a.x-p.x)<200&&Math.abs(a.z-p.z)<200&&distance(a,p)>.01)all.push({x:a.x,z:a.z,number:+a.number,near:streets(world,a)})
  for(const a of all)a.street=a.near[0]?.[0]
  // Everyone starts on the nearest street, then houses that do not fit in move over.
  for(let round=0;round<3;round++){
    const rows=new Map()
    for(const a of all)if(a.street){if(!rows.has(a.street))rows.set(a.street,[]);rows.get(a.street).push(a)}
    const settled=(round===2?[own]:all).map(a=>{
      let best='',least=Infinity
      for(const [name,d] of a.near){
        const gaps=[]
        for(const o of rows.get(name)||[]){
          const away=distance(o,a)
          // Numbers rise with distance; odd and even are on opposite sides.
          if(o!==a&&away<block)gaps.push(Math.max(0,Math.abs(o.number-a.number)-6-away*.8)+away*.05+((o.number-a.number)%2?3:0))
        }
        gaps.sort((x,y)=>x-y)
        const cost=d+(gaps.length?Math.min(60,gaps[Math.min(2,gaps.length-1)]*.5):25)
        if(cost<least){least=cost;best=name}
      }
      return [a,best]
    })
    for(const [a,name] of settled)a.street=name
  }
  return own.street||''
}
const line=(number,street)=>[number,street].filter(Boolean).join(' ')
// The house numbers inside a building's walls.
const doors=(world,b)=>(world.addresses||[]).filter(a=>b.points&&a.x>=b.x0&&a.x<=b.x1&&a.z>=b.z0&&a.z<=b.z1&&inside(a,b.points)).sort((p,q)=>p.number-q.number)
// What an envelope would say, or just the street where the map has no number.
export function addressOf(world,b){
  if(b.mail)return b.mail
  const mine=doors(world,b)
  const at=mine.find(a=>a.number===b.address)||mine[0]||b,last=mine.at(-1)?.number
  const number=b.address||(mine.length?at.number===last?last:at.number+'–'+last:'')
  const street=b.street||streetOf(world,at,parseInt(number))
  return {number,street,text:line(number,street),sure:!!b.street}
}
// The address people recorded in OpenStreetMap for this very building, if there is one.
// Asked only when somebody clicks, one question a second at most, and never twice.
const services=[
  ({lat,lon})=>['https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat='+lat+'&lon='+lon,
    d=>d.address&&[{number:d.address.house_number,street:d.address.road,zip:d.address.postcode,lat:+d.lat,lon:+d.lon}]],
  ({lat,lon})=>['https://photon.komoot.io/reverse?limit=5&radius=0.05&lat='+lat+'&lon='+lon,
    d=>d.features?.map(({properties:p,geometry:g})=>({number:p.housenumber,street:p.street,zip:p.postcode,lat:g.coordinates[1],lon:g.coordinates[0]}))]
]
let free=0
export async function recordedAddress(world,b,get=politeFetch){
  if(!world.projection||!b.points||b.mail||b.unlisted)return b.mail||null
  const own=doors(world,b),guess=addressOf(world,b),spot=own.find(a=>a.number===b.address)||own[0]||b
  const at=position(world,spot),wait=free-Date.now()
  free=Math.max(free,Date.now())+1100
  if(wait>0)await new Promise(r=>setTimeout(r,wait))
  for(const service of services){
    const [url,read]=service({lat:at.lat.toFixed(6),lon:at.lon.toFixed(6)})
    try{
      const res=await get(url,{signal:AbortSignal.timeout(8000)}),found=res.ok&&read(await res.json())
      if(!found)continue
      // The answer is the nearest address, which may be the house next door.
      const hit=found.find(e=>e.number&&e.street&&(inside(mapPoint(world,e),b.points)||own.some(a=>a.number===e.number)))
      if(!hit){b.unlisted=true;return null}
      const number=guess.number.includes('–')?guess.number:hit.number
      return b.mail={number,street:hit.street,zip:hit.zip||'',text:line(number,hit.street),sure:true}
    }catch{ /* busy: the estimate stands */ }
  }
  return null
}
