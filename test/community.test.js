import test from 'node:test'
import assert from 'node:assert/strict'
import {Bulletin,Features,LIGHTS,STOP,cacheInterval,communityURL,issueLink,shareURL,validSnapshot,workshopLink} from '../src/community.js'
import {catalog,ranked,updateBoards} from '../src/workshop.js'
import {prepare} from '../src/world.js'
import {countryside} from '../src/county.js'
import {Simulation,newProfile} from '../src/simulation.js'

const skus=new Set(catalog.map(c=>c.sku))
const now=Date.UTC(2026,11,1)
const deployed='https://tweakyourpc.github.io/anytown/'
const fixture={version:1,revision:1234,releases:[STOP],announcements:[{title:'Test',text:'Fixture only.'}],
  feedback:{'AT-EX-001':{issue:37,votes:18}}}
const response=data=>async()=>Response.json(data)
function setup(store=new Map()){
  const gate=new Features(),board=new Bulletin(gate)
  board.load(catalog,{getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)},now+cacheInterval*5)
  return {gate,board,store}
}

test('Released models, local calendar, permanent releases and developer overrides are independent of votes',()=>{
  const f=new Features()
  for(const name of ['holiday-inflatables','silver-marigold','gold-marigold','platinum-marigold'])assert.ok(f.available(name,150))
  for(const t of [22,23,24,25,230])assert.equal(f.available(LIGHTS,t),t===23||t===24)
  f.developer=true
  assert.ok(f.available(STOP))
  assert.ok(!f.available('unknown',24))
  f.developer=false
  f.start(STOP,10);f.release([STOP,'unknown'])
  assert.equal(f.demos.size,0)
  assert.ok(f.available(STOP))
  assert.ok(!f.available(LIGHTS))
  assert.ok(!f.available('unknown'))
})

test('Trials count real play seconds, pause, resume, expire independently and can repeat',()=>{
  const f=new Features()
  f.start(LIGHTS,0)
  f.advance(20,16)
  f.start(STOP,16)
  f.advance(600,17,true,false)
  f.advance(600,18,false,true)
  f.advance(-1,18)
  f.advance(NaN,18)
  f.advance(279.99,19)
  assert.ok(f.available(LIGHTS,19))
  f.advance(.02,20)
  assert.ok(!f.available(LIGHTS,20))
  assert.ok(f.available(STOP,20))
  f.start(LIGHTS,22)
  assert.equal(f.demos.get(LIGHTS),300)
  f.advance(1800,23)
  assert.equal(f.demos.size,0)
  assert.ok(f.available(LIGHTS,23))
  f.start(LIGHTS,24)
  assert.equal(f.demos.size,0)
  assert.ok(f.available(LIGHTS,24))
  assert.ok(!f.available(LIGHTS,25))
})

test('The single-file fallback works offline and never polls a file path',async()=>{
  const {board}=setup()
  let requests=0
  assert.equal(communityURL('file:///game.html'),undefined)
  assert.equal(communityURL(deployed+'index.html?foo=42#loc'),deployed+'community.json')
  assert.equal(communityURL(deployed.slice(0,-1)),deployed+'community.json')
  assert.equal(await board.refresh('file:///game.html',now,()=>requests++),false)
  assert.equal(requests,0)
  assert.ok(validSnapshot(board.snapshot,skus))
  assert.equal(board.label,'Bundled')
  assert.equal(ranked().find(c=>c.sku==='AT-EX-001').votes,board.snapshot.feedback['AT-EX-001']?.votes??null)
  assert.ok(issueLink('AT-EX-001').startsWith('https://github.com/tweakyourpc/anytown/issues'))
})

test('Invalid or oversized announcements, field types, revisions, SKU and release keys are rejected',()=>{
  assert.ok(validSnapshot(fixture,skus))
  const a={...fixture.announcements[0]}
  for(const bad of [null,{},[],{version:2},{revision:0},{revision:'1'},{revision:1.5},{revision:1e30},{releases:null},
    {releases:['other']},{releases:[LIGHTS,LIGHTS]},{announcements:[null]},{announcements:[{...a,text:'<img>'}]},
    {announcements:[{...a,title:'  '}]},{announcements:[{...a,text:'x'.repeat(109)}]},{announcements:Array(9).fill(a)},
    {feedback:[]},{feedback:{unknown:{issue:2}}},{feedback:{'AT-EX-001':{issue:0}}},{feedback:{'AT-EX-001':{issue:'1'}}},
    {feedback:{'AT-EX-001':{issue:1,votes:-1}}},{feedback:{'AT-EX-001':{issue:1,votes:'22'}}}]){
    const input=bad&&Object.keys(bad).length?{...fixture,...bad}:bad
    assert.ok(!validSnapshot(input,skus),JSON.stringify(bad))
  }
})

