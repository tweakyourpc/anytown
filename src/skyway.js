import {Batch,K,surface} from './mesh.js'
import {mapPoint} from './geography.js'
import {clamp} from './math.js'

// The Sunshine Skyway over Tampa Bay. Curve and tower bases as mapped in OpenStreetMap, spans as published:
// 540, 1200 and 540 ft under the cables, 2,430 ft of high approach on either side, then low trestle, a pier every 135 ft.
// Local axes: z runs north along the bridge from the middle of the main span, x to its west, y is meters above the bay.
const towers=[[27.6190073,-82.6545331],[27.6217702,-82.6565604]],length=366.45,ft=.3048
// Middle between the two roadways: along, across, and from there to the middle of each roadway.
const line=[[-3972,-416.1,7.4],[-3880,-383.8,7.8],[-3760,-343.4,8],[-3640,-304.4,7.8],[-3520,-268.4,8],[-3400,-235,8.1],[-3280,-204,8],[-3160,-174.9,7.9],[-3040,-148.8,7.9],[-2920,-125.4,8.1],[-2800,-104,8],[-2680,-83.9,8],
  [-2560,-65.9,8.2],[-2440,-48.7,8.2],[-2320,-34.4,8],[-2200,-24.1,7.9],[-2080,-12.8,7.9],[-1960,-4,8],[-1840,1.7,8.3],[-1720,4.5,8],[-1600,6.5,8],[-1350,6.1,8.1],[-1100,5.2,8.1],[-850,3.8,7.9],[-610,4,7.2],[-400,4.6,7],[-183,4.2,6.9],
  [0,2.7,6.8],[183,1.2,6.8],[400,.1,7.3],[617,0,7.7],[800,-1.8,8.3],[1030,-4.2,9.1],[1190,-4.4,9.2],[1356,-5.1,8.1],[1475,-6,7.6],[1600,-6.3,7.5],[1725,-6.9,7.6],[1850,-7.2,7.4],[1970,-8.2,7.2],[2095,-8.4,7.6],[2215,-8.9,7.8],
  [2340,-10.2,7.6],[2465,-12.8,7.4],[2585,-16.7,7.4],[2668,-21,7.4]]
const arc=[0];for(let i=1;i<line.length;i++)arc.push(arc[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]))
const zero=arc[line.findIndex(p=>p[0]===0)],south=-zero,north=arc.at(-1)-zero
export const mast=600*ft,side=540*ft,unit=2000*ft,high=unit+2430*ft,bay=135*ft,crest=431*ft

// Height of the road: a crest over the ship channel, 4 percent down on both sides, then level just above the waves.
export function rise(s){
  const a=Math.abs(s),top=59.7,flat=6.5,from=1330,way=300,down=t=>top-6-.04*(t-300)
  if(a<=300)return top-6*(a/300)**2
  if(a<=from)return down(a)
  const base=down(from),drop=base-flat,t=clamp((a-from)/way)
  // Leaves the slope with the same steepness and arrives level.
  const h=-.04*way*t*(1-t)*(1-t)+base*(2*t*t*t-3*t*t+1)+flat*(3*t*t-2*t*t*t)
  return drop>0?h-2.6*clamp(1-Math.min(s-south,north-s)/160)**2:flat
}
export function skyway(world){
  if(!world?.projection||!world.land)return null
  if(world.skyway!==undefined)return world.skyway
  const [a,b]=towers.map(([lat,lon])=>mapPoint(world,{lat,lon})),x=(a.x+b.x)/2,z=(a.z+b.z)/2,dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)
  const at={x,z,sin:dx/l,cos:dz/l,yaw:Math.atan2(dx,dz),scale:l/length}
  return world.skyway=Math.hypot(x-world.center.x,z-world.center.z)<26000?at:null
}
const local=(g,p)=>{
  const dx=(p.x-g.x)/g.scale,dz=(p.z-g.z)/g.scale
  return {u:dx*g.sin+dz*g.cos,v:dx*g.cos-dz*g.sin}
}
// Nearest point of the middle line: how far off, how far along.
function nearest({u,v}){
  let best={d:Infinity}
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],du=b[0]-a[0],dv=b[1]-a[1],t=clamp(((u-a[0])*du+(v-a[1])*dv)/(du*du+dv*dv)),d=Math.hypot(a[0]+du*t-u,a[1]+dv*t-v)
    if(d<best.d)best={d,s:arc[i-1]+(arc[i]-arc[i-1])*t-zero}
  }
  return best
}
export function onSkyway(world,road){
  const g=road.bridge&&road.kind==='motorway'&&skyway(world)
  return !!g&&road.points.every(p=>nearest(local(g,p)).d<16)
}
export const skyRoad=(world,p)=>rise(nearest(local(skyway(world),p)).s)-world.land.datum
export const besideSkyway=(world,p)=>{const g=skyway(world);return !!g&&nearest(local(g,p)).d<90}

