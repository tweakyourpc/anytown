import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {blocked,prepare,route} from '../src/world.js'
import {countryside} from '../src/county.js'
import {Simulation,newProfile} from '../src/simulation.js'
import {readPack} from '../src/maps.js'
import {sunAt,moonAt,skyAt,identifySky} from '../src/sky.js'
import {distance} from '../src/math.js'

test('Repeatable county and reachable story stops',()=>{
  assert.deepEqual(countryside(),countryside())
  const w=prepare(countryside())
  for(const p of w.places)assert.ok(route(w,w.spawn,p).length,p.name)
})
test("Dale's gas pylon is off Main Street and faces along it",()=>{
  const w=prepare(countryside())
  const pylon=w.props.find(p=>p.type==='pylon'&&Math.abs(p.x-29)<3)
  assert.ok(pylon,'pylon placed')
  // Main Street is 10.4 m wide centred on z=0: the sign must clear it.
  assert.ok(Math.abs(pylon.z)>5.2+1.9,pylon.z)
  // Faces must look east/west along traffic, not across the street.
  assert.ok(Math.abs(Math.abs(pylon.yaw)-Math.PI/2)<.01,pylon.yaw)
})
test("Dale's pumps are not blocked by parked rides",()=>{
  const w=prepare(countryside())
  // Canopy footprint at Dale's: centre (37,9), 13 x 6 m.
  const blocking=w.rides.filter(r=>r.x>29&&r.x<45&&r.z>5&&r.z<13)
  assert.deepEqual(blocking.map(r=>r.type),[])
})
test('Country car, drive, exit, farm navigation and manual override',()=>{
  const g=new Simulation(prepare(countryside()))
  Object.assign(g.player,{x:g.cars[0].x+2,z:g.cars[0].z})
  g.interact()
  assert.equal(g.vehicle.id,'mazda')
  for(let i=0;i<60;i++)g.tick(1/60,{z:1})
  assert.ok(g.vehicle.speed>3)
  for(let i=0;i<60;i++)g.tick(1/60,{brake:true})
  g.leave();assert.equal(g.vehicle,null)
  g.enter(g.cars[0])
  g.setTarget(g.destinations().find(p=>p.name==='Anytown Farm'))
  assert.equal(g.startTrip(),'')
  g.tick(1/60,{x:1})
  assert.equal(g.autopilot,false)
  g.startTrip()
  const end=g.path.at(-1),path=g.path
  for(let i=0;i<4500&&g.autopilot;i++){
    g.tick(1/60)
    if(i%30||g.vehicle.speed<3||g.lanes.leg<1||path.some(q=>distance(q,g.body)<9))continue
    // Once pulled out, stay on the right of the centerline, never straddling it.
    let best=null
    for(let k=1;k<path.length;k++){const f=project(g.body,path[k-1],path[k]);if(!best||f.d<best.d)best={...f,yaw:Math.atan2(path[k].x-path[k-1].x,path[k].z-path[k-1].z)}}
    const right=-((g.body.x-best.x)*Math.cos(best.yaw)-(g.body.z-best.z)*Math.sin(best.yaw))
    assert.ok(right>.5&&right<2.4,'lane offset '+right.toFixed(2))
  }
  assert.equal(g.autopilot,false)
  assert.ok(distance(g.body,end)<3.2,'arrived '+distance(g.body,end))
})
test('Native OSM 2 and 4 and damaged data',()=>{
  // Three sheds in Washington stand in freeway lanes and are left out.
  for(const [file,n] of [['maps/tipton.osmcity',1339],['maps/washington.osmcity',9038]]){
    const a=readFileSync(file).buffer
    const w=prepare(readPack(a,{id:file}))
    assert.equal(w.buildings.filter(b=>!b.estimated).length,n)
    assert.ok(w.spawn)
    assert.throws(()=>readPack(a.slice(0,150)))
  }
})
test('Native real sky checks',()=>{
  assert.ok(Math.abs(sunAt(1795712400000,40.70544,-74.00142).alt-24)<8)
  assert.ok(moonAt(1712599200000,40.7,-74).phase<.01)
  assert.ok(moonAt(1711350000000,40.7,-74).phase>.99)
})

import {km,stations,position,search,placeCode,decodePlace,formatLatLon} from '../src/geography.js'
import {conversation,impacts} from '../src/encounters.js'
import {voiceSettings} from '../src/sound.js'

test('Coordinate lookup and a moving station radius use the game location',async()=>{
  const [here]=await search('0, 0')
  const world={projection:{scale:40075016.686/16384,ox:8192,oy:8192}}
  const east=position(world,{x:45000,z:0})
  assert.ok(Math.abs(km(east,here)-45)<.1)
  const tower=(name,url,lon)=>({geo_lat:0,geo_long:lon,name,url})
  const rows=[tower('Far','https://far.test',.4),tower('Near','https://near.test',.1),tower('Clone','https://near.test',.1),tower('HTTP','http://insecure.test',0)]
  assert.deepEqual(stations(rows,here,50).map(p=>p.name),['Near','Far'])
  assert.deepEqual(stations(rows,east,25).map(p=>p.name),['Far'])
  await assert.rejects(search('91,0'))
})
test('Speaker voice selection is stable and can be tuned independently',()=>{
  const voices=[{lang:'fr-FR',name:'Test'},{lang:'en-US',name:'English'}]
  const walt=voiceSettings('Marv',voices)
  assert.equal(walt.voice,voices[1])
  assert.deepEqual(walt,voiceSettings('Marv',voices))
  assert.ok(walt.pitch<voiceSettings('June',voices).pitch)
  assert.ok(walt.pitch<voiceSettings('Marv',voices,1.2).pitch)
})
test('Replies change trust and unlock errands',()=>{
  const g=new Simulation(prepare(countryside()))
  const p=g.people.find(p=>!p.vendor&&p.kind==='easy')
  const choices=()=>conversation(g,p,'Howdy.').choices
  choices().find(c=>c.label.startsWith('Excuse me')).run()
  assert.ok(!choices().some(c=>c.label.startsWith('I’ll take')))
  choices()[0].run()
  assert.equal(g.profile.money,undefined)
  choices()[0].run()
  assert.equal(g.job.kind,'errand')
  const {x,z}=g.job.stop
  Object.assign(g.player,{x,z})
  g.tick(1/60)
  assert.equal(g.profile.money,undefined)
  assert.equal(g.profile.fares,undefined)
  assert.equal(g.job,null)
  assert.match(choices()[0].label,/take it/)
})

test('Fork sim has no parole systems: no heat, crimes, pulses or arrests',()=>{
  const g=new Simulation(prepare(countryside())),v=g.cars[0]
  assert.equal(g.heat,undefined)
  assert.equal(typeof g.crime,'undefined')
  assert.equal(typeof g.police,'undefined')
  assert.equal(typeof g.ticket,'undefined')
  g.enter(v)
  assert.equal(g.vehicle,v)
  assert.equal(g.profile.money,undefined,'there is no money to steal with')
  assert.equal(g.profile.arrests,undefined)
})

