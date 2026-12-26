import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {builtins,readPack} from '../src/maps.js'
import {blocked,prepare} from '../src/world.js'
import {tanks} from '../src/locale.js'
import {steamAmount} from '../src/steam.js'
import {distance,polygonDistance,project,rect} from '../src/math.js'

const tipton=()=>readPack(readFileSync('maps/tipton.osmcity').buffer,builtins.tipton)
test('Tall New York roofs carry water tanks, and row houses do not',()=>{
  const roof=(height,look,seed)=>({height,points:rect(0,0,24,20,.3),look:{type:'flats',region:'newyork',era:0,area:480,seed,...look}})
  const share=(height,look)=>Array.from({length:400},(_,i)=>tanks(roof(height,look,i))).filter(Boolean)
  const tall=share(22)
  assert.ok(tall.length>270&&tall.length<380,tall.length)
  for(const list of tall)for(const t of list){
    const hit=polygonDistance(t,rect(0,0,24,20,.3))
    assert.ok(hit.inside&&hit.d>t.r,'the tank stands on the roof')
  }
  assert.equal(share(9).length,0)
  assert.equal(share(15,{type:'house',style:'brownstone'}).length,0)
  assert.equal(share(22,{region:'southwest'}).length,0)
  assert.ok(share(22,{region:'chicago'}).length<180)
})
test('Steam vents follow the tunnel under the street and stay clear of corners and walls',()=>{
  const plain=prepare(tipton())
  assert.equal(plain.vents.length,0)
  const streets=plain.segments.filter(s=>s.len>60&&s.width>=5.8&&s.sidewalk).slice(0,20)
  const data=tipton();data.subways=streets.map(s=>[{x:s.a.x,z:s.a.z},{x:s.b.x,z:s.b.z}])
  const world=prepare(data)
  assert.ok(world.vents.length>=streets.length,world.vents.length)
  for(const v of world.vents){
    const d=Math.min(...streets.map(s=>project(v,s.a,s.b).d-s.width/2))
    assert.ok(d<1.2,'over the line')
    assert.equal(blocked(world,v,.3),false)
    if(v.grate)assert.ok([...world.streets.near(v,12)].every(s=>project(v,s.a,s.b).d>s.width/2-.2||s.width<5))
    for(const o of world.vents)assert.ok(o===v||distance(o,v)>5)
  }
})
test('Steam is light, never quite gone, and thickest in the cold',()=>{
  assert.ok(steamAmount({temp:-5})>steamAmount({temp:25})&&steamAmount({temp:35})>=.25)
  assert.ok(steamAmount({},45)>steamAmount({},228))
})
