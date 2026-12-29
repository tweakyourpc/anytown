import test from 'node:test'
import assert from 'node:assert/strict'
import {blocked,prepare} from '../src/world.js'
import {deck,roadAtHeight} from '../src/elevation.js'
import {railSpans} from '../src/clearance.js'
import {afloat,hold,perch,reach,standing} from '../src/rails.js'

// A high bridge along z over a river, with a street at each end.
const box=(x0,z0,x1,z1)=>[{x:x0,z:z0},{x:x1,z:z0},{x:x1,z:z1},{x:x0,z:z1}]
const world=prepare({id:'span',osm:true,lat:40,lon:-90,center:{x:0,z:0},limit:{x0:-600,x1:600,z0:-600,z1:600},buildings:[],signals:[],lots:[],aisles:[],subways:[],addresses:[],exitRefs:[],pois:[],towns:[],estimatedHomes:true,
  roads:[{name:'North',kind:'residential',width:8,points:[{x:0,z:-560},{x:0,z:-300}]},{name:'Bridge',kind:'secondary',width:10,bridge:true,layer:1,points:[{x:0,z:-300},{x:0,z:300}]},
    {name:'South',kind:'residential',width:8,points:[{x:0,z:300},{x:0,z:560}]}],
  wet:{areas:[{kind:'river',id:1,ring:box(-600,-200,600,200),holes:[]}],lines:[]}})
const span=world.segments.find(s=>s.bridge),high=deck(span,.5),on=x=>({x,z:0,deck:high})

test('a rail stops what comes at it, from either side, at its own height',()=>{
  assert.ok(high>4,high)
  const y=standing(world,on(0))
  assert.equal(hold(world,on(0),{x:2,z:0},.8,y),null,'room to drive')
  for(const side of [-1,1]){
    const held=hold(world,on(0),{x:side*9,z:.5},.8,y)
    assert.ok(Math.abs(held.x)<5-.22-.8,`held at ${held.x}`)
    assert.equal(held.z,.5,'slides on along the rail')
  }
  assert.equal(hold(world,{x:0,z:0,deck:0},{x:9,z:0},.8,0),null,'nothing in the way underneath')
})
test('under a bridge is still in the water',()=>{
  assert.ok(!afloat(world,on(0),standing(world,on(0))))
  assert.ok(afloat(world,{x:0,z:0},0))
  assert.ok(afloat(world,{x:7,z:0},0))
  assert.ok(!afloat(world,{x:0,z:-260},0),'dry land under the approach')
})
test('nobody steps out of a car over the rail',()=>{
  assert.ok(reach(world,on(0),{x:2,z:0},.2))
  assert.ok(!reach(world,on(3.5),{x:6.3,z:0},.2))
})
test('a shove over the edge puts a car back where it stood',()=>{
  const p={...on(3),speed:9},game={world,vehicle:p}
  assert.equal(perch(game,p,roadAtHeight(world,p)),false)
  Object.assign(p,{x:7.5,z:1})
  assert.equal(perch(game,p,roadAtHeight(world,p)),true)
  assert.deepEqual([p.x,p.z,p.deck],[3,0,high])
  // Being sent somewhere else on purpose is no fall.
  Object.assign(p,{x:200,z:400})
  assert.equal(perch(game,p,null),false)
})
test('people have no sidewalk on a bridge, and raised streets carry a rail',()=>{
  assert.ok(!span.sidewalk)
  assert.ok(world.segments.some(s=>s.sidewalk||s.open))
  for(const s of world.segments)for(const [a,b] of railSpans(world,s,1))assert.ok(s.bridge||deck(s,(a+b)/2/s.len)>1.5)
})
test('A building never reaches into the road above it, and a tower lets the road through',()=>{
  const at=(z,height)=>({points:box(-8,z-6,8,z+6),height,kind:height>20?0:1,rise:height>20?0:1.4,name:''})
  const w=prepare({...world,id:'roofs',bridges:undefined,wet:undefined,waters:undefined,water:undefined,relief:undefined,places:[],props:[],
    buildings:[at(0,high+.9),at(80,40),at(-80,3)],roads:[{name:'Bridge',kind:'secondary',width:10,bridge:true,layer:1,points:[{x:0,z:-300},{x:0,z:300}]},{name:'North',kind:'residential',width:8,points:[{x:0,z:-560},{x:0,z:-300}]},
      {name:'Cross',kind:'residential',width:8,points:[{x:200,z:200},{x:560,z:200}]}]})
  const s=w.segments.find(s=>s.bridge),up=z=>deck(s,(z-s.a.z)/(s.b.z-s.a.z)),low=w.buildings.find(b=>Math.abs(b.z)<1)
  assert.ok(low.height<up(0)-1.2,'the roof stays below the deck')
  for(let z=-120;z<=120;z+=2)for(const x of [-2.5,2.5])assert.ok(!blocked(w,{x,z},.85,up(z)),`free at ${x},${z}`)
  assert.ok(blocked(w,{x:0,z:80},.85,0),'the tower is solid on the ground')
  assert.ok(blocked(w,{x:7,z:80},.85,up(80)),'and beside the road')
})
