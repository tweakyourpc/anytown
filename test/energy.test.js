import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {energyOf,installEnergy,lamped,rows,tipSpeed,trackAngle,turbineAlongRay,turbineFacts} from '../src/energy.js'
import {mapPoint} from '../src/geography.js'
import {Grid,inside} from '../src/math.js'

const read=name=>JSON.parse(readFileSync('docs/energy/'+name+'.json','utf8'))
const place=(lat,lon)=>({lat,lon,osm:true,limit:{x0:-1600,x1:1600,z0:-1600,z1:1600},solids:new Grid(),segments:[],buildings:[]})
test('every wind turbine and solar farm of the lists is packed, and the list names the files',()=>{
  const names=readdirSync('docs/energy').filter(n=>n!=='list.json').map(n=>n.slice(0,-5)).sort()
  assert.deepEqual(read('list'),names)
  let wind=0,solar=0
  for(const n of names){const d=read(n);wind+=d.wind.length;solar+=d.solar.length;for(const [lat,lon,hub,rotor,,farm] of d.wind){assert.ok(Math.floor(lat)+'_'+Math.floor(lon)===n&&hub>10&&hub<200&&rotor>5&&rotor<300&&d.farms[farm],n)}}
  assert.ok(wind>7e4&&solar>6e3)
})
test('a wind farm in Iowa stands around the player, also beyond the loaded streets',()=>{
  const world=place(41.882,-93.017);world.energy=energyOf(world,[read('41_-94'),read('41_-93')]);installEnergy(world)
  const far=world.turbines.map(t=>Math.hypot(t.x,t.z))
  assert.ok(far.length>40&&Math.min(...far)<900&&Math.max(...far)>5000)
  const t=world.turbines.find(t=>Math.abs(t.x)<1600&&Math.abs(t.z)<1600)
  assert.ok([...world.solids.near(t,3)].some(s=>s.height===t.hub),'nobody walks through a tower')
  const hit=turbineAlongRay({turbines:[t]},{x:t.x+200,y:2,z:t.z},[-200,t.hub-2,0].map(v=>v/Math.hypot(200,t.hub-2)),()=>0)
  assert.equal(hit.turbine,t);assert.match(turbineFacts(t,m=>m+' m').join(' '),/to the hub/)
})
test('panels stay inside their farm and off the road',()=>{
  const cell=read('27_-82'),world=place(27.64,-81.645),road={a:{x:-1600,z:200},b:{x:1600,z:200},len:3200,width:8}
  world.segments=[road];world.energy=energyOf(world,[cell]);installEnergy(world)
  const farm=world.solar.sort((a,b)=>b.megawatts-a.megawatts)[0],list=rows(world,farm)
  assert.ok(list.length>300,list.length+' pieces')
  for(const [x,z] of list){assert.ok(farm.shapes.some(([o])=>inside({x,z},o)));assert.ok(farm.axis?Math.abs(z-200)>9:Math.abs(z-200)>5)}
  assert.ok(mapPoint(world,{lat:27.64,lon:-81.645}).x**2<1)
})
test('rotors rest in calm air and storms, trackers follow the sun and sleep flat',()=>{
  assert.equal(tipSpeed(1),0);assert.equal(tipSpeed(24),0);assert.ok(tipSpeed(5)>30&&tipSpeed(12)<=82)
  assert.ok(trackAngle([1,.4,0])<0&&trackAngle([-1,.4,0])>0);assert.equal(trackAngle([.5,-.2,0]),0)
  assert.equal(lamped({hub:24,rotor:20,lat:1,lon:1}),false)
})
