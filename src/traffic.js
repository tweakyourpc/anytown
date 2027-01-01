import {yieldToAnimals} from './herd.js'
import {deck,sameLevel,setRelief} from './elevation.js'
import {random,clamp,distance,direction,forward,turn,lerp,project} from './math.js'
import {blocked,greenLeft,setParking,stopSign} from './world.js'
import {sidewalkPath} from './roads.js'
import {models} from './vehicles.js'
import {contact,drift,rejoin} from './collisions.js'
import {briskRoads,keepGap,lanesOf,pass,roadPace,roadSpeed,seen,steerOver} from './passing.js'

const coats=['#d2ac67','#4b6675','#276460','#494252','#e0d8c6','#762f2a','#28658e','#b34522','#8e8c88']
const kinds=['compact','compact','pickup','sedan','sedan','sedan','van','wagon']
const names=['Jo','Sam','Eddie','Lin','Gwen','Edna','Mack','Al','Ruth','Lena','Pat','Dan','Tess','Emmett','Jules','Rae','Bill','Mae','Casey','Gus','June','Vern','Les','Sunny']
export const walkingMode='Walk & drone'
export const trafficLevel=profile=>profile.mode===walkingMode?'Off':profile.traffic||'Light'
export const trafficCap=profile=>({Light:10,Busy:40,Off:0})[trafficLevel(profile)]
export function ride(type,p,id,color,owned=false){
  return {type,id,x:p.x,z:p.z,yaw:p.yaw||0,phase:random(id)()*9,color,owned,speed:0,steer:0,
    odo:0,roll:0,pitch:0,home:{x:p.x,z:p.z},animal:!!models[type].animal,ai:false}
}
function pedestrian(id,name,p,yaw,random,extra={}){
  const b=random()
  const build=b<.17?.88:b<.52?1:b<.72?1.14:b<.91?1.32:1.52
  return {id,name,...p,yaw,phase:random()*6.28,stride:random()*3,speed:0,pace:random.range(.89,1.54)/(build>1.25?1.22:1),
    scale:random.range(.923,1.086),build,kind:'easy',...extra}
}
const shadyNames=['Rook','Dutch','Slim','Weasel','Monty','Vic','Nails','Lucky','Sketch','Boone','Rita','Jinx']
export function urbanity(world,origin){
  if(!world.osm)return .12
  let count=0,tall=0,floor=0
  for(const b of world.buildings){
    const x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2
    if(Math.abs(x-origin.x)>350||Math.abs(z-origin.z)>350)continue
    count++;if(b.height>=16)tall++
    floor+=(b.x1-b.x0)*(b.z1-b.z0)
  }
  if(!count)return 0
  return clamp(tall/count*3.2+Math.max(0,floor/490000-.25)*.8)
}
// Vehicles a day on each class of road, in open country and in a big city. These are typical values, not counts.
const daily={trunk:[4000,30000],primary:[2800,22000],secondary:[900,12000],tertiary:[700,5000],minor:[120,900],unclassified:[90,1500],residential:[90,800],living_street:[40,300],service:[15,250],ramp:[1200,9000]}
const kindOf=s=>s.kind||(s.width>=12?'primary':s.width>=9?'secondary':s.width>=7.5?'tertiary':'residential')
export function volumeOf(s,town=0){
  if(s.gravel)return 40
  const [open,city]=daily[kindOf(s)]||daily.residential
  return open*(city/open)**town
}
// 0 in open country, about a half in a small town, 1 in a big city.
function settled(world,origin,busy){
  let count=0
  for(const b of world.buildings)if(Math.abs((b.x0+b.x1)/2-origin.x)<350&&Math.abs((b.z0+b.z1)/2-origin.z)<350)count++
  return clamp(clamp(count/160)*.55+busy*.6)
}
const around=290
// Nothing moving is placed within `clear` metres of the origin.
export function population(world,profile,origin=world.spawn,clear=0,moment=0){
  const rng=random(world.seed+'-life'),busy=urbanity(world,origin)
  const walking=world.falls||profile.mode===walkingMode,level=trafficLevel(profile),light=level==='Light'
  setParking(world,level)
  setRelief(world,world.water?.dem&&!world.field?world.terrainHeight:profile.terrain==='Level'||(!profile.terrain&&walking&&!world.field)?undefined:world.terrainHeight)
  const start=walking&&world.walkSpawn||world.spawn
  const cars=walking?[]:[ride('compact',world.startCar,'mazda',profile.color||'#348a88',true)]
  const people=[]
  const player=pedestrian('traveler',profile.appearance?.name||'Traveler',start,start.yaw,rng,{player:true,scale:1.047,build:1,appearance:profile.appearance})
  if(world.falls||world.id==='foundry-track')return {player,people,cars,expected:0}
  if(!walking&&profile.unlocked?.includes('roadster')){
    const p=forward(world.startCar,world.startCar.yaw,6.39)
    if(!blocked(world,p,1.07))cars.push(ride('roadster',{...p,yaw:world.startCar.yaw},'movie-roadster','#d72719',true))
  }
  for(const [i,v] of world.rides.entries()){
    if(walking||world.osm&&(level==='Off'||light&&i%3))continue
    const {animal}=models[v.type]
    if(cars.some(other=>distance(other,v)<(animal?1.6:5)))continue
    if(blocked(world,v,animal?.5:1))continue
    cars.push(Object.assign(ride(v.type,v,'park'+i,v.color,v.owned),v.unlock?{unlock:v.unlock}:{},v.rental?{rental:true}:{}))
  }
  const nearby=world.osm?[...world.streets.near(origin,around)]:[]
  const segments=(nearby.length?nearby:[...world.segments]).sort((a,b)=>distance(a,origin)-distance(b,origin))
  briskRoads(world,segments)
  if(!world.osm){
    people.push(pedestrian('marv','Marv',{x:-4.79,z:-7.63},.51,rng,{vendor:'shop'}))
    people.push(pedestrian('june','June',{x:3.26,z:-7.83},-.23,rng,{vendor:'diner'}))
  }
  function addWalker(seg,side,fraction){
    const path=sidewalkPath(world,seg,side)
    if(distance(...path)<5)return
    const [a,b]=path
    const p={x:lerp(a.x,b.x,fraction),z:lerp(a.z,b.z,fraction)}
    if(blocked(world,p,.31) || distance(p,player)<1.6 || distance(p,origin)<clear*.6)return
    const i=people.length
    const id=world.projection?'walker-'+Math.round(p.x)+'-'+Math.round(p.z):'town'+i
    const roll=rng()
    if(roll<.14){
      const spot=fraction<.5?a:b
      const q=forward(spot,direction(a,b),fraction<.5?2.2:-2.2)
      if(blocked(world,q,.31))return
      people.push(pedestrian(id,shadyNames[i%shadyNames.length],q,direction(q,{x:(a.x+b.x)/2,z:(a.z+b.z)/2}),rng,
        {kind:'shady',path:null,street:seg,lean:rng.range(-.07,.07)}))
      return
    }
    people.push(pedestrian(id,names[i%names.length],p,direction(p,b),rng,
      {path,street:seg,next:rng()<.5?1:0,wait:rng()<.12?rng()*4:0,kind:roll<.34?'grump':'easy'}))
  }
  const cap=world.osm?Math.round(1+42*busy**3.2):14
  // The inner side of a divided road is a median, not a sidewalk.
  const median=(seg,side)=>{
    const mid=forward(seg.a,seg.yaw,seg.len/2,side*(seg.width/2+3))
    for(const s of world.streets.near(mid,30)){
      if(s===seg||Math.abs(Math.sin(s.yaw-seg.yaw))>.35)continue
      if(project(mid,s.a,s.b).d<s.width/2+9)return true
    }
    return false
  }
  for(const seg of segments){
    if(seg.len<16 || !seg.sidewalk || people.length>=cap)continue
    const count=Math.min(3,Math.max(1,Math.floor(seg.len/(world.osm?34:30))))
    for(let i=0;i<count;i++){
      const f=(i+rng.range(.18,.82))/count
      if(rng()<.62&&!median(seg,1))addWalker(seg,1,f)
      if(rng()<.38&&!median(seg,-1))addWalker(seg,-1,1-f)
    }
  }
  if(level==='Off')return {player,people,cars,expected:0}
  let moving=0
  const extra=clear?waiting:0
  function addTraffic(seg,ahead,fraction,model,paint){
    if(moving>=trafficCap(profile)+extra)return
    const from=ahead?seg.a:seg.b
    const edge=from.exits.find(it=>it.seg===seg)
    if(!edge)return
    const p=lane(edge,fraction*seg.len)
    if(blocked(world,p,1) || cars.some(c=>distance(p,c)<(light&&c.ai?23:4.3)) || distance(p,origin)<Math.max(clear,light?18:5))return
    const type=model || (busy>.55&&rng()<.14?'taxi':rng.pick(kinds))
    const car=ride(type,{...p,yaw:edge.yaw},'traffic'+cars.length,type==='taxi'?'#efa821':paint||rng.pick(coats))
    Object.assign(car,{deck:deck(edge.seg,ahead?fraction:1-fraction,p),ai:true,edge,progress:seg.len*fraction,speed:rng.range(3.9,6.86),local:rng.range(6.8,10.2),rng:random(car.id)})
    car.zeal=.82+(car.local-6.8)*.065
    car.pace=roadPace(seg,car)
    if(seg.brisk)car.speed=car.pace*.92
    cars.push(car)
    moving++
  }
  // Convert daily counts to a daytime spacing, with a bounded local budget.
  // A divided street carries half the two-way volume on each carriageway.
  const arterial=segments.filter(s=>s.aadt||s.kind==='motorway')
  let density=0
  for(const seg of arterial){
    const freeway=seg.kind==='motorway'
    const speed=freeway?26:(seg.mph||35)*.39
    const spacing=(freeway?72:clamp(3600*speed/(seg.aadt*.074)*(seg.oneway?2:1),23,140))*(light?3.4:1)
    const originAt=project(origin,seg.a,seg.b).t*seg.len
    const start=Math.max(8,originAt-225),stop=Math.min(seg.len-8,originAt+225)
    if(stop<=start)continue
    density+=(stop-start)/spacing
    for(let d=start+rng()*spacing;d<stop&&moving<(light?7:26)+extra;d+=spacing){
      const count=cars.length
      addTraffic(seg,seg.oneway?seg.oneway>0:rng()<.5,d/seg.len)
      if(cars.length>count){
        const v=cars.at(-1)
        v.zeal=rng.range(.82,1.04)
        v.pace=roadPace(seg,v)
        v.speed=v.pace*.77
        // The faster half starts out in the second lane.
        const {count:lanes,width}=lanesOf(seg)
        if(lanes>1&&v.zeal>.93){
          const q=lane(v.edge,v.progress,width)
          if(!blocked(world,q,1))Object.assign(v,q,{lane:1,shift:width})
        }
      }
    }
  }
  // A quarter fewer cars than the counts suggest: streets stay lively and junctions stay clear.
  const budget=Math.min(24,Math.round(.75*(6+31*busy+density*.72)))
  const target=world.osm?(arterial.length?budget:Math.round(.75*(8+31*busy))):9
  // On real maps a road gets the cars it would carry: some 7 % of the day's traffic in an hour.
  let expected=density
  if(world.osm){
    const town=settled(world,origin,busy),most=(light?Math.ceil(target*.3):target)+extra,chance=random(world.seed+'-road-'+[Math.round(origin.x),Math.round(origin.z),moment].join())
    for(const seg of segments){
      if(seg.aadt||seg.kind==='motorway'||seg.len<15||seg.width<(world.wild?4:5.5))continue
      const foot=project(origin,seg.a,seg.b),half=Math.sqrt(Math.max(0,around**2-foot.d**2)),at=foot.t*seg.len
      const start=Math.max(seg.a.radius+7,at-half),stop=Math.min(seg.len-seg.b.radius-7,at+half)
      if(stop<=start)continue
      const cars=(stop-start)*volumeOf(seg,town)*.0525/3600/roadSpeed(seg)*(light?1:2.5)
      expected+=cars
      for(let n=Math.floor(cars+chance());n>0&&moving<most;n--)addTraffic(seg,seg.oneway?seg.oneway>0:chance()<.5,(start+chance()*(stop-start))/seg.len)
    }
  }else for(const seg of segments){
    if(seg.aadt||seg.kind==='motorway')continue
    if(moving>=(light?Math.ceil(target*.3):target)+extra)break
    if(seg.len<15 ||seg.width<5.5)continue
    if(seg.name==='Main Street' && seg.b.x===16){
      addTraffic(seg,true,.637,'sedan','#233654')
      addTraffic(seg,false,.111,'pickup','#ae3424')
      addTraffic(seg,false,.56,'van','#d3c5aa')
    }else{
      addTraffic(seg,seg.oneway?seg.oneway>0:rng()<.5,rng.range(.22,.77))
      if(seg.len>=37 && !seg.oneway)addTraffic(seg,rng()<.5,rng.range(.23,.82))
    }
  }
  return {player,people,cars,expected}
}

