import test from 'node:test'
import assert from 'node:assert/strict'
import {Ecology,drawable,individual} from '../src/ecology.js'
import {live} from '../src/animal-life.js'
import {fly} from '../src/bird-life.js'
import {yieldToAnimals} from '../src/herd.js'
import {Wildlife} from '../src/wildlife.js'
import {MeshBasicMaterial,Scene} from 'three'
import {habits} from '../src/habits.js'
import {airport,clear,terrain,waterAt,yard} from '../src/habitat.js'
import {fauna} from '../src/fauna.js'
import {meets} from '../src/fauna-life.js'
import {blocked,onRoad} from '../src/world.js'
import {Grid,bounds,distance,rect,hash} from '../src/math.js'

const sites=[
  ['Tampa',27.95,-82.46,'yard',0,12],
  ['Central Florida marsh',27.5,-81.2,'wet',6,12],
  ['Wyoming ranch',43.5,-108.5,'grass',9,12],
  ['Alaska',63.7,-149.5,'wet',6,12],
  ['Arizona desert',32.25,-111.2,'scrub',4,18],
  ['Ohio suburb',39.7,-84.2,'yard',4,12],
  ['Atlanta',33.76,-84.35,'yard',5,23],
  ['Iowa farmland',41.8,-91.5,'farm',5,6]
]

// A synthetic stretch of each habitat, with a road, ponds and real collision grids.
function landscape(lat,lon,land){
  const solids=new Grid(),streets=new Grid(),props=[]
  const cover={x0:-2000,z0:-2000,cell:100,w:550,h:41,data:new Uint8Array(550*41)}
  cover.data.fill({wet:5,grass:4,scrub:8,farm:7}[land]||0)
  const road={a:{x:-2000,z:32},b:{x:52000,z:32},width:8}
  streets.add(road,bounds([road.a,road.b]),5)
  for(let x=-1600;x<52000;x+=land==='yard'?80:400){
    for(let z=land==='yard'?-1400:-60;z<=1400;z+=land==='yard'?80:1500){
      const points=rect(x,z+14,11,10)
      const house={points,...bounds(points),w:11,d:10,height:5,h:5,role:'house',yaw:0}
      solids.add(house,house)
      props.push({type:'tree',x:x+10,z:z+5,size:6},{type:'fence',x:x+4,z:z+21,size:6,yaw:0})
    }
  }
  const water={stops:p=>Math.hypot(p.x%200-100,p.z+21)<12}
  return {lat,lon,solids,streets,props,water,cover,limit:{x0:-2000,z0:-2000,x1:52000,z1:2000}}
}

function hourRun(world,month,hour,allowed){
  const start=Date.UTC(2026,month,15,hour),focus={x:0,z:0},game={world,focus}
  const pop=new Ecology(),seen=new Set(),ticks=3600
  let total=0,digest=0,last=new Set()
  for(let i=0;i<ticks;i++){
    game.ms=start+i*1000
    focus.x=i*12
    pop.update(game,.25)
    const current=new Set([...pop.agents,...pop.far,...pop.swarms])
    assert.ok(pop.agents.length<=40)
    for(const a of current){
      const d=distance(a,focus)
      if(i&&d<60)assert.ok(last.has(a),'appeared close '+a.key+' at '+d)
      const id=a.id||'firefly'
      assert.ok(allowed.has(id),id+' out of place')
      if(a.airborne)assert.ok(Number.isFinite(a.y))
      else{
        assert.ok(!blocked(world,a,0),id+' in a building')
        assert.ok(!onRoad(world,a,0),id+' on road')
        assert.ok(!waterAt(pop.map,a),id+' in water')
      }
      if(a.id?!a.visible:d>=60)continue
      assert.ok(d<=(a.f?.sight||60))
      total++
      seen.add(id)
      digest=Math.imul(31,digest)+hash([a.key,a.x,a.z,a.mode])|0
    }
    for(const a of last)if(distance(a,focus)<60)assert.ok(current.has(a),'removed close '+a.key)
    last=current
  }
  return {mean:total/ticks,digest,seen:[...seen].sort()}
}
for(const [name,lat,lon,land,month,hour] of sites)test(name+' for one local hour',t=>{
  const world=landscape(lat,lon,land)
  const local=meets(world,land,{month,hour}).filter(m=>drawable.has(m.id))
  const expected=local.reduce((s,m)=>s+m.visible,0)
  const run=()=>hourRun(world,month,hour,new Set(local.map(m=>m.id)))
  const a=run()
  t.diagnostic(name+' '+a.mean.toFixed(3)+' vs '+expected.toFixed(3)+' '+a.seen.join(', '))
  assert.ok(a.mean>=expected/2&&a.mean<=expected*2)
  assert.deepEqual(run(),a)
  if(name==='Atlanta')assert.ok(a.seen.some(id=>['raccoon','opossum','bat'].includes(id))&&a.seen.includes('firefly'))
})

