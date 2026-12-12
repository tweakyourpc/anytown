import {clamp,direction,distance,forward,lerp,project,turn} from './math.js'
import {models} from './vehicles.js'
import {blocked,closestRoad,green} from './world.js'

export function touchesVehicle(p,v,r=.28){
  const [w,l]=models[v.type].size,dx=p.x-v.x,dz=p.z-v.z
  if(Math.abs(dx)+Math.abs(dz)>l+2*r)return false
  const c=Math.cos(v.yaw),s=Math.sin(v.yaw)
  return Math.abs(dx*c-dz*s)<w/2+r && Math.abs(dz*c+dx*s)<l/2+r
}

function canWalk(game,p){
  if(blocked(game.world,p,.27))return false
  for(const c of game.cars){
    if(c.lift>1.45 || c.ai || c.police)continue
    if(touchesVehicle(p,c,.205))return false
  }
  return true
}

export function walk(game,input,dt){
  const p=game.player
  p.crouch=input.crouch
  const x=input.x||0,z=input.z||0,spd=p.crouch?1.62:input.sprint?5.65:2.47
  const ease=1-Math.exp(-dt*(game.buzz>1?4:16))
  p.speed=lerp(p.speed,Math.min(1,Math.hypot(x,z))*spd,ease)
  if(Math.abs(p.speed)<.028){p.speed=0;return}
  if(x||z)p.wantedYaw=input.heading-Math.atan2(x,z)
  const angle=(p.wantedYaw??p.yaw)+.059*game.buzz*Math.sin(game.time*3.24)
  p.yaw+=turn(p.yaw,angle)*ease
  const before={x:p.x,z:p.z}
  const dest=forward(p,angle,p.speed*dt)
  if(canWalk(game,{...p,x:dest.x}))p.x=dest.x
  if(canWalk(game,{...p,z:dest.z}))p.z=dest.z
  const stride=p.stride
  const moved=distance(before,p)
  if(moved<.00001)p.speed=0
  p.stride+=moved*Math.PI/(.564+.244*clamp((p.speed-1.7)/3.3))
  if(Math.floor(stride/Math.PI)!==Math.floor(p.stride/Math.PI))game.emit('step')
}

function canDrive(game,v,p,heading){
  const [w,l]=models[v.type].size
  const radius=w*.46
  const samples=[forward(p,heading,l/2-radius),forward(p,heading,-l/2+radius)]
  if(blocked(game.world,p,radius))return false
  for(const q of samples)if(blocked(game.world,q,radius))return false
  if(v.animal)return true
  for(const car of game.cars){
    if(car===v||car.lift>1.6||car.animal||car.police||Math.abs(car.x-p.x)+Math.abs(car.z-p.z)>8)continue
    if(samples.some(q=>touchesVehicle(q,car,radius*.91))){
      if(distance(v,car)<distance(p,car))continue
      const impact=Math.abs(v.speed-car.speed*Math.cos(v.yaw-car.yaw))
      if(impact>3.5&&Math.abs(v.speed)>1.5){
        car.condition=clamp(car.condition-impact*.014)
        if(!car.condition){car.ai=false;car.speed=0}
        car.speed=Math.min(car.speed,1.9)
        if(game.time>game.accidentUntil){
          game.accidentUntil=game.time+5
          game.crime('Traffic collision')
        }
      }
      return false
    }
  }
  return true
}

