import test from 'node:test'
import assert from 'node:assert/strict'
import {farmsteads} from '../src/farm.js'

const rect=(x,z,w,l)=>[{x,z},{x:x+w,z},{x:x+w,z:z+l},{x,z:z+l}]
const place=(x,z,landuse)=>({lat:42,lon:-93,open:()=>true,streets:{near:()=>[]},landuse,
  buildings:[{points:rect(x,z,12,14)},{points:rect(x+25,z,20,30)}]})

test('a farmhouse and barn make a farm, but never on an airfield',()=>{
  const open=place(0,0)
  farmsteads(open)
  assert.equal(open.farms.length,1)
  const data=new Uint8Array(100).fill(3)
  const airport=place(0,0,{x0:-50,z0:-50,cell:20,w:10,h:10,data})
  farmsteads(airport)
  assert.equal(airport.farms.length,0)
  assert.ok(airport.buildings.every(b=>!b.farm))
})
