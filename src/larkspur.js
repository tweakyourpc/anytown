import {K,lit,metal,pane,surface,tint} from './mesh.js'
import {plateUV} from './plates.js'
import {clamp,TAU} from './math.js'

// A fictional 1960s competition roadster. Overall size, wheelbase and track follow
// published E-Type Lightweight figures. Top speed is 150 mph, in metres per second. The bodywork below is drawn from scratch.
export const larkspur={name:'Larkspur',size:[1.657,4.453,1.22],wheels:[.655,1.33,-1.108,.334],knockOff:true,top:67.06}

const [,length]=larkspur.size,[,front,rear,radius]=larkspur.wheels
const D=length/2,opening=radius+.034,belt=.34
const black=metal('#202326'),chrome=metal('#c3c9cb'),silver=metal('#a9b0b2'),rubber='#17191c'
const glass=pane('#1c2b36'),leather=surface('#7d4729',K.wood)

// Monotone cubic through [position, value...] rows. It never overshoots a key.
function curve(rows){
  const x=rows.map(r=>r[0]),n=rows.length
  const channels=rows[0].slice(1).map((_,c)=>{
    const y=rows.map(r=>r[c+1]),slope=y.slice(1).map((v,i)=>(v-y[i])/(x[i+1]-x[i]))
    const m=y.map((_,i)=>{
      const a=slope[Math.max(0,i-1)],b=slope[Math.min(n-2,i)]
      return a*b<=0?0:2*a*b/(a+b)
    })
    return {y,m}
  })
  return at=>{
    const p=clamp(at,x[0],x[n-1])
    let i=0
    while(i<n-2&&p>x[i+1])i++
    const h=x[i+1]-x[i],t=(p-x[i])/h,s=1-t
    return channels.map(({y,m})=>y[i]*(1+2*t)*s*s+m[i]*h*t*s*s+y[i+1]*t*t*(3-2*t)-m[i+1]*h*t*t*s)
  }
}

// Station z: half width, underside, widest height, centreline height, wing crest, hood bulge.
const section=curve([
  [-D,.36,.52,.565,.625,0,0],[-D+.05,.5,.46,.565,.655,0,0],[-D+.16,.61,.39,.57,.69,.004,0],
  [-D+.42,.715,.3,.575,.745,.022,0],[-1.42,.782,.235,.58,.795,.05,0],[rear,.812,.2,.58,.835,.066,0],
  [-.7,.805,.19,.57,.85,.04,0],[-.1,.785,.185,.56,.85,.006,0],[.5,.782,.185,.555,.86,.012,.012],
  [.95,.796,.19,.55,.835,.04,.034],[front,.797,.2,.545,.79,.052,.04],[1.66,.765,.225,.535,.735,.044,.034],
  [1.94,.68,.27,.52,.672,.024,.022],[D-.12,.53,.325,.505,.615,.005,.008],[D-.04,.4,.37,.495,.578,0,0],
  [D,.29,.405,.49,.548,0,0]])

// One half of the skin: t runs from the underside, through the belt, to the centreline.
function skin(z,t){
  const [w,low,wide,high,wing,bulge]=section(z)
  if(t<belt){
    const q=t/belt
    return [w*(1-.115*(1-q)**2),low+(wide-low)*q,z]
  }
  // Past the centreline (t > 1) the curve continues onto the other side.
  const a=(t-belt)/(1-belt)*Math.PI/2,s=Math.sin(a),c=Math.cos(a),x=w*Math.sign(c)*Math.abs(c)**.9
  return [x,wide+(high-wide)*s**.9+s*wing*Math.exp(-(((x/w-.7)/.23)**2))+bulge*Math.exp(-((x/.17)**2)),z]
}
function atHeight(z,y){
  let low=0,high=.72
  for(let i=0;i<22;i++){
    const mid=(low+high)/2
    if(skin(z,mid)[1]<y)low=mid
    else high=mid
  }
  return low
}
function lowest(z){
  for(const axle of [front,rear]){
    const gap=Math.abs(z-axle)
    if(gap<opening)return atHeight(z,radius+Math.sqrt(opening*opening-gap*gap))
  }
  return 0
}

// Arches from the cowl to the rear deck: base, side curve and centreline.
const canopy=curve([
  [0,.6,.72,.25,.45,.82,.52,.845,.62],[1,.665,.66,.1,.575,1.075,-.045,1.172,-.005],
  [2,.675,.66,-.33,.585,1.12,-.33,1.22,-.31],[3,.665,.66,-.67,.57,1.095,-.63,1.196,-.66],
  [4,.64,.68,-.86,.53,1.03,-.84,1.13,-.9],[5,.5,.72,-1.18,.36,.77,-1.36,.775,-1.45]])