// Put a moving car on the same street of a newly loaded map.
function adopt(world,v){
  let best=null,near=4
  for(const seg of world.streets.near(v,8))for(const from of [seg.a,seg.b]){
    const edge=v.edge&&from.exits.find(e=>e.seg===seg)
    if(!edge||Math.abs(turn(v.edge.yaw,edge.yaw))>.3)continue
    const progress=clamp((v.x-from.x)*Math.sin(edge.yaw)+(v.z-from.z)*Math.cos(edge.yaw),0,edge.len)
    const t=progress/edge.len,d=distance(v,lane(edge,progress,v.shift))+Math.abs((v.deck||0)-deck(seg,from===seg.a?t:1-t))
    if(d<near){near=d;best={edge,progress}}
  }
  if(best)Object.assign(v,best,{previous:null,cleared:null,waited:0,bypassSide:0,bypassBlocker:null},v.knock?{}:{rejoin:{x:0,z:0,from:{x:v.x,z:v.z,yaw:v.yaw},t:0}})
  return !!best
}
// Traffic and walkers for the next stretch. Cars are drawn out to 110 m and people
// to 64 m, so whoever is in view stays and newcomers start beyond that.
const inView=112
// Most cars placed out of sight never meet the player, so it takes more of them.
const waiting=20
export function renew(game,world){
  const here=game.body,{cars,people,expected}=population(world,game.profile,here,inView,Math.floor(game.time))
  const keep=game.cars.filter(v=>v===game.vehicle||v.owned||v.id===game.job?.vehicle||
    distance(v,here)<(v.ai?215:inView+20)&&(!v.ai||game.world===world||adopt(world,v)))
  for(const v of keep){
    if(!v.ai)v.edge=v.previous=null
    if(world!==game.world){v.route=[];v.refresh=0}
  }
  // Never more on the road than it carries, however often the map moves on.
  const most=trafficCap(game.profile)+(trafficCap(game.profile)&&waiting)
  const dice=random([world.seed,Math.round(here.x/600),Math.round(here.z/600),Math.floor(game.time/60)].join())()
  let room=(world.osm?Math.min(most,Math.floor(expected+dice)):most)-keep.filter(v=>v.ai).length
  const fresh=cars.filter(v=>!v.owned&&!keep.some(k=>distance(k,v)<5)&&distance(v,here)>=inView&&(!v.ai||room-->0))
  for(const car of fresh)car.id+='-'+Math.floor(game.time)
  game.cars=keep.concat(fresh)
  const locals=game.people.filter(p=>distance(p,here)<80)
  game.people=locals.concat(people.filter(p=>distance(p,here)>=inView*.6&&!locals.some(k=>distance(k,p)<2)))
}

