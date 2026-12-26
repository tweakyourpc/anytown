import test from 'node:test'
import assert from 'node:assert/strict'
import {survey,sound,unpack} from '../src/heights.js'
import {natural} from '../src/land.js'
import {deck,groundY,levelOf,roadAtHeight,setRelief} from '../src/elevation.js'
import {connect} from '../src/junctions.js'
import {prepare} from '../src/world.js'
import {Batch,surface} from '../src/mesh.js'

// A made-up country in metres from the place: tiles are cut from this height.
const projection={scale:1874,ox:4551.37,oy:6158.61}
function country(height,{missing=()=>false}={}){
  const asked=[]
  const get=async url=>{
    const [z,x,y]=url.match(/(\d+)\/(\d+)\/(\d+)\.webp$/).slice(1).map(Number)
    asked.push(z)
    if(missing(z))throw Error('Tile service returned 404')
    return [z,x,y]
  }
  const decode=async([z,x,y])=>{
    const out=new Float32Array(512*512),k=2**(14-z)/512
    for(let j=0;j<512;j++)for(let i=0;i<512;i++)
      out[j*512+i]=height(((x*512+i+.5)*k-projection.ox)*projection.scale,((y*512+j+.5)*k-projection.oy)*projection.scale)
    return out
  }
  return {get,decode,asked}
}
const limit={x0:-400,z0:-400,x1:400,z1:400},center={x:0,z:0}
async function town(height,roads,options){
  const c=country(height,options),land={...await survey(projection,limit,center,c.get,c.decode)}
  land.datum=natural({...land,datum:0})(0,0)
  roads=roads.map(([name,points,extra])=>({name,kind:'residential',width:8,layer:0,points:points.map(([x,z])=>({x,z})),...extra}))
  connect(roads)
  const world=prepare({id:'hill-test',osm:true,lat:40.4,lon:-80,projection,limit,center,land,roads,buildings:[],signals:[],lots:[],aisles:[],subways:[],addresses:[],exitRefs:[],pois:[],towns:[],estimatedHomes:true})
  return {world,asked:c.asked}
}
const street=(w,name)=>w.segments.filter(s=>s.name===name)

