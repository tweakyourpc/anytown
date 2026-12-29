import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare} from '../src/world.js'
import {project,rect} from '../src/math.js'
import {fieldAt,growth} from '../src/farm.js'

const line=(x0,z0,x1,z1,n)=>Array.from({length:n+1},(_,i)=>({x:x0+(x1-x0)*i/n,z:z0+(z1-z0)*i/n}))
// A road that leaves a small town in the south and passes one farm.
const homes=[];for(let i=0;i<14;i++)for(const side of [-1,1])homes.push({points:rect(side*20,-850+i*30,11,12,0),height:6,kind:1,rise:1.5,name:''})
const farm=[[40,420,12,12],[62,440,16,30],[60,480,12,22]].map(([x,z,w,d])=>({points:rect(x,z,w,d,0),height:7,kind:0,rise:0,name:''}))
const world=prepare({id:'edge-of-town',osm:true,surveyedAll:true,lat:41.8,lon:-91,center:{x:0,z:0},limit:{x0:-900,z0:-900,x1:900,z1:900},
  roads:[{points:line(0,-880,0,880,44),width:8,oneway:0,kind:'tertiary',name:'Mill Road'},...[-700,300].map(z=>({points:line(-300,z,300,z,6),width:7,oneway:0,kind:'tertiary',name:'Cross '+z}))],
  buildings:[...homes,...farm],signals:[],lots:[],aisles:[],pois:[],towns:[],addresses:[],exitRefs:[],rails:[],subways:[],cover:{x0:-900,z0:-900,cell:8,w:226,h:226,data:new Uint8Array(226*226)}})

test('Street trees, lamps and sidewalks end where the town ends',()=>{
  const lined=world.props.filter(p=>/^(tree|lamp)$/.test(p.type)&&Math.abs(p.x)<12)
  assert.ok(lined.some(p=>p.z<-450),'the town keeps them')
  assert.deepEqual(lined.filter(p=>p.z>0).map(p=>[p.type,p.z]),[])
  assert.ok(world.segments.some(s=>s.sidewalk&&s.a.z<-500))
  assert.ok(!world.segments.some(s=>s.sidewalk&&Math.min(s.a.z,s.b.z)>0))
})
test('The big buildings beside a farmhouse are barns, with a light on the yard',()=>{
  assert.equal(world.farms.length,1)
  const kinds=world.buildings.filter(b=>b.farm).map(b=>b.farm.kind)
  assert.ok(kinds.includes('barn'),kinds.join());assert.ok(kinds.length<3,'the house stays a house')
  assert.equal(world.props.filter(p=>p.type==='yardlight').length,1)
  assert.ok(world.buildings.filter(b=>b.farm).every(b=>b.height>4&&b.height<14))
})
test('Fields fill open country and leave out roads, yards and the town',()=>{
  let fields=0
  for(let x=-880;x<890;x+=37)for(let z=-880;z<890;z+=37){
    if(!fieldAt(world,x,z))continue
    fields++
    for(const s of world.streets.near({x,z},12))assert.ok(project({x,z},s.a,s.b).d>s.width/2+3,'corn on the road at '+x+','+z)
  }
  assert.ok(fields>500,'fields '+fields)
  for(let z=-800;z<-500;z+=30)assert.equal(fieldAt(world,40,z),null)
  assert.equal(fieldAt(world,62,440),null)
})
test('Corn is knee high in June, over your head in August and gone at New Year',()=>{
  const high=(crop,day)=>growth(crop,day,.3,41).high
  assert.equal(high('corn',125),0);assert.ok(high('corn',165)>.3&&high('corn',165)<1.3);assert.ok(high('corn',225)>2.2);assert.ok(high('corn',363)<.3)
  assert.ok(high('soy',215)>.7&&high('soy',215)<1.1);assert.ok(high('wheat',170)>.7);assert.equal(high('wheat',220),0)
})
