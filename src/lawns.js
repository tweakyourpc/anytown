import {bounds,distance,forward,Grid,hash,polygonDistance,project,random} from './math.js'
import {frontage,sidesOf,plantings,entryPath} from './frontage.js'
import {clearOfPavement} from './lanes.js'
import {blocked} from './world.js'
import {household} from './season.js'

// The only cached positions are in the world that supplied the occupancy data.
// A streamed replacement has a new grid, but the same houses keep their seeds.
const districts=new WeakMap()
function index(world){
  let data=districts.get(world)
  if(data)return data
  const occupied=new Grid(16)
  for(const p of world.props||[]){
    if(p.type==='drive'||p.type==='fence'){
      const drive=p.type==='drive'
      const q={...p,width:p.size,length:drive?p.length:.2}
      occupied.add(q,p,Math.max(q.width,q.length))
    }else if(['tree','pole','mailbox','mail','lamp','hydrant','flag','sign','bin'].includes(p.type)){
      occupied.add({...p,source:p,r:p.type==='tree'?.55:p.type==='sign'?2.2:.24},p,2.3)
    }
  }
  for(const p of world.parkingSpots||[])occupied.add(p,p,4)
  for(const l of world.lots||[])if(l.points)occupied.add(l,bounds(l.points))
  data={occupied,yards:new WeakMap(),plans:new WeakMap()}
  districts.set(world,data)
  return data
}

export function facade(world,b){
  if(b.role==='house')return {...forward(b,b.yaw,b.d/2),yaw:b.yaw,w:b.w}
  if(b.kind!==1)return
  const sides=sidesOf(b.points)
  if(sides[b.plan?.door])return sides[b.plan.door]
  const road=frontage(world,b)
  if(road)return sides.filter(p=>p.w>3).sort((a,b)=>distance(a,road)-distance(b,road))[0]
}

export function nearRect(p,r,q){
  const dx=p.x-q.x,dz=p.z-q.z,c=Math.cos(q.yaw),s=Math.sin(q.yaw)
  return Math.abs(c*dx-s*dz)<q.width/2+r&&Math.abs(s*dx+c*dz)<q.length/2+r
}

export function yardObstacles(world){
  return index(world).occupied
}

// Use the porch, door path, garage, pavement and actual planting positions.
// Reserve circles for the largest footprint, including the collapsed fabric.
function plan(world,b,front=facade(world,b)){
  const data=index(world)
  if(data.plans.has(b))return data.plans.get(b)
  const slots=[],canes=[],yard={front,slots,canes}
  data.plans.set(b,yard)
  if(!front||front.w<4.5)return yard
  const porch=b.role==='house',entry=b.plan?.entry||0,half=Math.min(8,front.w/2)
  const obstacles=[...data.occupied.near(front,12)]
  const drive=b.plan?.drive
  if(b.look?.apron){
    const {full,depth}=b.look.apron
    obstacles.push({...forward(front,front.yaw,depth/2,full?0:entry),yaw:front.yaw,width:full?front.w:2.2,length:depth})
  }
  if(drive){
    plantings(b,random('yard'+b.seed),(x,z)=>obstacles.push({...forward(drive,drive.yaw,z,x),r:.54}))
    const walk=entryPath(front,entry,drive)
    if(walk)obstacles.push(walk)
    if(b.design==='court')obstacles.push({...forward(drive,drive.yaw,-drive.length*.235),yaw:drive.yaw,width:Math.min(front.w*.83,12),length:drive.length*.32})
    if(b.design==='carport')obstacles.push({...forward(drive,drive.yaw,2-drive.length/2,-drive.width/2-2.1),yaw:drive.yaw,width:4,length:4})
  }
  for(const other of world.solids.near(front,52))if(other.plan?.drive)obstacles.push(other.plan.drive)
  const fits=(p,r)=>{
    if(!clearOfPavement(world,p,r+.12)||blocked(world,p,r+.08))return false
    for(const road of world.streets.near(p,12)){
      if(!road.sidewalk&&project(p,road.a,road.b).d<road.width/2+1.125+r*.77)return false
    }
    for(const q of obstacles){
      if(q.shape||q.points){
        const hit=polygonDistance(p,q.shape||q.points)
        if(hit.inside||hit.d<r)return false
      }else if(q.r?distance(p,q)<q.r+r:nearRect(p,r,q))return false
    }
    return !slots.some(s=>distance(s,p)<s.r+r+.13)
  }
  const side=b.plan?.offset>0?-1:1
  // Start in front of a full-width porch. Regional homes with deep yards get
  // a second row; the pavement and obstacle checks keep shallow ones to one.
  const apron=b.look?.apron,start=apron?.full?Math.max(1.87,apron.depth+.15):1.87
  for(const row of apron?[0,2.6]:[0])for(const r of [1.08,.82,.65]){
    const z=(porch?2.06+.73*r:start+r)+row
    for(const x of [half-r-.18,1.24+r,half*.55])for(const dir of [side,-side]){
      const u=dir*x
      if(Math.abs(u-entry)<1.09+r||Math.abs(u)+r>half)continue
      const p=forward(front,front.yaw,z,u)
      if(fits(p,r))slots.push({...p,r})
    }
  }
  for(const d of [2.81,3.72,4.63,5.54]){
    const pair=[-1,1].map(s=>forward(front,front.yaw,d,entry+s*1.24))
    if(!pair.every(p=>fits(p,.205)))break
    canes.push(...pair)
  }
  return yard
}

