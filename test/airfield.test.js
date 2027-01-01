import test from 'node:test'
import assert from 'node:assert/strict'
import {Batch} from '../src/mesh.js'
import {drawAirfield} from '../src/airfield.js'

const runway=ref=>({points:[{x:0,z:-1500},{x:0,z:1500}],width:45,ref})
const faces=(item,lod)=>{const b=new Batch();drawAirfield(b,item,{},lod);return b.pos.length}
test('Runway paint, thresholds and numbers show at every detail level',()=>{
  const near=faces(runway('18/36'),0),far=faces(runway('18/36'),1),bare=faces(runway(''),1)
  assert.equal(far,near,'the same paint from farther away')
  assert.ok(far>bare,'numbers and threshold bars are part of it')
})
test('A parallel runway carries its letter beside the number',()=>{
  assert.ok(faces(runway('14L/32R'),1)>faces(runway('14/32'),1))
})

import {joinRunways} from '../src/runways.js'
test('Runway outlines are dropped and overlapping tile pieces become one strip',()=>{
  const piece=(ref,pts)=>({width:45,ref,points:pts.map(([x,z])=>({x,z}))})
  const out=joinRunways([
    piece('14/32',[[-1164,-1080],[333,394]]),piece('14/32',[[266,327],[423,482]]),piece('14/32',[[354,414],[828,880],[990,1039]]),
    piece('',[[333,-224],[-217,482],[-276,482],[14,111],[333,-298],[333,-224]]),
    {width:23,ref:'A',points:[{x:0,z:0},{x:10,z:0}]}])
  const strips=out.filter(f=>f.width>30)
  assert.equal(strips.length,1)
  const [a,b]=strips[0].points
  assert.ok(Math.hypot(b.x-a.x,b.z-a.z)>3000,'the whole runway')
  assert.equal(out.length,2,'the taxiway stays')
})