test('Hitting someone slows the car for a moment, aid restores health',()=>{
  const g=new Simulation(prepare(countryside())),p=g.people[2]
  Object.assign(p,{x:g.player.x,z:g.player.z,health:.4,stun:0})
  conversation(g,p,'').choices[0].run()
  assert.equal(p.health,1)
  assert.equal(g.profile.money,undefined)
  g.enter(g.cars[0])
  Object.assign(p,{x:g.body.x,z:g.body.z})
  g.body.speed=11
  impacts(g,1/60)
  assert.ok(p.health<1&&g.body.speed<11)
})

import {connect} from '../src/junctions.js'
test('Map tiles connect crossings and quantized T junctions, preserving overpasses',()=>{
  const roads=[
    {points:[{x:-20,z:0},{x:20,z:0}]},
    {points:[{x:0,z:-20},{x:0,z:20}]},
    {points:[{x:10,z:10},{x:10,z:.4}]},
    {points:[{x:-10,z:-10},{x:-10,z:10}],layer:1}
  ]
  connect(roads)
  assert.equal(roads[0].points.length,4)
  assert.equal(roads[0].points[1],roads[1].points[1])
  assert.equal(roads[0].points[2],roads[2].points[1])
  assert.equal(roads[3].points.length,2)
})

import {gait} from '../src/people.js'
import {guidance,rearView,startSurvey,capture,locatorLines,buildingAtPoint,buildingAlongRay} from '../src/instruments.js'
import {mapPoint} from '../src/geography.js'
import {observations} from '../src/aircraft.js'
import {wikiKey} from '../src/wiki.js'
test('One sole stays on the ground throughout each stride',()=>{
  for(const speed of [0,1.2,2.47,5.65])for(let n=0;n<128;n++){
    const pose=gait(n*Math.PI/64,speed)
    const soles=[1,-1].map(side=>{
      const {thigh,knee,foot}=pose.leg(side)
      assert.ok(Math.abs(thigh+knee+foot)<1e-8)
      return pose.hip-.385*Math.cos(thigh)-.421*Math.cos(thigh+knee)-.104
    })
    assert.ok(Math.abs(Math.min(...soles))<.00001)
  }
})
test('Drone survey requires a low pass at each stop and pays once',()=>{
  const g=new Simulation(prepare(countryside()))
  g.fly(true);startSurvey(g)
  capture(g);assert.equal(g.job.step,0)
  const {points}=g.job
  for(const p of points){
    Object.assign(g.drone,{x:p.x,z:p.z,y:62})
    g.tick(.016);capture(g)
  }
  capture(g);assert.equal(g.job,null)
  assert.equal(g.profile.surveys,1)
})
test('Mazda instruments and ordered arrival',()=>{
  const g=new Simulation(prepare(countryside()))
  g.interact()
  assert.ok(guidance(g).includes('destination'))
  g.vehicle.speed=-2
  assert.equal(rearView(g),true)
  g.roadTrip([{...g.body,name:'A',town:true},{x:400,z:400,name:'B',town:true}])
  g.checkTown()
  assert.equal(g.world.name,'A')
  assert.equal(g.target.name,'B')
})
test('Article tags and fresh aircraft only',()=>{
  assert.equal(wikiKey({name:'City Hall'}),null)
  assert.equal(wikiKey({wikidata:'Q23'}),'q:Q23')
  assert.equal(wikiKey({wikipedia:'en:Test'}),'w:en:Test')
  const here={lat:42,lon:-91}
  const data={ac:[{...here,alt_geom:10000,flight:'TEST '},{...here,alt_baro:'ground'},{alt_geom:13000}],time:100000}
  assert.equal(observations(data,here,101000)[0].alt,3048)
  assert.equal(observations(data,here,220000).length,0)
  const w={projection:{scale:1800,ox:4050,oy:6200}}
  const p=mapPoint(w,here)
  assert.ok(km(here,position(w,p))<.00001)
})

test('June remembers coffee and accepts friendship',()=>{
  const g=new Simulation(prepare(countryside()))
  const june=g.people.find(p=>p.id==='june')
  const reply=i=>conversation(g,june,'').choices[i].run()
  reply(0);reply(0)
  assert.equal(g.profile.money,undefined)
  reply(0);assert.equal(g.profile.flags.june,'steady')
  assert.equal(g.profile.money,undefined)
  reply(1)
  assert.equal(g.profile.flags.june,'friends')
})

import {ride} from '../src/traffic.js'
import {contact} from '../src/collisions.js'
import {forecast} from '../src/climate.js'
import {forward,turn} from '../src/math.js'
test('Cars collide instead of passing through, and a crash costs nothing',()=>{
  const g=new Simulation(prepare(countryside()))
  g.interact()
  const v=g.vehicle,start={x:v.x,z:v.z},yaw=v.yaw
  const parked=ride('sedan',{...forward(v,yaw,9),yaw},'parked-test','#335')
  g.cars.push(parked)
  let worst=0
  for(let i=0;i<240;i++){
    g.tick(1/60,{z:1})
    worst=Math.max(worst,contact(v,parked)?.depth||0)
  }
  const ahead=(p)=>(p.x-start.x)*Math.sin(yaw)+(p.z-start.z)*Math.cos(yaw)
  assert.ok(ahead(v)<ahead(parked),'Mazda stayed behind the sedan')
  assert.ok(worst<.6,'overlap '+worst)
  assert.ok(parked.knock||ahead(parked)>9.2,'sedan was shoved')
  assert.equal(g.profile.money,undefined,'no fines in the fork')
  assert.equal(g.profile.tickets,undefined)
})

test('Hitting a pedestrian hurts them, with no pursuit or jail',()=>{
  const g=new Simulation(prepare(countryside())),p=g.people[3]
  g.interact()
  Object.assign(p,{x:g.body.x,z:g.body.z,stun:0})
  g.body.speed=12
  g.tick(1/60)
  assert.ok(p.health<1)
  assert.equal(g.heat,undefined)
  assert.equal(g.felony,undefined)
  assert.ok(!g.cars.some(v=>v.police),'no police cars are ever summoned')
  assert.equal(g.profile.jailed,undefined)
})

test('There is no player health system',()=>{
  const g=new Simulation(prepare(countryside()))
  assert.equal(g.health,undefined)
  assert.equal(typeof g.injure,'undefined')
  assert.equal(typeof g.hospital,'undefined')
  g.injure?.(1.2)
  assert.ok(g.people.length>0,'town still populated')
})

test('Live weather follows intensity and visibility',()=>{
  const base={temperature_2m:2,wind_speed_10m:3,cloud_cover:100,precipitation:0,snowfall:0,snow_depth:0,visibility:20000}
  const light=forecast({...base,weather_code:61,precipitation:.3}),heavy=forecast({...base,weather_code:65,precipitation:8})
  assert.ok(heavy.values[1]>light.values[1]+.3)
  assert.equal(heavy.label,'Heavy rain')
  const snow=forecast({...base,temperature_2m:-4,weather_code:75,snowfall:2,snow_depth:.3,visibility:600})
  assert.ok(snow.flakes>.9&&snow.values[2]>.6&&snow.depth===.3)
  assert.ok(forecast({...base,weather_code:45,visibility:120}).values[2]>.9)
  assert.ok(forecast({...base,weather_code:0,cloud_cover:0}).values[2]<.1)
})

