import {yieldToAnimals} from './herd.js'
import {aloft,soar} from './jetpack.js'
import {fly} from './drone.js'
import {sail} from './boats.js'
import {deck,roadAtHeight,sameLevel,groundY} from './elevation.js'
import {clamp,direction,distance,forward,lerp,project,turn} from './math.js'
import {models} from './vehicles.js'
import {blocked,clearSpot,closestRoad} from './world.js'
import {settle,sweep} from './collisions.js'
import {lights,obey} from './traffic.js'
import {afloat,hold,perch,standing} from './rails.js'

export function touchesVehicle(p,v,r=.28){
  const [w,l]=models[v.type].size,dx=p.x-v.x,dz=p.z-v.z
  if(Math.abs(dx)+Math.abs(dz)>l+2*r)return false
  const c=Math.cos(v.yaw),s=Math.sin(v.yaw)
  return Math.abs(dx*c-dz*s)<w/2+r && Math.abs(dz*c+dx*s)<l/2+r
}

// Nobody on foot is ever inside a car, however they or it got there: they step out on the
// nearer side. Without this, a head comes through the roof.
export function stepClear(game){
  const p=game.player,level=p.deck||0
  if(game.vehicle||game.drone||game.transit||game.climbing||game.riding||aloft(game))return
  const inside=(at,r)=>game.cars.find(c=>!c.animal&&!c.boat&&!((c.lift||0)>1.45)&&Math.abs((c.deck||0)-level)<2&&touchesVehicle(at,c,r))
  const car=inside(p,.1)
  if(!car)return
  const [w,l]=models[car.type].size,dx=p.x-car.x,dz=p.z-car.z,c=Math.cos(car.yaw),s=Math.sin(car.yaw)
  const along=clamp(dz*c+dx*s,-l/2,l/2),near=dx*c-dz*s<0?-1:1,out=w/2+.34
  const free=at=>!blocked(game.world,at,.27,level)&&!inside(at,.2)
  const spot=[[along,near*out],[along,-near*out],[l/2+.4,0],[-l/2-.4,0]].map(([a,b])=>({...forward(car,car.yaw,a,b),deck:level})).find(free)||clearSpot(game.world,p,.3,8,car)
  if(spot){p.x=spot.x;p.z=spot.z}
}
function canWalk(game,p){
  if(game.foundryCar&&touchesVehicle(p,game.foundryCar,.205))return false
  if(blocked(game.world,p,.27,p.deck??game.player.deck??0))return false
  for(const c of game.cars){
    if(c.lift>1.45 || c.ai)continue
    if(touchesVehicle(p,c,.205))return false
  }
  return true
}

export function walk(game,input,dt){
  const p=game.player
  if(game.climbing){
    // On a ladder: W/S climbs, position pinned to the ladder line. Reaching
    // the top steps onto the platform floor; the bottom steps off.
    const c=game.climbing,gy=groundY(game.world,p),dir=(input.z||0)>0?1:(input.z||0)<0?-1:0
    c.y=clamp(c.y+dir*2.1*dt,gy,c.ladder.topY)
    p.x=c.ladder.x;p.z=c.ladder.z;p.yaw=c.ladder.yaw;p.wantedYaw=c.ladder.yaw;p.speed=0
    p.crouch=false;p.deck=c.y-gy
    p.stride+=Math.abs(dir)*2.1*dt*2.2
    if(c.y>=c.ladder.topY&&dir>0){
      game.climbing=null;p.deck=0
      p.x=c.ladder.px;p.z=c.ladder.pz
      game.message('Top of the silo — mind the edge')
    }else if(c.y<=gy+.01&&dir<0){
      game.climbing=null;p.deck=0
    }
    return
  }
  p.crouch=input.crouch
  const x=input.x||0,z=input.z||0,spd=p.crouch?1.62:input.sprint?5.65:2.47
  const ease=1-Math.exp(-dt*16)
  p.speed=lerp(p.speed,Math.min(1,Math.hypot(x,z))*spd,ease)
  if(Math.abs(p.speed)<.028){p.speed=0;return}
  if(x||z)p.wantedYaw=input.heading-Math.atan2(x,z)
  const angle=p.wantedYaw??p.yaw
  p.yaw+=turn(p.yaw,angle)*ease
  const before={x:p.x,z:p.z}
  const step=forward(p,angle,p.speed*dt),y=standing(game.world,p),dest=hold(game.world,p,step,.27,y)||step
  if(afloat(game.world,dest,y)&&!afloat(game.world,p,y)){p.speed=0;return}
  if(canWalk(game,{...p,x:dest.x}))p.x=dest.x
  if(canWalk(game,{...p,z:dest.z}))p.z=dest.z
  const stride=p.stride
  const moved=distance(before,p)
  if(moved<.00001)p.speed=0
  p.stride+=moved*Math.PI/(.564+.244*clamp((p.speed-1.7)/3.3))
  if(Math.floor(stride/Math.PI)!==Math.floor(p.stride/Math.PI))game.emit('step')
}

