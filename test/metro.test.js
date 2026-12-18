import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {builtins,readPack} from '../src/maps.js'
import {distance,forward} from '../src/math.js'
import {prepare,blocked} from '../src/world.js'
import {Simulation,newProfile} from '../src/simulation.js'
import {railSound} from '../src/sound.js'
import {installMetro,stationKey,startAtMetro,stationCoords,departures,requestService,runProfile,
  edge,foot,platformY,railCenter,toggleSeat,metroPosition,cars,doors} from '../src/metro.js'

const world=prepare(readPack(readFileSync('maps/washington.osmcity').buffer,builtins.washington))
const metro=installMetro(world,JSON.parse(readFileSync('maps/dc-metro.json')))
const mall='Smithsonian',triangle='Federal Triangle'
function fresh(stop=mall){
  const game=new Simulation(world,{...newProfile(),mode:'Walk & drone'})
  startAtMetro(game,stationKey(stop))
  return game
}
function move(game,seconds,z=0,x=0){
  const heading=game.transit?.stop.yaw??game.player.yaw
  for(let i=0;i<Math.round(seconds*60);i++)game.tick(1/60,{x,z,heading})
}
function until(game,done,seconds=60,z=0,x=0){
  for(let i=0;i<seconds*60&&!done();i++)move(game,1/60,z,x)
  const t=game.transit
  assert.ok(done(),JSON.stringify({stop:t?.stop.name,d:t?.d,x:t?.x,state:t?.train?.phase,train:t?.trains[0].phase,guide:t?.guide?.points}))
}
function descend(game){
  until(game,()=>game.transit&&!game.transit.stairs,18,1)
  return game.transit
}
function waitForBoarding(game,t){
  until(game,()=>t.trains[0].phase==='open',14)
}
test('Real OSM alignments, six services and clear DC street approaches',()=>{
  assert.equal(metro.stations.length,19)
  assert.equal(metro.lines.length,6)
  for(const line of metro.lines){
    assert.equal(line.segments.length,line.stations.length-1)
    for(const [i,segment] of line.segments.entries()){
      assert.ok(segment.length>200&&segment.length<1900,segment.length)
      assert.ok(segment.points.length>=2)
      for(const j of [0,1]){
        const s=metro.byName.get(line.stations[i+j])
        const p=segment.points.at(j?-1:0)
        assert.ok(distance(s.entry,p)<250,s.name)
      }
    }
  }
  assert.deepEqual(metro.byName.get('Union Station').lines.map(l=>l.name),['Red Line'])
  for(const s of metro.stations){
    assert.equal(blocked(world,s,.3),false,s.name)
    assert.equal(blocked(world,forward(s.entry,s.yaw,2),.3),true)
    assert.ok(departures(s).length)
    const game=fresh(s.name)
    assert.equal(game.prompt().object.metro.name,s.name)
    const t=descend(game)
    assert.equal(t.stop,s)
    assert.ok(Math.abs(game.player.deck-platformY)<1e-6)
    until(game,()=>!game.transit,14,-1)
    assert.equal(game.player.deck,0)
    assert.equal(blocked(world,game.player,.27),false)
  }
})
test('Walking via the entrance descends through the concourse, waits for doors and rides every metre',()=>{
  const game=fresh()
  move(game,4,1)
  const t=game.transit
  assert.ok(t.stairs&&game.player.deck<-1&&game.player.deck>-4)
  const stop=t.stop
  move(game,9.5,1)
  assert.equal(t.stairs,false)
  assert.ok(t.d>=foot&&t.d<edge(1))
  assert.ok(['approach','opening'].includes(t.trains[0].phase))
  assert.equal(t.train,null)
  until(game,()=>!!t.train,6,1)
  move(game,.7,1)
  assert.ok(Math.abs(t.d-railCenter(1))<.35)
  assert.equal(t.train.phase,'open')
  until(game,()=>t.run,9)
  assert.equal(t.stop,stop)
  const start={...game.player}
  move(game,2,-1)
  assert.equal(t.train.phase,'riding')
  assert.ok(t.d>edge(1))
  assert.ok(distance(start,game.player)>1&&distance(start,game.player)<12)
  const record=[]
  while(t.run&&record.length<4000){
    const p={...game.player}
    record.push(t.train.speed)
    move(game,1/60)
    assert.ok(distance(p,game.player)<.9,'continuous movement')
  }
  assert.ok(Math.max(...record)>17&&record.at(-1)<.1)
  assert.equal(t.stop.name,triangle)
  assert.equal(t.train.phase,'opening')
  assert.equal(t.train.speed,0)
  assert.ok(t.train)
  move(game,1.3)
  until(game,()=>!t.train,2,-1)
  until(game,()=>!game.transit,18,-1)
  assert.ok(distance(game.player,metro.byName.get(triangle).entry)<.2)
})
test('An assisted boarding and requested exit still walk through the train door',()=>{
  const game=fresh(),t=descend(game)
  waitForBoarding(game,t)
  game.interact()
  assert.ok(t.guide&&!t.train)
  until(game,()=>t.train&&!t.guide,5)
  until(game,()=>t.run,10)
  game.interact()
  assert.ok(t.request)
  until(game,()=>!t.train&&!t.guide)
  assert.equal(t.stop.name,triangle)
  assert.ok(t.d<edge(1)&&t.d>foot)
  assert.equal(t.stairs,false)
  game.recover()
  assert.ok(!game.transit)
})
test('Transfers wait for the requested service and NoMa has a walkable exit',()=>{
  const g=fresh('Union Station'),t=descend(g)
  const route=departures(t.stop).find(r=>r.next==='NoMa–Gallaudet U')
  assert.ok(route)
  requestService(g,route)
  until(g,()=>t.trains[0].phase==='open'&&t.trains[0].next===route.next,32)
  assert.equal(t.trains[0].next,route.next)
  g.interact()
  until(g,()=>t.run,12)
  g.interact()
  until(g,()=>!t.train&&!t.guide,90)
  assert.equal(t.stop.name,route.next)
  until(g,()=>!g.transit,18,-1)
  const exit={...g.player}
  move(g,1,-1)
  assert.ok(distance(g.player,exit)>1.5)
})
test('Train acceleration, cruise and braking are continuous at both ends of every hop',()=>{
  for(const {length} of metro.segments.flat()){
    const r=runProfile(length)
    assert.deepEqual(r.at(0),{metres:0,speed:0})
    assert.deepEqual(r.at(r.duration),{metres:length,speed:0})
    const mid=r.at(r.duration/2)
    assert.ok(Math.abs(mid.metres-length/2)<.001)
    assert.ok(mid.speed>0&&mid.speed<=26)
  }
})
test('An approaching train leaves without the player and another arrives',()=>{
  const g=fresh(),t=descend(g)
  waitForBoarding(g,t)
  const train=t.trains[0]
  until(g,()=>train.phase==='leaving',22)
  assert.equal(train.open,0)
  until(g,()=>train.phase==='open',25)
  assert.equal(t.stop.name,mall)
  assert.equal(t.train,null)
  assert.ok(Math.abs(stationCoords(t.stop,g.player).d-t.d)<.001)
})

