import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {MeshBasicMaterial,Scene} from 'three'
import {blocked,onRoad,prepare} from '../src/world.js'
import {distance,random} from '../src/math.js'
import {readSubway} from '../src/subway.js'
import {Flocks,Pigeons} from '../src/pigeons.js'
import {speciesFor} from '../src/wildlife.js'

readSubway(readFileSync('maps/nyc-subway.json','utf8'))
function streets(lat=40.6925,lon=-73.987){
  const half=500,roads=[],scale=40075016.686*Math.cos(lat*Math.PI/180)/16384,ox=(lon+180)/360*16384,oy=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192
  const marks=[];for(let v=-450;v<=450;v+=90)marks.push(v)
  for(const v of marks){
    roads.push({name:'Avenue '+v,width:10,kind:'tertiary',points:marks.map(z=>({x:v,z}))})
    roads.push({name:'Street '+v,width:8,kind:'tertiary',points:marks.map(x=>({x,z:v}))})
  }
  const buildings=[]
  for(const x of marks)for(const z of marks)if(x<450&&z<450)buildings.push({points:[{x:x+12,z:z+12},{x:x+78,z:z+12},{x:x+78,z:z+78},{x:x+12,z:z+78}],height:20,kind:1})
  return prepare({id:'pigeon-town'+lat,name:'Town',osm:true,lat,lon,projection:{scale,ox,oy},limit:{x0:-half,x1:half,z0:-half,z1:half},roads,buildings,signals:[],lots:[],aisles:[],addresses:[],exitRefs:[],pois:[],towns:[]})
}
const world=streets()
const start=(month=0,hour=17)=>({world,focus:{x:9,z:20,speed:0},people:[],ms:Date.UTC(2026,month,15,hour),zoneOffset:-5*3600000,time:0})
const run=(s,g,seconds,dt=1/30,each)=>{for(let i=0;i<seconds/dt;i++){s.update(g,dt);each?.()}}

test('Pigeons live on New York sidewalks in every month, and nowhere else',()=>{
  for(let month=0;month<12;month++){
    const s=new Flocks(random('p'+month));s.update(start(month),.03)
    assert.ok(s.birds().length>25&&s.birds().length<=150,month+': '+s.birds().length)
  }
  const s=new Flocks();s.update({...start(),world:streets(41.88,-87.63)},.03)
  assert.equal(s.birds().length,0)
  assert.ok(!speciesFor(world,0).some(a=>a.id==='pigeon'))
})
test('Left alone they strut and peck, out of the road and out of walls',()=>{
  const s=new Flocks(random('calm')),g=start(),modes=new Set()
  s.update(g,.03)
  const from=s.birds().map(b=>({b,x:b.x,z:b.z}))
  run(s,g,20,1/30,()=>{for(const b of s.birds())modes.add(b.mode)})
  for(const m of ['strut','peck','stand'])assert.ok(modes.has(m),m)
  assert.ok(from.filter(o=>distance(o.b,o)>.3).length>from.length/2)
  for(const b of s.birds())if(b.mode!=='fly'&&b.mode!=='wait')assert.ok(!blocked(world,b,.05)&&!onRoad(world,b,-.3))
})
test('Walking up scares the flock into the air; it lands again down the block',()=>{
  const s=new Flocks(random('walk')),g=start()
  let bursts=0;s.onBurst=()=>bursts++
  s.update(g,.03)
  const f=s.flocks.filter(o=>o.birds.length>4).sort((a,b)=>distance(a.site,g.focus)-distance(b.site,g.focus))[0],b=f.birds[0],was={x:f.site.x,z:f.site.z}
  g.focus={x:b.x-9,z:b.z,speed:2.6}
  let shy=false,top=0
  run(s,g,3.4,1/30,()=>{
    if(!s.airborne(f)){const d=distance(b,g.focus)||1;g.focus.x+=(b.x-g.focus.x)/d*2.6/30;g.focus.z+=(b.z-g.focus.z)/d*2.6/30}
    shy||=f.birds.some(o=>o.mode==='shy');top=Math.max(top,...f.birds.map(o=>o.y))
  })
  assert.ok(bursts>=1&&shy,'walked off first, then flew')
  assert.ok(top>2.5,'climbed '+top)
  assert.ok(f.birds.every(o=>distance(o,g.focus)>3))
  g.focus.speed=0
  run(s,g,16)
  if(!f.gone){
    assert.ok(distance(f.site,was)>20)
    for(const o of f.birds)assert.ok(!['fly','wait'].includes(o.mode)&&o.y<.3&&!blocked(world,o,.05),o.mode+' '+o.y)
  }
})
test('Flights never pass through a building',()=>{
  const s=new Flocks(random('air')),g=start()
  s.update(g,.03)
  s.startle(g,g.focus,200)
  let flown=0
  run(s,g,14,1/30,()=>{for(const b of s.birds())if(b.mode==='fly'&&b.y<20){flown++;assert.ok(!world.buildings.some(o=>b.x>o.x0+.4&&b.x<o.x1-.4&&b.z>o.z0+.4&&b.z<o.z1-.4))}})
  assert.ok(flown>1000)
})
test('Standing still, they stay; the drawing holds every bird',()=>{
  const s=new Flocks(random('still')),g=start()
  s.update(g,.03)
  let bursts=0;s.onBurst=()=>bursts++
  g.focus={...s.flocks[0].birds[0],speed:0,x:s.flocks[0].birds[0].x+1.4}
  run(s,g,10)
  assert.equal(bursts,0)
  const p=new Pigeons(new Scene(),new MeshBasicMaterial())
  for(let i=0;i<20;i++){g.time+=.05;p.update(g)}
  const heads=p.coats.reduce((n,c)=>n+c.head.count,0)
  assert.equal(heads,p.sim.birds().length)
  assert.equal(p.legs.count,heads*2)
})