test('every kind has a family and a warning distance before flight',()=>{
  for(const {id} of fauna)assert.ok(habits[id].family&&habits[id].alert>habits[id].leave,id)
})

test('deer look up, flee, then settle',()=>{
  const when={month:4,hour:6},at={x:0,z:0}
  const a=individual('whitetail','deer',at,'woods',when)
  const game={focus:{x:a.leave+1,z:0}},pop={map:terrain({}),agents:[a],when,time:0}
  live(pop,game,a,.1)
  assert.equal(a.mode,'freeze')
  game.focus.x-=2
  live(pop,game,a,.1)
  assert.equal(a.mode,'flee')
  assert.ok(a.x<0)
  game.focus.x=100
  for(let i=0;i<40;i++)live(pop,game,a,.1)
  assert.equal(a.fear,0)
  assert.notEqual(a.mode,'flee')
  assert.ok(individual('whitetail','deer',at,'yard',when).leave<a.leave)
})

const dawn={month:4,hour:6}
const animal=(id,x,z)=>individual(id,id,{x,z},'woods',dawn)
test('a fox spooks rabbits and geese, with no contact',()=>{
  const fox=animal('redfox',0,0),rabbit=animal('cottontail',0,12),goose=animal('goose',5,9)
  const game={focus:{x:0,z:120}},pop={map:terrain({}),agents:[fox,rabbit,goose],time:0,when:dawn}
  live(pop,game,fox,.05)
  live(pop,game,rabbit,.05)
  fly(pop,game,goose,.05)
  assert.equal(fox.mode,'chase')
  assert.equal(goose.mode,'takeoff')
  assert.equal(rabbit.mode,'flee')
  for(let i=0;i<120;i++){
    pop.time+=.05
    live(pop,game,fox,.05)
    live(pop,game,rabbit,.05)
    assert.ok(distance(fox,rabbit)>fox.radius+rabbit.radius)
  }
  assert.notEqual(fox.mode,'chase')
  assert.equal(pop.agents.length,3)
})

test('a squirrel rounds the trunk, a chipmunk ducks below ground and both return',()=>{
  const tree={type:'tree',x:2,z:0,size:5}
  const squirrel=animal('graysquirrel',0,0),chip=animal('chipmunk',-1,1)
  const pop={map:terrain({props:[tree]}),agents:[squirrel,chip],when:dawn}
  const game={focus:{x:-2,z:0}}
  const step=()=>{
    for(let i=0;i<100;i++)for(const a of pop.agents)live(pop,game,a,.05)
  }
  step()
  assert.ok(squirrel.x>tree.x&&squirrel.y>1)
  assert.ok(chip.hidden)
  game.focus.x=-60
  step()
  assert.equal(squirrel.climb,0)
  assert.equal(chip.hidden,false)
})

test('traffic causes a sideways escape and yields if the way out is blocked',()=>{
  const car={x:0,z:-11,yaw:0,speed:14},rabbit=animal('cottontail',.1,0)
  const game={focus:{x:100,z:100},cars:[car],wildAnimals:[rabbit]}
  const pop={map:terrain({}),agents:[rabbit],when:dawn}
  live(pop,game,rabbit,.05)
  assert.ok(rabbit.x>.1&&rabbit.fear>0)
  assert.ok(yieldToAnimals(game,car,{x:0,z:-2},0,[2,5]))
  assert.ok(!yieldToAnimals(game,car,{x:0,z:-12},0,[2,5]))
})

