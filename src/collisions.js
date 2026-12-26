import {sameLevel} from './elevation.js'
import {clamp,lerp} from './math.js'
import {models} from './vehicles.js'
import {blocked} from './world.js'
import {hold,standing} from './rails.js'

const weights={compact:1.15,sedan:1.45,taxi:1.45,wagon:1.5,pickup:1.95,van:2.05,roadster:1.2,larkspur:1.1,tractor:3.6,combine:8}
export const mass=v=>weights[v.type]||1.5

function frame(v){
  const s=Math.sin(v.yaw),c=Math.cos(v.yaw),[w,l]=models[v.type].size
  return {f:{x:s,z:c},r:{x:c,z:-s},hl:l/2,hw:w/2}
}
function corners(v){
  const {f,r,hl,hw}=frame(v)
  return [[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,b])=>({x:v.x+f.x*hl*a+r.x*hw*b,z:v.z+f.z*hl*a+r.z*hw*b}))
}
function within(p,v,pad=0){
  const {f,r,hl,hw}=frame(v),dx=p.x-v.x,dz=p.z-v.z
  return Math.abs(dx*f.x+dz*f.z)<=hl+pad && Math.abs(dx*r.x+dz*r.z)<=hw+pad
}

export function contact(a,b){
  if(!sameLevel(a,b))return null
  const A=frame(a),B=frame(b),dx=b.x-a.x,dz=b.z-a.z
  if(Math.abs(dx)+Math.abs(dz)>A.hl+A.hw+B.hl+B.hw)return null
  let best=null
  for(const n of [A.f,A.r,B.f,B.r]){
    const extent=(F,dir)=>F.hl*Math.abs(F.f.x*dir.x+F.f.z*dir.z)+F.hw*Math.abs(F.r.x*dir.x+F.r.z*dir.z)
    const d=dx*n.x+dz*n.z,depth=extent(A,n)+extent(B,n)-Math.abs(d)
    if(depth<=0)return null
    if(!best||depth<best.depth){const s=d<0?-1:1;best={depth,x:n.x*s,z:n.z*s}}
  }
  const touching=[...corners(b).filter(p=>within(p,a,.06)),...corners(a).filter(p=>within(p,b,.06))]
  const pts=touching.length?touching:[{x:(a.x+b.x)/2,z:(a.z+b.z)/2}]
  best.point={x:pts.reduce((t,p)=>t+p.x,0)/pts.length,z:pts.reduce((t,p)=>t+p.z,0)/pts.length}
  return best
}

export function velocity(v){
  const s=Math.sin(v.yaw),c=Math.cos(v.yaw),extra=v.knock||v.slide
  return {x:s*v.speed+(extra?.x||0),z:c*v.speed+(extra?.z||0)}
}
function push(v,dx,dz,spin,driven){
  const vel=velocity(v),x=vel.x+dx,z=vel.z+dz
  const s=Math.sin(v.yaw),c=Math.cos(v.yaw)
  v.spin=(v.spin||0)+spin
  if(driven){
    v.speed=x*s+z*c
    v.slide={x:x-s*v.speed,z:z-c*v.speed}
  }else{
    v.knock={x,z};v.speed=0;v.rejoin=null
  }
}

export function collide(a,b,c,{driven=true,restitution=.24}={}){
  const ma=mass(a),mb=mass(b),total=1/ma+1/mb
  const share=c.depth/total
  a.x-=c.x*share/ma;a.z-=c.z*share/ma
  b.x+=c.x*share/mb;b.z+=c.z*share/mb
  const va=velocity(a),vb=velocity(b)
  const closing=(va.x-vb.x)*c.x+(va.z-vb.z)*c.z
  if(closing<=0)return {closing:0,fault:0,change:0}
  const j=(1+restitution)*closing/total
  const torque=(v,sign)=>((c.point.z-v.z)*c.x-(c.point.x-v.x)*c.z)*sign*j
  push(a,-c.x*j/ma,-c.z*j/ma,torque(a,-1)/(ma*3.1),driven)
  push(b,c.x*j/mb,c.z*j/mb,torque(b,1)/(mb*3.1),false)
  const mine=va.x*c.x+va.z*c.z,theirs=-(vb.x*c.x+vb.z*c.z)
  return {closing,fault:mine-theirs,change:j/ma}
}

export function sweep(game,v,dest){
  const dx=dest.x-v.x,dz=dest.z-v.z,steps=Math.ceil(Math.hypot(dx,dz)/.55)
  if(steps<2)return dest
  const others=game.cars.filter(o=>o!==v&&!o.animal&&!(o.lift>1.5)&&Math.abs(o.x-v.x)+Math.abs(o.z-v.z)<Math.hypot(dx,dz)+12)
  if(!others.length)return dest
  for(let k=1;k<steps;k++){
    const probe={...v,x:v.x+dx*k/steps,z:v.z+dz*k/steps}
    if(others.some(o=>contact(probe,o)))return {x:probe.x,z:probe.z}
  }
  return dest
}

export function drift(game,v,dt){
  const k=v.knock,grip=clamp(1-.3*game.wet-.6*(game.conditions.ice||0),.25,1)
  const next={x:v.x+k.x*dt,z:v.z+k.z*dt}
  const held=hold(game.world,v,next,.9,standing(game.world,v))
  if(held)Object.assign(next,{x:held.x,z:held.z})
  if(held||blocked(game.world,next,.9,v.deck||0)){k.x*=-.25;k.z*=-.25;v.spin=(v.spin||0)*.5}
  else Object.assign(v,next)
  v.yaw+=(v.spin||0)*dt
  const speed=Math.hypot(k.x,k.z),slow=Math.max(0,speed-dt*7.5*grip)
  if(speed>0){k.x*=slow/speed;k.z*=slow/speed}
  v.spin=(v.spin||0)*Math.exp(-dt*2.6*grip)
  v.odo+=speed*dt
  if(slow<.12&&Math.abs(v.spin)<.08){
    v.knock=null;v.spin=0
    if(v.ai)v.rejoin={x:0,z:0,from:{x:v.x,z:v.z,yaw:v.yaw},t:0}
    else if(!v.owned)v.towAt=game.time+40
  }
}

export function settle(v,dt){
  if(!v.slide&&!v.spin)return
  if(v.slide){
    const fade=Math.exp(-dt*7)
    v.slide.x*=fade;v.slide.z*=fade
    if(Math.hypot(v.slide.x,v.slide.z)<.05)v.slide=null
  }
  v.spin=lerp(v.spin||0,0,1-Math.exp(-dt*3.4))
  if(Math.abs(v.spin)<.02)v.spin=0
}

export function crashes(game){
  const v=game.vehicle
  if(!v||v.animal||v.boat||v.lift>1.45)return
  for(const other of game.cars){
    if(other===v||other.animal||other.lift>1.5)continue
    const c=contact(v,other)
    if(!c)continue
    const hit=collide(v,other,c)
    if(hit.closing>1.3)game.collision(v,other,hit)
  }
}

export function rejoin(v,p,dt){
  const r=v.rejoin
  if(!r)return p
  r.t+=dt
  const t=clamp(r.t/1.6)
  if(t>=1){v.rejoin=null;return p}
  const e=t*t*(3-2*t)
  return {x:lerp(r.from.x,p.x,e),z:lerp(r.from.z,p.z,e)}
}

