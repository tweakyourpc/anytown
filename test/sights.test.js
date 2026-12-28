import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {Batch} from '../src/mesh.js'
import {places} from '../src/places.js'
import {freeView} from '../src/handmade.js'
import {enlarged,playing,progress,shoreOf,sights,slopeNear} from '../src/sights.js'
import {shapes} from '../src/engine/shapes/index.js'
import hydrant from '../src/engine/shapes/hydrant.js'

test('Every national park has a sight, and every sight is a place to visit',()=>{
  const with_=new Set(sights.map(s=>s.park))
  assert.deepEqual(places.filter(p=>p.kind==='park'&&!with_.has(p.short)).map(p=>p.short),[])
  for(const s of sights){assert.ok(places.some(p=>p.kind==='sight'&&p.name===s.name),s.name);assert.ok(s.away>0&&s.away<700,s.name)}
})
test('A model from the queue is enlarged about the spot it stands on',()=>{
  const small=new Batch(),large=new Batch();enlarged({recipe:hydrant,scale:1})(small.at(5,2,7));enlarged({recipe:hydrant,scale:10})(large.at(5,2,7))
  const top=b=>b.pos.filter((_,i)=>i%3===1).reduce((m,v)=>Math.max(m,v),0)-2
  assert.ok(Math.abs(top(large)-top(small)*10)<.01);assert.equal(small.indices.length,large.indices.length)
})
test('Every job sheet of a sight names one that exists',()=>{
  const dir=new URL('../scripts/shapes/jobs/',import.meta.url);let n=0
  for(const f of readdirSync(dir)){const text=readFileSync(new URL(f,dir),'utf8'),name=text.match(/^sight: (.+)$/m)?.[1];if(name){n++;assert.ok(sights.some(s=>s.name===name),f);assert.ok(+text.match(/^scale: (.+)$/m)[1]>0,f)}}
  assert.ok(n>50)
})
test('A geyser plays and rests, and the first time comes soon',()=>{
  const jet={every:600,lasts:150};assert.ok(!playing(jet,10)&&playing(jet,60)&&!playing(jet,300)&&playing(jet,660))
})
test('The shore of a pool follows its outline, and a fall finds the cliff',()=>{
  const shore=shoreOf([{x:-10,z:-5},{x:10,z:-5},{x:10,z:5},{x:-10,z:5}],{x:0,z:0});assert.ok(Math.abs(shore(0)-5)<.01&&Math.abs(shore(Math.PI/2)-10)<.01)
  const s=slopeNear(x=>x>0?0:40,40);assert.ok(s.dx>0&&s.drop>39&&s.x+s.dx*s.length>0);assert.equal(slopeNear(()=>0,40),null)
})
test('A visitor starts where no hill hides the sight',()=>{
  const o={x:0,z:0,yaw:0,of:{size:{high:20},stand:[0,100]}},listed=freeView({terrainHeight:()=>0},o),moved=freeView({terrainHeight:(x,z)=>Math.abs(x)<15&&z>30&&z<70?60:0},o)
  assert.ok(Math.hypot(listed.x,listed.z-100)<.01);assert.ok(Math.abs(moved.x)>20)
})
test('Every sight says how far it is, and a wire model stands only where nothing is done',()=>{
  for(const s of sights){const p=progress[s.far];assert.ok(p.label&&p.sign&&p.text,s.name);if(shapes.some(m=>m.sight===s.name))assert.ok(!p.wire,s.name)}
})
