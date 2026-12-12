import {clamp,project} from './math.js'
import {mapPoint} from './geography.js'
import heights from '../maps/sarasota-heights.json' with {type:'json'}

// Project once per district. Smooth the decimetre samples over adjacent cells
// to suppress drainage-ditch spikes, then use the same surface for all meshes.
export function relief(world){
  if(!world.projection)return
  const {lat,lon,step,grid}=heights
  const a=mapPoint(world,{lat,lon}),b=mapPoint(world,{lat:lat-step,lon:lon+step})
  const dx=b.x-a.x,dz=b.z-a.z,w=grid[0].length,h=grid.length
  if(a.x>world.limit.x1||a.z>world.limit.z1||a.x+w*dx<world.limit.x0||a.z+h*dz<world.limit.z0)return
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
export const groundY=(world,p)=>world.relief?.(p.x,p.z)||0

// OSM layers indicate ordering, not measured clearance. Carry a smooth grade
// out along the connected carriageway, never across to the street underneath.
const approach=155,clearance=6.9
export function grades(world){
  const queue=[]
  const offer=(n,d)=>{
    if(d>=approach||d>=(n.deckDistance??Infinity))return
    n.deckDistance=d;queue.push(n)
  }
  for(const s of world.segments)if(s.bridge){
    offer(s.a,0);offer(s.b,0)
  }
  if(!queue.length)return
  world.bridges=true
  for(const n of queue)for(const e of n.links)offer(e.to,n.deckDistance+e.len)
  for(const s of world.segments)s.graded=s.a.deckDistance!=null||s.b.deckDistance!=null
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
export const levelOf=(world,p)=>groundY(world,p)+(p.deck??(roadAtHeight(world,p)?.y||0))
export const sameLevel=(a,b)=>Math.abs((a.deck||0)-(b.deck||0))<2.45
