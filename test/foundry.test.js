import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3} from 'three'
import {animateFans} from '../src/inflatables.js'
import {Batch} from '../src/mesh.js'
import {BAY,designMesh,drawFoundry,FOUNDRY_STAGES} from '../src/foundry.js'
import {ANIMALS} from '../src/animals.js'
import {drawBird} from '../src/wildlife.js'
import {validSnapshot} from '../src/community.js'
import {countryside} from '../src/county.js'
import {deckDesigns,findDesigns} from '../src/workshop.js'
import {prepare,blocked} from '../src/world.js'
import {Simulation} from '../src/simulation.js'
import {rect} from '../src/math.js'
import {vehicleMesh} from '../src/vehicles.js'
import {millCreek,paletteAt,paintCreek,width,height} from '../src/mill-creek.js'

const book={write(){},limit(){},tile(){return [[0,0],[1,0],[1,1],[0,1]]}}
const simulation=()=>new Simulation(prepare(countryside()))
function run(game,seconds,input){
  for(let i=0;i<seconds*60;i++)game.tick(1/60,input)
}

test('the warehouse contains a computer and a clear floor at every LOD',()=>{
  const game=simulation()
  const {world}=game
  const prop=world.foundry
  assert.ok(world.props.includes(prop))
  const interior=world.props.filter(p=>Math.abs(p.x-BAY.x)<BAY.w/2&&Math.abs(p.z-BAY.z)<BAY.d/2)
  assert.deepEqual(interior,[prop])
  const computer=world.places.find(p=>p.role==='foundry')
  Object.assign(game.player,{x:computer.x,z:computer.z+1})
  assert.equal(game.prompt()?.object,computer)
  for(const lod of [0,1,2]){
    const room=new Batch(),occupied=new Batch()
    drawFoundry(room.at(),prop,book,lod)
    drawFoundry(occupied.at(),{...prop,exhibit:{stage:3}},book,lod)
    assert.deepEqual(room,occupied)
    assert.ok(room.pos.every(Number.isFinite))
    assert.ok(room.data.some((n,i)=>i%4===3&&n===40))
    assert.ok(room.indices.length<4000)
  }
})

test('all eight materialized inflatables retain their fan, light and wind tests',()=>{
  const g=simulation(),room=g.world.foundry
  const figures=deckDesigns.filter(d=>d.figure!=null)
  assert.equal(figures.length,8)
  for(const item of figures){
    assert.ok(g.previewDesign(item.sku))
    assert.equal(room.exhibit.demo,undefined)
    assert.ok(g.materialize())
    g.advanceFoundry(2)
    const {demo}=room.exhibit
    assert.deepEqual(demo,{sku:item.sku,mode:2,elapsed:0,night:false})
    const mesh=designMesh(room.exhibit,null,book).children[0]
    const [fan]=mesh.userData.fans
    const {position,parameter}=mesh.geometry.attributes
    const pose=(mode,elapsed,factor,light)=>{
      Object.assign(demo,{mode,elapsed})
      animateFans(mesh,0,demo)
      assert.equal(fan.factor,factor)
      assert.equal(parameter.getX(fan.start),light)
      assert.ok(position.array.every(Number.isFinite))
      return Math.max(...fan.parts.slice(0,-1).map(([i])=>position.getY(fan.start+i)))
    }
    const height=pose(2,0,1,0)
    pose(3,0,1,1)
    pose(4,3,1,-1)
    const flat=pose(0,0,0,0)
    const halfway=pose(1,4,.5,0)
    assert.ok(flat<halfway&&halfway<height)
    assert.equal(pose(1,8,1,0),height)
    pose(5,6,.5,0)
    assert.equal(pose(5,12,0,0),flat)
    mesh.geometry.dispose()
    assert.ok(g.clearFoundry())
    g.advanceFoundry(2)
    assert.equal(room.exhibit,undefined)
  }
})

test('the preview and floor share real geometry for all selectable SKUs',()=>{
  for(const item of deckDesigns){
    const obj=designMesh(item,null,book)
    const {x,y,z}=obj.userData.dimensions
    assert.ok(x>0&&y>0&&z>0&&y<BAY.h&&x<BAY.w&&z<BAY.d,item.sku)
    if(item.vehicle)assert.ok(z>4&&x>1.5&&y>1,item.sku)
  }
})