test('Crowds stay modest, builds vary, and some characters are shady or grumpy',()=>{
  const g=new Simulation(prepare(countryside()))
  const town=g.people.filter(p=>!p.vendor)
  assert.ok(town.length<=36,'walkers '+town.length)
  assert.ok(new Set(town.map(p=>p.build)).size>=3)
  assert.ok(town.some(p=>p.build>1.3))
  const shady=town.find(p=>p.kind==='shady')
  assert.ok(shady&&!shady.path)
  const offer=conversation(g,shady,'').choices.find(c=>/No questions/.test(c.label))
  if(offer){offer.run();assert.ok(g.job.hot)}
  assert.ok(town.some(p=>p.kind==='grump'))
})

import {project,bounds,inside,polygonDistance} from '../src/math.js'
test('Unmapped residential streets get estimated homes clear of roads and mapped buildings',()=>{
  const w=prepare(readPack(readFileSync('maps/tipton.osmcity').buffer,{id:'tipton'}))
  const homes=w.buildings.filter(b=>b.estimated),mapped=w.buildings.filter(b=>!b.estimated)
  assert.ok(homes.length>100,'homes '+homes.length)
  for(const h of homes){
    for(const p of h.points)for(const s of w.streets.near(p,16))assert.ok(project(p,s.a,s.b).d>=s.width/2+2.3)
    const a=bounds(h.points)
    for(const m of w.solids.near(a,10)){
      if(m===h||m.estimated||m.radius)continue
      assert.ok(!(a.x0<m.x1&&a.x1>m.x0&&a.z0<m.z1&&a.z1>m.z0),'overlaps a mapped building')
    }
  }
  assert.ok(mapped.length===1339)
  assert.deepEqual(prepare(readPack(readFileSync('maps/tipton.osmcity').buffer,{id:'tipton'})).buildings.length,w.buildings.length)
})

import {politeFetch,pausedFor,resetPolite} from '../src/polite.js'
test('Online services get a few requests at a time and a pause after refusing',async()=>{
  resetPolite()
  const real=globalThis.fetch
  let active=0,peak=0,calls=0
  globalThis.fetch=async url=>{
    calls++;active++;peak=Math.max(peak,active)
    await new Promise(r=>setTimeout(r,5));active--
    if(url.includes('busy'))return new Response('',{status:429,headers:{'retry-after':'120'}})
    return new Response('{}',{status:200})
  }
  try{
    await Promise.all(Array.from({length:12},(_,i)=>politeFetch('https://tiles.example/t'+i)))
    assert.ok(peak<=4,'peak '+peak)
    await politeFetch('https://api.example/busy')
    assert.ok(pausedFor('https://api.example/x')>=110000)
    const before=calls
    await assert.rejects(politeFetch('https://api.example/again'))
    assert.equal(calls,before,'no request sent while paused')
    await politeFetch('https://tiles.example/ok')
  }finally{globalThis.fetch=real;resetPolite()}
})

test('Interstate exits get green signs and parking lots fill with parked cars',()=>{
  const line=(x0,z0,x1,z1,n)=>Array.from({length:n+1},(_,i)=>({x:x0+(x1-x0)*i/n,z:z0+(z1-z0)*i/n}))
  const lot=[{x:150,z:-160},{x:230,z:-160},{x:230,z:-110},{x:150,z:-110}]
  const data={id:'exit-test',osm:true,lat:27.2,lon:-82.4,center:{x:0,z:0},limit:{x0:-600,z0:-600,x1:600,z1:600},
    roads:[
      {points:line(0,-560,0,560,28),width:14,oneway:1,kind:'motorway',ref:'75',network:'us-interstate',name:''},
      {points:[{x:0,z:120},{x:6,z:150},{x:18,z:175},{x:40,z:200}],width:8,oneway:1,kind:'ramp',name:''},
      {points:line(40,-560,40,560,28),width:7,oneway:0,kind:'tertiary',name:'Bee Ridge Road'},
      {points:line(40,-135,300,-135,13),width:6,oneway:0,kind:'service',name:''}
    ],buildings:[],signals:[],lots:[{points:lot}],aisles:[],pois:[],towns:[],
    addresses:[{x:60,z:100,number:'4501'},{x:62,z:300,number:'4701'},{x:20,z:200,number:'4600'}]}
  const w=prepare(structuredClone(data))
  const exits=w.props.filter(p=>p.type==='exit')
  const ahead=exits.find(p=>p.sub==='1/4 MILE'),now=exits.find(p=>p.arrow)
  assert.ok(ahead&&now,'advance and exit-now signs')
  assert.equal(ahead.text,'Bee Ridge Road')
  assert.equal(ahead.shield.number,'75')
  assert.ok(ahead.z<-200&&ahead.x>7,'advance sign a quarter mile back on the exit side')
  assert.ok(w.props.some(p=>p.type==='gore'))
  const parked=w.props.filter(p=>p.type==='parked')
  assert.ok(parked.length>25,'parked '+parked.length)
  for(const c of parked){
    assert.ok(inside(c,lot))
    for(const s of w.streets.near(c,14))assert.ok(project(c,s.a,s.b).d>=s.width/2+2.2)
  }
  assert.ok(w.props.some(p=>p.type==='limit'&&p.speed===65))
  const boxes=w.props.filter(p=>p.type==='mailbox'),homes=w.buildings.filter(b=>b.kind===1)
  assert.ok(boxes.length>homes.length*.5,'mailboxes '+boxes.length+' for '+homes.length+' homes')
  for(const m of boxes)for(const s of w.streets.near(m,8))assert.ok(project(m,s.a,s.b).d>=s.width/2+.3,'mailbox in the road')
  const mapped=boxes.filter(m=>m.number)
  assert.ok(mapped.length>=2&&mapped.every(m=>['4501','4701','4600'].includes(m.number)),'only real addresses '+mapped.map(m=>m.number))
  assert.ok(w.buildings.some(b=>b.address==='4701')&&boxes.some(m=>m.number==='4701'),'a home and mailbox at the mapped address')
  const book=addresser({addresses:[{x:5,z:5,number:'1418'}]}),house={points:[{x:0,z:0},{x:10,z:0},{x:10,z:10},{x:0,z:10}]}
  assert.equal(book.find(house,{x:5,z:5}),'1418','mapped address wins')
  assert.equal(book.find(house,{x:5,z:5}),'','each mapped address used once')
  assert.equal(prepare(structuredClone(data)).props.filter(p=>p.type==='parked').length,parked.length)
})

import {addresser} from '../src/roadside.js'
import {cloth} from '../src/flags.js'
import {Batch} from '../src/mesh.js'
import {drawProp} from '../src/props.js'
test('Flags hang in calm air and fly downwind in a breeze',()=>{
  const out=new Float32Array(15*9*3),state={x:0,z:0,top:8.77,length:2.04,height:1.08,seed:1,heading:0}
  const fly=()=>{const n=14*3;return {x:out[n],y:out[n+1],z:out[n+2]}}
  cloth(out,{...state,heading:Math.PI/2},0,0,3)
  const calm=fly()
  assert.ok(calm.y<8.77-1.4&&Math.hypot(calm.x,calm.z)<1.1,'limp '+JSON.stringify(calm))
  // Wind from the west (270°) blows toward +x (east); the flag already points there.
  const target=cloth(out,{...state,heading:Math.PI/2},12,Math.PI*1.5,3)
  assert.ok(Math.abs(Math.sin(target)-1)<1e-6,'downwind is east')
  const out2=fly()
  assert.ok(out2.x>1.8&&Math.abs(out2.y-8.77)<.3,'flying '+JSON.stringify(out2))
})