// A car meeting a guardrail is kept on the road and turned along it, losing the
// speed it had toward the rail.
function guard(game,v,dest,heading,dt){
  const {world}=game,[w,l]=models[v.type].size,r=w*.46,reach=l/2-r,y=standing(world,v)
  let at=dest,yaw=null
  for(const d of [0,reach,-reach]){
    const p=forward(at,heading,d),held=hold(world,forward(v,v.yaw,d),p,r,y)
    if(held){at={x:at.x+held.x-p.x,z:at.z+held.z-p.z};yaw=held.yaw}
  }
  if(yaw===null)return null
  const way=v.speed<0?heading+Math.PI:heading,off=turn(way,Math.abs(turn(way,yaw))<Math.PI/2?yaw:yaw+Math.PI),into=Math.abs(Math.sin(off))
  if(into*Math.abs(v.speed)>4&&!v.scraping)game.emit('sound','bump')
  v.scraping=true
  v.speed*=1-into*Math.min(1,dt*9)
  v.slide=null
  return {at,heading:heading+clamp(off,-1,1)*Math.min(1,dt*Math.min(5,Math.abs(v.speed)*.6))}
}

function canDrive(game,v,p,heading){
  const y=standing(game.world,v)
  if(afloat(game.world,p,y)||afloat(game.world,forward(p,heading,models[v.type].size[1]/2),y))return false
  const [,l]=models[v.type].size
  const radius=models[v.type].size[0]*.46
  if(blocked(game.world,p,radius,v.deck||0))return false
  for(const q of [forward(p,heading,l/2-radius),forward(p,heading,-l/2+radius)])if(blocked(game.world,q,radius,v.deck||0))return false
  return true
}

