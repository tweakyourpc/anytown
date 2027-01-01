import test from 'node:test'
import {Vector4} from 'three'
import assert from 'node:assert/strict'
import {parseWater} from '../src/water-sources.js'
import {drawMarks,livery} from '../src/seamarks.js'
import {Batch} from '../src/mesh.js'
import {beachField,marine,seaState} from '../src/sea.js'
import {waterGeometry} from '../src/waterworks.js'

test('only mapped marks are drawn, with local lateral rules and explicit colours first',()=>{
  const node={type:'node',lat:26,lon:-82,tags:{'seamark:type':'buoy_lateral','seamark:buoy_lateral:category':'starboard'}}
  const {marks}=parseWater({elements:[node,{...node,type:'way'},{...node,lat:null},{...node,tags:{'seamark:type':'harbour'}}]})
  assert.equal(marks.length,1)
  const world={nation:'us',lat:26,lon:-82,marks,limit:{x0:-50,x1:50,z0:-50,z1:50},water:{levelNear:()=>3}}
  assert.deepEqual(livery(marks[0],world),{bands:['red'],cone:true})
  assert.deepEqual(livery({...marks[0],category:'port'},world),{bands:['green'],cone:false})
  assert.deepEqual(livery(marks[0],{nation:'fr'}).bands,['green'])
  assert.deepEqual(livery({...marks[0],colour:'green;red;green'},world).bands,['green','red','green'])
  const batch=new Batch()
  drawMarks(batch,world)
  assert.ok(batch.pos.length)
  assert.ok(batch.pos.every((v,i)=>i%3===1?v>2&&v<6:Math.abs(v)<.6))
})

test('marine current uses metres, incoming bearings and seconds with a quiet cached fallback',async t=>{
  const signal=new AbortController().signal
  let calls=0,offline=false
  const current={wave_height:.17,wave_period:7,wave_direction:90}
  t.mock.method(globalThis,'fetch',async url=>{
    calls++
    if(offline)throw Error('offline')
    const query=new URL(url)
    assert.equal(query.searchParams.get('current'),'wave_height,wave_direction,wave_period')
    return {ok:true,json:async()=>({current})}
  })
  const point={lat:26.1,lon:-82}
  const report=await marine(point,signal)
  assert.deepEqual(report,{height:.17,period:7,angle:Math.PI/2})
  assert.equal(await marine(point,signal),report)
  assert.equal(calls,1)
  const wind={angle:0,wind:8}
  const wave=ms=>seaState(new Vector4(),report,wind,ms)
  assert.deepEqual(wave(1750),wave(8750))
  assert.deepEqual([wave(1750).x,wave(1750).z,wave(1750).w],[1,.17,.25])
  current.wave_height=2.8
  current.wave_direction=270
  const ocean=await marine({...point,lat:29},signal)
  const high=seaState(new Vector4(),ocean,wind,1750)
  assert.equal(high.z,2.8)
  assert.equal(high.x,-1)
  current.wave_height=null
  assert.equal(await marine({...point,lat:27},signal),null)
  assert.equal(seaState(new Vector4(),null,wind,0).z,.176)
  offline=true
  assert.equal(await marine({...point,lat:28},signal),null)
})

test('only open ocean receives a surf band and a forecast point',()=>{
  const sea=width=>{
    const length=1600
    const ring=[{x:0,z:-length},{x:width,z:-length},{x:width,z:length},{x:0,z:length}]
    const area={kind:'ocean',ring,holes:[],chain:[ring[0],ring[3]],size:width*3200,at:()=>0}
    return {water:{maskAt:()=>0,areas:[area],lines:[],pools:[],falls:[],fountains:[],edge:40}}
  }
  const bay=sea(180)
  assert.deepEqual(beachField(bay)({x:12,z:0}),[12,0])
  assert.equal(bay.water.offshore,undefined)
  const lake=sea(1600)
  lake.water.areas[0].kind='lake'
  assert.deepEqual(beachField(lake)({x:12,z:0}),[100,0])
  const world=sea(1600),sample=beachField(world)
  assert.deepEqual(sample({x:12,z:0}),[12,1])
  assert.deepEqual(sample({x:125,z:0}),[100,0])
  const {water}=waterGeometry(world.water,1,sample)
  assert.ok(world.water.offshore)
  assert.ok(water.data.includes(51))
  assert.ok(water.uv.some((v,i)=>i%2&&v===1))
})
