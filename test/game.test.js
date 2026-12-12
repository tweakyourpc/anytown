import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {prepare,route} from '../src/world.js'
import {countryside} from '../src/county.js'
import {Simulation} from '../src/simulation.js'
import {readPack} from '../src/maps.js'
import {sunAt,moonAt} from '../src/sky.js'
import {distance} from '../src/math.js'

test('Repeatable county and reachable story stops',()=>{
  assert.deepEqual(countryside(),countryside())
  const w=prepare(countryside())
  for(const p of w.places)assert.ok(route(w,w.spawn,p).length,p.name)
})
test('Country car, drive, exit, farm navigation and manual override',()=>{
  const g=new Simulation(prepare(countryside()))
  g.interact()
  assert.equal(g.vehicle.id,'mazda')
  for(let i=0;i<60;i++)g.tick(1/60,{z:1})
  assert.ok(g.vehicle.speed>3)
  for(let i=0;i<60;i++)g.tick(1/60,{brake:true})
  g.leave();assert.equal(g.vehicle,null)
  g.enter(g.cars[0])
  g.setTarget(g.destinations().find(p=>p.name==='Calloway Farm'))
  assert.equal(g.startTrip(),'')
  g.tick(1/60,{x:1})
  assert.equal(g.autopilot,false)
  g.startTrip()
  const end=g.path.at(-1)
  for(let i=0;i<3000&&g.autopilot;i++)g.tick(1/60)
  assert.ok(distance(g.body,end)<1)
})
test('Native OSM 2 and 4 and damaged data',()=>{
  for(const [file,n] of [['maps/tipton.osmcity',1339],['maps/manhattan.osmcity',2827]]){
    const a=readFileSync(file).buffer
    const w=prepare(readPack(a,{id:file}))
    assert.equal(w.buildings.length,n)
    assert.ok(w.spawn)
    assert.throws(()=>readPack(a.slice(0,150)))
  }
})
test('Native real sky checks',()=>{
  assert.ok(Math.abs(sunAt(1795712400000,40.70544,-74.00142).alt-24)<8)
  assert.ok(moonAt(1712599200000,40.7,-74).phase<.01)
  assert.ok(moonAt(1711350000000,40.7,-74).phase>.99)
})

import {km,stations,position,search} from '../src/geography.js'
import {conversation,pulse,impacts} from '../src/encounters.js'
import {voiceSettings} from '../src/sound.js'

test('Coordinate lookup and a moving station radius use the game location',async()=>{
  const [here]=await search('0, 0')
  const world={projection:{scale:40075016.686/16384,ox:8192,oy:8192}}
  const east=position(world,{x:45000,z:0})
  assert.ok(Math.abs(km(east,here)-45)<.1)
  const tower=(name,url,lon)=>({geo_lat:0,geo_long:lon,name,url})
  const rows=[tower('Far','https://far.test',.4),tower('Near','https://near.test',.1),tower('Clone','https://near.test',.1),tower('HTTP','http://insecure.test',0)]
  assert.deepEqual(stations(rows,here,50).map(p=>p.name),['Near','Far'])
  assert.deepEqual(stations(rows,east,25).map(p=>p.name),['Far'])
  await assert.rejects(search('91,0'))
})
test('Speaker voice selection is stable and can be tuned independently',()=>{
  const voices=[{lang:'fr-FR',name:'Test'},{lang:'en-US',name:'English'}]
  const walt=voiceSettings('Walt',voices)
  assert.equal(walt.voice,voices[1])
  assert.deepEqual(walt,voiceSettings('Walt',voices))
  assert.ok(walt.pitch<voiceSettings('June',voices).pitch)
  assert.ok(walt.pitch<voiceSettings('Walt',voices,1.2).pitch)
})
test('Replies change trust, cost money and unlock better paying errands',()=>{
  const g=new Simulation(prepare(countryside()))
  const p=g.people.find(p=>!p.vendor)
  const choices=()=>conversation(g,p,'Howdy.').choices
  choices().find(c=>c.label.startsWith('Get out')).run()
  assert.ok(!choices().some(c=>c.label.startsWith('I’ll take')))
  choices()[0].run()
  assert.equal(g.profile.money,75)
  choices()[0].run()
  assert.equal(g.job.kind,'errand')
  const {x,z}=g.job.stop
  Object.assign(g.player,{x,z})
  g.tick(1/60)
  assert.equal(g.profile.money,105)
  assert.equal(g.profile.fares,0)
  assert.equal(g.job,null)
  assert.match(choices()[0].label,/48/)
})
test('Explore ignores pulses. Action disables cars and charges for arrests',()=>{
  const g=new Simulation(prepare(countryside())),v=g.cars[0]
  pulse(g,v)
  assert.equal(v.condition,1)
  g.profile.mode='Action'
  for(let i=0;i<3;i++){pulse(g,v);g.time++}
  assert.equal(v.condition,0)
  assert.ok(g.heat)
  g.recover('Return',false)
  assert.equal(g.profile.arrests,1)
  assert.equal(g.profile.money,40)
  assert.equal(g.heat,0)
})
test('Injuries and vehicle impacts cause a response, aid restores health',()=>{
  const g=new Simulation(prepare(countryside())),p=g.people[2]
  g.profile.mode='Action'
  Object.assign(p,{x:g.player.x,z:g.player.z})
  pulse(g,p)
  assert.ok(p.health<1&&p.stun>0&&g.heat===2)
  conversation(g,p,'').choices[0].run()
  assert.equal(p.health,1)
  assert.equal(g.profile.money,70)
  g.enter(g.cars[0])
  Object.assign(p,{x:g.body.x,z:g.body.z})
  g.body.speed=11
  impacts(g,1/60)
  assert.ok(p.health<1&&g.body.speed<11&&g.body.condition<1)
})

