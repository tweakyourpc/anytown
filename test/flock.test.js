import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {area,cameras,cameraAlongRay,directions,plateFacts,plateLinks} from '../src/flock.js'
import {position} from '../src/geography.js'

const street={a:{x:-100,z:20},b:{x:100,z:20}}
const world=(x=0)=>({osm:true,lat:27.3365,lon:-82.5307,limit:{x0:x-1600,z0:-1600,x1:x+1600,z1:1600},streets:{near:()=>[street]}})

test('Plate cameras come from the files of the degrees a town touches',()=>{
  assert.deepEqual(area(world()),['27_-83'])
  assert.deepEqual(area({...world(),lat:28,lon:-82}).sort(),['27_-82','27_-83','28_-82','28_-83'])
  assert.deepEqual(area({osm:false}),[])
  const {names,rows}=JSON.parse(readFileSync(new URL('../docs/cameras/27_-83.json',import.meta.url)))
  assert.ok(rows.length>100&&names.includes('Flock Safety'))
  // Every corner of the country is there: San Francisco Bay, Los Angeles, Seattle, Chicago, New York, Miami, Dallas, Honolulu.
  const list=JSON.parse(readFileSync(new URL('../docs/cameras/list.json',import.meta.url)))
  for(const key of ['38_-123','37_-123','34_-119','47_-123','41_-88','40_-74','25_-81','32_-97','21_-158'])assert.ok(list.includes(key),key)
})
test('A plate camera stands where it is mapped and looks at its road',()=>{
  const w=world(),at=(x,z)=>{const p=position(w,{x,z});return [p.lat,p.lon]}
  const list=cameras(w,[[...at(10,5),null],[...at(9000,0),null]])
  assert.equal(list.length,1)
  assert.ok(Math.hypot(list[0].x-10,list[0].z-5)<1)
  assert.ok(Math.abs(list[0].yaw)<.01,'the road is to the south')
})
test('The card of a plate camera tells only what the map knows about it',()=>{
  const w=world(),p=position(w,{x:10,z:5}),[c]=cameras(w,[[p.lat,p.lon,246,5266825995,'Flock Safety','SarasotaPoliceDepartment',1]])
  assert.deepEqual(plateFacts(c),['Made by Flock Safety','Operated by Sarasota Police Department','Faces southwest'])
  assert.ok(plateLinks(c).some(([,url])=>url==='https://www.openstreetmap.org/node/5266825995'))
  assert.deepEqual(plateFacts({}),[])
  assert.equal(plateLinks({}).length,2)
})
test('A click finds the nearest plate camera on its line, and nothing beside or behind it',()=>{
  const near={x:0,z:20},far={x:0,z:60},eye={x:0,y:2,z:0}
  assert.equal(cameraAlongRay([far,near],eye,[0,0,1]).camera,near)
  assert.equal(cameraAlongRay([near],eye,[0,0,-1]),null)
  assert.equal(cameraAlongRay([near],eye,[Math.sin(.2),0,Math.cos(.2)]),null)
  assert.equal(cameraAlongRay([near],eye,[0,Math.sin(.6),Math.cos(.6)]),null)
})
test('Directions are read as the map writes them',()=>{
  assert.deepEqual(directions('246'),{toward:246,ways:1})
  assert.deepEqual(directions('320-5'),{toward:342.5,ways:1})
  assert.deepEqual(directions('0;67;141;211;290'),{toward:0,ways:5})
  assert.deepEqual(directions(undefined),{toward:null,ways:0})
  assert.deepEqual(plateFacts({toward:0,ways:5}),['Looks 5 ways'])
})
