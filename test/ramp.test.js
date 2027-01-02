import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene} from 'three'
import {hubs,kinds,planeGeometry} from '../src/airliner.js'
import {countryside} from '../src/county.js'
import {Simulation} from '../src/simulation.js'
import {blocked,prepare} from '../src/world.js'
import {distance,forward,inside,polygonDistance,project,rect} from '../src/math.js'
import {Ramp,stands,capacity,departure,registration} from '../src/ramp.js'

function field(length=3400){
  const runway={points:[{x:0,z:0},{x:0,z:length}],width:45,ref:'18/36'}
  const approach={points:[{x:350,z:100},{x:0,z:100}],width:23}
  const lane={points:[{x:540,z:250},{x:540,z:2050}],width:23}
  return {airfield:[runway,approach,lane],aprons:[rect(600,1150,200,1800)],
    buildings:[{points:rect(730,1150,60,1800)},{points:rect(674,1100,14,180)}]}
}

test('Registrations belong to stands and follow the local format',()=>{
  const world=field(),spots=stands(world)
  for(const [i,p] of stands(world).entries()){
    assert.match(p.registration,/^N[1-9]\d{0,4}[A-HJ-NP-Z]{0,2}$/)
    assert.equal(p.registration,spots[i].registration)
  }
  assert.equal(new Set(spots.map(p=>p.registration)).size,spots.length)
  assert.match(registration('gate 3','gb'),/^G-[A-Z]{4}$/)
  assert.match(stands({...world,country:'Canada',nation:'ca'})[0].registration,/^C-F[A-Z]{3}$/)
})

test('A local hour fixes the flight while the boarding clock counts down',()=>{
  const spots=stands({...field(),lat:33.655,lon:-84.43})
  const p=spots.find(p=>!p.waiting),noon=Date.UTC(2026,5,4,12)
  const card=departure(p,noon)
  assert.deepEqual(departure({...p},noon),card)
  assert.equal(card.from,'Atlanta (ATL)')
  assert.notEqual(card.to,card.from)
  assert.ok(hubs[card.to.split(' (')[0]].includes(p.paint))
  assert.match(card.flight,/^[A-Z]{3}\d+$/)
  assert.match(card.time,/^1:0\d PM$/)
  assert.equal(card.registration,p.registration)
  assert.match(card.status,/^Departs in \d+ min$/)
  assert.deepEqual(departure(p,noon+59*60000),{...card,status:'Boarding'})
  assert.equal(departure(spots.find(p=>p.waiting),noon).status,'Waiting for takeoff')
})

test('A tap hits the visible skin and misses the sky above it',()=>{
  const scene=new Scene(),ramp=new Ramp(field(),scene,{}),p=ramp.spots[0]
  ramp.update(p,100)
  scene.updateMatrixWorld()
  const eye=new PerspectiveCamera(70,1,.1,200)
  const at=forward(p,p.yaw,0,30)
  eye.position.set(at.x,p.mesh.position.y,at.z)
  eye.lookAt(p.mesh.position)
  eye.updateMatrixWorld()
  assert.equal(ramp.identify(eye,0,0).spot,p)
  assert.equal(ramp.identify(eye,0,.9),undefined)
  assert.equal(ramp.nearby(forward(p,p.yaw,0,14)),p)
  assert.equal(ramp.nearby(forward(p,p.yaw,0,40)),undefined)
  ramp.dispose()
})

test('F holds the player in the cockpit and finds free ground if one door is blocked',()=>{
  const game=new Simulation(prepare(countryside()))
  const ramp=game.ramp=new Ramp(field(),new Scene(),{})
  const p=ramp.spots[0]
  Object.assign(p,{x:-250,z:-280})
  ramp.update(p,100)
  Object.assign(game.player,forward(p,p.yaw,-10,6))
  assert.equal(game.prompt()?.kind,'jumpseat')
  game.interact()
  assert.equal(game.jumpseat.spot,p)
  assert.ok(distance(game.player,p)>kinds[p.kind].long/2-5)
  const eye={...game.player}
  game.tick(1/60,{z:1})
  assert.equal(distance(eye,game.player),0)
  const k=kinds[p.kind],door=forward(p,p.yaw,k.wide*1.35-k.long/2)
  const obstacle={...forward(door,p.yaw,0,-k.wide/2-1.4),radius:1}
  game.world.solids.add(obstacle)
  assert.ok(blocked(game.world,obstacle,.4))
  game.interact()
  assert.equal(game.jumpseat,null)
  assert.ok(!blocked(game.world,game.player,.4))
  assert.ok(distance(door,game.player)>k.wide/2)
  assert.ok(distance(door,game.player)<k.wide/2+6)
  ramp.dispose()
})

