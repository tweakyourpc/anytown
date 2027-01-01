import test from 'node:test'
import assert from 'node:assert/strict'
import {clearKitSites,hung,kinds,kitBridges,kitSigns,kitsNear,onKit,placeKit} from '../src/bridge-kits.js'
import {mapPoint} from '../src/geography.js'

const world=(lat,lon,extra={})=>{
  const scale=40075016.686*Math.cos(lat*Math.PI/180)/16384,ox=(lon+180)/360*16384,oy=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192
  return {projection:{scale,ox,oy},land:{datum:2},center:{x:0,z:0},lat,lon,limit:{x0:-900,z0:-900,x1:900,z1:900},roads:[],...extra}
}
// The Brooklyn Bridge roadway as a straight mapped road through the middle of its main span.
const brooklyn=w=>{
  const [a,b]=[[40.7087,-74.0006],[40.7027,-73.9922]].map(([lat,lon])=>mapPoint(w,{lat,lon}))
  return [{bridge:true,kind:'primary',name:'Brooklyn Bridge',width:16,points:[a,b]}]
}

test('Every kit bridge names a known kind and carries its published sizes',()=>{
  const names=new Set()
  for(const b of kitBridges){
    assert.ok(kinds.includes(b.kit),b.name);assert.ok(!names.has(b.name),b.name);names.add(b.name)
    for(const k of ['main','side','tower','clear','width'])assert.ok(b[k]>0,b.name+' '+k)
    assert.ok(b.tower>b.clear,b.name+': towers rise above the road')
  }
  assert.ok(names.has('Brooklyn Bridge'))
})
test('A kit bridge follows the mapped road and stands only near its place',()=>{
  const w=world(40.7057,-73.9964),roads=brooklyn(w)
  w.roads=roads
  const at=placeKit(w,kitBridges[0])
  assert.ok(at&&at.d<40,'snaps to the roadway');assert.ok(Math.abs(at.scale-1)<.01)
  assert.equal(placeKit({...world(37.8,-122.4),roads},kitBridges[0]),null)
  assert.equal(placeKit(world(40.7057,-73.9964),kitBridges[0]),null,'no road, no bridge')
})
test('No piers stand under the cables, they do beyond the anchorages',()=>{
  const w=world(40.7057,-73.9964)
  w.roads=brooklyn(w)
  assert.ok(kitsNear(w).some(k=>k.b.name==='Brooklyn Bridge'))
  const at=placeKit(w,kitBridges[0]),p=u=>({x:at.x+at.sin*u,z:at.z+at.cos*u})
  assert.ok(hung(w,p(0))&&hung(w,p(300)));assert.ok(!hung(w,p(900)))
})
test('The map\'s plain blocks at towers and anchorages make way, buildings on shore stay',()=>{
  const w=world(40.7057,-73.9964)
  w.roads=brooklyn(w)
  const at=placeKit(w,kitBridges[0]),block=u=>{const x=at.x+at.sin*u,z=at.z+at.cos*u;return {points:[[-5,-5],[5,-5],[5,5],[-5,5]].map(([a,b])=>({x:x+a,z:z+b})),height:20}}
  const tower=block(243),shore=block(1400)
  w.buildings=[tower,shore]
  clearKitSites(w)
  assert.deepEqual(w.buildings,[shore])
})
test('Both ends of a kit bridge carry a sign that it is an early version',()=>{
  const w=world(40.7057,-73.9964)
  w.roads=brooklyn(w)
  const signs=kitSigns(w).filter(p=>p.name==='Brooklyn Bridge')
  assert.equal(signs.length,2)
  for(const p of signs){assert.equal(p.type,'progress');assert.match(p.title,/PHASE 1/);assert.ok(Number.isFinite(p.x+p.z+p.yaw))}
})
test('A straight roadway with no corner on the span still takes the bridge\'s roadway',()=>{
  const w=world(40.7057,-73.9964)
  w.roads=brooklyn(w)
  assert.ok(onKit(w,w.roads[0]),'its two corners lie on the approaches')
  assert.equal(onKit(w,{...w.roads[0],bridge:false}),null)
})
