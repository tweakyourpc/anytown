import {bridgeLegs} from './roads.js'
import {deck,groundY} from './elevation.js'
import {clamp,distance,forward,lerp,polygonDistance,inside,project,turn} from './math.js'
import {within} from './drone.js'
import {chillOf} from './waterworks.js'
import {models} from './vehicles.js'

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
export function fits(game,v,p,yaw=v.yaw,gap=0){
  const r=beam(v)+gap,l=length(v)/2-beam(v)
  if(![-1,0,1].every(k=>open(game.world,forward(p,yaw,k*l),r,tall(v))))return false
  return !game.boats.some(b=>b!==v&&distance(b,p)<(length(b)+length(v))*.36+gap&&distance(b,p)<=distance(b,v)+.01)
}
// How far the water runs from here in one direction.
export function reachOf(world,p,yaw,most,r=3,high=2,step=10){
  for(let d=step;d<=most;d+=step)if(!open(world,forward(p,yaw,d),r,high))return d-step
  return most
}
export function float(game,v){
  const y=surfaceAt(game.world,v),t=game.time+(v.shade||0)*9,size=length(v)/6
  if(y!=null)v.deck=y-groundY(game.world,v)+(Math.sin(t*1.7)*.05+Math.sin(t*1.07+v.x*.05)*.04)/Math.max(.7,size*.8)
  v.roll=lerp(v.roll||0,(v.lean||0)+Math.sin(t*1.3)*.022/size,.12)
  v.pitch=lerp(v.pitch||0,-(v.rise||0)+Math.sin(t*1.1+1)*.014/size,.08)
}
export function sail(game,input,dt){
  const v=game.vehicle,{top,push}=models[v.type],limit=input.sprint?top:top*.6,gas=clamp(input.z||0,-1,1)
  const speed=v.speed||0
  if(gas>0&&speed<limit)v.speed=Math.min(limit,speed+push*gas*(1.15-speed/top*.75)*dt)
  else if(gas<0)v.speed=Math.max(-3.4,speed-(speed>0?push*1.3:push*.6)*dt)
  else v.speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-(.35+Math.abs(speed)*.16)*dt)
  if(gas>0&&speed>limit)v.speed=Math.max(limit,speed-3*dt)
  if(input.brake)v.speed*=Math.exp(-dt*1.5)
  const helm=clamp(input.x||0,-1,1),bite=clamp(Math.abs(v.speed)/5+(gas?.25:0),0,1)*(1.05-.5*clamp(v.speed/top))
  v.wheel=lerp(v.wheel||0,helm,1-Math.exp(-dt*4))
  v.steer=v.wheel*.5
  const yaw=v.yaw-v.wheel*bite*(v.speed<-.2?-1:1)*(6.4/length(v))**.7*dt
  // The hull keeps sliding the way it was going while the bow comes round.
  const way=forward({x:0,z:0},yaw,v.speed),k=1-Math.exp(-dt*2.4)
  v.vx=lerp(v.vx||0,way.x,k);v.vz=lerp(v.vz||0,way.z,k)
  const at={x:v.x+v.vx*dt,z:v.z+v.vz*dt}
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
      const out=freeWater(game,v,40)
      if(out)Object.assign(v,{x:lerp(v.x,out.x,Math.min(1,dt*3)),z:lerp(v.z,out.z,Math.min(1,dt*3)),yaw:v.yaw+turn(v.yaw,out.yaw)*Math.min(1,dt*3)})
    }
  }
  v.heading=v.yaw
  v.lean=clamp(v.wheel*v.speed*.014,-.24,.24)
  v.rise=clamp((gas>0?.045:0)*clamp(v.speed/4)+clamp(v.speed/top)*.05,0,.1)
  float(game,v)
  // At the helm.
  const stand=({pontoon:[-.95,.55],cruiser:[-.4,.4],sailboat:[-3.9,0],trawler:[2.4,0]})[v.type]||[-.42,.42],up=({pontoon:.52,cruiser:3.05,sailboat:.42,trawler:1.8})[v.type]||.24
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
const room={runabout:9,pontoon:12,cruiser:26,sailboat:30,trawler:42},paints=['#2f6f9f','#b8392f','#1f3d5c','#2e7d6b','#d9a13a','#5d4a7a','#30343a']
let count=0
function newBoat(game,near){
  const {world,focus,rng}=game,type=rng.pick(['runabout','runabout','sailboat','sailboat','cruiser','pontoon','trawler'])
  const p=forward(focus,rng()*Math.PI*2,near+rng()*(430-near)),anchored=type!=='trawler'&&rng()<.3
  if(!open(world,p,anchored?room[type]*.45:room[type],models[type].size[2]))return
  const v={id:'boat'+(++count),type,...p,yaw:rng()*Math.PI*2,color:rng.pick(paints),shade:rng(),speed:0,ai:true,boat:true,anchored,cruise:models[type].top*(type==='runabout'?.3+rng()*.3:.55+rng()*.3)}
  if(fits(game,v,v,v.yaw,2)){if(!anchored)v.speed=v.cruise;return v}
}
function cruise(game,v,dt){
  if(game.time>=(v.think||0)){
    v.think=game.time+.5+v.shade*.3
    const look=30+length(v)*2+v.cruise*7,r=beam(v)+1.5
    let best=0,score=-1e9
    for(const a of [0,.3,-.3,.7,-.7,1.2,-1.2,2,-2,Math.PI]){
      const run=reachOf(game.world,v,v.yaw+a,look,r,tall(v),9)
      const crowd=[game.vehicle,...game.boats].some(b=>b?.boat&&b!==v&&distance(b,v)<60&&Math.abs(turn(v.yaw+a,Math.atan2(b.x-v.x,b.z-v.z)))<.4)?35:0
      const s=run-Math.abs(a)*24-crowd
      if(s>score){score=s;best=a}
      if(!a&&run>=look&&!crowd)break
    }
    v.bearing=v.yaw+best;v.ahead=reachOf(game.world,v,v.yaw,look,r,tall(v),9)
  }
  const want=v.cruise*clamp((v.ahead-length(v))/(12+v.cruise*3),.12,1),change=turn(v.yaw,v.bearing)
  v.speed=lerp(v.speed,want,1-Math.exp(-dt*.7))
  const yaw=v.yaw+clamp(change,-1,1)*Math.min(1,Math.abs(change)*3)*dt*(.55*(6.4/length(v))**.5),at=forward(v,yaw,v.speed*dt)
  if(fits(game,v,at,yaw)){Object.assign(v,at,{yaw})}
  else{v.speed=0;v.think=0;if(fits(game,v,v,yaw))v.yaw=yaw}
  v.lean=v.type==='sailboat'?.12:clamp(-change*v.speed*.012,-.12,.12);v.rise=clamp(v.speed/models[v.type].top)*.04
}
export function moveBoats(game,dt){
  const {world,focus,boats}=game,far=game.drone&&game.drone.y>450
  if(!water(world)||frozen(game)){if(boats.length)game.boats=boats.filter(b=>b===game.vehicle);return}
  if(!far&&game.time>=(game.boatCheck||0)){
    const first=game.boatWorld!==world&&!boats.some(b=>b.ai)
    game.boatWorld=world;game.boatCheck=game.time+.6
    game.boats=boats.filter(b=>b===game.vehicle||b.yours||distance(b,focus)<560&&open(world,b,1))
    for(let i=0;i<(first?70:8)&&game.boats.filter(b=>b.ai).length<11;i++){const b=newBoat(game,first?45:290);if(b)game.boats.push(b)}
  }
  for(const v of game.boats){
    if(v===game.vehicle||distance(v,focus)>700)continue
    if(v.ai&&!v.anchored)cruise(game,v,dt)
    else{v.speed=0;v.lean=v.rise=0}
    float(game,v)
  }
}
// ---- getting aboard and ashore
// Where a boat could be put in the water beside someone standing on the shore.
export function launchSpot(game,from,most=15){
  const {world}=game
  if(!water(world)||frozen(game)||world.water.levelNear(from,most)==null)return null
  const v={type:'runabout',yaw:0,x:from.x,z:from.z}
  for(let d=3;d<=most;d+=1.5)for(let k=0;k<16;k++){
    const p=forward(from,k*Math.PI/8,d)
    if(!open(world,p,1.3))continue
    let yaw=null,run=39
    for(let a=0;a<12;a++){const r=reachOf(world,p,a*Math.PI/6,90,1.6,2,6);if(r>run&&fits(game,v,p,a*Math.PI/6,.1)){run=r;yaw=a*Math.PI/6}}
    if(yaw!=null)return {...p,yaw}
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
    const s=reachOf(world,p,bearing,900,3,30,30)-distance(p,focus)*.12
    if(s>score){score=s;best={...p,yaw:bearing}}
  }
  return best
}