// Include tips, wheels and tail in the clearance checks.
function reach(kind){
  const pos=planeGeometry(kind,true).attributes.position
  let r=0
  for(let i=0;i<pos.count;i++)r=Math.max(r,Math.hypot(pos.getX(i),pos.getZ(i)))
  return r
}
test('Gates face the terminal, clear the buildings and lines, and share the cap with the queue',()=>{
  const world=field(),spots=stands(world),r={narrow:reach('narrow'),regional:reach('regional'),wide:reach('wide')}
  assert.deepEqual(stands(world),spots)
  assert.equal(spots.length,24)
  const row=spots.filter(p=>p.waiting)
  assert.ok(row.length>=1&&row.length<=3)
  assert.ok(Math.abs(row[0].x-22.5-60)<.01)
  for(const [i,p] of spots.entries()){
    for(const q of spots.slice(0,i))assert.ok(distance(p,q)>=r[p.kind]+r[q.kind]+5)
    for(const b of world.buildings){
      const hit=polygonDistance(p,b.points)
      assert.ok(!hit.inside&&hit.d>=r[p.kind])
    }
    if(p.waiting){
      assert.ok(Math.abs(p.z-100)<.01&&forward(p,p.yaw,-10).x<p.x)
      if(i)assert.ok(distance(p,row[i-1])>=2*kinds.narrow.long)
    }else{
      assert.ok(inside(p,world.aprons[0]))
      const nose=forward(p,p.yaw,-r[p.kind]-6)
      assert.ok(world.buildings.some(b=>inside(nose,b.points)))
      for(const f of world.airfield)assert.ok(project(p,...f.points).d>=r[p.kind])
    }
  }
})

test('Gates need an apron, a designated runway and a touching building',()=>{
  const world=field(2800)
  assert.ok(stands(world).every(p=>p.kind!=='wide'))
  assert.deepEqual(stands({...world,aprons:[]}),[])
  assert.ok(stands({...world,buildings:[{points:rect(730,1150,40,1800)}]}).every(p=>p.waiting))
  world.airfield[0].ref=''
  assert.deepEqual(stands(world),[])
})

test('A crossing taxiway can hold a line even with both ends far from the runway',()=>{
  const world=field()
  world.airfield[1].points=[{x:-300,z:30},{x:300,z:180}]
  const row=stands(world).filter(p=>p.waiting)
  assert.ok(row.length>=1&&row.length<=3)
  assert.ok(Math.abs(Math.abs(row[0].x)-82.5)<.01)
  for(const [i,p] of row.entries()){
    assert.ok(project(p,...world.airfield[1].points).d<.01)
    assert.ok(Math.abs(forward(p,p.yaw,-10).x)<Math.abs(p.x))
    if(i)assert.ok(Math.abs(distance(p,row[i-1])-80)<.01)
  }
})

test('Only nearby planes have meshes and returning reuses the shape',()=>{
  const scene=new Scene(),ramp=new Ramp(field(),scene,{}),here=ramp.spots[0]
  ramp.update(here,100)
  const mesh=scene.children[0]
  assert.ok(mesh&&scene.children.length<24)
  ramp.update({x:5000,z:0},100)
  assert.equal(scene.children.length,0)
  ramp.update(here,100)
  assert.equal(scene.children[0].geometry,mesh.geometry)
  ramp.dispose()
  assert.equal(scene.children.length,0)
})

test('Airports with more runways hold more planes, up to 64',()=>{
  assert.equal(capacity([1]),24)
  assert.equal(capacity([1,2]),36)
  assert.equal(capacity([1,2,3,4,5,6,7,8]),64)
})
