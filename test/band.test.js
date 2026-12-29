import test from 'node:test'
import assert from 'node:assert/strict'
import {unpack} from '../src/band.js'
import {table} from '../src/samples.js'
import {rags} from '../src/rags.js'
import {stations} from '../src/score.js'

test('Every instrument unpacks to a clean note',()=>{
  for(const [name,notes] of Object.entries(table))for(const [key,rate,first,length,loop] of notes){
    const x=unpack(first,length),peak=x.reduce((m,v)=>Math.max(m,Math.abs(v)),0),mean=x.reduce((n,v)=>n+v,0)/length
    assert.ok(peak>.7&&peak<=1,`${name} ${key} peak ${peak}`)
    assert.ok(Math.abs(mean)<.03,`${name} ${key} drifts ${mean}`)
    assert.ok(loop<length&&rate>=8000)
    if(loop)assert.ok(Math.abs(x[length-1]-x[loop])<.35,`${name} ${key} loops without a click`)
  }
})
test('The rags are playable and the stations are all there',()=>{
  assert.deepEqual(Object.keys(stations),['country','rock','jazz','folk','ragtime'])
  for(const {id,notes} of rags){
    assert.equal(notes.length%3,0,id)
    for(let i=0;i<notes.length;i+=3)assert.ok(notes[i]>=0&&notes[i+1]>=21&&notes[i+1]<=108&&notes[i+2]>0,id)
  }
})