test('Pages bulletin refresh is nonblocking, cached six hours and never revokes reviewed releases',async()=>{
  const {board,store,gate}=setup()
  let count=0,resolve
  const responsePromise=new Promise(done=>{resolve=done})
  const pending=board.refresh(deployed,now,(url,opts)=>{
    assert.equal(url,deployed+'community.json')
    assert.equal(opts.redirect,'error')
    assert.equal(opts.referrerPolicy,'no-referrer')
    count++
    return responsePromise
  })
  assert.equal(board.source,'Bundled')
  assert.equal(await board.refresh(deployed,now,()=>count++),false)
  resolve(Response.json(fixture))
  assert.ok(await pending)
  assert.equal(board.source,'Current')
  assert.ok(gate.available(STOP))
  assert.ok(!gate.available(LIGHTS,14))
  assert.equal(await board.refresh(deployed,now+cacheInterval-1,()=>count++),false)
  assert.equal(count,1)
  const cached=setup(store)
  assert.equal(cached.board.source,'Cached')
  assert.deepEqual(cached.board.snapshot,fixture)
  assert.ok(await cached.board.refresh(deployed,now+cacheInterval,response({...fixture,revision:1235,releases:[],feedback:{}})))
  assert.ok(cached.gate.available(STOP))
  assert.ok(setup(store).gate.available(STOP))
  assert.ok(!cached.gate.available(LIGHTS,2))
})

test('Failures, stale responses and blocked storage leave the last valid bulletin usable',async()=>{
  const {board,store}=setup()
  assert.ok(await board.refresh(deployed,now,response(fixture)))
  for(const request of [async()=>{throw Error('offline')},async()=>new Response('',{status:404}),async()=>new Response('!'),
    async()=>new Response(' '.repeat(33000)),response({...fixture,revision:1233}),response({...fixture,releases:[null]})]){
    const cached=setup(store)
    assert.equal(await cached.board.refresh(deployed,now+cacheInterval,request),false)
    assert.match(cached.board.label,/Cached.*unavailable/)
    assert.deepEqual(cached.board.snapshot,fixture)
    assert.ok(cached.gate.available(STOP))
  }
  for(const broken of ['{',null,'{"snapshot":{"version":1}}']){
    const b=new Bulletin(new Features())
    b.load(catalog,{getItem(){return broken},setItem(){throw Error('quota')}})
    assert.equal(b.label,'Bundled')
    assert.ok(await b.refresh(deployed,now,response(fixture)))
    assert.deepEqual(b.snapshot,fixture)
  }
})

test('Product links carry just a known SKU and unknown links do not start a visit',()=>{
  const parse=query=>workshopLink(new URLSearchParams(query),catalog)
  for(const item of catalog){
    const url=new URL(shareURL({...item,lat:45,save:'private'}))
    assert.equal(url.href,deployed+'?sku='+item.sku)
    assert.deepEqual(parse(url.search),{sku:item.sku})
  }
  assert.deepEqual(parse('preview=holiday-inflatables'),{preview:'holiday-inflatables'})
  assert.deepEqual(parse('workshop=1'),{workshop:'1'})
  assert.deepEqual(parse('event=anytown-lights'),{event:LIGHTS})
  for(const query of ['sku=AT-XX-000','event=invalid','preview=random','workshop=yes','sku=<script>'])assert.equal(parse(query),undefined)
})

test('Supercenter SKUs, in-person inspection, the three showroom cars and older saves still work',()=>{
  const profile={...newProfile(),harvest:46,unlocked:['first'],flags:{coffee:true},surveys:5}
  const before=structuredClone(profile)
  const w=prepare(countryside()),g=new Simulation(w,profile)
  assert.equal(skus.size,catalog.length)
  for(const sku of skus){
    assert.match(sku,/^AT-[A-Z]{2}-\d{3}$/)
    assert.ok(w.products.some(p=>p.sku===sku),sku)
  }
  assert.equal(w.exhibits.length,8)
  for(const item of w.exhibits.concat({sku:'AT-EX-001'})){
    const p=w.products.find(p=>p.sku===item.sku)
    Object.assign(g.player,{x:p.x,z:p.z})
    assert.equal(g.prompt().object.sku,item.sku)
  }
  const cars=g.cars.filter(c=>c.unlock)
  assert.equal(cars.length,3)
  for(const car of cars){
    g.enter(car)
    assert.equal(g.vehicle,car)
    g.leave()
    assert.equal(g.vehicle,null)
  }
  g.setDate('2026-12-24');g.setHour(12)
  assert.equal(g.dateText,'2026-12-24')
  assert.equal(g.timeText,'12:00 PM')
  assert.deepEqual(profile,before)
})

test('Unchanged bulletin content does not schedule an atlas redraw every frame',()=>{
  const calls=[]
  const atlas={items:new Map(),repaint:key=>calls.push(key)}
  updateBoards(atlas,0);updateBoards(atlas,1);updateBoards(atlas,17.9)
  assert.deepEqual(calls,['news','wanted','approach'])
  updateBoards(atlas,18)
  assert.equal(calls.length,6)
})
