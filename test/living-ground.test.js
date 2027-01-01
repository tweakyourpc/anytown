import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {bounds,forward,Grid,hash,inside,rect} from '../src/math.js'
import {clearOfPavement} from '../src/lanes.js'
import {nearRect} from '../src/lawns.js'
import {blocked} from '../src/world.js'
import {seasonDay} from '../src/season.js'
import {climate,growingSeason} from '../src/vegetation.js'
import {painter} from '../src/wild.js'
import {Woods} from '../src/woods.js'
import {shoreOf} from '../src/marsh.js'

const center={x:0,z:0}
function town(lat,lon,datum=0){
  const solids=new Grid(),streets=new Grid(40),limit={x0:-550,x1:550,z0:-550,z1:550}
  const lots=[{points:rect(91,32,54,45)}],buildings=[]
  const rails=[{a:{x:-460,z:-500},b:{x:-460,z:500}}]
  const w={lat,lon,land:{datum},limit,solids,streets,lots,buildings,props:[],rails,osm:true,relief:()=>0}
  const road=(a,b)=>streets.add({a,b,width:8,sidewalk:true},bounds([a,b]),4)
  for(let i=-500;i<=500;i+=100){
    road({x:-550,z:i},{x:550,z:i})
    road({x:i,z:-550},{x:i,z:550})
  }
  for(let i=-500;i<500;i+=100)for(let j=-500;j<500;j+=100){
    for(const x of [i+18,i+39,i+61,i+82])for(const z of [j+23,j+77]){
      const points=rect(x,z,13,15),yaw=z===j+23?Math.PI:0
      const drive={...forward({x,z},yaw,13,4),width:3.4,length:12,yaw}
      const seed=hash(x+'/'+z),plan={entry:-2,drive,door:yaw?0:2}
      const b={...bounds(points),points,kind:1,seed,look:{era:seed%4},plan}
      buildings.push(b)
      solids.add(b)
    }
  }
  w.water={stops:p=>p.x>410&&p.z>315}
  return w
}

const climates=[
  ['Atlanta',33.768,-84.35,320,30,50],
  ['Ohio',39.65,-84.13,280,20,40],
  ['Tampa',27.942,-82.468,6,20,35],
  ['Sebring',27.496,-81.44,40,15,30],
  ['Arizona',32.25,-110.93,745,4,12],
  ['Wyoming',42.833,-108.73,1630,8,20],
  ['Alaska',61.218,-149.9,28,15,35],
  ['Northwest',47.6,-122.3,50,25,45],
  ['California',37.7,-122.4,30,15,30]
]
const woods=w=>new Woods({scene:new Scene()},w)
for(const [name,lat,lon,h,lo,hi] of climates)test(name+' residential canopy',t=>{
  const w=town(lat,lon,h),forest=woods(w)
  const plants=forest.survey(center,500),trees=plants.filter(p=>p.type==='tree')
  const cover=trees.reduce((sum,p)=>sum+Math.PI*(p.size*.425)**2,0)/10000
  t.diagnostic(trees.length+' trees, '+cover.toFixed(1)+'% cover')
  assert.ok(cover>=lo&&cover<=hi)
  assert.ok(plants.some(p=>p.kind===(name==='Arizona'?'agave':'hedge')))
  for(const p of plants){
    assert.ok(!blocked(w,p)&&clearOfPavement(w,p,.3))
    assert.ok(Math.abs(p.x+460)>4&&!inside(p,w.lots[0].points))
    for(const b of w.solids.near(p,18)){
      assert.ok(!nearRect(p,0,b.plan.drive))
      const foot=forward(b,b.plan.drive.yaw,10,-2)
      assert.ok(!nearRect(p,0,{...foot,yaw:b.plan.drive.yaw,width:2.6,length:5}))
    }
  }
  assert.deepEqual(forest.survey(center,70),woods(w).survey(center,70))
})

