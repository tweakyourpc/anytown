import {draw,landsAround,meets,regionOf} from './fauna-life.js'
import {crossers} from './silhouettes.js'
import {position} from './geography.js'
import {BAY,clearBays,reserve} from './bays.js'
import {clearOfRoads} from './clearance.js'
import {deck} from './elevation.js'
import {american,flagOf} from './nation.js'
import {hash,bounds,direction,distance,forward,Grid,inside,polygonDistance,project,random,rect} from './math.js'

const paints=['#e9e9e4','#e9e9e4','#c5c8cb','#c5c8cb','#1d1f22','#1d1f22','#6c7075','#24365c','#8e1f1f','#b9ad92','#3d4d3f','#5b2730']
const bodies=['sedan','sedan','sedan','suv','suv','pickup','hatch']
const across=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))

export function aisleLots(world){
  for(const aisle of world.aisles||[]){
    for(let i=1;i<aisle.points.length;i++){
      const a=aisle.points[i-1],b=aisle.points[i],len=distance(a,b)
      if(len<7)continue
      const c={x:(a.x+b.x)/2,z:(a.z+b.z)/2}
      world.lots.push({points:rect(c.x,c.z,17.4,len+2,direction(a,b)),aisle:true})
    }
  }
}

function onStreet(world,p,margin){
  for(const s of world.streets.near(p,14))if(project(p,s.a,s.b).d<s.width/2+margin)return true
  return false
}

export function parkedCars(world,blocked){
  const rng=random(world.id+'-parked')
  const cars=[],max=1400,rows=[],taken=new Grid(12)
  let count=0
  // Every bay that fits is painted, whether a car stands in it or not.
  const bay=(row,p,yaw)=>{
    if(count>=6000||blocked(world,p,1.3)||onStreet(world,p,2.2)||[...taken.near(p,3)].some(q=>distance(p,q)<2.4))return
    const b={x:p.x,z:p.z,yaw};row.push(b);taken.add(b);count++
  }
  const park=(p,yaw)=>{
    if(cars.length>=max || blocked(world,p,1.3) || onStreet(world,p,2.2))return
    const shape=rect(p.x,p.z,1.9,4.6,yaw)
    for(const q of cars)if(Math.abs(q.x-p.x)<2.4&&Math.abs(q.z-p.z)<2.4)return
    cars.push({...p,yaw:yaw+(rng()-.5)*.06,type:'parked',body:rng.pick(bodies),color:rng.pick(paints),shape})
  }
  for(const lot of world.lots){
    const fill=rng.range(.42,.86)
    if(lot.aisle){
      const [,p1,p2]=lot.points
      const yaw=direction(p1,p2),len=distance(p1,p2),c={x:(lot.points[0].x+p2.x)/2,z:(lot.points[0].z+p2.z)/2}
      const sides={'-1':[],1:[]}
      rows.push(sides[-1],sides[1])
      for(let t=-len/2+2;t<len/2-1.4;t+=BAY)for(const side of [-1,1]){
        const p=forward(c,yaw,t,side*5.95)
        bay(sides[side],p,yaw+side*Math.PI/2)
        if(rng()>fill)continue
        park(p,yaw+side*Math.PI/2)
      }
      continue
    }
    const pts=lot.points
    if(pts.length<3)continue
    let yaw=0,best=0
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+1)%pts.length],d=distance(a,b)
      if(d>best){best=d;yaw=direction(a,b)}
    }
    const box=bounds(pts),c={x:(box.x0+box.x1)/2,z:(box.z0+box.z1)/2},r=Math.hypot(box.x1-box.x0,box.z1-box.z0)/2
    if(r<6)continue
    let v=-r+2.75,step=0
    while(v<r){
      const face=step%2?-1:1,row=[]
      rows.push(row)
      for(let u=-r;u<r;u+=BAY){
        const p=forward(c,yaw,u,v)
        if(!inside(p,pts)||polygonDistance(p,pts).d<2.5)continue
        bay(row,p,yaw-face*Math.PI/2)
        if(rng()>fill)continue
        park(p,yaw+face*Math.PI/2)
      }
      v+=step%2?5.5:11.9;step++
    }
  }
  world.props.push(...reserve(world,rows,p=>!blocked(world,p,.25)&&!onStreet(world,p,.4)))
  world.bays=rows.flat()
  return clearBays(cars,rows)
}

