import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare} from '../src/world.js'
import {planting} from '../src/planting.js'

const square=(x,z,w,d)=>[{x,z},{x:x+w,z},{x:x+w,z:z+d},{x,z:z+d}]
// Savannah, one street with buildings of one kind on both sides.
function town(kind,over={}){
  const buildings=[]
  if(kind!==undefined)for(let x=-180;x<180;x+=30)for(const z of [-34,20])buildings.push({points:square(x,z,13,12),height:kind===3?9:6,kind,name:''})
  return prepare({id:'moss',name:'Savannah',osm:true,lat:32.08,lon:-81.09,center:{x:0,z:0},limit:{x0:-400,z0:-400,x1:400,z1:400},
    roads:[{points:[{x:-300,z:0},{x:300,z:0}],width:8,kind:'residential',name:'Bull Street'}],
    buildings,signals:[],lots:[],aisles:[],rails:[],subways:[],addresses:[],exitRefs:[],pois:[],towns:[],wet:{areas:[],lines:[]},...over})
}
function count(world){
  const p=planting(world),trees=[]
  for(let i=-3;i<3;i++)for(let j=-1;j<1;j++)trees.push(...p.square(i,j).filter(t=>Math.abs(t.x)<130&&/^(liveOak|laurelOak|cypress)$/.test(t.name)))
  return {trees:trees.length,moss:trees.filter(t=>t.kind.endsWith('moss')).length}
}
test('Spanish moss hangs over streets of houses, not between shops',()=>{
  const homes=count(town(1)),shops=count(town(3))
  assert.ok(homes.trees>8&&homes.moss>homes.trees*.6,JSON.stringify(homes))
  assert.ok(shops.trees>4,JSON.stringify(shops))
  assert.equal(shops.moss,0)
})
test('a square or a park keeps its moss, also in the middle of town',()=>{
  const park=count({...town(3),landuse:{x0:-400,z0:-400,w:80,h:80,cell:10,data:new Uint8Array(6400).fill(1)}})
  assert.ok(park.moss>park.trees*.6,JSON.stringify(park))
})
