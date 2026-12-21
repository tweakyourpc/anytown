import test from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {fallsGeometry,fallsPark,goldenHour,lookouts,poolLevel} from '../src/falls.js'
import {levelOf} from '../src/elevation.js'
import {prepare,blocked} from '../src/world.js'
import {Simulation} from '../src/simulation.js'
import {sunAt} from '../src/sky.js'

const world=prepare(fallsPark())
const {solid,water}=fallsGeometry()
test('the Falls viewpoints share a connected, guarded path above the river',()=>{
  for(const p of lookouts){
    assert.equal(blocked(world,p,.3),false)
    assert.equal(levelOf(world,p),3)
  }
  for(let x=-49;x<=30;x+=.5){
    assert.equal(blocked(world,{x,z:-22},.3),false)
    assert.equal(levelOf(world,{x,z:-22}),3)
  }
  for(const z of [-20,-24])assert.ok(blocked(world,{x:3,z},.3))
  for(const x of [-47,28])for(let z=-40;z<3.7;z+=.5)assert.equal(blocked(world,{x,z},.3),false)
})
test('solid and flowing geometry is finite, deterministic and stays in two static batches',()=>{
  const copy=fallsGeometry()
  assert.ok(solid.indices.length+water.indices.length<3*95000)
  for(const [b,key] of [[solid,'solid'],[water,'water']]){
    assert.ok(b.pos.every(Number.isFinite)&&b.uv.every(Number.isFinite))
    assert.ok(b.indices.every(i=>i>=0&&i<b.pos.length/3))
    assert.deepEqual(b.pos,copy[key].pos)
  }
  assert.deepEqual([...new Set(water.data.filter((v,i)=>i%4===3))].sort(),[43,44,45,46,47])
})
test('at the opening time a reflected solar ray reaches both the bridge and the sun',()=>{
  const mesh=solid.mesh(new MeshBasicMaterial({side:DoubleSide}))
  const p=world.spawn
  const eye=new Vector3(p.x,levelOf(world,p)+1.71,p.z)
  const sun=new Vector3(...sunAt(goldenHour,world.lat,world.lon).dir)
  const down=sun.clone().reflect(new Vector3(0,1,0))
  const depth=(eye.y-poolLevel)/sun.y
  const hit=eye.clone().addScaledVector(down,depth)
  assert.ok(hit.x>-42&&hit.x<25&&hit.z<4&&hit.z>-79)
  const rays=[new Raycaster(eye,down,0,depth),new Raycaster(hit,sun)]
  for(const ray of rays){
    const blocker=ray.intersectObject(mesh)[0]
    assert.equal(blocker,undefined,'blocked at '+blocker?.point.toArray())
  }
})
test('only water advances at the preset sunset and can be paused independently',()=>{
  const game=new Simulation(world)
  assert.equal(game.walking,true)
  assert.equal(game.ms,goldenHour)
  assert.equal(game.cars.length+game.people.length,0)
  for(let i=0;i<60;i++)game.tick(1/60)
  assert.equal(game.ms,goldenHour)
  assert.ok(Math.abs(game.flowTime-1)<.001)
  const t=game.flowTime
  game.flowPaused=true
  game.setHour(15)
  game.tick(1/60)
  assert.equal(game.flowTime,t)
  assert.notEqual(game.ms,goldenHour)
})
