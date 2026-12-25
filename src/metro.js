// The station frame uses metres right (x) and down the entrance (d). At the
// street the frame is rigidly attached to the surveyed entrance. Below ground
// the same dimensions drive the rendered steps, cars and walking boundaries.
import {bounds,clamp,direction,distance,forward,lerp,rect,turn} from './math.js'
import {mapPoint} from './geography.js'
import {blocked,clearSpot} from './world.js'
import {clearOfPavement} from './lanes.js'

export const flights=[[0,12],[4.8,12],[16,14],[21.4,14]]
export const tread=.3,rise=.18,lip=.155
export const mezzanine=lip-24*rise,platformY=mezzanine-28*rise,foot=25.6
export const stairHalf=1.85,opening=6.6,nearEdge=16.2,farEdge=31,platformHalf=38
export const carLength=19.6,carHalf=1.56,tracks=[1,-1]
export const cars=[-carLength,0,carLength],doors=[-6,0,6]
export const pylons=[-30,-20,-10,10,20,30],benches=[-26,-14,14,26]
export const waiting=[-31.7,-17.4,-8.3,-4.5,4.6,11.5,17.3,27.9]
export const underpass=20.85
export const edge=side=>side===1?farEdge:nearEdge
export const railCenter=side=>edge(side)+side*(carHalf+.09)
export const platformCenter=(nearEdge+farEdge)/2
export const floorAt=d=>{
  let y=lip
  for(const [base,n] of flights)y-=rise*clamp((d-base)/tread,0,n)
  return y
}
const nearest=(xs,x)=>xs.reduce((a,b)=>Math.abs(a-x)<=Math.abs(b-x)?a:b)
const doorPositions=cars.flatMap(c=>doors.map(d=>c+d))
const along=(s,x,d)=>forward(s.entry,s.yaw,d,-x)
export function stationCoords(station,p){
  const dx=p.x-station.entry.x,dz=p.z-station.entry.z
  const c=Math.cos(station.yaw),s=Math.sin(station.yaw)
  return {x:-dx*c+dz*s,d:dx*s+dz*c}
}
export function stationKey(name){
  return name.toLowerCase().replace(/[^a-z0-9]+/g,'-')
}

// The city pack only includes driving roads. Keep these footways separate
// from its vehicle network, including the paths across the National Mall.
function approaches(world,data,stations){
  const [lat,lon]=data.origin
  const point=([y,x])=>mapPoint(world,{lat:lat+y*1e-6,lon:lon+x*1e-6})
  for(const path of data.paths){
    let a=point(path[0])
    for(let i=1;i<path.length;i++){
      const b=point(path[i]),length=distance(a,b)
      if(length>.1)world.props.push({type:'footway',x:(a.x+b.x)/2,z:(a.z+b.z)/2,
        length,reach:length/2,yaw:direction(a,b)})
      a=b
    }
  }
  for(const type of ['tree','lamp','bench'])for(const pair of data[type]){
    const p=point(pair),r=type==='bench'?1:.42
    if(blocked(world,p,r)||!clearOfPavement(world,p,r))continue
    const s=stations.reduce((a,b)=>distance(a,p)<distance(b,p)?a:b)
    const {x,d}=stationCoords(s,p)
    if(Math.abs(x)<4.2&&d>-9&&d<opening+2)continue
    world.props.push({...p,type,yaw:direction(p,s),size:type==='tree'?7+Math.abs(pair[0]%5):1})
  }
}

