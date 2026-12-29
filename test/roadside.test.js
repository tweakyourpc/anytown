import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare} from '../src/world.js'
import {distanceSigns} from '../src/roadside.js'

const line=(x0,z0,x1,z1,n)=>Array.from({length:n+1},(_,i)=>({x:x0+(x1-x0)*i/n,z:z0+(z1-z0)*i/n}))
const world=roads=>prepare({id:'signs',osm:true,lat:41,lon:-93,center:{x:0,z:0},limit:{x0:-900,z0:-900,x1:900,z1:900},roads,
  buildings:[],signals:[],lots:[],aisles:[],pois:[],towns:[{name:'Ames',x:0,z:9000}],addresses:[],exitRefs:[]})
// Driving toward +z, the right hand is at -x.
const freeway=oneway=>({points:oneway>0?line(0,-800,0,800,40):line(0,800,0,-800,40),width:14,oneway,kind:'motorway',ref:'80',network:'us-interstate',name:''})
const street={points:line(60,-800,60,800,40),width:7,oneway:0,kind:'tertiary',name:'Oak Road'}

test('A loop ramp leaves on the right, so its signs stand on the right, wherever it ends',()=>{
  const loop={points:[[0,100],[-6,130],[-18,155],[-40,170],[-60,155],[-55,125],[-30,115],[0,113],[40,113],[60,113]].map(([x,z])=>({x,z})),width:7,oneway:1,kind:'ramp',name:''}
  const signs=world([freeway(1),loop,street]).props.filter(p=>p.type==='exit')
  assert.ok(signs.length>0)
  for(const s of signs){assert.ok(s.x<-7,'on the right, x '+s.x);assert.equal(s.left,false)}
})
test('A real left exit keeps its signs on the left',()=>{
  const ramp={points:[[0,100],[6,130],[18,155],[40,170],[60,172]].map(([x,z])=>({x,z})),width:7,oneway:1,kind:'ramp',name:''}
  const signs=world([freeway(1),ramp,street]).props.filter(p=>p.type==='exit')
  assert.ok(signs.length>0&&signs.every(s=>s.left&&s.x>7))
})
test('Distance signs stand on the right and face the drivers, also where the map draws a road against its traffic',()=>{
  for(const oneway of [1,-1]){
    const w=world([{...freeway(oneway),points:oneway>0?line(0,-800,0,800,16):line(0,800,0,-800,16)}]),signs=distanceSigns(w,()=>false,{length:d=>String(Math.round(d))})
    assert.ok(signs.length>0)
    for(const s of signs){assert.ok(s.x<-7,'x '+s.x);assert.ok(Math.cos(s.yaw)<-.99,'faces the traffic')}
  }
})