function drive(game,input,dt){
  const v=game.vehicle,animal=v.animal
  const tractor=v.type==='tractor',combine=v.type==='combine',fast=['roadster','larkspur'].includes(v.type)
  const assist=game.profile.driving!=='Classic'&&!animal
  const axial=input.z||0
  const dirt=!game.onRoad
  const max=animal?(v.type==='horse'?12.74:6.7):tractor?11.6:combine?8.89:models[v.type].top||(fast?48:32.1)
  const effective=(assist&&!input.sprint?Math.min(max,19.5):max)*
    (dirt && !animal && !tractor && !combine?.624:1)
  const throttle=axial
  const {depth,ice}=game.conditions
  const snow=animal?0:clamp(depth/.32)
  const grip=animal?1:clamp(1-(game.gravel?.27:0)-.29*game.wet-.31*snow-.73*ice,.115,1)
  const back=v.speed*throttle<-.01
  const braking=input.brake||back
  const old=v.speed
  if(input.brake || !throttle){
    const drag=input.brake?(assist?21:16)*grip:animal?6.891:((assist?2.76:1.165)+Math.abs(v.speed)*.071)*(1-ice*.77)+snow*.83+(game.gravel?1.05:0)
    v.speed=Math.sign(v.speed)*Math.max(0,Math.abs(v.speed)-drag*dt)
  }else if(back){
    v.speed=Math.sign(v.speed)*Math.max(0,Math.abs(v.speed)-dt*13.4*grip)
  }else{
    const engine=animal?6:combine?3.14:tractor?4.15:fast?11.38:7.784
    // Above the limit a stronger engine must not outpull the 4.23 m/s² slowdown below.
    const accel=v.speed>=effective?Math.min(engine,7.784):engine
    v.speed+=throttle*dt*accel*Math.sqrt(grip)*(1-.61*clamp(Math.abs(v.speed)/effective))
  }
  if(v.speed>effective)v.speed=Math.max(effective,v.speed-dt*4.23)
  v.speed=Math.max(v.speed,-Math.min(assist?4.6:8.38,effective*.59))
  const maxAngle=assist?Math.min(.62,Math.atan(2.675*1.04/Math.max(.1,Math.abs(v.speed)))):lerp(.653,.16,clamp(Math.abs(v.speed)/22))
  const steering=-(input.x||0)
  // Keyboard lane hold (assisted only): with no steer input, gently align with the road.
  let steerTarget=steering
  if(assist&&!steering&&Math.abs(v.speed)>3&&game.onRoad){
    const near=closestRoad(game.world,v,3.5)
    if(near?.road&&near.road.len>25){
      const seg=near.road
      const travel=Math.abs(turn(v.yaw,seg.yaw))<=Math.abs(turn(v.yaw,seg.yaw+Math.PI))?seg.yaw:seg.yaw+Math.PI
      steerTarget=clamp(turn(v.yaw,travel)*.9,-.18,.18)
    }
  }
  v.steer=lerp(v.steer,steerTarget*maxAngle,1-Math.exp(-dt*(assist?(input.x?(input.keysSteer?3.4:5.4):10):9.4)))
  const yawRate=Math.tan(v.steer)*v.speed/2.675*Math.sqrt(grip)
  v.yawRate=lerp(v.yawRate||0,yawRate,1-Math.exp(-dt*(36*(1-ice)+2.5)))
  const change=(animal?steering*1.671*dt:v.yawRate*dt)+(v.spin||0)*dt
  const heading=v.yaw+change
  v.heading=(v.heading??v.yaw)+turn(v.heading??v.yaw,heading)*(1-Math.exp(-dt*grip*(1-.77*ice)*(input.brake?4:assist?23:17)))
  v.roll=lerp(v.roll,v.steer*v.speed*.019,dt*6.24)
  v.pitch=lerp(v.pitch,(old-v.speed)/(dt||1)*.0032,dt*6.3)
  v.braking=braking
  const moved=forward(v,v.heading,v.speed*dt)
  if(v.slide){moved.x+=v.slide.x*dt;moved.z+=v.slide.z*dt}
  settle(v,dt)
  const held=v.lift?null:guard(game,v,moved,heading,dt),way=held?held.heading:heading
  if(held)v.heading=way;else v.scraping=false
  const goal=held?held.at:moved,dest=animal?goal:sweep(game,v,goal)
  if(yieldToAnimals(game,v,dest,way,models[v.type].size)){
    v.speed=0
    v.slide=null
    return
  }
  if(v.lift>1.46 || canDrive(game,v,dest,way)){
    Object.assign(v,dest,{yaw:way})
    v.odo+=v.speed*dt
    game.profile.metres+=Math.abs(v.speed)*dt
  }else{
    if(Math.abs(v.speed)>4 && !animal)game.emit('sound','bump')
    v.yawRate=0;v.speed*=-.18;v.slide=null;v.spin=0
    // Keep the last clear orientation so reversing retraces the approach.
    v.heading=v.yaw
  }
}

const limitsMph={motorway:65,trunk:55,primary:45,secondary:40,tertiary:35,residential:25,living_street:15,unclassified:30,service:15,ramp:45}
const keyOf=p=>Math.round(p.x*10)+','+Math.round(p.z*10)

