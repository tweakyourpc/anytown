import {descent} from './wall.js'
import {bounds,clamp,Grid,project,hash} from './math.js'
import {mapPoint} from './geography.js'
import heights from '../maps/sarasota-heights.json' with {type:'json'}

// Project once per district. Smooth the decimetre samples over adjacent cells
// to suppress drainage-ditch spikes, then use the same surface for all meshes.
export function relief(world){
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

// OSM layers indicate ordering, not measured clearance. A bridge over a street or
// a railroad gets full clearance. Over water, or over nothing the map knows, its
// height follows its span: a creek bridge barely rises and a river crossing stays high.
const approach=155,clearance=6.9
const freeway=/^(motorway|trunk|ramp)$/
// Streets climb more steeply than freeways, about 9 percent at most, and about
// 15 percent where a ramp has to come down beside a street that runs underneath.
const climb=s=>freeway.test(s.kind||'')?1:1.35,steepest=2.2
function crossing(a,b,c,d){
  const ex=b.x-a.x,ez=b.z-a.z,fx=d.x-c.x,fz=d.z-c.z,det=ex*fz-ez*fx
  if(Math.abs(det)<1e-6)return null
  const t=((c.x-a.x)*fz-(c.z-a.z)*fx)/det,u=((c.x-a.x)*ez-(c.z-a.z)*ex)/det
  return t>=0&&t<=1&&u>=0&&u<=1?u:null
}
// Give each joined run of bridge its height, as a distance down the approach.
// Returns the places where a street passes underneath.
function decks(world,spans){
  const rails=new Grid(40),seen=new Set(),below=[]
  for(const r of world.rails||[])rails.add(r,bounds([r.a,r.b]))
  for(const first of spans){
    if(seen.has(first))continue
    const run=[first]
    let over=false,span=0
    seen.add(first)
    for(let i=0;i<run.length;i++){
      const s=run[i],mid={x:(s.a.x+s.b.x)/2,z:(s.a.z+s.b.z)/2}
      span+=s.len
      for(const n of [s.a,s.b])for(const {seg} of n.links)if(seg.bridge&&!seen.has(seg)){seen.add(seg);run.push(seg)}
      for(const o of [...world.streets?.near(mid,s.len/2)||[],...rails.near(mid,s.len/2)]){
        if((o.layer||0)>=(s.layer??1)||[o.a,o.b].some(n=>n===s.a||n===s.b))continue
        const t=crossing(s.a,s.b,o.a,o.b)
        if(t==null)continue
        over=true
        if(o.len&&!o.bridge)below.push([o,t])
      }
    }
    // .22 of the profile is about 0.9 m.
    const k=over?1:.22+.78*clamp((span-40)/160)
    for(const s of run)s.deckDistance=approach*(1-k)
  }
  return below
}
// Shortest distance along the roads from any of the seeds, up to the approach length.
function spread(seeds,rate){
  const found=new Map(),queue=[]
  const offer=(n,d)=>{if(d<approach&&d<(found.get(n)??Infinity)){found.set(n,d);queue.push(n)}}
  for(const [n,d] of seeds)offer(n,d)
  for(let i=0;i<queue.length;i++)for(const e of queue[i].links)offer(e.to,found.get(queue[i])+e.len*rate(e.seg))
  return n=>found.get(n)??approach
}
// Every road at a node shares the node's height, so side streets climb to meet
// a raised corner. A street under a bridge has nodes of its own and stays down.
export function grades(world){
  const spans=world.segments.filter(s=>s.bridge)
  if(!spans.length)return
  world.bridges=true
  const below=decks(world,spans),ends=spans.flatMap(s=>[[s.a,s.deckDistance],[s.b,s.deckDistance]])
  const gentle=spread(ends,climb),steep=spread(ends,()=>steepest)
  const ground=spread(below.flatMap(([s,t])=>[[s.a,t*s.len*steepest],[s.b,(1-t)*s.len*steepest]]),()=>steepest)
  for(const n of new Set(world.segments.flatMap(s=>[s.a,s.b]))){
    const d=Math.max(gentle(n),Math.min(approach-ground(n),steep(n)))
    if(d<approach)n.deckDistance=d
  }
  for(const s of world.segments)s.graded=[s,s.a,s.b].some(p=>p.deckDistance<approach)
}
export function deck(s,t){
  if(!s?.graded)return 0
  const a=s.a.deckDistance??approach,b=s.b.deckDistance??approach
  const rate=Math.max(climb(s)*s.len,Math.abs(a-b))
  const k=clamp(1-Math.min(s.deckDistance??approach,a+t*rate,b+(1-t)*rate)/approach)
  return clearance*k*k*(3-2*k)
}
export function roadAtHeight(world,p){
  if(!world.bridges)return
  let best,score=Infinity
  for(const road of world.streets.near(p,12)){
    const hit=project(p,road.a,road.b)
    if(hit.d>road.width/2+1.5)continue
    const y=deck(road,hit.t)
    const diff=p.deck==null?0:Math.abs(p.deck-y)
    const cost=hit.d+diff*3+(Number.isFinite(p.yaw)?Math.abs(Math.sin(p.yaw-road.yaw))*4:0)
    if(cost<score){score=cost;best={...hit,road,y}}
  }
  return best
}
export function fitMesh(batch,world,from,glows,type,p){
  const road=type==='road'?p:null
  const node=type==='junction'?p:null
  const fixed=node?.deckDistance!=null?deck(node.links[0].seg,node.links[0].seg.a===node?0:1):0
  if(!world.relief&&!road?.graded&&!fixed)return
  const pos=batch.pos,base=type==='block'||type==='prop'?groundY(world,p):0
  const dx=road?road.b.x-road.a.x:0,dz=road?road.b.z-road.a.z:0
  for(let i=from;i<pos.length;i+=3){
    const x=pos[i],z=pos[i+2],y=pos[i+1]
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