// `shift` is how far left of the right lane a car drives.
export function lane(edge,progress,shift=0){
  return forward(edge.from,edge.yaw,progress,shift-edge.seg.laneOffset)
}
function chooseEdge(car){
  const exits=car.edge.to.exits, free=exits.filter(q=>!q.seg.closed),ways=(free.length?free:exits).filter(q=>q.to!==car.edge.from)
  const onward=ways.some(q=>q.seg.width>=5)?ways.filter(q=>q.seg.width>=5):ways
  if(!onward.length)return free[0]||exits[0]
  const straight=onward.find(q=>Math.abs(turn(car.edge.yaw,q.yaw))<.42)
  if(!straight)return car.rng.pick(onward)
  // Most stay on their road. Few leave a highway for a lane.
  const others=onward.filter(q=>q!==straight),side=others.reduce((n,q)=>n+volumeOf(q.seg),0)
  return !others.length||car.rng()<Math.max(.72,1-side/(volumeOf(straight.seg)+side))?straight:car.rng.pick(others)
}

// A car may enter a junction once nobody inside it, committed to it, or about to arrive would cross its path.
function clearAhead(game,v,node,through=false){
  for(const o of game.cars){
    if(!sameLevel(o,v)||o===v||o.animal||o.lift>1.5)continue
    const d=distance(o,node)
    if(d>node.radius+45+Math.max(0,Math.abs(o.speed)-10)*4)continue
    const parallel=Math.abs(Math.sin(turn(v.yaw,o.yaw)))<.5
    if(through&&parallel)continue
    const moving=Math.abs(o.speed)>.2
    if(d<node.radius+2.5&&moving&&!(parallel&&distance(o,v)>6))return false
    if(o.ai&&o.cleared===node&&o.edge?.to===node&&(Math.abs(o.speed)>1||d<node.radius+2.5))return false
    const coming=Math.sin(o.yaw)*(node.x-o.x)+Math.cos(o.yaw)*(node.z-o.z)>0
    if(!coming||Math.abs(o.speed)<1)continue
    if(o.ai&&o.cleared!==node&&(through||o.edge&&o.edge.to===node&&stopSign(game.world,node,o.edge.seg)
      &&((o.waited||0)<(v.waited||0)||(o.waited||0)===(v.waited||0)&&o.id>v.id)))continue
    if(Math.max(0,d-node.radius)/Math.abs(o.speed)<(through?3:4.5))return false
  }
  return true
}