// Turn the centerline route into lanes on the right-hand side of each street.
function lanes(game){
  if(game.lanes?.path===game.path)return game.lanes
  const {world}=game,path=game.path,legs=[]
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],len=distance(a,b)
    if(len<.05)continue
    const yaw=direction(a,b),from=world.nodes.get(keyOf(a)),to=world.nodes.get(keyOf(b))
    const seg=from?.links.find(e=>e.to===to)?.seg||closestRoad(world,{x:(a.x+b.x)/2,z:(a.z+b.z)/2},20)?.road
    const off=seg?.laneOffset??1.3
    legs.push({a:forward(a,yaw,0,-off),b:forward(b,yaw,0,-off),yaw,len,seg,node:to&&(to.links.length>=3||to.signal!==undefined)?to:null,end:to||null})
  }
  const car=game.focus
  if(legs.length&&distance(car,legs[0].a)>1.5){
    const a={x:car.x,z:car.z},b=legs[0].a
    legs.unshift({a,b,yaw:direction(a,b),len:distance(a,b),seg:legs[0].seg,node:null,end:null,pullout:legs[0]})
  }
  game.lanes={path,legs,leg:0}
  return game.lanes
}
function along(legs,i,p){
  const leg=legs[i],dx=leg.b.x-leg.a.x,dz=leg.b.z-leg.a.z
  const t=((p.x-leg.a.x)*dx+(p.z-leg.a.z)*dz)/(leg.len*leg.len||1)
  return {t,x:leg.a.x+dx*clamp(t),z:leg.a.z+dz*clamp(t)}
}

