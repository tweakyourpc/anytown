import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {prepare} from '../src/world.js'
import {against,reasons,waits,facts,moments,now,onTrack,parse,place,rows} from '../src/placing.js'
import {position} from '../src/geography.js'
import {ports} from '../src/ports.js'
import {km} from '../src/geography.js'

const square=(x0,z0,x1,z1)=>[{x:x0,z:z0},{x:x1,z:z0},{x:x1,z:z1},{x:x0,z:z1}]
const water=(lat,lon,kind='ocean',over={})=>prepare({id:'w'+lat,name:'Water',osm:true,lat,lon,center:{x:0,z:0},limit:{x0:-1600,z0:-1600,x1:1600,z1:1600},
  roads:[{points:[{x:-900,z:-400},{x:-900,z:400}],width:8,kind:'residential',name:'Shore Street'}],
  buildings:[],signals:[],lots:[],aisles:[],rails:[],subways:[],addresses:[],exitRefs:[],pois:[],towns:[],
  wet:{areas:[{kind,ring:square(-700,-1600,1600,1600),holes:[]}],lines:[]},...over})
const kinds=(world,month=7)=>rows.filter(r=>place(world,{...r,most:1},month).length).map(r=>r.id)

test('every line says where it must not be, and uses facts that exist',()=>{
  for(const r of rows){
    assert.ok(r.never.length,r.id+' has no "never"')
    assert.ok(r.must.length,r.id)
    for(const f of [...r.must,...r.never])for(const n of f.name)assert.ok(facts[n],r.id+': '+n)
    for(const f of r.when)for(const n of f.name)assert.ok(moments[n],r.id+': '+n)
    assert.ok(r.most>0&&r.apart>0&&['anchor','moor','loop','stand'].includes(r.style),r.id)
  }
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
})
test('harbors are real points of the country',()=>{
  for(const p of ports)assert.ok(p.lat>18&&p.lat<72&&p.lon<-66&&p.lon>-170,p.name)
})
test('a tug works in a harbor and nowhere else',()=>{
  assert.ok(kinds(water(47.60,-122.36)).includes('tugboat'),'Seattle')
  assert.ok(!kinds(water(70.4,-150)).includes('tugboat'),'the Arctic Ocean')
  assert.deepEqual(kinds(water(27,-88)),['centerconsole'],'warm open sea, far from every port')
  assert.ok(!kinds(water(24.6,-82.9,'ocean',{park:'Dry Tortugas National Park'})).includes('tugboat'))
})
test('cruise ships keep to their ports and months, never to a lake or a park',()=>{
  assert.ok(kinds(water(58.297,-134.405),7).includes('cruiseship'),'Juneau in July')
  assert.ok(!kinds(water(58.297,-134.405),1).includes('cruiseship'),'Juneau in January')
  assert.ok(!kinds(water(47.6,-122.35,'lake'),7).includes('cruiseship'))
})
test('parasails fly over warm beaches by day in light wind',()=>{
  const row=rows.find(r=>r.id==='parasailboat'),noon=Date.UTC(2026,6,10,17)
  assert.ok(kinds(water(27.975,-82.84)).includes('parasailboat'))
  assert.ok(!kinds(water(47.6,-122.35)).includes('parasailboat'))
  const game={ms:noon,zoneOffset:-4*36e5,world:{lat:28,lon:-82.8},conditions:{wind:3,temp:30}}
  assert.ok(now(row,game))
  assert.ok(!now(row,{...game,conditions:{wind:12,temp:30}}))
  assert.ok(!now(row,{...game,ms:noon+10*36e5}))
})
test('everything placed lies on water with room for the hull and keeps its distance',()=>{
  const world=water(40.665,-74.045),items=[]
  for(const r of rows)items.push(...place(world,r,7,items,{wide:3,tall:3,deep:3}))
  assert.ok(items.length>3)
  for(const o of items){
    assert.equal(against(o.row,{world,p:o,at:position(world,o),month:7,tall:3}),null,o.id)
    for(const q of items)if(q!==o&&q.id===o.id)assert.ok(Math.hypot(q.x-o.x,q.z-o.z)>=o.row.apart)
  }
})
test('the same ship lies at the same place for a visitor who comes from the side',()=>{
  const a=water(40.665,-74.045),b=water(40.667,-74.043),row={...rows.find(r=>r.id==='containership'),most:99},at=w=>place(w,row,7).map(o=>position(w,o))
  const [p,q]=[at(a),at(b)]
  assert.ok(p.some(s=>q.some(t=>km(s,t)<.01)))
  const [ship]=place(a,{...row,most:1},7),again=place(a,{...row,most:1},7,[],undefined,undefined,[{x:ship.x,z:ship.z,luck:ship.luck}])
  assert.deepEqual([again[0].x,again[0].z,again[0].yaw],[ship.x,ship.z,ship.yaw],'a ship in view stays when the map moves along')
})
test('a missing model names the condition that keeps it away, with the value it measured',()=>{
  const row=id=>rows.find(r=>r.id===id),why={}
  place(water(47.25,-122.8),row('tugboat'),7,[],undefined,why)
  assert.match(reasons(why)[0],/^tugboat\.must\.cargo: closest \d+(\.\d)?, needs < 6 \(\d+ spots\)$/)
  const park={}
  place(water(27.975,-82.84,'ocean',{park:'Some Park'}),row('harborferry'),7,[],undefined,park)
  assert.ok(reasons(park).some(r=>r.startsWith('harborferry.never.park: needs no park')))
  const wind=waits(row('parasailboat'),{ms:Date.UTC(2026,6,10,17),zoneOffset:-4*36e5,world:{lat:28,lon:-82.8},conditions:{wind:12,temp:30}})
  assert.equal(wind.rule,'parasailboat.when.wind')
  assert.equal(wind.got,12)
})
test('a track closes, and the bow points where it goes',()=>{
  const o={x:5,z:9,yaw:.7,long:200,turn:40},all=2*(200+Math.PI*40)
  for(let s=0;s<all;s+=7){
    const p=onTrack(o,s),q=onTrack(o,s+.01),yaw=Math.atan2(q.x-p.x,q.z-p.z)
    assert.ok(Math.cos(yaw-p.yaw)>.999,'at '+s)
  }
  assert.ok(Math.hypot(onTrack(o,0).x-onTrack(o,all).x,onTrack(o,0).z-onTrack(o,all).z)<1e-6)
})
test('the table reads comparisons, choices and what is towed',()=>{
  const [r]=parse('x|water|sea/lake, room>20|park|wind<9|2, 50|loop 100x20 at 5 + kite@30,12|1')
  assert.deepEqual(r.must[0].name,['sea','lake'])
  assert.equal(r.must[1].value,20)
  assert.equal(r.pace,5)
  assert.deepEqual(r.tow,{id:'kite',behind:30,up:12})
  assert.ok(readFileSync(new URL('../src/placing-table.js',import.meta.url),'utf8').includes('never  one of these'))
})