// A place on the bridge: s along it, x across it.
function place(s){
  const q=clamp(s+zero,0,arc.at(-1));let i=1
  while(i<arc.length-1&&arc[i]<q)i++
  const a=line[i-1],b=line[i],t=(q-arc[i-1])/(arc[i]-arc[i-1]),bend=k=>{const p=line[Math.max(0,k-1)],n=line[Math.min(line.length-1,k+1)];return Math.atan2(n[1]-p[1],n[0]-p[0])},w=bend(i-1)*(1-t)+bend(i)*t
  return {s,z:a[0]+(b[0]-a[0])*t,x:a[1]+(b[1]-a[1])*t,half:a[2]+(b[2]-a[2])*t,y:rise(s),nx:Math.cos(w),nz:-Math.sin(w)}
}
const at=(p,x,y)=>[p.x+p.nx*x,y,p.z+p.nz*x]
// Where a pier stands and how wide it is across and along the bridge.
export const piers=(()=>{
  const list=[]
  for(const q of [-1,1]){
    list.push({s:q*mast,x:0,wide:11.6,long:6.6,main:true})
    for(const s of [mast+side,mast+side+240*ft,mast+side+480*ft,mast+side+720*ft])list.push({s:q*s,x:0,wide:10.2,long:3.6})
    for(let s=unit;s<(q<0?-south:north)-20;s+=bay)for(const k of [-1,1])list.push({s:q*s,k,wide:s<high?4.7:4,long:s<high?2.6:1.5})
  }
  return list
})()
// Round concrete islands that stop a ship before it reaches a pier.
export const guards=[-1,1].flatMap(q=>[[mast-34,23,9.1],[mast+34,23,9.1],[mast+side,21,8.2],[mast+side+73,19,7],[mast+side+146,19,7],[mast+side+219,19,7],[unit+41,20,7],[unit+123,20,7],[unit+205,20,7]].flatMap(([s,x,r])=>[-1,1].map(k=>({s:q*s,x:k*x,r}))))
export function skywaySolids(world){
  const g=skyway(world),{limit:l}=world
  if(!g)return []
  const block=(s,x,wide,long,height)=>{
    const p=place(s),points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
      const v=p.x+p.nx*(x+a*wide/2)-p.nz*b*long/2,u=p.z+p.nz*(x+a*wide/2)+p.nx*b*long/2
      return {x:g.x+(u*g.sin+v*g.cos)*g.scale,z:g.z+(u*g.cos-v*g.sin)*g.scale}
    }),xs=points.map(q=>q.x),zs=points.map(q=>q.z)
    return {points,height,pier:true,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)}
  }
  return [...piers.map(o=>block(o.s,o.k?o.k*place(o.s).half:0,o.wide,o.long,Math.max(1,rise(o.s)-5))),...guards.map(o=>block(o.s,o.x,o.r*1.7,o.r*1.7,3.4))].filter(b=>b.x1>l.x0&&b.x0<l.x1&&b.z1>l.z0&&b.z0<l.z1)
}

const concrete='#cfc8b8',pale=surface(concrete,K.wash),road=surface('#4b4a4d',K.plain),rail=surface('#d6d0c2',K.wash),rough=surface('#a9a294',K.stone),yellow='#f0b323'
const flood=(color,p)=>surface(color,K.hero,p),steps=(a,b,n)=>[...Array(n+1).keys()].map(i=>a+(b-a)*i/n)
// uv carries the place along the bridge in units of 100 m and the height above the bay: the lights below run by it.
const uvs=(...p)=>p.map(([s,y])=>[s/100,y/60])
// Strength of the colored lights from below: only the high part of the bridge has them.
const lit=(s,p)=>Math.abs(s)<high+60?p*clamp((high+60-Math.abs(s))/90):0
const wash=(m,s,p)=>({...m,p:lit(s,p)})