import {connect} from '../src/junctions.js'
test('Map tiles connect crossings and quantized T junctions, preserving overpasses',()=>{
  const roads=[
    {points:[{x:-20,z:0},{x:20,z:0}]},
    {points:[{x:0,z:-20},{x:0,z:20}]},
    {points:[{x:10,z:10},{x:10,z:.4}]},
    {points:[{x:-10,z:-10},{x:-10,z:10}],layer:1}
  ]
  connect(roads)
  assert.equal(roads[0].points.length,4)
  assert.equal(roads[0].points[1],roads[1].points[1])
  assert.equal(roads[0].points[2],roads[2].points[1])
  assert.equal(roads[3].points.length,2)
})

import {gait} from '../src/people.js'
import {guidance,rearView,startSurvey,capture} from '../src/instruments.js'
import {mapPoint} from '../src/geography.js'
import {observations} from '../src/aircraft.js'
import {wikiKey} from '../src/wiki.js'
test('One sole stays on the ground throughout each stride',()=>{
  for(const speed of [0,1.2,2.47,5.65])for(let n=0;n<128;n++){
    const pose=gait(n*Math.PI/64,speed)
    const soles=[1,-1].map(side=>{
      const {thigh,knee,foot}=pose.leg(side)
      assert.ok(Math.abs(thigh+knee+foot)<1e-8)
      return pose.hip-.385*Math.cos(thigh)-.421*Math.cos(thigh+knee)-.104
    })
    assert.ok(Math.abs(Math.min(...soles))<.00001)
  }
})
test('Drone survey requires a low pass at each stop and pays once',()=>{
  const g=new Simulation(prepare(countryside()))
  g.fly(true);startSurvey(g)
  capture(g);assert.equal(g.job.step,0)
  const {points,pay}=g.job
  for(const p of points){
    Object.assign(g.drone,{x:p.x,z:p.z,y:62})
    g.tick(.016);capture(g)
  }
  capture(g);assert.equal(g.profile.money,85+pay)
  assert.equal(g.profile.surveys,1)
})
test('Mazda instruments and ordered arrival',()=>{
  const g=new Simulation(prepare(countryside()))
  g.interact()
  assert.ok(guidance(g).includes('destination'))
  g.vehicle.speed=-2
  assert.equal(rearView(g),true)
  g.roadTrip([{...g.body,name:'A',town:true},{x:400,z:400,name:'B',town:true}])
  g.checkTown()
  assert.equal(g.world.name,'A')
  assert.equal(g.target.name,'B')
})
test('Article tags and fresh aircraft only',()=>{
  assert.equal(wikiKey({name:'City Hall'}),null)
  assert.equal(wikiKey({wikidata:'Q23'}),'q:Q23')
  assert.equal(wikiKey({wikipedia:'en:Test'}),'w:en:Test')
  const here={lat:42,lon:-91}
  const data={ac:[{...here,alt_geom:10000,flight:'TEST '},{...here,alt_baro:'ground'},{alt_geom:13000}],time:100000}
  assert.equal(observations(data,here,101000)[0].alt,3048)
  assert.equal(observations(data,here,220000).length,0)
  const w={projection:{scale:1800,ox:4050,oy:6200}}
  const p=mapPoint(w,here)
  assert.ok(km(here,position(w,p))<.00001)
})

test('June remembers coffee, accepts friendship and waits for the date budget',()=>{
  const g=new Simulation(prepare(countryside()))
  const june=g.people.find(p=>p.id==='june')
  const reply=i=>conversation(g,june,'').choices[i].run()
  reply(0);reply(0)
  assert.equal(g.profile.money,73)
  reply(0);assert.equal(g.profile.flags.june,'movie')
  g.profile.money+=100;reply(0)
  assert.equal(g.profile.money,53)
  assert.equal(g.profile.flags.june,'steady')
  reply(1)
  assert.equal(g.profile.flags.june,'friends')
})
