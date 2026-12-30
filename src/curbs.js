import {distance,forward,inside} from './math.js'
import {sidewalkWidth} from './lanes.js'

// The map draws every turn lane and every half of an avenue as a line of its own. Each gets its asphalt,
// so sidewalks, curbs and paint first ask one question: does this spot already belong to another street?
// Curbs then end where asphalt begins and meet at the corners. The mapped lines stay as they are.
const STEP=.5,ALLEY=4.9
const alley=s=>s.width<ALLEY
const level=(a,b)=>(a.layer||0)===(b.layer||0)&&!!a.bridge===!!b.bridge

// How far a street reaches past its end so that a bend has no open wedge on its outer side: a share of the half width.
function miter(node,seg){
  if(seg.bridge||node.links.length<2)return 0
  const yaw=seg.a===node?seg.yaw:seg.yaw+Math.PI
  let left=Math.PI*2,right=Math.PI*2
  for(const {seg:s,yaw:other} of node.links){
    if(s===seg)continue
    const turn=((other-yaw)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)
    left=Math.min(left,turn);right=Math.min(right,Math.PI*2-turn)
  }
  const open=Math.max(left,right)-Math.PI
  return open>.01&&open<Math.PI*.55?Math.tan(open/2):0
}
export const reach=r=>r.over??=[miter(r.a,r),miter(r.b,r)]

// Whether a point lies on the asphalt of one of these streets.
function on(p,streets){
  for(const s of streets){
    const dx=p.x-s.a.x,dz=p.z-s.a.z,sin=Math.sin(s.yaw),cos=Math.cos(s.yaw),t=dx*sin+dz*cos,w=s.width/2,[a,b]=reach(s)
    if(Math.abs(dx*cos-dz*sin)<w-.04&&t>-a*w&&t<s.len+b*w)return true
  }
  return false
}
const around=(world,r)=>[...world.streets.near({x:(r.a.x+r.b.x)/2,z:(r.a.z+r.b.z)/2},r.len/2+r.width/2+5)].filter(s=>s!==r&&level(s,r))

// The stretches [from,to] of a street where all these offsets from its middle are free.
function free(r,streets,offsets,from,to,least){
  const out=[]
  const close=streets.filter(s=>s.x1+s.width>=Math.min(r.a.x,r.b.x)-r.width&&s.x0-s.width<=Math.max(r.a.x,r.b.x)+r.width&&s.z1+s.width>=Math.min(r.a.z,r.b.z)-r.width&&s.z0-s.width<=Math.max(r.a.z,r.b.z)+r.width)
  if(!close.length)return to-from>=least?[[from,to]]:out
  const ok=t=>!offsets.some(x=>on(forward(r.a,r.yaw,t,x),close))
  // The exact spot where asphalt begins, between a free point and a taken one.
  const edge=(a,b)=>{for(let i=0;i<5;i++){const m=(a+b)/2;if(ok(m))a=m;else b=m}return a}
  const n=Math.max(1,Math.ceil((to-from)/STEP)),at=i=>from+(to-from)*i/n
  let start=null
  for(let i=0;i<=n;i++){
    const good=ok(at(i))
    if(good&&start===null)start=i?edge(at(i),at(i-1)):from
    if(start!==null&&(!good||i===n)){
      const stop=good?to:edge(at(i-1),at(i))
      if(stop-start>=least)out.push([start,stop])
      start=null
    }
  }
  return out
}
// Where a street has a sidewalk on this side (1 or -1).
export function walks(world,r,side){
  const key=side>0?'walkRight':'walkLeft'
  if(r[key])return r[key]
  if(!r.sidewalk)return r[key]=[]
  const w=r.width/2,sw=sidewalkWidth(world,r),[a,b]=reach(r),full=w+sw
  return r[key]=free(r,around(world,r),[side*(w+.12),side*(w+sw/2),side*(full-.12)],-a*full,r.len+b*full,1.2)
}
// Where lines may be painted. Near a junction of streets they stop a little earlier. Alleys do not interrupt them.
export function paint(world,r,offset=0){
  const key='paint'+Math.round(offset*10)
  if(r[key])return r[key]
  const streets=around(world,r).filter(s=>!alley(s)||alley(r))
  const real=n=>n.links.filter(e=>!alley(e.seg)).length>2,gap=offset?0:3.2
  return r[key]=free(r,streets,offset?[offset]:[-r.width/4,0,r.width/4],0,r.len,.3)
    .map(([a,b])=>[a>0||real(r.a)?a+gap:a,b<r.len||real(r.b)?b-gap:b]).filter(([a,b])=>b-a>.6)
}

