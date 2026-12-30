import test from 'node:test'
import assert from 'node:assert/strict'
import {feet,figure,liberty,tall} from '../src/liberty.js'
import {star} from '../src/liberty-pedestal.js'
import {Batch} from '../src/mesh.js'

// The figures of the National Park Service, within 2 %.
const near=(is,should,what)=>assert.ok(Math.abs(is/should-1)<.02,`${what}: ${is.toFixed(2)} m instead of ${should} m`)
const span=(x,z,y0,y1)=>{let lo=null,hi=null;for(let y=y0;y<=y1;y+=.01)if(figure(x,y,z)<0){lo??=y;hi=y}return [lo,hi]}

test('the Statue of Liberty has her published size',()=>{
  const b=new Batch();liberty.build(b.at(),b.at())
  let top=0;for(let i=1;i<b.pos.length;i+=3)top=Math.max(top,b.pos[i])
  near(top,92.99,'ground to torch');near(top-feet,46.05,'heel to torch');assert.equal(tall,46.05)
  const head=span(0,-.1,31,35);near(head[1],33.86,'heel to the top of the head')
  assert.ok(b.pos.every(Number.isFinite)&&b.norm.every(Number.isFinite))
})
test('she raises her right arm and looks at the ships that come in',()=>{
  assert.ok(figure(-4.8,36,.6)<0&&figure(4.8,36,.6)>0)
  const deg=liberty.yaw*180/Math.PI,bearing=180-deg
  assert.ok(bearing>140&&bearing<152,'she faces southeast')
  assert.equal(star.length,23)
})
