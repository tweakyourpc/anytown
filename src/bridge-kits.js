import {Batch,K,lit,surface} from './mesh.js'
import {mapPoint} from './geography.js'
import {clamp} from './math.js'
import {build} from './engine/shapes/kit.js'
import {shapes} from './engine/shapes/index.js'

// Famous bridges drawn by kit. One kit per kind of bridge, one line per bridge from the
// plan's bridge table: middle of the main span, spans and heights in feet as published.
// The mapped road keeps carrying the traffic; the kit adds towers, cables, hangers and
// anchorages at their real sizes. Each one starts as an early version and says so.
const ft=.3048
export const kinds=['suspension','cable-stayed','cantilever truss','through arch','deck arch','deck truss','through truss','trestle','stone arch','lift']
export const kitBridges=[
  {name:'Brooklyn Bridge',kit:'suspension',lat:40.7057,lon:-73.9964,main:1595.5,side:930,tower:272,clear:127,width:85,style:'stone',steel:'#b3a68c',stone:'#8e877b',cables:4,stays:true,lamps:true},
  {name:'Manhattan Bridge',kit:'suspension',lat:40.707,lon:-73.9905,main:1480,side:725,tower:336,clear:135,width:120,style:'steel',steel:'#6e7e8a',cables:4},
  {name:'George Washington Bridge',kit:'suspension',lat:40.8517,lon:-73.9527,main:3500,side:630,tower:604,clear:212,width:119,style:'lattice',steel:'#8b9298',cables:4,lamps:true},
  {name:'Verrazzano-Narrows Bridge',kit:'suspension',lat:40.60638889,lon:-74.04555556,main:4260,side:1215,tower:693,clear:228,width:103,style:'steel',steel:'#9a9fa3',cables:4,lamps:true},
  {name:'Mackinac Bridge',kit:'suspension',lat:45.817059,lon:-84.727822,main:3800,side:1800,tower:552,clear:155,width:68.6,style:'steel',steel:'#4e7658',towers:'#e4ddc8',cables:2,lamps:true}
]

// Where a bridge lies in this world: the mapped bridge road nearest its middle gives the line.
export function placeKit(world,b){
  if(!world?.projection||!world.roads)return null
  const c=mapPoint(world,b)
  if(Math.hypot(c.x-world.center.x,c.z-world.center.z)>22000)return null
  const n=mapPoint(world,{lat:b.lat+.001,lon:b.lon}),scale=Math.hypot(n.x-c.x,n.z-c.z)/111.132
  let best=null
  for(const r of world.roads){
    if(!r.bridge)continue
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],q=r.points[i],dx=q.x-a.x,dz=q.z-a.z,l=Math.hypot(dx,dz)
      if(l<25*scale)continue
      const t=clamp(((c.x-a.x)*dx+(c.z-a.z)*dz)/(l*l)),x=a.x+dx*t,z=a.z+dz*t,d=Math.hypot(c.x-x,c.z-z)
      if(d<160*scale&&(!best||d<best.d))best={d,x,z,sin:dx/l,cos:dz/l}
    }
  }
  return best&&{...best,scale,yaw:Math.atan2(best.sin,best.cos)}
}
export const kitsNear=world=>{
  if(world.kitPlaces?.roads===world.roads)return world.kitPlaces.list
  const list=kitBridges.map(b=>({b,at:placeKit(world,b)})).filter(k=>k.at)
  world.kitPlaces={roads:world.roads,list}
  return list
}
// Whether a point of a bridge road hangs from a kit's cables: no piers stand there.
export function hung(world,p){
  for(const {b,at} of kitsNear(world)){
    const dx=(p.x-at.x)/at.scale,dz=(p.z-at.z)/at.scale,u=dx*at.sin+dz*at.cos,x=dx*at.cos-dz*at.sin
    if(Math.abs(u)<(b.main/2+b.side)*ft-10&&Math.abs(x)<b.width*ft)return true
  }
  return false
}

