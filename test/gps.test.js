import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare} from '../src/world.js'
import {Limits,Voice,nextStreet,placeLine,placeName} from '../src/gps.js'
import {guidance,nextTurn} from '../src/instruments.js'

const road=(name,points,extra={})=>({name,points:points.map(([x,z])=>({x,z})),width:8,kind:'residential',oneway:0,...extra})
const base=roads=>prepare({id:'grid',name:'Grid',osm:true,lat:42,lon:-93,roads,buildings:[],trees:[],signals:[],places:[],towns:[],addresses:[],lots:[],props:[],limit:{x0:-400,x1:400,z0:-400,z1:400},center:{x:0,z:0},water:[],parks:[],aisles:[],subways:[],rails:[],exitRefs:[]})
const world=base([road('Oak Street',[[0,0],[60,0],[100,0],[200,0],[300,0]]),road('',[[60,0],[60,40]],{kind:'service',width:4}),
  road('First Avenue',[[100,-80],[100,0],[100,80]]),road('Second Avenue',[[200,0],[200,80]])])
const east=Math.PI/2
test('The GPS names the next cross street, skipping driveways',()=>{
  const next=nextStreet(world,{x:20,z:1.5,yaw:east})
  assert.equal(next.name,'First Avenue');assert.equal(Math.round(next.away),80);assert.equal(next.side,'')
  assert.equal(nextStreet(world,{x:110,z:1,yaw:east}).name,'Second Avenue')
  assert.equal(nextStreet(world,{x:190,z:-1,yaw:-east}).name,'First Avenue','driving the other way')
  assert.equal(nextStreet(world,{x:250,z:1,yaw:east}),null,'nothing more ahead')
  assert.equal(nextStreet(world,{x:101,z:1,yaw:east})?.name,'Second Avenue','not the street being crossed')
})
test('A turn is announced with its street, once early and once at the corner',()=>{
  const g={world,target:{x:200,z:70},body:{x:20,z:0},profile:{units:'Imperial'},path:[{x:20,z:0},{x:100,z:0},{x:200,z:0},{x:200,z:70}]}
  const turning=nextTurn(g)
  assert.equal(turning.name,'Second Avenue')
  assert.match(guidance(g),/(Left|Right) on Second Avenue in 591 ft/)
  const voice=new Voice(),near={...turning,away:120},side=turning.side
  assert.equal(voice.cue(turning,8),'')
  assert.equal(voice.cue(near,8),`In 400 feet, turn ${side} onto Second Avenue.`)
  assert.equal(voice.cue({...near,away:100},8),'')
  assert.equal(voice.cue({...near,away:20},8),`Turn ${side} onto Second Avenue.`)
  assert.equal(voice.cue({...near,away:10},8),'')
})
test('City limits decide the town, with holes and a pause after a failure',async()=>{
  const ring=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
  const town={features:[{attributes:{BASENAME:'Ames',NAME:'Ames city'},geometry:{rings:[ring(-93.7,41.98,-93.55,42.06),ring(-93.61,42.01,-93.6,42.02)]}}]}
  const county={features:[{attributes:{BASENAME:'Story',NAME:'Story County'},geometry:{rings:[ring(-94,41.8,-93.2,42.3)]}}]}
  let calls=0,down=true
  const limits=new Limits(async url=>{calls++;if(down)throw Error('offline');return {ok:true,json:async()=>url.includes('State_County')?county:url.includes('/4/')?town:{features:[]}}})
  const at={lat:42.03,lon:-93.62}
  await limits.load(at,0);assert.equal(limits.at(at),null)
  down=false;await limits.load(at,1000);assert.equal(calls,3,'waits before asking again')
  await limits.load(at,70000);await limits.load(at,70001);assert.equal(calls,6)
  assert.deepEqual(limits.at(at),{town:'Ames',county:'Story County',state:'IA'})
  assert.equal(placeLine(limits.at(at)),'Ames · Story County · IA')
  assert.equal(placeName(limits.at({lat:42.015,lon:-93.605})),'Story County, IA','a hole in the city is outside it')
})
