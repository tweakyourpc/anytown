import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readPack,builtins} from '../src/maps.js'
import {prepare,blocked} from '../src/world.js'
import {groundY} from '../src/elevation.js'
import {distance} from '../src/math.js'
import {Simulation,newProfile} from '../src/simulation.js'
import {installMetro} from '../src/metro.js'
import {length,joint,locationOf,wallRoute,site} from '../src/wall.js'
import {position} from '../src/geography.js'
import {importWall} from '../src/inscriptions.js'

const world=prepare(readPack(readFileSync('maps/washington.osmcity').buffer,builtins.washington))
const metro=installMetro(world,JSON.parse(readFileSync('maps/dc-metro.json')))
const wall=world.wall
const source=readFileSync('maps/wall.tsv','utf8')
const entries=importWall(source)

test('Mapped sightlines, continuous grade, clear path and solid granite',()=>{
  const p=position(world,wall.origin)
  assert.ok(Math.abs(p.lat-site.lat)+Math.abs(p.lon-site.lon)<1e-7)
  const [e,w]=wall.arms
  assert.ok(Math.abs(Math.acos(e.x*w.x+e.z*w.z)*180/Math.PI-125.2)<.001)
  assert.ok(distance(e.point(joint*1.5,1.5),w.point(joint*1.5,1.5))<1e-6)
  for(const a of wall.arms){
    assert.ok(Math.abs(distance(wall.origin,a.point(length,0))-75.21)<.01)
    assert.equal(groundY(world,a.point(length+1,1.5)),0)
    assert.ok(blocked(world,a.stand))
    let y=0
    for(let s=length;s>1;s-=.25){
      const point=a.point(s,1.5),next=groundY(world,point)
      assert.ok(!blocked(world,point))
      assert.ok(blocked(world,a.point(s,.12)))
      assert.ok(next<=y+1e-7&&y-next<.011)
      y=next
    }
    assert.ok(y< -3)
  }
})
test('Metro route, portal and both directory stands',()=>{
  const g=new Simulation(world,{...newProfile(),mode:'Walk & drone'})
  const target=g.destinations().find(p=>p.role==='memorial')
  const path=wallRoute(world,metro.byName.get('Smithsonian'),target)
  assert.equal(path.length,4)
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    for(let t=0;t<1;t+=.0005)assert.ok(!blocked(world,{x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)},.27))
  }
  g.openPortal({...target,kind:'local'})
  g.usePortal()
  assert.ok(distance(g.player,target)<.01)
  for(const arm of wall.arms){
    Object.assign(g.player,arm.point(length+1,1.7))
    assert.equal(g.prompt().kind,'directory')
    for(const entry of entries){
      const dest={...locationOf(wall,entry),entry}
      assert.ok(!blocked(world,dest,.27))
      assert.equal(wallRoute(world,g.player,dest).length,entry.panel.endsWith(arm.side)?2:3)
    }
  }
})
test('Import preserves inscription spelling, repeated names and addition slots',()=>{
  assert.equal(entries.length,17)
  assert.equal(new Set(entries.map(e=>e.panel)).size,8)
  assert.equal(entries[0].name,'DALE R BUIS')
  assert.equal(entries.at(-1).panel,'1W')
  assert.deepEqual(entries.filter(e=>e.name==='ROBERT C COTHRAN').map(e=>[e.panel,e.row,e.slot]),[['5E',10,1],['6E',125,6]])
  assert.deepEqual(entries.filter(e=>e.panel==='35W').map(e=>[e.name,e.row]),[['ROBERT F SCHERDIN',6],['ROBERT F SCHERIDIN',79]])
  assert.ok(entries.every(e=>!e.symbol))
  assert.throws(()=>importWall(source+source.split('\n')[1]))
  for(const bad of ['0E','71W','1X'])assert.throws(()=>importWall(source.replace('1E',bad)))
  assert.throws(()=>importWall(source.replace('1E\t1','1E\t0')))
})