// Each alignment is shared by the services that use that pair of tracks.
// Retain the way vertices and cumulative metres so acceleration, map position
// and the distance seen through the carriage window use the same clock.
export function installMetro(world,data){
  const segments=data.tracks.map(track=>track.map(path=>{
    let length=0
    const points=[]
    for(const [lat,lon] of path){
      const p=mapPoint(world,{lat,lon})
      if(points.length)length+=distance(p,points.at(-1))
      points.push({...p,at:length})
    }
    return {points,length}
  }))
  const lines=data.lines.map(l=>({...l,segments:segments[l.track].slice(0,l.stations.length-1)}))
  const stations=data.stations.map(st=>{
    const {yaw,offset}=st.entrance
    const entry=mapPoint(world,st.entrance)
    entry.x+=offset[0];entry.z+=offset[1]
    const station={name:st.name,point:mapPoint(world,st),entry,yaw,...forward(entry,yaw,-2.55),
      lines:lines.filter(l=>l.stations.includes(st.name))}
    // Reserve the open stairwell for pedestrians. Entry through the front
    // switches to stair collision just before the solid would block a walker.
    const mid=forward(entry,yaw,(opening+.55)/2)
    const points=rect(mid.x,mid.z,4.22,opening-.55,yaw)
    const solid={points,...bounds(points),height:1.2}
    world.solids.add(solid)
    world.props.push({...entry,type:'metroEntry',yaw:yaw+Math.PI})
    for(const [x,d,w] of [[2.6,-.66,.72],[-2.8,-.38,1.49]]){
      const at=along(station,x,d),points=rect(at.x,at.z,w,.55,yaw)
      world.solids.add({points,...bounds(points),height:2.7})
    }
    world.places.push({name:'Metro · '+st.name,role:'station',x:station.x,z:station.z,metro:station})
    return station
  })
  approaches(world,data.approaches,stations)
  return world.metro={stations,lines,segments,byName:new Map(stations.map(s=>[s.name,s]))}
}

// A station with several street stairs uses one at a time.
export function activate(s,entry){
  return Object.assign(s,{entry,yaw:entry.yaw,...forward(entry,entry.yaw,-2.55)})
}
export function closestStation(world,p,limit=Infinity){
  let found,at
  for(const s of world.metro.stations)for(const e of s.entries||[s.entry]){
    const d=distance(e,p)
    if(d<limit){found=s;at=e;limit=d}
  }
  if(found&&found.entry!==at)activate(found,at)
  return found
}

export function service(station,line,dir){
  const index=line.stations.indexOf(station.id||station.name)
  const to=line.stations[index+dir]
  if(index<0||!to)return null
  const names=line.names||line.stations
  return {line,dir,to,next:names[index+dir],index,end:line.ends?.[dir===1?1:0]||names[dir===1?names.length-1:0]}
}
export function departures(station){
  return station.lines.flatMap(line=>[-1,1].map(dir=>service(station,line,dir)).filter(Boolean))
}

function makeTrain(side,route,delay=0){
  return {side,...route,phase:'waiting',t:delay,open:0,x:-route.dir*88,speed:0}
}
function platformTrains(stop){
  const routes=departures(stop)
  const front=routes[0]
  const back=routes.find(r=>r.dir!==front.dir)||routes[1]||front
  return [makeTrain(1,front),makeTrain(-1,back,3.7)]
}

export function startAtMetro(game,key){
  const station=game.world.metro.stations.find(s=>stationKey(s.name)===key)||game.world.metro.byName.get('Smithsonian')||game.world.metro.stations[0]
  const p=along(station,0,-7.2)
  Object.assign(game.player,p,{yaw:station.yaw,wantedYaw:station.yaw,speed:0,deck:0})
  game.message('Walk down the stairs to the platform.',6)
}

export function enterStairs(game){
  if(game.vehicle||game.drone||game.player.lift||game.transit)return
  const s=closestStation(game.world,game.player,2.1)
  if(!s)return
  const {x,d}=stationCoords(s,game.player)
  if(d<0||d>.52||Math.abs(x)>(s.half||stairHalf)-.24)return
  game.transit={stop:s,x,d,stairs:true,trains:platformTrains(s),train:null,guide:null,request:false}
  game.setTarget(null)
  game.player.crouch=false
  game.player.deck=floorAt(d)
  game.notice=null
  game.emit('metroView',s.yaw)
}

