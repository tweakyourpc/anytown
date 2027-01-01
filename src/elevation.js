import {descent} from './wall.js'
import {bounds,clamp,distance,Grid,project,hash} from './math.js'
import {goldenGate,roadway as gateRoad} from './golden-gate.js'
import {skyRoad} from './skyway.js'
import {kitRoad} from './bridge-kits.js'
import {mapPoint} from './geography.js'
import {landscape} from './land.js'
import heights from '../maps/sarasota-heights.json' with {type:'json'}

// Project once per district. Smooth the decimetre samples over adjacent cells
// to suppress drainage-ditch spikes, then use the same surface for all meshes.
export function relief(world){
  if(world.land)return landscape(world)
  if(!world.projection)return
  const {lat,lon,step,grid}=heights
  const a=mapPoint(world,{lat,lon}),b=mapPoint(world,{lat:lat-step,lon:lon+step})
  const dx=b.x-a.x,dz=b.z-a.z,w=grid[0].length,h=grid.length
  if(a.x>world.limit.x1||a.z>world.limit.z1||a.x+w*dx<world.limit.x0||a.z+h*dz<world.limit.z0)return fallbackRelief(world)
  const sample=(i,j)=>grid[clamp(j,0,h-1)][clamp(i,0,w-1)]*.1
  const cubic=(a,b,c,d,t)=>(((-a+3*b-3*c+d)*t+3*a-6*b+3*c)*t+3*c-3*a)*t/6+(a+4*b+c)/6
  return (x,z)=>{
    const u=(x-a.x)/dx,v=(z-a.z)/dz,i=Math.floor(u),j=Math.floor(v)
    const fade=clamp(Math.min(u,v,w-1-u,h-1-v)/4)
    if(!fade)return 0
    const row=y=>cubic(sample(i-1,y),sample(i,y),sample(i+1,y),sample(i+2,y),u-i)
    return (cubic(row(j-1),row(j),row(j+1),row(j+2),v-j)-8)*fade
  }
}
// Gentle seeded rolling terrain for districts without a surveyed height grid.
// Deterministic per place (same coords, same hills), amplitude kept small so
// roads conform without turning city blocks into switchbacks.
function fallbackRelief(world){
  const seed=(world.lat?.toFixed(2)||'0')+','+(world.lon?.toFixed(2)||'0')
  const lattice=(i,j,cell)=>((hash(seed+':'+cell+':'+i+','+j)%10000)/10000)
  const noise=(x,z,cell)=>{
    const i=Math.floor(x/cell),j=Math.floor(z/cell)
    let u=(x/cell-i),v=(z/cell-j)
    u=u*u*(3-2*u);v=v*v*(3-2*v)
    const a=lattice(i,j,cell),b=lattice(i+1,j,cell),c=lattice(i,j+1,cell),d=lattice(i+1,j+1,cell)
    return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v
  }
  return (x,z)=>(noise(x,z,210)-.5)*4.6+(noise(x,z,63)-.5)*1.1
}
export const groundY=(world,p)=>(world.relief?.(p.x,p.z)||0)+descent(world.wall,p)

