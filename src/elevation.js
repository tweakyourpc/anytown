import {descent} from './wall.js'
import {clamp,project,hash} from './math.js'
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

// OSM layers indicate ordering, not measured clearance. Carry a smooth grade
// out along the connected carriageway, never across to the street underneath.
const approach=155,clearance=6.9
export function grades(world){
  const queue=[]
  const keyOf=s=>s?.name||s?.kind||''
  const offer=(n,d,key,inYaw)=>{
    if(d>=approach||d>=(n.deckDistance??Infinity))return
    if(n.deckKey&&n.deckKey!==key)return
    n.deckDistance=d;n.deckKey=key;queue.push([n,d,key,inYaw])
  }
  const gradedSegs=new Set()
  for(const s of world.segments)if(s.bridge){
    gradedSegs.add(s)
    offer(s.a,0,keyOf(s),s.yaw+Math.PI);offer(s.b,0,keyOf(s),s.yaw)
  }
  if(!queue.length)return
  world.bridges=true
  // Carry the grade only along the same carriageway: same road name/kind, or a
  // straight-through continuation on an arterial. Never across to the street
  // passing underneath — that painted fake overpasses all over town.
  for(let i=0;i<queue.length;i++){
    const [n,d,key,inYaw]=queue[i]
    for(const e of n.links){
      const same=keyOf(e.seg)===key
      const straight=Math.abs(Math.atan2(Math.sin(e.yaw-inYaw),Math.cos(e.yaw-inYaw)))<.6
      if(!same&&!straight)continue
      if(!same&&!['motorway','trunk','primary'].includes(e.seg.kind||''))continue
      gradedSegs.add(e.seg);offer(e.to,d+e.len,keyOf(e.seg),e.yaw)
    }
  }
  for(const s of world.segments)s.graded=gradedSegs.has(s)
}
export function deck(s,t){
  if(!s?.graded)return 0
  if(s.bridge)return clearance
  const d=Math.min((s.a.deckDistance??Infinity)+t*s.len,(s.b.deckDistance??Infinity)+(1-t)*s.len)
  const k=clamp(1-d/approach)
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