function autoMove(game,dt){
  const v=game.focus,flying=!!game.drone
  if(flying){
    const goal=game.path[game.next]
    if(!goal){game.endTrip(true);return}
    const d=distance(v,goal)
    if(d<.27){game.next++;return}
    const height=game.cruiseHeight
    if(v.y<height-.1){v.y=Math.min(height,v.y+24*dt);return}
    const a=direction(v,goal)
    v.speed=32
    Object.assign(v,forward(v,a,Math.min(d,v.speed*dt)))
    v.yaw+=turn(v.yaw,a)*(1-Math.exp(-dt*4))
    return
  }
  const plan=lanes(game),{legs}=plan
  if(!legs.length){game.endTrip(true);return}
  while(plan.leg<legs.length-1&&along(legs,plan.leg,v).t>=1){plan.leg++;v.waited=0}
  if(plan.leg<legs.length-1){
    const here=along(legs,plan.leg,v),next=along(legs,plan.leg+1,v)
    if(here.t>.5&&next.t>0&&distance(v,next)<distance(v,here)){plan.leg++;v.waited=0}
  }
  const i=plan.leg,leg=legs[i],foot=along(legs,i,v)
  game.next=Math.min(game.path.length-1,i+1)
  if(i===legs.length-1&&(foot.t>=.98||distance(v,leg.b)<1.6)&&v.speed<4){game.endTrip(true);return}
  if(distance(v,foot)>12){game.endTrip(false);return}
  // Distance along the lanes to the end of each upcoming leg.
  let reach=(1-clamp(foot.t))*leg.len
  const [,length]=models[v.type].size
  let desired=(leg.seg?.mph||limitsMph[leg.seg?.kind]||(leg.seg?.width>=9?40:25))*.447
  let ruled=false
  for(let j=i;j<legs.length&&reach<90;j++){
    const after=legs[j+1]
    if(!after){desired=Math.min(desired,Math.sqrt(2*2.2*Math.max(0,reach-.4)));if(reach<.8){game.endTrip(true);return}}
    else{
      const bend=Math.abs(turn(legs[j].yaw,after.yaw))
      const corner=bend>1.2?3.8:bend>.6?6:bend>.25?10:Infinity
      desired=Math.min(desired,Math.sqrt(corner*corner+2*2.6*reach))
      if(legs[j].node)desired=Math.min(desired,lights(game,v,legs[j].node,legs[j].yaw,reach,desired))
      if(!ruled&&legs[j].node){
        desired=Math.min(desired,obey(game,v,legs[j].node,legs[j].seg||{width:6,len:99},legs[j].yaw,reach,desired,dt))
        ruled=true
      }
    }
    reach+=legs[j+1]?.len||0
  }
  // Keep a safe gap to anything in the lane ahead, coming or going.
  const look=[]
  for(let j=i,dist=-clamp(foot.t)*leg.len;j<legs.length&&dist<45;dist+=legs[j].len,j++)look.push([legs[j],dist])
  const ahead=o=>{
    let best=null
    for(const [l,start] of look){
      const dx=l.b.x-l.a.x,dz=l.b.z-l.a.z,t=clamp(((o.x-l.a.x)*dx+(o.z-l.a.z)*dz)/(l.len*l.len||1))
      const side=Math.hypot(l.a.x+dx*t-o.x,l.a.z+dz*t-o.z),at=start+t*l.len
      if(side<1.9&&at>0&&(!best||at<best))best=at
    }
    return best
  }
  // Leaving the curb: wait for a gap in the lane before pulling out.
  if(leg.pullout&&i===0&&foot.t<.6)for(const o of game.cars){
    if(!sameLevel(o,v)||o===v||o.animal||Math.abs(o.speed||0)<1)continue
    const l=leg.pullout,behind=(l.a.x-o.x)*Math.sin(l.yaw)+(l.a.z-o.z)*Math.cos(l.yaw)
    const side=Math.abs((o.x-l.a.x)*Math.cos(l.yaw)-(o.z-l.a.z)*Math.sin(l.yaw))
    if(behind>-4&&behind<30&&side<2.4&&Math.abs(turn(o.yaw,l.yaw))<.8)desired=0
  }
  for(const o of game.cars){
    if(!sameLevel(o,v)||o===v||o.animal||o.lift>1.5||Math.abs(o.x-v.x)+Math.abs(o.z-v.z)>60)continue
    const at=ahead(o)
    if(at===null)continue
    // A stopped car that is waiting for us is not an obstacle to wait for.
    const mx=v.x-o.x,mz=v.z-o.z,fwd=mx*Math.sin(o.yaw)+mz*Math.cos(o.yaw),lat=Math.abs(mx*Math.cos(o.yaw)-mz*Math.sin(o.yaw))
    if(o.ai&&Math.abs(o.speed)<.3&&fwd>0&&fwd<14&&lat<2.4)continue
    const gap=at-length/2-models[o.type].size[1]/2-1.6
    desired=Math.min(desired,Math.sqrt(2*4.5*Math.max(0,gap-1.2)),Math.max(0,gap-1.2)/1.1)
  }
  for(const p of game.people){
    if(!sameLevel(p,v)||p.player||Math.abs(p.x-v.x)+Math.abs(p.z-v.z)>40)continue
    const at=ahead(p)
    if(at!==null)desired=Math.min(desired,Math.sqrt(2*4*Math.max(0,at-length/2-2.2)))
  }
  v.speed+=clamp(desired-v.speed,-8*dt,2.4*dt)
  if(v.speed<0)v.speed=0
  // Two cars that each wait for the other would wait for ever. Longer than any red light
  // lasts, the one in traffic gives up its place.
  game.jam=v.speed<.15?(game.jam||0)+dt:0
  if(game.jam>32){
    const o=game.cars.filter(c=>c.ai&&c!==v&&Math.abs(c.speed||0)<.3&&distance(c,v)<13).sort((a,b)=>distance(a,v)-distance(b,v))[0]
    if(o)game.cars=game.cars.filter(c=>c!==o)
    game.jam=26
  }
  // Steer toward a point a little way down the lane.
  let rest=clamp(3+v.speed*.42,3.6,11),target=null
  for(let j=i,from=foot;j<legs.length;j++){
    const l=legs[j],left=distance(from,l.b)
    if(left>=rest||j===legs.length-1){target=forward(from,l.yaw,Math.min(rest,left));break}
    rest-=left;from=legs[j+1].a
  }
  const want=direction(v,target),sharp=Math.abs(turn(v.yaw,want))
  if(sharp>1.1)v.speed=Math.min(v.speed,2.4)
  const rate=sharp>1.1?1.05:Math.max(.8,v.speed/3.6)
  v.yaw+=clamp(turn(v.yaw,want),-rate*dt,rate*dt)
  const step=v.speed*dt,moved=forward(v,v.yaw,step)
  const dest=sweep(game,v,moved)
  if(yieldToAnimals(game,v,dest,v.yaw,models[v.type].size)){
    v.speed=0
    return
  }
  if(distance(dest,moved)>.01)v.speed=0
  if(blocked(game.world,dest,.45,v.deck||0)&&!blocked(game.world,v,.45)){
    game.endTrip(false)
    game.message('Road blocked. Take the wheel.')
    return
  }
  Object.assign(v,dest)
  v.odo+=step;game.profile.metres+=step;v.heading=v.yaw
}

