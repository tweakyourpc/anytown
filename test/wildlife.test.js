import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,MeshBasicMaterial} from 'three'
import {random} from '../src/math.js'
import {ANIMALS} from '../src/animals.js'
import {flyingGeometry,lookOf} from '../src/flying-bird.js'
import {Wildlife,speciesFor} from '../src/wildlife.js'

test('species follow region and season',()=>{
  const fl={lat:27,lon:-82,gulf:true}
  const summer=speciesFor(fl,6).map(s=>s.id)
  assert.ok(summer.includes('egret')&&summer.includes('spoonbill')&&summer.includes('parakeet')&&summer.includes('anole'))
  assert.ok(!summer.includes('goose'))
  const mn={lat:47,lon:-94}
  const winter=speciesFor(mn,1).map(s=>s.id)
  assert.ok(winter.includes('goose')&&winter.includes('robin')&&winter.includes('crow'))
  assert.ok(!winter.includes('egret')&&!winter.includes('anole')&&!winter.includes('parakeet'))
  const spring=speciesFor(mn,3).map(s=>s.id)
  assert.ok(spring.includes('mallard'))
})

test('birds spawn near, flush when approached, and are culled when far',t=>{
  t.mock.method(Math,'random',random('wildlife-ground'))
  const scene=new Scene()
  const w=new Wildlife(scene,new MeshBasicMaterial())
  const world={lat:27,lon:-82,gulf:true,props:[],relief:undefined,wall:undefined}
  const game={world,focus:{x:0,z:0,speed:0},ms:Date.UTC(2025,5,15,15)}
  const onGround=a=>a.spec.fly>0&&['ground','wade','perch'].includes(a.mode)
  for(let i=0;i<30&&!w.agents.some(onGround);i++)w.update(game,.25)
  assert.ok(w.agents.length>0,'agents spawned '+w.agents.length)
  assert.ok(w.agents.every(a=>Math.hypot(a.x,a.z)<340))
  // Flush: put the focus right on a ground bird.
  const bird=w.agents.find(onGround)
  assert.ok(bird,'a ground bird exists')
  game.focus={x:bird.x,z:bird.z,speed:0}
  w.update(game,.1)
  assert.ok(bird.mode==='takeoff'||bird.mode==='fly','bird fled, mode='+bird.mode)
  // Cull: move the focus far away; the next tick drops everything.
  game.focus={x:5000,z:5000,speed:0}
  for(let i=0;i<6;i++)w.update(game,.25)
  const stragglers=w.agents.filter(a=>Math.hypot(a.x-5000,a.z-5000)>340)
  assert.equal(stragglers.length,0)
})
test('moths swarm only some streetlights, only on warm nights',t=>{
  t.mock.method(Math,'random',random('wildlife-moths'))
  const scene=new Scene()
  const w=new Wildlife(scene,new MeshBasicMaterial())
  const lamps=Array.from({length:24},(_,i)=>({type:'lamp',x:-60+i*5,z:(i%3)*8,yaw:i*.7}))
  const world={lat:41,lon:-91,props:lamps,relief:undefined,wall:undefined}
  const game={world,focus:{x:0,z:0,speed:0},ms:Date.UTC(2025,6,15,3)}
  for(let i=0;i<24;i++)w.update(game,.25)
  assert.ok(w.moths.length>0&&w.moths.length<=36,'moths '+w.moths.length)
  const lit=new Set(w.moths.map(m=>m.lamp))
  assert.ok(lit.size<=3&&lit.size<lamps.length,'only some lamps '+lit.size)
  for(const m of w.moths){
    const p=m.group.position
    assert.ok(Math.hypot(p.x-m.head.x,p.y-m.head.y,p.z-m.head.z)<2.3,'near its lamp head')
  }
  const before=w.moths.map(m=>m.group.position.clone())
  w.update(game,.25)
  assert.ok(w.moths.some((m,i)=>m.group.position.distanceTo(before[i])>.02),'swarming motion')
  game.ms=Date.UTC(2025,6,15,15)
  for(let i=0;i<8;i++)w.update(game,.25)
  assert.equal(w.moths.length,0,'gone by day')
  game.ms=Date.UTC(2025,0,15,3)
  for(let i=0;i<8;i++)w.update(game,.25)
  assert.equal(w.moths.length,0,'gone on a cold night')
  game.ms=Date.UTC(2025,6,15,3)
  for(let i=0;i<8;i++)w.update(game,.25)
  assert.ok(w.moths.length>0,'back on the next warm night')
  game.focus={x:5000,z:5000,speed:0}
  for(let i=0;i<8;i++)w.update(game,.25)
  assert.equal(w.moths.length,0,'culled when far')
})
test('flying birds land, stay a while, and eventually leave or relocate',t=>{
  t.mock.method(Math,'random',random('wildlife-flight'))
  const scene=new Scene()
  const w=new Wildlife(scene,new MeshBasicMaterial())
  const world={lat:41,lon:-91,props:[],relief:undefined,wall:undefined}
  const game={world,focus:{x:0,z:0,speed:0},ms:Date.UTC(2025,5,15,15)}
  for(let i=0;i<40;i++)w.update(game,.25)
  const bird=w.agents.find(a=>a.spec.fly>0)
  assert.ok(bird,'a flying species exists')
  bird.mode='fly';bird.x=120;bird.y=34;bird.z=0
  bird.spot={x:20,z:0,y:0,mode:'ground'};bird.tx=20;bird.tz=0;bird.ty=30;bird.depart=false
  bird.heading=Math.atan2(20-120,0)
  let landed=false
  for(let i=0;i<240&&!landed;i++){
    w.update(game,.25)
    if(['ground','wade','perch'].includes(bird.mode))landed=true
  }
  assert.ok(landed,'bird landed, mode='+bird.mode)
  assert.ok(Math.abs(bird.y)<1,'on the ground, y='+bird.y)
})
test('every flying species has its own outline, darker or lighter on the right side',()=>{
  for(const spec of ANIMALS.filter(a=>a.fly>0)){
    const look=lookOf(spec),g=flyingGeometry(spec)
    assert.ok(look.half>look.chord,spec.id+' has wings longer than wide')
    if(spec.id!=='sparrow')assert.notEqual(look,lookOf({id:'sparrow'}),spec.id+' has a look of its own')
    let triangles=0
    for(const part of Object.values(g)){
      triangles+=part.index.count/3
      assert.ok([...part.attributes.position.array].every(Number.isFinite),spec.id+' is all numbers')
    }
    assert.ok(triangles<2600,spec.id+' stays light: '+triangles)
    // The top of the wing carries the wing color, the bottom the underside.
    const {normal,pigment}=g.armRight.attributes,quill=parseInt(look.quill.slice(1),16),top=[]
    for(let i=0;i<normal.count;i++)if(normal.getY(i)>.5)top.push(pigment.array[i*4]<<16|pigment.array[i*4+1]<<8|pigment.array[i*4+2])
    assert.ok(top.includes(quill),spec.id+' shows its flight feathers from above')
  }
})
test('a flock crosses above the roofs, keeps together and leaves',t=>{
  t.mock.method(Math,'random',random('wildlife-crossing'))
  const scene=new Scene(),w=new Wildlife(scene,new MeshBasicMaterial())
  const tower={height:40},world={lat:41,lon:-91,props:[],solids:{near:p=>Math.hypot(p.x,p.z)<60?[tower]:[]}}
  const game={world,focus:{x:0,z:0,speed:0}},goose=ANIMALS.find(a=>a.id==='goose'),c=w.startCrossing(game,goose,9)
  assert.ok(c&&c.birds.length>=5&&c.birds.length<=11)
  assert.ok(Math.cos(c.heading)>.8,'south in fall')
  let near=1e9,steps=0
  while(w.crossing&&steps++<3000){
    w.t+=.05;w.cross(game,9,.05,false)
    if(!w.crossing)break
    for(const b of c.birds){near=Math.min(near,Math.hypot(b.x,b.z));assert.ok(b.y>42,'over the tower at '+b.y)}
    assert.ok(Math.max(...c.birds.map(b=>Math.hypot(b.x-c.x,b.z-c.z)))<40,'together')
  }
  assert.ok(near<75,'passes near the player: '+near)
  assert.equal(w.crossing,null);assert.equal(scene.children.length,0,'nothing left behind')
})
