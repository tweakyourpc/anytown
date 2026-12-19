import {test} from 'node:test'
import assert from 'node:assert/strict'
import {countryside} from '../src/county.js'
import {blocked,prepare} from '../src/world.js'
import {Simulation,rentalPrice} from '../src/simulation.js'
import {distance} from '../src/math.js'

test('Anytown opens at the station with a train present',()=>{
  const w=prepare(countryside())
  assert.ok(w.props.some(p=>p.type==='train'),'train prop present')
  const tracks=w.props.filter(p=>p.type==='model'&&p.model==='track')
  assert.ok(tracks.length>=8,'track sections '+tracks.length)
  const line=tracks.filter(p=>p.z>100)
  assert.ok(line.length>=40&&Math.min(...line.map(p=>p.x))<-400&&Math.max(...line.map(p=>p.x))<=98,'line comes in from the west and ends at the station buffer')
  assert.equal(w.props.filter(p=>p.type==='bufferstop'&&p.z>100).length,1,'exactly one buffer stop (east end)')
  assert.ok(w.props.some(p=>p.type==='bufferstop'),'buffer stops mark the end of the line')
  const depot=w.buildings.find(b=>b.role==='depot')
  assert.ok(depot&&distance(w.spawn,depot)<20,'spawn at the depot, d='+distance(w.spawn,depot))
  const train=w.props.find(p=>p.type==='train')
  assert.ok(train)
  assert.ok(blocked(w,{x:train.x,z:train.z},.3),'train consist is solid')
  assert.ok(blocked(w,{x:train.x-20,z:train.z},.3),'rear cars are solid too')
  assert.ok(!blocked(w,{x:16,z:train.z},.3),'crossing at x=16 is clear of the parked train')
})

test('Rental cars prompt, rent, drive and return',()=>{
  const g=new Simulation(prepare(countryside()))
  const v=g.cars.find(c=>c.rental)
  assert.ok(v,'rental car exists')
  assert.equal(rentalPrice(v),v.type==='van'||v.type==='pickup'?49:29)
  Object.assign(g.player,{x:v.x+2,z:v.z,speed:0})
  g.vehicle=null;g.riding=null
  const pr=g.prompt()
  assert.equal(pr.kind,'rent')
  assert.match(pr.label,/Rent the/)
  g.rentVehicle(v)
  assert.equal(g.vehicle,v)
  assert.equal(v.rented,true)
  g.leave()
  assert.equal(v.rented,false)
  assert.equal(g.vehicle,null)
})