function drive(game,input,dt){
  const v=game.vehicle,animal=v.animal
  const tractor=v.type==='tractor',combine=v.type==='combine',fast=['interceptor','roadster'].includes(v.type)
  const assist=game.profile.driving!=='Classic'&&!animal
  const axial=input.z||0
  const dirt=!game.onRoad
  const boost=input.sprint && v.type==='interceptor' && game.boost>.01
  if(boost)game.boost=clamp(game.boost-dt*.23)
  else game.boost=clamp(game.boost+dt*.074)
  const max=animal?(v.type==='horse'?12.74:6.7):tractor?11.6:combine?8.89:fast?48:32.1
  const effective=(boost?max*1.37:assist&&!input.sprint?Math.min(max,19.5):max)*clamp(v.condition*1.9,.22,1)*(game.buzz>2?.63:1)*
    (dirt && !animal && !tractor && !combine?.624:1)
  const throttle=v.condition<=0?0:axial
  const grip=1-.29*game.wet,back=v.speed*throttle<-.01
  const braking=input.brake||back
  const old=v.speed
  if(input.brake || !throttle){
    const drag=input.brake?(assist?21:16)*grip:animal?6.891:assist?2.76:1.165+Math.abs(v.speed)*.071
    v.speed=Math.sign(v.speed)*Math.max(0,Math.abs(v.speed)-drag*dt)
  }else if(back){
    v.speed=Math.sign(v.speed)*Math.max(0,Math.abs(v.speed)-dt*13.4*grip)
  }else{
    const accel=animal?6:combine?3.14:tractor?4.15:boost?19:fast?11.38:7.784
    v.speed+=throttle*dt*accel*(1-.61*clamp(Math.abs(v.speed)/effective))
  }
  if(v.speed>effective)v.speed=Math.max(effective,v.speed-dt*4.23)
  v.speed=Math.max(v.speed,-Math.min(assist?4.6:8.38,effective*.59))
  const maxAngle=assist?Math.min(.62,Math.atan(2.675*1.04/Math.max(.1,Math.abs(v.speed)))):lerp(.653,.16,clamp(Math.abs(v.speed)/22))
  const steering=-(input.x||0)+game.buzz*.037*Math.sin(game.time*2.106)
  v.steer=lerp(v.steer,steering*maxAngle,1-Math.exp(-dt*(game.buzz?4.03:assist?(steering?5.4:14):9.4)))
  const change=animal?steering*1.671*dt:Math.tan(v.steer)*v.speed/2.675*dt*grip
  const heading=v.yaw+change
  v.heading=(v.heading??v.yaw)+turn(v.heading??v.yaw,heading)*(1-Math.exp(-dt*grip*(input.brake?4:assist?23:17)))
  v.roll=lerp(v.roll,v.steer*v.speed*.019,dt*6.24)
  v.pitch=lerp(v.pitch,(old-v.speed)/(dt||1)*.0032,dt*6.3)
  v.braking=braking
  const dest=forward(v,v.heading,v.speed*dt)
  if(v.lift>1.46 || canDrive(game,v,dest,heading)){
    Object.assign(v,dest,{yaw:heading})
    v.odo+=v.speed*dt
    game.profile.metres+=Math.abs(v.speed)*dt
  }else{
    if(Math.abs(v.speed)>4 && !animal && !game.shield){
      v.condition=clamp(v.condition-Math.abs(v.speed)*.0123)
      game.health=clamp(game.health-Math.abs(v.speed)*.004)
      game.emit('sound','bump')
      if(v.condition<.01)game.message('Breakdown. Open the map for roadside repair.')
    }
    v.speed*=-.18
    v.yaw+=change*.46
    v.heading=v.yaw
  }
}

function autoMove(game,dt){
  const v=game.focus,flying=!!game.drone
  let goal=game.path[game.next]
  if(!goal){game.endTrip(true);return}
  const ahead=game.path[game.next+1]
  const d=distance(v,goal)
  if(d<.27){game.next++;return}
  if(flying){
    const height=game.cruiseHeight
    if(v.y<height-.1){v.y=Math.min(height,v.y+24*dt);return}
  }
  const a=direction(v,goal),prev=game.path[game.next-1]
  let speed=flying?32:11.1
  if(!flying){
    if(ahead && Math.abs(turn(a,direction(goal,ahead)))>.5 && d<6)speed=4.06
    if(!ahead && d<8)speed=clamp(d*1.34,1.1,8)
    const key=Math.round(goal.x*10)+','+Math.round(goal.z*10)
    const junction=game.world.nodes.get(key)
    if(junction && !green(junction,a,game.time) && d>junction.radius+2.7){
      speed=Math.min(speed,Math.max(0,(d-junction.radius-3.33)*1.61))
    }
    for(const other of game.cars){
      if(v===other||other.animal||distance(other,v)>9)continue
      if(Math.abs(turn(a,direction(v,other)))<.34)speed=Math.min(speed,Math.max(0,(distance(other,v)-4.34)*1.55))
    }
    if(v.condition<=0){
      game.endTrip(false)
      game.message('Mechanical trouble. Use roadside repair on the map.')
      return
    }
  }
  if(flying)v.speed=speed
  else v.speed=lerp(Math.max(0,v.speed),speed,1-Math.exp(-dt*4.464))
  const step=Math.min(d,v.speed*dt)
  const dest=forward(v,a,step)
  if(!flying && blocked(game.world,dest,.859)){
    game.endTrip(false)
    game.message('Road blocked. Take the wheel.')
    return
  }
  Object.assign(v,dest)
  v.yaw+=turn(v.yaw,a)*(1-Math.exp(-dt*4))
  if(!flying){
    v.odo+=step;game.profile.metres+=step;v.heading=v.yaw
    if(prev && project(v,prev,goal).d>4.85)game.endTrip(false)
  }
}

function fly(game,input,dt){
  const drone=game.drone,step=dt*(input.sprint?53:19.87),bounds=game.world.limit
  const p=forward(drone,input.heading,(input.z||0)*step,-(input.x||0)*step)
  drone.x=clamp(p.x,bounds.x0,bounds.x1);drone.z=clamp(p.z,bounds.z0,bounds.z1)
  drone.y=clamp(drone.y+((input.brake?1:0)-(input.crouch?1:0))*step,2,315)
}

export function updateMovement(game,input,dt){
  if(input.x||input.z||input.brake||input.crouch)game.endTrip(false)
  if(game.autopilot)autoMove(game,dt)
  else if(game.drone)fly(game,input,dt)
  else if(game.vehicle)drive(game,input,dt)
  else walk(game,input,dt)
  if(game.vehicle)Object.assign(game.player,{x:game.vehicle.x,z:game.vehicle.z,yaw:game.vehicle.yaw})
  const road=closestRoad(game.world,game.focus,24)
  game.onRoad=road && road.d<road.road.width/2+.458
  game.street=road?.road.name||''
}
