import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene} from 'three'
import {CROSSINGS,Railroad} from '../src/railroad.js'

test('The crossing bell fades as you walk away and cannot be heard across town',()=>{
  const heard=d=>{
    let volume=null
    const line=new Railroad(new Scene(),null,v=>{volume=v})
    line.update({world:{id:'country'},focus:{x:CROSSINGS[0].x,z:112-d},cars:[{type:'train',x:CROSSINGS[0].x,speed:0}]},.1)
    return volume
  }
  const steps=[5,40,80,112,160,200,400].map(heard)
  assert.equal(steps[0],1)
  for(let i=1;i<steps.length;i++)assert.ok(steps[i]<steps[i-1]||steps[i]===0,steps.join(' '))
  assert.ok(steps[3]<.25,'faint on Main Street')
  assert.equal(steps[5],0)
  // The game once dropped the volume on the way to the speaker.
  assert.match(readFileSync('src/main.js','utf8'),/new Railroad\(view\.scene,view\.mat,volume=>audio\.bell\(volume\)\)/)
})
