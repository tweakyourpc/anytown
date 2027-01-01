import {politeFetch} from './polite.js'
import {DEG,Grid,project} from './math.js'
import {shoreOf} from './marsh.js'

const reports=new Map()

export async function marine(point,signal){
  const latitude=point.lat.toFixed(3),longitude=point.lon.toFixed(3)
  const key=latitude+','+longitude
  const hit=reports.get(key)
  if(hit&&Date.now()<hit.until)return hit.value

  const current='wave_height,wave_direction,wave_period'
  const url='https://marine-api.open-meteo.com/v1/marine?'+new URLSearchParams({latitude,longitude,current})
  let value=null
  try{
    const response=await politeFetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(12000)])})
    if(response.ok){
      const c=(await response.json()).current
      if([c.wave_height,c.wave_direction,c.wave_period].every(Number.isFinite)&&
        c.wave_height>=0&&c.wave_height<=40&&c.wave_direction>=0&&c.wave_direction<=360&&c.wave_period>0&&c.wave_period<=60){
        value={height:c.wave_height,angle:c.wave_direction*DEG,period:c.wave_period}
      }
    }
  }catch{ /* use the wind */ }
  if(signal.aborted)return null
  reports.set(key,{value,until:Date.now()+(value?900000:60000)})
  if(reports.size>24)reports.delete(reports.keys().next().value)
  return value
}

// Bearings point to the source. East is +x and north is -z.
export function seaState(out,report,wind,ms){
  const height=report?.height??Math.min(.32,wind.wind*.022)
  const period=report?.period??4
  const angle=report?.angle??wind.angle
  return out.set(Math.sin(angle),-Math.cos(angle),Math.min(height,4),ms*.001%period/period)
}

// Index real banks once. Shared tile edges have water on both sides.
export function oceanBanks(world,visit){
  const water=world.water
  function add(a,b){
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
    if(!length)return
    if(water.tiles){
      const x=(a.x+b.x)/2,z=(a.z+b.z)/2
      if(x<=world.limit.x0||x>=world.limit.x1||z<=world.limit.z0||z>=world.limit.z1)return
      const nx=dz*4/length,nz=-dx*4/length
      if(Number.isFinite(water.maskAt(x+nx,z+nz))&&Number.isFinite(water.maskAt(x-nx,z-nz)))return
    }
    visit(a,b,dz/length,-dx/length,length)
  }
  for(const area of water.areas||[])if(area.kind==='ocean'){
    if(area.chain){
      for(let i=1;i<area.chain.length;i++)add(area.chain[i-1],area.chain[i])
    }else for(const ring of [area.ring,...area.holes||[]]){
      for(let i=0;i<ring.length;i++)add(ring[i],ring[(i+1)%ring.length])
    }
  }
}

export function beachField(world){
  const water=world.water,shore=shoreOf(world),edges=new Grid(100)
  oceanBanks(world,(a,b)=>{
    edges.add({a,b},{x0:Math.min(a.x,b.x),x1:Math.max(a.x,b.x),z0:Math.min(a.z,b.z),z1:Math.max(a.z,b.z)},100)
  })
  const samples=new WeakMap()
  return p=>{
    if(samples.has(p))return samples.get(p)
    let best=null
    for(const {a,b} of edges.near(p,0)){
      const q=project(p,a,b)
      if(q.d<(best?.d??100))best=q
    }
    const open=best&&shore.open(best.x,best.z)
    // Choose one open sample near the map centre and away from dry land.
    if(open&&best.d>=20&&best.d<=80&&Number.isFinite(water.maskAt(p.x,p.z))){
      const prior=water.offshore
      if(!prior||p.x*p.x+p.z*p.z<prior.x*prior.x+prior.z*prior.z)water.offshore=p
    }
    const uv=[best?.d??100,open?1:0]
    samples.set(p,uv)
    return uv
  }
}