test('Neighbouring flags flutter individually: seed and wind change each cloth',()=>{
  const a=new Float32Array(15*9*3),b=new Float32Array(15*9*3)
  const base={x:0,z:0,top:8.77,length:2.04,height:1.08,heading:Math.PI/2}
  cloth(a,{...base,seed:1},9,Math.PI*1.5,4)
  cloth(b,{...base,seed:7},9,Math.PI*1.5,4)
  const tip=o=>{const n=14*3;return [o[n],o[n+1],o[n+2]]}
  assert.notDeepEqual(tip(a),tip(b))
  assert.ok(Math.hypot(...tip(a))>0&&Math.hypot(...tip(b))>0)
})
test('Scaled flag poles match their cloth height',()=>{
  const batch=new Batch()
  drawProp(batch,{type:'flag',x:0,z:0,size:1.2})
  const ys=batch.pos.filter((_,i)=>i%3===1)
  assert.ok(Math.max(...ys)>10.5&&Math.max(...ys)<11.6,'pole top '+Math.max(...ys))
})
test('The three County Hall flags clear the eaves and sidewalks in any wind',()=>{
  const w=prepare(countryside()),hall=w.buildings.find(b=>b.role==='court')
  const flags=w.props.filter(p=>p.type==='flag'&&distance(p,hall)<25)
  assert.equal(flags.length,3)
  for(const pole of flags){
    const edge=polygonDistance(pole,hall.points)
    // Reserve the full sweep of the 2.04 m cloth plus ripples and roof trim.
    assert.ok(!edge.inside&&edge.d>2.1*pole.size+.6,'flag at '+pole.x+','+pole.z)
    assert.ok(clearOfPavement(w,pole,.2))
    for(const other of flags)if(other!==pole)assert.ok(distance(pole,other)>2.1*(pole.size+other.size))
  }
})

test('Every power line ends at a pole',()=>{
  const w=prepare(countryside()),poles=w.props.filter(p=>p.type==='pole')
  assert.ok(poles.length>40)
  for(const p of poles.filter(p=>p.size>1)){
    const end={x:p.x+Math.cos(p.yaw)*p.size,z:p.z-Math.sin(p.yaw)*p.size}
    assert.ok(poles.some(q=>distance(q,end)<.5),'wire from '+p.x+','+p.z+' hangs in the air')
  }
})

test('Civic buildings in American towns fly the flag',()=>{
  const w=prepare(readPack(readFileSync('maps/tipton.osmcity').buffer,{id:'tipton'}))
  const flags=w.props.filter(p=>p.type==='flag')
  assert.ok(flags.length>=3,'flags '+flags.length)
  for(const f of flags)for(const s of w.streets.near(f,10))assert.ok(project(f,s.a,s.b).d>=s.width/2+1.1)
})

test('Traffic stops at stop signs, never drives through other cars, and crowds fit the place',()=>{
  for(const [file,few] of [['maps/tipton.osmcity',true],['maps/washington.osmcity',false]]){
    const g=new Simulation(prepare(readPack(readFileSync(file).buffer,{id:file})),few?{traffic:'Busy'}:{})
    if(few)assert.ok(g.people.length<=8&&!g.cars.some(c=>c.type==='taxi'),'small town: '+g.people.length+' walkers')
    else assert.ok(g.world.buildings.length>1000,'capital: '+g.world.buildings.length+' buildings')
    const stopped=new Set()
    for(let i=0;i<60*45;i++){
      g.tick(1/60,{})
      if(i%15)continue
      const cars=g.cars.filter(c=>c.ai)
      for(const c of cars)if(c.waited>1.3)stopped.add(c.id)
      for(let a=0;a<cars.length;a++)for(let b=a+1;b<cars.length;b++)
        assert.ok(!(contact(cars[a],cars[b])?.depth>.25),cars[a].id+' inside '+cars[b].id)
    }
    if(few)assert.ok(stopped.size>=1,'someone stopped at a sign in '+file)
  }
})

test('Driverless keeps its lane, stops for lights and signs, and never hits anyone',()=>{
  const g=new Simulation(prepare(readPack(readFileSync('maps/tipton.osmcity').buffer,{id:'tipton'})))
  g.interact()
  const car=g.vehicle,places=g.destinations().filter(p=>!p.town)
  let arrived=0,stops=0
  for(const dest of places.filter(p=>distance(p,car)>300).slice(0,2)){
    g.setTarget(dest);assert.equal(g.startTrip(),'')
    for(let t=0;t<60*240&&g.autopilot;t++){
      g.tick(1/60)
      for(const o of g.cars)if(o!==car&&!o.animal)assert.ok(!(contact(car,o)?.depth>.12),'driverless hit '+o.id)
      for(const node of g.world.junctions)if(node.signal!==undefined&&distance(car,node)<node.radius-1&&car.speed>2)
        assert.ok(g.lanes.legs.some(l=>l.node===node),'only crosses signals on its route')
      if(car.waited>1.25&&car.waited<1.27)stops++
    }
    if(!g.autopilot&&distance(car,dest)<60)arrived++
  }
  assert.equal(arrived,2)
  assert.ok(stops>=1,'came to a full stop at a sign')
})

import {seasonDay,displayFor} from '../src/holidays.js'
import {hash as buildingHash} from '../src/math.js'
import {grades,deck,sameLevel} from '../src/elevation.js'
import {applySurvey} from '../src/sarasota.js'

test('Survey keeps measured footprints without residential numbers on the protected street',()=>{
  const sample=JSON.parse(readFileSync('maps/sarasota.json'))
  const lat=27.3083,lon=-82.48,rad=lat*Math.PI/180
  const projection={scale:40075016.686*Math.cos(rad)/16384,ox:(lon+180)*16384/360,oy:(1-Math.asinh(Math.tan(rad))/Math.PI)*8192}
  const world={projection,limit:{x0:-800,x1:800,z0:-200,z1:200},buildings:[],addresses:[{x:0,z:0,number:'999'}]}
  applySurvey(world,sample)
  assert.equal(world.addresses.length,0)
  const homes=world.buildings.filter(b=>b.street==='WEBBER ST')
  assert.ok(homes.length>0)
  assert.ok(homes.every(b=>b.points.length>=3&&b.style&&!b.address))
})

