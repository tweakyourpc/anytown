import {groundY} from './elevation.js'
import {clamp,forward} from './math.js'

// The drone flies on past the loaded streets: from high up only the country is
// drawn (aerial.js), and streets load again wherever it comes down.
export const ceiling=12000,streets=500
// Streets are worth loading when the drone is low and slow enough to see them.
export const streetsBelow=({drone})=>drone.y<streets&&Math.hypot(drone.vx||0,drone.vz||0)<170
export const within=({limit:l},p,margin=0)=>p.x>l.x0+margin&&p.x<l.x1-margin&&p.z>l.z0+margin&&p.z<l.z1-margin
// The higher it flies, the faster it goes, so the ground always moves by at a similar pace.
export const pace=y=>1+Math.max(0,y-60)/75
const beneath=(game,p)=>within(game.world,p)?groundY(game.world,p):game.country?.(p)??game.drone.base??0

export function fly(game,input,dt){
  const drone=game.drone,quick=pace(drone.y),step=dt*(input.sprint?53:19.87),bounds=game.world.limit
  let p=forward(drone,input.heading,(input.z||0)*step*quick,-(input.x||0)*step*quick)
  if(!game.roams)p={x:clamp(p.x,bounds.x0,bounds.x1),z:clamp(p.z,bounds.z0,bounds.z1)}
  drone.x=p.x;drone.z=p.z
  drone.y=clamp(drone.y+((input.brake?1:0)-(input.crouch?1:0))*step*Math.max(1,drone.y/90),2,game.roams?ceiling:315)
}
// Low down the drone follows the ground. Higher up it flies level, over hill and dale.
export function settle(game,dt){
  const drone=game.drone,ground=beneath(game,drone),loose=clamp((drone.y-60)/240)
  if(drone.base==null||!loose)drone.base=ground
  else{
    const next=drone.base+(ground-drone.base)*(1-Math.exp(-dt*(60*(1-loose)**6+.15)))
    drone.base=clamp(next,ground-drone.y+20,ground+drone.y)
  }
  drone.vx=(drone.x-(drone.wasX??drone.x))/dt;drone.vz=(drone.z-(drone.wasZ??drone.z))/dt
  drone.wasX=drone.x;drone.wasZ=drone.z
}
