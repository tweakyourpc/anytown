import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare} from '../src/world.js'
import {distance,polygonDistance,rect} from '../src/math.js'

const store=rect(0,0,40,20,0)
const town=lots=>prepare({id:'bay-test',osm:true,lat:42,lon:-93,limit:{x0:-300,z0:-300,x1:300,z1:300},surveyedAll:true,
  roads:[{name:'Main Street',kind:'primary',width:10,points:[{x:-200,z:80},{x:200,z:80}]}],
  buildings:[{points:store,height:7,kind:2,rise:0,name:'Corner Market'}],signals:[],lots,aisles:[],pois:[],towns:[],addresses:[],exitRefs:[],rails:[],subways:[]})

test('The accessible bays are the ones closest to the building',()=>{
  const w=town([{points:rect(0,38,60,46,0)}]),marked=w.bays.filter(b=>b.kind==='access'),plain=w.bays.filter(b=>!b.kind)
  assert.ok(w.bays.length>30&&marked.length>=1)
  assert.ok(marked.length>=Math.ceil(w.bays.length/25),'one for every 25 bays')
  const far=b=>polygonDistance(b,store).d
  assert.ok(Math.max(...marked.map(far))<plain.map(far).sort((a,b)=>a-b)[Math.floor(plain.length/2)])
  assert.equal(w.props.filter(p=>p.type==='access').length,marked.length,'each has its sign')
})
test('A striped aisle lies beside every accessible bay, and no car stands on it',()=>{
  const w=town([{points:rect(0,38,60,46,0)}]),aisles=w.bays.filter(b=>b.kind==='aisle')
  for(const b of w.bays.filter(b=>b.kind==='access'))assert.ok(aisles.some(a=>Math.abs(distance(a,b)-2.75)<.2))
  for(const a of aisles)assert.ok(!w.parkingSpots.some(c=>distance(a,c)<1.9))
})
