import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare} from '../src/world.js'
import {Simulation} from '../src/simulation.js'
import {fits,launchSpot,open,surfaceAt} from '../src/boats.js'
import {MeshBasicMaterial} from 'three'
import {aboard} from '../src/hulls.js'
import {vehicleMesh} from '../src/vehicles.js'
import {groundY} from '../src/elevation.js'
import {lowSun,sunAt} from '../src/sky.js'

const square=(x0,z0,x1,z1)=>[{x:x0,z:z0},{x:x1,z:z0},{x:x1,z:z1},{x:x0,z:z1}]
// A town west of a wide bay, with one bridge across it.
const bay=(over={})=>prepare({id:'bay',name:'Bay',osm:true,lat:27.5,lon:-82.5,center:{x:0,z:0},limit:{x0:-1600,z0:-1600,x1:1600,z1:1600},
  roads:[{points:[{x:-300,z:-400},{x:-300,z:400}],width:8,kind:'residential',name:'Shore Street'},{points:[{x:-300,z:0},{x:0,z:0}],width:8,kind:'residential',name:'Main Street'},
    {points:[{x:0,z:0},{x:700,z:0}],width:10,kind:'primary',name:'Bay Bridge',bridge:true,layer:1},{points:[{x:700,z:0},{x:900,z:0}],width:8,kind:'residential',name:'Far Street'}],
  buildings:[],signals:[],lots:[],aisles:[],rails:[],subways:[],addresses:[],exitRefs:[],pois:[],towns:[],
  wet:{areas:[{kind:'ocean',ring:square(20,-1600,680,1600),holes:[]}],lines:[]},...over})
const run=(g,seconds,input={},each)=>{for(let i=0;i<seconds*60;i++){g.tick(1/60,input);each?.()}}
const start=()=>{const g=new Simulation(bay());g.vehicle=null;Object.assign(g.player,{x:14,z:200,deck:0});return g}