// The rules every driver follows approaching a junction: red lights, stop signs, then right of way.
export function lights(game,v,node,yaw,left,desired){
  const light=greenLeft(node,yaw,game.time),stopAt=left-node.radius-4.68
  const amber=light>0&&light<3&&v.speed*v.speed/9<stopAt
  if((light<=0||amber) && left>node.radius+3.38)desired=Math.min(desired,Math.max(0,stopAt*1.14),Math.sqrt(7*Math.max(0,stopAt)))
  return desired
}
export function obey(game,v,node,seg,yaw,left,desired,dt){
  const line=node.radius+3.7
  desired=lights(game,v,node,yaw,left,desired)
  if(node.links.length<3||v.cleared===node)return desired
  if(stopSign(game.world,node,seg)){
    if(left>line)desired=Math.min(desired,Math.max(0,(left-line)*1.1),Math.sqrt(7*Math.max(0,left-line)))
    if(left<line+1.6){
      desired=0
      if(Math.abs(v.speed)<.4)v.waited=(v.waited||0)+dt
      if(v.waited>1.3&&clearAhead(game,v,node))v.cleared=node
    }
  }else if(left<line-.5||v.speed*v.speed/15>left-line)v.cleared=node
  else if(left<line+6){
    if(clearAhead(game,v,node,true))v.cleared=node
    else desired=Math.min(desired,Math.max(0,(left-line)*1.1))
  }
  return desired
}

