import test from 'node:test'
import assert from 'node:assert/strict'
import {countryside} from '../src/county.js'
import {prepare} from '../src/world.js'
import {Simulation} from '../src/simulation.js'
import {ceiling,pace,streetsBelow,within} from '../src/drone.js'
import {simulated} from '../src/flights.js'

const town=()=>new Simulation(prepare(countryside()))
const fly=(g,seconds,input)=>{for(let i=0;i<seconds*60;i++)g.tick(1/60,{heading:0,...input})}
test('Where streets stream in, the drone leaves them behind and climbs miles high',()=>{
  const g=town(),l=g.world.limit
  g.fly(true);fly(g,30,{z:1,sprint:true})
  assert.ok(within(g.world,g.drone,-1),'a town without more map keeps the drone inside')
  fly(g,20,{brake:true});assert.equal(g.drone.y,315)
  g.roams=true
  fly(g,60,{z:1,sprint:true,brake:true})
  assert.ok(!within(g.world,g.drone,-2000),'far beyond the loaded streets')
  assert.equal(g.drone.y,ceiling)
  assert.ok(g.body.x>l.x0&&g.body.x<l.x1&&g.body.z>l.z0&&g.body.z<l.z1,'the player stays where they were')
  assert.ok(pace(29)===1&&pace(3000)>pace(300))
  assert.ok(!streetsBelow(g),'no streets are fetched from up there')
})
test('High up the drone flies level over a hill, low down it follows the ground',()=>{
  const g=town();g.world.relief=x=>x>0?120:0
  g.fly(true);const at=y=>{Object.assign(g.drone,{x:-5,z:0,y,base:0});g.tick(1/60,{heading:0});g.drone.x=5;g.tick(1/60,{heading:0});return g.drone.base+g.drone.y}
  assert.ok(Math.abs(at(300)-300)<2);assert.ok(Math.abs(at(20)-140)<.01)
  assert.ok(at(100)>=139.9,'never inside the hill')
})
test('A portal from the drone brings the player and the car to the nearest road',()=>{
  const g=town(),events=[];g.emit=(k,v)=>events.push([k,v])
  g.interact();const car=g.vehicle;assert.ok(car)
  const seg=g.world.segments.filter(s=>s.width>=6&&s.len>40).sort((a,b)=>Math.hypot(b.x-car.x,b.z-car.z)-Math.hypot(a.x-car.x,a.z-car.z))[0]
  g.fly(true);Object.assign(g.drone,{x:seg.x+4,z:seg.z+4,y:200});g.summon()
  assert.equal(g.vehicle,car);assert.equal(g.crossing,null)
  assert.ok(Math.hypot(car.x-seg.x,car.z-seg.z)<60);assert.ok(Math.hypot(g.player.x-car.x,g.player.z-car.z)<.01)
  assert.deepEqual(events.filter(e=>e[0]==='camera').at(-1),['camera','return'])
  assert.ok(events.some(e=>e[0]==='portal'&&e[1].arrived));assert.ok(g.world.props.includes(g.ring.prop))
  g.fly(false);fly(g,8,{});assert.equal(g.ring,null);assert.ok(!g.world.props.some(p=>p.type==='portal'))
})
test('With no road in reach nothing moves, and unloaded streets are waited for',()=>{
  const g=town();g.roams=true;g.interact();const at={x:g.body.x,z:g.body.z}
  g.fly(true);Object.assign(g.drone,{x:90000,z:0});g.summon()
  assert.ok(g.crossing,'waits for the streets there');assert.deepEqual({x:g.body.x,z:g.body.z},at)
  g.crossing={x:0,z:0};g.world.streets={near:()=>[]};g.arrive()
  assert.equal(g.crossing,null);assert.ok(g.drone);assert.deepEqual({x:g.body.x,z:g.body.z},at)
})
test('Simulated flights are the same for everyone, move as they say, and are never missing for long',()=>{
  const time=1.798e12
  for(const here of [{lat:27.5,lon:-82.57},{lat:35.6,lon:-82.55},{lat:47,lon:-107},{lat:37.78,lon:-122.42}]){
    const rows=simulated(here,time),later=simulated(here,time+1000)
    assert.deepEqual(rows,simulated(here,time))
    assert.ok(rows.length>1&&rows.length<=24&&rows.every(r=>r.simulated&&r.d<=45&&r.alt>=160&&r.alt<12500))
    for(const r of rows.filter(r=>r.d<40)){
      const k=Math.cos(here.lat*Math.PI/180),e=(r.lon+0)*111195*k+Math.sin(r.track)*r.speed,n=r.lat*111195+Math.cos(r.track)*r.speed
      assert.ok(later.some(q=>q.name===r.name&&Math.hypot(q.lon*111195*k-e,q.lat*111195-n)<25),r.name)
    }
  }
})
