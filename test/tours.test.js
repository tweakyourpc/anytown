import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {discover,convert,validate,validateCity} from '../scripts/packs.mjs'
import {Guide,installTours} from '../src/tours.js'
import {Sound} from '../src/sound.js'
import {Batch} from '../src/mesh.js'
import {drawProp} from '../src/props.js'

const packs=discover('attractions',true)
const marker=packs.find(p=>p.id==='marker')
const first=packs.find(p=>p.order===1)
test('OBJ conversion, placement and production exclusion',()=>{
  assert.ok(!discover().some(p=>p.id==='marker'))
  const data=convert(readFileSync('examples/marker.obj','utf8'))
  assert.deepEqual(data,{vertices:marker.visual.vertices,faces:marker.visual.faces})
  const world={props:[]},batch=new Batch()
  installTours(world,packs)
  drawProp(batch,world.props[0])
  assert.equal(batch.indices.length,18)
  assert.deepEqual(batch.pos.slice(3,6),[-76,3.05,106])
  assert.throws(()=>convert('mtllib ../other'))
})
test('reject unsafe or expensive packs',()=>{
  assert.throws(()=>validateCity([first,first]),/duplicate/)
  assert.throws(()=>validateCity([first,{...first,id:'other'}]),/duplicate/)
  for(const change of [{id:'../bad'},{city:'unknown'},{version:2},{author:''},{license:' '},{x:2301},{z:Infinity},
    {references:[]},{references:['javascript:alert(1)']},{text:{}},{radius:-1},{mode:'air'},{x:-1743,z:-118},{path:'script.js'}]){
    assert.throws(()=>validate({...first,...change}))
  }
  for(const change of [{vertices:[[NaN,0,0]]},{faces:[[1,2,6]]},{faces:[[1,1,1]]},{faces:Array(513).fill([0,1,2])},
    {color:'red'},{scale:0},{texture:'../../file'}]){
    assert.throws(()=>validate({...marker,visual:{...marker.visual,...change}}))
  }
})
function setup(){
  const audio=new Sound(),spoken=[]
  audio.enabled=true
  audio.reception(.4)
  const synth={getVoices:()=>[{lang:'en',localService:false},{lang:'en-US',localService:true}],
    speak(u){spoken.push(u);u.onstart()},cancel(){this.cancelled=true}}
  let caption
  const g=new Guide(audio,s=>{caption=s},synth,class {constructor(text){this.text=text}},'en-US')
  g.load(installTours({props:[]},packs))
  return {audio,spoken,synth,g,caption:()=>caption}
}
test('manual tuning during speech, late events, error and disable',()=>{
  const {g,audio,spoken,caption}=setup()
  g.update(first,'walk',0)
  assert.ok(spoken[0].voice.localService)
  assert.ok(audio.stream.volume<.4)
  audio.reception(.22)
  spoken[0].onend()
  assert.equal(audio.stream.volume,.22)
  g.replay()
  spoken[0].onerror()
  assert.ok(audio.stream.volume<.22)
  spoken[1].onerror()
  assert.equal(audio.stream.volume,.22)
  g.replay()
  g.stop()
  assert.equal(caption(),'')
  assert.equal(audio.stream.volume,.22)
})
test('hysteresis, re-entry, mode and district cancellation',()=>{
  for(const reason of ['range','transit','drive','city']){
    const {g,synth,audio}=setup()
    g.update(first,'walk',0)
    g.update({...first,x:first.x+32},'walk',1)
    assert.ok(g.active)
    if(reason==='city')g.load([])
    else if(reason==='range')g.update({...first,x:0},'walk',2)
    else g.update(first,reason==='drive'?'drive':null,2)
    assert.ok(synth.cancelled)
    assert.equal(audio.stream.volume,.4)
    g.update(first,'walk',30)
    assert.ok(!g.active)
  }
})
test('order, cooldown, priority, heading and silent fallback',()=>{
  const {g,audio,spoken,caption}=setup()
  audio.voice=false
  const other={...first,id:'next',priority:2,order:2,direction:90}
  const at={...first,yaw:Math.PI/2}
  g.load(installTours({props:[]},[first,other]))
  g.update(at,'walk',1,true)
  assert.equal(caption(),first.text.en)
  assert.equal(spoken.length,0)
  g.stop()
  g.update(at,'walk',3,true)
  assert.ok(!g.active)
  g.update({...at,yaw:0},'walk',14,true)
  assert.ok(!g.active)
  g.update(at,'walk',15,true)
  assert.equal(g.active,other)
  const free=setup().g
  free.synth=undefined
  free.load(installTours({props:[]},[first,other]))
  free.update(at,'walk',1)
  assert.equal(free.active,other)
})
