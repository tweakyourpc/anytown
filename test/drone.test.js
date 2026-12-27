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
// One long bridge with a street on the ground under it.
const span=()=>{
  const line=(points,extra)=>({points:points.map(([x,z])=>({x,z})),width:9,oneway:0,kind:'secondary',name:'Shore Road',...extra})
  const w=prepare({id:'b',name:'B',lat:40,lon:-90,osm:true,projection:{scale:1,ox:0,oy:0},center:{x:0,z:0},limit:{x0:-900,z0:-900,x1:900,z1:900},
    roads:[line([[-300,0],[300,0]],{name:'High Bridge',kind:'motorway',bridge:true,layer:3}),line([[-300,40],[300,40]])],
    buildings:[],signals:[],lots:[],aisles:[],rails:[],subways:[],surveyedAll:true,addresses:[],exitRefs:[],pois:[],towns:[]})
  return {g:new Simulation(w),high:w.segments.filter(s=>s.name==='High Bridge')}
}
test('On a bridge the drone takes off above the road, not below it',()=>{
  const g=town();g.player.deck=60;g.fly(true)
  assert.equal(g.drone.y,89);g.fly(false);g.player.deck=0;g.fly(true);assert.equal(g.drone.y,29)
})
test('Portals lead onto a bridge: by its name, and from the drone above it',()=>{
  const {g,high}=span(),s=high[0],at={x:s.x,z:s.z}
  const pin=g.upon({name:'High Bridge',x:at.x,z:at.z+45});assert.ok(Math.abs(pin.z-at.z)<1&&pin.deck>5,JSON.stringify(pin))
  const other={name:'Library',x:at.x,z:at.z+45};assert.equal(g.upon(other),other)
  g.fly(true);Object.assign(g.drone,{...at,y:150});g.summon()
  assert.ok(Math.abs(g.body.z-at.z)<8&&g.body.deck>5,JSON.stringify([g.body.z,g.body.deck]))
  // Traffic in both lanes below: the portal opens a little farther along the bridge.
  g.cars.push(...[-1.5,1.5].map((z,i)=>({...g.cars[1],id:'jam'+i,owned:false,x:at.x,z:at.z+z,deck:6.9})))
  g.fly(true);Object.assign(g.drone,{...at,y:150});g.summon()
  assert.ok(Math.abs(g.body.z-at.z)<8&&Math.abs(g.body.x-at.x)>4&&g.body.deck>5,JSON.stringify([g.body.x,g.body.z]))
})
