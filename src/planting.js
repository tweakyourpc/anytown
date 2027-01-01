import {climate,hang,mossy,specimen,vine,vineland} from './vegetation.js'
import {marsh,shoreOf} from './marsh.js'
import {rules} from './world-rules.js'
import {bareSand,coverAt,covers,sandy,patch} from './wild.js'
import {bounds,clamp,distance,forward,Grid,hash,polygonDistance,project,random,TAU} from './math.js'
import {blocked} from './world.js'
import {clearOfPavement} from './lanes.js'
import {nearRect,yardObstacles} from './lawns.js'
import {entryPath,sidesOf} from './frontage.js'
import {fieldAt} from './farm.js'

const twigs={
  hedge:[0x466432,1.25],shrub:[0x62813c,1.45],agave:[0x77907b,1.5],pear:[0x6e884c,1]
}
const bed=(kind,size)=>({type:'bush',kind,size,color:twigs[kind][0],width:twigs[kind][1]})
const crown=p=>p.type==='tree'?Math.PI*(p.size*.425)**2:0

// Keep the approach to each door open, including the turn from the driveway.
function entry(b,grid){
  const side=b.plan?.door??b.look?.face
  if(side==null){
    const d=b.plan?.drive
    if(d)grid.add(d,d,(d.width+d.length)*.5)
    return
  }
  const f=sidesOf(b.points)[side]
  if(!f)return
  const d=b.plan?.drive,x=b.plan?.entry||0,apron=b.look?.apron
  const reserve=q=>grid.add(q,q,(q.width+q.length)*.5)
  const strip=(offset,width,length)=>reserve({...forward(f,f.yaw,length/2,offset),yaw:f.yaw,width,length})
  strip(x,b.kind===1?2.6:f.w,Math.max(5,apron?.depth||0))
  if(apron?.full)strip(0,f.w,apron.depth)
  if(d){
    reserve(d)
    const path=entryPath(f,x,d)
    if(path)reserve(path)
    if(b.design==='court')reserve({...forward(d,d.yaw,-d.length*.235),yaw:d.yaw,width:Math.min(f.w*.83,12),length:d.length*.32})
    if(b.design==='carport')reserve({...forward(d,d.yaw,2-d.length/2,-d.width/2-2.1),yaw:d.yaw,width:4,length:4})
  }
  return f
}