function sameRoute(a,b){return a.line===b.line&&a.dir===b.dir}

// Changing service queues another train. A vehicle already at the platform
// must close its doors and pull away first.
export function requestService(game,route){
  const t=game.transit
  if(!t||t.train||!route)return
  const train=facingTrain(t)
  t.guide=null
  t.atExit=false
  train.queued=route
  if(train.phase==='waiting'){
    Object.assign(train,makeTrain(train.side,route),{queued:null})
  }else if(sameRoute(train,route)&&train.phase!=='leaving'&&train.phase!=='closing'){
    train.queued=null
    if(train.phase==='open')train.t=14
  }else if(train.phase==='open')train.t=Math.min(train.t,2.2)
  game.message(route.line.name+' · Next stop '+route.next,4)
}

function phase(train,key,t=0){train.phase=key;train.t=t}
const openingTime=1.15
function dwell(train,seconds){
  train.x=0;train.speed=0
  phase(train,'opening',openingTime)
  train.dwell=seconds
}

// Symmetric acceleration, cruise and braking. A short hop never has to
// reach the maximum speed. Travel uses game seconds and freezes in menus.
export function runProfile(length){
  const accel=2.55,speed=Math.min(26,Math.sqrt(accel*length))
  const ramp=speed/accel,duration=length/speed+ramp
  return {length,duration,at(time){
    const s=clamp(time,0,duration),left=duration-s
    if(s<ramp)return {metres:.5*accel*s*s,speed:accel*s}
    if(left<ramp)return {metres:length-.5*accel*left*left,speed:accel*left}
    return {metres:speed*(s-ramp/2),speed}
  }}
}
function trackAt(segment,at){
  const {points}=segment
  let i=1
  while(i<points.length-1&&points[i].at<at)i++
  const a=points[i-1],b=points[i],u=clamp((at-a.at)/(b.at-a.at||1))
  return {x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u)}
}
export function metroPosition(t){
  if(!t.run)return t.stop.point
  const {segment,metres}=t.run
  return trackAt(segment,t.train.dir===1?metres:segment.length-metres)
}

function depart(game,t,train){
  const {line,index,dir,next,to:key}=train
  const segment=line.segments[dir===1?index:index-1]
  const to=game.world.metro.byName.get(key)
  t.run={from:t.stop,to,segment,profile:runProfile(segment.length),metres:0,curve:0}
  phase(train,'riding')
  train.open=0
  game.say(game.world.metro.name||'Metro','Next stop, '+next+'.')
}

function arrive(game,t,train){
  const {from,to}=t.run
  const route=service(to,train.line,train.dir)||service(to,train.line,-train.dir)
  const end=route.dir!==train.dir
  const rotation=turn(from.yaw,to.yaw)
  game.player.yaw+=rotation
  game.emit('metroTurn',rotation)
  t.stop=to;t.run=null
  Object.assign(train,route)
  const other=platformTrains(to)[train.side===1?1:0]
  const reverse=service(to,train.line,-train.dir)
  if(reverse)Object.assign(other,makeTrain(-train.side,reverse,1.8))
  t.trains=train.side===1?[train,other]:[other,train]
  dwell(train,end?20:13)
  game.say(game.world.metro.name||'Metro',to.name+'.'+(!end?'':t.stop.id?' The rest of this line runs above ground or ends here. The train will turn back.':' End of this district. The train will turn back.'))
}