function roof(s,t){
  const [bx,by,bz,sx,sy,sz,ty,tz]=canopy(s),u=1-t
  const mix=(a,b,c,d)=>a*u*u*u+3*b*u*u*t+3*c*u*t*t+d*t*t*t
  return [mix(bx,sx,sx*.84,0),mix(by,sy,ty,ty),mix(bz,sz,tz,tz)]
}

const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const less=(a,b)=>a.map((v,i)=>v-b[i])
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)}
function normal(shape,p,t){
  const e=.004,hi=t+e,lo=t-e
  const n=unit(cross(less(shape(p+e,t),shape(p-e,t)),less(shape(p,hi),shape(p,lo))))
  const at=shape(p,t),out=n[0]*at[0]+n[1]*(at[1]-.42)
  return out<0?n.map(v=>-v):n
}
const lift=(shape,p,t,by)=>{
  const at=shape(p,t),n=normal(shape,p,t)
  return {at:at.map((v,i)=>v+n[i]*by),n}
}
// Wind each face to agree with its normals, on either side of the car.
function patch(f,corners,side,mat){
  const p=corners.map(c=>[c.at[0]*side,c.at[1],c.at[2]]),n=corners.map(c=>[c.n[0]*side,c.n[1],c.n[2]])
  let g=cross(less(p[1],p[0]),less(p[2],p[0]))
  if(p[3]&&Math.hypot(...g)<1e-8)g=cross(less(p[2],p[0]),less(p[3],p[0]))
  const mean=n.reduce((a,b)=>a.map((v,i)=>v+b[i]))
  if(g[0]*mean[0]+g[1]*mean[1]+g[2]*mean[2]<0){p.reverse();n.reverse()}
  f.face(p,mat,undefined,n)
}
const span=(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/n)

function shell(f,paint,detail){
  const arch=detail?14:6,edges=[]
  for(const [a,b,n] of [[-D,-D+.18,detail?5:2],[-D+.18,rear-opening-.002,detail?4:2],[rear+opening+.002,front-opening-.002,detail?11:4],
    [front+opening+.002,D-.16,detail?5:2],[D-.16,D,detail?6:3]])edges.push(...span(a,b,n),b)
  for(const axle of [rear,front])for(let i=0;i<=arch;i++)edges.push(axle-Math.cos(Math.PI*i/arch)*opening*.9999)
  const stations=edges.sort((a,b)=>a-b).filter((z,i,all)=>!i||z-all[i-1]>1e-6),steps=detail?18:8
  const rows=stations.map(z=>{
    const start=lowest(z)
    return Array.from({length:steps+1},(_,i)=>lift(skin,z,start+(1-start)*i/steps,0))
  })
  for(const side of [-1,1]){
    for(let i=1;i<rows.length;i++)for(let k=0;k<steps;k++)patch(f,[rows[i-1][k],rows[i][k],rows[i][k+1],rows[i-1][k+1]],side,paint)
    // A flat floor joins the two halves everywhere except the wheel openings.
    for(let i=1;i<rows.length;i++){
      const pair=[rows[i-1][0].at,rows[i][0].at]
      if(pair.some(p=>p[1]>skin(p[2],0)[1]+.001))continue
      const n=[0,-1,0],[a,b]=pair
      patch(f,[{at:a,n},{at:b,n},{at:[0,b[1],b[2]],n},{at:[0,a[1],a[2]],n}],side,Math.abs(a[2])>1.7?paint:black)
    }
    // Oval air intake and tail panel.
    for(const [row,dir,mat] of [[rows.at(-1),1,black],[rows[0],-1,paint]]){
      const n=[0,0,dir],hub={at:[0,.485+(dir<0?.08:0),dir*(D-(dir>0?.05:0))],n}
      for(let k=0;k<steps;k++)patch(f,[{at:row[k].at,n},{at:row[k+1].at,n},hub],side,mat)
      patch(f,[{at:row[0].at,n},{at:[0,row[0].at[1],row[0].at[2]],n},hub],side,mat)
    }
  }
}

