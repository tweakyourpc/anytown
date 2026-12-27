import test from 'node:test'
import assert from 'node:assert/strict'
import {mapDates} from '../src/maps.js'

test('The map tells its date and which OpenStreetMap edits it can have',()=>{
  const of=build=>{const d=mapDates('https://tiles.openfreemap.org/planet/'+build+'_pt/{z}/{x}/{y}.pbf');return [d.built,d.edits].map(x=>x.toISOString().slice(0,10))}
  // Build and osm_date as published by OpenFreeMap.
  assert.deepEqual(of('20261220_080001'),['2026-12-20','2026-12-14'])
  assert.deepEqual(of('20261214_190122'),['2026-12-14','2026-12-07'])
  assert.deepEqual(of('20261101_080013'),['2026-11-01','2026-10-26'])
  assert.equal(mapDates(undefined),null)
})