function tickTrain(game,t,train,dt){
  const mine=t.train===train
  const s=train.side
  if(train.phase==='riding'){
    train.t+=dt
    const run=t.run,span=run.segment.length
    const result=run.profile.at(train.t)
    run.metres=result.metres;train.speed=result.speed
    const d=train.dir===1?run.metres:span-run.metres
    const a=trackAt(run.segment,d-20),p=trackAt(run.segment,d),b=trackAt(run.segment,d+20)
    run.curve=Math.min(1,run.metres/60,(span-run.metres)/60)*clamp(turn(direction(a,p),direction(p,b)),-.35,.35)
    if(!run.announced&&span-run.metres<100){
      run.announced=true
      game.say(game.world.metro.name||'Metro','Approaching '+train.next+'.')
    }
    if(train.t>=run.profile.duration)arrive(game,t,train)
    return
  }
  if(train.phase==='waiting'){
    if(t.d<10&&t.stairs)return
    train.t-=dt
    if(train.t<=0)phase(train,'approach',8)
  }else if(train.phase==='approach'){
    train.t=Math.max(0,train.t-dt)
    train.x=-train.dir*88*(train.t/8)**2
    train.speed=2.75*train.t
    if(train.t===0)dwell(train,train.queued?2.5:17)
  }else if(train.phase==='opening'){
    train.t=Math.max(0,train.t-dt)
    train.open=1-train.t/openingTime
    if(train.t===0){
      phase(train,'open',train.dwell)
      if(mine||!t.train&&facingTrain(t)===train)game.emit('sound','doorsOpen')
      if(mine&&t.request)guideExit(game,t)
    }
  }else if(train.phase==='open'){
    const y=s*(t.d-edge(s))
    const threshold=mine&&y<.39
    if(threshold||t.guide?.train===train)train.t=Math.max(3,train.t)
    else train.t-=dt
    if(train.t<2&&!train.warned){
      train.warned=true
      if(mine||!t.train&&facingTrain(t)===train)game.emit('sound','doorsClose')
    }
    if(train.t<=0){phase(train,'closing',openingTime);train.warned=false}
  }else if(train.phase==='closing'){
    train.t=Math.max(0,train.t-dt)
    train.open=train.t/openingTime
    if(train.t===0){
      if(mine)depart(game,t,train)
      else phase(train,'leaving')
    }
  }else if(train.phase==='leaving'){
    train.t+=dt
    train.x=train.dir*1.375*train.t**2;train.speed=2.75*train.t
    if(train.t>=8){
      const routes=departures(t.stop).filter(r=>r.dir===train.dir)
      const i=routes.findIndex(r=>sameRoute(r,train))
      const route=train.queued||routes[(i+1)%routes.length]
      Object.assign(train,makeTrain(s,route,1.1),{queued:null})
    }
  }
}

export function facingTrain(t){
  if(t.train)return t.train
  return t.trains[t.d<platformCenter&&!t.stairs?1:0]
}
// A clear lane runs just inside the yellow strip on each platform edge.
const lane=side=>edge(side)-side*1.23
function guideExit(game,t){
  const train=t.train,side=train.side
  const x=nearest(doorPositions,t.x)
  const points=[[t.x,railCenter(side)],[x,railCenter(side)],[x,lane(side)]]
  if(side===-1){
    const bypass=x<0?-3.1:3.1
    points.push([bypass,lane(side)],[bypass,lane(1)])
  }
  points.push([0,lane(1)],[0,foot+3.1])
  t.request=false
  t.boarding=false
  t.seated=false
  t.guide={train,exit:true,points}
  game.emit('metroDoors')
}

export function toggleSeat(game){
  const t=game.transit
  if(!t?.train||t.guide)return
  const side=t.train.side,aisle=railCenter(side)
  t.boarding=false;t.showAisle=false
  if(t.seated){
    t.seated=false
    t.guide={points:[[t.x,aisle]]}
    game.emit('metroAisle')
    return
  }
  // These seats line up with clear sections of window across the aisle.
  const x=t.car+nearest([-4.42,-1.86,1.86,4.42],t.x-t.car)
  t.guide={sit:true,points:[[t.x,aisle],[x,aisle],[x,aisle+side*.57]]}
}

