import test from 'node:test'
import assert from 'node:assert/strict'
import {chapters} from '../src/opening.js'
import {clips} from '../src/voice-over.js'

test('Every chapter of the opening is spoken, and each clip ends before its chapter does',()=>{
  for(const c of chapters){
    const own=clips.filter(k=>k.chapter===c.id).sort((a,b)=>a.at-b.at)
    assert.ok(own.length,c.id+' has a voice')
    own.forEach((k,i)=>assert.ok(k.at+k.length<(own[i+1]?.at??c.length)-.2,c.id+' leaves room'))
  }
})
test('The opening is for families and points to where to read more',()=>{
  const words=JSON.stringify(chapters)
  assert.doesNotMatch(words,/\b(gun|guns|blood|kill|weapon)/i)
  assert.match(words,/Wikipedia/)
})