test('From the shore a boat can be launched, sailed and left again',()=>{
  const g=start(),spot=launchSpot(g,g.player);assert.ok(spot)
  assert.equal(launchSpot(g,{x:-250,z:200}),null,'not in the middle of town')
  const offer=g.prompt();assert.equal(offer.kind,'launch');g.interact()
  const v=g.vehicle;assert.equal(v.type,'runabout')
  Object.assign(v,{x:40,yaw:Math.PI/2})
  g.boats=[v];g.boatCheck=1e9 // an empty bay
  run(g,8,{z:1,sprint:true},()=>assert.ok(open(g.world,v,.5),'always on the water'))
  assert.ok(v.x>90&&v.speed>15);assert.ok(Math.abs(groundY(g.world,v)+v.deck-surfaceAt(g.world,v))<.2,'floats at the surface')
  g.interact();assert.equal(g.vehicle,v,'too fast to get out')
  run(g,60,{z:1});assert.ok(v.x<680,'the far shore holds it')
  v.speed=0;g.interact();assert.equal(g.vehicle,null);assert.ok(g.player.x>677,'stepped onto the far shore')
})
test('A building on piles in the water is in the way, and nobody boats on ice',()=>{
  const g=start();assert.ok(open(g.world,{x:200,z:200},2))
  const house={points:square(190,190,210,210),x0:190,z0:190,x1:210,z1:210,height:6};g.world.solids.add(house,house)
  assert.ok(!open(g.world,{x:200,z:200},2));assert.ok(!open(g.world,{x:211,z:200},2));assert.ok(open(g.world,{x:216,z:200},2))
  assert.ok(g.world.water.vast,'a bay does not freeze over')
  g.world.water.vast=false;g.conditions={...g.conditions,temp:-20};run(g,2)
  assert.equal(g.boats.length,0);assert.notEqual(g.prompt()?.kind,'launch')
})
test('Boats pass under a bridge they fit under, and never through its legs or a mast through its deck',()=>{
  const g=start(),{world}=g,s=world.segments.filter(s=>s.bridge)
  assert.ok(s.length);const free=(tall)=>{let n=0;for(let x=30;x<670;x+=2)if(open(world,{x,z:3},1.2,tall))n++;return n}
  assert.ok(free(1.5)>100);assert.equal(free(40),0);assert.ok(free(1.5)<320,'the legs stand in the way')
})
test('Other boats stay on the water, keep apart and get somewhere',()=>{
  const g=start(),from=new Map()
  g.setHour(13);Object.assign(g.player,{x:15,z:300})
  run(g,45,{},()=>{for(const b of g.boats){assert.ok(open(g.world,b,.2));if(!from.has(b))from.set(b,{x:b.x,z:b.z});for(const c of g.boats)assert.ok(b===c||Math.hypot(b.x-c.x,b.z-c.z)>2)}})
  assert.ok(from.size>=5);assert.ok([...from].some(([b,p])=>Math.hypot(b.x-p.x,b.z-p.z)>60));assert.ok(g.boats.every(b=>fits(g,b,b)))
})
test('A portal over open water ends on a boat, and the car follows ashore',()=>{
  const g=start(),car=g.cars.find(c=>c.owned);g.vehicle=car
  g.fly(true);Object.assign(g.drone,{x:350,z:900,y:300});g.summon()
  g.fly(false);assert.equal(g.vehicle.type,'runabout');assert.equal(g.vehicle.carries,car)
  Object.assign(g.vehicle,{x:672,z:150,speed:0,vx:0,vz:0});run(g,1);g.interact()
  assert.equal(g.vehicle,null);assert.ok(Math.hypot(car.x-g.player.x,car.z-g.player.z)<400);assert.ok(car.x>680)
})
test('Sunset on the water puts a boat on open water with the sun low ahead',()=>{
  const g=start();assert.ok(g.watchSun(false));const {alt,dir}=sunAt(g.ms,g.world.lat,g.world.lon)
  assert.ok(alt>2&&alt<5);const v=g.vehicle;assert.ok(v.boat);assert.ok(Math.cos(v.yaw-Math.atan2(dir[0],dir[2]))>.99)
  const dawn=sunAt(lowSun(g.ms,g.world,true),g.world.lat,g.world.lon);assert.ok(dawn.alt<4&&dawn.dir[0]>0,'sunrise is in the east')
  assert.ok(!new Simulation(bay({wet:{areas:[],lines:[]}})).watchSun(false),'nowhere to go without water')
})
test('Streets are not needed once a trip is under way',()=>{
  const sea=bay({roads:[],center:{x:3000,z:0},limit:{x0:1400,z0:-1600,x1:4600,z1:1600},wet:{areas:[{kind:'ocean',ring:square(1400,-1600,4600,1600),holes:[]}],lines:[]}})
  const g=new Simulation(bay());g.world=sea;g.vehicle=null;g.boardAt({x:3000,z:0,yaw:0});run(g,10,{z:1})
  assert.ok(g.vehicle.z>60);assert.throws(()=>bay({roads:[]}),/No connected streets/)
})
test('Everybody aboard is a real person near by, and simple shapes far away',()=>{
  for(const type of ['runabout','pontoon','cruiser','sailboat','trawler','kayak','canoe','inflatable','raft']){
    const v={id:'x',type,ai:true,boat:true,shade:.62,color:'#b8382f',stroke:1,pull:.5},crew=aboard(v)
    assert.ok(crew.length>0,type+' sails alone');assert.equal(aboard({...v,ai:false}).length,0)
    const near=vehicleMesh(v,new MeshBasicMaterial(),null,true),far=vehicleMesh(v,new MeshBasicMaterial(),null,false),people=m=>{let n=0;m.traverse(o=>{if(o.isSkinnedMesh)n++});return n}
    near.userData.pose(1);far.userData.pose(1)
    assert.equal(people(near),crew.length,type);assert.equal(people(far),0)
  }
})