test('Packed heights read back to the centimetre',()=>{
  const v=unpack([128,0,0,255, 129,44,128,255, 127,255,0,255])
  assert.deepEqual([...v],[0,300.5,-1])
})
test('Heights scrambled by the browser are refused',()=>{
  const v=new Float32Array(10000).map((_,i)=>200+i%100)
  assert.ok(sound(v,100))
  for(let i=7;i<10000;i+=211)v[i]+=256
  assert.ok(!sound(v,100))
})
test('A surveyed slope arrives at the right place and height, also from coarser tiles',async()=>{
  const slope=(x,z)=>300+x*.1-z*.05
  for(const missing of [()=>false,z=>z===13]){
    const {world}=await town(slope,[['Main',[[-300,0],[300,0]]]],{missing})
    for(const [x,z] of [[0,200],[-250,180],[310,-260]])
      assert.ok(Math.abs(groundY(world,{x,z})-(x*.1-z*.05))<.25,x+','+z+' '+groundY(world,{x,z}))
  }
})
test('A street along a hillside is level from kerb to kerb and the hill goes on beside it',async()=>{
  const {world}=await town((x,z)=>200+z*.3,[['Main',[[-300,0],[300,0]]]])
  const y=z=>groundY(world,{x:40,z})
  assert.ok(Math.abs(y(3.5)-y(-3.5))<.05,'level across: '+(y(3.5)-y(-3.5)))
  assert.ok(Math.abs(y(60)-18)<.3&&Math.abs(y(-60)+18)<.3)
})
test('The ground never stands above the paving',async()=>{
  const {world}=await town((x,z)=>200+9*Math.sin(x*.05)+6*Math.cos(z*.06),[['Main',[[-300,0],[300,0]]],['Hill',[[20,-300],[20,300]]]])
  const f=world.field
  for(let x=-240;x<=240;x+=3)for(const z of [-3,0,3])assert.ok(f.under(x,z)>.3)
  assert.equal(f.under(60,60),0)
})
const valley=x=>250-24*Math.exp(-((x/45)**2))
const crossing=[['High',[[-300,0],[-90,0]]],['High',[[-90,0],[90,0]],{bridge:true,layer:1}],['High',[[90,0],[300,0]]],['Low',[[0,-300],[0,300]]]]
test('A bridge hangs between the two sides of a valley',async()=>{
  const {world}=await town(valley,crossing),[span]=street(world,'High').filter(s=>s.bridge)
  const top=t=>deck(span,t)+groundY(world,{x:span.a.x+(span.b.x-span.a.x)*t,z:0})
  const tops=[...Array(21).keys()].map(i=>top(i/20))
  assert.ok(Math.max(...tops)-Math.min(...tops)<1.2,'level: '+Math.min(...tops)+' to '+Math.max(...tops))
  assert.ok(deck(span,.5)>20,'high above the bottom')
  assert.equal(street(world,'Low').some(s=>s.graded),false,'the street below stays on the ground')
  assert.ok(Math.max(...street(world,'High').filter(s=>!s.bridge).map(s=>Math.max(deck(s,0),deck(s,1))))<1.2,'no needless hump at the ends')
})
test('A car crossing it stays on the deck, also off the middle of the lane',async()=>{
  const {world}=await town((x,z)=>valley(x)+z*.2,crossing)
  let car={x:-88,z:2.4,yaw:Math.PI/2,deck:0}
  car.deck=roadAtHeight(world,car).y
  let last=levelOf(world,car)
  for(let x=-88;x<=88;x+=.5){
    car={...car,x};car.deck=roadAtHeight(world,car).y
    const y=levelOf(world,car)
    assert.ok(Math.abs(y-last)<.12,'smooth at '+x+': '+(y-last))
    last=y
  }
})
test('Choosing level ground and back again gives the same bridge',async()=>{
  const {world}=await town(valley,crossing),[span]=street(world,'High').filter(s=>s.bridge),hills=world.relief,before=deck(span,.5)
  setRelief(world,undefined)
  assert.equal(groundY(world,{x:100,z:50}),0)
  assert.ok(deck(span,.5)>6.8&&deck(span,.5)<9,'an ordinary overpass: '+deck(span,.5))
  setRelief(world,hills)
  assert.ok(Math.abs(deck(span,.5)-before)<1e-6)
})
test('More streets of the same trip meet the ground already loaded',async()=>{
  const height=(x,z)=>180+14*Math.sin(x*.012)*Math.cos(z*.017),c=country(height)
  const near=async(cx)=>{
    const box={x0:cx-400,z0:-400,x1:cx+400,z1:400}
    return natural({...await survey(projection,box,{x:cx,z:0},c.get,c.decode),datum:180})
  }
  const [a,b]=[await near(0),await near(480)]
  for(const [x,z] of [[200,10],[333,-120],[390,260]])assert.ok(Math.abs(a(x,z)-b(x,z))<1e-3)
})
test('Large lots are cut small enough to lie on a hill',()=>{
  const points=[{x:0,z:0},{x:60,z:0},{x:60,z:40},{x:0,z:40}],flat=new Batch(),hill=new Batch()
  hill.conform=true
  for(const b of [flat,hill])b.at().prism(points,.01,0,surface('#666666'))
  const area=b=>{
    let sum=0
    for(let i=0;i<b.indices.length;i+=3){
      const [p,q,r]=[0,1,2].map(k=>b.indices[i+k]*3).map(k=>[b.pos[k],b.pos[k+2]])
      sum+=Math.abs((q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1]))/2
    }
    return sum
  }
  assert.equal(flat.indices.length,6)
  assert.ok(hill.indices.length>300)
  assert.ok(Math.abs(area(flat)-2400)<1e-6&&Math.abs(area(hill)-2400)<1e-6)
})