// OSM layers say what passes over what, not how high it is. Every road point gets
// the lowest height that clears whatever runs underneath it and keeps to a
// drivable slope, so a street under a bridge stays down unless it is climbing to
// a bridge of its own. Heights in metres above the ground.
const clearance=6.9,tight=5.2,spare=.5,step=10,steepest=.15
const freeway=/^(motorway|trunk|ramp)$/
const slope=s=>s.bridge?.05:freeway.test(s.kind||'')?.06:.08
function crossing(a,b,c,d){
  const ex=b.x-a.x,ez=b.z-a.z,fx=d.x-c.x,fz=d.z-c.z,det=ex*fz-ez*fx
  if(Math.abs(det)<1e-6)return null
  const t=((c.x-a.x)*fz-(c.z-a.z)*fx)/det,u=((c.x-a.x)*ez-(c.z-a.z)*ex)/det
  return t>=0&&t<=1&&u>=0&&u<=1?[t,u]:null
}
// Without anything known underneath, height follows the span: a creek bridge
// barely rises, a river crossing and a long viaduct stay high between their ends.
function floors(spans,ground,field,world){
  // Where the loaded map stops, a bridge does not: it holds its height there.
  const l=world.osm&&world.limit,cut=n=>l&&n.links.length<2&&Math.min(n.x-l.x0,l.x1-n.x,n.z-l.z0,l.z1-n.z)<2.5
  const seen=new Set(),floor=new Map(),rest=ground&&new Map()
  for(const first of spans){
    if(seen.has(first))continue
    const run=[first],ends=new Map(),queue=[]
    seen.add(first)
    for(let i=0;i<run.length;i++)for(const n of [run[i].a,run[i].b])for(const {seg} of n.links)
      if(seg.bridge&&!seen.has(seg)){seen.add(seg);run.push(seg)}
    const offer=(n,d)=>{if(d<(ends.get(n)??Infinity)){ends.set(n,d);queue.push(n)}}
    for(const s of run)for(const n of [s.a,s.b])if(n.links.filter(e=>e.seg.bridge).length<2||n.links.some(e=>!e.seg.bridge))if(!cut(n))offer(n,0)
    for(let i=0;i<queue.length;i++)for(const e of queue[i].links)if(e.seg.bridge)offer(e.to,ends.get(queue[i])+e.len)
    const k=.22+.78*clamp((run.reduce((sum,s)=>sum+s.len,0)-40)/160),high=clearance*k*k*(3-2*k)
    for(const s of run)s.reach=[ends.get(s.a)??1e3,ends.get(s.b)??1e3]
    if(ground){
      const low=field?.end||(n=>ground(n.x,n.z))
      hang(run,ends,low,rest)
      const bay=run.find(s=>s.bay)?.bay
      if(bay||run.some(s=>s.famous))crown(world,run,ends,low,rest,bay)
    }
    for(const s of run)floor.set(s,t=>s.bay?0:Math.min(high,.9+.09*Math.min((ends.get(s.a)??1e3)+t*s.len,(ends.get(s.b)??1e3)+(1-t)*s.len)))
  }
  return {floor,rest}
}
// The line of a bridge between its ends, weighing each end by how near it is.
function hang(run,ends,ground,rest){
  const feet=[...ends].filter(([,d])=>!d).map(([n])=>n),sum=new Map(),near=20
  if(!feet.length)feet.push(run[0].a)
  // The nearest ends decide; a viaduct of many ramps would else be slow.
  for(const foot of feet.slice(0,240)){
    const y=ground(foot),far=new Map([[foot,0]]),queue=[foot]
    for(let i=0;i<queue.length;i++)for(const e of queue[i].links){
      const d=far.get(queue[i])+e.len
      if(e.seg.bridge&&d<(far.get(e.to)??Infinity)){far.set(e.to,d);if(feet.length<near||d<900)queue.push(e.to)}
    }
    for(const [n,d] of far){
      const g=1/Math.max(d,1e-3),s=sum.get(n)||[0,0]
      s[0]+=g*y;s[1]+=g;sum.set(n,s)
    }
  }
  for(const [n,[a,b]] of sum)rest.set(n,()=>a/b)
  const y=n=>rest.get(n)?.()??ground(n)
  for(const s of run){const a=y(s.a),b=y(s.b);rest.set(s,t=>a+(b-a)*t)}
}
// Landmark bridges keep their own profiles and meet the ground at their true ends.
const roadway=(world,p)=>kitRoad(world,p)??(goldenGate(world)?gateRoad:skyRoad)(world,p)
function crown(world,run,ends,ground,rest,bay){
  const profile=bay?p=>bay.height(p,world):p=>roadway(world,p)
  const feet=[...ends].filter(([n,d])=>!d&&n.links.some(e=>e.seg.famous||e.seg.bay)).map(([n])=>({n,off:ground(n)-profile(n)}))
  const y=p=>{
    let v=profile(p)
    for(const {n,off} of feet){
      const approach=bay?Math.min(70,Math.abs(bay.station(n))-24):70
      const k=clamp(1-distance(p,n)/Math.max(1,approach))
      v+=off*k*k*(3-2*k)/Math.max(1,feet.filter(f=>distance(f.n,n)<1).length)
    }
    return v
  }
  for(const s of run)if(s.famous||s.bay){
    for(const n of [s.a,s.b])rest.set(n,()=>y(n))
    rest.set(s,t=>y({x:s.a.x+(s.b.x-s.a.x)*t,z:s.a.z+(s.b.z-s.a.z)*t}))
  }
}
function crossings(world,spans){
  const rails=new Grid(40),list=[]
  for(const r of world.rails||[])rails.add(r,bounds([r.a,r.b]))
  for(const over of spans){
    const mid={x:(over.a.x+over.b.x)/2,z:(over.a.z+over.b.z)/2}
    for(const under of [...world.streets?.near(mid,over.len/2)||[],...rails.near(mid,over.len/2)]){
      if((under.layer||0)>=(over.layer??1)||[under.a,under.b].some(n=>n===over.a||n===over.b))continue
      const at=crossing(over.a,over.b,under.a,under.b)
      if(at)list.push({over,under,t:at[0],u:at[1],need:clearance+spare,drop:0})
    }
  }
  return list
}
const flat=()=>0
export function grades(world){
  const spans=world.segments.filter(s=>s.bridge)
  if(!spans.length)return
  world.bridges=true
  const ground=world.relief||(spans.some(s=>s.bay)?flat:null)
  const field=world.relief&&world.field
  const {floor,rest}=floors(spans,ground,field,world),list=crossings(world,spans),limit=new Map(),inner=new Map()
  // The points along a segment: its two nodes and one about every ten metres.
  const line=s=>{
    if(!inner.has(s)){
      const n=Math.max(1,Math.ceil(s.len/step)),pts=[s.a]
      for(let i=1;i<n;i++)pts.push({seg:s,i})
      pts.push(s.b);inner.set(s,pts)
    }
    return inner.get(s)
  }
  const near=function*(p){
    if(p.seg){const l=line(p.seg);yield [l[p.i-1],p.seg];yield [l[p.i+1],p.seg]}
    else for(const {seg} of p.links||[]){const l=line(seg);yield [l[0]===p?l[1]:l.at(-2),seg]}
  }
  const around=(s,t)=>{const l=line(s),i=Math.min(l.length-2,Math.floor(t*(l.length-1)));return [l[i],l[i+1]]}
  // Where a road would lie without climbing: on the ground, or for a bridge on a
  // line hung between the ground at its ends. A valley below gives headroom free.
  const place=p=>p.seg?{x:p.seg.a.x+(p.seg.b.x-p.seg.a.x)*p.i/(line(p.seg).length-1),z:p.seg.a.z+(p.seg.b.z-p.seg.a.z)*p.i/(line(p.seg).length-1)}:p
  const soil=p=>{const q=place(p);return ground?ground(q.x,q.z):0}
  const level=p=>{
    const t=p.seg?p.i/(line(p.seg).length-1):0
    return rest?.get(p.seg||p)?.(t)??(field?p.seg?field.road(p.seg,t):field.end(p):undefined)??soil(p)
  }
  if(field)for(const s of field.roads.keys())line(s)
  const levelAt=(s,t)=>{
    if(!ground)return 0
    if(rest.has(s))return rest.get(s)(t)
    const own=field?.road(s,t)
    if(own!==undefined)return own
    return ground(s.a.x+(s.b.x-s.a.x)*t,s.a.z+(s.b.z-s.a.z)*t)
  }
  const above=new Map()
  for(const c of list){
    c.drop=levelAt(c.over,c.t)-levelAt(c.under,c.u)
    c.tops=around(c.over,c.t)
    if(c.under.len)for(const p of around(c.under,c.u))if(!c.tops.includes(p)){if(!above.has(p))above.set(p,[]);above.get(p).push(c)}
  }
  let height,cause
  // Raise what must rise, and follow it. Returns the loop when a road would have
  // to climb over itself with too little room.
  const settle=()=>{
    height=new Map();cause=new Map()
    const queue=[]
    const lift=(p,h,from,by)=>{
      if(h<=(height.get(p)||0)+.01)return
      height.set(p,h);cause.set(p,{from,by});queue.push(p)
    }
    for(const s of spans)line(s).forEach((p,i,l)=>lift(p,floor.get(s)(i/(l.length-1))-(ground?level(p)-soil(p):0),null,s))
    for(const c of list)if(c.need)for(const p of c.tops)lift(p,c.need-c.drop,null,c)
    for(let i=0;i<queue.length;i++){
      const p=queue[i],h=height.get(p)
      for(const [q,s] of near(p))lift(q,h-(limit.get(s)??slope(s))*s.len/(line(s).length-1),p,s)
      for(const c of above.get(p)||[])if(c.need)for(const q of c.tops){
        if(h+c.need-c.drop<=(height.get(q)||0)+.01)continue
        const loop=[c]
        for(let at=p;at;at=cause.get(at)?.from){
          if(at===q)return loop
          if(cause.get(at))loop.push(cause.get(at).by)
          if(loop.length>4000)return loop
        }
        lift(q,h+c.need-c.drop,p,c)
      }
    }
  }
  // Settle each contradiction in turn: steeper first, then less headroom, and
  // only then let that one crossing go.
  for(let tries=0,loop;tries<600&&(loop=settle());tries++){
    const roads=loop.filter(x=>!x.tops&&(limit.get(x)??slope(x))<steepest)
    if(roads.length){for(const s of new Set(roads))limit.set(s,Math.min(steepest,(limit.get(s)??slope(s))*1.35));continue}
    const passes=loop.filter(x=>x.tops),roomy=passes.filter(c=>c.need>tight)
    if(roomy.length)for(const c of roomy)c.need=Math.max(tight,c.need-1)
    else for(const c of passes)c.need=0
  }
  // Round off the crests and the feet of the ramps.
  for(let pass=0;pass<4;pass++){
    const next=new Map()
    for(const p of new Set([...height.keys()].flatMap(p=>[p,...[...near(p)].map(([q])=>q)]))){
      // Nearer points count for more, so short pieces of road stay even.
      let sum=0,weight=0,count=0
      for(const [q,s] of near(p)){const w=1/Math.max(.5,s.len/(line(s).length-1));sum+=w*(height.get(q)||0);weight+=w;count++}
      const h=height.get(p)||0
      next.set(p,count>1?(h+sum/weight)/2:h)
    }
    height=next
  }
  const top=p=>level(p)+(height.get(p)||0)
  for(const n of new Set(world.segments.flatMap(s=>[s.a,s.b])))n.rise=ground?(n.top=top(n))-soil(n):height.get(n)||0
  for(const s of world.segments){
    const l=inner.get(s)
    s.rise=null
    if(l&&ground){
      const tops=l.map(top),rise=l.map((p,i)=>tops[i]-soil(p))
      if(rise.some(h=>Math.abs(h)>.02))Object.assign(s,{rise,top:tops,ground})
    }else if(l&&l.some(p=>(height.get(p)||0)>.02))s.rise=l.map(p=>height.get(p)||0)
    s.graded=!!s.rise
  }
}
// Height of a road above the ground: at a point on it, or at p beside its middle.
export function deck(s,t,p){
  if(!s?.graded)return 0
  t=clamp(t)
  if(!s.ground)return along(s.rise,t)
  return along(s.top,t)-s.ground(p?p.x:s.a.x+(s.b.x-s.a.x)*t,p?p.z:s.a.z+(s.b.z-s.a.z)*t)
}
function along(list,t){
  const at=t*(list.length-1),i=Math.min(list.length-2,Math.floor(at))
  return list[i]+(list[i+1]-list[i])*(at-i)
}
// Level or surveyed ground. Bridges hang from the ground, so they follow it.
export function setRelief(world,relief){
  if(world.relief===relief||!world.osm){world.relief=relief;return}
  world.relief=relief
  for(const s of world.segments)Object.assign(s,{rise:null,top:null,ground:null,graded:false})
  grades(world)
}
export function roadAtHeight(world,p){
  if(!world.bridges)return
  let best,score=Infinity
  for(const road of world.streets.near(p,12)){
    const hit=project(p,road.a,road.b)
    const margin=road.bay?.walk??(world.osm&&road.sidewalk?2.2:1.5)
    if(hit.d>road.width/2+margin)continue
    const y=deck(road,hit.t,p)
    const diff=p.deck==null?0:Math.abs(p.deck-y)
    const cost=hit.d+diff*3+(Number.isFinite(p.yaw)?Math.abs(Math.sin(p.yaw-road.yaw))*4:0)
    if(cost<score){score=cost;best={...hit,road,y}}
  }
  return best
}
export function fitMesh(batch,world,from,glows,type,p){
  const road=type==='road'?p:null
  const node=type==='junction'?p:null
  const hung=road?.graded&&road.ground,fixed=node?.rise||0
  if(!world.relief&&!road?.graded&&!fixed)return
  const pos=batch.pos,base=type==='block'||type==='prop'?groundY(world,p):0
  const dx=road?road.b.x-road.a.x:0,dz=road?road.b.z-road.a.z:0
  for(let i=from;i<pos.length;i+=3){
    const x=pos[i],z=pos[i+2],y=pos[i+1]
    if(hung||fixed&&node.top!=null&&world.relief){
      pos[i+1]+=hung?along(road.top,clamp(((x-road.a.x)*dx+(z-road.a.z)*dz)/(road.len*road.len))):node.top
      continue
    }
    const h=type==='prop'||type==='block'&&y>.3?base:(world.relief?.(x,z)||0)
    const t=road?.graded?clamp(((x-road.a.x)*dx+(z-road.a.z)*dz)/(road.len*road.len)):0
    pos[i+1]+=h+fixed+deck(road,t)
  }
  for(let i=glows;i<batch.glows.length;i++){
    const a=batch.glows[i].pos
    a[1]+=(world.relief?.(a[0],a[2])||0)+fixed
  }
}
// The stone edge of a long pool from west to east. Legs are [dx,dz,waterY,groundY]
// from the prop's own ground height, which is the pool bed where one is dug.
export function poolRibbon(world,west,east,half){
  const x=(west.x+east.x)/2,z=(west.z+east.z)/2,at=i=>({x:west.x+(east.x-west.x)*i/40,z:west.z+(east.z-west.z)*i/40})
  // The highest ground across the width, so no part of the edge is buried.
  const high=Array.from({length:41},(_,i)=>{const p=at(i);return Math.max(...[-half-2,0,half+2].map(d=>groundY(world,{x:p.x,z:p.z+d})))})
  const base=groundY(world,{x,z})
  const legs=high.map((_,i)=>{
    const near=high.slice(Math.max(0,i-2),i+3),level=near.reduce((a,b)=>a+b)/near.length-base,p=at(i)
    return [p.x-x,p.z-z,level+.05,level]
  })
  return {x,z,legs}
}
// Built floors (memorial terrace/interior): axis-aligned rects at absolute Y,
// optionally ramping along x from y0 to y1. Actors walk on the highest floor
// whose rect contains them, so stairs and terraces can be climbed on foot.
export function floorAt(world,p){
  if(!world.floors)return null
  let best=null
  for(const f of world.floors){
    if(f.yaw!==undefined){
      // A turned ramp: y0 at its back, y1 at its front.
      const dx=p.x-f.x,dz=p.z-f.z,c=Math.cos(f.yaw),s=Math.sin(f.yaw),u=dx*c-dz*s,v=dx*s+dz*c
      if(Math.abs(u)>f.w/2||Math.abs(v)>f.d/2)continue
      const y=f.y0+(f.y1-f.y0)*(v/f.d+.5)
      if(best==null||y>best)best=y
      continue
    }
    if(p.x<f.x0||p.x>f.x1||p.z<f.z0||p.z>f.z1)continue
    const y=f.y1!=null?f.y0+(f.y1-f.y0)*((p.x-f.x0)/((f.x1-f.x0)||1)):f.y
    if(best==null||y>best)best=y
  }
  return best
}
export const levelOf=(world,p)=>{
  const base=groundY(world,p)+(p.deck??(roadAtHeight(world,p)?.y||0))
  const floor=floorAt(world,p)
  return floor!=null?Math.max(base,floor):base
}
export const sameLevel=(a,b)=>Math.abs((a.deck||0)-(b.deck||0))<2.45