test('Releasing W on the threshold finishes boarding and the doors close behind you',()=>{
  const g=fresh(),t=descend(g),events=[]
  g.emit=(type,key)=>{if(type==='sound')events.push(key)}
  until(g,()=>!!t.train,12,1)
  assert.ok(t.d-edge(1)<.1)
  move(g,1)
  assert.ok(Math.abs(t.d-railCenter(1))<.01)
  assert.equal(railSound(t).level,0)
  until(g,()=>t.run,9)
  assert.deepEqual(events.filter(e=>e.startsWith('doors')),['doorsOpen','doorsClose'])
  move(g,6)
  assert.ok(railSound(t).level>.5)
  assert.ok(distance(metroPosition(t),t.run.segment.points.at(-1))>10)
  g.openPortal({kind:'local',x:0,z:0})
  g.fly(true)
  assert.ok(!g.portal&&!g.drone&&g.transit===t)
  g.recover()
  assert.equal(g.player.deck,0)
  assert.equal(railSound(g.transit).level,0)
})

test('Window seats are reached through the aisle, and moving or requesting an exit gets you up',()=>{
  const g=fresh(),t=descend(g)
  until(g,()=>t.run,19,1)
  move(g,.2)
  toggleSeat(g)
  assert.ok(t.guide&&!t.seated)
  until(g,()=>t.seated,3)
  assert.ok(Math.abs(t.x)>1.4&&t.train)
  move(g,.3,0,1)
  assert.ok(!t.seated)
  toggleSeat(g)
  until(g,()=>t.seated,3)
  g.interact()
  assert.ok(t.request&&t.seated)
  until(g,()=>t.atExit,55)
  assert.equal(t.stop.name,triangle)
  assert.ok(!t.seated&&!t.train&&!t.guide)
  assert.ok(Math.abs(t.x)<.01&&t.d>foot)
})

test('All nine doors on each side let a passenger board, ride and walk back to the stairs',()=>{
  for(const side of [1,-1])for(const car of cars)for(const door of doors){
    const g=fresh(),t=descend(g)
    const train=t.trains[side===1?0:1]
    const next=train.next
    // Stand in the unobstructed strip at each door to test both tracks.
    t.x=car+door
    t.d=edge(side)-side*1.26
    until(g,()=>train.phase==='open',16)
    g.interact()
    until(g,()=>t.train&&!t.guide,4)
    assert.equal(t.train,train)
    assert.equal(t.car,car)
    until(g,()=>t.run,9)
    g.interact()
    until(g,()=>t.atExit,90)
    assert.equal(t.stop.name,next)
    assert.ok(Math.abs(t.x)<.01)
    until(g,()=>!g.transit,16,-1)
    assert.ok(distance(g.player,t.stop.entry)<.1)
  }
})

test('Staying on board follows adjacent mapped stops and reverses at the district boundary',()=>{
  const g=fresh('Judiciary Square'),t=descend(g)
  const route=departures(t.stop).find(r=>r.next==='Union Station')
  requestService(g,route)
  until(g,()=>t.trains[0].phase==='open'&&t.trains[0].next===route.next,40)
  g.interact()
  for(const stop of ['Union Station','NoMa–Gallaudet U','Union Station']){
    until(g,()=>t.run,27)
    assert.equal(t.train.next,stop)
    until(g,()=>!t.run,95)
    assert.equal(t.stop.name,stop)
    assert.equal(t.train.phase,'opening')
    assert.equal(t.train.speed,0)
  }
  assert.equal(t.train.next,'Judiciary Square')
})
