import test from 'node:test'
import assert from 'node:assert/strict'
import {Batch} from '../src/mesh.js'
import {drawProp} from '../src/props.js'
import {whiteHouse,whiteHouseDimensions} from '../src/whitehouse.js'

const atlas={write(){},tile(){},window(){}}
const coord=(b,axis)=>b.pos.filter((_,i)=>i%3===axis)

test('White House generator: measured, deterministic, cheaper with distance',()=>{
  assert.ok(Math.abs(whiteHouseDimensions.length-51.2064)<.001)
  assert.ok(Math.abs(whiteHouseDimensions.parapetNorth-15.3416)<.001)
  let previous=Infinity
  for(const lod of [0,1,2]){
    const batch=new Batch(),repeat=new Batch()
    whiteHouse(batch.at(),null,atlas,lod,{grounds:false})
    whiteHouse(repeat.at(),null,atlas,lod,{grounds:false})
    assert.deepEqual(batch,repeat)
    assert.ok(batch.pos.every(Number.isFinite))
    const triangles=batch.indices.length/3
    assert.ok(triangles>0&&triangles<previous,triangles)
    previous=triangles
    // Residence + terraces only in play: no 240 m grounds extents.
    assert.ok(Math.max(...coord(batch,0))<=52&&Math.min(...coord(batch,0))>=-63.4)
    assert.ok(Math.max(...coord(batch,2))<=26.5&&Math.min(...coord(batch,2))>=-30.5)
    assert.ok(Math.max(...coord(batch,1))>18&&Math.max(...coord(batch,1))<20.5)
    // The main volume's north/south walls exist (regression: walls were
    // accidentally omitted, leaving floating windows and porticoes).
    let walls=0
    for(let i=0;i<batch.indices.length;i+=3){
      const ids=batch.indices.slice(i,i+3).map(id=>[batch.pos[id*3],batch.pos[id*3+1],batch.pos[id*3+2]])
      const cz=ids.reduce((s,p)=>s+p[2],0)/3
      if(Math.abs(Math.abs(cz)-whiteHouseDimensions.depth/2)>.2)continue
      const [a,c,d]=ids,u=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]]
      const area=.5*Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
      if(area>300)walls++
    }
    assert.ok(walls>=4,'main wall faces '+walls)
  }
})

test('White House prop mirrors the studio model into DC axes',()=>{
  for(const lod of [0,1,2]){
    const batch=new Batch()
    drawProp(batch,{type:'whitehouse',x:100,z:-200,yaw:0,name:'White House'},atlas,lod)
    assert.ok(batch.indices.length>0)
    assert.ok(batch.pos.every(Number.isFinite))
    const xs=coord(batch,0).map(v=>v-100),zs=coord(batch,2).map(v=>v+200)
    // North portico (studio +Z) lands at game -Z; south bow at game +Z.
    assert.ok(zs.some(z=>z<-19),lod)
    assert.ok(zs.some(z=>z>19),lod)
    // West Wing hint stays south-west in game axes.
    assert.ok(xs.some((x,i)=>x<-55&&zs[i]>1&&zs[i]<24),lod)
  }
})