export function metroPrompt(t){
  if(t.guide)return {kind:'metro',label:'Stop walking'}
  const train=facingTrain(t)
  if(t.train){
    if(train.phase==='open'||train.phase==='opening')return {kind:'metro',label:'Step off at '+t.stop.name}
    return {kind:'metro',label:t.request?'Stay on the train':'Get off at '+train.next}
  }
  if(t.stairs||t.atExit)return null
  if(train.queued)return {kind:'metro',label:'View departures'}
  if(train.phase==='open')return {kind:'metro',label:'Board · '+train.next}
  return {kind:'metro',label:'View departures'}
}
export function metroAction(game){
  const t=game.transit,train=facingTrain(t)
  if(t.guide){t.guide=null;return}
  if(t.train){
    if(train.phase==='open')guideExit(game,t)
    else if(train.phase==='opening')t.request=true
    else t.request=!t.request
  }else if(!t.stairs&&train.phase==='open'&&!train.queued){
    const x=nearest(doorPositions,t.x)
    const d=lane(train.side)
    t.guide={train,points:[[t.x,d],[x,d],[x,railCenter(train.side)]]}
  }else game.emit('metroMap')
}

// Match the clearances of the stair base, signs, seats and waiting passengers.
function obstructed(x,d){
  if(Math.abs(x)<stairHalf+.3&&d>underpass&&d<foot)return true
  const inset=Math.min(d-nearEdge,farEdge-d)
  if(Math.abs(inset-2.4)<.56&&pylons.some(p=>Math.abs(x-p)<.55))return true
  if(Math.abs(inset-5.48)<1.02&&benches.some(p=>Math.abs(x-p)<1.91))return true
  return waiting.some((p,i)=>Math.abs(x-p)<.45&&Math.abs(d-(i%2?farEdge-2.25:nearEdge+2.14))<.45)
}

