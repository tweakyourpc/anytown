import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fauna} from '../src/fauna.js'
import {ANIMALS} from '../src/animals.js'
import {awake,draw,encounter,landsAround,lives,meets,regionNames,regionOf,seasonal,weights} from '../src/fauna-life.js'
import {random} from '../src/math.js'
import {crossers,silhouette} from '../src/silhouettes.js'

const ids=(p,land,when)=>meets(p,land,when).map(m=>m.id)
test('the table of animals is complete',()=>{
  assert.equal(new Set(fauna.map(f=>f.id)).size,fauna.length)
  const habits=readFileSync(new URL('../scripts/fauna/habits.txt',import.meta.url),'utf8').split('\n').filter(l=>l&&l[0]!=='#').map(l=>l.split('|'))
  assert.deepEqual(new Set(habits.map(h=>h[0])),new Set(fauna.map(f=>f.id)))
  assert.ok(habits.every(h=>h.length===4&&h.every(Boolean)))
  for(const f of fauna){
    assert.ok(f.km2>0&&f.seen>0&&f.seen<=1&&f.sight>0&&f.herd[0]>0&&f.herd[1]>=f.herd[0],f.id)
    assert.ok(Object.keys(f.regions).every(r=>regionNames[r]),f.id)
    for(let m=0;m<12;m++)for(const r in f.regions)assert.ok(seasonal(f,r,m)>=0&&seasonal(f,r,m)<=1,f.id)
    assert.ok(Object.keys(f.regions).some(r=>[...Array(12).keys()].some(m=>seasonal(f,r,m)>0)),f.id+' is never there')
  }
  for(const a of ANIMALS.filter(a=>a.wm))assert.ok(fauna.some(f=>f.id===a.id),a.id+' has no line in the table')
})
test('animals keep to their own country',()=>{
  const p={homer:{lat:59.65,lon:-151.5},yellowstone:{lat:44.6,lon:-110.5},iowa:{lat:41.77,lon:-91.13},everglades:{lat:25.4,lon:-80.7},maine:{lat:45.3,lon:-69},keyWest:{lat:24.55,lon:-81.8},tucson:{lat:32.2,lon:-111}}
  assert.deepEqual(Object.values(p).map(regionOf),['AK','RM','MP','FL','NE','FL','SW'])
  const has=(id,q)=>lives(fauna.find(f=>f.id===id),q)
  assert.ok(has('bison',p.yellowstone)&&!has('bison',p.iowa)&&!has('bison',p.maine))
  assert.ok(has('crocodile',p.everglades)&&!has('crocodile',{lat:28.5,lon:-81.4}))
  assert.ok(has('moose',p.maine)&&!has('moose',p.iowa)&&!has('moose',p.tucson))
  assert.ok(has('eagle',p.iowa)&&has('eagle',p.homer)&&has('eagle',p.everglades))
  assert.ok(has('javelina',p.tucson)&&!has('javelina',p.yellowstone)&&!has('polarbear',p.homer))
  assert.equal(regionOf({lat:48.85,lon:2.35}),null)
  assert.deepEqual(meets({lat:48.85,lon:2.35},'city'),[])
})
test('they come and go with the season and the hour',()=>{
  const iowa={lat:41.77,lon:-91.13}
  assert.ok(ids(iowa,'yard',{month:6,hour:22}).includes('firefly')&&!ids(iowa,'yard',{month:0,hour:22}).includes('firefly'))
  assert.ok(ids(iowa,'woods',{month:5}).includes('chipmunk')&&!ids(iowa,'woods',{month:0}).includes('chipmunk'))
  assert.ok(!ids({lat:59.65,lon:-151.5},'sea',{month:0}).includes('humpback')&&ids({lat:20.8,lon:-156.7},'sea',{month:0}).includes('humpback'))
  const deer=fauna.find(f=>f.id==='whitetail');assert.ok(awake(deer,18)>awake(deer,12)*3)
})
test('there are as many as in nature: common ones often, rare ones seldom',()=>{
  const at=(p,land,id,hour=10,month=5)=>meets(p,land,{month,hour}).find(m=>m.id===id)?.here||0
  const iowa={lat:41.77,lon:-91.13},homer={lat:59.65,lon:-151.5}
  assert.ok(at(homer,'lake','eagle')>at(iowa,'lake','eagle')*.99&&at(homer,'coast','eagle')>at({lat:32.2,lon:-111},'lake','eagle')*4)
  assert.ok(at(iowa,'yard','robin')>at(iowa,'yard','redtail')*100)
  const rng=random('fauna'),seen={};let n=0
  for(let i=0;i<4000;i++)for(const e of encounter(iowa,'farm',{month:9,hour:18},rng)){seen[e.id]=(seen[e.id]||0)+e.count;n+=e.count}
  assert.ok(seen.crow>seen.redtail&&seen.redtail>(seen.bobcat||0)&&n/4000<60,JSON.stringify(seen))
  const w=weights(['robin','heron'],iowa,['yard'],{month:5,hour:10});assert.ok(w[0]>0&&w[1]===0)
  assert.equal(draw(['a','b'],[1,3],.2),'a');assert.equal(draw(['a','b'],[1,3],.3),'b');assert.equal(draw(['a'],[0],.5),null)
})
test('every warning sign has its animal',()=>{
  const c={n:0,beginPath(){},moveTo(){},closePath(){},fill(){this.done=1},quadraticCurveTo(...a){assert.ok(a.every(Number.isFinite));this.n++}}
  for(const id of crossers){silhouette(c,id,0,0,100);assert.ok(c.n>20&&c.done)}
})
test('the map tells what land it is, and where it is silent the region does',()=>{
  const near=()=>[],cover={x0:-200,z0:-200,cell:100,w:5,h:5,data:new Uint8Array(25).fill(1)}
  assert.deepEqual(landsAround({lat:45.2,lon:-69.1,cover,solids:{near}},{x:0,z:0}),['woods'])
  assert.deepEqual(landsAround({lat:41.77,lon:-91.13,solids:{near}},{x:0,z:0}),['farm'])
  const houses=()=>[1,2,3].map(()=>({points:[],h:6}))
  assert.deepEqual(landsAround({lat:41.77,lon:-91.13,solids:{near:houses}},{x:0,z:0}),['yard'])
  assert.deepEqual(landsAround({lat:41.77,lon:-91.13,solids:{near:()=>[1,2,3,4].map(()=>({points:[],h:40}))}},{x:0,z:0}),['city'])
})
