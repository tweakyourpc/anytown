import {clamp,lerp,forward,turn,polygonDistance} from './math.js'
import {groundY,roadAtHeight} from './elevation.js'
import {afloat,standing} from './rails.js'

// The jetpack. The old secret code unlocks it, and the tank never runs empty.
// `player.lift` is the height above whatever carries the player: the ground or a bridge.
const roof=300,calm=11,fast=30,climb=8,rush=22
export const wears=g=>!!g.profile.jet&&!g.vehicle&&!g.transit&&!g.riding&&!g.climbing&&!g.returnToDeck
export const aloft=g=>wears(g)&&(g.player.lift||0)>0

// How high the roofs at a spot are. A sloped roof rises from its edge to its middle.
function roofs(world,p,reach=0){
  let top=0
  for(const b of world.solids.near(p,reach)){
    if(b.radius){if(reach&&Math.hypot(p.x-b.x,p.z-b.z)<b.radius+reach)top=Math.max(top,b.height??3);continue}
    if(p.x<b.x0-reach||p.x>b.x1+reach||p.z<b.z0-reach||p.z>b.z1+reach)continue
    const hit=polygonDistance(p,b.points)
    if(!hit.inside&&hit.d>=reach)continue
    const half=Math.min(b.x1-b.x0,b.z1-b.z0)/2||1
    top=Math.max(top,(b.height??3)+(hit.inside?(b.rise||0)*Math.min(1,hit.d/half):0))
  }
  return top
}
// The height of the road or ground below somebody at this altitude.
function below(world,p,altitude){
  const ground=groundY(world,p),deck=roadAtHeight(world,{x:p.x,z:p.z,deck:altitude-ground})?.y||0
  return deck<=altitude-ground+.6?deck:0
}
// Takes over from walking while in the air or on a roof. False means: walk on.
export function soar(game,input,dt){
  const p=game.player,{world}=game,j=game.jet??={vx:0,vy:0,vz:0,fire:0}
  if(!wears(game))return false
  if(!(p.lift>0)&&!input.brake){Object.assign(j,{vx:0,vy:0,vz:0,fire:0});return false}
  if(!(p.lift>0))game.emit('sound','step')
  const x=input.x||0,z=input.z||0,push=Math.min(1,Math.hypot(x,z)),way=push?input.heading-Math.atan2(x,z):p.yaw
  const up=(input.brake?1:0)-(input.crouch?1:0),stands=j.stands&&up<=0
  // On a roof it is walking. In the air there is speed to build up and to lose.
  const want=push*(stands?input.sprint?5.65:2.47:input.sprint?fast:calm),ease=1-Math.exp(-dt*(stands?16:2.4))
  j.vx=lerp(j.vx,Math.sin(way)*want,ease);j.vz=lerp(j.vz,Math.cos(way)*want,ease)
  j.vy=lerp(j.vy,up*(input.sprint?rush:climb),1-Math.exp(-dt*4))
  if(push)p.yaw+=turn(p.yaw,way)*(1-Math.exp(-dt*(stands?16:5)))
  p.wantedYaw=p.yaw
  const altitude=standing(world,p)+(p.lift||0),{x0,x1,z0,z1}=world.limit
  const to={x:clamp(p.x+j.vx*dt,x0+1,x1-1),z:clamp(p.z+j.vz*dt,z0+1,z1-1)}
  // Too low to clear it: stop at the wall, and slide along it.
  const high=q=>altitude-groundY(world,q),inside=roofs(world,p,.27)>high(p)+.35
  const free=q=>inside||roofs(world,q,.27)<=high(q)+.35
  const before={x:p.x,z:p.z}
  if(free({x:to.x,z:p.z}))p.x=to.x;else j.vx=0
  if(free({x:p.x,z:to.z}))p.z=to.z;else j.vz=0
  p.deck=below(world,p,altitude)
  const base=groundY(world,p)+p.deck,top=Math.max(0,roofs(world,p)-p.deck)
  // Water and other places without footing are for hovering over only.
  const carries=top?top<=altitude-base+.6:!world.water?.stops?.(p)&&!afloat(world,p,base)&&roofs(world,p,.27)<=p.deck+.05
  const floor=carries?top:.9
  let lift=altitude-base+j.vy*dt
  j.stands=false
  if(lift<=floor+(up>0?0:.02)){
    if(j.vy<-7)game.emit('sound','bump')
    lift=floor;j.vy=Math.max(0,j.vy);j.stands=carries
  }
  if(lift>roof){lift=roof;j.vy=Math.min(0,j.vy)}
  p.lift=lift
  j.fire=lerp(j.fire,j.stands?0:up>0?1:up<0?.25:.5+push*.25,1-Math.exp(-dt*9))
  const speed=Math.hypot(p.x-before.x,p.z-before.z)/dt
  p.speed=j.stands?speed:0;p.crouch=false
  if(j.stands)p.stride+=speed*dt*Math.PI/.7
  p.flip=lerp(p.flip||0,j.stands?0:Math.min(.5,Math.hypot(j.vx,j.vz)/fast*.6),1-Math.exp(-dt*5))
  if(!lift){Object.assign(j,{vx:0,vy:0,vz:0,fire:0});p.flip=0}
  return true
}
// Q puts it on and takes it off, on the ground only.
export function wear(game){
  const {profile}=game
  if(!profile.flags?.jetpack)return
  if(profile.jet&&game.player.lift>0){game.message('Come down to the ground first. C takes you down.');return}
  profile.jet=!profile.jet
  game.message(profile.jet?howTo:'Jetpack off.',profile.jet?7:3)
}
export const howTo='Jetpack on. Space goes up, C comes down, Shift is fast, Q takes it off. The tank never runs empty.'
// The flame below each nozzle, for the light it throws.
export const nozzles=p=>[-1,1].map(s=>({...forward(p,p.yaw,-.2,s*.1)}))