// A straight beam between two points, w wide and h high.
function beam(f,a,b,w,h,m){
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)
  if(l<.01)return
  const n=d.map(v=>v/l),up=Math.abs(n[1])>.95?[0,0,1]:[0,1,0]
  let s=[up[1]*n[2]-up[2]*n[1],up[2]*n[0]-up[0]*n[2],up[0]*n[1]-up[1]*n[0]]
  const sl=Math.hypot(...s);s=s.map(v=>v/sl*w/2)
  const t=[n[1]*s[2]-n[2]*s[1],n[2]*s[0]-n[0]*s[2],n[0]*s[1]-n[1]*s[0]].map(v=>v/(w/2)*h/2)
  const at=(p,i,j)=>[p[0]+s[0]*i+t[0]*j,p[1]+s[1]*i+t[1]*j,p[2]+s[2]*i+t[2]*j]
  for(const [i,j,q,r] of [[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1],[-1,-1,1,-1]])f.face([at(a,i,j),at(b,i,j),at(b,q,r),at(a,q,r)].reverse(),m)
}

// The roadway: the published clearance over the main span, down across the side spans, to the ground beyond the anchorages.
export function profile(b,u){
  const half=b.main*ft/2,side=b.side*ft,top=b.clear*ft+3,sag=.000012,a=Math.abs(u),atTower=top-half*half*sag
  if(a<=half)return top-a*a*sag
  const t=clamp((a-half)/(side*1.5))
  return Math.max(2,atTower*(1-t*t*(3-2*t)))
}
const inside=(b,at,p)=>{
  const dx=(p.x-at.x)/at.scale,dz=(p.z-at.z)/at.scale
  return {u:dx*at.sin+dz*at.cos,x:dx*at.cos-dz*at.sin}
}
// A mapped bridge road that runs along a kit bridge takes its roadway.
export function onKit(world,road){
  if(!road.bridge||road.points.length<2)return null
  const a=road.points[0],z=road.points.at(-1),l=Math.hypot(z.x-a.x,z.z-a.z)
  for(const k of kitsNear(world)){
    if(l>20&&Math.abs(((z.x-a.x)*k.at.cos-(z.z-a.z)*k.at.sin)/l)>.35)continue
    // Look along each piece of the road, not only at its corners: a long straight way may have none on the span.
    const on=p=>{const q=inside(k.b,k.at,p);return Math.abs(q.u)<(k.b.main/2+k.b.side)*ft&&Math.abs(q.x)<k.b.width*ft*.8}
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],c=road.points[i],n=Math.max(1,Math.ceil(Math.hypot(c.x-a.x,c.z-a.z)/20))
      for(let j=0;j<=n;j++)if(on({x:a.x+(c.x-a.x)*j/n,z:a.z+(c.z-a.z)*j/n}))return k
    }
  }
  return null
}
// Height of a kit bridge's roadway in this world's own terms, or null away from one.
export function kitRoad(world,p){
  for(const k of kitsNear(world)){
    const q=inside(k.b,k.at,p)
    if(Math.abs(q.x)<k.b.width*ft*1.5&&Math.abs(q.u)<(k.b.main/2+k.b.side*2.6)*ft)return profile(k.b,q.u)-(world.land?.datum||0)
  }
  return null
}

