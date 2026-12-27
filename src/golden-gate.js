import {Batch,K,lit,surface} from './mesh.js'
import {mapPoint} from './geography.js'
import {clamp} from './math.js'

// The Golden Gate Bridge from its survey: tower outlines and heights as mapped in
// OpenStreetMap, spans of 343, 1280 and 343 m, and the trestles, pylons and the
// arch over Fort Point at either end. Local axes: z runs north along the bridge
// from the middle of the main span, x to its east, y is metres above the sea.
const towers=[[37.8140141,-122.4778909],[37.8255022,-122.4792333]],length=1280.6
// Middle of the roadway: along, across, height of the road, height of the ground.
const line=[[-1310,-58.9,55.5,55.5],[-1276,-38.9,57,46],[-1249,-26.1,58.2,40],[-1229,-18.2,59,34],[-1196,-7.6,60.2,25],[-1165,-2.1,61.3,15],[-1141,0,62,9],[-1094,0,63.2,3],[-981,0,65.6,3],
  [-640,0,71.5,-20],[-320,0,75.6,-60],[0,0,77,-60],[320,0,75.6,-60],[640,0,71.5,-5],[983,0,68,52],[1091,.3,67.4,64],[1130,.2,67.5,34],[1176,.2,67.8,18],[1228,.6,68.3,16],[1257,3.3,68.6,20],[1272,5.7,68.9,21],
  [1301,12.3,69.5,24],[1323,19,70,33],[1352,31.4,70.9,43],[1380,46,71.8,56],[1410,66,72.9,72.9]]
const legX=13.65

// Where the bridge lies in this world, or null when it is far away.
export function goldenGate(world){
  if(!world?.projection||!world.land)return null
  if(world.goldenGate!==undefined)return world.goldenGate
  const [s,n]=towers.map(([lat,lon])=>mapPoint(world,{lat,lon})),x=(s.x+n.x)/2,z=(s.z+n.z)/2,dx=n.x-s.x,dz=n.z-s.z,l=Math.hypot(dx,dz)
  const at={x,z,sin:dx/l,cos:dz/l,yaw:Math.atan2(dx,dz),scale:l/length}
  return world.goldenGate=Math.hypot(x-world.center.x,z-world.center.z)<22000?at:null
}
function local(g,p){
  const dx=(p.x-g.x)/g.scale,dz=(p.z-g.z)/g.scale
  return {u:dx*g.sin+dz*g.cos,v:dx*g.cos-dz*g.sin}
}
// Nearest point of the roadway: distance from its middle, height, metres from either end.
function nearest({u,v}){
  let best={d:Infinity}
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],du=b[0]-a[0],dv=b[1]-a[1],t=clamp(((u-a[0])*du+(v-a[1])*dv)/(du*du+dv*dv)),d=Math.hypot(a[0]+du*t-u,a[1]+dv*t-v)
    if(d<best.d)best={d,y:rise(a[0]+du*t)}
  }
  return best
}
// The road follows a smooth curve through its known heights.
function rise(u){
  let i=1
  while(i<line.length-1&&line[i][0]<u)i++
  const p=k=>line[clamp(k,0,line.length-1)],a=p(i-1),b=p(i),w=b[0]-a[0],t=clamp((u-a[0])/w)
  const slope=k=>{const q=p(k-1),r=p(k+1);return (r[2]-q[2])/(r[0]-q[0]||1)}
  const h=t*t*(3-2*t),m0=slope(i-1)*w,m1=slope(i)*w
  return a[2]+(b[2]-a[2])*h+m0*t*(1-t)*(1-t)-m1*t*t*(1-t)
}
export function onGoldenGate(world,road){
  const g=road.bridge&&road.kind==='motorway'&&goldenGate(world)
  return !!g&&road.points.every(p=>nearest(local(g,p)).d<13)
}
// Height of its road in this world's own terms.
export const roadway=(world,p)=>nearest(local(goldenGate(world),p)).y-world.land.datum
// Whether a point is close enough to touch the towers and cables.
export const beside=(world,p)=>{const g=goldenGate(world);return !!g&&nearest(local(g,p)).d<70}
// Its buildings on the map are towers, pylons and anchorages: here they are the real thing.
export function clearSite(world){
  const g=goldenGate(world)
  if(!g)return
  world.buildings=world.buildings.filter(b=>{
    const n=b.points.length,{u,v}=local(g,b.points.reduce((s,p)=>({x:s.x+p.x/n,z:s.z+p.z/n}),{x:0,z:0}))
    return !(Math.abs(v)<25&&u>-1210&&u<1110)
  })
}
const block=(g,u,x,wide,long,height)=>{
  const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
    const s=x+a*wide/2,q=u+b*long/2
    return {x:g.x+(q*g.sin+s*g.cos)*g.scale,z:g.z+(q*g.cos-s*g.sin)*g.scale}
  }),xs=points.map(p=>p.x),zs=points.map(p=>p.z)
  return {points,height,pier:true,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)}
}
const pylons=[[-1094,15.6,9.6,5.6],[-981,15.6,9.6,5.6],[983,15.6,9.6,5.6],[1091,20.8,9.6,5.6]]
export function solids(world){
  const g=goldenGate(world),{limit:l}=world
  if(!g)return []
  return [...[-640,640].map(u=>block(g,u,0,46,25,13)),...pylons.flatMap(([u,x,long,wide])=>[-1,1].map(s=>block(g,u,s*x,wide,long,40)))]
    .filter(b=>b.x1>l.x0&&b.x0<l.x1&&b.z1>l.z0&&b.z0<l.z1)
}

