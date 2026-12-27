import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare} from '../src/world.js'
import {Simulation} from '../src/simulation.js'
import {allowed,boatFor,outing,paddled} from '../src/boat-rules.js'
import {launchSpot,open} from '../src/boats.js'

const square=(x0,z0,x1,z1)=>[{x:x0,z:z0},{x:x1,z:z0},{x:x1,z:z1},{x:x0,z:z1}]
// A road along the west side of one piece of water.
const place=({lat,lon,park,kind='lake',ring=square(20,-900,900,900),...over})=>Object.assign(prepare({id:'p',name:park||'Town',osm:true,lat,lon,zone:'America/Denver',center:{x:0,z:0},limit:{x0:-1600,z0:-1600,x1:1600,z1:1600},
  roads:[{points:[{x:-60,z:-400},{x:-60,z:400}],width:8,kind:'residential',name:'Shore Road'}],
  buildings:[],signals:[],lots:[],aisles:[],rails:[],subways:[],addresses:[],exitRefs:[],pois:[],towns:[],
  wet:{areas:[{kind,id:7,ring,holes:[]}],lines:[]},...over}),park&&{park:park+' National Park'})
const july=Date.UTC(2026,6,15,19),start=(world,ms=july,weather='Clear')=>{
  const g=new Simulation(world);g.vehicle=null;Object.assign(g.player,{x:14,z:0,deck:0});g.liveClock=false;g.rate=0;g.ms=ms;g.changeWeather(weather);g.conditions={...g.conditions,temp:24};return g
}
const run=(g,seconds)=>{for(let i=0;i<seconds*60;i++)g.tick(1/60,{})}
const afloat=g=>({paddle:g.boats.filter(b=>b.ai&&paddled.includes(b.type)).length,power:g.boats.filter(b=>b.ai&&!paddled.includes(b.type)).length})
const at={x:120,z:0}

test('Motors stay out of Yosemite, and people paddle instead',()=>{
  const w=place({lat:37.8327,lon:-119.4634,park:'Yosemite'}),rule=allowed(w,at)
  assert.ok(rule.types.length&&rule.types.every(t=>paddled.includes(t)));assert.match(rule.why,/no motors/)
  const g=start(w);run(g,3);const n=afloat(g);assert.ok(n.paddle>=4);assert.equal(n.power,0)
  for(const b of g.boats)assert.ok(open(w,b,.3))
  const offer=g.prompt();assert.equal(offer.kind,'launch');assert.match(offer.label,/canoe/);g.interact()
  const v=g.vehicle,from={x:v.x,z:v.z};assert.equal(v.type,'canoe');g.boats=[v];g.boatCheck=1e9
  for(let i=0;i<600;i++)g.tick(1/60,{z:1,sprint:true})
  assert.ok(v.speed>1.5&&v.speed<=2.6,'paddling pace');assert.ok(Math.hypot(v.x-from.x,v.z-from.z)>12);assert.ok(v.pull>.9)
})
test('Crater Lake is closed to every boat, and the game says why',()=>{
  const g=start(place({lat:42.94,lon:-122.1,park:'Crater Lake'}));run(g,3);assert.equal(g.boats.length,0)
  const offer=g.prompt();assert.equal(offer.label,'No boats here');g.interact();assert.equal(g.vehicle,null)
  assert.match(launchSpot(g,g.player).closed,/not allowed/);assert.ok(!g.watchSun(false))
  g.fly(true);Object.assign(g.drone,{x:400,z:0,y:200});g.summon();g.fly(false);assert.ok(!g.vehicle?.boat)
})
test('Lakes of one park follow their own rules',()=>{
  const teton=(lat,lon)=>boatFor(place({lat,lon,park:'Grand Teton'}),at)
  assert.equal(teton(43.9,-110.64),'runabout','Jackson Lake');assert.equal(teton(43.763,-110.727),'runabout','Jenny Lake');assert.ok(paddled.includes(teton(43.82,-110.733)),'Leigh Lake')
  assert.ok(!allowed(place({lat:43.763,lon:-110.727,park:'Grand Teton'}),at).types.includes('cruiser'),'low power only')
  const jenny=start(place({lat:43.763,lon:-110.727,park:'Grand Teton'}));jenny.interact();jenny.boats=[jenny.vehicle];jenny.boatCheck=1e9
  for(let i=0;i<600;i++)jenny.tick(1/60,{z:1,sprint:true})
  assert.ok(jenny.vehicle.speed>5&&jenny.vehicle.speed<7.2,'ten horsepower')
  assert.equal(boatFor(place({lat:44.45,lon:-110.36,park:'Yellowstone'}),at),'runabout')
  assert.equal(boatFor(place({lat:44.72,lon:-110.49,park:'Yellowstone',kind:'river'}),at),null)
  assert.equal(boatFor(place({lat:40.313,lon:-105.648,park:'Rocky Mountain'}),at),null,'Bear Lake')
  assert.ok(paddled.includes(boatFor(place({lat:48.5,lon:-113.6,park:'Glacier'}),at)));assert.equal(boatFor(place({lat:58.5,lon:-136,park:'Glacier Bay',kind:'ocean'}),at),'runabout')
})
test('Without a rule the size of the water decides',()=>{
  const town={lat:41,lon:-96}
  assert.ok(paddled.includes(boatFor(place({...town,ring:square(20,-150,320,150)}),at)),'a pond');assert.equal(boatFor(place(town),at),'runabout','a large lake')
  assert.ok(!allowed(place(town),at).types.includes('trawler'),'shrimp boats belong at sea')
  assert.equal(boatFor(place({...town,kind:'pool',ring:square(20,-150,320,150)}),at),null)
  assert.equal(launchSpot(start(place({...town,kind:'pool',ring:square(20,-150,320,150)})),{x:14,z:0}),null,'a pool says nothing')
  assert.ok(paddled.includes(boatFor(place({...town,ring:square(20,-150,320,150)}),{x:18,z:0})),'also at its very edge')
})
test('Night, snow, storms and winter keep the paddles ashore',()=>{
  const w=place({lat:37.8327,lon:-119.4634,park:'Yosemite'}),out=(ms,weather,more)=>{const g=start(w,ms,weather);g.conditions={...g.conditions,...more};return outing(g)}
  assert.ok(out(july,'Clear').paddle>.9)
  for(const [ms,weather,more,why] of [[july+10*36e5,'Clear',{},'night'],[july,'Snow',{},'snow'],[july,'Tornado',{},'storm'],[july,'Windy',{},'wind'],[july,'Rain',{},'heavy rain'],[july,'Clear',{temp:3},'cold']])assert.ok(out(ms,weather,more).paddle<.05,why)
  const g=start(w);run(g,3);assert.ok(afloat(g).paddle>=4)
  g.ms+=10*36e5;run(g,2);assert.equal(afloat(g).paddle,0,'gone when the clock jumps to night')
  const winter=start(w,Date.UTC(2026,0,15,20));run(winter,3);assert.equal(afloat(winter).paddle,0,'out of season')
  const sea=start(place({lat:27.5,lon:-82.5,kind:'ocean'}));run(sea,4);const day=afloat(sea);assert.ok(day.paddle&&day.power>=4)
  sea.ms+=10*36e5;run(sea,4);const night=afloat(sea);assert.equal(night.paddle,0);assert.ok(night.power>=1&&night.power<day.power+day.paddle)
  sea.changeWeather('Tornado');run(sea,2);assert.deepEqual(afloat(sea),{paddle:0,power:0})
})