function cabin(f,paint,detail){
  const across=[0,.07,...(detail?[.16,.26,.36]:[.24]),.45,...(detail?[.56,.67,.78,.89]:[.72]),1]
  const n=detail?5:2,along=[...[0,1,2,3,4].flatMap(s=>span(s,s+1,n)),5]
  const rows=along.map(s=>across.map(t=>lift(roof,s,t,0)))
  for(let i=1;i<rows.length;i++)for(let k=1;k<across.length;k++){
    const s=(along[i-1]+along[i])/2,t=(across[k-1]+across[k])/2
    const window=s<1?t>.07:s<3?t>.07&&t<.45:s>4&&t>.16
    for(const side of [-1,1])patch(f,[rows[i-1][k-1],rows[i][k-1],rows[i][k],rows[i-1][k]],side,window?glass:paint)
  }
}

function line(f,shape,path,r,mat,by=0,steps=5){
  const points=path.map(([p,t])=>lift(shape,p,t,by).at)
  for(const side of [-1,1])for(let i=1;i<points.length;i++)
    f.tube(...[points[i-1],points[i]].map(([x,y,z])=>[x*side,y,z]),r,mat,steps,r,false)
}
// An ellipse in metres laid over the skin, so lamps and race numbers follow its curve.
function oval(f,z,t,rz,rt,by,mat,steps=20){
  const e=.004,scale=Math.hypot(...less(skin(z,t+e),skin(z,t-e)))/(2*e)
  disc(f,(a,r)=>lift(skin,z+Math.cos(a)*rz*r,t+Math.sin(a)*rt*r/scale,by),mat,steps)
}
function roundel(f,z,y,r,by,mat,steps){
  disc(f,(a,q)=>{
    const zz=z+Math.cos(a)*r*q
    return lift(skin,zz,atHeight(zz,y+Math.sin(a)*r*q),by)
  },mat,steps)
}
function disc(f,point,mat,steps){
  for(const side of [-1,1])for(let i=0;i<steps;i++){
    const a=TAU*i/steps,b=TAU*(i+1)/steps
    patch(f,[point(a,0),point(a,.55),point(b,.55)],side,mat)
    patch(f,[point(a,.55),point(a,1),point(b,1),point(b,.55)],side,mat)
  }
}

