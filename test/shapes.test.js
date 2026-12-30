import {rows} from '../src/placing.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {Batch} from '../src/mesh.js'
import {build} from '../src/engine/shapes/kit.js'
import {shapes} from '../src/engine/shapes/index.js'
import {deckDesigns} from '../src/workshop.js'
import {designMesh,BAY} from '../src/foundry.js'
import {listShapes} from '../scripts/shapes-index.mjs'
import {recipeSource} from '../scripts/shapes/recipe.mjs'
import {unsafe} from '../scripts/shapes/safe.mjs'

const index=new URL('../src/engine/shapes/index.js',import.meta.url)
test('An inlined array in a kept recipe starts its own statement',async()=>{
  const source=recipeSource(`function shape(k){
    const m=k.stone('#998877')
    const widths=[1,2]
    widths.forEach(wide=>k.block({m,wide,tall:1,deep:1}))
  }`)
  const {default:recipe}=await import('data:text/javascript,'+encodeURIComponent('export default '+source))
  assert.equal(build(recipe,new Batch().at()).pieces.length,2)
})
test('Every finished object is listed and shown in the Foundry',async()=>{
  const before=readFileSync(index,'utf8');await listShapes();assert.equal(readFileSync(index,'utf8'),before,'node scripts/shapes-index.mjs renews the list')
  assert.deepEqual(shapes.map(s=>s.id),readdirSync(new URL('.',index)).filter(f=>f.endsWith('.js')&&!/^(kit|index)\./.test(f)).map(f=>f.slice(0,-3)).sort())
  assert.deepEqual(deckDesigns.filter(d=>d.shape).map(d=>d.shape).sort(),shapes.filter(s=>!s.prop&&!s.sight).map(s=>s.id).sort())
  // A model for a park sight stands in its park, and the Foundry shows the sight.
  for(const s of shapes.filter(s=>s.sight))assert.ok(deckDesigns.some(d=>d.landmark===s.sight),s.id)
  for(const s of shapes)assert.ok(s.title&&s.group&&s.group!=='Other objects',s.id)
})
// Models with a line in placing-table.js are drawn in full only up close.
const placed=new Set(rows.flatMap(r=>[r.id,r.tow?.id]))
test('Every finished object only uses the shape kit, is sound and fits its place',()=>{
  for(const s of shapes){
    assert.equal(unsafe('const shape='+readFileSync(new URL(s.id+'.js',index),'utf8').split('export default ')[1]),'',s.id)
    const b=new Batch();build(s.recipe,b.at(),0);assert.ok(b.indices.length>60&&b.indices.length/3<(placed.has(s.id)?40000:30000),s.id);assert.ok(b.pos.every(Number.isFinite),s.id)
  }
  for(const d of deckDesigns.filter(d=>d.shape)){const {x,y,z}=designMesh(d).userData.dimensions;assert.ok(x>0&&y>0&&z>0&&y<BAY.h&&x<BAY.w&&z<BAY.d,d.sku)}
  for(const bad of ['fetch(1)','k.constructor(1)','window.x=1','while(1){}','new Date()'])assert.ok(unsafe('function shape(k){'+bad+'}'),bad)
})
