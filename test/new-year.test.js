import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshBasicMaterial,Scene} from 'three'
import {prepare,blocked} from '../src/world.js'
import {distance} from '../src/math.js'
import {Streets,clockStep,closures,countdown,encore,gathering,newYear,showtime} from '../src/new-year.js'
import {Throng} from '../src/throng.js'
import {Fireworks,aloft,program} from '../src/fireworks.js'
import {ballHeight,signYear} from '../src/spectaculars.js'
import {CountdownBoard} from '../src/adverts.js'

const at=(y,m,d,h=0,min=0,s=0)=>({ms:Date.UTC(y,m-1,d,h+5,min,s),zoneOffset:-5*3600000})
const box=(x,z,w,d,height)=>({points:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>({x:x+a*w/2,z:z+b*d/2})),height,kind:0,name:'',rise:0})
const road=(name,...points)=>({name,width:9,kind:'secondary',points:points.map(([x,z])=>({x,z}))})
function square(){
  const lat=40.758,lon=-73.9855,scale=40075016.686*Math.cos(lat*Math.PI/180)/16384,ox=(lon+180)/360*16384,oy=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192,buildings=[],yaw=-.5
  for(let v=-220;v<=230;v+=42)for(const [u,w,h] of [[-52,50,60],[48,46,34],[-104,40,130],[98,40,150]]){
    const x=Math.cos(yaw)*u+Math.sin(yaw)*v,z=-Math.sin(yaw)*u+Math.cos(yaw)*v
    if(Math.hypot(x-47,z+128)>26&&Math.hypot(x+89,z-197)>30)buildings.push(box(x,z,w*.7,28,h))
  }
  return prepare({id:'eve',name:'Town',osm:true,lat,lon,projection:{scale,ox,oy},limit:{x0:-700,x1:700,z0:-700,z1:700},buildings,signals:[],lots:[],aisles:[],addresses:[],exitRefs:[],pois:[],
    roads:[road('7th Avenue',[118,-217],[-2.8,3.9],[-43,73],[-122.2,218.8]),road('West 45th Street',[-300,-150],[-2.8,3.9],[300,160]),road('8th Avenue',[-300,-400],[-300,-150],[-300,200]),road('6th Avenue',[300,-200],[300,160],[300,400])]})
}
const world=square(),ts=world.timesSquare
test('The year turns over by the local clock, every year',()=>{
  assert.deepEqual(['left','year','counting','final'].map(k=>newYear(at(2026,12,31,23,59,30))[k]),[30,2027,true,true])
  assert.equal(newYear(at(2027,12,31,23,59,30)).year,2028)
  assert.equal(newYear(at(2027,1,1,0,10)).year,2027)
  assert.ok(newYear(at(2027,1,1,0,10)).party&&!newYear(at(2027,1,1,2)).party)
  assert.ok(newYear(at(2026,12,25)).counting&&!newYear(at(2026,12,20)).counting)
  assert.deepEqual(countdown(6*86400+3*3600+4*60+5),['6','03','04','05'])
})
test('The square fills up on the last afternoon and empties after midnight',()=>{
  const full=[at(2026,12,30,20),at(2026,12,31,11),at(2026,12,31,15),at(2026,12,31,19),at(2027,1,1,0,10),at(2027,1,1,1,30),at(2027,1,1,4)].map(gathering)
  assert.equal(full[0],0);assert.equal(full[1],0);assert.ok(full[2]>.3&&full[2]<.7)
  assert.equal(full[3],1);assert.equal(full[4],1);assert.ok(full[5]>0&&full[5]<.5);assert.equal(full[6],0)
})
test('A fast clock slows down for the big moment and cannot skip it',()=>{
  const g={...at(2026,12,31,20),rate:6000,world,focus:{...ts.centre}},start=g.ms
  let steps=0
  while(newYear(g).left>showtime&&steps++<999)g.ms+=clockStep(g,g.rate/60)*1000
  assert.ok(g.ms>start&&newYear(g).left>showtime-1)
  assert.ok(Math.abs(clockStep(g,100)-1/60)<1e-6)
  assert.equal(clockStep({...g,rate:0},0),0)
  assert.equal(clockStep({...g,focus:{x:9000,z:0}},100),100)
  assert.equal(clockStep({...g,...at(2027,1,1,0,10)},100),100)
})
test('The avenue closes to cars, side streets do not trap them, and it reopens',()=>{
  const shut=closures(world)
  assert.ok(shut.size&&[...shut].some(s=>s.name==='7th Avenue')&&![...shut].some(s=>/[68]th/.test(s.name)))
  const inside=[...shut][0],away=world.segments.find(s=>s.name==='8th Avenue'),car=(id,seg,o={})=>({id,ai:true,edge:{seg},x:seg.a.x,z:seg.a.z,...o})
  const game={...at(2026,12,31,20),world,time:1,cars:[car('a',inside),car('b',away),car('mine',inside,{ai:false,owned:true})]},s=new Streets()
  s.update(game)
  assert.deepEqual(game.cars.map(c=>c.id),['b','mine']);assert.ok(inside.closed)
  Object.assign(game,at(2027,1,1,5));s.update(game)
  assert.equal(game.cars.length,3);assert.ok(!inside.closed)
})
test('Thousands stand in the open, facing the ball, and make room',()=>{
  const t=new Throng(new Scene(),new MeshBasicMaterial()),game={...at(2026,12,31,23,59,55),world,focus:{x:15,z:-40},time:0}
  for(let i=0;i<60;i++){game.time+=.05;t.update(game)}
  assert.ok(t.seats.done&&t.count>4000,String(t.count))
  for(const p of t.seats.list)assert.ok(!blocked(world,p,.3))
  const p=t.seats.list.find(p=>distance(p,ts.centre)<60);game.focus={x:p.x+.1,z:p.z};t.update(game)
  let close=1e9
  for(const m of t.full.flat())for(let i=0;i<m.count;i++)close=Math.min(close,Math.hypot(m.instanceMatrix.array[i*16+12]-game.focus.x,m.instanceMatrix.array[i*16+14]-game.focus.z))
  assert.ok(close>.9,String(close))
  Object.assign(game,at(2027,1,2,12));t.update(game);assert.ok(t.all.every(m=>!m.visible))
})
test('The ball lands at midnight and the fireworks start then',()=>{
  assert.ok(ballHeight(at(2026,12,31,23,59),ts.mast)>ballHeight(at(2026,12,31,23,59,30),ts.mast))
  const list=program();assert.ok(list.length>250&&list.every(s=>s.at>=0&&s.at<encore+2))
  for(let t=1;t<encore;t+=3)assert.ok(aloft(list,t).length>0,'dark at '+t)
  assert.ok(program(true).length<list.length/3)
  const heard=[],f=new Fireworks(new Scene(),{},{boom:(...a)=>heard.push(a)}),game={...at(2026,12,31,23,59,50),world,focus:{...ts.centre},time:0}
  f.update(game);assert.ok(!f.mesh?.visible)
  for(let i=0;i<60;i++){game.ms+=300;f.update(game)}
  assert.ok(f.mesh.visible&&f.confetti.visible&&heard.length>5)
  Object.assign(game,at(2027,1,1,0,20));f.update(game);assert.ok(!f.mesh.visible)
})
test('No sign shows the new year until the ball is down',()=>{
  const said=[],c=new Proxy({},{get:(_,k)=>k==='fillText'||k==='strokeText'?t=>said.push(String(t)):k==='measureText'?()=>({width:40}):()=>new Proxy({},{get:()=>()=>{}}),set:()=>true})
  const before=globalThis.document
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>c})}
  try{
    const board=new CountdownBoard()
    for(const t of [at(2026,12,25),at(2026,12,31,23),at(2026,12,31,23,59,30),at(2026,12,31,23,59,59)])board.draw(newYear(t))
    assert.ok(said.includes('NEW YEAR')&&!said.some(t=>t.includes('2027')),said.join())
    board.draw(newYear(at(2027,1,1,0,0,1)));assert.ok(said.includes('2027'))
    assert.deepEqual([at(2026,12,31,23,59,59),at(2027,1,1,0,0,0)].map(signYear),['2026','2027'])
  }finally{globalThis.document=before}
})
