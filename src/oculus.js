import {K,lit,surface} from './mesh.js'
import {bounds,clamp} from './math.js'
import {mapPoint} from './geography.js'
import {pave} from './times-square.js'

// The Oculus at the World Trade Center: a long eye-shaped hall of white steel
// ribs. They rise from the ground to two arches beside a slot of sky, then
// sweep out and up past them as a pair of wings, 51 metres at the tips.
const centre={lat:40.7115428,lon:-74.0114221}
const pairs=52,arch=30,tips=51.2

const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.z-b.x*a.z},0)/2)
export function installOculus(world){
  if(!world.osm||!world.projection)return
  const at=mapPoint(world,centre),{x0,x1,z0,z1}=world.limit
  if(at.x<x0||at.x>x1||at.z<z0||at.z>z1)return
  const b=world.buildings.find(o=>{
    const q=bounds(o.points),a=area(o.points)
    return Math.hypot((q.x0+q.x1)/2-at.x,(q.z0+q.z1)/2-at.z)<14&&a>1900&&a<3900
  })
  if(!b)return
  // The long axis runs between the two footprint corners farthest apart.
  let far=[0]
  for(const p of b.points)for(const q of b.points){const d=Math.hypot(p.x-q.x,p.z-q.z);if(d>far[0])far=[d,p,q]}
  const [long,p,q]=far
  const axis=Math.atan2(q.x-p.x,q.z-p.z),mid={x:(p.x+q.x)/2,z:(p.z+q.z)/2}
  let wide=0
  for(const o of b.points)wide=Math.max(wide,Math.abs((o.x-mid.x)*Math.cos(axis)-(o.z-mid.z)*Math.sin(axis)))
  // Nothing else is mapped on this spot: drop leftover parts inside the hall.
  Object.assign(b,{name:'The Oculus',height:arch,rise:0,oculus:{...mid,yaw:axis,long:long/2-.6,wide:wide-.5}})
  for(const n of world.buildings){
    if(n===b||!n.look)continue
    const q=bounds(n.points),d=Math.hypot((q.x0+q.x1)/2-mid.x,(q.z0+q.z1)/2-mid.z)
    if(d<190&&/house|shed/.test(n.look.type))n.pavilion=true
    else if(d<430&&n.height>95)n.look.curtain=true
  }
  pave(world,mid,world.buildings.map(o=>({b:o,q:bounds(o.points)})),p=>Math.hypot(p.x-mid.x,p.z-mid.z),{reach:112,tones:'light',yaw:axis,back:0})
  world.places.push({name:'The Oculus · World Trade Center',x:mid.x,z:mid.z,role:'mapped'})
}

