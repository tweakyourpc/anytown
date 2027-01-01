// Rivers, lakes, sea and pools for any place, from the same map tiles as its streets.
// waterworks.js models a few famous waters in depth; this one covers everywhere else.
import {bounds,clamp,Grid,project} from './math.js'
import {area,clipRing,resample} from './waterworks.js'

const kinds={ocean:'ocean',river:'river',lake:'lake',pond:'pond',dock:'basin',swimming_pool:'pool'},widths={river:14,canal:9,stream:3}
const signed=r=>r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p.x*q.z-q.x*p.z},0)
// One polygon feature of a tile: outer rings with their holes, cut at the tile's edge so
// that neighbours meet without overlapping.
export function readArea(rings,t,tile){
  const out=[],kind=kinds[t.class]||'lake'
  let turn=0
  for(const points of rings){
    if(points.length<4)continue
    const way=Math.sign(signed(points)),ring=clipRing(points.slice(0,-1),tile)
    turn||=way
    if(way===turn){
      if(ring.length>2&&area(ring)>6)out.push({kind,id:t.id,ring,holes:[]})
      else out.push(null)
    }else if(out.at(-1)&&ring.length>2)out.at(-1).holes.push(ring)
  }
  return out.filter(Boolean)
}
export const flowing=t=>widths[t.class]&&t.brunnel!=='tunnel'&&!Number(t.intermittent)
// Fills the cells of a raster that lie inside a polygon.
export function fill({x0,z0,cell,w,h},{ring,holes},paint){
  const b=bounds(ring)
  for(let j=Math.max(0,Math.ceil((b.z0-z0)/cell));j<=Math.min(h-1,Math.floor((b.z1-z0)/cell));j++){
    const z=z0+j*cell,xs=[]
    for(const r of [ring,...holes])for(let i=0;i<r.length;i++){
      const p=r[i],q=r[(i+1)%r.length]
      if((p.z>z)!==(q.z>z))xs.push(p.x+(z-p.z)*(q.x-p.x)/(q.z-p.z))
    }
    xs.sort((a,b)=>a-b)
    for(let k=0;k+1<xs.length;k+=2)
      for(let i=Math.max(0,Math.ceil((xs[k]-x0)/cell));i<=Math.min(w-1,Math.floor((xs[k+1]-x0)/cell));i++)paint(j*w+i,x0+i*cell,z)
  }
}
const low=list=>{list.sort((a,b)=>a-b);return list[Math.floor(list.length*.2)]}
// A river's surface: the low ground along it, evened out over a few hundred metres.
function slopes(raster,rivers,ground){
  const size=48,grid={x0:raster.x0,z0:raster.z0,cell:size,w:Math.ceil(raster.w*raster.cell/size)+1,h:Math.ceil(raster.h*raster.cell/size)+1},heard=new Map()
  for(const a of rivers)fill({...raster,cell:12,w:Math.ceil(raster.w*raster.cell/12),h:Math.ceil(raster.h*raster.cell/12)},a,(k,x,z)=>{
    const c=Math.round((z-grid.z0)/size)*grid.w+Math.round((x-grid.x0)/size)
    if(!heard.has(c))heard.set(c,[])
    heard.get(c).push(ground(x,z))
  })
  let level=new Float32Array(grid.w*grid.h).fill(NaN)
  for(const [c,list] of heard)level[c]=low(list)
  for(let pass=0;pass<8;pass++){
    const next=level.slice()
    for(let j=0;j<grid.h;j++)for(let i=0;i<grid.w;i++){
      let sum=0,n=0
      for(let b=Math.max(0,j-1);b<=Math.min(grid.h-1,j+1);b++)for(let a=Math.max(0,i-1);a<=Math.min(grid.w-1,i+1);a++){const v=level[b*grid.w+a];if(v===v){sum+=v;n++}}
      if(n)next[j*grid.w+i]=sum/n
    }
    level=next
  }
  return (x,z)=>{
    const u=clamp((x-grid.x0)/size,0,grid.w-1.001),q=clamp((z-grid.z0)/size,0,grid.h-1.001),i=u|0,j=q|0,s=u-i,t=q-j,k=j*grid.w+i
    let sum=0,n=0
    for(const [v,g] of [[level[k],(1-s)*(1-t)],[level[k+1],s*(1-t)],[level[k+grid.w],(1-s)*t],[level[k+grid.w+1],s*t]])if(v===v){sum+=v*g;n+=g}
    return n>1e-6?sum/n:NaN
  }
}
// Water holds up nobody. Streets, causeways and bridges cross it.
export const crossed=(world,p,solid)=>[...world.streets.near(p,14)].some(s=>!(solid&&s.bridge)&&project(p,s.a,s.b).d<s.width/2+(s.bay?.walk||2.6))
const bed=.7,brim=-.03
export function tileWater(world){
  const L=world.limit,{field}=world,soft=!field&&world.relief,ground=field||soft||(()=>0),cell=3
  const raster={x0:Math.floor(L.x0/cell)*cell,z0:Math.floor(L.z0/cell)*cell,cell}
  raster.w=Math.ceil((L.x1-raster.x0)/cell)+1;raster.h=Math.ceil((L.z1-raster.z0)/cell)+1
  const {x0,z0,w,h}=raster,mask=new Float32Array(w*h).fill(NaN)
  const areas=world.wet.areas.map(a=>({...a,box:bounds(a.ring),size:area(a.ring)}))
  // A lake cut up by tiles is still one lake with one level.
  const sea=field?-field.datum:-.35,lakes=new Map(),river=areas.some(a=>a.kind==='river')?slopes(raster,areas.filter(a=>a.kind==='river'),ground):null
  for(const a of areas)if(a.kind!=='ocean'&&a.kind!=='river'){
    const key=a.id??a
    if(!lakes.has(key))lakes.set(key,[])
    const list=lakes.get(key),step=Math.max(1,Math.floor(a.ring.length/24))
    for(let i=0;i<a.ring.length;i+=step)list.push(ground(a.ring[i].x,a.ring[i].z))
    list.push(ground(a.box.x,a.box.z))
  }
  for(const [key,list] of lakes)lakes.set(key,field?low(list)-.1:sea)
  const surface=a=>a.kind==='ocean'?()=>sea:a.kind==='river'&&field?(x,z)=>{const y=river(x,z);return y===y?y:sea}:a.kind==='river'?()=>sea:()=>lakes.get(a.id??a)
  for(const a of areas){
    a.at=surface(a);a.level=a.at(a.box.x,a.box.z)
    fill(raster,a,(k,x,z)=>{mask[k]=a.at(x,z)})
  }
  const cellAt=(x,z)=>{const i=Math.round((x-x0)/cell),j=Math.round((z-z0)/cell);return i<0||j<0||i>=w||j>=h?-1:j*w+i}
  const maskAt=(x,z)=>{const k=cellAt(x,z);return k<0?NaN:mask[k]}
  // Creeks are only lines on the map: a strip of water in a shallow bed.
  const lines=[],course=new Grid(48)
  for(const l of world.wet.lines){
    const width=widths[l.kind],st=resample(l.points,6)
    for(const s of st){s.inArea=!Number.isNaN(maskAt(s.x,s.z));s.level=Math.min(ground(s.x,s.z),ground(s.x-s.dz*width*.6,s.z+s.dx*width*.6),ground(s.x+s.dz*width*.6,s.z-s.dx*width*.6))-.15;s.speed=l.kind==='canal'?.15:.6;s.white=0}
    for(let i=1;i<st.length;i++)st[i].level=Math.min(st[i].level,st[i-1].level+.02)
    lines.push({...l,width,st});for(const s of st)course.add(s,s)
  }
  for(const l of lines)for(const s of l.st)if(!s.inArea)
    for(let z=s.z-l.width/2;z<=s.z+l.width/2+.1;z+=1.5)for(let x=s.x-l.width/2;x<=s.x+l.width/2+.1;x+=1.5){const k=cellAt(x,z);if(k>=0&&!(mask[k]<=s.level))mask[k]=s.level}
  const wetAt=(x,z)=>!Number.isNaN(maskAt(x,z))
  const stops=p=>wetAt(p.x,p.z)&&!crossed(world,p)
  // Invented hills never dip below the water beside them.
  const relief=(x,z)=>{const g=soft?Math.max(ground(x,z),sea+.05):ground(x,z),m=maskAt(x,z);return Number.isNaN(m)||soft&&crossed(world,{x,z},true)?g:Math.min(g,m-bed)}
  // The current follows the nearest charted course, worked out once per 24 metre square.
  const drift=new Map(),slack=[.12,.08,0]
  const velocityAt=(x,z)=>{
    const i=Math.round(x/24),j=Math.round(z/24),k=i*65536+j
    if(!drift.has(k)){
      let best=null,near=160
      for(const s of course.near({x:i*24,z:j*24},near)){const d=Math.hypot(s.x-i*24,s.z-j*24);if(d<near){near=d;best=s}}
      drift.set(k,best?[best.dx*best.speed,best.dz*best.speed,0]:slack)
    }
    return drift.get(k)
  }
  function levelNear(p,r=70){
    for(let d=0;d<=r;d+=5)for(let k=0;k<(d?12:1);k++){
      const m=maskAt(p.x+d*Math.cos(k*Math.PI/6),p.z+d*Math.sin(k*Math.PI/6))
      if(!Number.isNaN(m))return world.relief?m+.03:0
    }
    return null
  }
  // On level ground (the Terrain switch, New York) all water lies at the kerb's foot.
  const flat=()=>({...model,areas:areas.map(a=>({...a,at:()=>brim})),lines:lines.map(l=>({...l,st:l.st.map(s=>({...s,level:brim}))})),levelAt:()=>brim})
  // The sea and the great lakes stay open in winter.
  const vast=areas.some(a=>a.kind==='ocean')||areas.reduce((s,a)=>s+(a.kind==='river'?0:a.size),0)>25e5
  const model={tiles:true,vast,edge:40,now:()=>world.relief?model:flat(),dem:field,areas,lines,falls:[],fountains:[],pools:[],cell,maskAt,wetAt,stops,relief,velocityAt,levelNear,ground,
    levelAt:(x,z)=>maskAt(x,z)||sea,sea:areas.some(a=>a.kind==='ocean')?sea||-.01:0}
  return model
}
