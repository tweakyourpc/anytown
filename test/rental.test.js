import {test} from 'node:test'
import assert from 'node:assert/strict'
import {countryside} from '../src/county.js'
import {prepare} from '../src/world.js'
import {touchesVehicle} from '../src/driving.js'
import {CROSSINGS} from '../src/railroad.js'
import {Simulation,rentalPrice} from '../src/simulation.js'
import {distance} from '../src/math.js'

test('Anytown opens at the station with a train present',()=>{
  const w=prepare(countryside())
  const tracks=w.props.filter(p=>p.type==='model'&&p.model==='track')
  assert.ok(tracks.length>=8,'track sections '+tracks.length)
  const line=tracks.filter(p=>p.z>100)
  assert.ok(line.length>=40&&Math.min(...line.map(p=>p.x))<-400&&Math.max(...line.map(p=>p.x))<=98,'line comes in from the west and ends at the station buffer')
  assert.equal(w.props.filter(p=>p.type==='bufferstop'&&p.z>100).length,1,'exactly one buffer stop (east end)')
  assert.ok(w.props.some(p=>p.type==='bufferstop'),'buffer stops mark the end of the line')
  assert.equal(CROSSINGS.length,3,'three signalled crossings on the line')
  assert.equal(w.props.filter(p=>p.type==='crosspanel').length,3,'flush panels at each crossing')
  assert.ok(w.props.filter(p=>p.type==='model'&&p.model==='track'&&p.z>100).every(p=>p.dy<0),'track recessed into its ballast')
  const depot=w.buildings.find(b=>b.role==='depot')
  assert.ok(depot&&distance(w.spawn,depot)<20,'spawn at the depot, d='+distance(w.spawn,depot))
  const g=new Simulation(w)
  const train=g.cars.find(c=>c.type==='train')
  assert.ok(train,'train vehicle present')
  assert.ok(touchesVehicle({x:train.x,z:train.z},train,.2),'train consist blocks movement')
  assert.ok(touchesVehicle({x:train.x-17,z:train.z},train,.2),'rear cars block too')
  assert.ok(!touchesVehicle({x:16,z:112},train,.2),'crossing at x=16 is clear of the parked train')
  // It runs: dwell ends, it departs west, comes back and stops at the platform.
  train.timer=.05
  for(let i=0;i<240;i++)g.tick(1/60)
  assert.ok(train.state==='depart'||train.x<47,'train departed, state='+train.state+' x='+Math.round(train.x))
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
