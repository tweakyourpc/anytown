import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ANIMALS,animalById,regionOf} from '../src/animals.js'
import {SPECIES} from '../src/wildlife.js'
import {countryside} from '../src/county.js'
import {prepare} from '../src/world.js'

test('animal registry is complete, sequential and backs the live sim',()=>{
  const skus=ANIMALS.map(a=>a.sku)
  assert.equal(new Set(skus).size,ANIMALS.length,'unique SKUs')
  ANIMALS.forEach((a,i)=>assert.equal(a.sku,'AT-Z-'+String(i+1).padStart(3,'0')))
  for(const a of ANIMALS){
    for(const k of ['common','scientific','order','family','className','conservation','regions','migration','home','diet','game'])
      assert.ok(a[k],a.id+' missing '+k)
  }
  const live=ANIMALS.filter(a=>a.status==='live'&&a.wm).map(a=>a.id).sort()
  assert.deepEqual([...SPECIES.map(s=>s.id)].sort(),live)
  for(const a of ANIMALS.filter(x=>x.status==='prototype'))
    assert.ok(!SPECIES.some(s=>s.id===a.id),a.id+' is display-only, not wild yet')
})

test('zoo grounds carry signed, SKU-backed exhibits in Anytown',()=>{
  const w=prepare(countryside())
  const zooPlaces=w.places.filter(p=>p.role==='zoo')
  assert.ok(zooPlaces.length>=14,'zoo signs '+zooPlaces.length)
  for(const p of zooPlaces){
    const a=animalById(p.species)
    assert.ok(a,p.species+' in registry')
    assert.equal(p.name,a.common)
  }
  const models=w.props.filter(p=>p.type==='birdmodel')
  assert.ok(models.length>=6,'display birds '+models.length)
  for(const m of models)assert.ok(animalById(m.species),m.species+' display species registered')
  for(const region of ['florida','interior','prototype'])
    assert.ok(ANIMALS.some(a=>regionOf(a)===region),region+' has species')
})