const steel=surface('#f1f2f0',K.paint)
// Half-section of rib number k, as points out from the axis and up.
function section(s,o){
  const e=Math.sqrt(Math.max(0,1-s*s)),W=1.6+(o.wide-1.6)*e,a=.9+2*e,A=6+(arch-6)*e**1.15
  const body=t=>{const c=Math.cos(t*Math.PI/2),n=Math.sin(t*Math.PI/2);return [a+(W-a)*c**.82,A*n**.94]}
  const reach=2.5+17.5*e**1.3,up=2.5+(tips-arch-2.5)*e**1.2
  const wing=t=>[a+reach*(t*.55+.45*t*t),A+up*(1.25*t-.25*t*t)]
  return {W,a,A,body,wing}
}
// A steel rib through the given section points, `wide` along the hall.
function rib(q,points,z,wide,deep,side){
  const w=wide/2,ring=points.map(([x,y],i)=>{
    const [ax,ay]=points[Math.max(0,i-1)],[bx,by]=points[Math.min(points.length-1,i+1)],l=Math.hypot(bx-ax,by-ay)||1
    const d=deep(i/(points.length-1))/2,nx=(by-ay)/l*d,ny=-(bx-ax)/l*d
    return [[side*(x+nx),y+ny],[side*(x-nx),y-ny]]
  })
  for(let i=1;i<ring.length;i++){
    const [a,b]=ring[i-1],[c,d]=ring[i],face=pts=>q.face(side>0?pts:pts.reverse(),steel)
    face([[a[0],a[1],z+w],[a[0],a[1],z-w],[c[0],c[1],z-w],[c[0],c[1],z+w]])
    face([[b[0],b[1],z-w],[b[0],b[1],z+w],[d[0],d[1],z+w],[d[0],d[1],z-w]])
    face([[b[0],b[1],z+w],[a[0],a[1],z+w],[c[0],c[1],z+w],[d[0],d[1],z+w]])
    face([[a[0],a[1],z-w],[b[0],b[1],z-w],[d[0],d[1],z-w],[c[0],c[1],z-w]])
  }
}
export function drawOculus(batch,b,book,lod){
  const o=b.oculus,q=batch.at(o.x,0,o.z,o.yaw),every=lod>1?2:1,low=lod>1?4:7,high=lod>1?3:6
  const glow=lit('#7d93a1',.8),stone=surface('#b9b8b2',K.stone)
  const at=k=>-1+2*(k+.5)/pairs
  const ground=(n,scale,y,m)=>{for(let i=0;i<n;i++){
    const p=t=>[Math.cos(t)*(o.wide*scale+1),y,Math.sin(t)*(o.long+scale*6-5)],t=i/n*Math.PI*2,u=(i+1)/n*Math.PI*2
    q.face([[0,y,0],p(u),p(t)],m)
  }}
  ground(40,1.32,.05,stone)
  for(const side of [-1,1]){
    let last=null
    for(let k=0;k<pairs;k+=every){
      const s=at(k),z=s*o.long,c=section(s,o)
      const lower=Array.from({length:low+1},(_,i)=>c.body(i/low)),upper=Array.from({length:high+1},(_,i)=>c.wing(i/high))
      rib(q,lower,z,.5*every**.6,t=>1.15-.35*t,side)
      rib(q,upper,z,.42*every**.6,t=>.95*(1-t)+.12,side)
      // Glass set back between the ribs, lit softly from the hall.
      const inner=lower.map(([x,y])=>[Math.max(.2,x-.42),Math.max(0,y-.2)])
      if(last)for(let i=0;i<low;i++){
        const [a,d]=[last.inner[i],last.inner[i+1]],[e,g]=[inner[i],inner[i+1]]
        const pts=[[side*a[0],a[1],last.z],[side*e[0],e[1],z],[side*g[0],g[1],z],[side*d[0],d[1],last.z]]
        q.face(side>0?pts.reverse():pts,i===low-1?surface('#8fa4b0',K.glass):glow)
      }
      if(last){
        q.tube([side*last.c.a,last.c.A,last.z],[side*c.a,c.A,z],.62,steel,lod?5:8,.62,false)
        // The slot of sky between the arches.
        if(side>0)q.face([[-last.c.a,last.c.A,last.z],[-c.a,c.A,z],[c.a,c.A,z],[last.c.a,last.c.A,last.z]],surface('#5d7480',K.glass))
      }
      last={inner,z,c}
    }
  }
  // Doors at both ends, under a low white hood.
  for(const end of [-1,1]){
    const e=q.at(0,0,end*(o.long+.6),end>0?0:Math.PI)
    e.box(0,2.1,-1.7,6.6,4.2,4.6,steel);e.box(0,4.35,-.6,8.4,.3,6.4,steel)
    e.panel(0,1.65,.62,5.6,3,lit('#ffe9c4',.95))
    for(let x=-2.8;x<=2.81;x+=1.4)e.box(x,1.65,.66,.1,3.1,.08,surface('#59636a',K.metal))
    e.box(0,2.62,.66,5.6,.08,.08,surface('#59636a',K.metal))
    if(!lod)book.write(e,0,3.72,.64,6.2,.62,'WORLD TRADE CENTER','#f1f2f0','#20262b','bold','OCULUS   ·   TRAINS   ·   SHOPS',.55)
    e.pool(0,4,8,'#ffe8c8',.8)
  }
  for(let k=-4;k<=4;k++)for(const s of [-1,1]){
    const e=Math.sqrt(1-clamp(Math.abs(k)/4.6)**2)
    q.pool(s*(o.wide*e+2.5),k*o.long/4.6,8,'#dfeeff',.62)
  }
  for(const s of [-1,1])q.shade(s*o.wide*.45,0,o.wide*1.1,o.long*1.7,.5)
}
