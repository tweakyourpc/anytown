import {clamp,distance,direction,forward,turn,TAU} from './math.js'
import {groundY} from './elevation.js'
import {habits} from './habits.js'
import {awayFromCar,bank,clear,nearest,trafficRisk,treeAt,waterAt} from './habitat.js'
import {roomFor} from './herd.js'

const prey=a=>a.id==='cottontail'||a.id==='jackrabbit'||a.id==='goose'
const hunter=a=>a.id==='redfox'||a.id==='coyote'
const stranger=p=>!p.riding
export function danger(pop,game,a,dt){
  const car=game.cars?.find(v=>Math.abs(v.x-a.x)<60&&Math.abs(v.z-a.z)<60&&trafficRisk(a,v))
  const predator=prey(a)&&nearest(pop.agents,a,26,hunter)
  const person=nearest(game.people||[],a,a.alert,p=>p!==a.walker&&stranger(p))
  const player=game.body||game.focus
  const near=person&&distance(person,a)<distance(player,a)?person:player
  const threat=car||predator||near
  const d=distance(a,threat),rush=1+clamp(Math.abs(threat.speed||0)/8,0,1.2)
  a.alerted=!!(car||predator||d<a.alert*rush)
  if(car||predator||d<a.leave*rush){
    a.fear=car?1.3:2.5
    a.away=car?awayFromCar(a,car):direction(threat,a)
    a.threat=threat
    a.sleeping=false
    a.car=car
  }else a.fear=Math.max(0,a.fear-dt)
  return near
}

function decide(pop,game,a,dt){
  const w=pop.map,r=a.rng,h=habits[a.id],near=danger(pop,game,a,dt)
  a.timer-=dt
  if(a.walker){
    if(!game.people?.includes(a.walker)||distance(a,a.walker)>3||a.car&&a.fear){
      a.walker=null
      a.returnTo=a.door
    }else{
      const q=forward(a.walker,a.walker.yaw,-.85,.56)
      a.mode='walk'
      return [q,Math.min(h.run,distance(q,a)*3)]
    }
  }
  if(a.mode==='perch'&&!a.fear)return
  if(a.fear){
    if(!a.car&&a.family==='climber'){
      a.tree??=treeAt(w,a,19)
      if(a.tree){
        const d=distance(a,a.tree),around=direction(a.tree,a)
        const far=direction(a.threat,a.tree)
        const q=forward(a.tree,around+clamp(turn(around,far),-.75,.75),.4)
        if(d<.54&&distance(q,a)<.13){
          a.mode='climb'
          return
        }
        a.mode='flee'
        return [q,h.run]
      }
    }
    if(!a.car&&a.id==='chipmunk'&&distance(a,a.home)<9){
      if(distance(a,a.home)<.18){
        a.mode='burrow'
        return
      }
      a.mode='flee'
      return [a.home,h.run]
    }
    a.mode='flee'
    a.timer=0
    const pace=a.id==='dog'?2.7:h.run
    return [forward(a,a.away,5),pace]
  }
  a.tree=null
  if(a.sleeping){
    a.mode='sleep'
    return
  }
  if(a.alerted&&!a.returnTo){
    a.mode='freeze'
    a.heading+=clamp(turn(a.heading,direction(a,near)),-dt*4,dt*4)
    return
  }
  if(hunter(a)&&!(a.cooldown>pop.time)){
    const chase=nearest(pop.agents,a,25,q=>prey(q)&&!q.airborne&&!q.hidden)
    if(chase){
      a.until??=pop.time+3
      if(pop.time<a.until&&distance(a,chase)>3.2){
        a.mode='chase'
        return [chase,h.run*.75]
      }
      a.cooldown=pop.time+15
      a.until=null
    }
  }
  const home=a.returnTo||a.home,reach=a.family==='pet'?3:16
  if(distance(a,home)<reach)a.arriving=false
  if(distance(a,home)>reach&&!a.bank||a.returnTo){
    if(distance(a,home)<.5){
      a.home=home
      a.returnTo=null
    }else{
      a.mode='home'
      return [home,a.returnTo?2.2:h.pace]
    }
  }
  const leader=a.index&&pop.agents.find(q=>q.group===a.group&&q.index===0)
  if(leader&&distance(a,leader)>6+a.index*.6){
    a.mode='follow'
    return [leader,h.pace*1.4]
  }
  if(a.timer<=0||!['graze','forage','rest','water'].includes(a.mode)){
    const browses=a.family==='grazer'||a.family==='browser'
    const hour=pop.when.hour
    if(browses&&!a.checked&&(hour>=5&&hour<9||hour>=17&&hour<21)){
      a.checked=true
      a.bank=bank(w,a,a.radius)
    }
    a.mode=a.bank?'water':r()<.28?'rest':browses?'graze':'forage'
    a.goal=a.bank||forward(home,r()*TAU,r.range(.4,Math.min(7,reach)))
    a.timer=r.range(4,12)
    a.pause=r.range(1,3)
  }
  if(a.mode==='rest'||!a.goal)return
  if(distance(a,a.goal)<.22){
    a.goal=null
    a.bank=null
    return
  }
  if(a.bank||a.timer>a.pause)return [a.goal,h.pace]
}

