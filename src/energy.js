import {area} from './flock.js'
import {mapPoint} from './geography.js'
import {groundY} from './elevation.js'
import {bounds,clamp,hash,inside} from './math.js'

// Wind turbines and solar farms where they really stand, from two public domain lists of the U.S. Geological Survey.
// scripts/energy.mjs packs them into docs/energy, one file per degree.
const home='https://tweakyourpc.github.io/anytown/',tiles=new Map(),step=4
// On a clear day a turbine is seen from this far. Metres.
export const sight=15000

async function read(name){
  for(const base of globalThis.location?.protocol==='file:'?[home]:['',home]){
    try{const r=await fetch(base+'energy/'+name+'.json');if(r.ok)return await r.json()}catch{/* The next place may have it. */}
  }
  return null
}
function once(name){
  if(!tiles.has(name))tiles.set(name,read(name).then(data=>{if(!data)tiles.delete(name);return data}))
  return tiles.get(name)
}
const ringOf=steps=>{let lat=0,lon=0;const out=[];for(let i=0;i<steps.length;i+=2)out.push({lat:(lat+=steps[i])/1e5,lon:(lon+=steps[i+1])/1e5});return out}
// What of the lists belongs to this piece of the map.
export function energyOf(world,cells){
  const {x0,z0,x1,z1}=world.limit,wind=[],solar=[],seen=new Set()
  for(const {farms,wind:rows,solar:fields} of cells){
    for(const [lat,lon,hub,rotor,kilowatts,farm] of rows){
      const p=mapPoint(world,{lat,lon})
      if(p.x<x0-sight||p.x>x1+sight||p.z<z0-sight||p.z>z1+sight)continue
      const [name,year,count,megawatts]=farms[farm]
      wind.push({x:p.x,z:p.z,hub,rotor,kilowatts,name,year,count,megawatts,lat,lon})
    }
    for(const [name,year,megawatts,axis,tilt,azimuth,polygons] of fields){
      const shapes=polygons.map(rings=>rings.map(r=>ringOf(r).map(p=>mapPoint(world,p)))),boxes=shapes.map(r=>bounds(r[0]))
      const box={x0:Math.min(...boxes.map(b=>b.x0)),x1:Math.max(...boxes.map(b=>b.x1)),z0:Math.min(...boxes.map(b=>b.z0)),z1:Math.max(...boxes.map(b=>b.z1))},id=name+box.x0.toFixed()
      // A farm on the line between two degrees is in both files.
      if(box.x1<x0||box.x0>x1||box.z1<z0||box.z0>z1||seen.has(id))continue
      seen.add(id);solar.push({name,year,megawatts,axis,tilt,azimuth,shapes,boxes,box})
    }
  }
  return {wind,solar}
}
// Asked for together with the map. A slow answer is not waited for.
export async function fetchEnergy(world,patience=3000){
  if(!world.limit||!world.projection)return null
  const {x0,z0,x1,z1}=world.limit,wide={...world,osm:true,limit:{x0:x0-sight,x1:x1+sight,z0:z0-sight,z1:z1+sight}}
  const load=async()=>{
    const keys=area(wide),list=keys.length?await once('list'):null
    return energyOf(world,(await Promise.all(keys.filter(k=>list?.includes(k)).map(once))).filter(Boolean))
  }
  return Promise.race([load().catch(()=>null),new Promise(done=>setTimeout(done,patience,null))])
}
// Marks the ground of the solar farms, so that no crop, tree or invented house comes there, and gives each tower its place.
export function installEnergy(world){
  const {wind=[],solar=[]}=world.energy||{},{x0,x1,z0,z1}=world.limit
  world.turbines=wind;world.solar=solar
  for(const t of wind){
    const r=clamp(t.hub*.028,.5,2.6)
    if(t.x>x0&&t.x<x1&&t.z>z0&&t.z<z1){const box={x0:t.x-r,x1:t.x+r,z0:t.z-r,z1:t.z+r};world.solids.add({points:[{x:t.x-r,z:t.z-r},{x:t.x+r,z:t.z-r},{x:t.x+r,z:t.z+r},{x:t.x-r,z:t.z+r}],...box,height:t.hub},box);(world.clearings??=[]).push({x:t.x,z:t.z,r:13})}
  }
  if(!solar.length)return
  const w=Math.ceil((x1-x0)/step),h=Math.ceil((z1-z0)/step),mark=new Uint8Array(w*h)
  for(const f of solar)f.shapes.forEach(([outer,...holes],k)=>{
    const b=f.boxes[k],a=Math.max(0,Math.floor((b.x0-x0)/step)),e=Math.min(w-1,Math.floor((b.x1-x0)/step))
    for(let j=Math.max(0,Math.floor((b.z0-z0)/step));j<=Math.min(h-1,Math.floor((b.z1-z0)/step));j++)for(let i=a;i<=e;i++){
      const p={x:x0+(i+.5)*step,z:z0+(j+.5)*step}
      if(inside(p,outer)&&!holes.some(q=>inside(p,q)))mark[j*w+i]=1
    }
  })
  const clear=(x,z,r)=>{for(let j=Math.max(0,Math.floor((z-r-z0)/step));j<=Math.min(h-1,Math.floor((z+r-z0)/step));j++)for(let i=Math.max(0,Math.floor((x-r-x0)/step));i<=Math.min(w-1,Math.floor((x+r-x0)/step));i++)if(mark[j*w+i])mark[j*w+i]=2}
  for(const s of world.segments)for(let t=0;t<=s.len;t+=step)clear(s.a.x+(s.b.x-s.a.x)*t/s.len,s.a.z+(s.b.z-s.a.z)*t/s.len,s.width/2+2)
  world.buildings=world.buildings.filter(b=>{
    const q=bounds(b.points),x=(q.x0+q.x1)/2,z=(q.z0+q.z1)/2,at=mark[Math.floor((z-z0)/step)*w+Math.floor((x-x0)/step)]
    if(at&&b.estimated)return false
    if(at)clear(x,z,Math.max(q.x1-q.x0,q.z1-q.z0)/2+3)
    return true
  })
  world.solarAt=(x,z)=>{const i=Math.floor((x-x0)/step),j=Math.floor((z-z0)/step);return i<0||j<0||i>=w||j>=h?0:mark[j*w+i]}
}
// The height of the ground, near by and out to the horizon.
export function groundFar(world,p){
  const {x0,x1,z0,z1}=world.limit,land=world.land
  if(p.x>x0&&p.x<x1&&p.z>z0&&p.z<z1||!land?.far)return groundY(world,p)
  const {v,n,x0:a,z0:b,step:s}=land.far,u=clamp((p.x-a)/s,0,n-1.001),q=clamp((p.z-b)/s,0,n-1.001),i=u|0,j=q|0,f=u-i,g=q-j,k=j*n+i
  return (v[k]*(1-f)+v[k+1]*f)*(1-g)+(v[k+n]*(1-f)+v[k+n+1]*f)*g-land.datum-4
}
// Rows of panels in one farm: pieces of 24 m, [x, z, yaw]. Trackers stand in rows from north to south, fixed panels face south.
export const piece=24
export function rows(world,farm){
  const facing=farm.azimuth>=125&&farm.azimuth<=235?(180-farm.azimuth)*Math.PI/180:0,c=Math.cos(facing),s=Math.sin(facing),out=[],apart=farm.axis?6:7.6
  // Along a row and across the rows, in the farm's own direction.
  const at=farm.axis?(u,v)=>({x:v*c+u*s,z:u*c-v*s}):(u,v)=>({x:u*c+v*s,z:v*c-u*s}),L=world.limit
  farm.boxes.forEach((box,k)=>{
    const [outer,...holes]=farm.shapes[k],b={x0:Math.max(box.x0,L.x0),x1:Math.min(box.x1,L.x1),z0:Math.max(box.z0,L.z0),z1:Math.min(box.z1,L.z1)}
    if(b.x1<=b.x0||b.z1<=b.z0)return
    const mid={x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2},r=Math.hypot(b.x1-b.x0,b.z1-b.z0)/2,n=Math.ceil(r/piece),m=Math.ceil(r/apart)
    for(let j=-m;j<=m;j++){
      // A wide lane for the service truck after every tenth row.
      if((j+m)%11===10)continue
      for(let i=-n;i<=n;i++){
        const fits=[-.46,-.2,.2,.46].every(e=>{const q=at((i+e)*piece,j*apart),p={x:mid.x+q.x,z:mid.z+q.z};return p.x>b.x0&&p.x<b.x1&&p.z>b.z0&&p.z<b.z1&&world.solarAt(p.x,p.z)===1&&inside(p,outer)&&!holes.some(h=>inside(p,h))})
        if(fits){const q=at(i*piece,j*apart);out.push([mid.x+q.x,mid.z+q.z,facing])}
      }
    }
  })
  return out
}
// The wind up at the hub is stronger. Below 3 m/s and in a storm the rotor stands still. Metres per second at the blade tips.
export const tipSpeed=wind=>{const v=wind*1.35;return v<3||v>25?0:Math.min(82,v*7.4)}
// A tracker follows the sun from east to west, up to 52 degrees, and lies flat at night. Radians, west positive.
export const trackAngle=([x,y])=>y<=.02?0:clamp(Math.atan2(-x,y),-.91,.91)
// Three of five carry a red light, and all of them flash at once.
export const lamped=t=>t.hub+t.rotor/2>61&&hash(t.lat+','+t.lon)%5<3
// The turbine a click points at, near or far.
export function turbineAlongRay(world,pos,ray,ground){
  const flat=Math.hypot(ray[0],ray[2]);let best=null,near=Infinity
  if(flat<.02)return null
  for(const t of world.turbines||[]){
    const dx=t.x-pos.x,dz=t.z-pos.z,d=(dx*ray[0]+dz*ray[2])/flat
    if(d<2||d>=near)continue
    const off=Math.abs(dx*ray[2]-dz*ray[0])/flat,y=pos.y+ray[1]*d/flat-ground(t)
    if(off<Math.max(t.hub*.035,d*.008)&&y>-2&&y<t.hub+t.rotor*.1||Math.hypot(off,y-t.hub)<t.rotor*.3){near=d;best=t}
  }
  return best&&{turbine:best,t:near/flat}
}
export function turbineFacts(t,length){
  return [t.name&&!/^unknown/i.test(t.name)&&t.name,t.year&&'Built '+t.year,length(t.hub)+' to the hub, '+length(t.rotor)+' across the blades, '+length(t.hub+t.rotor/2)+' to the highest tip',
    t.kilowatts&&(t.kilowatts/1000).toFixed(1)+' megawatts',t.count>1&&'One of '+t.count+(t.megawatts?', '+t.megawatts+' megawatts together':'')].filter(Boolean)
}
