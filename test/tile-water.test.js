import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare,blocked} from '../src/world.js'
import {setRelief} from '../src/elevation.js'
import {fill,flowing,readArea} from '../src/tile-water.js'

const box=(x0,z0,x1,z1)=>[{x:x0,z:z0},{x:x1,z:z0},{x:x1,z:z1},{x:x0,z:z1}],closed=r=>[...r,r[0]]
const tile={x0:0,z0:0,x1:100,z1:100}
// A river from east to west with one bridge; streets on both banks.
const town=(more={})=>prepare({id:'ford',osm:true,lat:40,lon:-90,projection:{scale:1874,ox:4551.37,oy:6158.61},center:{x:0,z:0},limit:{x0:-600,x1:600,z0:-600,z1:600},buildings:[],
  roads:[{name:'North',kind:'residential',width:8,points:[{x:-400,z:-200},{x:0,z:-200},{x:400,z:-200}]},{name:'South',kind:'residential',width:8,points:[{x:-400,z:200},{x:0,z:200},{x:400,z:200}]},
    {name:'Bridge',kind:'secondary',width:10,bridge:true,layer:1,points:[{x:0,z:-200},{x:0,z:200}]}],
  signals:[],lots:[],aisles:[],subways:[],addresses:[],exitRefs:[],pois:[],towns:[],estimatedHomes:true,
  wet:{areas:[{kind:'river',id:1,ring:box(-600,-100,600,100),holes:[box(200,-20,260,20)]}],lines:[]},...more})

test('a tile polygon is cut at the tile edge and keeps its islands',()=>{
  const out=readArea([closed(box(-20,10,120,90)),closed(box(40,40,60,60).reverse())],{class:'river',id:7},tile)
  assert.equal(out.length,1)
  assert.equal(out[0].kind,'river')
  assert.deepEqual([Math.min(...out[0].ring.map(p=>p.x)),Math.max(...out[0].ring.map(p=>p.x))],[0,100])
  assert.equal(out[0].holes.length,1)
  // An island belongs to its own water, even when that water lies outside the tile.
  assert.deepEqual(readArea([closed(box(110,10,190,90)),closed(box(120,40,130,60).reverse())],{class:'lake'},tile),[])
  let cells=0
  fill({x0:0,z0:0,cell:1,w:101,h:101},out[0],()=>cells++)
  assert.ok(Math.abs(cells-(100*80-400))<200,cells)
})
test('dry washes and buried creeks are left out',()=>{
  assert.ok(flowing({class:'river',intermittent:0}))
  assert.ok(!flowing({class:'stream',intermittent:1}))
  assert.ok(!flowing({class:'stream',intermittent:0,brunnel:'tunnel'}))
  assert.ok(!flowing({class:'ditch'}))
})
test('water stops cars, the bridge and the island do not',()=>{
  const w=town()
  assert.ok(blocked(w,{x:-300,z:0},1),'open water')
  assert.ok(!blocked(w,{x:-300,z:-150},1),'bank')
  assert.ok(!blocked(w,{x:230,z:0},1),'island')
  for(let z=-195;z<=195;z+=5)for(const x of [-4,0,4])assert.ok(!blocked(w,{x,z},1,w.segments.find(s=>s.bridge).graded?3:0),`bridge at ${x}, ${z}`)
})
test('water is drawn above its bed, on hills and on level ground',()=>{
  const w=town(),{levelAt}=w.water
  assert.ok(w.relief(-300,0)<levelAt(-300,0)-.4)
  setRelief(w,undefined)
  assert.ok(Math.abs(w.water.now().levelAt(-300,0))<.1)
  assert.ok(w.water.now().areas.every(a=>Math.abs(a.at(0,0))<.1))
  assert.ok(blocked(w,{x:-300,z:0},1),'still water with level ground')
})
test('a street over a creek keeps its own level where hills are invented',()=>{
  const w=town({wet:{areas:[],lines:[{kind:'stream',name:'',points:[{x:-200,z:-300},{x:-200,z:-100}]}]}})
  assert.ok(w.water.wetAt(-200,-250)&&w.water.wetAt(-200,-200))
  assert.ok(Math.abs(w.relief(-200,-200)-w.relief(-212,-200))<.5)
  assert.ok(!blocked(w,{x:-200,z:-200},1),'the street goes on')
  assert.ok(blocked(w,{x:-200,z:-250},1),'the creek does not')
})
test('a town without water has none',()=>{
  assert.equal(town({wet:{areas:[],lines:[]}}).water,undefined)
})