function walk(pop,game,a,q,pace,dt){
  const {map:w,agents}=pop
  const yaw=direction(a,q),step=Math.min(distance(a,q),dt*pace,.8)
  // Try the two shoulders of an obstacle instead of walking through it.
  for(const offset of [0,.75,-.75,1.45,-1.45]){
    const next=forward(a,yaw+offset,step)
    const swim=a.family==='swimmer'
    if(a.house&&!a.walker&&distance(next,a.house)>Math.max(15,distance(a,a.house)))continue
    if(!roomFor(a,next,agents)||!clear(w,next,a.radius,swim))continue
    if(step>a.radius*2&&!clear(w,forward(a,yaw+offset,step/2),a.radius,swim))continue
    const space=a.returnTo&&!a.fear?a.leave+.2:a.radius+.28
    if(game.people?.some(p=>distance(p,next)<space&&distance(p,next)<distance(p,a)))continue
    if(game.cars?.some(v=>distance(v,next)<a.radius+(v.animal?1.2:3)&&distance(next,v)<distance(a,v)))continue
    if(swim&&!waterAt(w,next))continue
    a.heading+=clamp(turn(a.heading,yaw+offset),-dt*9,dt*9)
    a.x=next.x
    a.z=next.z
    a.odo+=step
    a.speed=step/dt
    return
  }
  a.timer=0
}

export function live(pop,game,a,dt){
  const w=pop.map
  a.speed=0
  if(a.id==='bat'&&!a.sleeping){
    const t=pop.time*1.6+a.phase
    const q=a.arriving?forward(a,direction(a,a.home),7*dt):forward(a.home,t,3+Math.cos(t*2))
    if(distance(a,a.home)<3)a.arriving=false
    if(clear(w,q,.1)){
      a.heading=direction(a,q)
      a.x=q.x
      a.z=q.z
    }
    a.airborne=true
    a.mode='fly'
    a.y=groundY(w,a)+5+Math.sin(t*2)
    return
  }
  const goal=decide(pop,game,a,dt)
  if(a.mode==='perch')return
  a.climb=clamp((a.climb||0)+(a.mode==='climb'?1:-1)*dt*2,0,2.4)
  a.depth=clamp((a.depth||0)+(a.mode==='burrow'?1:-1)*dt*3)
  a.hidden=a.depth===1
  if(goal&&dt>0&&!a.climb&&!a.depth)walk(pop,game,a,...goal,dt)
  const bound=a.speed>0&&(a.id==='whitetail'&&a.fear||prey(a))
  a.pitch=a.climb?-.5*Math.PI:Math.atan2(groundY(w,a)-groundY(w,forward(a,a.heading,a.radius)),a.radius)
  a.y=groundY(w,a)+a.climb-a.depth*.14+(bound?Math.max(0,Math.sin(a.odo*4/a.tall))*.2*a.tall:0)
}