function walkStation(game,t,input,dt){
  const p=game.player
  const h=input.heading-t.stop.yaw
  const x=input.x||0,z=input.z||0
  let dx=x*Math.cos(h)-z*Math.sin(h),dd=z*Math.cos(h)+x*Math.sin(h)
  let step=dt*(input.sprint?4.75:2.6)
  if(x||z){t.guide=null;t.atExit=false;t.seated=false}
  if(t.train&&!t.guide&&!x&&!z&&t.train.side*(t.d-edge(t.train.side))<.39)t.boarding=true
  if(t.boarding){
    const side=t.train.side
    const gap=(railCenter(side)-t.d)*side
    // Finish crossing the threshold even if the player releases W midway.
    // A backwards step always wins, including before the train departs.
    if(dd*side<-.1||Math.abs(dx)>.25)t.boarding=false
    else if(gap>.001){
      dx=0;dd=side;step=Math.min(step,gap)
    }else{
      dx=dd=0
      if(!x&&!z)t.boarding=false
    }
  }
  if(t.train&&!t.guide&&!t.boarding&&!x&&!z&&t.showAisle){
    game.emit('metroAisle')
    t.showAisle=false
  }
  if(t.guide){
    const g=t.guide
    const [gx,gd]=g.points[0]
    dx=gx-t.x;dd=gd-t.d
    const d=Math.hypot(dx,dd)
    step=Math.min(d,dt*2.65)
    if(d<=step){
      g.points.shift()
      if(!g.points.length){
        t.guide=null
        if(g.exit){
          game.emit('metroView',t.stop.yaw+Math.PI)
          t.atExit=true
        }
        if(g.sit){
          t.seated=true
          game.emit('metroDoors')
        }
      }
    }
  }
  const len=Math.hypot(dx,dd)
  if(!len||!Number.isFinite(len)){p.speed=0;return}
  const oldX=t.x,oldD=t.d
  const nx=t.x+dx/len*step,nd=t.d+dd/len*step
  if(t.stairs){
    const half=t.stop.half&&nd<8.4?t.stop.half:stairHalf
    t.x=clamp(nx,-half+.22,half-.22)
    t.d=nd
    if(t.d>=foot)t.stairs=false
  }else if(t.train){
    const train=t.train,side=train.side
    const door=nearest(doorPositions,nx),y=side*(nd-edge(side))
    const aisle=railCenter(side)
    if(Math.abs(t.d-aisle)<=.68||Math.abs(nx-door)<.63)t.x=clamp(nx,t.car-9.05,t.car+9.05)
    const besideDoor=Math.abs(t.x-nearest(doorPositions,t.x))<.63
    const limit=besideDoor?1.21:.68
    const open=train.phase==='open'&&besideDoor
    if(open&&y<0){
      t.train=null;t.car=null;t.d=nd;t.request=false;t.showAisle=false;t.boarding=false
      train.t=Math.max(train.t,5)
      if(t.guide?.exit)t.guide.train=null
    }else{
      const min=open?0:1.65-limit
      t.d=edge(side)+side*clamp(y,min,1.65+limit)
      if(!t.guide&&y>=0&&y<.39&&side*dd>=0)t.boarding=true
    }
  }else{
    if(!obstructed(nx,t.d))t.x=clamp(nx,-platformHalf+.79,platformHalf-.79)
    if(t.d>=foot&&nd<foot&&Math.abs(t.x)<=stairHalf-.22){
      t.stairs=true;t.d=nd
    }else{
      if(!obstructed(t.x,nd))t.d=clamp(nd,nearEdge+.24,farEdge-.24)
      const side=nd>platformCenter?1:-1
      const train=t.trains[side===1?0:1],door=nearest(doorPositions,t.x)
      if(train.phase==='open'&&!train.queued&&Math.abs(t.x-door)<.63&&side*(nd-edge(side))>-.25){
        t.d=nd
        if(side*(nd-edge(side))>=0){
          t.train=train;t.car=nearest(cars,t.x)
          t.boarding=!t.guide;t.showAisle=true
          train.t=clamp(train.t,4,6)
          game.emit('sound','step')
        }
      }
    }
  }
  const moved=Math.hypot(t.x-oldX,t.d-oldD)
  p.speed=moved/dt
  if(t.guide&&moved<1e-5&&step>1e-4)t.guide=null
  p.yaw=input.heading-Math.atan2(x,z)
  const oldStride=Math.floor(p.stride/Math.PI)
  p.stride+=moved*Math.PI/(t.stairs?.42:.65)
  if(Math.floor(p.stride/Math.PI)!==oldStride)game.emit('step')
}

function syncPosition(game,t){
  const p=game.player
  const here=along(t.stop,t.x,t.d)
  if(t.run){
    const {segment,metres,from,to}=t.run
    const first=t.train.dir===1?0:segment.length,last=segment.length-first
    const track=metroPosition(t)
    // Ease the short offset between the game concourse and the mapped rails
    // at both ends. Crossing a station boundary never jumps the player.
    const a=trackAt(segment,first),b=trackAt(segment,last)
    const f=along(from,t.x,t.d),g=along(to,t.x,t.d)
    const u=metres/segment.length
    here.x=track.x+lerp(f.x-a.x,g.x-b.x,u)
    here.z=track.z+lerp(f.z-a.z,g.z-b.z,u)
  }
  Object.assign(p,here,{deck:t.stairs?floorAt(t.d):platformY})
  if(t.stairs&&t.d<0){
    game.transit=null
    p.deck=0;p.speed=0
    if(t.stop.entries&&!t.stop.entries.length)Object.assign(p,clearSpot(game.world,p,.4,40)||{})
    game.message(t.stop.name+' · Street level',3)
  }
}
export function tickMetro(game,input,dt){
  const t=game.transit
  if(t.run)tickTrain(game,t,t.train,dt)
  else for(const train of t.trains)tickTrain(game,t,train,dt)
  walkStation(game,t,{...input,heading:input.heading??t.stop.yaw},dt)
  syncPosition(game,t)
}
