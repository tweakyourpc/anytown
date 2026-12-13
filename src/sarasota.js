import {bounds,clamp,hash} from './math.js'
import {mapPoint,position} from './geography.js'

const overlaps=(a,b)=>a.x1>=b.x0&&a.x0<=b.x1&&a.z1>=b.z0&&a.z0<=b.z1
function region(world,[west,south,east,north]){
  return bounds([mapPoint(world,{lat:north,lon:west}),mapPoint(world,{lat:south,lon:east})])
}
export const surveyed=(world,p)=>world.survey?.some(a=>p.x>=a.x0&&p.x<a.x1&&p.z>=a.z0&&p.z<a.z1)

// Decompress once per worker, only near Sarasota. No per-player county API calls.
let sample
export async function enrich(world){
  if(!overlaps(world.limit,region(world,[-82.51,27.284,-82.446,27.323])))return
  if(!sample){
    const bytes=Uint8Array.from(atob(__MAPS__.sarasota),c=>c.charCodeAt(0))
    sample=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
  }
  applySurvey(world,sample)
  try{
    if(typeof __MAPS__!=='undefined'&&__MAPS__.landmarks){
      const bytes=Uint8Array.from(atob(__MAPS__.landmarks),c=>c.charCodeAt(0))
      const data=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
      const {x0,x1,z0,z1}=world.limit
      world.landmarks=(data.places||[]).map(p=>({...mapPoint(world,p),name:p.name,lat:p.lat,lon:p.lon,
        extract:p.extract,url:p.url,wikipedia:'en:'+p.name})).filter(p=>p.x>=x0-300&&p.x<=x1+300&&p.z>=z0-300&&p.z<=z1+300)
    }
  }catch{ /* landmarks are optional garnish; the survey still applies */ }
}

export function applySurvey(world,{origin,units,areas,streets,rows}){
  world.survey=areas.map(a=>region(world,a))
  world.buildings=world.buildings.filter(b=>!surveyed(world,bounds(b.points)))
  world.addresses=world.addresses.filter(a=>!surveyed(world,a))
  const {x0,x1,z0,z1}=world.limit
  for(const row of rows){
    const [kind,number,street,style]=row
    const points=[]
    for(let i=4,x=0,y=0;i<row.length;i+=2){
      x+=row[i];y+=row[i+1]
      const p=mapPoint(world,{lon:origin[0]+x/units,lat:origin[1]-y/units})
      if(i===4&&(p.x<x0-300||p.x>x1+300||p.z<z0-300||p.z>z1+300))break
      points.push(p)
    }
    if(!points.length)continue
    const b=bounds(points)
    if(b.x<x0||b.x>=x1||b.z<z0||b.z>=z1||!surveyed(world,b))continue
    const floors=clamp(+style[4]||(kind===2?2:1),1,12)
    const rise=style&&style[0]!=='f'?clamp(Math.min(b.x1-b.x0,b.z1-b.z0)*.127,.85,2.45):0
    const height=style?floors*2.84+rise:kind===3?6:(b.x1-b.x0)*(b.z1-b.z0)<120?2.6:5.5
    world.buildings.push({points,kind,rise,height,name:'',style,floors,street:streets[street],
      address:number?String(number):'',site:hash(row.join(','))})
  }
}

// County 2023 generalized LOS table, segments 34–36 and 316–318.
// Constrain corrections to the surveyed east-west corridors. Tile label vertices
// can be shared by a road and a crossing trail.
export function corridor(world,seg){
  if(seg.kind==='motorway'&&seg.network==='us-interstate'&&seg.ref==='75')seg.name='I-75'
  if(!world.survey||!['primary','secondary','tertiary'].includes(seg.kind)||Math.abs(Math.sin(seg.yaw))<.85)return
  const {lat,lon}=position(world,seg)
  if(lon< -82.4976||lon> -82.447)return
  if(seg.kind==='tertiary'&&Math.abs(lat-27.3083)<.00016){
    seg.name='Webber Street'
    seg.aadt=lon< -82.48096?13645:lon< -82.46425?10119:7701
    seg.mph=lon< -82.48096?35:40
    if(!seg.oneway&&lon< -82.48096)seg.width=13.2
  }else if(Math.abs(lat-27.29876)<.00021&&seg.name==='Bee Ridge Road'){
    seg.aadt=lon< -82.4893?38500:lon< -82.48096?43000:37000
    seg.mph=40
    if(!seg.oneway)seg.width=lon< -82.48096?19.8:13.2
  }
}