const inWall=(game,p)=>afloat(game.world,p,standing(game.world,p))||(p===game.vehicle?!canDrive(game,p,p,p.yaw):blocked(game.world,p,.27,p.deck||0))
// Back onto the nearest road, at its own height, facing the way traffic goes.
export function backToRoad(game,p,level,reach=0,along=null){
  // Out on the water the nearest road can be far.
  const spots=[...game.world.streets.near(p,reach||(afloat(game.world,p,standing(game.world,p))?1500:160))].map(road=>{
    const foot=project(p,road.a,road.b),y=deck(road,foot.t,p)
    return {road,foot,y,cost:foot.d+(level!=null?Math.abs(y-level)*2:y<0?-2*y:-y/100)}
  }).sort((a,b)=>a.cost-b.cost)
  // With another car in the way, a little farther along the same road will do.
  for(const {road,foot} of spots)for(const shift of [0,9,-9,18,-18]){
    const t=foot.t+shift/road.len
    if(shift&&(t<0||t>1))continue
    const ahead=road.oneway?road.oneway>0:Math.cos(road.yaw-p.yaw)>=0,yaw=road.yaw+(ahead?0:Math.PI)
    const at={...p,...forward(forward(foot,road.yaw,shift),yaw,0,-road.laneOffset),yaw}
    at.deck=deck(road,t,at)
    const free=p===game.vehicle?canDrive(game,at,at,yaw):!blocked(game.world,at,.27,at.deck)
    if(!free||game.cars.some(c=>c!==p&&c!==along&&distance(c,at)<5))continue
    Object.assign(p,{x:at.x,z:at.z,yaw,deck:at.deck,speed:0})
    if(p===game.vehicle)Object.assign(p,{heading:yaw,yawRate:0,slide:null,spin:0,knock:null})
    else p.wantedYaw=yaw
    game.message('Back on the road.')
    return true
  }
}

export function updateMovement(game,input,dt){
  if(input.x||input.z||input.brake||input.crouch)game.endTrip(false)
  if(game.autopilot)autoMove(game,dt)
  else if(game.drone)fly(game,input,dt)
  else if(game.vehicle?.boat)sail(game,input,dt)
  else if(game.vehicle)drive(game,input,dt)
  else if(!soar(game,input,dt))walk(game,input,dt)
  stepClear(game)
  if(game.vehicle?.boat){
    // At sea there are no lanes, rails or kerbs.
    game.onRoad=game.gravel=false;game.street=''
    return
  }
  let layer=game.drone?null:roadAtHeight(game.world,game.focus)
  if(!game.drone&&!game.climbing&&!game.riding&&!game.transit&&!aloft(game)){
    const p=game.focus,level=p.deck||0
    if(game.world.bridges){
      if(perch(game,p,layer))layer=roadAtHeight(game.world,p)
      p.deck=layer?.y||0
    }
    // Off a bridge onto a building, or wedged in a wall and trying to move.
    const wedged=inWall(game,p),fell=wedged&&(level>p.deck+1||afloat(game.world,p,standing(game.world,p)))
    game.wedged=wedged&&(input.x||input.z)?(game.wedged||0)+dt:0
    if((fell||game.wedged>.8)&&backToRoad(game,p,level)){game.wedged=0;layer=roadAtHeight(game.world,p)}
  }else if(game.world.bridges&&!game.drone&&!game.climbing&&!aloft(game))game.focus.deck=layer?.y||0
  if(game.vehicle)Object.assign(game.player,{x:game.vehicle.x,z:game.vehicle.z,yaw:game.vehicle.yaw})
  const road=layer||closestRoad(game.world,game.focus,24)
  game.onRoad=road && road.d<road.road.width/2+.458
  game.gravel=!!(game.onRoad&&road.road.gravel)
  game.street=(road?.road.name||'')+(game.gravel?' · Gravel':'')
}