function motorwayAt(world,p,yaw,radius=6){
  let best=null,score=radius
  for(const s of world.streets.near(p,radius+10)){
    if(s.kind!=='motorway')continue
    const hit=project(p,s.a,s.b)
    if(hit.d>=score)continue
    for(const travel of s.oneway>0?[s.yaw]:s.oneway<0?[s.yaw+Math.PI]:[s.yaw,s.yaw+Math.PI]){
      if(across(travel,yaw)>.75)continue
      best={seg:s,hit,travel};score=hit.d
    }
  }
  return best
}

function destination(world,ramps,end){
  let named=null,best=120
  for(const s of world.streets.near(end,120)){
    if(!s.name||s.kind==='motorway'||s.kind==='ramp')continue
    const d=project(end,s.a,s.b).d
    if(d<best){best=d;named=s.name}
  }
  return named||ramps.find(r=>r.name)?.name||''
}

function shield(ref,network){
  if(!ref)return null
  const number=String(ref).split(';')[0].replace(/^(I|US|SR|FL|CR)[\s-]*/i,'').trim()
  if(!/^\d{1,3}[A-Z]?$/.test(number))return null
  if(network==='us-interstate')return {kind:'interstate',number}
  if(network==='us-highway')return {kind:'us',number}
  return null
}

export function exitSigns(world,blocked){
  const signs=[]
  const refs=new Grid(20)
  for(const p of world.exitRefs||[]){
    const ref=String(p.ref).trim().toUpperCase()
    if(/^\d{1,4}[A-Z]?(?:-[A-Z])?$/.test(ref))refs.add({...p,ref})
  }
  const ramps=world.roads.filter(r=>r.kind==='ramp'&&r.points.length>1)
  for(const ramp of ramps){
    if(signs.length>=150)break
    const pts=ramp.oneway<0?[...ramp.points].reverse():ramp.points
    const start=pts[0],heading=direction(pts[0],pts[1])
    const main=motorwayAt(world,start,heading,4)
    if(!main)continue
    let end=pts.at(-1),chain=[ramp]
    for(let hop=0;hop<4;hop++){
      const next=ramps.find(r=>!chain.includes(r)&&distance(r.oneway<0?r.points.at(-1):r.points[0],end)<1.5)
      if(!next)break
      chain.push(next);end=next.oneway<0?next.points[0]:next.points.at(-1)
    }
    // A junction reference belongs to the split, not the nearest cross street.
    const matches=[...refs.near(start,7)].filter(p=>distance(p,start)<7)
    const ref=matches.length&&matches.every(p=>p.ref===matches[0].ref)?matches[0].ref:''
    const name=destination(world,chain,end)
    if(!name&&!ref)continue
    const travel=main.travel
    let walked=0,gore=null,side=0
    for(let i=1;i<pts.length&&!gore&&walked<240;i++){
      const a=pts[i-1],b=pts[i],len=distance(a,b),yaw=direction(a,b)
      for(let t=0;t<len&&!gore;t+=3){
        const q=forward(a,yaw,t),road=motorwayAt(world,q,travel,45)
        if(!road)continue
        const room=road.hit.d-road.seg.width/2-ramp.width/2
        // The side is where the ramp leaves the road. A loop or a flyover may end on the other one.
        if(!side&&road.hit.d>2.5)side=Math.sign((q.x-road.hit.x)*Math.cos(road.travel)-(q.z-road.hit.z)*Math.sin(road.travel))
        if(room<2.6)continue
        const out=Math.atan2(q.x-road.hit.x,q.z-road.hit.z)
        const rise=deck(road.seg,road.hit.t),raised=rise>1
        const at=forward(road.hit,out,road.seg.width/2+(raised?-.22:room/2))
        gore={...at,deck:raised?deck(road.seg,road.hit.t,at):0}
      }
      walked+=len
    }
    side||=-1
    const mark=shield(main.seg.ref,main.seg.network)
    const location=world.projection&&position(world,start)
    const beeRidge=location&&mark?.kind==='interstate'&&mark.number==='75'&&name==='Bee Ridge Road'&&
      Math.abs(location.lon+82.448)<.002&&Math.abs(location.lat-27.2988)<.006
    const exit=ref||(beeRidge?'207':'')
    const place=(back,sub,kind)=>{
      const q=forward(start,travel,-back)
      const road=motorwayAt(world,q,travel,30)
      if(!road)return false
      // On a raised road the post stands in the bridge wall, not on the ground below.
      const rise=deck(road.seg,road.hit.t),raised=rise>1,reach=raised?-.22:3.4
      const at=forward(road.hit,road.travel,0,side*(road.seg.width/2+reach))
      at.deck=raised?deck(road.seg,road.hit.t,at):0
      if(blocked(world,at,.6)||signs.some(s=>distance(s,at)<40))return false
      if(!clearOfRoads(world,{...at,type:'exit',yaw:road.travel+Math.PI,left:side>0,span:road.seg.width,reach}))return false
      signs.push({...at,reach,type:'exit',yaw:road.travel+Math.PI,size:1,text:name,sub,exit,beeRidge,left:side>0,span:road.seg.width,shield:mark,arrow:kind==='now'})
      return true
    }
    // Slide along the road to a spot no bridge passes through.
    ;[402,380,425,360,450].some(d=>place(d,'1/4 MILE','ahead'))
    ;[70,55,85,40,100,120].some(d=>place(d,'','now'))
    if(gore&&!blocked(world,gore,.4)&&clearOfRoads(world,{...gore,type:'gore',yaw:travel+Math.PI}))signs.push({...gore,type:'gore',exit,left:side>0,yaw:travel+Math.PI,size:1})
  }
  return signs
}