const orange='#b5432e',shade='#9d3826',red=surface(orange),dim=surface(shade),concrete=surface('#a39d90',K.stone),road=surface('#48474b',K.plain),walk=surface('#98938a')
const lamp=lit('#ffd9a0',1.25)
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
// Points along the road, evenly spaced, with the direction across it.
function stations(from,to,step){
  const path=[];let total=0
  for(let i=0;i<line.length;i++){if(i)total+=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]);path.push(total)}
  const out=[]
  const put=s=>{
    let i=1
    while(i<path.length-1&&path[i]<s)i++
    const a=line[i-1],b=line[i],t=clamp((s-path[i-1])/(path[i]-path[i-1])),mix=k=>a[k]+(b[k]-a[k])*t
    return {z:mix(0),x:mix(1),y:rise(mix(0)),ground:mix(3)}
  }
  for(let s=0;s<=total;s+=step){const p=put(s),q=put(Math.min(total,s+3)),o=put(Math.max(0,s-3)),l=Math.hypot(q.z-o.z,q.x-o.x);if(p.z>=from&&p.z<=to)out.push({...p,nx:(q.z-o.z)/l,nz:-(q.x-o.x)/l})}
  return out
}
const side=(p,x,y)=>[p.x+p.nx*x,p.y+y,p.z+p.nz*x]