// One arm of a junction, followed through its bends to the next junction. The mouth is where its whole width has left all other streets.
function arm(world,node,edge){
  const chain=[edge]
  let len=edge.len,end=edge.to
  while(end.links.length===2&&len<70){
    const next=end.links.find(e=>e.seg!==chain.at(-1).seg)
    if(!next||next.seg.width!==edge.seg.width||chain.some(e=>e.seg===next.seg))break
    chain.push(next);len+=next.len;end=next.to
  }
  const at=t=>{
    let i=0
    while(i<chain.length-1&&t>chain[i].len)t-=chain[i++].len
    return {...forward(chain[i].from,chain[i].yaw,t),yaw:chain[i].yaw,edge:chain[i]}
  }
  const own=new Set(chain.map(e=>e.seg)),w=edge.seg.width/2-.3
  const streets=[...world.streets.near(at(len/2),len/2+w+12)].filter(s=>!own.has(s)&&!alley(s)&&level(s,edge.seg))
  const taken=t=>{const p=at(t);return [-w,0,w].some(x=>on(forward(p,p.yaw,0,x),streets))}
  let from=0,to=len
  // From each end, the first spot with two free metres behind it.
  const clear=(t,d)=>!taken(t)&&!taken(t+d)&&!taken(t+2*d)
  while(from<len&&!clear(from,1))from+=STEP
  while(to>from&&!clear(to,-1))to-=STEP
  return {from,to,len,end,at}
}
// Where an arm begins, or null for a link inside a junction and one too short for paint and posts.
export function mouth(world,node,edge){
  if(edge.mouth!==undefined)return edge.mouth
  const a=arm(world,node,edge),room=a.to-a.from
  if(room<6.5||a.from>32)return edge.mouth=null
  const {x,z,yaw,edge:e}=a.at(a.from),shared=room<15&&a.end.id<node.id&&a.end.links.filter(l=>!alley(l.seg)).length>2
  return edge.mouth={x,z,yaw,seg:e.seg,first:edge,shared}
}
// Whether a spot lies on the asphalt of a street other than this one.
export const taken=(world,p,seg)=>on(p,[...world.streets.near(p,2)].filter(s=>s!==seg&&level(s,seg)))
// The crosswalks of a junction, one across each arm just outside the asphalt all arms share.
// None on a link inside a junction, and one, not two, on a short block between two.
export function crossings(world,node){
  if(node.crossings)return node.crossings
  const arms=node.links.filter(e=>!alley(e.seg)&&e.seg.kind!=='ramp'),out=[]
  if(arms.length>2)for(const e of arms){
    const m=mouth(world,node,e)
    if(m?.seg.sidewalk&&!m.shared)out.push(m)
  }
  return node.crossings=out
}

// Leftovers between turn lanes, too small to stand on, are asphalt too. An island somebody could stand on stays: a traffic circle, a square, a wide median.
export function slivers(world,node){
  if(node.slivers)return node.slivers
  const out=[]
  for(const first of node.links){
    const ring=[];let e=first,len=0
    do{
      ring.push(e);len+=e.len
      const back=e.yaw+Math.PI
      // At each corner the sharpest turn to the same side goes once around the patch of land.
      e=e.to.links.filter(l=>l.seg!==ring.at(-1).seg&&level(l.seg,first.seg)).map(l=>[((l.yaw-back)%(Math.PI*2)+Math.PI*2)%(Math.PI*2),l]).sort((a,b)=>a[0]-b[0])[0]?.[1]
    }while(e&&e!==first&&ring.length<60&&len<240)
    if(e!==first||ring.length<3||ring.some(l=>l.from.id<node.id)||ring.filter(l=>l.from===node).length>1)continue
    const points=ring.map(l=>l.from),area=points.reduce((s,p,i)=>{const q=points[(i+1)%points.length];return s+p.x*q.z-q.x*p.z},0)/2
    if(area<=0||area>1500)continue
    const streets=[...new Set(ring.map(l=>l.seg))]
    let left=0,island=false
    const x0=Math.min(...points.map(p=>p.x)),x1=Math.max(...points.map(p=>p.x)),z0=Math.min(...points.map(p=>p.z)),z1=Math.max(...points.map(p=>p.z))
    for(let x=x0;x<x1&&!island;x+=.7)for(let z=z0;z<z1;z+=.7){
      const p={x,z}
      if(!inside(p,points)||on(p,streets))continue
      left++
      if([0,1,2,3,4,5,6,7].every(i=>!on(forward(p,i*Math.PI/4,1),streets))){island=true;break}
    }
    if(left&&!island)out.push(points)
  }
  return node.slivers=out
}

// Counts for checks and for ?qa=1. Streets are observed (mapped), everything counted here is derived from them.
export function survey(world,center={x:0,z:0},r=300){
  const n={source:'derived from mapped streets',junctions:0,repaired:0,untouched:0,walksCut:0,walksLeftOut:0,sliversPaved:0,crosswalks:0,armsWithout:0}
  for(const j of world.junctions){
    if(distance(j,center)>r)continue
    n.junctions++
    let cut=0
    for(const {seg} of j.links)if(seg.sidewalk)for(const side of [1,-1]){
      const list=walks(world,seg,side),long=list.reduce((s,[a,b])=>s+Math.min(b,seg.len)-Math.max(a,0),0)
      if(!list.length)n.walksLeftOut++
      else if(long<seg.len-.1)n.walksCut++
      if(long<seg.len-.1)cut++
    }
    const paved=slivers(world,j).length,cross=crossings(world,j).length
    n.sliversPaved+=paved;n.crosswalks+=cross;n.armsWithout+=j.links.length-cross
    if(cut||paved)n.repaired++;else n.untouched++
  }
  return n
}
