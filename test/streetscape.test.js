import {Scene} from 'three'
import {StreetObjects} from '../src/street-objects.js'
import {Batch} from '../src/mesh.js'
import {shopfront} from '../src/fronts.js'
import {random} from '../src/math.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Grid,bounds,rect,project,polygonDistance} from '../src/math.js'
import {sidesOf} from '../src/frontage.js'
import {kinds} from '../src/kinds.js'
import {civicPoles,yardObjects,shopObject,streetClock} from '../src/streetscape.js'

function street(count=1,era=0,room=4){
  const streets=new Grid(),solids=new Grid(),buildings=[]
  const road={a:{x:-90,z:0},b:{x:90,z:0},width:8,sidewalk:true,name:'Main'}
  streets.add(road,bounds([road.a,road.b]))
  for(let i=0;i<count;i++){
    const points=rect(i*10,-room-9,10,10),box=bounds(points)
    const face=sidesOf(points).findIndex(s=>Math.cos(s.yaw)>.99)
    const b={...box,points,height:7,look:{face,type:'shop',era,region:'midwest'}}
    solids.add(b)
    buildings.push(b)
  }
  return {buildings,streets,solids,road,seed:1}
}

test('one marker per trade beside the actual entrance, with a clear walk',()=>{
  const world=street(),b=world.buildings[0]
  for(const key of ['hair','bar','cafe','restaurant']){
    const out=[]
    shopObject(world,out,b,{x:0,w:9,dx:1,kind:kinds[key]})
    assert.equal(out.length,1,key)
    const p=out[0],half=p.id==='cafetable'?.95:.16
    assert.ok(Math.abs(p.x-1)>half+.75)
    assert.ok(project(p,world.road.a,world.road.b).d-4-.5>=1.5)
    assert.ok(polygonDistance(p,b.points).d>=.06)
    assert.ok(!polygonDistance(p,b.points).inside)
  }
})

test('no table on a narrow walk, across a side road or inside a neighbor',()=>{
  const world=street(),b=world.buildings[0],out=[]
  const place=()=>shopObject(world,out,b,{x:0,w:5,dx:1.6,kind:kinds.cafe})
  const tight=street(1,0,2.4)
  shopObject(tight,out,tight.buildings[0],{x:0,w:5,dx:1.6,kind:kinds.cafe})
  const corner={a:{x:-1,z:-15},b:{x:-1,z:12},width:3}
  world.streets.add(corner,bounds([corner.a,corner.b]))
  place()
  const other=street()
  other.solids.add({points:rect(0,-7,5,1)},bounds(rect(0,-7,5,1)))
  shopObject(other,out,other.buildings[0],{x:0,w:5,dx:1.6,kind:kinds.restaurant})
  assert.deepEqual(out,[])
})

test('a clock needs five contiguous historic shops and room for pedestrians',()=>{
  assert.equal(streetClock(street(6,4)),undefined)
  assert.equal(streetClock(street(4)),undefined)
  const broken=street(7)
  broken.buildings[3].look.type='house'
  assert.equal(streetClock(broken),undefined)
  const narrow=street(6,0,1.95)
  narrow.osm=true
  assert.equal(streetClock(narrow),undefined)
  const world=street(6),chosen=[]
  for(let seed=0;seed<16;seed++){
    world.seed=seed
    const p=streetClock(world)
    assert.deepEqual(streetClock(world),p)
    if(!p)continue
    assert.ok(project(p,world.road.a,world.road.b).d>=4.45)
    for(const b of world.buildings){
      assert.ok(polygonDistance(p,b.points).d>1.95)
      assert.ok(Math.abs(p.x-b.x)>1.2)
    }
    chosen.push(p)
  }
  assert.ok(chosen.length>0&&chosen.length<16)
})

test('old front fences leave the walk and paved drive open, hoops stand beside it',()=>{
  const world=street(1,0,13),b=world.buildings[0]
  b.look.type='house'
  b.front={road:world.road}
  b.plan={door:b.look.face,garage:b.look.face,width:3,entry:1,offset:-2.7,
    drive:{x:-2.7,z:-10.5,curb:{x:-2.7,z:-4},yaw:0,width:3.4,length:13}}
  const found=new Set()
  for(let seed=0;seed<200;seed++){
    b.seed=seed
    const out=[]
    yardObjects(world,out,b)
    for(const p of out){
      found.add(p.id)
      const r=p.id==='fence'?1.21:.71
      assert.ok(Math.abs(p.x+2.7)>1.7+r)
      assert.ok(Math.abs(p.x-1)>.75+r)
      assert.ok(-p.z>8.07)
      assert.ok(!polygonDistance(p,b.points).inside)
    }
    b.look.era=4
    const recent=[]
    yardObjects(world,recent,b)
    assert.ok(!recent.some(p=>p.id==='fence'))
    b.look.era=0
  }
  assert.deepEqual(found,new Set(['hoop','fence']))
})

