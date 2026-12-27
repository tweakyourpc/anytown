import test from 'node:test'
import assert from 'node:assert/strict'
import {countryside} from '../src/county.js'
import {touchesVehicle} from '../src/driving.js'
import {forward} from '../src/math.js'
import {Simulation} from '../src/simulation.js'
import {prepare} from '../src/world.js'

const start=()=>{const g=new Simulation(prepare(countryside()));g.people=[];return g}
const inside=g=>!g.vehicle&&g.cars.some(c=>touchesVehicle(g.player,c,0))

test('A car that rolls up to someone on foot never ends up around them',()=>{
  const g=start(),mine=g.cars[0]
  g.cars=[mine]
  const car={...mine,id:'traffic',owned:false,ai:false,speed:0,...forward(g.player,g.player.yaw,-3.4),yaw:g.player.yaw,edge:null}
  g.cars.push(car)
  for(let i=0;i<240;i++){
    // Slow traffic, straight through the spot where the player stands.
    Object.assign(car,forward(car,car.yaw,1.5/60))
    g.tick(1/60)
    assert.ok(!inside(g),'inside the car after '+i+' frames')
  }
})
test('Standing inside a stopped car, one steps out beside it',()=>{
  for(const along of [-1.6,0,1.6])for(const across of [-.5,0,.5]){
    const g=start(),car=g.cars[0]
    Object.assign(g.player,forward(car,car.yaw,along,across));g.tick(1/60)
    assert.ok(!inside(g));assert.ok(Math.hypot(g.player.x-car.x,g.player.z-car.z)<4,'only just beside it')
  }
})
test('A portal to a spot where a car stands lets one out beside the car',()=>{
  const g=start(),car=g.cars[0],away={...car,...forward(car,car.yaw,60)}
  g.cars.push({...away,id:'waiting',ai:false,owned:false})
  g.openPortal({kind:'local',x:away.x,z:away.z,name:'Over there'})
  g.usePortal();g.tick(1/60)
  assert.ok(Math.hypot(g.player.x-away.x,g.player.z-away.z)<8);assert.ok(!inside(g))
})
