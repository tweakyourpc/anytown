// Landmarks made by hand, each in a file of its own. To add one, import it and put it in the
// list: PLACES.md shows how. A landmark has a name, a spot, a direction and build(near,far).
import {groundY} from './elevation.js'
import {mapPoint} from './geography.js'
import {bounds,clamp,direction,distance,forward,inside} from './math.js'
import {Batch} from './mesh.js'
import {delicateArch} from './delicate-arch.js'
import {liberty} from './liberty.js'
import {progress,sights,shoreOf,slopeNear} from './sights.js'

export const handmade=[delicateArch,liberty,...sights]

// Metres across and in front of a landmark, as a spot in the world.
const spot=(o,[x,z])=>({x:o.x+Math.cos(o.yaw)*x+Math.sin(o.yaw)*z,z:o.z+Math.cos(o.yaw)*z-Math.sin(o.yaw)*x})

// A hot spring is a lake on the map. Its outline is kept for the spring, its plain water goes.
export function claimPools(world){
  world.poolRings={}
  if(world.projection&&world.wet)for(const s of sights)if(s.kind==='spring'){
    const p=mapPoint(world,{lat:s.at[0],lon:s.at[1]}),near=world.wet.areas.map(a=>{const q=bounds(a.ring);return {a,q,d:distance(p,{x:(q.x0+q.x1)/2,z:(q.z0+q.z1)/2})}}).filter(o=>o.d<s.size.wide*.8+8&&o.a.kind!=='river').sort((a,b)=>a.d-b.d)[0]
    if(near){world.poolRings[s.name]=near.a.ring;world.wet.areas=world.wet.areas.filter(a=>a!==near.a)}
  }
}
// Finds the ones that stand in this part of the map and makes room for them.
export function installHandmade(world,list=handmade){
  if(!world.osm||!world.projection)return
  const {x0,x1,z0,z1}=world.limit
  world.handmade=list.flatMap(of=>{
    const ring=world.poolRings?.[of.name],known=!ring&&world.pois?.find(p=>p.name===of.name),q=ring&&bounds(ring),p=ring?{x:(q.x0+q.x1)/2,z:(q.z0+q.z1)/2}:mapPoint(world,{lat:of.at[0],lon:of.at[1]})
    // The map knows the exact spot of many of them.
    if(known&&distance(known,p)<400)Object.assign(p,{x:known.x,z:known.z})
    return p.x>x0&&p.x<x1&&p.z>z0&&p.z<z1?[{of,x:p.x,z:p.z,yaw:of.yaw||0}]:[]
  })
  for(const o of world.handmade){
    const {of}=o
    if(of.kind==='view'&&world.terrainHeight)Object.assign(o,flattest(world,o))
    if(of.stand)o.stand=spot(o,of.stand)
    if(of.kind){if(of.kind!=='view'&&world.terrainHeight)o.stand=freeView(world,o);settle(world,o)}
    // No tree stands right in front of a visitor.
    if(of.kind&&of.kind!=='view'){const q=forward(o.stand,direction(o.stand,o),Math.min(22,of.stand[1]/2));world.clearings=[...(world.clearings||[]),{...o.stand,r:12},{x:q.x,z:q.z,r:Math.min(20,of.stand[1]/2)}]}
    if(of.clear)world.clearings=[...(world.clearings||[]),{x:o.x,z:o.z,r:of.clear}]
    // The map's plain block for it makes way.
    if(of.replaces)world.buildings=world.buildings.filter(b=>{const q=bounds(b.points);return distance(o,{x:(q.x0+q.x1)/2,z:(q.z0+q.z1)/2})>of.replaces})
    // Players are told how far it is, on a sign beside their first look at it.
    const note=progress[of.far]
    if(note?.sign&&world.props){
      const to=direction(o.stand,o),p=forward(o.stand,to,Math.min(6.5,of.stand[1]*.6),3)
      world.props.push({type:'progress',x:p.x,z:p.z,yaw:direction(p,o.stand),title:note.sign,name:of.name,text:note.text,far:of.far})
    }
    if(of.outline){const points=of.outline[0].map(p=>spot(o,[p.x,p.z])),box=bounds(points);world.solids.add({points,...box,height:of.outline[1]},box)}
    for(const [x,z,w,d,height] of note?.wire?[]:of.solids||[]){
      const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>spot(o,[x+a*w/2,z+b*d/2])),box=bounds(points)
      world.solids.add({points,...box,height},box)
    }
  }
}
// An overlook needs level ground for its floor.
function flattest(world,o){
  const high=world.terrainHeight;let best=null
  for(let x=-60;x<=60;x+=6)for(let z=-60;z<=60;z+=6){
    const p={x:o.x+x,z:o.z+z},h=[[0,0],[6,0],[-6,0],[0,6],[0,-6],[4,4],[-4,-4],[4,-4],[-4,4]].map(([a,b])=>high(p.x+a,p.z+b)),cost=(Math.max(...h)-Math.min(...h))*20+Math.hypot(x,z)*.3
    if(!best||cost<best.cost)best={...p,cost}
  }
  return {x:best.x,z:best.z}
}
// The spot nearest to the listed one from which hills and houses leave the sight free.
export function freeView(world,o){
  const high=world.terrainHeight,{size,stand}=o.of,away=stand[1],aim=high(o.x,o.z)+(size.high||2)*.55,houses=(world.buildings||[]).filter(b=>b.points?.length&&distance(b.points[0],o)<away*1.6+90);let best=null
  for(const far of [1,.8,1.25,.6,1.5])for(let k=0;k<24;k++){
    const turn=(k%2?1:-1)*Math.ceil(k/2)*Math.PI/12,p=spot(o,[Math.sin(turn)*away*far,Math.cos(turn)*away*far]),eye=high(p.x,p.z)+1.7
    let hidden=houses.some(b=>inside(p,b.points)||b.points.some(q=>distance(p,q)<4))?60:0
    for(let i=1;i<20;i++){const t=i/20*.92;hidden=Math.max(hidden,high(p.x+(o.x-p.x)*t,p.z+(o.z-p.z)*t)+.6-(eye+(aim-eye)*t))}
    if(world.wet?.areas.some(a=>inside(p,a.ring)))hidden+=40
    const steep=Math.hypot(high(p.x+3,p.z)-high(p.x-3,p.z),high(p.x,p.z+3)-high(p.x,p.z-3))/6
    const cost=Math.max(0,hidden)*2+Math.max(0,steep-.35)*30+Math.abs(turn)*3+Math.abs(far-1)*6
    if(!best||cost<best.cost)best={...p,cost}
  }
  return {x:best.x,z:best.z}
}
// What a park sight needs to know of the ground it stands on.
function settle(world,o){
  const {of}=o,{size}=of,ground=(x,z)=>groundY(world,spot(o,[x,z]))-groundY(world,o),ring=world.poolRings?.[of.name]
  o.site={ground,buried:true}
  if(ring){const shore=shoreOf(ring,o);o.site.shore=a=>shore(a+o.yaw);o.site.size={...size,wide:Math.min(size.wide,2*Math.max(...[0,1,2,3,4,5].map(k=>shore(k))))}}
  // The terrain is known now, though it is not laid out yet.
  const high=world.terrainHeight
  if(of.kind==='falls'&&high){const at=high(o.x,o.z);o.site.slope=slopeNear((x,z)=>{const p=spot(o,[x,z]);return high(p.x,p.z)-at},size.high)}
  if(of.kind==='steelbridge'){const road=[...world.streets.near(o,80)].find(s=>s.bridge);if(road){o.yaw=road.yaw+Math.PI/2;o.site.deck=Math.max(ground(-470,0),ground(470,0))}}
  const steam=(x,z,power,more)=>(world.plumes??=[]).push({type:'vent',...spot(o,[x,z]),yaw:o.yaw,power,always:true,...more})
  if(of.kind==='geyser'){steam(0,0,1.6);for(const [k,q] of [[0,1],[.4,.8],[-.4,.62]])steam(k,k,size.high*q/3.7,{jet:size})}
  if(of.kind==='spring')for(let k=0;k<5;k++)steam(Math.sin(k*2.4)*size.wide*.16*(k>0),Math.cos(k*2.4)*size.wide*.16*(k>0),clamp(size.wide/22,.6,3.2))
  if(of.kind==='lava')for(let k=0;k<4;k++)steam(Math.sin(k*1.6)*size.wide*.2,Math.cos(k*1.6)*size.wide*.2,6)
  if(of.kind==='falls'&&o.site.slope){const s=o.site.slope;steam(s.x+s.dx*s.length,s.z+s.dz*s.length,clamp(size.high/16,.8,5))}
}
// One mesh each for what shows from afar and for small parts that only show from near by.
export function handmadeMeshes(world,Mesh,Group,material,wire=material){
  return (world.handmade||[]).map(o=>{
    const far=new Batch(),near=new Batch(),group=new Group()
    o.of.build(far.at(),near.at(),o.site)
    for(const b of [far,near])if(b.indices.length)group.add(new Mesh(b.geometry(),progress[o.of.far]?.wire?wire:material))
    group.position.set(o.x,groundY(world,o),o.z);group.rotation.y=o.yaw
    // Far away the terrain is drawn coarser and would cover what lies flat on it.
    const flat=['spring','lava','geyser','terraces'].includes(o.of.kind),y=group.position.y
    group.userData.look=eye=>{
      const d=distance(o,eye)
      if(flat)group.position.y=y+clamp((d-160)/300)*2.5
      group.visible=d<(o.of.reach||2500)
      if(group.children[1])group.children[1].visible=d<(o.of.detail||250)
    }
    return group
  })
}