function tower(f,z){
  const deck=rise(z)
  f.box(0,-6,z,48,26,20,concrete);for(const s of [-1,1])f.cyl(s*22,-6,z,10,26,concrete,16)
  f.box(0,8,z,40,5,17,concrete)
  // Each leg steps in on its way up, with a raised strip on every face.
  const steps=[[10,21,10,16],[21,74,7.8,14],[74,123,7.8,11.9],[123,162,7.8,10],[162,195,5.7,10],[195,225,3.9,7.7]]
  for(const s of [-1,1]){
    for(const [y0,y1,w,d] of steps){
      const y=(y0+y1)/2,h=y1-y0
      f.box(s*legX,y,z,w-1.1,h,d,red);f.box(s*legX,y,z,w,h,d-1.6,red)
      f.box(s*legX,y,z,w*.42,h-1.5,d+.5,dim);f.box(s*legX,y,z,w+.5,h-1.5,d*.4,dim)
    }
    f.box(s*legX,226,z,4.6,2,8.6,red);f.box(s*legX,228,z,3,2.4,5,red)
    f.cyl(s*legX,230.4,z,.35,2.4,surface('#ff3a22',K.beacon),8)
  }
  // Portal beams above the road, each with stepped brackets and ribs.
  const inner=y=>legX-(y>195?1.95:y>162?2.85:3.9)
  for(const [low,high,deep] of [[108.5,121,6.6],[149,161,6.2],[181.5,193,5.9],[213,223,5.5]]){
    const w=inner(low-1)*2,h=high-low
    f.box(0,(low+high)/2,z,w+.6,h,deep,red)
    for(const y of [low+.6,high-.6])f.box(0,y,z,w+.4,1.2,deep+.7,dim)
    for(let i=-3;i<=3;i++)f.box(i*w/8,(low+high)/2,z,.7,h-2.4,deep+.5,dim)
    for(const s of [-1,1])for(const [out,drop] of [[1.3,4.6],[2.8,2.8],[4.6,1.3]])f.box(s*(w/2-out/2),low-drop/2,z,out,drop,deep,red)
  }
  // Below the road the legs are braced crosswise.
  for(const [a,b] of [[14,37],[37,deck-9]]){
    for(const q of [-4,4])for(const s of [-1,1])beam(f,[-s*(legX-3.4),a,z+q],[s*(legX-3.4),b,z+q],1.8,1.8,red)
    f.box(0,b,z,legX*2-7,2.6,10,red)
  }
}
const cableY=u=>{
  const a=Math.abs(u),top=226.5,sag=145.5,k=sag/640/640
  if(a<=640)return top-sag+k*a*a
  if(a<=983){const t=(a-640)/343,end=rise(u)+7.5;return top+(end-top)*t-k*(a-640)*(983-a)}
  const t=clamp((a-983)/95);return rise(u)+7.5-10*t
}
function build(){
  const bulk=new Batch(),fine=new Batch(),f=bulk.at(),d=fine.at()
  for(const z of [-640,640])tower(f,z)
  const all=stations(-1298,1398,7.62),pairs=all.slice(1).map((p,i)=>[all[i],p,i])
  for(const [a,b,i] of pairs){
    if(i%2===0&&all[i+2]){
      const e=all[i+2]
      beam(f,side(a,0,-.62),side(e,0,-.62),18.9,.5,road)
      for(const s of [-1,1]){
        beam(f,side(a,s*11.3,-.25),side(e,s*11.3,-.25),3.7,.7,walk)
        beam(f,side(a,s*13.2,-.45),side(e,s*13.2,-.45),.5,1.5,red)
        for(const [y,h] of [[.42,.1],[.78,.08],[1.05,.08],[1.36,.16]])beam(d,side(a,s*13.1,y),side(e,s*13.1,y),h,h,red)
        for(const y of [.35,.72])beam(d,side(a,s*9.35,y),side(e,s*9.35,y),.14,.2,red)
      }
    }
    for(const s of [-1,1]){
      beam(d,side(a,s*13.1,0),side(a,s*13.1,1.4),.2,.2,red);beam(d,side(a,s*9.35,-.1),side(a,s*9.35,.8),.16,.16,red)
    }
    // The truss that stiffens the deck, as deep as a two-storey house.
    if(Math.min(a.y-a.ground,b.y-b.ground)<9.5||a.z>983&&a.z<1095)continue
    const x=Math.abs(a.z)<985?legX:12,low=-8.2
    for(const s of [-1,1]){
      beam(f,side(a,s*x,-1.1),side(b,s*x,-1.1),.8,.9,red);beam(f,side(a,s*x,low),side(b,s*x,low),.8,.9,red)
      beam(d,side(a,s*x,-1.1),side(a,s*x,low),.42,.42,red)
      beam(i%2?d:f,i%2?side(a,s*x,low):side(a,s*x,-1.1),i%2?side(b,s*x,-1.1):side(b,s*x,low),.55,.55,red)
    }
    if(i%2===0){beam(d,side(a,-x,-1.5),side(a,x,-1.5),.5,1.2,dim);beam(d,side(a,-x,low),side(a,x,low),.45,.5,dim)}
    beam(d,side(a,i%2?-x:x,low),side(b,i%2?x:-x,low),.35,.35,dim)
  }
  // Cables over the towers down to the anchorages, and the ropes that carry the road.
  const step=15.24
  for(const s of [-1,1]){
    let was=null
    for(const u of [...Array(143).keys()].map(k=>-1078+k*step).concat([-983,-640,640,983,1078]).sort((a,b)=>a-b)){
      const p=[s*legX,cableY(u),u]
      if(was)f.tube(was,p,.5,red,7,.5,false)
      was=p
    }
    for(let u=-968;u<=968;u+=step){
      const top=cableY(u),low=rise(u)-.8
      if(top-low<2||Math.abs(Math.abs(u)-640)<9)continue
      for(const q of [-.3,.3])beam(d,[s*legX,low,u+q],[s*legX,top,u+q],.09,.09,red)
      f.box(s*legX,top,u,1.3,1.2,.9,dim)
    }
    for(const [u,x,long,wide] of pylons){
      const y=rise(u),low=u>0?14:-4
      f.box(s*x,(low+y+2)/2,u,wide,y+2-low,long,concrete);f.box(s*x,y+4.6,u,wide-1.2,5.4,long-1.6,concrete);f.box(s*x,y+8.2,u,wide-2.6,2,long-3.4,concrete)
      for(const q of [-1,0,1])f.box(s*x+s*wide/2,(low+y)/2,u+q*long*.28,.5,y-low-3,1,concrete)
    }
  }
  f.box(0,41,1037,31,50.5,100,concrete)
  f.box(0,28,-1148,27,60,95,concrete)
  // The steel arch that spares the old fort.
  const arch=k=>{const t=(k-6)/6;return 53.5-31*t*t}
  for(const s of [-1,1])for(let k=0;k<12;k++){
    const z=j=>-1087+j*8.3,x=s*12
    for(const o of [0,-4.2])beam(f,[x,arch(k)+o,z(k)],[x,arch(k+1)+o,z(k+1)],1,1,red)
    beam(f,[x,arch(k)-(k%2?4.2:0),z(k)],[x,arch(k+1)-(k%2?0:4.2),z(k+1)],.6,.6,red)
    beam(f,[x,arch(k),z(k)],[x,rise(z(k))-8.2,z(k)],.7,.7,red)
    if(s>0){beam(f,[-x,arch(k),z(k)],[x,arch(k),z(k)],.6,.7,dim);beam(d,[k%2?-x:x,arch(k),z(k)],[k%2?x:-x,arch(k+1),z(k+1)],.5,.5,dim)}
  }
  // Trestles on land: four braced legs to a tower.
  const ends=stations(-1290,1395,38.1).filter(p=>(p.z>1100||p.z<-1204)&&p.y-p.ground>13)
  for(const p of ends){
    const q=(x,y,o)=>[p.x+p.nx*x-p.nz*o,y,p.z+p.nz*x+p.nx*o],high=p.y-8.4,low=p.ground-5,tiers=Math.max(1,Math.round((high-low)/13)),wide=t=>11.6+2.6*(1-t),h=t=>low+(high-low)*t
    for(let k=0;k<tiers;k++){
      const t=k/tiers,n=(k+1)/tiers
      for(const o of [-5,5]){
        for(const s of [-1,1])beam(f,q(s*wide(t),h(t),o),q(s*wide(n),h(n),o),1,1,red)
        for(const s of [-1,1])beam(f,q(-s*wide(t),h(t),o),q(s*wide(n),h(n),o),.5,.5,red)
        beam(f,q(-wide(n),h(n),o),q(wide(n),h(n),o),.8,.8,red)
      }
      for(const s of [-1,1]){for(const o of [-1,1])beam(f,q(s*wide(t),h(t),-o*5),q(s*wide(n),h(n),o*5),.45,.45,red);beam(f,q(s*wide(n),h(n),-5),q(s*wide(n),h(n),5),.7,.7,red)}
    }
    for(const s of [-1,1])for(const o of [-5,5])f.box(...q(s*wide(0),p.ground+.4,o),2.6,3,2.6,concrete)
  }
  // Lamps lean over the road from both walks.
  for(const [i,p] of stations(-1290,1390,45.72).entries())for(const s of [-1,1]){
    if(i%2!==(s>0?0:1)&&Math.abs(p.z)>983)continue
    beam(d,side(p,s*9.9,0),side(p,s*9.9,7.2),.3,.3,red);beam(d,side(p,s*9.9,7.2),side(p,s*9.1,8.3),.26,.26,red);beam(d,side(p,s*9.2,8.3),side(p,s*7.4,8.4),.24,.24,red)
    beam(d,side(p,s*8.4,8.15),side(p,s*7.2,8.2),.5,.18,lamp)
  }
  return [bulk.geometry(),fine.geometry()]
}
let shapes
// Two meshes: the whole bridge, and the small parts that only show from nearer by.
export function goldenGateMesh(world,Mesh,Group,material){
  const g=goldenGate(world)
  if(!g)return null
  shapes??=build()
  const group=new Group()
  for(const s of shapes)group.add(new Mesh(s,material))
  group.position.set(g.x,-world.land.datum,g.z);group.rotation.y=g.yaw;group.scale.set(g.scale,1,g.scale)
  group.userData.look=eye=>{
    const {u,v}=local(g,eye),d=Math.hypot(Math.max(0,Math.abs(u)-1350),v)
    group.children[1].visible=d<3200
  }
  return group
}