test('Leaves, bare limbs and dormant grass follow the local date',()=>{
  const w=town(40,-84),forest=woods(w)
  const season=(world,month)=>growingSeason(world,seasonDay(Date.UTC(2026,month-1,20),0))
  assert.equal(season(w,6).leaves,'green')
  assert.equal(season(w,10).leaves,'fall')
  assert.equal(season(w,1).leaves,'bare')
  assert.ok(season(w,1).straw>season(w,6).straw)
  assert.ok(season(town(42,-109),8).straw>0)
  assert.equal(season(town(27,-82),1).leaves,'green')
  const desert=painter(town(32,-111))(0,0,0,1),grass=painter(w)(0,0,0,1)
  assert.ok(desert[0]>desert[1]&&grass[1]>grass[0])
  forest.update(center,280,true)
  const visible=()=>[...forest.meshes.values()].filter(m=>m.visible)
  assert.ok(visible().some(m=>m.userData.near)&&visible().some(m=>!m.userData.near))
  assert.ok(visible().some(m=>m.instanceColor&&m.geometry.attributes.pigment.array.includes(13)))
  forest.update(center,280,true,'bare')
  assert.ok([...forest.meshes].some(([key,m])=>key.endsWith('bare')&&m.visible))
  assert.ok([...forest.meshes].some(([key,m])=>key.startsWith('spire')&&m.visible))
  for(const m of visible())assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))
  forest.dispose()
})

test('A shore knows open water from a far bank',()=>{
  const sea=width=>shoreOf({water:{areas:[{kind:'ocean',ring:rect(-width/2,0,width,4000)}],maskAt:x=>x<0?0:NaN}})
  assert.equal(sea(4000).open(5,0),true)
  assert.equal(sea(500).open(5,0),false)
})

test('Marsh islands and reeds give way to mangroves only on low warm salt shores',()=>{
  function marsh(lat,kind,datum=1,sea=rect(-237,0,500,1000),ground=5,lived){
    const w=town(lat,-81.8,datum)
    w.cover={x0:-500,z0:-500,w:126,h:126,cell:8,data:new Uint8Array(126*126).fill(ground)}
    w.water={areas:[{kind,ring:sea}],maskAt:x=>x<13?0:NaN}
    if(lived)w.landuse={...w.cover,data:new Uint8Array(126*126).fill(1)}
    const plants=woods(w).survey(center,200)
    assert.ok(plants.every(p=>p.x>=13))
    return new Set(plants.map(p=>p.name||p.kind))
  }
  const fresh=marsh(27,'lake'),salt=marsh(27,'ocean')
  for(const kind of ['cattail','sawgrass','pickerelweed','cypress'])assert.ok(fresh.has(kind),kind)
  assert.ok(salt.has('mangrove')&&salt.has('cordgrass'))
  for(const names of [fresh,marsh(30,'ocean'),marsh(27,'ocean',40)])assert.ok(!names.has('mangrove'))
  // Open sea makes it a beach, sand does too, and people's yards are kept clear.
  for(const names of [marsh(27,'ocean',1,rect(-2000,0,4026,4000),4),marsh(27,'ocean',1,undefined,3),marsh(27,'ocean',1,undefined,4,true)])assert.ok(!names.has('mangrove')&&!names.has('cordgrass'))
  assert.equal(climate({lat:32,lon:-111,land:{datum:2200}}).zone,'plains')
})

test('A park has more canopy than a work yard and a playing field stays clear',()=>{
  const w=town(39.5,-84)
  const data=new Uint8Array(126*126)
  w.landuse={x0:-500,z0:-500,w:126,h:126,cell:8,data}
  const count=use=>{
    data.fill(use)
    return woods(w).survey(center,190).filter(p=>p.type==='tree').length
  }
  assert.ok(count(1)>count(2))
  assert.equal(count(3),0)
})

test('The drone sees the same trunks beyond the nearest blocks, in all seasons',()=>{
  const w=town(27.8,-82.4),forest=woods(w)
  forest.update(center,323,true)
  while(forest.missing)forest.update(center,323,true)
  const far=forest.survey(center,250).filter(p=>p.type==='tree'&&Math.hypot(p.x,p.z)>180&&Math.hypot(p.x,p.z)<240)
  assert.ok(far.length>100)
  const trunks=()=>{
    const points=new Set()
    for(const m of forest.meshes.values()){
      const a=m.instanceMatrix.array
      for(let i=0;i<m.count;i++)points.add(a[i*16+12]+','+a[i*16+14])
    }
    return points
  }
  const summer=trunks()
  for(const p of far)assert.ok(summer.has(Math.fround(p.x)+','+Math.fround(p.z)))
  forest.update(center,323,true,'bare')
  assert.deepEqual(trunks(),summer)
  assert.ok(![...forest.meshes.keys()].some(k=>k.endsWith('bare')))
  forest.dispose()
})
