import test from 'node:test'
import assert from 'node:assert/strict'
import {area,cameras} from '../src/flock.js'
import {position} from '../src/geography.js'

const street={a:{x:-100,z:20},b:{x:100,z:20}}
const world=(x=0)=>({osm:true,lat:27.3365,lon:-82.5307,limit:{x0:x-1600,z0:-1600,x1:x+1600,z1:1600},streets:{near:()=>[street]}})

test('Plate cameras are asked for in blocks, so the next streets rarely ask again',()=>{
  const box=area(world())
  assert.match(box,/^27\.\d,-82\.\d,27\.\d,-82\.\d$/)
  assert.equal(area(world(300)),box)
  assert.equal(area({osm:false}),null)
})
test('A plate camera stands where it is mapped and looks at its road',()=>{
  const w=world(),at=(x,z)=>{const p=position(w,{x,z});return [p.lat,p.lon]}
  const list=cameras(w,[[...at(10,5),null],[...at(9000,0),null]])
  assert.equal(list.length,1)
  assert.ok(Math.hypot(list[0].x-10,list[0].z-5)<1)
  assert.ok(Math.abs(list[0].yaw)<.01,'the road is to the south')
})
