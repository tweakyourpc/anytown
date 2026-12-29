import {clamp,distance,direction,forward,random,turn} from './math.js'
import {blocked} from './world.js'

// Animals without a rider graze, and now and then walk a few steps to better grass, never far from home.
const roam=7,near=120

export function herds(game,dt){
  for(const v of game.cars){
    if(!v.animal||v===game.vehicle||distance(v,game.focus)>near)continue
    const r=v.whim??=random(v.id+' whim')
    v.rest=(v.rest??r.range(1,16))-dt
    if(v.rest<0&&!v.goal){
      const from=v.home||v,a=r()*6.283,q={x:from.x+Math.sin(a)*roam*r(),z:from.z+Math.cos(a)*roam*r()}
      v.goal=distance(v,q)>1.5?q:null;v.rest=v.goal?14:4
    }
    if(!v.goal){v.speed=Math.abs(v.speed||0)<.05?0:v.speed*Math.max(0,1-dt*3);continue}
    const off=turn(v.yaw,direction(v,v.goal)),pace=v.type==='horse'||v.type==='bison'?1.15:.85
    v.yaw+=clamp(off,-dt*.9,dt*.9);v.heading=v.yaw
    v.speed+=clamp((Math.abs(off)>1?.35:pace)-v.speed,-dt*2,dt*.8)
    const next=forward(v,v.yaw,v.speed*dt),nose=forward(v,v.yaw,1.4)
    // Somebody is in the way, or it has walked long enough: then it eats here.
    const crowd=game.cars.some(o=>o!==v&&distance(nose,o)<1.5&&distance(nose,o)<distance(v,o))||!game.vehicle&&distance(nose,game.player)<1.2
    if(crowd||v.rest<0||distance(v,v.goal)<.5||blocked(game.world,nose,.5)){v.goal=null;v.rest=r.range(9,34);continue}
    v.x=next.x;v.z=next.z;v.odo+=v.speed*dt
  }
}