test('Seasonal participation, removal and local midnight are repeatable',()=>{
  const homes=JSON.parse(readFileSync('maps/sarasota.json')).rows.filter(r=>r[0]===1).map(r=>buildingHash(r.join(',')))
  const fraction=t=>homes.filter(s=>displayFor(s,t)).length/homes.length
  assert.ok(Math.abs(fraction(23)-.64)<.03)
  assert.ok(Math.abs(fraction(-1)-.64*.70)<.03)
  assert.ok(Math.abs(fraction(34)-.64*.53)<.03)
  assert.ok(Math.abs(fraction(-31)-.68)<.03)
  assert.equal(fraction(100),0)
  assert.equal(seasonDay(Date.UTC(2026,0,1,4),-5*3600000),30)
  assert.deepEqual(new Set(homes.map(s=>displayFor(s,23)?.level)),new Set([undefined,1,2,3,4]))
})

test('Elevated carriageways meet their approaches and pass above separate traffic',()=>{
  const N=(x,z)=>({x,z,links:[]}),a=N(0,0),b=N(60,0),c=N(260,0)
  const bridge={a,b,bridge:true,len:60},approach={a:b,b:c,len:200},lower={a:N(30,-25),b:N(30,25),len:50}
  b.links.push({to:c,len:200,seg:approach,yaw:0})
  grades({segments:[bridge,approach,lower],streets:{near:()=>[bridge,approach,lower]}})
  assert.equal(deck(bridge,1),deck(approach,0))
  assert.equal(deck(approach,1),0)
  assert.ok(deck(approach,.4)>0)
  assert.ok(!sameLevel({deck:deck(bridge,.5)},{deck:deck(lower,.5)}))
})

import {parkingGuides} from '../src/instruments.js'
import {clearOfPavement,crossSection} from '../src/lanes.js'

test('Walk and drone removes cars, keeps the player and restores driving',()=>{
  const g=new Simulation(prepare(countryside()))
  g.interact()
  g.configurePlay('Walk & drone')
  assert.equal(g.vehicle,null)
  assert.equal(g.cars.length,0)
  g.fly(true);g.tick(1/60,{heading:0,z:1});g.fly(false)
  g.recover('Home',false)
  g.configurePlay('Explore','Off')
  assert.equal(g.cars[0].id,'mazda')
  assert.ok(!g.cars.some(c=>c.ai))
  assert.ok(g.world.props.filter(p=>p.type==='tree').every(p=>clearOfPavement(g.world,p)))
})
test('Place codes roundtrip and reject junk',()=>{
  const code=placeCode(27.2988,-82.448)
  assert.equal(code.length,13)
  const back=decodePlace(code)
  assert.ok(Math.abs(back.lat-27.2988)<1e-9&&Math.abs(back.lon+82.448)<1e-9&&back.half===1600)
  assert.equal(decodePlace('hello'),null)
  assert.equal(decodePlace(''),null)
  assert.match(formatLatLon({lat:27.2988,lon:-82.448}),/27\.29880° N\s+82\.44800° W/)
})
test('Telescope identifies named stars, Sun and Moon by direction',()=>{
  const lighting=skyAt(Date.UTC(2026,11,13,2,0,0),27.2988,-82.448)
  assert.ok(lighting.stars.filter(s=>s[4]).length>=25,'named catalog stars')
  const vega=lighting.stars.find(s=>s[4]==='Vega')
  assert.ok(vega)
  assert.equal(identifySky(lighting,vega.slice(0,3)).name,'Vega')
  assert.equal(identifySky(lighting,lighting.sun.dir).name,'The Sun')
  assert.equal(identifySky(lighting,lighting.moon.dir).name,'The Moon')
})
test('Flying locator reports position, heading and nearby things',()=>{
  const g=new Simulation(prepare(countryside()))
  g.fly(true)
  const lines=locatorLines(g,Math.PI)
  assert.match(lines[0],/° [NS]\s+\d+\.\d+° [EW]/)
  assert.ok(lines.some(l=>l.startsWith('Heading N ')),lines.join(' | '))
  assert.ok(lines.some(l=>l.includes(' up')),lines.join(' | '))
})
test('Assisted lane hold straightens hands-off driving',()=>{
  const g=new Simulation(prepare(countryside()))
  Object.assign(g.player,{x:g.cars[0].x+2,z:g.cars[0].z})
  g.interact()
  const v=g.vehicle
  Object.assign(v,{x:0,z:79.5,yaw:-Math.PI/2,heading:-Math.PI/2,speed:0})
  const roadYaw=v.yaw
  v.yaw+=.25;v.heading=v.yaw
  for(let i=0;i<240;i++)g.tick(1/60,{z:1})
  assert.ok(v.speed>5)
  assert.ok(Math.abs(turn(v.yaw,roadYaw))<.08,'yaw error '+Math.abs(turn(v.yaw,roadYaw)).toFixed(2))
})
test('Traffic steers around a stopped car blocking its lane',()=>{
  const g=new Simulation(prepare(countryside()))
  g.interact()
  const mine=g.vehicle
  const ai=g.cars.find(c=>c.ai&&c.edge&&c!==mine)
  assert.ok(ai)
  const spot=forward(ai.edge.from,ai.edge.yaw,ai.progress+7,-ai.edge.seg.laneOffset)
  Object.assign(mine,{x:spot.x,z:spot.z,yaw:ai.edge.yaw,speed:0,heading:ai.edge.yaw})
  mine.ai=false
  const base=ai.progress
  let passed=false
  for(let i=0;i<60*25&&!passed;i++){
    g.tick(1/60,{})
    passed=ai.progress>base+13
  }
  assert.ok(passed,'AI passed the blocker, delta '+(ai.progress-base).toFixed(1))
})
test('Driving lanes clear the divider and mirrored parking lines follow steering',()=>{
  assert.equal(crossSection({width:8,oneway:1}).offset,2)
  assert.ok(Math.abs(crossSection({width:13.2,aadt:37000}).offset-4.95)<.001)
  assert.equal(crossSection({width:10,kind:'primary',sidewalk:true}).parking,false,'no parking paint on arterials')
  assert.equal(crossSection({width:10,kind:'secondary',sidewalk:true}).parking,false)
  assert.equal(crossSection({width:10,kind:'tertiary',sidewalk:true}).parking,false)
  assert.equal(crossSection({width:14,kind:'motorway',sidewalk:true}).parking,false)
  assert.equal(crossSection({width:10,kind:'residential',sidewalk:true}).parking,true,'local wide streets may park')
  const center=s=>parkingGuides(s).reduce((n,line)=>n+line[10][0]/2,0)
  assert.ok(center(-.25)>400&&center(.25)<400)
  assert.equal(center(0),400)
})
test('Countryside fields never swallow a named building, and the gas-station truck is clear of the garage',()=>{
  const w=countryside()
  for(const f of w.fields){
    for(const b of w.buildings){
      if(!b.name)continue
      const overlap=Math.abs(b.x-f.x)<f.w/2+Math.max(b.w,b.d)/2+3&&Math.abs(b.z-f.z)<f.d/2+Math.max(b.w,b.d)/2+3
      assert.ok(!overlap,`${b.name} inside field at ${f.x},${f.z}`)
    }
  }
  const truck=w.rides.find(r=>r.type==='pickup'&&Math.abs(r.x-47.5)<.1)
  assert.ok(truck,'gas-station pickup present')
  assert.ok(Math.abs(Math.sin(truck.yaw))>.9,'truck parked parallel to the street')
  assert.ok(truck.z+1.2<14,'truck clear of Dale\u2019s Motors south wall')
})
test('Hazards switch on after 20 seconds stopped and off when moving',()=>{
  const g=new Simulation(prepare(countryside()))
  g.interact()
  const v=g.vehicle
  for(let i=0;i<60*21;i++)g.tick(1/60,{})
  assert.equal(v.hazards,true)
  for(let i=0;i<60;i++)g.tick(1/60,{z:1})
  assert.ok(Math.abs(v.speed)>1)
  assert.ok(!v.hazards)
})
test('Locals can guide you to nearby places',()=>{
  const g=new Simulation(prepare(countryside()))
  const p=g.people.find(p=>!p.vendor)
  const guide=conversation(g,p,'Hi.').choices.find(c=>c.label.startsWith('Show me '))
  assert.ok(guide,'a nearby sight is offered')
  guide.run()
  assert.ok(g.target&&g.path.length,'route set to the sight')
})

