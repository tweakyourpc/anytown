import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {handmade,handmadeMeshes,installHandmade} from '../src/handmade.js'
import {places} from '../src/places.js'
import {Batch} from '../src/mesh.js'
import {Grid} from '../src/math.js'
import {mapPoint} from '../src/geography.js'
import {blocked} from '../src/world.js'

class Mesh{constructor(geometry){this.geometry=geometry}}
class Group{constructor(){this.children=[];this.position={set(...at){this.at=at}};this.rotation={};this.userData={}}add(m){this.children.push(m)}}
const projection=([lat,lon])=>({ox:(lon+180)*16384/360,oy:(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192,scale:40075016.686*Math.cos(lat*Math.PI/180)/16384})
const around=at=>({osm:true,id:'x',lat:at[0],lon:at[1],projection:projection(at),buildings:[],solids:new Grid(),limit:{x0:-900,z0:-900,x1:900,z1:900}})
const guide=readFileSync('PLACES.md','utf8')

test('Every landmark is drawn at a sensible size and leaves room for its visitor',()=>{
  for(const of of handmade){
    const b=new Batch();of.build(b.at(),b.at())
    assert.ok(b.indices.length>30&&b.indices.length/3<60000,of.name);assert.ok(b.pos.every(Number.isFinite),of.name)
    const high=b.pos.filter((_,i)=>i%3===1).reduce((m,v)=>Math.max(m,v),0);assert.ok(high>(of.kind==='spring'?0:1)&&high<600,of.name+' '+high)
  }
  const arch=new Batch();handmade[0].build(arch.at())
  assert.ok(Math.abs(arch.pos.filter((_,i)=>i%3===1).reduce((m,v)=>Math.max(m,v))-16)<.3,'Delicate Arch is 16 m high')
})
test('The starter file in PLACES.md works as printed',async()=>{
  const code=/```js\n([\s\S]*?)```/.exec(guide)[1].replace("'./mesh.js'",JSON.stringify(new URL('../src/mesh.js',import.meta.url).href))
  const {exampleLight}=await import('data:text/javascript,'+encodeURIComponent(code))
  const far=new Batch(),near=new Batch();exampleLight.build(far.at(),near.at())
  assert.ok(far.indices.length&&near.indices.length)
  const world=around(exampleLight.at),middle=mapPoint(world,{lat:exampleLight.at[0],lon:exampleLight.at[1]})
  assert.ok(Math.hypot(middle.x,middle.z)<1)
  installHandmade(world,[exampleLight])
  assert.equal(world.handmade.length,1);assert.ok(blocked(world,world.handmade[0]),'one cannot walk into it');assert.equal(world.clearings.length,1)
  const [group]=handmadeMeshes(world,Mesh,Group,null)
  group.userData.look({x:100,z:0});assert.ok(group.visible&&group.children[1].visible)
  group.userData.look({x:1000,z:0});assert.ok(group.visible&&!group.children[1].visible)
  group.userData.look({x:9000,z:0});assert.ok(!group.visible)
})
test('The guide names only files, places and scripts that exist',()=>{
  for(const [,path] of guide.matchAll(/`((?:src|scripts|maps)\/[\w./-]+\.\w+)`/g))if(path!=='src/example-light.js')assert.ok(existsSync(path),path)
  for(const [,path] of guide.matchAll(/\]\((?!https?:|#)([^)]+)\)/g))assert.ok(existsSync(path),path)
  for(const [,anchor] of guide.matchAll(/\]\(#([^)]+)\)/g))assert.ok(guide.split('\n').some(l=>/^#+ /.test(l)&&l.replace(/^#+ /,'').toLowerCase().replaceAll(' ','-')===anchor),anchor)
  assert.ok(places.some(p=>p.short==='Delicate Arch'))
})
