import {deck} from './elevation.js'
import {Grid,bounds,direction,distance,forward,inside,polygonDistance,turn} from './math.js'

// Roads underground are not built, but they connect: a mouth where the street goes
// down, a moment of darkness, and the mouth where it comes up again.
const join=1.2
export function bore(world){
  world.mouths=[]
  if(!world.tunnels?.length)return
  const points=new Grid(8),all=[]
  const nodeAt=p=>{
    for(const q of points.near(p,join))if(distance(p,q)<join)return q
    const q={x:p.x,z:p.z,exits:[],links:[],under:[],into:[]}
    points.add(q);all.push(q)
    return q
  }
  for(const t of world.tunnels)for(let i=1;i<t.points.length;i++){
    const a=nodeAt(t.points[i-1]),b=nodeAt(t.points[i])
    if(a===b)continue
    const len=distance(a,b),seg={tunnel:true,width:t.width,name:t.name,kind:t.kind,oneway:t.oneway}
    for(const [from,to,side] of [[a,b,1],[b,a,-1]])if(!t.oneway||t.oneway===side){from.under.push({to,len,seg});to.into.push({to:from,len,seg})}
  }
  const surface=new Grid(20)
  for(const n of world.nodes.values())if(n.links.length)surface.add(n)
  for(const t of all){
    if(new Set([...t.under,...t.into].map(e=>e.to)).size!==1)continue
    const node=[...surface.near(t,3)].filter(n=>distance(n,t)<3).sort((a,b)=>distance(a,t)-distance(b,t)+(a.links.length-b.links.length)*.5)[0]
    if(!node)continue
    // Both ways through the same spot, so that a route passes from street to tunnel.
    const e=(t.under[0]||t.into[0]),road=node.links.find(l=>!l.seg.bridge)||node.links[0]
    t.up=node
    ;(node.under??=[]).push({to:t,len:.1,seg:e.seg})
    t.under.push({to:node,len:.1,seg:e.seg})
    let deep=t,len=0
    for(const seen=new Set([t]);len<9;){const n=[...deep.under,...deep.into].find(k=>!seen.has(k.to)&&!k.to.id);if(!n)break;len+=n.len;deep=n.to;seen.add(deep)}
    world.mouths.push({x:node.x,z:node.z,yaw:direction(node,deep),width:Math.max(e.seg.width,road.seg.width),name:e.seg.name,node,t,road:road.seg})
  }
  // Only what comes up again within the loaded streets can be driven.
  for(const m of world.mouths)m.ways=ways(world,m)
  world.mouths=world.mouths.filter(m=>m.ways.length||world.mouths.some(o=>o.ways.some(w=>w.mouth===m)))
  for(const m of world.mouths)world.props.push({type:'tunnel',x:m.x,z:m.z,yaw:m.yaw+Math.PI,width:m.width,size:1,deck:deck(m.road,m.road.a===m.node?0:1)})
  // Nothing is built across a mouth or right in front of it.
  const clear=new Grid(30)
  for(const m of world.mouths)for(const d of [2,-3,-8,-13])for(const s of [-1,0,1])clear.add(forward(m,m.yaw,d,s*m.width*.5))
  if(world.mouths.length)world.buildings=world.buildings.filter(b=>{
    const box=bounds(b.points),mid={x:(box.x0+box.x1)/2,z:(box.z0+box.z1)/2}
    return ![...clear.near(mid,Math.max(box.x1-box.x0,box.z1-box.z0)/2+1)].some(p=>inside(p,b.points)||polygonDistance(p,b.points).d<.6)
  })
}
function ways(world,from){
  const cost=new Map([[from.t,0]]),length=new Map([[from.t,0]]),came=new Map([[from.t,from.yaw]]),open=[from.t],out=[]
  while(open.length){
    let k=0
    for(let i=1;i<open.length;i++)if(cost.get(open[i])<cost.get(open[k]))k=i
    const [n]=open.splice(k,1)
    if(n.up&&n!==from.t){const mouth=world.mouths.find(m=>m.t===n);if(mouth)out.push({mouth,len:length.get(n),cost:cost.get(n)});continue}
    for(const e of n.under){
      if(e.to.id||e.len<.2&&e.to.links.length)continue
      const yaw=direction(n,e.to),bend=Math.abs(turn(came.get(n),yaw)),d=cost.get(n)+e.len+bend*60
      if(bend>2.2||d>=(cost.get(e.to)??Infinity))continue
      if(!cost.has(e.to)||!open.includes(e.to))open.push(e.to)
      cost.set(e.to,d);length.set(e.to,length.get(n)+e.len);came.set(e.to,yaw)
    }
  }
  return out.sort((a,b)=>a.cost-b.cost)
}
const dim=.45
// Called every step. Returns true while the traveller is in the dark.
export function pass(game,dt){
  const {world}=game
  if(game.bore)return ride(game,dt)
  if(!world.mouths?.length||game.drone||game.transit||game.riding||game.climbing||game.vehicle?.boat||game.vehicle?.animal)return false
  const p=game.body
  for(const m of world.mouths){
    if(!m.ways.length||Math.abs(p.x-m.x)+Math.abs(p.z-m.z)>24)continue
    const s=Math.sin(m.yaw),c=Math.cos(m.yaw),ahead=(p.x-m.x)*s+(p.z-m.z)*c,side=(p.x-m.x)*c-(p.z-m.z)*s
    if(ahead<(game.vehicle?-2.6:-.5)||ahead>5||Math.abs(side)>m.width/2+1||Math.cos(p.yaw-m.yaw)<.4||!((p.speed||0)>.4))continue
    if(Math.abs((p.deck||0)-deck(m.road,m.road.a===m.node?0:1))>2)continue
    // The planned way if there is one, else the most natural.
    const trail=game.path||[],way=m.ways.find(w=>trail.some(q=>distance(q,w.mouth)<1.5))||m.ways[0]
    game.bore={...way,time:0,speed:p.speed,hold:Math.min(1.5,way.len/500),auto:game.autopilot}
    return true
  }
  return false
}
function ride(game,dt){
  const b=game.bore,p=game.body
  b.time+=dt
  game.dark=Math.min(1,b.time/dim)
  if(b.time<dim+b.hold){p.speed=0;return true}
  if(!b.up){
    b.up=true
    const m=b.mouth,yaw=m.yaw+Math.PI,off=game.vehicle?m.road.laneOffset||0:m.width/2-.6
    let at=forward(m,yaw,4,-off)
    for(let d=4;d<30&&game.cars.some(v=>v!==p&&distance(v,at)<6);d+=3)at=forward(m,yaw,d,-off)
    Object.assign(p,{x:at.x,z:at.z,yaw,deck:deck(m.road,m.road.a===m.node?0:1),speed:b.speed})
    if(game.vehicle)Object.assign(p,{heading:yaw,yawRate:0,steer:0,slide:null,spin:0,knock:null})
    else p.wantedYaw=yaw
    game.ledge=null
    game.profile.metres+=b.len
    game.reroute()
  }
  game.dark=Math.max(0,1-(b.time-dim-b.hold)/dim)
  if(!game.dark)game.bore=null
  return false
}