// A length of box girder between two places: the cross-section is a ring of [across, below the road].
function girder(f,a,b,ring,x,glow){
  for(let i=1;i<ring.length;i++){
    const [p,q]=[ring[i-1],ring[i]],m=wash(p[2]||pale,(a.s+b.s)/2,glow[i-1]||0)
    f.face([at(a,x(a)+p[0],a.y+p[1]),at(b,x(b)+p[0],b.y+p[1]),at(b,x(b)+q[0],b.y+q[1]),at(a,x(a)+q[0],a.y+q[1])],m,uvs([a.s,a.y],[b.s,b.y],[b.s,b.y],[a.s,a.y]))
  }
}
// A column with rounded ends, in rings so that the light can fade on its way.
function column(f,o,x,low,top,{wide,long,flare=0},glow,sides=14){
  const p=place(o),n=Math.max(2,Math.round((top-low)/6)),w=wide/2,l=long/2
  const ring=y=>{
    const t=flare*clamp(1-(top-y)/7)**2
    return [...Array(sides).keys()].map(i=>{const a=(i+.5)/sides*Math.PI*2,c=Math.cos(a),q=Math.sin(a),e=.42,X=Math.sign(c)*Math.abs(c)**e*(w+t),Z=Math.sign(q)*Math.abs(q)**e*l;return [p.x+p.nx*(x+X)-p.nz*Z,y,p.z+p.nz*(x+X)+p.nx*Z]})
  }
  const ys=steps(low,top,n)
  for(let k=0;k<n;k++){
    const a=ring(ys[k]),b=ring(ys[k+1]),m=wash(pale,o,glow((ys[k]+ys[k+1])/2))
    for(let i=0;i<sides;i++){const j=(i+1)%sides;f.face([a[j],a[i],b[i],b[j]],m,uvs([o,ys[k]],[o,ys[k]],[o,ys[k+1]],[o,ys[k+1]]))}
  }
}
// The slender mast between the roadways: chamfered, with a groove down its faces.
function pylon(f,s){
  const p=place(s),y0=p.y-2,box=(x,z,w,d,a,b,m)=>{const c=f.at(p.x,0,p.z);c.box(x,(a+b)/2,z,w,b-a,d,m)}
  for(const [i,y] of steps(y0,crest-1,16).slice(0,-1).entries()){
    const h=(crest-1-y0)/16,t=i/16,w=3.1-.5*t,d=5.6-1.1*t,glow=.72*(1-t)**1.4+.07
    box(0,0,w-.6,d,y,y+h,flood(concrete,glow));box(0,0,w,d-.7,y,y+h,flood(concrete,glow))
    box(0,0,w+.06,d*.34,y,y+h,flood('#b9b2a2',glow*.7))
  }
  box(0,0,4.6,7.6,p.y-1,p.y+1.6,flood(concrete,.45));box(0,0,1.7,3.2,crest-1,crest+.5,flood(concrete,.1))
  f.cyl(p.x,crest+1.1,p.z,.42,1.2,surface('#ff3a22',K.beacon),10)
}
// Every stay runs from the road over a saddle in the mast and down the other side.
export const stays=[...Array(21).keys()].map(i=>({out:60*ft+i*24*ft,up:.44+.45*i/20}))
// From afar there are fewer and thicker ones: lines closer together than the dots of a screen shimmer.
const sparse=[[1,.3],[2,.46],[4,.8]]
function cables(far,near,s){
  for(const [k,{out,up}] of stays.entries())for(const q of [-1,1]){
    const a=place(s+q*out),m=place(s),foot=[a.x,a.y+.7,a.z],head=[m.x,m.y+(crest-m.y)*up,m.z+q*1.6],mix=t=>foot.map((v,k)=>v+(head[k]-v)*t),n=7
    for(let i=0;i<n;i++){
      const t=i/n,glow=3.4*(1-t)**1.7+.35,c=flood(yellow,glow*.45),soft=flood('#e9a51c',glow*.3)
      near.tube(mix(t),mix(t+1/n),.13,soft,7,.13,false)
      far.forEach((f,j)=>{const [every,r]=sparse[j];if(k%every===0)f.tube(mix(t),mix(t+1/n),r,c,5,r,false)})
    }
    near.tube(mix(0),mix(.018),.23,flood('#57534c',.5),8,.2,true)
  }
}
const wide=47*ft
function build(){
  const bulk=new Batch(),fine=new Batch(),tubes=new Batch(),strings=sparse.map(()=>new Batch()),f=bulk.at(),d=fine.at()
  // Under the cables one wide box carries both roadways, beyond it each has a box of its own.
  const one=o=>[[wide-.02,-.62,road],[-wide+.02,-.62,pale],[-wide,-1.15,pale],[-wide+4.6,-1.75,pale],[-4.9,-4.9,pale],[4.9,-4.9,pale],[wide-4.6,-1.75,pale],[wide,-1.15,pale],[wide-.02,-.62,pale]].map(([x,y,m])=>[x+Math.sign(x)*Math.max(0,o-7),y,m])
  const twin=[[6.6,-.62,road],[-6.6,-.62,pale],[-6.6,-1,pale],[-3.6,-1.35,pale],[-2.7,-3.1,pale],[2.7,-3.1,pale],[3.6,-1.35,pale],[6.6,-1,pale],[6.6,-.62,pale]]
  const cuts=[...new Set([...steps(south,north,164),-unit,unit])].sort((a,b)=>a-b).map(place)
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i],mid=(a.s+b.s)/2
    if(Math.abs(mid)<unit)girder(f,a,b,one((a.half+b.half)/2),()=>0,[0,.3,.75,.95,1.15,.95,.75,.3])
    else for(const k of [-1,1])girder(f,a,b,twin,p=>k*p.half,[0,.3,.75,.95,1.15,.95,.75,.3])
    // Concrete rails at the outer edges, seen from far away; near by the road brings its own.
    for(const k of [-1,1]){
      const x=p=>k*(p.half+(Math.abs(mid)<unit?7.12:6.5)),m=wash(rail,mid,.4)
      for(const [u,v] of [[-.2,.2]])for(const [p,q,h,j] of [[u,u,-.8,.86],[v,v,.86,-.8],[u,v,.86,.86]])f.face([at(a,x(a)+p,a.y+h),at(b,x(b)+p,b.y+h),at(b,x(b)+q,b.y+j),at(a,x(a)+q,a.y+j)],p===q&&p===k*.2?m:rail,uvs([a.s,a.y],[b.s,b.y],[b.s,b.y],[a.s,a.y]))
    }
  }
  for(const o of piers){
    const p=place(o.s),x=o.k?o.k*p.half:0,top=p.y-(o.k?3:4.8),tall=top+1
    column(f,o.s,x,-7,top,{wide:o.wide,long:o.long,flare:o.main?1.2:o.k?.7:.4},y=>o.main||!o.k?.5+.75*clamp((y-top+16)/16)+.35*clamp(1-y/14):.42+.75*clamp((y-top+10)/10),o.main?22:o.k?10:16)
    // Footing at the waterline.
    if(!o.k||Math.abs(o.s)<high)column(d,o.s,x,-7,o.main?3.2:1.7,{wide:o.wide+(o.main?9:3),long:o.long+(o.main?9:3)},()=>.3,o.main?20:12)
    if(o.k&&tall>9)column(d,o.s,x,top-1.1,top,{wide:o.wide+1.4,long:o.long+.5},()=>1.1,10)
  }
  for(const o of guards){
    const p=place(o.s),[x,,z]=at(p,o.x,0)
    f.cyl(x,-7,z,o.r,9.6,rough,22);f.cyl(x,2.6,z,o.r*.94,.5,surface('#b9b2a4',K.stone),22)
    d.cyl(x,3.1,z,.14,1.6,surface('#e9e4d8'),6);d.cyl(x,4.7,z,.2,.35,surface('#ffb02e',K.light,1.1),6)
  }
  for(const s of [-mast,mast]){pylon(f,s);cables(strings.map(b=>b.at()),tubes.at(),s)}
  // Lights that mark the ship channel under the middle of the span, and lamps along the crest of the cables.
  for(const [s,c] of [[0,'#3dff8a'],[-90,'#ff4a35'],[90,'#ff4a35']])for(const k of [-1,1]){const p=place(s),[x,y,z]=at(p,k*(p.half+7.4),p.y-1.6);f.box(x,y,z,.5,1.5,.5,surface(c,K.light,1.5))}
  for(const s of [-mast,mast])for(const {out} of stays)for(const q of [-1,1]){const p=place(s+q*(out+1.4));d.box(p.x,p.y+.98,p.z,.3,.22,.4,surface('#ffd98a',K.light,1.1))}
  return [bulk,fine,tubes,...strings].map(b=>b.geometry())
}
let shapes
export function skywayMesh(world,Mesh,Group,material){
  const g=skyway(world)
  if(!g)return null
  shapes??=build()
  const group=new Group()
  for(const s of shapes)group.add(new Mesh(s,material))
  group.position.set(g.x,-world.land.datum,g.z);group.rotation.y=g.yaw;group.scale.set(g.scale,1,g.scale)
  group.userData.look=eye=>{
    const {u,v}=local(g,eye),high=Math.max(0,eye.y+world.land.datum-crest),near=Math.min(...[-mast,mast].map(s=>Math.hypot(Math.max(0,Math.abs(u-s)-176),v,high)))
    // Thick strings carry the picture from afar, the true tubes from near by.
    group.children[1].visible=Math.hypot(Math.max(0,Math.abs(u)-1300),v,high)<1500
    const level=near<420?0:near<620?1:near<1700?2:3
    for(let i=0;i<4;i++)group.children[2+i].visible=i===level
  }
  return group
}