import {grades as bridgeGrades,relief} from '../src/elevation.js'
import {downtownCrossing} from '../src/roads.js'
import {clearOfRoads,railSpans} from '../src/clearance.js'
import {jackpotBoards} from '../src/roadside.js'
import {updateMovement} from '../src/driving.js'
import {steamAmount,steaming} from '../src/steam.js'
// Roads as the map tiles give them, joined and built into a network.
function overpass(roads,rails=[]){
  roads=roads.map(([name,points,extra])=>({name,kind:'residential',width:8,layer:0,points:points.map(([x,z])=>({x,z})),...extra}))
  connect(roads)
  const world=prepare({id:'bridge-test',limit:{x0:-999,z0:-999,x1:999,z1:999},roads,rails,buildings:[],signals:[],lots:[]})
  bridgeGrades(world)
  world.height=(name,x,z)=>{
    const s=world.segments.filter(s=>s.name===name).map(s=>[project({x,z},s.a,s.b),s]).sort((a,b)=>a[0].d-b[0].d)[0]
    assert.ok(s[0].d<.1,name+' runs through '+x+','+z)
    return deck(s[1],s[0].t)
  }
  return world
}
const span=[['Bridge',[[-20,0],[20,0]],{bridge:true,layer:1}],['Bridge',[[-300,0],[-20,0]]],['Bridge',[[20,0],[300,0]]]]
test('A bridge clears the street underneath, and streets at its end climb to meet it',()=>{
  // The street underneath has a map point exactly where the bridge has one.
  const over=[['Bridge',[[-20,0],[0,0],[20,0]],{bridge:true,layer:1}],...span.slice(1)]
  const w=overpass([...over,['Under',[[0,-200],[0,0],[0,200]]],['Side',[[60,0],[60,250]]]])
  assert.ok(w.height('Bridge',0,0)>6.8)
  assert.equal(w.height('Under',0,0),0,'the street underneath stays down')
  assert.ok(w.height('Side',60,0)>1,'the corner is on the ramp')
  assert.ok(Math.abs(w.height('Side',60,0)-w.height('Bridge',60,0))<.01,'and its streets meet')
  assert.equal(w.height('Side',60,200),0,'the side street comes back down')
})
test('A bridge ends at the cross street it meets there',()=>{
  const w=overpass([...span,['Under',[[0,-200],[0,200]]],['Cross',[[20,-200],[20,0],[20,200]]]])
  assert.ok(Math.abs(w.height('Cross',20,0)-w.height('Bridge',20,0))<.01)
})
test('Creek bridges stay low, river and railroad bridges stay high',()=>{
  assert.ok(overpass(span).height('Bridge',0,0)<1.2)
  assert.ok(overpass(span,[{a:{x:0,z:-90},b:{x:0,z:90},layer:0}]).height('Bridge',0,0)>6.8)
  const river=[['Bridge',[[-150,0],[150,0]],{bridge:true,layer:1}],['Bridge',[[-500,0],[-150,0]]],['Bridge',[[150,0],[500,0]]]]
  assert.ok(overpass(river).height('Bridge',0,0)>6.8)
})
test('A street stays down under a bridge even beside a ramp it joins',()=>{
  const w=overpass([...span,['Under',[[0,-200],[0,30],[0,200]]],['Ramp',[[20,0],[20,30],[0,30]]]])
  assert.ok(w.height('Bridge',0,0)-w.height('Under',0,0)>4.2)
})
const rises=w=>Math.max(...w.segments.filter(s=>s.len>1).map(s=>Math.max(...[...Array(8).keys()].map(i=>Math.abs(deck(s,(i+1)/8)-deck(s,i/8))/s.len*8))))
test('Stacked bridges each clear the one below',()=>{
  const w=overpass([['Ground',[[0,-300],[0,300]]],...span,['Top',[[-40,-40],[40,40]],{bridge:true,layer:2}],['Top',[[-400,-400],[-40,-40]]],['Top',[[40,40],[400,400]]]])
  assert.ok(w.height('Bridge',0,0)-w.height('Ground',0,0)>5)
  assert.ok(w.height('Top',0,0)-w.height('Bridge',0,0)>5)
  assert.ok(rises(w)<.16,'and stays drivable')
})
test('A ramp that climbs under another ramp keeps its headroom, as at Wagner Place',()=>{
  const ramp={kind:'ramp',width:6},up={...ramp,bridge:true,layer:1}
  const w=overpass([['Climb',[[-60,-160],[-27,-72],[0,-3],[4,23]],ramp],['Next',[[4,23],[3,37],[-2,50],[-13,67],[-40,120]],up],['Next',[[-40,120],[-90,260]],ramp],
    ['South',[[-60,55],[60,50]]],['Over',[[47,10],[-25,-9]],up],['Over',[[160,40],[47,10]],ramp],['Over',[[-25,-9],[-140,-40]],ramp]])
  // They cross just past the bend at 0,-3.
  const at={x:.17,z:-1.88},over={x:.17,z:-2.36}
  assert.ok(w.height('Over',over.x,over.z)-w.height('Climb',at.x,at.z)>4.9)
  assert.ok(rises(w)<.16)
})
test('A building below a bridge does not stop a car on it',()=>{
  const w=overpass(span),b={points:[{x:-5,z:-5},{x:5,z:-5},{x:5,z:5},{x:-5,z:5}],x0:-5,z0:-5,x1:5,z1:5,height:5}
  w.solids.add(b,b)
  assert.ok(blocked(w,{x:0,z:0},.8))
  assert.ok(!blocked(w,{x:0,z:0},.8,7))
  assert.ok(blocked(w,{x:0,z:0},.8,3))
})
test('Highway signs stand on their own road and clear of the bridges above',()=>{
  const motorway={kind:'motorway',width:12,oneway:1}
  const w=overpass([['I 1',[[0,-900],[0,-60]],motorway],['I 1',[[0,-60],[0,60]],{...motorway,bridge:true,layer:1}],['I 1',[[0,60],[0,900]],motorway],
    ['Under',[[-300,0],[300,0]]],['Over',[[-40,-400],[40,-400]],{bridge:true,layer:1}],['Over',[[-400,-400],[-40,-400]]],['Over',[[40,-400],[400,-400]]]])
  const boards=jackpotBoards(w,blocked,()=>true)
  assert.ok(boards.length)
  for(const o of boards)assert.ok(clearOfRoads(w,o))
  const board={type:'lotteryboard',yaw:Math.PI,z:-400}
  assert.ok(!clearOfRoads(w,{...board,x:-14}),'not up through a bridge')
  assert.ok(clearOfRoads(w,{...board,x:-14,z:-600}))
  assert.ok(clearOfRoads(w,{type:'limit',x:-5.78,z:0,yaw:0,deck:w.height('I 1',0,0)}),'a small sign can stand on the bridge wall')
})
test('Guardrails open where a ramp joins and stay whole elsewhere',()=>{
  const deckOf={bridge:true,layer:1}
  const w=overpass([['Main',[[0,-100],[0,100]],{kind:'motorway',width:12,oneway:1,...deckOf}],['Ramp',[[-40,-60],[0,0]],{kind:'ramp',width:6,oneway:1,...deckOf}],['Low',[[-100,50],[100,50]]]])
  const rails=side=>w.segments.filter(s=>s.name==='Main').map(s=>[s,railSpans(w,s,side)])
  const length=side=>rails(side).reduce((n,[,spans])=>n+spans.reduce((m,[a,b])=>m+b-a,0),0)
  const [left,right]=[length(-1),length(1)].sort((a,b)=>a-b)
  assert.ok(right>199,'the far side is unbroken, even over the street below')
  assert.ok(left<195&&left>170,'the near side opens for the ramp: '+left)
})
test('Driving off a bridge onto a building puts you back on the road',()=>{
  const w=overpass(span),b={points:[{x:-9,z:5},{x:9,z:5},{x:9,z:25},{x:-9,z:25}],x0:-9,z0:5,x1:9,z1:25,height:5}
  w.solids.add(b,b)
  Object.assign(w,{rides:[],places:[],props:[],spawn:{x:0,z:0,yaw:0},startCar:{x:0,z:0,yaw:0}})
  const g=new Simulation(w,newProfile()),v=g.cars[0]
  g.cars=[v];Object.assign(v,{x:0,z:0,yaw:0,heading:0,deck:w.height('Bridge',0,0)});g.enter(v);v.deck=w.height('Bridge',0,0)
  for(let i=0;i<240;i++){updateMovement(g,{x:0,z:1},1/30);assert.ok(!blocked(w,v,.4,v.deck||0),'never left inside a wall')}
  // Set down inside a building, you are out within a second or two.
  Object.assign(v,{x:0,z:15,deck:0,speed:0})
  for(let i=0;i<45;i++)updateMovement(g,{x:0,z:1},1/30)
  assert.ok(!blocked(w,v,.4,v.deck||0))
})
test('Only some street vents steam, and more of them in the cold',()=>{
  const all=[...Array(900).keys()].map(i=>({x:i*7.3,z:i*3.1})),share=temp=>all.filter(v=>steaming(v,steamAmount({temp}))).length/900
  assert.ok(share(28)>.05&&share(28)<.2,'summer '+share(28))
  assert.ok(share(-2)>.25&&share(-2)<.4,'freezing '+share(-2))
  assert.ok(steamAmount({temp:-10})<.75)
})
test('Fallback relief is gentle, bounded and deterministic, and downtown crosswalks are gated',()=>{
  const world={projection:{scale:100,ox:8192,oy:8192},lat:38.89,lon:-77.03,limit:{x0:-1000,z0:-1000,x1:1000,z1:1000}}
  const r1=relief(world),r2=relief(world)
  assert.equal(typeof r1,'function')
  for(const [x,z] of [[0,0],[137,-88],[-400,250],[999,999]]){
    assert.ok(Math.abs(r1(x,z))<=3.2,'bounded '+r1(x,z))
    assert.equal(r1(x,z),r2(x,z),'deterministic')
  }
  assert.equal(downtownCrossing({},{signal:0,links:[{seg:{kind:'residential'}}]}),true)
  const dense={solids:{near:()=>Array(15).fill({})}}
  assert.equal(downtownCrossing(dense,{links:[{seg:{kind:'primary'}}]}),true)
  assert.equal(downtownCrossing(dense,{links:[{seg:{kind:'residential'}}]}),false)
  assert.equal(downtownCrossing({solids:{near:()=>[]}},{links:[{seg:{kind:'primary'}}]}),false)
})

