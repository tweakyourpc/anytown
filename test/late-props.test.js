import test from 'node:test'
import assert from 'node:assert/strict'
import {District} from '../src/tiles.js'

test('What arrives after the streets still gets into the picture',()=>{
  const world={osm:true,buildings:[],props:[],lots:[],segments:[],junctions:[]},d=new District(world,{remove(){}},null,null),near={type:'flockcam',x:3,z:4},far={type:'flockcam',x:900,z:-900}
  d.add([near]);d.add([far])
  for(const p of [near,far]){
    const t=d.tiles.find(t=>t.items.some(i=>i.p===p&&i.type==='prop'))
    assert.ok(t&&Math.abs(t.x-p.x)<=17&&Math.abs(t.z-p.z)<=17)
  }
})
