import test from 'node:test'
import assert from 'node:assert/strict'
import {crest,high,mast,onSkyway,piers,rise,side,skyRoad,skyway,skywaySolids,stays,unit} from '../src/skyway.js'
import {goldenGate} from '../src/golden-gate.js'
import {planFor} from '../src/bridge-lights.js'
import {crossSection} from '../src/lanes.js'
import {mapPoint} from '../src/geography.js'

const world=(lat,lon,extra={})=>{
  const scale=40075016.686*Math.cos(lat*Math.PI/180)/16384,ox=(lon+180)/360*16384,oy=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192
  return {projection:{scale,ox,oy},land:{datum:2},center:{x:0,z:0},lat,lon,limit:{x0:-900,z0:-900,x1:900,z1:900},...extra}
}
test('The Skyway stands in Tampa Bay at its real height, wherever a trip began',()=>{
  for(const [lat,lon] of [[27.6205,-82.6556],[27.7,-82.679],[27.55,-82.6]]){
    const w=world(lat,lon),g=skyway(w)
    assert.ok(g&&Math.abs(g.scale-1)<.01);assert.equal(goldenGate(w),null)
    assert.ok(Math.abs(skyRoad(w,g)-57.7)<.05,'59.7 m above the bay in the middle')
    // Both roadways as mapped, at the south tower.
    const road=[[27.61905,-82.65447],[27.6185,-82.65406]].map(([lat,lon])=>mapPoint(w,{lat,lon}))
    assert.ok(onSkyway(w,{bridge:true,kind:'motorway',points:road}));assert.ok(!onSkyway(w,{kind:'motorway',points:road}))
  }
  assert.equal(skyway(world(40.7,-74)),null)
})
test('The road climbs 4 percent at most and never jumps',()=>{
  for(let s=-4000;s<2690;s+=5)assert.ok(Math.abs(rise(s+5)-rise(s))<=.2051,'at '+s)
  assert.ok(rise(0)-5>54,'ships fit below');assert.ok(rise(1700)>6&&rise(1700)<7)
})
test('Spans, masts and stays have the published sizes',()=>{
  assert.ok(Math.abs(mast*2-365.8)<.1&&Math.abs(side-164.6)<.1&&Math.abs(crest-131.4)<.1)
  assert.equal(stays.length*2*2,84);assert.ok(stays.at(-1).out<=side+.2)
  const low=piers.filter(p=>p.k===1&&p.s>high).map(p=>p.s);assert.ok(low.every((s,i)=>!i||Math.abs(s-low[i-1]-41.148)<1e-6))
  assert.ok(!piers.some(p=>Math.abs(p.s)<mast-1),'nothing stands in the ship channel');assert.ok(piers.some(p=>p.s>unit&&p.s<high))
})
test('Boats meet the piers, cars have two lanes each way',()=>{
  const w=world(27.6205,-82.6556),list=skywaySolids(w)
  assert.ok(list.length>30);assert.ok(list.every(b=>b.height<56&&b.points.length===4))
  assert.equal(crossSection({famous:'skyway'}).lanes,2);assert.equal(crossSection({famous:true}).lanes,3)
})
test('The lights follow the calendar',()=>{
  const on=(m,d,y=2026)=>planFor(Date.UTC(y,m-1,d,20)).key
  assert.deepEqual([on(1,1),on(1,20),on(2,14),on(3,17),on(4,22),on(5,5),on(6,15),on(7,4),on(8,1),on(10,5),on(10,31),on(11,20),on(12,25),on(12,29),on(12,31)],
    ['newyear','winter','valentine','green','earth','spring','rainbow','flag','summer','pink','halloween','autumn','christmas','winter','newyear'])
  // Memorial Day 2026 is May 25, Labor Day September 7, Presidents' Day February 16.
  assert.deepEqual([on(5,25),on(9,7),on(2,16),on(5,26),on(9,8)],['flag','flag','flag','spring','autumn'])
  for(let d=0;d<366;d++)assert.equal(planFor(Date.UTC(2027,0,1)+d*864e5).colors.length,3)
})