const limits={motorway:65,trunk:55,primary:45,secondary:40,tertiary:35,residential:25,living_street:15,unclassified:30}
const sources={deer:['whitetail','muledeer','elk'],moose:['moose'],cow:['cow']},danger={deer:1,moose:120,cow:.1}
const local=/^(residential|living_street|unclassified|service)$/
export function speedSigns(world,blocked){
  const signs=[],placed=new Map()
  const us=american(world)
  const kindOf=s=>s.kind||(s.width>=12?'primary':s.width>=9?'secondary':s.width>=7.5?'tertiary':'residential')
  const length=new Map()
  for(const s of world.segments)if(s.name)length.set(s.name,(length.get(s.name)||0)+s.len)
  for(const s of world.segments){
    if(signs.length>=240)break
    const kind=kindOf(s),mph=s.mph||limits[kind]
    if(!mph||s.len<30||s.gravel||kind==='service'||kind==='ramp')continue
    if(local.test(kind)&&(length.get(s.name)||0)<900)continue
    const kmh=us?0:Math.round(mph*1.609/10)*10
    for(const dir of s.oneway?[s.oneway]:[1,-1]){
      const from=dir>0?s.a:s.b,heading=dir>0?s.yaw:s.yaw+Math.PI
      const roads=from.links.filter(e=>e.seg!==s)
      const after=kind==='motorway'?roads.some(e=>e.seg.kind==='ramp'):
        local.test(kind)?roads.some(e=>(limits[kindOf(e.seg)]||0)>=40&&kindOf(e.seg)!=='ramp'):
        roads.some(e=>e.seg.name&&e.seg.name!==s.name&&!local.test(kindOf(e.seg))||e.seg.name&&e.seg.name!==s.name&&from.links.length>=4)
      if(!after)continue
      const along=Math.min(40,s.len*.6),rise=deck(s,dir>0?along/s.len:1-along/s.len),raised=rise>1
      const at=forward(from,heading,along,-(s.width/2+(raised?-.22:1.15)))
      at.deck=raised?deck(s,dir>0?along/s.len:1-along/s.len,at):0
      const key=local.test(kind)?s.name:(s.name||kind)+'|'+Math.round(Math.cos(heading)*2)+Math.round(Math.sin(heading)*2)
      const spacing=kind==='motorway'?1600:local.test(kind)?Infinity:1200
      if((placed.get(key)||[]).some(q=>distance(q,at)<spacing))continue
      if(blocked(world,at,.3)||!raised&&onStreet(world,at,.4)||!clearOfRoads(world,{...at,type:'limit',yaw:heading}))continue
      placed.set(key,[...(placed.get(key)||[]),at])
      signs.push({...at,type:'limit',yaw:heading+Math.PI,size:1,speed:kmh||mph,metric:!us})
    }
  }
  return signs
}

