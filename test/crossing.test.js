import test from 'node:test'
import assert from 'node:assert/strict'
import {costs,lead,reading,spread} from '../src/guide.js'
import {pass} from '../src/tunnels.js'
import {goldenGate,onGoldenGate,roadway} from '../src/golden-gate.js'
import {prepare,route} from '../src/world.js'

const feature=(properties,parts)=>({properties,loadGeometry:()=>parts.map(l=>l.map(([x,y])=>({x,y})))})
const layer=list=>({extent:4096,length:list.length,feature:i=>list[i]})
// A strait across the whole tile with one bridge far to the east.
const tile=side=>({x:0,z:0,side,layers:{
  water:layer([feature({class:'ocean'},[[[-50,1900],[4150,1900],[4150,2200],[-50,2200]]])]),
  transportation:layer([feature({class:'motorway'},[[[3500,0],[3500,4096]]]),feature({class:'secondary'},[[[100,500],[3500,500]]]),feature({class:'secondary'},[[[100,3600],[3500,3600]]]),
    feature({class:'minor'},[[[100,500],[100,1880]]])])}})
test('The way to a far town goes round the water and over the bridge',()=>{
  const box={x0:0,z0:0,side:10000},n=200,cost=costs([tile(10000)],box,n)
  assert.equal(cost[100*n+20],Infinity);assert.ok(cost[100*n+170]<1)
  const at=reading({...box,cell:50,n,far:spread(cost,n,50,[[176*n+5,0]])})
  assert.ok(at({x:8540,z:1220})<at({x:250,z:1220}),'the bridge road is closer to the goal than the opposite shore')
  assert.ok(at({x:250,z:4400})>at({x:250,z:1220}),'a dead end at the water leads away')
  assert.equal(at({x:250,z:5000}),Infinity)
})
test('Long trips are worked out in two steps and stay finite',async()=>{
  const asked=[],g=await lead(async(box,zoom)=>{asked.push(zoom);return [{...tile(box.side),x:box.x0,z:box.z0}]},{x:0,z:0},{x:9000,z:420000})
  assert.equal(asked.length,2);assert.equal(asked[1],11);assert.ok(g.reach<Infinity)
  assert.ok(g.far.some(v=>v>0&&v<Infinity));assert.ok(g.far.every(v=>v>=0))
})
const line=(points,extra={})=>({points:points.map(([x,z])=>({x,z})),width:8,oneway:0,kind:'secondary',name:'Main Street',...extra})
const town=(roads,extra={})=>prepare({id:'t',name:'T',lat:40,lon:-90,osm:true,projection:{scale:1,ox:0,oy:0},center:{x:0,z:0},limit:{x0:-500,z0:-500,x1:500,z1:500},
  roads,buildings:[],signals:[],lots:[],aisles:[],rails:[],subways:[],surveyedAll:true,addresses:[],exitRefs:[],pois:[],towns:[],...extra})
test('A trip leaves by the street that leads there, never by a dead end',()=>{
  // The dead end reaches nearest to the town in the south; only the north leads on.
  const w=town([line([[0,-500],[0,0]]),line([[0,0],[0,480]])]),goal={x:0,z:3000,town:true}
  const end=r=>Math.round(r.at(-1).z)
  assert.equal(end(route(w,{x:3,z:-50},goal,p=>p.z<-400?9000:Infinity)),-500)
  assert.equal(end(route(w,{x:3,z:-50},goal)),-500,'even without a map of the whole way')
})
test('Tunnels connect the streets at both ends, and a car comes out facing away',()=>{
  const w=town([line([[0,-400],[0,-60]]),line([[0,60],[0,400]])],{tunnels:[{points:[{x:0,z:-60},{x:0,z:0}],width:8,oneway:0,name:'Bore'},{points:[{x:0,z:0},{x:0,z:60}],width:8,oneway:0,name:'Bore'}],
    buildings:[{points:[{x:-9,z:-66},{x:9,z:-66},{x:9,z:-50},{x:-9,z:-50}],height:9,kind:0,rise:0,name:''}]})
  assert.equal(w.mouths.length,2);assert.equal(w.buildings.length,0,'nothing stands in the mouth');assert.equal(w.props.filter(p=>p.type==='tunnel').length,2)
  assert.ok(route(w,{x:0,z:-300},{x:0,z:300}).some(p=>p.z>0),'a route leads through')
  const car={x:-2,z:-66,yaw:0,speed:12,deck:0},game={world:w,vehicle:car,body:car,cars:[car],path:[],profile:{metres:0},reroute(){}}
  let dark=0
  for(let i=0;i<200&&(i<30||game.bore);i++){if(pass(game,1/30))dark++;else if(!game.bore)car.z+=car.speed/30;if(game.dark>.9)dark++}
  assert.ok(car.z>60&&dark>5);assert.ok(Math.cos(car.yaw)>.99);assert.equal(car.speed,12)
})
test('One-way tunnels let nobody in at the far end',()=>{
  const w=town([line([[0,-400],[0,-60]]),line([[0,60],[0,400]])],{tunnels:[{points:[{x:0,z:-60},{x:0,z:60}],width:8,oneway:1,name:'Bore'}]})
  assert.deepEqual(w.mouths.map(m=>m.ways.length).sort(),[0,1])
})
test('A bridge that runs out of the loaded map keeps its height',()=>{
  const w=town([line([[0,-400],[0,-200]]),line([[0,-200],[0,500]],{bridge:true,layer:1})])
  const s=w.segments.find(s=>s.bridge&&Math.max(s.a.z,s.b.z)>499),end=s.a.z>s.b.z?s.a:s.b
  assert.ok(end.rise>5,'not down on the ground at the edge: '+end.rise)
})
test('The Golden Gate Bridge stands at its real height wherever a trip began',()=>{
  for(const [lat,lon] of [[37.8198,-122.4786],[37.7749,-122.4194],[37.9,-122.52]]){
    const scale=40075016.686*Math.cos(lat*Math.PI/180)/16384,ox=(lon+180)/360*16384,oy=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192
    const w={projection:{scale,ox,oy},land:{datum:20},center:{x:0,z:0},lat,lon},g=goldenGate(w)
    assert.ok(g&&Math.abs(g.scale-1)<.01)
    assert.ok(Math.abs(roadway(w,g)-57)<.01,'77 m above the sea in the middle')
    assert.ok(onGoldenGate(w,{bridge:true,kind:'motorway',points:[{x:g.x+4,z:g.z}]}))
    assert.ok(!onGoldenGate(w,{bridge:true,kind:'motorway',points:[{x:g.x+90,z:g.z}]}))
  }
  assert.equal(goldenGate({projection:{scale:2000,ox:8000,oy:6000},land:{datum:0},center:{x:0,z:0}}),null)
})