test('the Jaguar E-Type is a drivable prototype that stays inside the Foundry',()=>{
  const [item]=findDesigns('Prototypes','Vehicles','jaguar e-type')
  assert.equal(item.sku,'AT-GA-011')
  assert.equal(findDesigns('Current','Vehicles','larkspur').length,0)
  const near=designMesh(item,null,book),{x,y,z}=near.userData.dimensions
  assert.ok(Math.abs(x-1.657)<.05&&Math.abs(y-1.22)<.05&&Math.abs(z-4.453)<.08)
  for(const detail of [true,false]){
    let triangles=0,lowest=1
    const mesh=vehicleMesh({type:item.vehicle,color:item.color},null,book,detail)
    mesh.updateMatrixWorld(true)
    mesh.traverse(o=>{
      if(!o.isMesh)return
      const {position}=o.geometry.attributes
      assert.ok(position.array.every(Number.isFinite))
      triangles+=o.geometry.index.count/3
      lowest=Math.min(lowest,new Box3().setFromObject(o,true).min.y)
    })
    assert.ok(triangles<(detail?16000:3200),String(triangles))
    // Distant wheels have ten sides, so their flats sit slightly above the road.
    assert.ok(Math.abs(lowest)<(detail?.01:.02))
  }
  const g=simulation()
  assert.ok(!g.world.rides.some(r=>r.type==='larkspur')&&!g.cars.some(c=>c.type==='larkspur'))
  let trial
  g.emit=(key,value)=>{if(key==='driveScene')trial=value}
  assert.ok(g.previewDesign(item.sku)&&g.materialize())
  run(g,3)
  g.startTestDrive()
  assert.equal(trial.vehicle.type,'larkspur')
  const start=trial.vehicle.z
  run(trial,4,{x:0,z:1})
  assert.ok(trial.vehicle.z>start+40)
  trial.interact()
  assert.equal(g.foundryCar.type,'larkspur')
})

test('full throttle settles at each car’s top speed and never creeps past it',()=>{
  for(const [sku,sprint,mph] of [['AT-GA-011',true,150],['AT-GA-011',false,44],['AT-GA-007',true,107],['AT-GA-001',true,118],['AT-GA-001',false,44],
    ['AT-GA-002',true,130],['AT-GA-003',true,105],['AT-GA-004',true,115],['AT-GA-005',true,95],['AT-GA-006',true,110]]){
    const g=simulation()
    let trial
    g.emit=(key,value)=>{if(key==='driveScene')trial=value}
    assert.ok(g.previewDesign(sku)&&g.materialize())
    run(g,3)
    g.startTestDrive()
    const car=trial.vehicle,start={x:car.x,z:car.z,yaw:car.yaw,heading:car.yaw}
    let fastest=0
    for(let i=0;i<120*60;i++){
      trial.tick(1/60,{x:0,z:1,sprint})
      if(car.z>start.z+60)Object.assign(car,start)
      fastest=Math.max(fastest,car.speed)
    }
    assert.ok(Math.abs(fastest*2.23694-mph)<1,sku+' '+fastest*2.23694)
    assert.ok(Math.abs(car.speed*2.23694-mph)<1,sku)
  }
})

test('the Jaguar E-Type cannot pass through a wall at top speed',()=>{
  for(let offset=0;offset<1.2;offset+=.1){
    const g=simulation()
    let trial
    g.emit=(key,value)=>{if(key==='driveScene')trial=value}
    g.previewDesign('AT-GA-011');g.materialize()
    run(g,3)
    g.startTestDrive()
    const car=trial.vehicle,z=car.z+20+offset
    const wall={points:rect(car.x,z,30,.28),height:3,x0:car.x-15,x1:car.x+15,z0:z-.14,z1:z+.14}
    trial.world.solids.add(wall,wall)
    assert.ok(blocked(trial.world,{x:car.x,z},.3))
    car.speed=67
    run(trial,1.5,{x:0,z:1,sprint:true})
    assert.ok(car.z<z,String(offset))
  }
})

test('the terminal separates current designs and prototypes by category and SKU',()=>{
  const skus=new Set(deckDesigns.map(d=>d.sku))
  assert.equal(skus.size,deckDesigns.length)
  assert.equal(findDesigns('Current','Vehicles','roadster marigold')[0].sku,'AT-GA-007')
  assert.equal(findDesigns('Prototypes','Wildlife','egret').length,0)
  assert.equal(findDesigns('Prototypes','Road Signs','at-rs-001')[0].model,'stop')
  assert.equal(findDesigns('Current','Mailboxes','flag')[0].prop.flag,true)
  assert.ok(!skus.has('AT-TR-001'))
  const record={issue:7,pr:8,contributor:'fixture',votes:2}
  const snapshot={version:1,revision:1,announcements:[],releases:[],feedback:{'AT-RS-001':record}}
  assert.ok(validSnapshot(snapshot,skus))
  record.contributor='<not a handle>'
  assert.ok(!validSnapshot(snapshot,skus))
})

