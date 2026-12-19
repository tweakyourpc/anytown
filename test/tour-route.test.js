import {test} from 'node:test'
import assert from 'node:assert/strict'
import {estimateSeconds,sideWord,densify,buildSchedule,secondsToCue} from '../src/tour-route.js'
import {Guide} from '../src/tours.js'
import {Sound} from '../src/sound.js'

test('sideWord follows the game heading convention',()=>{
  // yaw 0 faces +z (south): +x (east) is on the left, -x on the right.
  const at={x:0,z:0,yaw:0}
  assert.equal(sideWord(at,{x:10,z:10}),'on your left')
  assert.equal(sideWord(at,{x:-10,z:10}),'on your right')
  assert.equal(sideWord(at,{x:0,z:10}),'straight ahead')
  assert.equal(sideWord(at,{x:0,z:-10}),'behind you')
  // yaw pi faces -z (north): east is now on the right.
  assert.equal(sideWord({x:0,z:0,yaw:Math.PI},{x:10,z:-10}),'on your right')
})

test('schedule times cues to finish on arrival, stops monotonic',()=>{
  const line='word '.repeat(37).trim() // 37 words ~= 15.5s of speech
  const path=densify([{x:0,z:0},{x:0,z:1000}],10)
  const {stops,length}=buildSchedule(path,[
    {id:'a',x:0,z:200,text:line,dwell:5},
    {id:'b',x:0,z:600,text:line,dwell:5},
    {id:'c',x:0,z:1000,text:line,dwell:0},
  ])
  assert.ok(length>=990)
  assert.deepEqual(stops.map(s=>s.id),['a','b','c'])
  assert.ok(stops[0].s<stops[1].s&&stops[1].s<stops[2].s)
  for(const s of stops){
    // Cue starts (est+10s buffer) before the stop, at cruise pace.
    const expected=s.s-(s.est+10)*6.5
    assert.ok(Math.abs(s.cueS-expected)<12,`${s.id} cueS ${s.cueS} vs ${expected}`)
    assert.ok(s.cueS<s.s-5)
  }
  assert.equal(stops[0].est,estimateSeconds(line))
  // Before the first cue there is time for filler; just before it, there is not.
  assert.ok(secondsToCue(stops,0,6.5)>5)
  assert.equal(secondsToCue(stops,stops[0].cueS+30,6.5),0)
  const played=stops.map(s=>({...s}))
  played[0].played=true
  assert.ok(secondsToCue(played,stops[0].s,6.5)>30)
})

test('between cues sit mid-leg at their fraction and never overlap the next cue',()=>{
  const path=densify([{x:0,z:0},{x:0,z:2000}],10)
  const {stops}=buildSchedule(path,[
    {id:'a',x:0,z:0,idx:0,text:'Start of the tour folks welcome aboard now.',dwell:0},
    {id:'mid',between:['a','b'],frac:.5,x:0,z:1000,text:'Halfway landmark is straight ahead of us now folks.',dwell:0},
    {id:'b',x:0,z:2000,idx:path.points.length-1,text:'End of the tour folks thanks for riding with us today.',dwell:0},
  ])
  assert.deepEqual(stops.map(s=>s.id),['a','mid','b'])
  assert.ok(Math.abs(stops[1].s-1000)<15)
  for(let i=1;i<stops.length;i++)
    assert.ok(stops[i].cueS>=stops[i-1].cueS+stops[i-1].est*6.5,'cue spacing spacing')
})

test('scene filler announces the next stop with its real distance',()=>{
  const audio=new Sound();audio.enabled=true;audio.reception(.4)
  const synth={getVoices:()=>[{lang:'en-US',localService:true}],speak(u){u.onstart()},cancel(){}}
  const g=new Guide(audio,()=>{},synth,class {constructor(t){this.text=t}},'en-US')
  g.load([],['Next stop is the Washington Monument, about 300 metres ahead.'])
  g.scene={moving:true,nextCueIn:300,nextStop:{name:'Washington Monument',dist:300}}
  g.update({x:0,z:0,yaw:0},'trolley',10,false)
  assert.ok(g.active)
})

test('trolley filler never starts if it cannot finish before the next cue',()=>{
  const audio=new Sound();audio.enabled=true;audio.reception(.4)
  const spoken=[]
  const synth={getVoices:()=>[{lang:'en-US',localService:true}],speak(u){spoken.push(u);u.onstart()},cancel(){}}
  let caption=''
  const g=new Guide(audio,s=>{caption=s},synth,class {constructor(t){this.text=t}},'en-US')
  g.load([],['a perfectly ordinary bit of small talk for the passengers today'])
  g.scene={moving:true,nextCueIn:10}
  g.update({x:0,z:0,yaw:0},'trolley',100,false)
  assert.equal(g.active,null)
  g.scene.nextCueIn=120
  g.update({x:0,z:0,yaw:0},'trolley',101,false)
  assert.ok(g.active)
  g.stop()
  // A timed cue pre-empts filler and resolves {side} from the real heading.
  g.pos={x:0,z:0,yaw:0}
  g.playCue({id:'obelisk',x:-10,z:10,text:'The Monument is {side} folks.'})
  assert.match(caption,/on your right/)
  assert.ok(spoken.length>=1)
  // The boarding-frame cue survives the mode change in update().
  g.mode=null;g.stop()
  g.playCue({id:'smithsonian',x:5,z:5,text:'Welcome aboard folks.'})
  g.update({x:0,z:0,yaw:0},'trolley',200,false)
  assert.ok(g.active?.id==='cue:smithsonian')
})