export function larkspurBody(f,v,book,detail){
  const paint=surface(v.color,K.paint),shade=surface(tint(v.color,.6),K.paint)
  shell(f,paint,detail)
  cabin(f,paint,detail)
  f.box(0,.4,(front+rear)/2,1.02,.32,3.1,rubber)
  f.box(0,.36,(front+rear)/2,1.42,.3,1.66,rubber)
  for(const side of [-1,1])for(const z of [front,rear]){
    // Lined wheel wells keep daylight out from under the wings.
    const n=detail?14:6,ring=i=>{
      const a=Math.PI*i/n,zz=z+Math.cos(a)*opening*.999,y=radius+Math.sin(a)*opening*.999
      return {zz,y,x:skin(zz,atHeight(zz,y))[0],n:[0,-Math.sin(a),-Math.cos(a)]}
    }
    for(let i=0;i<n;i++){
      const a=ring(i),b=ring(i+1)
      patch(f,[{at:[.49,a.y,a.zz],n:a.n},{at:[a.x,a.y,a.zz],n:a.n},{at:[b.x,b.y,b.zz],n:b.n},{at:[.49,b.y,b.zz],n:b.n}],side,black)
      patch(f,[{at:[.5,a.y,a.zz],n:[1,0,0]},{at:[.5,b.y,b.zz],n:[1,0,0]},{at:[.5,radius-.1,z],n:[1,0,0]}],side,rubber)
      if(detail)f.tube([side*(a.x-.003),a.y,a.zz],[side*(b.x-.003),b.y,b.zz],.013,paint,6,.013,false)
    }
  }
  const lampZ=D-.39,lampT=.655,tail=surface('#e02a1c',K.tail),race=surface('#eceae0',K.paint)
  // Coarse panels sag below the true curve, so distant markings stand further off.
  const off=detail?.004:.014,round=detail?20:10
  oval(f,lampZ,lampT,.185,.105,off,silver,round)
  oval(f,lampZ,lampT,.168,.09,off+.004,pane('#53646c'),round)
  oval(f,lampZ-.015,lampT,.082,.07,off+.008,surface('#fff0c6',K.headlight),round)
  roundel(f,-.1,.5,.215,off+.007,race,detail?28:12)
  oval(f,-D+.13,.4,.1,.036,off,silver,round)
  oval(f,-D+.13,.4,.088,.027,off+.005,tail,round)
  for(const side of [-1,1]){
    f.tube([side*.055,.335,-D-.03],[side*.055,.31,-D+.42],.031,chrome,detail?12:6)
    f.tube([side*.055,.335,-D-.034],[side*.055,.335,-D-.031],.024,rubber,8)
  }
  f.tube([-.27,.475,D-.018],[.27,.475,D-.018],.014,chrome,8)
  f.ball(0,.478,D-.008,.044,.044,.014,surface('#d9a93a',K.metal),10,5)
  if(v.plate){
    const p=f.at(0,0,-D,Math.PI)
    p.box(0,.45,.012,.36,.135,.03,black)
    p.panel(0,.45,.029,.34,.12,surface(0xffffff,K.sign,.56),plateUV(book,v.plate))
  }
  if(!detail)return
  const run=(from,to,n)=>Array.from({length:n+1},(_,i)=>from+(to-from)*i/n)
  const seam=(z,from,to)=>line(f,skin,run(from,to,10).map(t=>[z,t]),.0035,black,-.001,4)
  seam(.63,0,1)
  seam(.36,.02,.6)
  seam(-.62,.04,.6)
  line(f,skin,run(.36,-.62,8).map(z=>[z,atHeight(z,.24)]),.0035,black,-.001,4)
  // Windshield and window frames.
  line(f,roof,run(0,1,8).map(s=>[s,.07]),.012,chrome)
  line(f,roof,run(.07,1,10).map(t=>[1,t]),.011,chrome)
  line(f,roof,run(1,3,10).map(s=>[s,.45]),.008,chrome)
  line(f,roof,run(.05,.45,6).map(t=>[3,t]),.009,chrome)
  line(f,roof,run(.16,1,10).map(t=>[4,t]),.011,rubber)
  line(f,roof,run(4,5,8).map(s=>[s,.16]),.011,rubber)
  for(let i=0;i<9;i++)line(f,skin,run(.79,.89,3).map(t=>[.8+i*.048,t]),.0085,shade,.002,5)
  const [,ry,rz]=roof(3.45,1)
  f.loft([[ry-.02,.42,.15,rz,.05],[ry+.018,.37,.09,rz-.012,.04]],paint,3)
  f.box(0,ry-.002,rz-.07,.33,.022,.012,black)
  for(const side of [-1,1]){
    const handle=lift(skin,-.47,atHeight(-.47,.7),.018).at
    f.tube([side*handle[0],handle[1],handle[2]-.07],[side*handle[0],handle[1],handle[2]+.07],.011,chrome,6)
    const strap=lift(skin,.78,atHeight(.78,.31),.006).at
    f.box(side*strap[0],strap[1],strap[2],.018,.2,.036,leather)
    f.box(side*(strap[0]+.009),strap[1]+.02,strap[2],.014,.036,.05,chrome)
    const wiper=[[.16,.2],[.52,.38]].map(([s,t])=>lift(roof,s,t+(side>0?.12:.4),.012).at)
    f.tube(wiper[0],wiper[1],.006,black,4)
    const mirror=lift(skin,.3,.66,.05).at
    f.tube([side*mirror[0],mirror[1]-.06,mirror[2]],[side*mirror[0],mirror[1]+.03,mirror[2]],.007,chrome,5)
    f.ball(side*mirror[0],mirror[1]+.055,mirror[2],.055,.042,.035,chrome,10,6)
  }
  const cap=lift(skin,-1.2,.72,.004)
  f.tube([-cap.at[0],cap.at[1]-.01,cap.at[2]],[-cap.at[0],cap.at[1]+.018,cap.at[2]],.05,chrome,14)
  f.box(0,.62,-D-.002,.13,.026,.02,lit('#fff1cf',.4))
}

// Pressed alloy disc with round vents and a two-eared knock-off nut.
export function knockOffWheel(g,side,r,detail){
  const w=.6*r,n=detail?28:10
  const disc=(from,to,a,m,b=a)=>g.tube([side*from,0,0],[side*to,0,0],a,m,n,b)
  disc(-w*.5,w*.36,r,rubber)
  disc(w*.36,w*.5,r,'#242528',r*.92)
  disc(w*.5,w*.51,r*.72,chrome,r*.69)
  disc(w*.51,w*.52,r*.63,black)
  disc(w*.5,w*.56,r*.585,silver,r*.5)
  disc(w*.56,w*.68,r*.24,silver,r*.17)
  if(!detail)return
  for(let i=0;i<12;i++){
    const a=TAU*i/12,y=Math.sin(a)*r*.41,z=Math.cos(a)*r*.41
    g.tube([side*w*.56,y,z],[side*w*.567,y,z],r*.052,black,8)
  }
  disc(w*.68,w*.78,r*.09,chrome)
  for(const s of [-1,1])g.tube([side*w*.74,0,0],[side*w*.8,s*r*.2,s*r*.05],r*.04,chrome,6,r*.026)
}
