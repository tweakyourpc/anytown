import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {MeshBasicMaterial,Scene} from 'three'
import {blocked,onRoad,prepare} from '../src/world.js'
import {mapPoint} from '../src/geography.js'
import {distance,forward,inside,random} from '../src/math.js'
import {levelOf,groundY,poolRibbon} from '../src/elevation.js'
import {readSubway} from '../src/subway.js'
import {Batch} from '../src/mesh.js'
import {drawBuilding} from '../src/buildings.js'
import {clash,lottery,ticker,untangle,year} from '../src/times-square.js'
import {ballHeight,screenMesh,toMidnight} from '../src/spectaculars.js'
import {Crowd,Walkers} from '../src/crowd.js'

readSubway(readFileSync('maps/nyc-subway.json','utf8'))
function town(lat,lon,buildings,roads){
  const scale=40075016.686*Math.cos(lat*Math.PI/180)/16384,ox=(lon+180)/360*16384,oy=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192
  return prepare({id:'landmark'+lat,name:'Town',osm:true,lat,lon,projection:{scale,ox,oy},limit:{x0:-700,x1:700,z0:-700,z1:700},roads,buildings,signals:[],lots:[],aisles:[],addresses:[],exitRefs:[],pois:[],towns:[]})
}
const box=(x,z,w,d,height,yaw=0)=>({points:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>({x:x+a*w/2*Math.cos(yaw)+b*d/2*Math.sin(yaw),z:z-a*w/2*Math.sin(yaw)+b*d/2*Math.cos(yaw)})),height,kind:0,name:'',rise:0})
const road=(name,...points)=>({name,width:9,kind:'secondary',points:points.map(([x,z])=>({x,z}))})
// The avenue and rows of buildings on both sides, set out like the real ones.
function square(extra=[]){
  const yaw=-.5,list=[],at=(u,v)=>({x:Math.cos(yaw)*u+Math.sin(yaw)*v,z:-Math.sin(yaw)*u+Math.cos(yaw)*v})
  for(let v=-220;v<=230;v+=42)for(const [u,w,h] of [[-52,50,60],[48,46,34],[-104,40,130],[98,40,150]]){
    const p=at(u,v);if(Math.hypot(p.x-47,p.z+128)>26&&Math.hypot(p.x+89,p.z-197)>30)list.push(box(p.x,p.z,w,34,h,yaw))
  }
  for(const [u,v,w,h] of extra){const p=at(u,v);list.push(box(p.x,p.z,w,34,h,yaw))}
  list.push({points:[[-86,221.9],[-102.8,212.4],[-92.4,196.1],[-81,175.8],[-75.2,179.4]].map(([x,z])=>({x,z})),height:111,kind:0,name:'',rise:0})
  list.push({points:[[56.9,-132.7],[48.8,-116.9],[39.7,-121.8],[44.3,-139.9]].map(([x,z])=>({x,z})),height:4.8,kind:0,name:'',rise:0})
  return town(40.758,-73.9855,list,[road('7th Avenue',[118,-217],[-2.8,3.9],[-43,73],[-122.2,218.8]),road('West 45th Street',[-300,-150],[-2.8,3.9],[300,160])])
}
const world=square(),ts=world.timesSquare
test('Times Square is lined with screens that hang clear of the walls',()=>{
  assert.ok(ts&&ts.screens.length>90,String(ts?.screens.length))
  for(const s of ts.screens){
    assert.ok(s.y>4&&s.h>.8&&s.y+s.h<113,JSON.stringify(s))
    assert.ok(s.path.length>1)
  }
  const flat=ts.screens.filter(s=>s.path.length===2&&!world.buildings.some(b=>inside({x:(s.path[0].x+s.path[1].x)/2,z:(s.path[0].z+s.path[1].z)/2},b.points)&&b.height>s.y))
  assert.ok(flat.length>ts.screens.length*.95,flat.length+' of '+ts.screens.length)
  assert.equal(ts.screens.filter(s=>s.kind===year).length,1)
  const g=screenMesh(ts.screens)
  assert.ok(g.index.count>0&&[...g.attributes.position.array].every(Number.isFinite))
  assert.ok(!world.props.some(p=>p.type==='tree'&&ts.street(p)<30))
})
test('No screen overlaps another, and one belongs to the lottery',()=>{
  // The map often repeats a wall: a podium and the tower on top of it.
  const w=square([-52,48].flatMap(u=>[-136,-52,32].map(v=>[u,v,u<0?50:46,72]))),{screens}=w.timesSquare
  assert.ok(screens.length>80)
  for(let i=0;i<screens.length;i++)for(let j=0;j<i;j++)assert.ok(!clash(screens[i],screens[j]),i+' and '+j)
  assert.equal(screens.filter(s=>s.kind===lottery).length,1)
  const s=(x0,x1,z,y=5,h=5)=>({path:[{x:x0,z},{x:x1,z}],y,h})
  assert.ok(clash(s(0,10,0),s(5,15,0))&&clash(s(0,10,0),s(2,4,1))&&clash(s(0,10,0),{path:[{x:5,z:-3},{x:5,z:3}],y:6,h:2}))
  assert.ok(!clash(s(0,10,0),s(10,20,0))&&!clash(s(0,10,0),s(0,10,0,10.4))&&!clash(s(0,10,0),s(0,10,8)))
})
test('Doubled walls are untangled',()=>{
  const base=box(0,0,40,40,20),same=box(0,0,40,40,12),tower=box(-10,-10,20,20,90),next=box(35,0,30,40,50),w={buildings:[base,same,tower,next]}
  assert.deepEqual(untangle(w,()=>true),{gone:1,stepped:1})
  assert.ok(!w.buildings.includes(same)&&w.buildings.length===3)
  assert.ok(Math.abs(Math.min(...tower.points.map(p=>p.x))+19.6)<1e-6,'the tower steps back')
  assert.equal(Math.min(...next.points.map(p=>p.x)),20)
})
test('The news runs around One Times Square as one unbroken band',()=>{
  const near=ts.screens.filter(s=>s.kind===ticker&&s.y===5.2&&s.path.every(p=>Math.hypot(p.x-ts.mast.x,p.z-ts.mast.z)<32))
  assert.equal(near.length,1)
  const {path}=near[0],mid={x:ts.mast.x,z:ts.mast.z}
  assert.equal(path.length,6)
  assert.ok(distance(path[0],path[5])<1e-6)
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],m={x:(a.x+b.x)/2-mid.x,z:(a.z+b.z)/2-mid.z}
    assert.ok(-(b.z-a.z)*m.x+(b.x-a.x)*m.z>0,'faces outward')
  }
})
test('The red steps can be climbed from the front and only from there',()=>{
  const ramp=world.floors.find(f=>f.yaw!==undefined),foot=forward(ramp,ramp.yaw,ramp.d/2+1.2),dir=ramp.yaw+Math.PI
  assert.ok(levelOf(world,foot)<.1)
  let last=0
  for(let d=1.5;d<ramp.d;d+=.5){
    const p=forward(foot,dir,d),y=levelOf(world,p)
    assert.equal(blocked(world,p,.3),false)
    assert.ok(y>=last-1e-6&&y-last<.6);last=y
  }
  assert.ok(last>4)
  assert.equal(blocked(world,forward(ramp,dir,ramp.d/2),.3),true)
})
test('The ball comes down in the last minute of the year',()=>{
  const at=(...t)=>({ms:Date.UTC(...t),zoneOffset:0}),{mast}=ts
  assert.equal(Math.round(toMidnight(at(2026,11,31,23,59,30))),30)
  const high=ballHeight(at(2026,11,31,23,58),mast),half=ballHeight(at(2026,11,31,23,59,30),mast),low=ballHeight(at(2027,0,1,0,5),mast)
  assert.ok(high>half&&half>low&&high-low>30)
  assert.equal(ballHeight(at(2027,0,1,9),mast),high)
})
test('The crowd fills the plazas, keeps off the road and lets the player through',()=>{
  const w=new Walkers(random('crowd')),game={world,focus:{x:15,z:-40,speed:0},ms:Date.UTC(2026,11,28,20),zoneOffset:0,time:0}
  for(let i=0;i<400;i++)w.update(game,.05)
  assert.ok(w.people.length>120,String(w.people.length))
  assert.ok(w.people.filter(p=>p.speed>.3).length>15)
  for(const p of w.people)assert.ok(!blocked(world,p,.2)&&!onRoad(world,p,0))
  game.focus={...w.people[0],speed:0,x:w.people[0].x+.2}
  for(let i=0;i<40;i++)w.update(game,.05)
  assert.ok(distance(w.people[0],game.focus)>.6)
  const c=new Crowd(new Scene(),new MeshBasicMaterial())
  for(let i=0;i<4;i++){game.time+=.05;c.update(game)}
  assert.equal(c.legs.reduce((n,m)=>n+m.count,0),c.sim.people.length*2)
})
test('The Oculus takes the place of its grey box and stays solid',()=>{
  const ring=Array.from({length:24},(_,i)=>{const a=i/24*Math.PI*2,u=Math.cos(a)*58,v=Math.sin(a)*17,y=.7;return {x:-10.3+u*Math.cos(y)-v*Math.sin(y),z:-15.9+u*Math.sin(y)+v*Math.cos(y)}})
  const w=town(40.7114,-74.0113,[{points:ring,height:47,kind:0,name:'Apple World Trade Center',rise:0},box(120,120,30,30,200)],[road('Church Street',[39,33],[100,-93])])
  const hall=w.buildings.find(b=>b.oculus)
  assert.ok(hall&&Math.abs(hall.oculus.long-57.4)<2&&Math.abs(hall.oculus.wide-16.5)<2)
  assert.equal(blocked(w,{x:-10,z:-16},.3),true)
  const stub={write(){},window:()=>[[0,0],[1,0],[1,1],[0,1]]}
  let last=1e9
  for(const lod of [0,1,2]){
    const batch=new Batch();drawBuilding(batch,hall,stub,w,lod)
    const top=Math.max(...batch.pos.filter((_,i)=>i%3===1)),n=batch.pos.length/3
    assert.ok(batch.pos.every(Number.isFinite)&&top>48&&top<53,String(top))
    assert.ok(n<=last&&n<70000,String(n));last=n
  }
  assert.ok(!w.timesSquare)
})
test('Other towns have neither',()=>{
  const w=town(41.88,-87.63,[box(0,0,40,40,60)],[road('State',[-200,30],[200,30])])
  assert.ok(!w.timesSquare&&!w.buildings.some(b=>b.oculus))
  assert.ok(mapPoint(w,{lat:41.88,lon:-87.63}).x<1)
})

test('The Reflecting Pool edge stays on the banks when its bed is dug',()=>{
  for(const bed of [0,-.7]){
    const world={relief:(x,z)=>Math.abs(z)<28?bed:0},p=poolRibbon(world,{x:-300,z:0},{x:300,z:0},29)
    assert.equal(p.legs.length,41)
    for(const leg of p.legs)assert.ok(Math.abs(groundY(world,p)+leg[3])<1e-9,'level with the bank')
  }
})
