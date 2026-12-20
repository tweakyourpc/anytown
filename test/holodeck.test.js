import test from 'node:test'
import assert from 'node:assert/strict'
import {Batch} from '../src/mesh.js'
import {BAY,designMesh,drawHolodeck,HOLODECK_STAGES} from '../src/holodeck.js'
import {ANIMALS} from '../src/animals.js'
import {countryside} from '../src/county.js'
import {catalog} from '../src/workshop.js'
import {prepare,blocked} from '../src/world.js'
import {Simulation} from '../src/simulation.js'
import {millCreek,paletteAt,paintCreek,width,height} from '../src/mill-creek.js'

const book={write(){}}
const simulation=()=>new Simulation(prepare(countryside()))
function run(game,seconds,input){
  for(let i=0;i<seconds*60;i++)game.tick(1/60,input)
}

test('the warehouse contains a computer and a clear floor at every LOD',()=>{
  const game=simulation()
  const {world}=game
  const prop=world.holodeck
  assert.ok(world.props.includes(prop))
  assert.equal(world.props.some(o=>o.model==='holodeck-chamber2'),false)
  const interior=world.props.filter(p=>Math.abs(p.x-BAY.x)<BAY.w/2&&Math.abs(p.z-BAY.z)<BAY.d/2)
  assert.deepEqual(interior,[prop])
  const computer=world.places.find(p=>p.role==='holodeck')
  Object.assign(game.player,{x:computer.x,z:computer.z+1})
  assert.equal(game.prompt()?.object,computer)
  for(const lod of [0,1,2]){
    const room=new Batch(),occupied=new Batch()
    drawHolodeck(room.at(),prop,book,lod)
    drawHolodeck(occupied.at(),{...prop,exhibit:{stage:3}},book,lod)
    assert.deepEqual(room,occupied)
    assert.ok(room.pos.every(Number.isFinite))
    assert.ok(room.data.some((n,i)=>i%4===3&&n===40))
    assert.ok(room.indices.length<4000)
  }
})

test('the preview and floor share real geometry for all selectable SKUs',()=>{
  for(const item of [...catalog.filter(i=>i.model||i.vehicle),...ANIMALS.map(a=>({species:a.id,sku:a.sku}))]){
    const obj=designMesh(item,null,book)
    const {x,y,z}=obj.userData.dimensions
    assert.ok(x>0&&y>0&&z>0&&y<BAY.h&&x<BAY.w&&z<BAY.d,item.sku)
    if(item.vehicle)assert.ok(z>4&&x>1.5&&y>1,item.sku)
  }
})

test('only the selected design changes stage, including reverse recall',()=>{
  const g=simulation(),prop=g.world.holodeck
  g.styleIndex=4
  assert.equal(g.summonHolodeck('missing'),false)
  assert.equal(g.summonDesign('AT-TR-001'),false)
  assert.equal(g.summonHolodeck('egret'),true)
  assert.equal(g.summonDesign('AT-RS-001'),false)
  const ex=prop.exhibit
  assert.ok(g.projection<0)
  const stages=[]
  for(let i=0;i<300;i++){
    g.tick(1/60)
    assert.equal(g.styleIndex,4)
    assert.equal(prop.exhibit,ex)
    if(g.projection>=0&&stages.at(-1)!==ex.stage)stages.push(ex.stage)
  }
  assert.deepEqual(stages.map(i=>HOLODECK_STAGES[i]),['Cyber','ASCII','Pixel','Normal'])
  assert.equal(g.clearHolodeck(),true)
  run(g,.25)
  assert.equal(ex.stage,2)
  run(g,.4)
  assert.equal(ex.stage,1)
  run(g,.5)
  assert.equal(ex.stage,0)
  run(g,.7)
  assert.equal(prop.exhibit,undefined)
  assert.equal(g.projection,-1)
  assert.equal(g.styleIndex,4)
  assert.equal(g.summonDesign('AT-RS-001'),true)
  run(g,5)
  assert.equal(prop.exhibit.model,'stop')
})

test('a summoned car drives through the bay to Mill Road and can be recalled',()=>{
  const g=simulation()
  for(let z=BAY.z;z<=154;z+=.5)
    assert.equal(blocked(g.world,{x:BAY.x,z},3),false,'bay center at '+z)
  assert.ok(blocked(g.world,{x:BAY.x+8,z:BAY.z+BAY.d/2},.3))
  assert.equal(g.summonDesign('AT-GA-007'),true)
  run(g,5)
  const car=g.holoVehicle
  assert.equal(car.type,'roadster')
  g.enter(car)
  assert.equal(g.clearHolodeck(),false)
  run(g,4,{x:0,z:1,heading:0})
  assert.ok(car.z>154)
  car.speed=0
  g.leave()
  assert.equal(g.clearHolodeck(),true)
  assert.ok(!g.cars.includes(car))
  run(g,2)
  assert.equal(g.world.holodeck.exhibit,undefined)
})

test('a walking visitor can inspect vehicles without creating traffic',()=>{
  const g=simulation()
  g.configurePlay('Walk & drone')
  assert.ok(g.summonDesign('AT-GA-002'))
  run(g,5)
  assert.equal(g.world.holodeck.exhibit.stage,3)
  assert.ok(!g.holoVehicle)
  assert.ok(!g.cars.length)
  g.configurePlay('Explore')
  assert.equal(g.holoVehicle.type,'sedan')
  assert.ok(g.cars.includes(g.holoVehicle))
  g.configurePlay('Walk & drone')
  assert.equal(g.world.holodeck.exhibit.drivable,false)
  assert.equal(g.cars.length,0)
})

test('Mill Creek cycles only water indices, repeating in 120 ticks',()=>{
  const art=millCreek(),copy=millCreek()
  const img={data:new Uint8Array(width*height*4)}
  paintCreek(img,art,0)
  const before=img.data.slice()
  paintCreek(img,art,1)
  assert.notDeepEqual(before,img.data)
  assert.deepEqual(art,copy)
  for(let i=0;i<art.length;i++)if(art[i]<32)assert.equal(img.data[i*4],before[i*4])
  assert.deepEqual(paletteAt(0),paletteAt(120))
  assert.deepEqual(paletteAt(0).slice(40),paletteAt(2).slice(40))
})