test('DC hero monuments and statues packs are complete and sane',()=>{
  const heroes=JSON.parse(readFileSync('maps/dc-monuments.json','utf8'))
  const names=heroes.heroes.map(h=>h.name)
  for(const n of ['Washington Monument','Lincoln Memorial','Jefferson Memorial','United States Capitol','White House','World War II Memorial','Vietnam Veterans Memorial'])
    assert.ok(names.includes(n),n)
  const monument=heroes.heroes.find(h=>h.name==='Washington Monument')
  assert.ok(monument.segments.at(-1).to>=169,'obelisk reaches 169 m')
  assert.ok(monument.segments.at(-1).scale<.1,'and tapers to a point')
  for(const h of heroes.heroes){
    assert.ok(h.footprint.length>=4&&h.segments.length>=1&&h.segments.at(-1).to>0,h.name)
  }
  const statues=JSON.parse(readFileSync('maps/dc-statues.json','utf8'))
  assert.ok(statues.statues.length>=100,'statues: '+statues.statues.length)
  for(const s of statues.statues){
    assert.ok(['figure','abstract','obelisk'].includes(s.kind),s.name)
    assert.ok(s.height>=1&&s.height<=60,s.name+' height '+s.height)
    assert.ok(Math.abs(s.lat-38.89)<.1&&Math.abs(s.lon+77.03)<.1,s.name)
  }
})
test('Clicking a building resolves to the smallest footprint under the point',()=>{
  const w=prepare(countryside())
  const shop=w.buildings.find(b=>b.name==='Hardware Store')
  assert.ok(shop)
  assert.equal(buildingAtPoint(w,shop.x,shop.z),shop)
  assert.equal(buildingAtPoint(w,5000,5000),null)
  const heroWorld={buildings:[],props:[{type:'hero',x:0,z:0,name:'Test Monument',footprint:[[-5,-5],[5,-5],[5,5],[-5,5]],segments:[{to:42}]}]}
  const heroHit=buildingAtPoint(heroWorld,1,1)
  assert.equal(heroHit.name,'Test Monument')
  assert.equal(heroHit.height,42)
  const hit=buildingAlongRay(w,{x:shop.x,y:5,z:shop.z+18},[0,0,-1])
  assert.equal(hit,shop)
  assert.equal(buildingAlongRay(w,{x:shop.x,y:500,z:shop.z+18},[0,0,-1]),null)
})
test('Portals teleport locally and signal district jumps when crossed',()=>{
  const events=[]
  const g=new Simulation(prepare(countryside()),undefined,(k,v)=>events.push([k,v]))
  g.openPortal({kind:'local',x:120,z:80,yaw:0,name:'Test destination'})
  assert.ok(g.portal)
  assert.ok(Math.hypot(g.portal.x-120,g.portal.z-80)>20,'ring opens near the player, not at the destination')
  Object.assign(g.player,{x:g.portal.x,z:g.portal.z,yaw:g.portal.yaw,speed:0})
  g.tick(1/60,{})
  assert.equal(g.portal,null)
  assert.ok(Math.hypot(g.player.x-120,g.player.z-80)<2,'player arrived at destination')
  g.openPortal({kind:'district',meta:{name:'Washington, DC',lat:38.89,lon:-77.03},name:'Washington, DC'})
  const ring=g.portal
  Object.assign(g.player,{x:ring.x,z:ring.z,yaw:ring.yaw,speed:0})
  g.tick(1/60,{})
  const hit=events.filter(([k])=>k==='portal').at(-1)
  assert.ok(hit&&hit[1].kind==='district'&&hit[1].meta.name==='Washington, DC','district portal signalled')
})
test('Portal arrival lands exactly on the resolved exit, not past the ring',()=>{
  const g=new Simulation(prepare(countryside()))
  g.openPortal({kind:'local',x:120,z:80,name:'Precise'})
  const ring=g.portal
  const {destX,destZ}=ring
  // Cross a metre beyond the ring centre: the old delta-from-centre teleport
  // carried that offset straight into the destination.
  Object.assign(g.player,{x:ring.x+Math.sin(ring.yaw)*.9,z:ring.z+Math.cos(ring.yaw)*.9,yaw:ring.yaw,speed:0})
  g.tick(1/60,{})
  assert.equal(g.portal,null)
  assert.ok(Math.hypot(g.player.x-destX,g.player.z-destZ)<.01,'landed on the exit, not the crossing offset')
})
test('Same-city portal beside a wall lands a car clear and able to drive out',()=>{
  const g=new Simulation(prepare(countryside()))
  const shop=g.world.buildings.find(b=>b.name==='Hardware Store')
  const box=bounds(shop.points)
  // A pin one metre outside the west wall: walkable, but a car body wedges.
  const pin={x:box.x0-1.2,z:(box.z0+box.z1)/2}
  g.interact()
  assert.ok(g.vehicle,'in the Mazda')
  g.openPortal({kind:'local',x:pin.x,z:pin.z,name:'Beside the hardware store'})
  for(let i=0;i<600&&g.portal;i++)g.tick(1/60,{z:1,heading:g.vehicle.yaw})
  assert.equal(g.portal,null,'drove through the ring')
  const r=models[g.vehicle.type].size[1]/2
  assert.ok(!blocked(g.world,g.vehicle,r-.02),'car body clear of the shop at its own half-length')
  const before={x:g.vehicle.x,z:g.vehicle.z}
  for(let i=0;i<150;i++)g.tick(1/60,{z:-1,heading:g.vehicle.yaw})
  assert.ok(Math.hypot(g.vehicle.x-before.x,g.vehicle.z-before.z)>2,'reversed out instead of wedging')
})
test('Portals trigger on raised terrain too (height gate only applies to the drone)',()=>{
  const g=new Simulation(prepare(countryside()))
  g.world.relief=()=>2.5
  g.openPortal({kind:'local',x:120,z:80,yaw:0,name:'Hill destination'})
  Object.assign(g.player,{x:g.portal.x,z:g.portal.z,yaw:g.portal.yaw,speed:0})
  g.tick(1/60,{})
  assert.equal(g.portal,null,'walked through despite raised ground')
  assert.ok(Math.hypot(g.player.x-120,g.player.z-80)<3,'arrived at hill destination')
  g.openPortal({kind:'local',x:40,z:40,yaw:0,name:'Far side'})
  const ring=g.portal
  g.fly(true)
  Object.assign(g.drone,{x:ring.x,z:ring.z,y:60})
  g.tick(1/60,{heading:0})
  assert.ok(g.portal,'drone 60 m up does not trigger the ring')
  Object.assign(g.drone,{y:2.5})
  g.tick(1/60,{heading:0})
  assert.equal(g.portal,null,'drone through the ring at ring height triggers it')
})
test('Same-city portal snaps an in-building destination to walkable ground and drives through',()=>{
  const g=new Simulation(prepare(countryside()))
  const shop=g.world.buildings.find(b=>b.name==='Hardware Store')
  g.interact()
  assert.ok(g.vehicle,'in the Mazda')
  g.openPortal({kind:'local',x:shop.x,z:shop.z,name:'Hardware Store'})
  assert.ok(Math.hypot(g.portal.x-g.vehicle.x,g.portal.z-g.vehicle.z)<20,'ring opens near the car')
  for(let i=0;i<600&&g.portal;i++)g.tick(1/60,{z:1,heading:g.vehicle.yaw})
  assert.equal(g.portal,null,'drove through the ring')
  assert.ok(Math.hypot(g.vehicle.x-shop.x,g.vehicle.z-shop.z)<30,'arrived near the shop, delta '+
    Math.hypot(g.vehicle.x-shop.x,g.vehicle.z-shop.z).toFixed(1))
  assert.ok(!inside({x:g.vehicle.x,z:g.vehicle.z},shop.points),'not trapped inside the shop footprint')
})