function place(v){
  const p=lane(v.edge,v.progress,v.shift)
  if(v.previous && v.progress<4){
    const prior=lane(v.previous,v.previous.len,v.shift)
    p.x=lerp(prior.x,p.x,.14+v.progress*.215);p.z=lerp(prior.z,p.z,.14+v.progress*.215)
  }
  return p
}

function cruise(game,v,dt){
  const {edge}=v,left=edge.len-v.progress,signal=edge.to
  let desired=v.pace
  // On a fast road the turn is chosen early and braked for. Straight on, nobody slows down.
  if(edge.seg.brisk){
    if(left<75){
      if(v.next?.of!==edge)v.next={of:edge,to:chooseEdge(v)}
      const bend=v.next.to?Math.abs(turn(edge.yaw,v.next.to.yaw)):0,slow=v.next.to?.seg.brisk?0:roadPace(v.next.to?.seg||edge.seg,v)
      if(bend>.3)desired=Math.min(desired,Math.sqrt((bend>.8?5.7:13)**2+5*Math.max(0,left-4)))
      else if(slow)desired=Math.min(desired,Math.sqrt(slow*slow+5*left))
    }
  }else if(left<6&&edge.seg.kind!=='motorway'&&edge.to.links.length>2)desired=Math.min(desired,5.7)
  // Nobody waits for ever. Stopped for 6 s, not at a red light: the car nearby that has waited longest simply goes, for 3 s, through whatever is in the way.
  const red=greenLeft(signal,edge.yaw,game.time)<=0&&left>signal.radius+3
  v.jam=Math.abs(v.speed)>.4||red?0:(v.jam||0)+dt
  if(v.jam>6&&!(v.goes>game.time)&&!game.cars.some(o=>o!==v&&o.ai&&Math.abs(o.x-v.x)+Math.abs(o.z-v.z)<24&&(o.goes>game.time||(o.jam||0)>v.jam||o.jam===v.jam&&o.id<v.id)))v.goes=game.time+3
  const goes=v.goes>game.time
  if(goes){v.cleared=signal;v.faceoff=0}
  desired=obey(game,v,signal,edge.seg,edge.yaw,left,desired,dt)
  const sight=14+Math.max(0,v.speed)*2.6
  let facing=null,blocker=null,lead=null
  for(const other of game.cars){
    if(v===other||other.animal||Math.abs(v.x-other.x)>sight||Math.abs(v.z-other.z)>sight||!sameLevel(v,other))continue
    const p=seen(v,other),z=p.ahead,angle=Math.abs(p.angle)
    if(z<.18||z>sight||Math.abs(p.side)>1.903)continue
    if(z<13){
      if(other.ai&&other.edge!==edge&&other.id>v.id&&angle>.57)continue
      if(angle>2.4&&Math.abs(other.speed)<.3&&z<9)facing=other
      if(z<8&&Math.abs(other.speed)<.5)blocker=other
    }else if(Math.abs(other.speed)<.5?Math.abs(p.side)>1.4||z>left:angle>.4)continue
    const along=angle<.57?Math.max(0,p.along):0
    desired=Math.min(desired,keepGap(along,z-5.24))
    if(!lead||z<lead.ahead)lead={ahead:z,along}
  }
  desired=pass(game,v,lead,desired,dt,over=>!blocked(game.world,lane(edge,Math.min(edge.len,v.progress+5),over),1.05,v.deck||0))
  // Someone on foot in the lane: brake early, and hard if need be.
  const onFoot=!game.vehicle&&!(game.player.lift>2)&&sameLevel(v,game.player)&&seen(v,game.player)
  const walker=onFoot&&onFoot.ahead>0&&onFoot.ahead<Math.min(sight,Math.max(14,left+2))&&Math.abs(onFoot.side)<1.6
  if(walker)desired=Math.min(desired,keepGap(0,onFoot.ahead-4.9))
  // Blocked by a stopped car (often the player): steer around it if a side is clear.
  const close=onFoot&&distance(v,game.player)<6&&Math.abs(turn(v.yaw,direction(v,game.player)))<.44
  if(!blocker&&close)blocker=game.player
  if(blocker&&(Math.abs(v.speed)<1.2||(blocker.hazards&&Math.abs(v.speed)<7))&&v.progress>1){
    if(!v.bypassSide){
      const clear=side=>{
        const q=lane(v.edge,Math.min(v.edge.len,v.progress+4.5),(v.shift||0)+side*2.15)
        return !blocked(game.world,q,1.05,v.deck||0)&&game.cars.every(o=>o===v||o===blocker||distance(o,q)>2.2)
      }
      const l=clear(-1),r=clear(1)
      v.bypassSide=l&&r?(lanesOf(edge.seg).count>1?1:v.rng()<.5?-1:1):l?-1:r?1:0
      if(v.bypassSide){v.bypassBlocker=blocker;v.bypassFrom=v.shift||0}
    }
    if(v.bypassSide)desired=Math.max(desired,Math.min(v.pace,3.4))
  }
  if(v.bypassSide&&v.bypassBlocker){
    const bk=v.bypassBlocker
    const rel=(bk.x-v.x)*Math.sin(v.edge.yaw)+(bk.z-v.z)*Math.cos(v.edge.yaw)
    if(rel<-5.4||distance(bk,v)>16){v.bypassSide=0;v.bypassBlocker=null}
  }
  // Nose to nose with a stopped car: give way by backing up a little.
  v.faceoff=facing&&Math.abs(v.speed)<.3?(v.faceoff||0)+dt:0
  if(v.faceoff>2.5&&v.progress>1){
    const was=v.progress
    v.progress=Math.max(0,v.progress-dt*1.5)
    const p=place(v)
    if(game.cars.some(o=>o!==v&&!o.animal&&Math.abs(o.x-v.x)+Math.abs(o.z-v.z)<9&&contact({...v,...p},o)&&!contact(v,o)))v.progress=was
    else{v.x=p.x;v.z=p.z}
    if(v.faceoff>6)v.faceoff=0
    return
  }
  if(close&&!v.bypassSide)desired=0
  if(goes&&!close)desired=Math.max(desired,Math.min(v.pace,4.5))
  v.speed+=clamp(desired-v.speed,-(walker?13:7.6)*dt,2.23*dt)
  const was=v.progress,from=v.edge,before=v.previous,shift=v.shift||0
  const sway=clamp(steerOver(v,dt),-.3,.3)
  v.odo+=v.speed*dt;v.progress+=v.speed*dt
  if(v.progress>=edge.len){
    const next=v.next?.of===edge?v.next.to:chooseEdge(v)
    v.next=null
    if(!next){v.ai=false;v.speed=0;return}
    v.progress-=edge.len
    v.edge=next
    v.previous=edge
    v.waited=0
    v.pace=roadPace(next.seg,v)
  }
  let p=place(v)
  const yaw=v.yaw+turn(v.yaw,v.edge.yaw+sway)*Math.min(1,(v.rejoin?2.2:4.4)*dt)
  const hits=q=>yieldToAnimals(game,v,q,yaw,models[v.type].size)||game.cars.some(o=>{
    if(!sameLevel(o,v)||o===v||o.animal||o.lift>1.5||Math.abs(o.x-v.x)+Math.abs(o.z-v.z)>9)return false
    const next=contact({...v,...q,yaw},o)
    if(!next)return false
    // The car whose turn it is may brush past a stuck one, never drive into it.
    if(v.goes>game.time&&o.ai&&next.depth<.18)return false
    const now=contact(v,o)
    return !now||next.depth>now.depth+.002
  })
  if(hits(p)){
    v.progress=was;v.edge=from;v.previous=before;v.speed=0;v.shift=shift
    v.stuck=(v.stuck||0)+dt
    if(v.stuck>4&&v.progress>.5){
      v.progress-=dt*1.4
      if(hits(place(v)))v.progress=was
    }
    p=place(v)
    if(hits(p))p={x:v.x,z:v.z}
  }else v.stuck=0
  p=rejoin(v,p,dt)
  if(!v.stuck)v.yaw=yaw
  v.x=p.x;v.z=p.z
  const t=clamp(v.progress/v.edge.len)
  v.deck=deck(v.edge.seg,v.edge.from===v.edge.seg.a?t:1-t,v)
}

