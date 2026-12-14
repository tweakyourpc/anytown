import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readPack} from '../src/maps.js'
import {prepare,blocked} from '../src/world.js'
import {countryside} from '../src/county.js'
import {seasonalMesh} from '../src/holidays.js'
import {household,seasonDay,displayFor,lightsDay,blower,lawnClock,lawnWind} from '../src/season.js'
import {lightStop,lawn,legend} from '../src/lawns.js'
import {animateFans,collection,inflatable,samplePose} from '../src/inflatables.js'
import {Batch} from '../src/mesh.js'
import {Simulation} from '../src/simulation.js'
import {utcOffset,sunAt} from '../src/sky.js'
import {clearOfPavement} from '../src/lanes.js'
import {manual} from '../src/climate.js'
import {bounds,distance,Grid,random} from '../src/math.js'

const town=()=>prepare(countryside())
const testDay=(time,zone)=>{
  const ms=Date.parse(time)
  return lightsDay(seasonDay(ms,utcOffset(ms,{zone})))
}
test('The winter stream still assigns the original participants, sizes, colors, timers and removal dates',()=>{
  const names=new Set()
  let participants=0,collectors=0
  for(let i=0;i<3000;i++){
    const r=random(i+'/winter'),s=household(i)
    assert.deepEqual(s,household(i))
    names.add(s.personality)
    assert.equal(!!s.level,r()<.64)
    if(!s.level){assert.equal(displayFor(i,23),null);continue}
    participants++
    r();r()
    const size=r()
    assert.equal(s.level,1+Number(size>=.42)+Number(size>=.74)+Number(size>=.95))
    assert.equal(s.multicolor,r()<.46)
    assert.equal(s.off,r()<.12?30:r.range(21.65,25.1))
    assert.deepEqual(displayFor(i,s.installed),s)
    assert.deepEqual(displayFor(i,s.removed-1),s)
    assert.equal(displayFor(i,s.removed),null)
    assert.ok(s.fill>=6&&s.fill<=12&&s.drain>=8&&s.drain<=18)
    assert.ok(s.delay>=-1500&&s.delay<=2700)
    if(s.collector)collectors++
  }
  assert.ok(names.size>=8&&participants>1800&&participants<2040&&collectors>70&&collectors<280)
})

test('The two Lights nights use the local calendar, including leap years and both coasts',()=>{
  for(const year of [2024,2025,2028]){
    const at=(d,h,zone='America/Chicago')=>testDay(year+'-12-'+d+'T'+h+':00Z',zone)
    assert.equal(at(24,'05:59'),false)
    assert.equal(at(24,'06:00'),true)
    assert.equal(at(25,'20:12'),true)
    assert.equal(at(26,'05:59'),true)
    assert.equal(at(26,'06:00'),false)
    assert.equal(at(24,'05:15','America/New_York'),true)
    assert.equal(at(24,'05:15','America/Los_Angeles'),false)
    assert.equal(at(26,'07:59','America/Los_Angeles'),true)
  }
  assert.equal(lightsDay(seasonDay(Date.UTC(2024,1,29),0)),false)
})

test('Daylight, sunset, midnight, late timers and dawn use the solar crossings',()=>{
  const g=new Simulation(town())
  g.rate=1;g.setDate('2028-12-24');g.setHour(12)
  const c=lawnClock(g),s={fill:8,drain:12,delay:-900,off:24.5}
  const at=(seconds,state=s)=>blower(state,{...c,seconds})
  for(const t of [c.rise,c.set]){
    const ms=g.ms+(t-43200)*1000
    assert.ok(Math.abs(sunAt(ms,g.world.lat,g.world.lon).alt+.833)<.01)
  }
  assert.equal(at(43200).mode,'OFF')
  assert.deepEqual(at(c.set-896),{mode:'INFLATING',factor:.5})
  assert.equal(at(c.set).mode,'ACTIVE')
  assert.equal(at(86399).mode,'ACTIVE')
  assert.equal(at(0).mode,'ACTIVE')
  assert.deepEqual(at(1806),{mode:'DEFLATING',factor:.5})
  assert.equal(at(1812).mode,'OFF')
  assert.equal(at(43200,{...s,always:true}).mode,'ACTIVE')
  assert.equal(at(c.rise-1,{...s,off:30}).mode,'ACTIVE')
  assert.equal(at(c.rise+12,{...s,off:30}).mode,'OFF')
  assert.equal(construct(12),.5)
  function construct(pace){return blower(s,{...c,pace,seconds:c.set-900+4*pace}).factor}
})

test('Directional wind, recovery and reduced motion respect the actual weather controls',()=>{
  const calm=lawnWind(manual('Clear')),wind=lawnWind(manual('Windy'))
  assert.ok(Math.hypot(...calm)<Math.hypot(...wind))
  assert.ok(Math.hypot(...lawnWind(manual('Tornado')))<=.159)
  assert.ok(lawnWind({angle:Math.PI/2,wind:4})[0]<0)
  assert.equal(Math.hypot(...lawnWind(manual('Windy'),true)),0)
  const g=new Simulation(town())
  g.setHour(20);g.changeWeather('Tornado')
  const s={fill:10,drain:16,always:true,protected:true}
  g.time+=8
  assert.deepEqual(blower(s,lawnClock(g)),{mode:'STORM_DISABLED',factor:.5})
  g.time+=9
  assert.equal(blower(s,lawnClock(g)).factor,0)
  assert.equal(blower({...s,protected:false},lawnClock(g)).factor,1)
  g.changeWeather('Clear');g.time+=5
  assert.equal(blower(s,lawnClock(g)).factor,.5)
})

