import test from 'node:test'
import assert from 'node:assert/strict'
import {blocked,prepare} from '../src/world.js'
import {Overture,directory,lookup,merge,tileId} from '../src/overture.js'

const varint=v=>{const out=[];while(v>127){out.push(v%128+128);v=Math.floor(v/128)}return [...out,v]}
const pack=list=>{let id=0;return new Uint8Array([list.length,...list.map(e=>{const d=e.id-id;id=e.id;return d}),...list.map(e=>e.run),...list.map(e=>e.length),...list.map(e=>e.offset+1)].flatMap(varint))}
test('Tiles are numbered along the published curve',()=>{
  assert.deepEqual([[0,0,0],[1,0,0],[1,0,1],[1,1,1],[1,1,0],[2,0,0]].map(a=>tileId(...a)),[0,1,2,3,4,5])
  assert.equal(tileId(12,3423,1763),19078479)
  const seen=new Set();for(let x=0;x<16;x++)for(let y=0;y<16;y++)seen.add(tileId(4,x,y))
  assert.equal(seen.size,256);assert.equal(Math.min(...seen),85);assert.equal(Math.max(...seen),340)
})
test('A building file is read by its index, one small piece at a time',async()=>{
  const id=tileId(14,4432,6902),leaf=pack([{id:id-3,run:2,length:5,offset:0},{id,run:1,length:4,offset:5}]),root=pack([{id:id-9,run:0,length:leaf.length,offset:0}])
  const file=new Uint8Array(17000),view=new DataView(file.buffer),put=(at,v)=>view.setBigUint64(at,BigInt(v),true)
  file.set(Buffer.from('PMTiles'));file[7]=3
  put(8,127);put(16,root.length);file.set(root,127);put(40,16400);file.set(leaf,16400);put(56,16600);file.set([1,2,3,4,5,9,8,7,6],16600)
  const asked=[],list=async()=>'<Prefix>tiles/2026-11-18.0/</Prefix><Prefix>tiles/2026-12-16.0/</Prefix>'
  const o=new Overture(async(key,url,from,length)=>{asked.push(url);return file.slice(from,from+length).buffer},list)
  assert.deepEqual([...await o.tile(4432,6902)],[9,8,7,6])
  assert.equal(await o.tile(100,100),null,'nothing there')
  assert.ok(asked[0].includes('/2026-12-16.0/'),'the newest release')
  assert.equal(asked.length,3,'header, one directory, one tile')
  assert.equal(lookup(directory(leaf),id-1),null)
})
test('A failed start is tried again for the next district',async()=>{
  let down=true;const o=new Overture(async()=>{throw Error('no file')},async()=>{if(down)throw Error('offline');return ''})
  await assert.rejects(o.tile(1,1),/offline/);down=false
  await assert.rejects(o.tile(1,1),/No building release/)
})
test('Only missing buildings are added, and none across a street',()=>{
  const box=(x,z,w=5)=>[{x:x-w,z:z-w},{x:x+w,z:z-w},{x:x+w,z:z+w},{x:x-w,z:z+w}],f=(x,z,known=0,w)=>{const points=box(x,z,w);return {points,box:{x0:x-(w||5),x1:x+(w||5),z0:z-(w||5),z1:z+(w||5),x,z},known,height:known||6}}
  const world={buildings:[{points:box(0,20),height:5,kind:1,plain:true}],roads:[{kind:'minor',points:[{x:-100,z:0},{x:100,z:0}]},{kind:'service',points:[{x:60,z:-50},{x:60,z:50}]}]}
  assert.equal(merge(world,[f(1,21,12),f(30,20),f(31,21),f(40,2),f(60,-20)]),2)
  assert.equal(world.buildings[0].height,12,'a known height replaces the default')
  assert.deepEqual(world.buildings.slice(1).map(b=>b.points[0].x),[25,55])
})
test('A building across a mapped street lets the street through and stays solid beside it',()=>{
  const none=Object.fromEntries('trees signals places towns addresses lots props water parks aisles subways rails exitRefs'.split(' ').map(k=>[k,[]]))
  const hall=[{x:-30,z:92},{x:30,z:92},{x:30,z:108},{x:-30,z:108}]
  const world=prepare({...none,id:'hall',name:'Hall',osm:true,surveyedAll:true,lat:42,lon:-93,limit:{x0:-300,x1:300,z0:-300,z1:300},center:{x:0,z:0},
    roads:[{name:'Airport Road',points:[{x:0,z:-200},{x:0,z:200}],width:8,kind:'minor',oneway:0}],buildings:[{points:hall,height:12,kind:0,name:''}]})
  assert.equal(blocked(world,{x:1.5,z:100},.45),false,'driving through')
  assert.equal(blocked(world,{x:12,z:100},.45),true,'the hall itself')
  assert.equal(world.estimatedHomes,undefined,'no invented homes where all are known')
})
