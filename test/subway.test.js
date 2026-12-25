import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {blocked,prepare} from '../src/world.js'
import {distance,forward,project} from '../src/math.js'
import {Simulation,newProfile} from '../src/simulation.js'
import {activate,closestStation,departures,edge,foot,platformY,requestService,stationCoords} from '../src/metro.js'
import {hasSubway,keepFacing,readSubway} from '../src/subway.js'

const text=readFileSync('maps/nyc-subway.json','utf8'),data=JSON.parse(text)
readSubway(text)
// Real stations over a plain street grid, so the test needs no network.
const lat=40.6925,lon=-73.987
function streets(center={x:0,z:0},half=1500,id='test-brooklyn'){
  const scale=40075016.686*Math.cos(lat*Math.PI/180)/16384,ox=(lon+180)/360*16384,oy=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192
  const roads=[],x0=center.x-half,x1=center.x+half,z0=center.z-half,z1=center.z+half,line=(n,points)=>roads.push({name:'Street '+n,width:n%3?8:10,kind:'tertiary',points})
  const marks=(a,b)=>{const out=[];for(let v=Math.ceil(a/90)*90;v<b;v+=90)out.push(v);return out}
  for(const x of marks(x0,x1))line(x/90,marks(z0,z1).map(z=>({x,z})))
  for(const z of marks(z0,z1))line(1000+z/90,marks(x0,x1).map(x=>({x,z})))
  return prepare({id,name:'Brooklyn',osm:true,lat,lon,projection:{scale,ox,oy},center,limit:{x0,x1,z0,z1},roads,buildings:[],signals:[],lots:[],aisles:[],addresses:[],exitRefs:[],pois:[],towns:[]})
}
const world=streets(),{metro}=world
const inside=metro.stations.filter(s=>Math.max(Math.abs(s.point.x),Math.abs(s.point.z))<1350)
function visit(name){
  const game=new Simulation(world,{...newProfile(),mode:'Walk & drone'}),s=inside.find(x=>x.name===name)
  activate(s,s.entries[0])
  Object.assign(game.player,forward(s.entry,s.yaw,-4),{yaw:s.yaw,wantedYaw:s.yaw,speed:0,deck:0})
  return game
}
function move(game,seconds,z=0,x=0){
  const heading=game.transit?.stop.yaw??game.player.yaw
  for(let i=0;i<Math.round(seconds*60);i++)game.tick(1/60,{x,z,heading})
}
function until(game,done,seconds=60,z=0){
  for(let i=0;i<seconds*60&&!done();i++)move(game,1/60,z)
  const t=game.transit
  assert.ok(done(),JSON.stringify({stop:t?.stop.name,d:t?.d,x:t?.x,phase:t?.train?.phase}))
}
test('The network covers Manhattan and Brooklyn with real lines',()=>{
  assert.ok(data.stations.length>230&&data.lines.length>20)
  for(const l of metro.lines){
    assert.equal(l.segments.length,l.stations.length-1)
    for(const s of l.segments)assert.ok(s.length>150&&s.length<9000&&s.points.length>1,l.name+' '+s.length)
    for(const [i,s] of l.segments.entries())for(const j of [0,1])
      assert.ok(distance(metro.byName.get(l.stations[i+j]).point,s.points.at(j?-1:0))<420,l.name+' '+l.names[i+j])
  }
  const at=(name,...routes)=>assert.ok(metro.stations.some(s=>s.name===name&&routes.every(r=>s.routes.some(l=>l.name===r+' train'))),name)
  at('Times Sq-42 St','1','2','3','7','N','Q','R','W');at('Church Av','2','5');at('Bedford Av','L');at('Atlantic Av-Barclays Ctr','2','D','N','Q')
})
test('Every loaded station has open stairs beside a street',()=>{
  assert.ok(inside.length>8)
  for(const s of inside){
    assert.ok(s.entries.length,s.name)
    for(const e of s.entries){
      assert.equal(blocked(world,forward(e,e.yaw,-2),.3),false,s.name)
      assert.equal(blocked(world,forward(e,e.yaw,3),.3),true)
      for(let d=0;d<7;d++)for(const r of world.streets.near(forward(e,e.yaw,d),20))assert.ok(project(forward(e,e.yaw,d),r.a,r.b).d>r.width/2+1)
    }
    assert.ok(Math.min(...s.spots.map(p=>distance(p,s.entries[0])))<60)
  }
  assert.equal(world.props.filter(p=>p.type==='subwayEntry').length,inside.concat(metro.stations.filter(s=>!inside.includes(s))).reduce((n,s)=>n+s.entries.length,0))
  assert.equal(world.relief,undefined)
})
test('Each stairway leads down and brings you back up to the same corner',()=>{
  const s=inside.find(x=>x.entries.length>2),g=visit(s.name)
  for(const e of s.entries){
    Object.assign(g.player,forward(e,e.yaw,-1.5),{deck:0})
    assert.equal(closestStation(world,g.player),s)
    assert.equal(s.entry,e)
    g.player.yaw=e.yaw
    until(g,()=>g.transit&&!g.transit.stairs,20,1)
    assert.ok(Math.abs(g.player.deck-platformY)<1e-6)
    until(g,()=>!g.transit,20,-1)
    assert.ok(distance(g.player,e)<.6)
    assert.equal(blocked(world,g.player,.27),false)
  }
})
test('A ride into streets that were not loaded ends at a real stairway',()=>{
  const g=visit('Jay St-MetroTech'),events=[]
  g.emit=(k,v)=>events.push([k,v])
  until(g,()=>g.transit&&!g.transit.stairs,20,1)
  const t=g.transit,line=metro.lines.find(l=>l.name==='F train'&&l.stations.includes(t.stop.id))
  requestService(g,departures(t.stop).find(r=>r.line===line&&r.dir===-1))
  until(g,()=>t.trains[0].phase==='open'&&t.trains[0].line===line,45)
  g.interact()
  let hops=0
  // Under the river to Manhattan: well outside the first set of streets.
  while(t.stop.entries.length&&hops++<9){
    until(g,()=>t.run,40)
    until(g,()=>!t.run,300)
  }
  assert.equal(t.stop.entries.length,0,'left the loaded streets')
  const {yaw}=g.player,old=t.stop.yaw,p=t.stop.point
  const next=keepFacing(g,()=>streets({x:Math.round(p.x),z:Math.round(p.z)},900))
  assert.equal(next.metro,metro)
  g.world=next
  assert.ok(t.stop.entries.length)
  if(t.stop.yaw!==old)assert.ok(events.some(e=>e[0]==='metroTurn')&&Math.abs(Math.sin((g.player.yaw-yaw)-(t.stop.yaw-old)))<1e-6)
  if(t.train&&!t.request)g.interact()
  until(g,()=>t.atExit||!t.train&&!t.guide,60)
  assert.ok(t.d<edge(1)&&t.d>foot-10)
  t.x=0;t.d=foot+.5
  until(g,()=>!g.transit,20,-1)
  assert.ok(distance(g.player,t.stop.entry)<.6)
  assert.equal(blocked(next,g.player,.27),false)
  assert.ok(Math.abs(stationCoords(t.stop,g.player).x)<1.2)
})
test('Only New York gets the subway',()=>{
  const place=(lat,lon)=>hasSubway({osm:true,projection:{},lat,lon})
  assert.ok(place(40.75,-73.98)&&place(40.65,-73.95))
  for(const [a,b] of [[41.88,-87.63],[38.89,-77.03],[40.96,-91.55],[39.95,-75.16]])assert.ok(!place(a,b))
})