// The map draws the towers and anchorages as plain buildings: here they are the real thing.
export function clearKitSites(world){
  const kits=kitsNear(world)
  if(!kits.length||!world.buildings)return
  world.buildings=world.buildings.filter(bl=>{
    const n=bl.points.length,c=bl.points.reduce((a,p)=>({x:a.x+p.x/n,z:a.z+p.z/n}),{x:0,z:0})
    return !kits.some(({b,at})=>{
      const q=inside(b,at,c),half=b.main*ft/2,end=half+b.side*ft,w=b.width*ft/2+14
      return Math.abs(q.x)<w&&(Math.abs(q.u)<half-20||Math.abs(Math.abs(q.u)-half)<24||Math.abs(Math.abs(q.u)-end)<28)
    })
  })
}
// Where each bridge begins, a sign says it is an early version, as every first version in the game does.
export function kitSigns(world){
  const out=[]
  for(const {b,at} of kitsNear(world))for(const s of [-1,1]){
    const u=s*(b.main/2+b.side*2.7)*ft,x=s*(b.width*ft/2+5),p={x:at.x+(u*at.sin+x*at.cos)*at.scale,z:at.z+(u*at.cos-x*at.sin)*at.scale}
    out.push({type:'progress',x:p.x,z:p.z,yaw:at.yaw+(s>0?Math.PI:0),far:'building',title:'PHASE 1: UNDER CONSTRUCTION',name:b.name,text:'An early version from the bridge kit. The roadway, stonework and lights come next.'})
  }
  return out
}

