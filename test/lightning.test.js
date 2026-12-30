import test from 'node:test'
import assert from 'node:assert/strict'
import {channel,farFlash,flash,glow,heatStorm,stormy,thunder} from '../src/lightning.js'
import {forecast,manual} from '../src/climate.js'
import {distance,Grid,random} from '../src/math.js'

const report=code=>forecast({temperature_2m:24,weather_code:code,wind_speed_10m:6,cloud_cover:90})
test('only thunderstorms and tornadoes have lightning',()=>{
  for(const code of [0,3,45,61,65,75,82])assert.equal(stormy({weather:'Rain',conditions:report(code)}),0,code)
  for(const code of [95,96,99])assert.ok(stormy({weather:'Rain',conditions:report(code)})>0,code)
  assert.equal(stormy({weather:'Rain',conditions:manual('Rain')}),0)
  assert.ok(stormy({weather:'Thunderstorm',conditions:manual('Thunderstorm')})>0)
})
test('flashes keep their distance, most stay in the clouds, and never more than three light up in a second',()=>{
  const r=random('test'),focus={x:40,z:-20},times=[],kinds=new Set();let t=0,ground=0
  for(let i=0;i<600;i++){
    const f=flash(r,{},focus,1.5);t+=f.wait;ground+=/forked|bolt/.test(f.kind);kinds.add(f.kind)
    assert.ok(distance(f,focus)>370)
    for(const s of f.strokes)times.push(t+s.t)
  }
  assert.ok(ground>120&&ground<260,ground+' of 600')
  assert.deepEqual([...kinds].sort(),['bolt','crawler','forked','sheet'])
  for(let i=3;i<times.length;i++)assert.ok(times[i]-times[i-3]>1,'four flashes in a second')
  // Without flicker for those who asked for less motion: up once, down once, and dim.
  const f=flash(r,{},focus),curve=Array.from({length:150},(_,i)=>glow(f,i/100,true)),top=curve.indexOf(Math.max(...curve))
  assert.ok(Math.max(...curve)<=.31&&curve.every((v,i)=>i===0||(i<=top?v>=curve[i-1]:v<=curve[i-1])))
})
test('a stroke seeks the tallest building and its channel runs unbroken from the cloud to the roof',()=>{
  const solids=new Grid(40),tower={x0:900,x1:940,z0:0,z1:40,points:[1],height:310},shed={x0:910,x1:930,z0:10,z1:30,points:[1],height:30}
  for(const b of [tower,shed])solids.add(b,b)
  const r=random('tower');let hits=0
  for(let i=0;i<4000;i++){const f=flash(r,{solids},{x:0,z:0});if(f.top){assert.equal(f.top,310);hits++}}
  assert.ok(hits>0)
  const plan={kind:'forked',x:920,z:20,base:1000,top:310,seed:7,strokes:[{t:0,power:1}]},parts=channel(plan,5),main=parts.filter(p=>p[3]===1)
  assert.equal(main.length,64);assert.ok(parts.length>90&&parts.length<=460)
  assert.deepEqual(main.at(-1)[1],[920,315,20])
  for(let i=1;i<main.length;i++)assert.deepEqual(main[i][0],main[i-1][1])
  assert.ok(parts.every(p=>p.flat().every(Number.isFinite)))
})
test('thunder arrives three seconds a kilometre later, and from far away it is low and quiet',()=>{
  const at=x=>thunder(channel({kind:'forked',x,z:0,base:900,top:0,seed:3,strokes:[]}),{x:0,z:0}),near=at(500),far=at(5000)
  assert.ok(near[0].delay>1&&near[0].delay<2.6,near[0].delay);assert.ok(far[0].delay>12.5&&far[0].delay<16,far[0].delay)
  assert.ok(near[0].vol>far[0].vol*4&&near[0].high>far[0].high*3)
  assert.ok(near.every((p,i)=>!i||p.delay>=near[i-1].delay))
})
test('heat lightning belongs to warm, dry nights, stands in one place and makes no thunder',()=>{
  const at=(ms,lat,lon,over={})=>({ms,zoneOffset:-5*36e5,weather:'Clear',conditions:{kind:'Clear',wind:2},rain:0,cloud:0,fog:0,world:{lat,lon},...over})
  const nights=(month,lat,lon,over,sun=-20)=>Array.from({length:28},(_,i)=>heatStorm(at(Date.UTC(2026,month,i+1,3),lat,lon,over),sun)).filter(Boolean).length
  const florida=nights(6,28,-81.5)
  assert.ok(florida>6&&florida<22,florida+' of 28 nights in Florida')
  assert.ok(nights(6,36,-117)<florida)
  assert.equal(nights(0,44,-93),0)
  assert.equal(nights(6,28,-81.5,{},10),0,'not by day')
  assert.equal(nights(6,28,-81.5,{rain:.6}),0)
  assert.equal(nights(6,28,-81.5,{conditions:{storm:true}}),0,'a storm overhead has its own')
  const r=random('far'),storm={way:1}
  for(let i=0;i<100;i++){const f=farFlash(r,{x:0,z:0},storm);assert.equal(f.kind,'heat');assert.ok(f.d>=38000&&f.wait>1.7);assert.ok(Math.abs(Math.atan2(f.x,f.z)-1)<.25)}
})