// Yellow signs warn of the big animals that really cross here: on through roads in woods, brush, marsh and farmland, away from houses.
export function animalSigns(world,blocked){
  const signs=[]
  if(!american(world)||!world.cover)return signs
  const share={}
  const warn=land=>share[land]??=crossers.map(id=>[id,meets(world,land,{month:10,hour:18}).filter(m=>sources[id].includes(m.id)).reduce((n,m)=>n+m.here,0)])
  for(const s of world.segments){
    if(signs.length>=24)break
    if(s.len<45||s.gravel||deck(s,.5)>.6||!/^(trunk|primary|secondary|tertiary|unclassified|minor)$/.test(s.kind))continue
    const mid={x:(s.a.x+s.b.x)/2,z:(s.a.z+s.b.z)/2}
    if([...world.solids.near(mid,70)].filter(b=>b.points).length>2)continue
    for(const dir of s.oneway?[s.oneway]:[1,-1]){
      const from=dir>0?s.a:s.b,yaw=dir>0?s.yaw:s.yaw+Math.PI,at=forward(from,yaw,s.len*.5,-(s.width/2+1.5))
      if(signs.some(q=>distance(q,at)<(q.heading===dir?1700:420)))continue
      const land=landsAround(world,at).find(l=>/woods|farm|wet|scrub|grass|high/.test(l))
      if(!land)continue
      // A herd at pasture stands behind its fence. Cattle signs belong to the open range of the West.
      const here=warn(land).filter(([id,n])=>n>.03&&(id!=='cow'||/RM|SW/.test(regionOf(world))))
      const animal=draw(here.map(h=>h[0]),here.map(([id,n])=>n*danger[id]),Math.abs(hash(at.x+':'+at.z))%997/997)
      if(!animal||blocked(world,at,.4)||onStreet(world,at,.5)||!clearOfRoads(world,{...at,type:'crossing',yaw}))continue
      signs.push({...at,type:'crossing',yaw:yaw+Math.PI,size:1,animal,heading:dir})
    }
  }
  return signs
}

// Big signs stand on the ground beside a road that is on the ground too, clear
// of anything overhead. Where a stretch has no room, the next one gets the sign.
const big=/^(motorway|trunk|primary|secondary)$/
function beside(world,blocked,{type,every,long,wide,out},make){
  const signs=[]
  let run=0
  for(const s of world.segments){
    if(!(s.len>long&&s.width>=wide&&big.test(s.kind)))continue
    run+=s.len
    if(run<every)continue
    for(const t of [.5,.35,.65,.2,.8]){
      if(deck(s,t)>.6)continue
      // On the right for those who drive toward it, and facing them.
      const back=s.oneway<0,travel=s.yaw+(back?Math.PI:0)
      const at={...forward(forward(s.a,s.yaw,s.len*t),travel,0,-(s.width/2+out)),type,yaw:travel+Math.PI}
      // Between two roads side by side it would stand on the left of the other one.
      const left=[...world.streets.near(at,out+14)].some(r=>{
        if(r===s||!big.test(r.kind)||Math.abs(Math.sin(r.yaw-s.yaw))>.4)return false
        const foot=project(at,r.a,r.b),hand=(at.x-foot.x)*Math.cos(travel)-(at.z-foot.z)*Math.sin(travel)
        return foot.d<r.width/2+out+4&&hand>1&&!(r.oneway&&Math.cos(r.yaw-travel)*r.oneway<0)
      })
      if(left||blocked(world,at,2)||!clearOfRoads(world,at))continue
      const sign=make(at)
      if(sign)signs.push({...at,...sign})
      run=0
      break
    }
  }
  return signs
}
export const jackpotBoards=(world,blocked,allowed)=>
  beside(world,blocked,{type:'lotteryboard',every:900,long:50,wide:9,out:8},at=>allowed(at)&&{name:'Jackpot billboard'})
export function distanceSigns(world,blocked,fmt){
  const towns=new Map()
  for(const t of world.towns||[])if(t.name&&Number.isFinite(t.x)&&!towns.has(t.name))towns.set(t.name,t)
  return beside(world,blocked,{type:'distancesign',every:1100,long:40,wide:8,out:6},at=>{
    const rows=[...towns.values()].map(t=>[t.name,distance(t,at)*1.2]).filter(t=>t[1]<30000)
      .sort((a,b)=>a[1]-b[1]).slice(0,3).map(([name,d])=>[name,fmt.length(d)])
    return rows.length&&{name:'Distance sign',rows}
  })
}

