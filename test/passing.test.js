import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare} from '../src/world.js'
import {Simulation} from '../src/simulation.js'
import {lane,ride} from '../src/traffic.js'
import {contact} from '../src/collisions.js'
import {random} from '../src/math.js'
import {impacts} from '../src/encounters.js'
import {lanesOf} from '../src/passing.js'

const frame=1/60
// One straight road, long enough to drive on for half a minute, and only the cars a test puts there.
function road(extra,before=[]){
  const w=prepare({id:'straight',osm:true,lat:27,lon:-82,center:{x:0,z:0},limit:{x0:-200,x1:200,z0:-1500,z1:1500},
    roads:[...before,{points:[{x:0,z:-1400},{x:0,z:1400}],name:'Route 1',oneway:0,...extra},{points:[{x:90,z:-300},{x:90,z:300}],width:8,oneway:0,kind:'tertiary',name:'Side Road'}],
    buildings:[],signals:[],lots:[],aisles:[],pois:[],towns:[],addresses:[]})
  const g=new Simulation(w);g.people=[];g.cars=[g.cars[0]];g.player.x=60;g.cars[0].x=60
  const edge=[...w.nodes.values()].flatMap(n=>n.exits).find(e=>e.yaw===0&&e.seg.name==='Route 1')
  const add=(id,progress,zeal,more={})=>{
    const c=ride('sedan',{...lane(edge,progress),yaw:0},id,'#345')
    Object.assign(c,{ai:true,edge,progress,zeal,local:8.5,rng:random(id),deck:0},more)
    c.pace=more.pace??c.edge.seg.kind==='motorway'?26*zeal:8.5
    c.speed=c.pace;g.cars.push(c)
    return c
  }
  return {g,edge,add}
}
const freeway={width:14,oneway:1,kind:'motorway'}
function touching(g){
  for(const [i,a] of g.cars.entries())for(const b of g.cars.slice(i+1))if(contact(a,b)?.depth>.05)return a.id+' touches '+b.id
  return ''
}

test('A fast car passes a slow one on the freeway and comes back to the right lane',()=>{
  const {g,add}=road(freeway),slow=add('slow',1250,.4),fast=add('fast',1200,1)
    let least=99,left=0
  for(let t=0;t<60*20;t++){
    g.player.z=fast.z
    g.tick(frame)
    least=Math.min(least,fast.speed);left=Math.max(left,fast.shift||0)
    assert.equal(touching(g),'')
  }
  assert.ok(fast.progress>slow.progress+40,'went past: '+(fast.progress-slow.progress))
  assert.ok(left>3,'used the next lane')
  assert.ok(least>14,'hardly slowed down: '+least)
  assert.ok(fast.shift<.1,'back on the right')
})
test('Slow cars do not clog a busy freeway',()=>{
  const {g,add}=road(freeway)
  add('crawler',1150,.35)
  const cars=Array.from({length:7},(_,i)=>add('c'+i,1110-i*32,.85+i*.03))
  for(let t=0;t<60*30;t++){g.player.z=cars[3].z;g.tick(frame);assert.equal(touching(g),'')}
  const mean=cars.reduce((n,c)=>n+c.speed,0)/cars.length
  assert.ok(mean>20&&cars.every(c=>c.progress>g.cars[1].progress),'they drive '+mean)
})
test('A stopped car in the lane is seen from afar, and nobody gets stuck behind it',()=>{
  for(const from of [1100,1190]){
    const {g,add}=road(freeway),still=add('still',1200,1),c=add('coming',from,.95)
    Object.assign(still,{ai:false,speed:0})
    if(from===1190)c.speed=0
    for(let t=0;t<60*20;t++){g.player.z=c.z;g.tick(frame);assert.equal(touching(g),'')}
    assert.ok(c.progress>1260,'from '+from+' it got to '+c.progress)
  }
})
test('A car from a side street takes up the speed of the freeway',()=>{
  const {g,add}=road(freeway,[{points:[{x:0,z:-1500+20},{x:0,z:-1400}],width:8,oneway:1,kind:'tertiary',name:'Way In'}])
  const c=add('merging',0,.95),way=[...g.world.nodes.values()].flatMap(n=>n.exits).find(e=>e.seg.name==='Way In')
  Object.assign(c,{edge:way,progress:40,pace:8.5,speed:8.5,...lane(way,40)})
  for(let t=0;t<60*18;t++){g.player.z=c.z;g.tick(frame)}
  assert.equal(c.edge.seg.name,'Route 1');assert.ok(c.speed>20,'drives '+c.speed)
})
test('Drivers make room for the player behind them',()=>{
  for(const [extra,honk] of [[freeway,false],[freeway,true],[{width:8},false],[{width:8},true]]){
    const {g,add}=road(extra),c=add('ahead',1200,extra.kind?.45:.9),mine=g.cars[0]
    c.lane=lanesOf(c.edge.seg).count>1?1:0
    c.shift=c.lane*lanesOf(c.edge.seg).width
    Object.assign(c,lane(c.edge,1200,c.shift));g.enter(mine)
    const at=c.shift
    let most=0
    for(let t=0;t<60*6;t++){
      Object.assign(mine,lane(c.edge,c.progress-13,at),{yaw:0,heading:0,speed:c.speed})
      if(honk&&t===0)g.honked=g.time
      g.tick(frame)
      most=Math.max(most,at-(c.shift||0))
    }
    assert.ok(most>1.5,(extra.kind||'street')+(honk?' horn':'')+' moved over '+most)
  }
})
test('Cars stop in time for someone on foot in the road',()=>{
  for(const extra of [freeway,{width:8}]){
    const {g,add}=road(extra),c=add('coming',1200,.95),spot=lane(c.edge,1275)
    let near=99
    for(let t=0;t<60*4;t++){
      Object.assign(g.player,spot);g.tick(frame)
      if(Math.abs(c.x-spot.x)<1)near=Math.min(near,Math.abs(spot.z-c.z))
    }
    assert.ok(near>2.6,(extra.kind||'street')+' came as close as '+near)
  }
})
test('Nobody is told off for being hit, least of all high in the air',()=>{
  const {g,add}=road(freeway),said=[]
  g.message=m=>said.push(m)
  const c=add('below',1200,1)
  for(const lift of [0,40]){Object.assign(g.player,{x:c.x,z:c.z,lift});impacts(g,frame)}
  assert.deepEqual(said,[]);assert.ok(c.speed>20)
})
