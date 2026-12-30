import {groundY} from './elevation.js'
import {clamp,distance,direction,forward,turn,TAU} from './math.js'
import {formation,lookOf} from './flying-bird.js'
import {danger} from './animal-life.js'
import {clear,landing} from './habitat.js'
import {roomFor} from './herd.js'

export function skyline(world,a,b,wide=5){
  const n=Math.max(1,Math.ceil(distance(a,b)/14)),base=groundY(world,a)
  let top=0
  for(let i=0;i<=n;i++){
    const p={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n},hill=groundY(world,p)-base
    top=Math.max(top,hill)
    for(const q of world.solids?.near(p,wide+7)||[])top=Math.max(top,hill+(q.height||q.h||0))
  }
  return top
}

function takeoff(pop,a,heading,depart=false){
  const w=pop.map,r=a.rng,group=lookOf(a.spec).group
  let spot
  if(!depart)for(let i=0;i<5&&!spot;i++){
    const near=forward(a,heading+r.range(-.55,.55),r.range(19,Math.min(100,a.f.sight)))
    spot=landing(w,a,near)
  }
  if(!spot){
    const [,,form,height]=group||[0,0,'loose',21]
    const [x,y,z]=formation(form,a.index,a.spec.size*lookOf(a.spec).half*2,r)
    spot=forward(a.group.members[0].at,heading,a.f.sight+90+z,x)
    spot.y=height+y
    a.depart=true
  }else a.depart=false
  a.mode='takeoff'
  a.heading=heading
  a.timer=0
  a.spot=spot
  a.tx=spot.x
  a.tz=spot.z
  a.ty=groundY(w,a)+Math.max(a.depart?spot.y:12+a.spec.size*6,skyline(w,a,spot)+4)
}

function airborne(pop,a,dt){
  const spec=a.spec,w=pop.map,d=distance(a,a.spot)
  let sp,climb,rate
  a.timer+=dt
  a.brake=0
  if(a.mode==='takeoff'){
    climb=5.5
    sp=spec.fly*.75
    a.brake=clamp(1-a.timer*1.6)*.6
    rate=1.6
    if(a.y>=a.ty)a.mode='fly'
  }else if(a.mode==='fly'){
    rate=1.1
    sp=spec.fly*(a.depart?1:.9+.1*Math.sin(pop.time*.9+a.phase))
    const down=a.depart?a.ty:Math.min(a.ty,a.spot.y+3+Math.max(0,d-12)*.34)
    climb=clamp((down-a.y)*.8,-4.5,3)
    if(!a.depart&&d<16)a.mode='land'
  }else{
    rate=2.6
    sp=clamp(d*.75,1.1,spec.fly*.6)
    climb=clamp((a.spot.y+clamp(d*.32,0,9)-a.y)*3,-4.2,2.5)
    a.brake=clamp(1-d/9)
    if(d<1.2&&Math.abs(a.y-a.spot.y)<.7){
      if(!roomFor(a,a.spot,pop.agents)||!clear(w,a.spot,a.radius))return takeoff(pop,a,a.heading)
      Object.assign(a,a.spot,{timer:a.rng.range(6,22),pitch:0,roll:0,airborne:false})
      return
    }
  }
  const off=turn(a.heading,direction(a,a.spot)),turned=clamp(off*2.2,-rate,rate)
  a.heading+=clamp(turned*dt,-Math.abs(off),Math.abs(off))
  const p=forward(a,a.heading,sp*dt)
  let floor=groundY(w,p)
  for(const b of w.solids.near(p,1)){
    if(b.points&&p.x>=b.x0&&p.x<=b.x1&&p.z>=b.z0&&p.z<=b.z1)floor=Math.max(floor,groundY(w,p)+(b.height||b.h||0)+1)
  }
  if(a.y+climb*dt>=floor){
    a.x=p.x
    a.z=p.z
  }else climb=6
  a.y+=climb*dt
  const soft=1-Math.exp(-dt*4)
  a.pitch+=(clamp(-Math.atan2(climb,sp)*.7,-.6,.4)-a.pitch)*soft
  a.roll+=(-turned*.62-a.roll)*soft
}

export function fly(pop,game,a,dt){
  const w=pop.map,r=a.rng
  a.airborne=['fly','takeoff','land'].includes(a.mode)
  if(a.family==='soarer'&&a.airborne){
    const q=forward(a.home,pop.time*.24+a.phase,56)
    a.heading=direction(a,q)
    const next=forward(a,a.heading,Math.min(distance(a,q),dt*a.spec.fly))
    a.x=next.x
    a.z=next.z
    a.roll=-.28
    // From its tree a bird climbs into the circle, it does not jump there.
    const high=Math.max(groundY(w,a)+20,a.ty+4*Math.sin(pop.time*.31+a.phase))
    a.y+=clamp(high-a.y,-2.5*dt,3.5*dt)
    if(a.mode==='takeoff'&&high-a.y<4)a.mode='fly'
    return
  }
  if(a.airborne)return airborne(pop,a,dt)
  danger(pop,game,a,dt)
  if(a.fear){
    a.airborne=true
    return takeoff(pop,a,a.away)
  }
  if(a.sleeping||a.alerted)return
  a.timer-=dt
  const {group}=a,form=lookOf(a.spec).group
  if(form&&group.flight<.22&&a.timer<2&&!a.crossed){
    a.crossed=true
    const month=pop.when.month
    const yaw=form[2]==='V'&&month>7?0:form[2]==='V'&&month>1&&month<5?Math.PI:group.heading
    return takeoff(pop,a,yaw,true)
  }
  if(a.timer<=0){
    if(r()<.52)return takeoff(pop,a,r()*TAU)
    a.timer=r.range(1.5,5)
    const q=forward(a,r()*TAU,r.range(.8,4))
    a.tx=q.x
    a.tz=q.z
  }
  if(a.mode==='perch')return
  const target={x:a.tx,z:a.tz}
  if(distance(a,target)>.25){
    a.heading+=clamp(turn(a.heading,direction(a,target)),-4*dt,4*dt)
    const q=forward(a,a.heading,.85*dt)
    if(clear(w,q,a.radius)&&roomFor(a,q,pop.agents)){
      a.x=q.x
      a.z=q.z
      a.y=groundY(w,a)+Math.max(0,Math.sin(pop.time*9+a.phase))*.02
    }
  }
  a.pitch=.28*Math.max(0,Math.sin(pop.time*1.7+a.phase))*(a.spec.leg>.2?0:1)
  a.roll=Math.sin(pop.time*7+a.phase)*.04
}