const boxes=[['#1b1d1f','#5a3b25'],['#1b1d1f','#5a3b25'],['#eeeee8','#eeeee8'],['#2e4a35','#2e4a35'],['#b8bcbf','#5a3b25']]
export function mailboxes(world,blocked,closestRoad){
  const out=[],near=new Grid(20)
  for(const p of [...world.props,...world.rides])near.add(p)
  const numbers=addresser(world)
  for(const b of world.buildings){
    if(b.kind!==1||(!b.address&&(b.x1-b.x0)*(b.z1-b.z0)>420))continue
    const number=numbers.find(b,b)
    if(number)b.address=number
    if(!number&&world.projection)continue
    const foot=b.front||closestRoad(world,b,42)
    if(!foot||foot.d<6||foot.d>55||/^(motorway|ramp|trunk|service)$/.test(foot.road.kind||''))continue
    // Row houses have a slot in the door, not a post at the curb.
    if(b.look&&(b.look.party.length||b.look.w<6))continue
    const rng=random(b.seed+'-mail'),road=foot.road,drive=b.plan?.drive
    const toHouse=direction(foot,b)
    const base=drive?project(drive.curb,road.a,road.b):foot
    const first=rng()<.5?1:-1
    const start=drive?drive.width/2+.63:rng.range(.7,2.5)
    const p=[start,-start,start+1.6,-start-1.6,start+3,-start-3,6.6,-6.6]
      .map(n=>forward(base,toHouse,road.width/2+.74,first*n))
      .find(q=>!onStreet(world,q,.48)&&!blocked(world,q,.34)&&
        ![...near.near(q,3)].some(v=>distance(q,v)<(v.type==='parked'||v.color?3:1.55)))
    if(!p)continue
    const [body,post]=rng.pick(boxes)
    const box={...p,type:'mailbox',yaw:toHouse+Math.PI,body,post,flag:rng()<.02,number,street:b.street}
    near.add(box);out.push(box)
  }
  return out
}

export function addresser(world){
  const known=new Grid(30),used=new Set()
  for(const a of world.addresses||[])known.add(a)
  return {
    find(b,c){
      if(b.site!=null)return b.address
      if(b.address){
        for(const a of known.near(c,40))if(a.number===b.address)used.add(a)
        return b.address
      }
      let best,score=Infinity
      for(const a of known.near(c,30)){
        if(!/^[1-9]\d{0,4}$/.test(a.number)||!b.points||!inside(a,b.points))continue
        const d=distance(a,c)
        if(d<score&&!used.has(a)){best=a;score=d}
      }
      if(!best)return ''
      used.add(best);return best.number
    }
  }
}

const civic=/post office|school|academy|city hall|town hall|village hall|court ?house|fire (station|department|rescue)|police|sheriff|library|veterans|american legion|vfw|county (administration|government)|state capitol|federal building/i
// Outside the United States names come in every language, so the map's own kinds decide.
const official=/^(town_?hall|courthouse|police|fire_station|library|embassy|government|post_office|university|college|castle|museum|stadium)$/,hosts=/^(hotel|school|train_station|station)$/
export function flagpoles(world,blocked){
  const out=[],seen=new Set(),us=american(world),all=[...world.places,...(world.pois||[])]
  if(!us&&!flagOf(world))return []
  const fits=us?p=>civic.test(p.name):p=>official.test(p.trade||p.building?.trade)
  for(const p of us?all:[...all.filter(fits),...all.filter(p=>hosts.test(p.trade||p.building?.trade))]){
    if(out.length>=40)break
    if(!p.name||us&&!fits(p)||seen.has(p.name))continue
    const away=p.building?direction({x:(p.building.x0+p.building.x1)/2,z:(p.building.z0+p.building.z1)/2},p):0
    const spot=[[1.5,0],[1.5,3],[1.5,-3],[.5,5],[.5,-5],[0,0],[3,0]].map(([d,l])=>forward(p,away,d,l))
      .find(q=>!blocked(world,q,.5)&&!onStreet(world,q,1.2))
    if(!spot||out.some(q=>distance(q,spot)<25))continue
    seen.add(p.name)
    out.push({...spot,type:'flag',yaw:0,size:1,building:p.building})
  }
  return out
}
