import test from 'node:test'
import assert from 'node:assert/strict'
import {Batch} from '../src/mesh.js'
import {drawProp} from '../src/props.js'
import {drawHolodeck,HOLODECK_STAGES} from '../src/holodeck.js'
import {animalById} from '../src/animals.js'
import {countryside} from '../src/county.js'
import {prepare} from '../src/world.js'
import {Simulation} from '../src/simulation.js'

const book={write(){},tile(){}}
const coord=(b,axis)=>b.pos.filter((_,i)=>i%3===axis)

test('holodeck stages draw bounded deterministic geometry',()=>{
  assert.deepEqual(HOLODECK_STAGES,['cyber grid','glyphs','pixels','material'])
  for(const stage of [undefined,0,1,2,3])for(const lod of [0,1,2]){
    const o={type:'holodeck',x:0,z:0,yaw:0,...(stage===undefined?{}:{exhibit:{species:'egret',stage}})}
    const batch=new Batch(),repeat=new Batch()
    drawHolodeck(batch.at(),o,book,lod)
    drawHolodeck(repeat.at(),o,book,lod)
    assert.deepEqual(batch,repeat)
    assert.ok(batch.indices.length>0,stage+'/'+lod)
    assert.ok(batch.pos.every(Number.isFinite))
    assert.ok(Math.max(...coord(batch,0))<=5.6&&Math.min(...coord(batch,0))>=-5.6,stage+'/'+lod)
    assert.ok(Math.max(...coord(batch,2))<=5.6&&Math.min(...coord(batch,2))>=-5.6,stage+'/'+lod)
    assert.ok(Math.max(...coord(batch,1))<5.1,stage+'/'+lod)
  }
  for(const id of ['horse','anole','flamingo']){
    const batch=new Batch()
    drawProp(batch,{type:'holodeck',x:0,z:0,yaw:0,exhibit:{species:id,stage:3}},book,0)
    assert.ok(batch.indices.length>0,id)
    assert.ok(batch.pos.every(Number.isFinite),id)
  }
  assert.ok(animalById('egret').size)
})

test('summoning runs grid to material in the Workshop chamber',()=>{
  const game=new Simulation(prepare(countryside()))
  const prop=game.world.props.find(p=>p.type==='holodeck')
  assert.ok(prop,'holodeck prop placed in the Workshop chamber')
  assert.ok(Math.abs(prop.x-158)<.01&&Math.abs(prop.z-103)<.01,prop.x+','+prop.z)
  assert.ok(game.world.places.some(p=>p.role==='holodeck'&&p.name==='Anytown Holodeck'))
  assert.equal(game.summonHolodeck('egret'),true)
  assert.deepEqual(prop.exhibit,{species:'egret',stage:0})
  assert.equal(game.styleIndex,3,'cyber grid drives the Cyber style')
  assert.equal(game.subtitle.name,'Computer')
  assert.match(game.subtitle.line,/Materializing Great Egret/)
  for(let i=0;i<12&&prop.exhibit.stage<3;i++)game.tick(1)
  assert.equal(prop.exhibit.stage,3)
  assert.equal(game.styleIndex,0,'Normal style restored')
  assert.equal(game.subtitle.name,'Computer')
  assert.match(game.subtitle.line,/Creation complete\. Great Egret/)
  assert.equal(game.summonHolodeck('horse'),true)
  for(let i=0;i<12;i++)game.tick(1)
  assert.equal(prop.exhibit.stage,3)
  assert.equal(game.summonHolodeck('nope'),false)
  assert.equal(game.summonDesign('AT-RS-001'),true)
  assert.equal(prop.exhibit.kind,'design')
  assert.equal(prop.exhibit.model,'stop')
  for(let i=0;i<12;i++)game.tick(1)
  assert.equal(prop.exhibit.stage,3)
  const batch=new Batch()
  drawProp(batch,{type:'holodeck',x:0,z:0,yaw:0,bare:true,exhibit:prop.exhibit},{write(){}},0)
  assert.ok(batch.indices.length>0)
  assert.equal(game.summonDesign('AT-NOPE-999'),false)
})

test('holodeck doors close and vanish behind you, then restore at the entrance',()=>{
  const game=new Simulation(prepare(countryside()))
  const prop=game.world.props.find(p=>p.type==='holodeck')
  assert.ok(prop)
  Object.assign(game.player,{x:prop.x,z:prop.z+2})
  for(let i=0;i<30&&game.holoDoor?.state!=='inside';i++)game.tick(.2)
  assert.equal(prop.door,2)
  assert.equal(game.holoDoor.state,'inside')
  assert.match(game.subtitle.line,/State your request/)
  Object.assign(game.player,{x:prop.x,z:prop.z+4.5})
  for(let i=0;i<30&&game.holoDoor.state!=='open';i++)game.tick(.2)
  assert.equal(prop.door,0)
  assert.equal(game.holoDoor.state,'open')
})