// The suspension kit. Local axes: z along the bridge from the middle of the main span, x across, y metres above the sea.
function suspension(world,b){
  const half=b.main*ft/2,side=b.side*ft,end=half+side,top=b.tower*ft,wide=b.width*ft
  const deck=u=>profile(b,u)
  const bulk=new Batch(),fine=new Batch(),f=bulk.at(),d=fine.at()
  const steel=surface(b.steel,K.metal),shade=surface(b.steel),tower=b.style==='stone'?surface(b.stone,K.stone):surface(b.towers||b.steel,K.metal)
  const stone=surface(b.stone||'#9a968c',K.stone),lamp=lit('#fff1cf',1.3)
  const planes=b.cables===4?[-.5,-.2,.2,.5]:[-.5,.5],xs=planes.map(p=>p*wide)
  const cableR=clamp(top/260,.3,.75)
  // Tower by tower.
  for(const s of [-1,1]){
    const u=s*half,floor=deck(u),across=wide+(b.style==='stone'?10:6)
    if(b.style==='stone'){
      const depth=18,arch=Math.max(12,Math.min(36,(top-floor)*.55)),open=10.3,pier=(across-2*open)/3
      f.box(0,(floor-6)/2,u,across+4,floor+6,depth+4,stone)
      for(const k of [0,1,2]){const x=-across/2+pier/2+k*(pier+open);f.box(x,floor+arch/2,u,pier,arch,depth,tower)}
      // Two pointed arches, then the solid top with its cornice.
      for(const k of [0,1]){
        const x0=-across/2+pier+k*(pier+open),x1=x0+open,peak=floor+arch,spring=peak-open*.75
        for(const [a,b2] of [[[x0,spring,u],[(x0+x1)/2,peak,u]],[[x1,spring,u],[(x0+x1)/2,peak,u]]])beam(f,a,b2,3.2,depth,tower)
      }
      f.box(0,(floor+arch+top)/2,u,across,top-floor-arch,depth,tower)
      f.box(0,top-3,u,across+2.4,1.6,depth+2.4,tower)
      f.box(0,top-1,u,across-4,1.4,depth-3,tower)
    }else{
      const leg=clamp(top*.035,3.5,8),tiers=b.style==='lattice'?9:4
      f.box(0,-2,u,across+leg*2+6,8,leg*2+6,stone)
      for(const x of [-1,1]){
        f.box(x*across/2,top/2,u,leg,top,leg*1.3,tower)
        if(b.style==='lattice')for(let t=0;t<tiers;t++){
          const y0=floor+ (top-floor)*t/tiers,y1=floor+(top-floor)*(t+1)/tiers
          for(const o of [-1,1]){beam(d,[x*across/2-leg/2,y0,u+o*leg*.66],[x*across/2+leg/2,y1,u+o*leg*.66],.6,.6,shade);beam(d,[x*across/2+leg/2,y0,u+o*leg*.66],[x*across/2-leg/2,y1,u+o*leg*.66],.6,.6,shade)}
        }
      }
      f.box(0,floor-4,u,across,3,leg,tower)
      for(let t=1;t<=tiers;t+=b.style==='lattice'?2:1){const y=floor+(top-floor)*t/tiers-2;f.box(0,y,u,across,b.style==='lattice'?2:3.2,leg*.9,tower)}
      f.box(0,top+.8,u,leg*1.6,1.6,leg*1.6,tower)
    }
  }
  // Anchorages at both ends.
  for(const s of [-1,1]){const u=s*end,y=deck(u);f.box(0,y/2,u,wide+10,y+8,34,stone)}
  // Cables: a curve across the main span, straighter runs down to the anchorages.
  const low=u=>deck(u)+2.2
  const cableY=u=>{
    const a=Math.abs(u)
    if(a<=half){const t=a/half;return low(0)+(top-2-low(0))*t*t}
    const t=(a-half)/side,straight=top-2+(deck(Math.sign(u)*end)+4-(top-2))*t
    return straight-side*.018*4*t*(1-t)
  }
  for(const x of xs){
    let was=null
    const step=Math.min(half/24,side/8),along=[-half,half]
    for(let u=-end;u<=end+.1;u+=step)along.push(u)
    for(const u of along.sort((a,c)=>a-c)){
      const p=[x,cableY(u),u]
      if(was)f.tube(was,p,cableR,steel,6,cableR,false)
      was=p
    }
    // Hangers down to the deck, and lamps along the outer cables.
    for(let u=-end+6;u<end-6;u+=7.6){
      if(Math.abs(Math.abs(u)-half)<5)continue
      const y=cableY(u),base=deck(u)+.4
      if(y-base>1.2)beam(d,[x,base,u],[x,y,u],.12,.12,steel)
    }
    if(b.lamps&&Math.abs(x)===wide/2)for(let u=-end;u<=end;u+=b.style==='stone'?12:18)d.box(x,cableY(u)+cableR+.35,u,.5,.5,.5,lamp)
  }
  // The stiffening girders along the deck edges, and the Brooklyn Bridge's diagonal stays.
  for(const x of [-wide/2,wide/2]){
    let was=null
    for(let u=-end;u<=end+.1;u+=8){const p=[x,deck(u)-.6,u];if(was)beam(f,was,p,.8,2.4,shade);was=p}
  }
  // A full-width deck just below the mapped road, out to the cables.
  for(let u=-end;u<end;u+=8)beam(f,[0,deck(u)-.45,u],[0,deck(u+8)-.45,u+8],wide,.5,shade)
  if(b.stays)for(const s of [-1,1])for(const x of xs)for(const dir of [-1,1])for(let k=1;k<=10;k++){
    const u=s*half+dir*k*Math.min(half,side)*.055
    if(Math.abs(u)>end)continue
    beam(d,[x,top-8,s*half],[x,deck(u)+.5,u],.14,.14,steel)
  }
  // Barricades along both shoulders where the cables begin, until the roadway is finished.
  const barricade=shapes.find(m=>m.id==='barricade')
  if(barricade)for(const s of [-1,1])for(const side of [-1,1])for(let k=0;k<3;k++){
    const u=s*(end-4-k*6),x=side*(wide/2-2.2)
    build(barricade.recipe,fine.at(x,deck(u)-.2,u,side>0?Math.PI/2:-Math.PI/2),1)
  }
  return [bulk.geometry(),fine.geometry()]
}

const kits={suspension}
// One group per famous bridge near this world. The small parts show only from nearer by.
export function kitMeshes(world,Mesh,Group,material){
  const out=[]
  for(const {b,at} of kitsNear(world)){
    const make=kits[b.kit]
    if(!make)continue
    const group=new Group()
    for(const s of make(world,b,at))group.add(new Mesh(s,material))
    group.position.set(at.x,-(world.land?.datum||0),at.z);group.rotation.y=at.yaw;group.scale.set(at.scale,1,at.scale)
    group.name=b.name
    group.userData.look=eye=>{group.children[1].visible=Math.hypot(eye.x-at.x,eye.z-at.z)<(b.main*ft+2600)*at.scale}
    out.push(group)
  }
  return out
}
