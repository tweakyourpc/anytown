import {bridgeLegs} from './roads.js'
import {deck,groundY} from './elevation.js'
import {clamp,distance,forward,lerp,polygonDistance,inside,project,turn} from './math.js'
import {within} from './drone.js'
import {chillOf} from './waterworks.js'
import {models} from './vehicles.js'
import {allowed,boatFor,inSeason,outing,paddled} from './boat-rules.js'
import {approach,chart} from './seamarks.js'

// Boats keep to charted water, give way to bridges they do not fit under, and carry
// their own height: `deck` puts them on the water, not on its bed.
const clearing=.9,legs=new WeakMap(),eighths=[0,1,2,3,4,5,6,7].map(k=>[Math.sin(k*Math.PI/4),Math.cos(k*Math.PI/4)])
// Too much ice for a hull.
export const frozen=game=>!game.world.water.vast&&chillOf(game.world,game.ms,game.conditions,game.weather)>.3
export const water=world=>world.water?.tiles?world.water:null
export function surfaceAt(world,p){
  const m=world.water.maskAt(p.x,p.z)
  return world.relief?Number.isNaN(m)?null:m+.03:Number.isNaN(m)?null:0
}
// Whether water reaches r metres around, and nothing in the way is lower than `tall`.
export function open(world,p,r,tall=2){
  const w=water(world)
  if(!w||!within(world,p,r+3)||Number.isNaN(w.maskAt(p.x,p.z)))return false
  if(r>0&&eighths.some(([s,c])=>Number.isNaN(w.maskAt(p.x+s*r,p.z+c*r))))return false
  // Houses and restaurants stand in the water on piles.
  for(const b of world.solids.near(p,r+2))if(b.points&&b.height>0&&(inside(p,b.points)||polygonDistance(p,b.points).d<r+.5))return false
  const level=surfaceAt(world,p)
  for(const s of world.streets.near(p,r+14)){
    const foot=project(p,s.a,s.b)
    if(foot.d>s.width/2+r+1)continue
    if(!s.bridge||groundY(world,foot)+deck(s,foot.t)-1.4-level<tall+clearing)return false
    if(!legs.has(s))legs.set(s,bridgeLegs(world,s))
    const sin=Math.sin(s.yaw),cos=Math.cos(s.yaw),along=(p.x-s.a.x)*sin+(p.z-s.a.z)*cos,side=(p.x-s.a.x)*cos-(p.z-s.a.z)*sin
    for(const l of legs.get(s))if(Math.abs(along-l.t)<r+1&&Math.abs(Math.abs(side)-s.width*.29)<r+1)return false
  }
  return true
}
const beam=v=>models[v.type].size[0]/2,length=v=>models[v.type].size[1],tall=v=>models[v.type].size[2]
// Room for the whole hull here, away from every other boat.
function clearHull(world,v,p,yaw,gap=0){
  const r=beam(v)+gap,l=length(v)/2-beam(v)
  const {clearance}=chart(world)
  for(const k of [-1,0,1]){
    const q=forward(p,yaw,k*l)
    if(clearance(q,paddles(v))<r||!open(world,q,r,tall(v)))return false
  }
  return true
}
export function fits(game,v,p,yaw=v.yaw,gap=0){
  if(!clearHull(game.world,v,p,yaw,gap))return false
  // Ships and boats that placing-table.js put here.
  if(game.world.afloat?.some(o=>{
    const s=clamp((p.x-o.x)*Math.sin(o.yaw)+(p.z-o.z)*Math.cos(o.yaw),-o.half,o.half)
    return distance(p,forward(o,o.yaw,s))<o.wide+length(v)/2+gap
  }))return false
  return !game.boats.some(b=>b!==v&&distance(b,p)<(length(b)+length(v))*.36+gap&&distance(b,p)<=distance(b,v)+.01)
}
// How far the water runs from here in one direction.
export function reachOf(world,p,yaw,most,r=3,high=2,step=10,paddle=false){
  const {clearance}=chart(world)
  let d=step
  while(d<=most){
    const q=forward(p,yaw,d)
    if(clearance(q,paddle)<r||!open(world,q,r,high))return d-step
    d+=step
  }
  return most
}
export function float(game,v){
  const y=surfaceAt(game.world,v),t=game.time+(v.shade||0)*9,size=length(v)/6
  if(y!=null)v.deck=y-groundY(game.world,v)+(Math.sin(t*1.7)*.05+Math.sin(t*1.07+v.x*.05)*.04)/Math.max(.7,size*.8)
  v.roll=lerp(v.roll||0,(v.lean||0)+Math.sin(t*1.3)*.022/size,.12)
  v.pitch=lerp(v.pitch||0,-(v.rise||0)+Math.sin(t*1.1+1)*.014/size,.08)
}
// The current carries whatever has no engine to hold it.
function drift(world,v){
  const c=world.water.velocityAt?.(v.x,v.z)||[0,0],k=Math.min(1,1/(Math.hypot(c[0],c[1])||1))
  return Number.isFinite(c[0]+c[1])?{x:c[0]*k,z:c[1]*k}:{x:0,z:0}
}
function stroke(v,rowing,dt){
  v.pull=lerp(v.pull||0,rowing?1:0,1-Math.exp(-dt*4))
  if(v.pull>.02)v.stroke=((v.stroke||0)+dt*(v.type==='kayak'?4:2.9))%(Math.PI*2)
}
export function sail(game,input,dt){
  const v=game.vehicle,{top,push,paddle}=models[v.type],gas=clamp(input.z||0,-1,1)
  const cap=speedLimit(game.world,v)
  const limit=Math.min(input.sprint?top:top*.6,cap,!paddle&&water(game.world)&&allowed(game.world,v).slow?7:99)
  const speed=v.speed||0
  if(gas>0&&speed<limit)v.speed=Math.min(limit,speed+push*gas*(1.15-speed/top*.75)*dt)
  else if(gas<0)v.speed=Math.max(paddle?-1.2:-3.4,speed-(speed>0?push*1.3:push*.6)*dt)
  else v.speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-(.35+Math.abs(speed)*.16)*dt)
  if(gas>0&&speed>limit)v.speed=Math.max(limit,speed-3*dt)
  v.speed=clamp(v.speed,-cap,cap)
  if(input.brake)v.speed*=Math.exp(-dt*1.5)
  const helm=clamp(input.x||0,-1,1),bite=paddle?.55+.35*clamp(Math.abs(v.speed)/top):clamp(Math.abs(v.speed)/5+(gas?.25:0),0,1)*(1.05-.5*clamp(v.speed/top))
  v.wheel=lerp(v.wheel||0,helm,1-Math.exp(-dt*4))
  v.steer=v.wheel*.5
  const yaw=v.yaw-v.wheel*bite*(v.speed<-.2?-1:1)*(6.4/length(v))**.7*dt
  // The hull keeps sliding the way it was going while the bow comes round.
  const way=forward({x:0,z:0},yaw,v.speed),k=1-Math.exp(-dt*2.4)
  v.vx=lerp(v.vx||0,way.x,k);v.vz=lerp(v.vz||0,way.z,k)
  if(Number.isFinite(cap)){
    const scale=Math.min(1,cap/(Math.hypot(v.vx,v.vz)||1))
    v.vx*=scale
    v.vz*=scale
  }
  const flow=paddle?drift(game.world,v):{x:0,z:0},at={x:v.x+(v.vx+flow.x)*dt,z:v.z+(v.vz+flow.z)*dt}
  if(paddle)stroke(v,gas||Math.abs(helm)>.1,dt)
  if(fits(game,v,at,yaw))Object.assign(v,at,{yaw})
  else{
    // Along the shore, the pier or the other boat if possible, and at worst straight back.
    const slip=[{x:at.x,z:v.z},{x:v.x,z:at.z}].find(p=>fits(game,v,p))
    if(Math.abs(v.speed)>4)game.emit('sound','bump')
    if(slip&&Math.abs(v.speed)>.3){Object.assign(v,slip);v.speed*=1-Math.min(1,dt*3)}
    else{v.speed*=-.2;v.vx*=-.3;v.vz*=-.3}
    if(fits(game,v,v,yaw))v.yaw=yaw
    else if(!fits(game,v,v)){
      // Wedged, for example after new streets came in: ease out to the nearest free water.
      const out=freeWater(game,v,chart(game.world).clearance(v,paddle)<beam(v)?140:40)
      if(out)Object.assign(v,{x:lerp(v.x,out.x,Math.min(1,dt*3)),z:lerp(v.z,out.z,Math.min(1,dt*3)),yaw:v.yaw+turn(v.yaw,out.yaw)*Math.min(1,dt*3)})
    }
  }
  v.heading=v.yaw
  v.lean=clamp(v.wheel*v.speed*.014,-.24,.24)
  v.rise=clamp((gas>0?.045:0)*clamp(v.speed/4)+clamp(v.speed/top)*.05,0,.1)
  float(game,v)
  // At the helm.
  const stand=({pontoon:[-.95,.55],cruiser:[-.4,.4],sailboat:[-3.9,0],trawler:[2.4,0],kayak:[-.22,0],canoe:[-1.6,0],raft:[-.05,0],inflatable:[-.25,0]})[v.type]||[-.42,.42],up=({pontoon:.52,cruiser:3.05,sailboat:.42,trawler:1.8,kayak:.08,canoe:.26,raft:.38,inflatable:.26})[v.type]||.24
  Object.assign(game.player,forward(v,v.yaw,...stand),{yaw:v.yaw,deck:v.deck+up,speed:0})
}
export function freeWater(game,v,most,from=v){
  for(let d=0;d<=most;d+=2)for(let k=0;k<(d?16:1);k++){
    const p=forward(from,k*Math.PI/8,d)
    for(const yaw of [v.yaw||0,(v.yaw||0)+Math.PI/2,(v.yaw||0)+Math.PI/4,(v.yaw||0)-Math.PI/4])if(fits(game,v,p,yaw,.2))return {...p,yaw}
  }
  return null
}
// ---- everyone else on the water
const room={runabout:9,pontoon:12,cruiser:26,sailboat:30,trawler:42,kayak:3,canoe:3.4,raft:3.6,inflatable:3},paints=['#2f6f9f','#b8392f','#1f3d5c','#2e7d6b','#d9a13a','#5d4a7a','#30343a'],bright=['#e0452f','#f2b01e','#2f86c9','#3f9b57','#e8772e','#d9d23a']
const often={runabout:2,sailboat:2,kayak:3,canoe:2},most=11
let count=0
// How many of each kind the hour, the season and the weather bring out here.
const wanted=(out,rule)=>{
  const paddle=inSeason(rule,out.month)?out.paddle:0,power=rule.types.includes('runabout')
  return {paddle:Math.round((power?5:9)*paddle),power:power?Math.round(most*out.power*(paddle>.3?.7:1)):0}
}
const paddles=b=>!!models[b.type].paddle
function newBoat(game,near,out){
  const {world,focus,rng}=game,p=forward(focus,rng()*Math.PI*2,near+rng()*(430-near))
  if(!open(world,p,1))return
  const rule=allowed(world,p),want=wanted(out,rule),others=game.boats.filter(b=>b.ai),afloat=others.filter(paddles).length
  const types=rule.types.filter(t=>paddled.includes(t)?afloat<want.paddle:others.length-afloat<want.power)
  if(!types.length)return
  const type=rng.pick(types.flatMap(t=>Array(often[t]||1).fill(t))),paddle=paddled.includes(type)
  // After dark most boats lie at anchor. Shrimpers work on.
  const anchored=type!=='trawler'&&!paddle&&rng()<(out.night?.8:.3)
  if(!open(world,p,anchored?room[type]*.45:room[type],models[type].size[2]))return
  // Small craft keep near the shore of a wide water.
  if(paddle&&[0,1,2,3].every(k=>reachOf(world,p,k*Math.PI/2,160,1,1,20,true)>=160))return
  const flow=drift(world,p),runs=paddle&&Math.hypot(flow.x,flow.z)>.3
  const pace=models[type].top*(type==='runabout'?.3+rng()*.3:.55+rng()*.3)
  const v={id:'boat'+(++count),type,...p,yaw:runs?Math.atan2(flow.x,flow.z):rng()*Math.PI*2,color:rng.pick(paddle?bright:paints),shade:rng(),speed:0,ai:true,boat:true,anchored,cruise:pace}
  if(fits(game,v,v,v.yaw,paddle?.6:2)){
    if(!anchored)v.speed=Math.min(v.cruise,speedLimit(world,v),rule.slow?6:Infinity)
    return v
  }
}
// Boats that should not be out any more: gone at once after a jump in time or weather,
// otherwise one by one, once they are some way off.
function callIn(game,out,jump){
  const {world,focus}=game,seen={paddle:0,power:0}
  let gone=0
  game.boats=game.boats.filter(b=>{
    if(!b.ai)return true
    const kind=paddles(b)?'paddle':'power',rule=allowed(world,b)
    if(rule.types.includes(b.type)&&seen[kind]<wanted(out,rule)[kind]||!jump&&(gone||distance(b,focus)<130)){seen[kind]++;return true}
    gone++;return false
  })
}
const speedLimit=(world,v)=>!paddles(v)&&chart(world).clearance(v)<approach?3:Infinity
function cruise(game,v,dt){
  if(game.time>=(v.think||0)){
    v.think=game.time+.5+v.shade*.3
    const look=30+length(v)*2+v.cruise*7,r=beam(v)+(paddles(v)?.8:1.5),flow=drift(game.world,v),runs=paddles(v)&&Math.hypot(flow.x,flow.z)>.3
    let best=0,score=-1e9
    for(const a of [0,.3,-.3,.7,-.7,1.2,-1.2,2,-2,Math.PI]){
      const run=reachOf(game.world,v,v.yaw+a,look,r,tall(v),9,paddles(v))
      const crowd=[game.vehicle,...game.boats].some(b=>b?.boat&&b!==v&&distance(b,v)<60&&Math.abs(turn(v.yaw+a,Math.atan2(b.x-v.x,b.z-v.z)))<.4)?35:0
      const s=run-Math.abs(a)*24-crowd+(runs?60*Math.cos(v.yaw+a-Math.atan2(flow.x,flow.z)):0)
      if(s>score){score=s;best=a}
      if(!a&&run>=look&&!crowd&&!runs)break
    }
    v.bearing=v.yaw+best
    v.ahead=reachOf(game.world,v,v.yaw,look,r,tall(v),9,paddles(v))
  }
  const pace=!paddles(v)&&allowed(game.world,v).slow?Math.min(6,v.cruise):v.cruise
  const want=pace*clamp((v.ahead-length(v))/(12+v.cruise*3),.12,1),change=turn(v.yaw,v.bearing)
  v.speed=Math.min(speedLimit(game.world,v),lerp(v.speed,want,1-Math.exp(-dt*.7)))
  const yaw=v.yaw+clamp(change,-1,1)*Math.min(1,Math.abs(change)*3)*dt*(.55*(6.4/length(v))**.5),at=forward(v,yaw,v.speed*dt)
  if(fits(game,v,at,yaw)){Object.assign(v,at,{yaw})}
  else{v.speed=0;v.think=0;if(fits(game,v,v,yaw))v.yaw=yaw}
  if(paddles(v))stroke(v,Math.sin(game.time*.35+v.shade*9)>-.7,dt)
  v.lean=v.type==='sailboat'?.12:clamp(-change*v.speed*.012,-.12,.12);v.rise=clamp(v.speed/models[v.type].top)*.04
}
export function moveBoats(game,dt){
  const {world,focus,boats}=game,far=game.drone&&game.drone.y>450
  if(!water(world)||frozen(game)){if(boats.length)game.boats=boats.filter(b=>b===game.vehicle);return}
  // A newly loaded buoy line can leave a boat at anchor inside the swim area.
  const navigation=chart(world)
  if(game.navigation!==navigation){
    game.navigation=navigation
    game.boats=boats.filter(b=>b===game.vehicle||!b.ai||clearHull(world,b,b,b.yaw))
  }
  if(!far&&game.time>=(game.boatCheck||0)){
    const jump=Math.abs(game.ms-(game.boatTime??game.ms))>12e5||game.boatWeather!==game.weather,first=jump||game.boatWorld!==world&&!boats.some(b=>b.ai),out=outing(game)
    Object.assign(game,{boatWorld:world,boatCheck:game.time+.6,boatTime:game.ms,boatWeather:game.weather})
    game.boats=game.boats.filter(b=>b===game.vehicle||b.yours||distance(b,focus)<560&&open(world,b,paddles(b)?.4:1))
    callIn(game,out,jump)
    for(let i=0;i<(first?70:8)&&game.boats.filter(b=>b.ai).length<most;i++){const b=newBoat(game,first?45:290,out);if(b)game.boats.push(b)}
  }
  for(const v of game.boats){
    if(v===game.vehicle||distance(v,focus)>700)continue
    if(v.ai&&!v.anchored)cruise(game,v,dt)
    else{v.speed=0;v.lean=v.rise=0}
    if(!v.ai&&paddles(v))stroke(v,false,dt)
    float(game,v)
  }
}
// ---- getting aboard and ashore
// Where a boat could be put in the water beside someone standing on the shore.
// `closed` says why nobody may boat there.
export function launchSpot(game,from,most=15){
  const {world}=game
  if(!water(world)||frozen(game)||world.water.levelNear(from,most)==null)return null
  for(let d=3;d<=most;d+=1.5)for(let k=0;k<16;k++){
    const p=forward(from,k*Math.PI/8,d)
    if(!open(world,p,.5))continue
    const type=boatFor(world,p)
    if(!type){const {why}=allowed(world,p);if(why)return {...p,closed:why};continue}
    const {paddle}=models[type],v={type,yaw:0,x:from.x,z:from.z}
    if(!open(world,p,paddle?.8:1.3))continue
    let yaw=null,run=paddle?17:39
    for(const a of Array(12).keys()){
      const r=reachOf(world,p,a*Math.PI/6,90,paddle?.9:1.6,2,paddle?3:6,paddle)
      if(r>run&&fits(game,v,p,a*Math.PI/6,.1)){
        run=r
        yaw=a*Math.PI/6
      }
    }
    if(yaw!=null)return {...p,yaw,type}
  }
  return null
}
// The best place in reach to watch a low sun over open water: `bearing` points at the sun.
export function lookout(game,bearing){
  const {world,focus}=game,l=world.limit
  if(!water(world)||frozen(game))return null
  let best=null,score=140
  for(let x=l.x0+60;x<l.x1;x+=60)for(let z=l.z0+60;z<l.z1;z+=60){
    const p={x,z}
    if(!open(world,p,14))continue
    const type=boatFor(world,p)
    if(!type||!fits(game,{type,...p},p,bearing))continue
    const s=reachOf(world,p,bearing,900,3,30,30,models[type].paddle)-distance(p,focus)*.12
    if(s>score){
      score=s
      best={...p,yaw:bearing,type}
    }
  }
  return best
}
