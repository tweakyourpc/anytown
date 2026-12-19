import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readPack,builtins} from '../src/maps.js'
import {prepare,blocked} from '../src/world.js'
import {Simulation,newProfile} from '../src/simulation.js'
import {baseLocation,baseSpot,ladderFor,length,nameHeight,reach} from '../src/wall.js'
import {importWall} from '../src/inscriptions.js'
import {Mementos,kinds,mementoKey,mementoLimit,visitors} from '../src/mementos.js'
import {NameIndex,fold,placeOf,resultLimit} from '../src/name-search.js'

const world=prepare(readPack(readFileSync('maps/washington.osmcity').buffer,builtins.washington))
const wall=world.wall
const names=importWall(readFileSync('maps/wall.tsv','utf8'))
const memory=()=>{
  const data=new Map()
  return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v))}
}

test('Reach comes from the Wall data: high rows get a short ladder, low rows none',()=>{
  const high=names.filter(e=>ladderFor(wall,e))
  assert.deepEqual([...new Set(high.map(e=>e.panel+'/'+e.row))],['1E/1','5E/10','12W/5'])
  for(const e of names){
    const h=nameHeight(wall,e),l=ladderFor(wall,e)
    assert.equal(!!l,h>reach)
    if(!l)continue
    assert.ok(l.steps>=1&&l.steps<=3)
    assert.ok(h-l.rise<=reach+.3,'standing on it brings the name close')
    assert.ok(!blocked(world,l,.2),'the ladder stands on the open walk')
  }
  assert.equal(ladderFor(wall,names.find(e=>e.panel==='28W'&&e.row===6)),null)
})
test('A memento rests at the foot of the face in front of the player',()=>{
  const [east,west]=wall.arms
  for(const a of wall.arms){
    const spot=baseSpot(wall,a.point(30,1.2))
    assert.equal(spot.side,a.side)
    assert.ok(Math.abs(spot.s-30)<.01)
    const p=baseLocation(wall,spot)
    assert.ok(p.y<0&&Math.abs(a.local(p).d-.2)<1e-6)
  }
  assert.equal(baseSpot(wall,east.point(30,3)),null,'too far from the face')
  assert.equal(baseSpot(wall,west.point(length+4,1)),null,'past the end of the arm')
  assert.equal(baseSpot(null,east.point(30,1)),null)
  const g=new Simulation(world,{...newProfile(),mode:'Walk & drone'})
  g.names=names
  Object.assign(g.player,east.point(30,1.2))
  const prompt=g.prompt()
  assert.equal(prompt.kind,'memento')
  assert.equal(prompt.label,'Leave a memento')
  const sent=[]
  g.emit=(k,v)=>sent.push([k,v])
  g.interact()
  assert.deepEqual(sent,[['memento',{side:'E',s:30}]])
  // A recorded name still takes the prompt first.
  Object.assign(g.player,wall.arms[1].point((35-.5)*length/74,1.2))
  assert.equal(g.prompt().kind,'rubbing')
  assert.equal(g.prompt().object.panel,'35W')
})
test('Mementos keep only the item and place, capped and safe without storage',()=>{
  for(const v of visitors)assert.ok(Object.hasOwn(kinds,v.kind)&&v.s>0&&v.s<length)
  const store=memory(),spot={side:'E',s:30}
  const mine=new Mementos(store,length)
  assert.deepEqual(mine.list,[])
  assert.equal(mine.leave('candle',spot),true)
  assert.equal(mine.leave('letter typed by someone',spot),false)
  assert.equal(mine.leave('flag',{side:'X',s:3}),false)
  assert.equal(mine.leave('flag',{side:'E',s:length+5}),false)
  assert.deepEqual(JSON.parse(store.getItem(mementoKey)),[{side:'E',s:30,kind:'candle'}])
  for(let i=0;i<mementoLimit+5;i++)mine.leave(Object.keys(kinds)[i%4],{side:'W',s:i+1})
  assert.equal(mine.list.length,mementoLimit)
  assert.equal(mine.list.at(-1).s,mementoLimit+5,'the newest stay')
  const again=new Mementos(store,length)
  assert.deepEqual(again.list,mine.list)
  // Extra fields and foreign items are dropped on load.
  store.setItem(mementoKey,JSON.stringify([{side:'E',s:4,kind:'note',text:'<b>hi</b>'},{side:'E',s:4,kind:'balloon'},null,'x']))
  assert.deepEqual(new Mementos(store,length).list,[{side:'E',s:4,kind:'note'}])
  store.setItem(mementoKey,'{not json')
  assert.deepEqual(new Mementos(store,length).list,[])
  const broken={getItem(){throw Error('denied')},setItem(){throw Error('quota')}}
  const visit=new Mementos(broken,length)
  assert.equal(visit.leave('flowers',spot),false)
  assert.equal(visit.list.length,1,'kept for this visit')
  assert.equal(new Mementos(null,length).leave('flowers',spot),false)
})
test('Search folds case, accents and spaces and matches words or a panel',()=>{
  assert.equal(fold('  Róbert   C\tCÓTHRAN '),'robert c cothran')
  assert.equal(fold('ŠČĚŽÅ'),'sceza')
  const index=new NameIndex(names)
  assert.equal(index.keys.length,names.length)
  assert.deepEqual(index.find('  cÓthran ').hits.map(e=>e.panel),['5E','6E'])
  assert.deepEqual(index.find('white charles').hits.map(e=>e.row),[4,6])
  assert.deepEqual(index.find('28w').hits.map(e=>e.name),['CHARLES F WHITE','CHARLES F WHITE'])
  assert.equal(index.find('1e').total,5,'a panel token is exact, not a prefix of 11E')
  assert.deepEqual(index.find('zzzz'),{query:'zzzz',hits:[],total:0})
  assert.deepEqual(index.find('   '),{query:'',hits:[],total:0})
  // Names are returned as the same objects, never rewritten.
  const hit=index.find('scheridin').hits[0]
  assert.equal(hit,names.find(e=>e.name==='ROBERT F SCHERIDIN'))
  assert.equal(placeOf(hit),'Panel 35W · Row 79 · 1st from the left')
  assert.equal(placeOf({panel:'1W',row:124,slot:3}),'Panel 1W · Row 124 · 3rd from the left')
})
test('Results are capped, an empty Wall is handled and odd names stay data',()=>{
  const many=Array.from({length:5000},(_,i)=>({panel:(i%70+1)+'E',row:i%137+1,slot:1,slots:5,name:'JOHN A SMITH '+i}))
  const index=new NameIndex(many)
  const started=performance.now()
  const all=index.find('j')
  assert.ok(performance.now()-started<200)
  assert.equal(all.hits.length,resultLimit)
  assert.equal(all.total,5000)
  assert.equal(index.find('smith 4999').hits.length,1)
  assert.equal(index.find('j',3).hits.length,3)
  const empty=new NameIndex([])
  assert.deepEqual(empty.find('white'),{query:'white',hits:[],total:0})
  const odd=new NameIndex([{panel:'2E',row:1,slot:1,slots:5,name:'<img src=x onerror=alert(1)>'}])
  assert.equal(odd.find('IMG').hits[0].name,'<img src=x onerror=alert(1)>')
  assert.equal(odd.find('.*').total,0,'queries are plain text, not patterns')
})