test('pets require a house, walkers get a leash and pointing names the breed',()=>{
  const empty=terrain({}),dog=animal('dog',0,0)
  assert.equal(yard(empty,dog,{}),undefined)
  assert.equal(yard(empty,animal('cat',0,0),{}),undefined)
  const solids=new Grid(),points=rect(0,0,10,10)
  const house={...bounds(points),points,role:'house',yaw:0,w:10,d:10}
  solids.add(house)
  const world={solids},map=terrain(world)
  const person={x:4,z:10,path:[],yaw:0}
  const game={people:[person],world,focus:{x:2,z:0}}
  const cat=yard(map,animal('cat',0,0),game)
  assert.equal(cat.mode,'perch')
  assert.equal(cat.height,.47)
  const types=new Set()
  let walked,loose
  for(let i=0;i<60;i++){
    const a=individual('dog','pet'+i,{x:0,z:0},'yard',dawn)
    const spot=yard(map,a,game)
    types.add(a.type)
    Object.assign(a,spot,{home:spot,y:0,visible:true,range:10})
    if(a.walker)walked=a
    if(a.returnTo)loose=a
  }
  assert.deepEqual([...types].sort(),['beagle','labrador','shepherd'])
  assert.ok(walked&&loose)
  const w=new Wildlife(new Scene(),new MeshBasicMaterial())
  w.agents=[walked]
  w.models.sculptor.skins.set(walked.type,null)
  w.models.draw({agents:w.agents,far:[],swarms:[]},game)
  assert.ok(walked.lead?.parent===w.scene&&walked.lead.scale.z<2)
  const hit=w.identify({x:walked.x,y:walked.tall*.58,z:walked.z-10},[0,0,1])
  assert.equal(hit.name,walked.spec.common)
  const home=loose.returnTo,pop={map,agents:[loose],when:dawn}
  for(let i=0;i<240&&loose.returnTo;i++)live(pop,game,loose,.05)
  assert.ok(distance(loose,home)<.6,[loose.x,loose.z,loose.mode,home.x,home.z])
})

test('a national park has its big animals and no cattle',()=>{
  const pop=new Ecology(),at=(park,lat,lon,month,hour)=>{
    pop.season({world:{lat,lon,park,seed:1}},Date.UTC(2026,month,20)/3600000+hour)
    return Object.fromEntries(pop.ratesFor(['grass','scrub']).map(q=>[q.f.id,q.mean]))
  }
  const farm=at(null,44.9,-110.2,8,7),park=at('Yellowstone National Park',44.9,-110.2,8,7)
  assert.ok(farm.cow>0)
  assert.equal(park.cow,undefined)
  assert.equal(park.sheep,undefined)
  assert.ok(park.elk>farm.elk*3)
  const north=at('Denali National Park',63.7,-148.9,7,7)
  assert.ok(north.moose>0&&north.grizzly>0&&north.caribou>0)
})

test('animals keep out of airports, placed or walking',()=>{
  // An airfield 60 m wide around the origin in the keep-clear grid.
  const data=new Uint8Array(21*21)
  for(let j=0;j<21;j++)for(let i=0;i<21;i++)if(Math.abs(i-10)<=3&&Math.abs(j-10)<=3)data[j*21+i]=3
  const map=terrain({landuse:{x0:-100,z0:-100,cell:10,w:21,h:21,data}})
  assert.equal(clear(map,{x:0,z:0},.5),false)
  assert.equal(clear(map,{x:60,z:60},.5),true)
  const deer=animal('whitetail',-45,0)
  deer.heading=0
  const pop={map,agents:[deer],time:0,when:{month:4,hour:12}},game={focus:{x:-52,z:0}} // the player frightens it toward the airfield
  for(let i=0;i<400;i++){
    live(pop,game,deer,.1)
    assert.equal(airport(map,deer),false,`deer on the airfield at ${deer.x.toFixed(1)},${deer.z.toFixed(1)}`)
  }
})
