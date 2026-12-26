import test from 'node:test'
import assert from 'node:assert/strict'
import {countryside} from '../src/county.js'
import {prepare} from '../src/world.js'
import {Simulation} from '../src/simulation.js'
import {renew} from '../src/traffic.js'
import {distance,forward} from '../src/math.js'
import {ride} from '../src/traffic.js'

// Drive flat out on an empty stretch and return the best speed reached.
function topSpeed(crashes){
  const g=new Simulation(prepare(countryside()))
  g.interact()
  const v=g.vehicle,start={x:v.x,z:v.z,yaw:v.yaw,heading:v.yaw}
  for(let n=0;n<crashes;n++){
    const other=ride('sedan',{...forward(v,v.yaw,6),yaw:v.yaw+1},'wall-'+n,'#335')
    g.cars=[v,other];v.speed=14
    for(let i=0;i<60;i++)g.tick(1/60,{z:1})
    Object.assign(v,start,{speed:0,slide:null,spin:0,knock:null})
  }
  g.cars=[v]
  let best=0
  for(let i=0;i<240;i++){g.tick(1/60,{z:1});best=Math.max(best,v.speed)}
  return {best,v,g}
}
test('A car is as fast after thirty crashes as before the first',()=>{
  const fresh=topSpeed(0),used=topSpeed(30)
  assert.ok(fresh.best>5)
  assert.ok(Math.abs(fresh.best-used.best)<.05,fresh.best+' then '+used.best)
  assert.equal(used.v.condition,undefined)
})
test('New traffic and walkers never appear in view, and nobody in view vanishes',()=>{
  const g=new Simulation(prepare(countryside()),{traffic:'Busy'})
  g.interact()
  for(const moved of [0,60,120]){
    Object.assign(g.vehicle,forward(g.vehicle,g.vehicle.yaw,moved))
    const cars=new Set(g.cars),people=new Set(g.people)
    renew(g,g.world)
    for(const v of g.cars)if(!cars.has(v))assert.ok(distance(v,g.body)>=112,v.id)
    for(const v of cars)if(distance(v,g.body)<110)assert.ok(g.cars.includes(v),v.id)
    for(const p of g.people)if(!people.has(p))assert.ok(distance(p,g.body)>=64,p.id)
    for(const p of people)if(distance(p,g.body)<64)assert.ok(g.people.includes(p),p.id)
  }
})
test('Moving traffic carries on when the next map loads',()=>{
  const g=new Simulation(prepare(countryside()),{traffic:'Busy'}),next=prepare(countryside())
  g.interact()
  for(let i=0;i<120;i++)g.tick(1/60,{})
  const moving=g.cars.filter(v=>v.ai&&!v.knock&&distance(v,g.body)<110),at=new Map(moving.map(v=>[v,{x:v.x,z:v.z}]))
  assert.ok(moving.length>2,'some traffic in view: '+moving.length)
  renew(g,next);g.world=next
  const kept=moving.filter(v=>g.cars.includes(v))
  assert.equal(kept.length,moving.length)
  for(const v of kept)assert.ok([...next.nodes.values()].includes(v.edge.from),'on the new map')
  g.tick(1/60,{})
  for(const v of kept)assert.ok(distance(v,at.get(v))<.6,v.id+' jumped '+distance(v,at.get(v)))
})