test('standing birds have two grounded feet and no display stand',()=>{
  for(const sp of ANIMALS.filter(a=>a.className==='Aves')){
    const b=new Batch()
    drawBird(b.at(),sp,true)
    const feet=[]
    for(let i=0;i<b.pos.length;i+=3){
      if(b.pos[i+1]<.005*sp.size)feet.push(b.pos[i]/sp.size)
    }
    assert.ok(feet.some(x=>x<-.04)&&feet.some(x=>x>.04),sp.id)
    assert.ok(feet.every(x=>Math.abs(x)>.01),sp.id)
    assert.ok(!b.data.some((k,i)=>i%4===3&&k===6),sp.id)
  }
})

test('rotation moves only the chosen design and time alone cannot materialize it',()=>{
  const g=simulation(),prop=g.world.foundry
  g.styleIndex=4
  assert.ok(!g.previewDesign('missing'))
  assert.ok(!g.materialize())
  assert.ok(g.previewDesign('AT-RS-001'))
  const ex=prop.exhibit,angle=ex.angle,p={...g.player}
  g.rotateDesign(1)
  assert.equal(ex.angle,angle+1)
  assert.deepEqual(g.player,p)
  assert.equal(prop.yaw,0)
  run(g,8)
  assert.equal(ex.stage,0)
  assert.ok(g.materialize())
  assert.ok(!g.previewDesign('AT-GA-007'))
  assert.ok(!g.clearFoundry())
  const stages=[]
  for(let i=0;i<120;i++){
    g.tick(1/60)
    assert.equal(g.styleIndex,4)
    assert.equal(prop.exhibit,ex)
    if(stages.at(-1)!==ex.stage)stages.push(ex.stage)
  }
  assert.deepEqual(stages.map(i=>FOUNDRY_STAGES[i]),['Wireframe','Glyphs','Pixels','Materialized'])
  assert.ok(!g.previewDesign('AT-GA-007'))
  assert.ok(g.clearFoundry())
  run(g,.25)
  assert.equal(ex.stage,2)
  run(g,.4)
  assert.equal(ex.stage,1)
  run(g,.4)
  assert.equal(ex.stage,0)
  run(g,.6)
  assert.equal(prop.exhibit,undefined)
  assert.equal(g.projection,-1)
  assert.ok(g.previewDesign('AT-GA-007'))
  assert.equal(prop.exhibit.stage,0)
})

test('test drives run in isolation and exit restores the same materialized car',()=>{
  for(const mode of ['Explore','Walk & drone']){
    let current
    const g=simulation()
    g.configurePlay(mode)
    g.emit=(key,value)=>{if(key==='driveScene')current=value}
    assert.equal(blocked(g.world,{x:BAY.x,z:BAY.z+BAY.d/2},.3),false)
    assert.ok(g.previewDesign('AT-GA-007'))
    g.rotateDesign(.3)
    assert.ok(g.materialize())
    run(g,2)
    const car=g.foundryCar,ex=g.world.foundry.exhibit
    const angle=ex.angle,metres=g.profile.metres,cars=g.cars
    assert.equal(car.yaw,angle)
    Object.assign(g.player,{x:BAY.x-3,z:BAY.z})
    assert.equal(g.prompt().object,car)
    g.interact()
    assert.equal(current.world.id,'foundry-track')
    assert.equal(current.vehicle.type,'roadster')
    assert.equal(current.vehicle.color,car.color)
    assert.equal(current.cars.length,1)
    assert.ok(!current.world.foundry)
    const start=current.vehicle.z
    run(current,4,{x:0,z:1})
    assert.ok(current.vehicle.z>start+40)
    current.interact()
    assert.equal(current,g)
    assert.equal(g.profile.metres,metres)
    assert.equal(g.profile.mode,mode)
    assert.equal(g.cars,cars)
    assert.equal(g.foundryCar,car)
    assert.deepEqual([car.x,car.z,car.speed,car.yaw],[BAY.x,BAY.z,0,angle])
    assert.equal(g.world.foundry.exhibit,ex)
    assert.equal(ex.stage,3)
    assert.ok(g.clearFoundry())
    assert.equal(g.foundryCar,null)
  }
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

test('the license plate camera is found by the names people use',()=>{
  for(const word of ['flock','plate camera','ALPR'])assert.ok(findDesigns('All','',word).some(d=>d.sku==='AT-RD-PLATECAM'),word)
})
