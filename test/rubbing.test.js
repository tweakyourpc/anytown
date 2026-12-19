import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readPack,builtins} from '../src/maps.js'
import {prepare,blocked} from '../src/world.js'
import {Simulation,newProfile} from '../src/simulation.js'
import {length,locationOf,nameNear,nameSpot} from '../src/wall.js'
import {importWall} from '../src/inscriptions.js'
import {Coverage,Souvenirs,caption,enough,fileName,keepLimit,random,rubbingKey,seedOf} from '../src/rubbing.js'

const world=prepare(readPack(readFileSync('maps/washington.osmcity').buffer,builtins.washington))
const wall=world.wall
const names=importWall(readFileSync('maps/wall.tsv','utf8'))
const walker=()=>{
  const g=new Simulation(world,{...newProfile(),mode:'Walk & drone'})
  g.names=names
  return g
}
const memory=()=>{
  const data=new Map()
  return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v))}
}

test('Each recorded name sits on its panel face and offers a rubbing at its row',()=>{
  for(const e of names){
    const spot=nameSpot(wall,e),i=parseInt(e.panel),w=length/74
    assert.ok(spot.s>(i-1)*w&&spot.s<i*w,e.panel)
    assert.ok(spot.y<0&&spot.y>-3.09)
    const g=walker(),dest={...locationOf(wall,e),entry:e}
    g.setTarget(dest)
    Object.assign(g.player,dest)
    // F still reads the transcription; the rubbing is offered alongside it.
    assert.equal(g.prompt().kind,'inscription')
    assert.equal(g.rubbing().entry,e)
  }
})
test('Unrouted visitors get the rubbing prompt with the exact stored name',()=>{
  const e=names.find(n=>n.panel==='35W'&&n.row===79)
  const g=walker(),spot=nameSpot(wall,e)
  Object.assign(g.player,spot.arm.point(spot.s,1.2))
  assert.ok(!blocked(world,g.player,.27))
  const prompt=g.prompt()
  assert.equal(prompt.kind,'rubbing')
  assert.equal(prompt.object,e)
  assert.equal(prompt.label,'Make a rubbing · ROBERT F SCHERIDIN')
  const sent=[]
  g.emit=(k,v)=>sent.push([k,v])
  g.interact()
  assert.deepEqual(sent,[['rubbing',e]])
  // No prompt from the far side of the walk, on panels without records or without a roster.
  Object.assign(g.player,spot.arm.point(spot.s,3))
  assert.equal(g.rubbing(),null)
  Object.assign(g.player,spot.arm.point(50*length/74,1.2))
  assert.equal(g.rubbing(),null)
  g.names=null
  Object.assign(g.player,spot.arm.point(spot.s,1.2))
  assert.equal(g.rubbing(),null)
  assert.equal(nameNear(null,names,g.player),null)
})
test('A neighbouring slot can be chosen, and the routed name wins a tie',()=>{
  const row=names.filter(n=>n.panel==='1E'&&n.row===1)
  const spots=row.map(e=>nameSpot(wall,e))
  for(const spot of spots)assert.equal(nameNear(wall,names,spot.arm.point(spot.s,1),null).entry,spot.entry)
  const middle=spots[2]
  assert.equal(nameNear(wall,names,middle.arm.point(middle.s,1),row[3]).entry,row[3])
})
test('A short rub is enough and the grid never overflows',()=>{
  const cov=new Coverage(30,12,{x0:.2,x1:.8,y0:.4,y1:.6})
  assert.equal(cov.fraction(),0)
  cov.stroke({x:.2,y:.5},{x:.35,y:.5},.12)
  assert.ok(!enough(cov))
  cov.stroke({x:.35,y:.45},{x:.55,y:.55},.12)
  assert.ok(enough(cov),'about half the name band')
  cov.stroke({x:-2,y:-2},{x:3,y:3},.5)
  assert.ok(cov.fraction(false)<=1)
  assert.equal(cov.cells.length,360)
  const travel=new Coverage()
  for(let i=0;i<4;i++)travel.stroke({x:.1,y:.1},{x:.5,y:.1},.05)
  assert.ok(enough(travel),'distance alone also completes')
  travel.reset()
  assert.equal(travel.missing().length,360)
})
test('Captions, file names and grain are plain, safe and repeatable',()=>{
  const e=names.find(n=>n.panel==='28W'&&n.row===6)
  const date=new Date('2026-12-18T15:00:00Z')
  assert.deepEqual(caption(e,date,'en-US'),['Vietnam Veterans Memorial · Washington, DC','Panel 28W, Row 6 · December 18, 2026'])
  assert.match(caption(e,date,'not a locale!')[1],/^Panel 28W, Row 6 · /)
  assert.equal(fileName(e),'rubbing-charles-f-white-28w-row-6.png')
  assert.equal(fileName({...e,name:'<img src=x onerror=alert(1)>/../'}),'rubbing-img-src-x-onerror-alert-1-28w-row-6.png')
  assert.equal(fileName({...e,name:'……'}),'rubbing-name-28w-row-6.png')
  const a=random(seedOf(e.name)),b=random(seedOf(e.name))
  for(let i=0;i<5;i++){const v=a();assert.equal(v,b());assert.ok(v>=0&&v<1)}
})
test('Souvenirs keep only Wall entries, survive broken storage and stay small',()=>{
  const store=memory(),[first,second]=names
  const kept=new Souvenirs(store,names)
  assert.deepEqual(kept.list,[])
  assert.equal(kept.keep(first,new Date('2026-12-01')),true)
  assert.equal(kept.keep(second,new Date('2026-12-02')),true)
  assert.equal(kept.keep(first,new Date('2026-12-03')),true)
  const again=new Souvenirs(store,names)
  assert.deepEqual(again.list.map(r=>[r.entry,r.date.toISOString().slice(0,10)]),[[first,'2026-12-03'],[second,'2026-12-02']])
  // Tampered or foreign records are dropped rather than shown.
  const saved=JSON.parse(store.getItem(rubbingKey))
  saved.push({panel:'9E',row:1,slot:1,name:'<script>alert(1)</script>',date:'2026-12-04T00:00:00Z'},
    {...saved[0],name:saved[0].name+' X'},{...saved[1],date:'never'},null,7)
  store.setItem(rubbingKey,JSON.stringify(saved))
  assert.equal(new Souvenirs(store,names).list.length,2)
  for(const text of ['{','"text"','{"a":1}'])store.setItem(rubbingKey,text)
  assert.deepEqual(new Souvenirs(store,names).list,[])
  const broken={getItem(){throw Error('denied')},setItem(){throw Error('quota')}}
  const session=new Souvenirs(broken,names)
  assert.equal(session.keep(first,new Date()),false)
  assert.equal(session.list.length,1,'kept for this visit')
  assert.equal(new Souvenirs(null,names).keep(first,new Date()),false)
  const many=new Souvenirs(memory(),names)
  for(const e of [...names,...names])many.keep(e,new Date())
  assert.equal(many.list.length,Math.min(keepLimit,names.length))
})