// Narrow corners and opposing row houses can claim the same patch of grass.
// Compare *unfiltered* plans in seed order. Which tile drew first cannot
// change the winner, even when a third neighbor shares the same corner.
export function lawn(world,b,front=facade(world,b)){
  const {yards}=index(world)
  if(yards.has(b))return yards.get(b)
  let yard=plan(world,b,front)
  if(front&&(yard.slots.length||yard.canes.length)){
    const taken=[]
    for(const h of world.solids.near(front,20)){
      if(h===b||h.kind!==1&&h.role!=='house')continue
      if(h.seed>b.seed||h.seed===b.seed&&(h.x>b.x||h.x===b.x&&h.z>=b.z))continue
      const side=facade(world,h)
      if(!side||distance(front,side)>19)continue
      const other=plan(world,h,side)
      taken.push(...other.slots,...other.canes)
    }
    if(taken.length){
      const open=p=>!taken.some(q=>distance(p,q)<(p.r||.205)+(q.r||.205)+.07)
      yard={front,slots:yard.slots.filter(open),canes:yard.canes.filter(open)}
    }
  }
  yards.set(b,yard)
  return yard
}

// Anytown's whole authored county is one neighborhood. Streaming maps use
// an address lottery within stable 320 m blocks, never a nearest-house contest.
export function legend(world,b){
  if(world.osm){
    const block=Math.floor(b.x/320)+','+Math.floor(b.z/320)
    return hash(world.seed+'/legend/'+block+'/'+b.seed)%31===0&&household(b.seed).level>=2&&lawn(world,b).slots.length>=2
  }
  const data=index(world)
  if(data.legend===undefined){
    let score=-1
    data.legend=null
    for(const h of world.buildings){
      if(h.role!=='house')continue
      const s=household(h.seed)
      if(s.level<2)continue
      const {slots,canes}=lawn(world,h)
      if(slots.length<2)continue
      const value=slots.reduce((v,p)=>v+p.r,0)+canes.length*.08+s.level*.23+hash(h.seed+'/legend')/4294967296
      if(value>score||value===score&&h.seed<data.legend.seed){score=value;data.legend=h}
    }
  }
  return data.legend===b
}
export function lightStop(world){
  const home=world.buildings.find(b=>b.role==='house'&&legend(world,b))
  if(!home)return
  const {front}=lawn(world,home)
  const street=frontage(world,home)
  if(!street)return
  const p=project(front,street.road.a,street.road.b)
  return {x:p.x,z:p.z,yaw:front.yaw+Math.PI,street:street.road.name,home}
}
