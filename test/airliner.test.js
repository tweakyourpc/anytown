import test from 'node:test'
import assert from 'node:assert/strict'
import {airlineFor,bodyAt,kinds,liveries,lookOf,planeGeometry} from '../src/airliner.js'
import {placed} from '../src/aircraft.js'
import {plants} from '../src/farm.js'
import {Batch,K} from '../src/mesh.js'
import {hash} from '../src/math.js'

test('Planes have their real size, blunt noses and faces that look outward',()=>{
  for(const [kind,k] of Object.entries(kinds)){
    const g=planeGeometry(kind);g.computeBoundingBox()
    const {min,max}=g.boundingBox,p=g.attributes.position.array,n=g.attributes.normal.array
    assert.ok(Math.abs(max.z-min.z-k.long)<k.long*.06,kind+' length')
    assert.ok(Math.abs(max.x-min.x-k.span)<k.span*.07,kind+' span')
    assert.ok(p.every(Number.isFinite)&&n.every(Number.isFinite),kind)
    // A tenth of the body's width behind the tip the nose is already a third as wide as the body.
    assert.ok(bodyAt(kind,k.wide*.1).r>k.wide*.5*.33,kind+' nose')
    let wrong=0
    for(let i=0;i<p.length;i+=9){
      const u=[0,1,2].map(a=>p[i+3+a]-p[i+a]),v=[0,1,2].map(a=>p[i+6+a]-p[i+a]),c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
      if(c[0]*(n[i]+n[i+3]+n[i+6])+c[1]*(n[i+1]+n[i+4]+n[i+7])+c[2]*(n[i+2]+n[i+5]+n[i+8])<-1e-6)wrong++
    }
    assert.equal(wrong,0,kind+' faces')
  }
})
test('A plane shrinks with distance and never comes nearer than what hides it',()=>{
  const seen=d=>{const {near,scale}=placed(d,1600,36);return 36*scale/(d*near)}
  assert.deepEqual(placed(900,1600,36),{near:1,scale:1})
  for(const d of [2000,5000,12000,30000])assert.ok(Math.abs(seen(d)-36/d)<1e-9,'true size at '+d)
  assert.ok(seen(4000)<seen(2000)&&seen(2000)<seen(1000))
  // Whatever is drawn at its place in the scene lies in front of a plane beyond it.
  assert.ok(5000*placed(5000,1600,36).near>1480)
  assert.ok(seen(90000)>=.001,'a dot stays')
})
test('Airlines and kinds follow from flight number and type',()=>{
  assert.deepEqual(lookOf({name:'SWA1234',type:'B738',speed:200},hash),{kind:'narrow',paint:'southwest'})
  assert.deepEqual(lookOf({name:'UPS905',type:'B763',speed:200},hash),{kind:'wide',paint:'ups'})
  assert.equal(lookOf({name:'SKW3301',type:'E75L',speed:200},hash).kind,'regional')
  assert.equal(lookOf({name:'N172SP',type:'C172',speed:50},hash).kind,'small')
  assert.equal(lookOf({name:'N500GS',type:'C68A',speed:200},hash).kind,'business')
  for(let n=0;n<30;n++){
    assert.ok(liveries.includes(airlineFor('Tampa to Denver',n,'Airliner')))
    assert.ok(!['southwest','frontier','allegiant','jetblue'].includes(airlineFor('Los Angeles to Orlando',n,'Wide-body jet')))
    assert.notEqual(airlineFor('Tampa to Atlanta',n,'Airliner'),'british')
  }
})
test('Cut corn stalks stand still in the wind, standing corn moves',()=>{
  const kindsOf=shape=>{const b=new Batch();plants[shape](b,'#b3a07a');const a=b.geometry().attributes.pigment;return new Set(Array.from({length:a.count},(_,i)=>Math.round(a.getW(i)*(a.normalized||a.getW(i)<=1?255:1))))}
  assert.deepEqual([...kindsOf('stub')],[K.bark])
  assert.ok(kindsOf('corn').has(K.crop))
})