// The same footprint checks serve wild plants, street trees and private gardens.
export function planting(world){
  const region=climate(world),desert=region.zone==='desert',shore=shoreOf(world)
  const damp=mossy(world),creeps=vineland(world)&&!world.wild&&region.zone==='south'
  const moss=rules.spanish_moss
  const dress=(plant,p,share)=>damp?hang(plant,p.x,p.z,share):plant
  const coastal=world.water?.areas?.some(a=>a.kind==='ocean')
  const streetMix=region.mix.filter(name=>name!=='saguaro'&&name!=='ocotillo')
  const occupied=yardObstacles(world),paths=new Grid(20),planned=new WeakMap(),streets=new Grid(patch)
  for(const rail of world.rails||[])paths.add(rail,bounds([rail.a,rail.b]),5)
  for(const p of world.props||[]){
    if(p.verge)streets.add(p)
    if(p.type==='footway')paths.add({...p,width:2.6},p,p.length/2+2)
    if(/^(metroEntry|subwayEntry|hero|statue|pool|obelisk|plaza|lincoln|whitehouse)$/.test(p.type)){
      const radius=Math.max(9,p.reach||0)
      paths.add({...p,radius},p,radius)
    }
  }
  // Nobody's waterfront yard is left to grow wild.
  const built=new Grid(48)
  for(const b of world.buildings||[])built.add(b,b,30)
  const yard=p=>coverAt(world.landuse,p.x,p.z)===1||[...built.near(p,0)].some(b=>p.x>b.x0-30&&p.x<b.x1+30&&p.z>b.z0-30&&p.z<b.z1+30)
  const front=b=>{
    if(!planned.has(b))planned.set(b,entry(b,paths))
    return planned.get(b)
  }
  const free=(p,r,source)=>{
    if(coverAt(world.landuse,p.x,p.z)===3||world.solarAt?.(p.x,p.z))return false
    if(!clearOfPavement(world,p,r)||blocked(world,p,r)||fieldAt(world,p.x,p.z))return false
    if(Number.isFinite(world.water?.maskAt?.(p.x,p.z)))return false
    if(world.clearings?.some(c=>distance(c,p)<c.r+r)||world.wall&&distance(world.wall.origin,p)<98||world.timesSquare?.street(p)<32)return false
    for(const q of paths.near(p,r)){
      if(q.a?project(p,q.a,q.b).d<4+r:q.radius?distance(q,p)<q.radius+r:nearRect(p,r,q))return false
    }
    for(const q of occupied.near(p,r)){
      if(source&&source===q.source)continue
      if(q.points||q.shape){
        const hit=polygonDistance(p,q.shape||q.points)
        if(hit.inside||hit.d<r)return false
      }else if(q.r?distance(q,p)<r+q.r:nearRect(p,r,q))return false
    }
    return true
  }
  const beach=p=>bareSand(coverAt(world.cover,p.x,p.z))||
    coastal&&!rules.tree.beach_sand&&shore(p.x,p.z,height(p.x,p.z))==='salt'&&shore.open(p.x,p.z)
  const verge=p=>{
    for(const b of world.solids.near(p,47))if(b.points&&!b.parked)front(b)
    return !beach(p)&&free(p,.52,p)
  }
  const height=(x,z)=>world.relief?.(x,z)||0
  const stable=(x,z)=>!world.relief||Math.hypot(height(x+2,z)-height(x-2,z),height(x,z+2)-height(x,z-2))<2.6
  function square(i,j){
    const x0=i*patch,z0=j*patch,mid={x:x0+patch/2,z:z0+patch/2}
    const here=p=>p.x>=x0&&p.x<x0+patch&&p.z>=z0&&p.z<z0+patch
    const out=[],homes=[]
    let old=0,industry=0,tall=0,civic=0,trade=0,mainStreet=false
    // Include the longest possible driveway, even if the house is two patches away.
    for(const b of world.solids.near(mid,70)){
      if(!b.points||b.parked)continue
      const f=front(b)
      if(f&&b.kind===1&&distance(f,mid)<48)homes.push([b,f])
      if(b.x0>mid.x+36||b.x1<mid.x-36||b.z0>mid.z+36||b.z1<mid.z-36)continue
      if(b.kind===1&&b.look?.era<2)old++
      if(b.kind===4||b.look?.type==='industrial')industry++
      if(b.height>18)tall++
      if(b.look?.mainStreet)mainStreet=true
      if(b.kind===3||/^(shop|office|federal)$/.test(b.look?.type)||b.height>18)trade++
      if(/church|civic|school/.test(b.look?.type))civic++
    }
    const push=(p,plant,yaw,y=height(p.x,p.z))=>out.push({...plant,x:p.x,z:p.z,y,yaw})
    const use=coverAt(world.landuse,mid.x,mid.z)
    let share=moss.open_country
    if(coverAt(world.cover,mid.x,mid.z)===covers.wetland)share=moss.wetland
    else if(use===1||world.park)share=moss.park_square
    else if(mainStreet)share=moss.historic_main_street
    else if(trade&&trade>=homes.length)share=moss.shop_street
    else if(homes.length)share=moss.house_street
    for(const p of streets.near(mid,0)){
      const r=random('verge'+p.x+','+p.z)
      const tree=specimen(r.pick(streetMix))
      if(!beach(p)&&free(p,.52,p))push(p,dress({...tree,size:p.size,street:true},p,share),r()*TAU)
    }
    if(use===1)civic++
    if(use===2)industry+=2
    const open=world.open?.(mid)&&!homes.length&&!civic
    const factor=clamp(1+.025*old+.09*civic-.21*industry-.055*tall,.54,1.12)
    const r=random('grove/'+Math.round(world.lat*50)+'/'+i+','+j)
    const forest=coverAt(world.cover,mid.x,mid.z)===1
    // Kudzu takes the edges of woods and lots that nobody mows, never a garden or a park.
    const wave=(x,z)=>Math.sin(x*.021+1.3*Math.sin(z*.017))+Math.cos(z*.026+Math.sin(x*.013))
    const creeping=creeps&&!homes.length&&!use&&!civic&&wave(mid.x,mid.z)>(forest?1.1:1.42)
    let room=patch*patch*region.cover*(forest?1.5:factor)
    for(const p of out)room-=crown(p)
    // A jittered grid keeps adjacent patches apart. Vary the order to avoid rows.
    const start=r.int(0,24),step=r.pick([7,9,11,13,17,19])
    for(let n=0;n<25;n++){
      const k=(start+n*step)%25
      const x=x0+(k%5+r.range(.17,.83))*patch/5,z=z0+(Math.floor(k/5)+r.range(.17,.83))*patch/5
      const cover=coverAt(world.cover,x,z)
      if(sandy(cover)){
        if(bareSand(cover))continue
      }else if(cover!==0&&cover!==1&&cover!==4)continue
      const site=!world.wild&&room>0&&(!open||cover!==0)
      if(!coastal&&!site)continue
      const p={x,z},y=height(x,z)
      const shoreLine=coastal&&y+(world.land?.datum||0)<3.5?shore(x,z,y):null
      if(shoreLine==='salt'){
        // Beaches and yards stay bare. Mangroves and salt grass belong to wild, sheltered water.
        if(yard(p)||!rules.tree.beach_sand&&shore.open(x,z))continue
        const plant=marsh(region.zone,x,z,shoreLine,world.lat<29,r(),r(),r())
        if(free(p,plant.type==='reeds'?2.1:1.1)&&stable(x,z))push(p,plant,r()*TAU,y)
        continue
      }
      if(!site)continue
      const plant=dress(specimen(r.pick(forest?region.wood:region.mix),r.range(.74,1.22)),p,share)
      const cost=crown(plant)
      if(out.some(q=>distance(q,p)<.21*(plant.size+q.size)))continue
      if(!free(p,Math.max(.72,plant.size*.076))||!stable(x,z))continue
      if(room>=cost||r()<room/cost)push(p,creeping&&hash(p.x)%5?vine('robe',plant.size*.72,.62):plant,r()*TAU,y)
      room-=cost
    }
    if(creeping){
      const r=random('vines/'+i+','+j)
      for(let n=0;n<49;n++){
        const p={x:x0+(n%7+r())*patch/7,z:z0+(Math.floor(n/7)+r())*patch/7}
        if(wave(p.x,p.z)<(forest?1:1.32)||!free(p,1.3)||!stable(p.x,p.z))continue
        push(p,vine('vines',r.range(.5,1.5),4.6/r.range(.8,1.2)),r()*TAU)
      }
    }
    for(const [b,f] of homes){
      const r=random('bed/'+b.seed)
      if(b.look?.row||r()<.19)continue
      const put=(x,z,kind,size)=>{
        const p=forward(f,f.yaw,z,x)
        if(!here(p)||!free(p,size*.55)||out.some(q=>distance(q,p)<.78))return
        push(p,bed(kind,size),hash(p.x)*.001%TAU)
      }
      for(const side of [-1,1]){
        const z=(b.look?.apron?.full?b.look.apron.depth:0)+.96
        for(let x=f.w/2-.9;x>1.5;x-=desert?2.6:1.24){
          if(r()<.2)continue
          put(side*x,z,desert?r.pick(['pear','agave']):'shrub',r.range(.62,1.02))
        }
      }
      if(!desert&&r()<.29){
        const x=(r()<.5?-1:1)*(f.w/2+1.85)
        for(let z=-5;z<3;z+=1.08)put(x,z,'hedge',1.05)
      }
    }
    return out
  }
  return {square,free,verge,shore}
}