test('The same suitable house wins after reentry, reverse enumeration and a camera move',()=>{
  const a=town(),b=town()
  b.buildings.reverse()
  const home=lightStop(a).home
  assert.equal(home.seed,lightStop(b).home.seed)
  assert.equal(a.buildings.filter(h=>legend(a,h)).length,1)
  const g=new Simulation(a)
  g.setDate('2026-12-24')
  g.setHour(20)
  const visit=(world,focus)=>{
    g.world=world
    const mesh=seasonalMesh(g,23,null,focus)
    animateFans(mesh,lawnClock(g))
    const items=mesh.userData.fans.filter(f=>f.state?.legend).map(f=>[f.kind,f.x,f.z,f.factor])
    mesh.geometry.dispose()
    return items
  }
  const items=visit(a,home)
  assert.ok(items.length>=2&&items.every(i=>i[3]===1))
  assert.deepEqual(visit(b,{x:home.x+8,z:home.z-26}),items)
  g.setHour(12)
  assert.ok(visit(a,home).every(i=>i[3]===0))
  assert.ok(g.setDate('2026-07-24'))
  assert.equal(seasonalMesh(g,seasonDay(g.ms,g.zoneOffset),null,home),undefined)
  assert.equal(g.setDate('2026-02-29'),false)
  g.setDate('2026-12-25');g.shiftHour(8)
  assert.deepEqual(visit(a,home),items)
})

test('Lawn slots clear streets, sidewalks, porches, solid buildings and each other',()=>{
  const w=town()
  let count=0
  for(const b of w.buildings.filter(b=>b.role==='house')){
    const {slots,canes}=lawn(w,b)
    for(const p of [...slots,...canes]){
      assert.ok(clearOfPavement(w,p,p.r||.2))
      assert.equal(blocked(w,p,p.r||.2),false)
      for(const q of slots)if(q!==p)assert.ok(distance(p,q)>q.r+(p.r||.2))
    }
    count+=slots.length
  }
  assert.ok(count>10)
})

test('Washington row houses share a corner without overlapping across a district boundary',()=>{
  const pack=readFileSync('maps/washington.osmcity').buffer
  const read=center=>{
    const data=readPack(pack,{id:'washington',center})
    // Two overlapping windows on the same map. Keep coordinates in its
    // projection, just like Districts.request when the driver changes tiles.
    data.buildings=data.buildings.filter(b=>distance(bounds(b.points),center)<220)
    data.roads=data.roads.filter(r=>r.points.some(p=>distance(p,center)<290))
    data.lots=data.lots.filter(l=>distance(bounds(l.points),center)<240)
    return prepare(data)
  }
  const compare=(w,reverse)=>{
    const list=w.buildings.filter(b=>b.kind===1),occupied=new Grid(5),result=[]
    if(reverse)list.reverse()
    for(const b of list){
      const {slots,canes}=lawn(w,b)
      for(const p of slots.concat(canes)){
        for(const q of occupied.near(p,3))assert.ok(distance(p,q)>(p.r||.205)+(q.r||.205))
        occupied.add(p)
      }
      if([4293919790,3446669149].includes(b.seed))result.push([b.seed,household(b.seed),legend(w,b),slots])
    }
    return result.sort(([a],[b])=>a-b)
  }
  const a=compare(read({x:1466,z:-1900}),false)
  assert.equal(a.length,2)
  assert.equal(a[0][3].length+a[1][3].length,3)
  assert.deepEqual(compare(read({x:1520,z:-1860}),true),a)
})

test('The same mapped legend remains active after leaving the block and returning at night',()=>{
  const pack=readFileSync('maps/tipton.osmcity').buffer
  function snapshot(center){
    const w=prepare(readPack(pack,{id:'tipton',center,zone:'America/Chicago'}))
    const b=w.buildings.find(h=>h.seed===1462867572)
    assert.ok(legend(w,b))
    const g=new Simulation(w)
    g.setDate('2028-12-25');g.setHour(20)
    const mesh=seasonalMesh(g,24,null,b)
    animateFans(mesh,lawnClock(g))
    const toys=mesh.userData.fans.filter(f=>f.state?.legend).map(f=>[f.x,f.z,f.kind,f.mode])
    mesh.geometry.dispose()
    return toys
  }
  const a=snapshot({x:0,z:0})
  assert.ok(a.length>=2&&a.every(f=>f[3]==='ACTIVE'))
  assert.deepEqual(snapshot({x:-240,z:-480}),a)
})

test('All eight samples share one mesh, keep visible off poses and leave the stakes fixed',()=>{
  const b=new Batch()
  for(let i=0;i<collection.length;i++)inflatable(b,{x:i*3,y:0,z:0,yaw:0,scale:1,sku:String(i)},i,null,'sku'+i)
  const mesh=b.mesh(null)
  mesh.userData.fans=b.fans
  const pos=mesh.geometry.attributes.position,original=pos.array.slice()
  for(const fan of b.fans){
    const a=3*fan.start,end=a+fan.open.length
    animateFans(mesh,null,{sku:fan.sku,mode:0})
    const off=pos.array.slice(a,end)
    const height=points=>Math.max(...points.filter((_,i)=>i%3===1))
    assert.ok(height(off)>.1&&height(off)<.88)
    assert.ok(off.some((v,i)=>i%3===0&&Math.abs(v-original[a+i])>.15))
    animateFans(mesh,null,{sku:fan.sku,mode:1,elapsed:4})
    assert.ok(height(pos.array.slice(a,end))>height(off))
    animateFans(mesh,null,{sku:fan.sku,mode:2})
    assert.deepEqual(pos.array.slice(a-6,a),original.slice(a-6,a))
    assert.ok(height(pos.array.slice(a,end))>1.4)
  }
  assert.equal(samplePose(5,6).factor,.5)
  assert.ok(pos.array.every(Number.isFinite))
  mesh.geometry.dispose()
})