function walk(game,p,dt){
  if(p.street)p.deck=deck(p.street,project(p,p.street.a,p.street.b).t,p)
  if(p.stun>0){p.wave=false;p.speed=0;return}
  if(p.kind==='shady'&&!p.talk){
    const d=distance(p,game.body)
    p.look=d<11?clamp(turn(p.yaw,direction(p,game.body)),-1.1,1.1):0
  }
  const stop=p.wait>0 || p.talk>0 || !p.path
  if(p.wait>0)p.wait-=dt
  if(p.talk>0){
    p.talk-=dt
    p.yaw+=turn(p.yaw,direction(p,game.player))*Math.min(1,dt*5.7)
    p.wave=p.talk>2.29
  }else p.wave=false
  if(stop){p.speed=0;return}
  if(distance(p,p.path[p.next])<.45){p.next=1-p.next;p.wait=1.1+p.phase*.46;return}
  const target=p.path[p.next]
  const run=(p.health??1)<1 && distance(p,game.body)<12
  let angle=direction(p,target)
  if(run)angle=direction(game.body,p)
  const speed=run?3.68:p.pace
  let next=forward(p,angle,speed*dt)
  for(const q of [game.body,...game.people]){
    if(q===p || Math.abs(q.x-p.x)>1.25 || Math.abs(q.z-p.z)>1.25)continue
    if(distance(p,q)<.73){
      const perp=turn(angle,direction(p,q))
      if(Math.abs(perp)<1.3){
        angle+=perp>0?-1.24:1.24
        next=forward(p,angle,speed*dt)
      }
    }
  }
  if(blocked(game.world,next,.28)){
    p.next=1-p.next;p.wait=.92;p.speed=0;return
  }
  Object.assign(p,next)
  p.speed=speed
  p.stride+=dt*speed*Math.PI/((.564+.244*clamp((speed-1.7)/3.3))*p.scale)
  p.yaw+=turn(p.yaw,angle)*Math.min(1,dt*8.96)
}

export function moveNPCs(game,dt){
  const focus=game.focus
  if(game.cars.some(v=>v.towAt<game.time&&distance(v,focus)>35))game.cars=game.cars.filter(v=>!(v.towAt<game.time&&distance(v,focus)>35))
  for(const v of game.cars){
    if(v===game.vehicle || v.lift || Math.abs(v.x-focus.x)>220||Math.abs(v.z-focus.z)>220)continue
    if(v.knock)drift(game,v,dt)
    else if(v.ai)cruise(game,v,dt)
    else if(v.animal && !v.tamed){
      const on=Math.cos(game.time*.291+v.phase)>.2
      const yaw=v.phase+game.time*.181
      const target=forward(v.home,yaw,2.321)
      if(on && distance(v,target)>.4){
        v.yaw+=turn(v.yaw,direction(v,target))*dt*2
        const n=forward(v,v.yaw,dt*.45)
        if(!blocked(game.world,n,.6)){Object.assign(v,n);v.speed=.45;v.odo+=dt*.45}
      }else v.speed=0
    }
  }
  for(const p of game.people){
    if(Math.abs(p.x-focus.x)>95 || Math.abs(p.z-focus.z)>95) continue
    walk(game,p,dt)
  }
}