import {models} from '../src/vehicles.js'
import {styles} from '../src/simulation.js'
test('View filter is plain styles with no Auto or intoxication legacy, and dead vehicles are gone',()=>{
  assert.deepEqual(styles,['Normal','Pixel','ASCII','Cyber','Cinema','16-Bit'])
  const g=new Simulation(prepare(countryside()))
  assert.equal(g.style,0)
  assert.equal(g.buzz,undefined)
  assert.equal(typeof g.drink,'undefined')
  assert.equal(typeof g.spend,'undefined')
  assert.equal(models.police,undefined)
  assert.equal(models.interceptor,undefined)
})

import {personMesh,defaultAppearance} from '../src/people.js'
import {Sound} from '../src/sound.js'
test('Character builder defaults and player appearance build a person',()=>{
  const A=defaultAppearance()
  assert.deepEqual(Object.keys(A).sort(),['beard','beardStyle','buildG','eye','glasses','hair','hairStyle','jacket','name','presentation','skin','top','trousers'])
  const g=new Simulation(prepare(countryside()))
  assert.equal(g.player.name,'Chris')
  const mesh=personMesh({id:'player',player:true,appearance:{...A,name:'Robin',presentation:'female',hairStyle:'bun',eye:'#2c4f7c',jacket:'#2c4f7c'},speed:0,stride:0,phase:1},undefined,true)
  assert.ok(mesh.geometry.attributes.position.count>200)
  assert.ok(mesh.skeleton.bones.some(b=>b.name==='armL'))
  const named=new Simulation(prepare(countryside()),{...newProfile(),appearance:{...A,name:'Robin'}})
  assert.equal(named.player.name,'Robin')
})
test('Sound channels have independent levels that clamp',()=>{
  const s=new Sound()
  s.setLevel('music',2)
  assert.equal(s.levels.music,1)
  s.setLevel('voice',-.5)
  assert.equal(s.levels.voice,0)
  s.setLevel('radio',.4)
  assert.equal(s.levels.radio,.4)
  assert.equal(s.levels.ambience,.9)
})

test('Radio static level clamps and stores without an audio context',()=>{
  const s=new Sound()
  s.setStatic(2)
  assert.equal(s.staticAmt,1)
  s.setStatic(.25)
  assert.equal(s.staticAmt,.25)
})
