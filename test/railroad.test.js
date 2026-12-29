import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene} from 'three'
import {CROSSINGS,Railroad} from '../src/railroad.js'

test('The crossing bell is heard only within two car lengths of the tracks',()=>{
  const heard=(d,x=0,y=0)=>{
    let volume=null
    const line=new Railroad(new Scene(),null,v=>{volume=v})
    line.update({world:{id:'country'},focus:{x:CROSSINGS[0].x+x,z:112-d,y},cars:[{type:'train',x:CROSSINGS[0].x,speed:0}]},.1)
    return volume
  }
  assert.equal(heard(3),1)
  assert.ok(heard(8)>0&&heard(8)<1)
  for(const d of [11,20,40,112,400])assert.equal(heard(d),0,d+' m from the tracks')
  assert.equal(heard(0,20),0,'along the rails')
  assert.equal(heard(0,0,29),0,'up in a drone')
  // The game once dropped the volume on the way to the speaker.
  assert.match(readFileSync('src/main.js','utf8'),/new Railroad\(view\.scene,view\.mat,volume=>audio\.bell\(volume\)\)/)
})
