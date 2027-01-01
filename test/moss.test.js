import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare} from '../src/world.js'
import {planting} from '../src/planting.js'
import {hang,specimen} from '../src/vegetation.js'
import {covers,flora} from '../src/wild.js'

const square=(x,z,w,d)=>[{x,z},{x:x+w,z},{x:x+w,z:z+d},{x,z:z+d}]
// Savannah, one street with buildings of one kind on both sides.
function town(kind,over={},width=13,setback=20){
  const buildings=[]
  if(kind!==undefined)for(let x=-180;x<180;x+=30)for(const z of [-setback-12,setback])buildings.push({points:square(x,z,width,12),height:kind===3?9:6,kind,name:''})
  return prepare({id:'moss',name:'Savannah',osm:true,lat:32.08,lon:-81.09,center:{x:0,z:0},limit:{x0:-400,z0:-400,x1:400,z1:400},
    roads:[{points:[{x:-300,z:0},{x:300,z:0}],width:8,kind:'residential',name:'Bull Street'}],
    buildings,signals:[],lots:[],aisles:[],rails:[],subways:[],addresses:[],exitRefs:[],pois:[],towns:[],wet:{areas:[],lines:[]},...over})
}
function count(world){
  const p=planting(world),trees=[]
  for(let i=-3;i<3;i++)for(let j=-1;j<1;j++)trees.push(...p.square(i,j).filter(t=>Math.abs(t.x)<130&&/^(liveOak|laurelOak|cypress)$/.test(t.name)))
  return {trees:trees.length,moss:trees.filter(t=>t.kind.endsWith('moss')).length}
}
test('Moss is common over houses and old Main Street and scarce around modern shops',()=>{
  const main=town(3,{},30,10),modern=town(3,{},13,20)
  assert.ok(main.buildings.some(b=>b.look?.mainStreet))
  assert.ok(!modern.buildings.some(b=>b.look?.mainStreet))
  for(const world of [town(1),main]){
    const {trees,moss}=count(world)
    assert.ok(trees>8&&moss>trees*.6,JSON.stringify({trees,moss}))
  }
  const {trees,moss}=count(modern)
  assert.ok(trees>8&&moss>0&&moss<trees*.25,JSON.stringify({trees,moss}))
})
test('a square or a park keeps its moss, also in the middle of town',()=>{
  const park=count({...town(3),landuse:{x0:-400,z0:-400,w:80,h:80,cell:10,data:new Uint8Array(6400).fill(1)}})
  assert.ok(park.moss>park.trees*.6,JSON.stringify(park))
})

test('Moss depends on the host and stays on the same trees',()=>{
  function countHost(name){
    const tree=specimen(name)
    return Array.from({length:200},(_,x)=>hang(tree,x,0,1)).filter(t=>t.kind.endsWith('moss')).length
  }
  for(const name of ['liveOak','laurelOak','cypress'])assert.equal(countHost(name),200)
  for(const name of ['sabal','slashPine','loblolly'])assert.equal(countHost(name),0)
  assert.ok(countHost('oak')>0&&countHost('oak')<70)
  assert.deepEqual(planting(town(1)).square(0,0),planting(town(1)).square(0,0))
})

test('Beach and dune sand stay clear of trees along streets and in the wild',()=>{
  const world=town(1)
  const trees=()=>planting(world).square(0,0).filter(p=>p.type==='tree')
  assert.ok(trees().length)
  for(const cover of [covers.sand,covers.dune]){
    world.cover={x0:-400,z0:-400,w:80,h:80,cell:10,data:new Uint8Array(6400).fill(cover)}
    assert.deepEqual(trees(),[])
    const grow=flora({...world,wild:true,park:true})
    assert.equal(grow(cover,1,0,.9,.5,5,5),null)
  }
})