test('public entrances get a single flag in the setback when there is space',()=>{
  const world=street(1,2,10),b=world.buildings[0]
  for(const place of ['school','post','cityhall','fire']){
    b.look.place=place
    const flags=civicPoles(world,[])
    assert.equal(flags.length,1,place)
    assert.ok(Math.abs(flags[0].x)>2)
    assert.ok(-flags[0].z>8.4)
    assert.deepEqual(civicPoles(world,flags),[])
  }
  const tight=street()
  tight.buildings[0].look.place='school'
  assert.deepEqual(civicPoles(tight,[]),[])
})

test('season, distance and instance sharing in the near view',()=>{
  const world=street(),b=world.buildings[0],items=[],scene=new Scene()
  world.props=[]
  const layer=new StreetObjects(scene,null,world)
  shopObject(world,items,b,{x:0,w:9,dx:0,kind:kinds.cafe})
  b.look.region='florida'
  shopObject(world,items,b,{x:0,w:9,dx:0,kind:kinds.restaurant})
  items[1].x+=10
  const eye={x:0,z:0}
  layer.month=0
  layer.update(eye,items)
  assert.equal(scene.children[0].count,1)
  layer.month=5
  layer.update(eye,items)
  assert.equal(scene.children.length,1)
  assert.equal(scene.children[0].count,2)
  assert.ok(scene.children[0].isInstancedMesh)
  layer.update({x:60,z:0},items)
  assert.ok(!scene.children[0].visible)
  layer.dispose()
  assert.equal(scene.children.length,0)
})

test('only nearby painted shop openings get joinery',()=>{
  const world=street(),b=world.buildings[0]
  b.look.room=4
  function draw(lod,window,width=7.6){
    const batch=new Batch()
    batch.world=world
    batch.details=[]
    const art=[[0,0],[1,0],[1,1],[0,1]]
    const book={shop:()=>art,write:()=>{}}
    const kind={...kinds.gift,window,awning:0}
    shopfront(batch.at(0,0,-8),0,width,book,'Main',kind,random(1),lod,false,true,false,b)
    return batch.details.map(p=>p.id.split(':')[0])
  }
  assert.deepEqual(draw(0,'shop'),['shopdoor','shopwindow','shopwindow'])
  assert.ok(draw(0,'shop',5.8).includes('window'))
  // A furnished room stays visible behind plain glass, only the door is carved.
  assert.deepEqual(draw(0,'coffee'),['shopdoor'])
  assert.deepEqual(draw(1,'shop'),[])
})

test('a close flag stays on its pole when viewed from across town',()=>{
  const world=street(1,1,11),scene=new Scene()
  world.buildings[0].look.place='post'
  world.props=civicPoles(world,[])
  const layer=new StreetObjects(scene,null,world)
  for(const z of [0,70,0]){
    layer.update({x:0,z},[])
    const active=scene.children.filter(m=>m.visible)
    assert.equal(active.length,1)
    const mesh=active[0]
    mesh.geometry.computeBoundingBox()
    const box=mesh.geometry.boundingBox
    assert.ok(box.max.y>8.77*world.props[0].size)
    assert.ok(box.max.y<7.8)
  }
  layer.dispose()
})

test('all close recipes build finite, instanced geometry and clock hands move',()=>{
  const world=street()
  world.props=[]
  const near=new StreetObjects(new Scene(),null,world)
  const ids=['barberpole','pubsign','streetclock','awning','shopdoor','shopwindow','window','hoop','fence']
  const items=ids.map((id,i)=>({x:i,z:-5,yaw:0,id}))
  near.minute=450
  near.update({x:1,z:0},items)
  for(const id of ids){
    const m=near.meshes.get(id)
    assert.ok(m.isInstancedMesh&&Number.isFinite(m.boundingSphere.radius),id)
  }
  const clock=near.meshes.get('streetclock')
  const before=clock.geometry.attributes.position.array.slice()
  near.minute=480
  near.update({x:1,z:0},items)
  assert.ok(before.some((x,i)=>x!==clock.geometry.attributes.position.array[i]))
  near.dispose()
})
