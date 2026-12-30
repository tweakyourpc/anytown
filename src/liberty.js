import {K,surface} from './mesh.js'
import {bite,cast,egg,join,lines} from './clay.js'
import {denser,smooth} from './skin.js'
import {TAU,clamp,lerp} from './math.js'
import {pedestal,star} from './liberty-pedestal.js'

// The Statue of Liberty, sculpted from the measures of the National Park Service: 46.05 m from her feet to the torch,
// 33.86 m to the top of her head, a face 5.26 m high. She looks toward +z, her right side is -x. Metres.
export const feet=46.94,tall=46.05
const row=rows=>v=>{let i=1;while(i<rows.length-1&&rows[i][0]<v)i++;const a=rows[i-1],b=rows[i],t=smooth(clamp((v-a[0])/(b[0]-a[0])));return a.map((q,c)=>q+(b[c]-q)*t)}
// A rounded cone from a to b, each [x,y,z,radius].
const cone=(a,b)=>{
  const d=[0,1,2].map(i=>b[i]-a[i]),l=d[0]**2+d[1]**2+d[2]**2
  return (x,y,z)=>{const px=x-a[0],py=y-a[1],pz=z-a[2],t=clamp((px*d[0]+py*d[1]+pz*d[2])/l);return Math.hypot(px-d[0]*t,py-d[1]*t,pz-d[2]*t)-lerp(a[3],b[3],t)}
}
// Cloth between two folds bulges and is sharp in the valley.
const fold=u=>{const s=Math.sin(u);return Math.sqrt(Math.sqrt(s*s+.008))-.7}

// The robe: height, half width, half depth, middle.
const core=[[-1,4.62,4.25,0,0],[3,4.4,4.05,0,0],[8,4.1,3.72,0,-.05],[13,4.02,3.5,.1,-.1],[17,3.88,3.3,.15,-.1],[20,3.7,3.12,.15,-.05],[23,3.72,3.02,.05,0],[25.2,3.5,2.5,0,-.1],[26.6,2.5,1.95,0,-.15],[27.7,1.45,1.4,0,-.08],[29,1.1,1.1,0,0]]
// Read from fine tables, smoothly from one line to the next.
const fine=(rows,from,to,n)=>{const f=row(rows),all=Array.from({length:n+2},(_,i)=>f(from+(to-from)*i/n)),out=[0,0,0,0,0];return v=>{const q=clamp((v-from)/(to-from))*n,k=Math.floor(q),t=q-k,a=all[k],b=all[k+1];for(let c=0;c<a.length;c++)out[c]=a[c]+(b[c]-a[c])*t;return out}}
const coreAt=fine(core,-1,29,120)
// The cloak hangs from her left shoulder: where it ends below and above, by the angle around her (0 in front, + to her left).
const quick=rows=>{const f=fine(rows,-3.2,3.2,200);return t=>f(t)[1]}
const low=quick([[-3.2,4.6],[-2,4.4],[-1.1,4.9],[-.3,6.6],[.5,9.2],[1.2,10.4],[2,7],[3.2,4.6]])
const high=quick([[-3.2,27.6],[-2.3,26.4],[-1.7,20.6],[-1.2,18.7],[-.4,20.2],[.3,22.9],[.85,25.4],[1.4,27.2],[3.2,27.6]])

function robe(x,y,z){
  const [,a,b,cx,cz]=coreAt(y),dx=x-cx,dz=z-cz,r=Math.hypot(dx/a,dz/b)
  const flat=(r-1)*Math.min(a,b)
  if(flat>2.2)return flat-1.3
  if(flat<-1.8)return flat+.9
  const t=Math.atan2(dx,dz),s=t*3.9,back=smooth((Math.abs(t)-1.75)/.7)
  // The dress falls straight. It spreads and breaks a little on the ground.
  const calm=smooth((26.4-y)/2.2),deep=.26+.5*smooth((15-y)/10),drop=fold(t*5.5+.55*Math.sin(y*.21+t*3)+.3*Math.sin(t*7))*deep+fold(t*12+.4*Math.sin(y*.33+t*5))*.12
  // On the breast it is gathered in small pleats that meet between the shoulders.
  const chest=smooth((y-19)/2.4)*(1-back),pleat=fold(s*2.7-(y-22)*.34*Math.sign(s)+.4*Math.sin(y*.9))*.34*calm
  // It ends in a round neckline.
  const dress=Math.max(flat-lerp(drop,pleat,chest)-.05,y-26.75+.9*smooth(z/2)*(1-smooth(Math.abs(x)/2.2)))
  // The cloak: folds fan out from the shoulder in front and hang from both shoulders behind.
  const u=s-3.3,v=25.6-y,far=Math.hypot(u,v),fan=Math.atan2(u,Math.max(.2,v+1.5))+.045*Math.sin(far*.46+u*.5),wide=smooth(far/8.5)
  const front=fold(fan*11.5)*1.15*wide+fold(fan*29+.7*Math.sin(far*.3))*.3*wide
  const hang=fold(t*4+.5*Math.sin(y*.17+t*2))*.95+fold(t*10+.5*Math.sin(y*.24))*.24
  const swell=lerp(front,hang*smooth((29-y)/6),back),top=high(t),end=low(t)+.35*swell
  // Its upper edge is a thick roll of cloth.
  const roll=.5*Math.exp(-(((y-top+.75)/.75)**2))*(1-back)
  const cloak=Math.max(flat-.42-swell-roll,(end-y)*.9,(y-top)*.85)
  return Math.min(dress,cloak)*.72
}
// What hangs over her left forearm.
function fall(x,y,z){
  const end=9.6+.55*(z+1),taper=lerp(.75,1.05,smooth((21-y)/9)),dx=(x-4.72)/(.95*taper),dz=(z-.55)/(2.1*taper),r=Math.hypot(dx,dz)
  if(r>3)return (r-1)*.8
  const d=(r-1)*.95-fold(z*2.3+.5*Math.sin(y*.4))*.3-fold(z*5.3+y*.2)*.07
  return Math.max(d,(end-y)*.9,y-20.6)*.75
}
const shoulder=[-3.05,25.3,-.2],elbow=[-4.4,31,.05],wrist=[-4.8,36.3,.62],torch=[-4.9,.8]
const upper=cone([...shoulder,1.5],[...elbow,1.2]),lower=cone([...elbow,1.22],[...wrist,.74]),slip=cone([-3,25,-.3,1.95],[-4.02,29.4,0,1.5])
function sleeve(x,y,z){
  const d=slip(x,y,z);if(d>1.2)return d-.4
  const along=(y-25)+(x+3)*-.25,turn=Math.atan2(z,x+3.5)
  // It has slid down and lies in rings around the arm.
  return Math.max(d-fold(along*2.3+1.5*Math.sin(turn+.5)+.35*Math.sin(turn*3))*.24-fold(along*5.2+2.4*Math.sin(turn+.9))*.08,y-29.5-.25*Math.sin(turn*3))*.75
}
const thigh=egg([-1.5,10.6,2.55,1.35,4.2,1.35,-.08]),bust=[-1,1].map(k=>egg([k*1.42,23.1,2.2,1.3,1.25,1.05]))
const arm2=[cone([3.3,25,-.1,1.5],[4.85,20.4,.1,1.3]),cone([4.85,20.2,.2,1.3],[4.05,19.1,3.2,.82])],cape=cone([3.1,25.7,-.4,1.75],[4.9,21.6,-.2,1.5])
const palm2=egg([3.95,18.9,3.85,.62,.42,.8]),shoes=[egg([1.5,.3,4.05,.62,.42,1.3]),egg([-1.9,.3,3.8,.6,.4,1.15])]
// Fingers close around the handle of the torch, others hold the tablet.
const grip=[0,1,2,3].flatMap(i=>{
  const y=36.95+i*.44,at=a=>[torch[0]+Math.sin(a)*.72,y+.06*Math.cos(a),torch[1]+Math.cos(a)*.72,.25-.012*i]
  return [cone(at(-2.2),at(-1.1)),cone(at(-1.1),at(0)),cone(at(0),at(1))]
})
const thumb=cone([torch[0]+.62,37.1,.35,.28],[torch[0]+.45,38.5,1.32,.21]),palm=egg([torch[0]-.02,37.45,.32,.72,1.05,.5])
const hold=[0,1,2,3].flatMap(i=>{const x=3.1+i*.46,z=4.28-i*.2;return [cone([x,18.62,z-.35,.23],[x+.03,18.75,z+.25,.22]),cone([x+.03,18.75,z+.25,.22],[x+.06,19.7,z+.2,.17])]})

// ---- the head ----
const two=(...a)=>[-1,1].map(k=>cone(...a.map(([x,...r])=>[k*x,...r]))),pair=([x,...r])=>egg([x,...r])
const skull=egg([0,31.5,.08,1.5,2.15,1.84]),jaw=egg([0,29.95,.66,1.2,1.34,1.2]),chin=egg([0,28.95,1.42,.44,.36,.34]),cheek=pair([.66,30.42,1.2,.6,.8,.62])
const nose=cone([0,31.5,1.8,.14],[0,30.36,2.2,.165]),wing=pair([.19,30.27,2.02,.11,.12,.18]),brow=[cone([.14,31.5,1.86,.1],[.58,31.6,1.76,.12]),cone([.58,31.6,1.76,.12],[1.08,31.42,1.3,.09])]
const socket=pair([.58,31.12,2.05,.5,.28,.34]),ball=pair([.58,31.1,1.36,.44,.3,.4]),lids=[cone([.18,31.08,1.74,.045],[.4,31.31,1.83,.075]),cone([.4,31.31,1.83,.075],[.74,31.31,1.75,.08]),cone([.74,31.31,1.75,.08],[1.04,31.06,1.42,.05]),cone([.22,31.03,1.73,.035],[.52,30.88,1.77,.05]),cone([.52,30.88,1.77,.05],[.98,31.02,1.46,.035])]
const lip=[cone([.06,29.78,1.87,.1],[.46,29.69,1.68,.06]),cone([0,29.46,1.84,.12],[.36,29.53,1.71,.075])],part=cone([0,29.615,1.95,.03],[.5,29.62,1.73,.02]),dimple=egg([0,29.2,1.98,.3,.08,.12])
const neck=cone([0,26.4,-.15,1.3],[0,29.4,-.05,1.08]),cap=egg([0,31.62,-.28,1.8,2.22,1.98]),knot=egg([0,30.75,-2.15,.95,.92,.8]),locks=two([.36,30.2,-1.75,.42],[.62,27.5,-1.25,.24])
function head(x,y,z){
  const q=Math.abs(x),far=Math.hypot(q/1.8,(y-31.2)/2.9,(z-.1)/2.7)
  if(far>1.5)return (far-1.12)*1.8
  let d=join(skull(q,y,z),jaw(q,y,z),.5);d=join(d,chin(q,y,z),.5);d=join(d,cheek(q,y,z),.42)
  if(z>.6){
    for(const b of brow)d=join(d,b(q,y,z),.2)
    d=bite(d,socket(q,y,z),.24);d=Math.min(d,ball(q,y,z))
    for(const l of lids)d=join(d,l(q,y,z),.07)
    d=join(d,nose(q,y,z),.2);d=join(d,wing(q,y,z),.12)
    d=bite(d,dimple(q,y,z),.14);d=bite(d,part(q,y,z),.12);for(const l of lip)d=join(d,l(q,y,z),.05)
  }
  d=join(d,neck(x,y,z),.28)
  // Waves of hair run from the parting back to a knot.
  const c=cap(q,y,z);let hair=c-.085*Math.sin((y*1.05+z*.42-q*.35)*7.4+.8*Math.sin(z*1.9+y))-.03*Math.sin((y+z*.4)*17)
  hair=Math.max(hair,.06-(q+(y-31.2)*.6-z*.56),30.05-y+.25*Math.sin(z*2.4))
  let tail=knot(q,y,z)-.06*Math.sin((y+q*.7)*9);for(const l of locks)tail=join(tail,l(x,y,z)-.05*Math.sin(y*8+z*3),.16)
  return Math.min(d,join(hair,tail,.2))*.85
}
export function figure(x,y,z){
  let d=1e3
  if(y<30){
    d=robe(x,y,z)
    if(y>25)d=join(d,neck(x,y,z),.3)
    if(z>0&&y<18)d=join(d,thigh(x,y,z),1.1)
    if(z>0&&y>19)for(const b of bust)d=join(d,b(x,y,z),.7)
    if(x>1){d=Math.min(d,fall(x,y,z));for(const a of arm2)d=join(d,a(x,y,z),.35);d=join(d,cape(x,y,z)-fold(z*2.2+x*1.3)*.2,.5);if(z>1)d=join(d,palm2(x,y,z),.3)}
    if(y<3&&z>1)for(const s of shoes)d=Math.min(d,s(x,y,z))
  }
  if(x>1&&z>2&&y>17&&y<22)for(const f of hold)d=join(d,f(x,y,z),.08)
  if(x<0){
    d=join(d,Math.min(upper(x,y,z),lower(x,y,z)),.2);if(y<33)d=join(d,sleeve(x,y,z),.22)
    if(y>34){d=join(d,palm(x,y,z),.35);for(const f of grip)d=join(d,f(x,y,z),.07);d=join(d,thumb(x,y,z),.12)}
  }
  return y>25&&y<36?join(d,head(x,y,z),.3):d
}

const patina=surface('#86b3a1',K.copper,.72)
const put=(f,shape,param)=>{
  const b=f.b,base=b.pos.length/3
  shape.points.forEach((p,i)=>{
    const n=shape.normals[i];let light=0
    // Deep folds see less of the sky.
    const small=smooth((p[1]-26.5)/2.5)*(1-smooth((p[1]-33.5)/1.5))
    for(const e of [lerp(.35,.12,small),lerp(1,.4,small),lerp(2.4,1.2,small)])light+=clamp(figure(p[0]+n[0]*e,p[1]+n[1]*e,p[2]+n[2]*e)/(e*.78))
    const [x,y,z]=f.point(...p);b.pos.push(x,y,z)
    b.norm.push(Math.round(127*(f.c*n[0]+f.s*n[2])),Math.round(127*n[1]),Math.round(127*(f.c*n[2]-f.s*n[0])))
    b.data.push(134,179,161,K.copper);b.uv.push(p[1]/tall,light/3);b.style.push(param)
  })
  for(const i of shape.faces)b.indices.push(base+i)
}
// A tube along points [x,y,z,radius].
function tube(f,path,m,n=8,steps=path.length*4){
  const line=steps?denser(path,steps):path
  const rings=line.map((p,i)=>{
    const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)||1,t=d.map(v=>v/l)
    const s=Math.abs(t[1])>.9?[1,0,0]:[0,1,0],u=[t[1]*s[2]-t[2]*s[1],t[2]*s[0]-t[0]*s[2],t[0]*s[1]-t[1]*s[0]],k=Math.hypot(...u),e=u.map(v=>v/k),w=[t[1]*e[2]-t[2]*e[1],t[2]*e[0]-t[0]*e[2],t[0]*e[1]-t[1]*e[0]]
    return Array.from({length:n+1},(_,j)=>{const c=Math.cos(TAU*j/n),q=Math.sin(TAU*j/n),o=e.map((v,x)=>v*c+w[x]*q);return {p:o.map((v,x)=>p[x]+v*p[3]),n:o}})
  })
  for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){const q=[rings[i-1][j],rings[i-1][j+1],rings[i][j+1],rings[i][j]];f.face(q.map(v=>v.p),m,[[.8,.9],[.8,.9],[.8,.9],[.8,.9]],q.map(v=>v.n))}
}
// Turned on a lathe around the torch: [height, radius], with waves around it.
function lathe(f,x,z,rows,m,n=28,wave=()=>1){
  const P=rows.map(([y,r],i)=>Array.from({length:n+1},(_,j)=>{
    const a=TAU*j/n,q=r*wave(a,y),[y0,r0]=rows[Math.max(0,i-1)],[y1,r1]=rows[Math.min(rows.length-1,i+1)],l=Math.hypot(y1-y0,r1-r0)||1
    if(wave.length)return {p:[x+Math.sin(a)*q,y,z+Math.cos(a)*q]}
    return {p:[x+Math.sin(a)*q,y,z+Math.cos(a)*q],n:[Math.sin(a)*(y1-y0)/l,-(r1-r0)/l,Math.cos(a)*(y1-y0)/l]}
  }))
  // Waves turn the surface, so its slope is measured from the neighbors.
  if(wave.length)P.forEach((r,i)=>r.forEach((o,j)=>{const u=P[Math.min(P.length-1,i+1)][j].p,d=P[Math.max(0,i-1)][j].p,a=r[(j+1)%n].p,b=r[(j+n-1)%n].p,e=u.map((v,k)=>v-d[k]),t=a.map((v,k)=>v-b[k]),m=[t[1]*e[2]-t[2]*e[1],t[2]*e[0]-t[0]*e[2],t[0]*e[1]-t[1]*e[0]],l=Math.hypot(...m)||1;o.n=m.map(v=>v/l)}))
  for(let i=1;i<P.length;i++)for(let j=0;j<n;j++){const q=[P[i-1][j],P[i-1][j+1],P[i][j+1],P[i][j]];f.face(q.map(v=>v.p),m,[[.95,.95],[.95,.95],[.95,.95],[.95,.95]],q.map(v=>v.n))}
}
function crown(f,near){
  const band=(a,up)=>{const c=Math.cos(a),h=1.4*Math.max(0,Math.cos(a*.8))**.75*up;return [Math.sin(a)*(1.83+.34*up),32.56-.24*(1-c)+h*.97,-.16+c*(2.02+.42*up)]}
  const n=50,end=1.86,at=i=>-end+2*end*i/n,out=a=>[Math.sin(a)*.95,-.25,Math.cos(a)*.95]
  for(let i=0;i<n;i++)for(const [u,v] of [[0,.3],[.3,.78],[.78,1]]){
    const a=at(i),b=at(i+1),q=[band(a,u),band(b,u),band(b,v),band(a,v)]
    f.face(q,patina,[[.7,.8],[.7,.8],[.7,.95],[.7,.95]],[out(a),out(b),out(b),out(a)])
    // The inside of the band.
    f.face([q[1],q[0],q[3],q[2]].map(([x,y,z])=>[x*.95,y,z*.95]),patina,[[.7,.4],[.7,.4],[.7,.4],[.7,.4]])
  }
  for(const [u,r] of [[0,.13],[.27,.06],[.82,.06],[1,.12]])tube(f,Array.from({length:33},(_,i)=>[...band(-end+2*end*i/32,u),r*(.6+.4*Math.cos((i/16-1)*1.2))]),patina,6,0)
  // Twenty-five windows. They glow after dark.
  for(let i=0;i<25;i++){
    const a=(i-12)*.105,w=.036,q=[[a-w,.36],[a+w,.36],[a+w,.72],[a-w,.72]].map(([t,u])=>band(t,u).map((v,k)=>v+out(a)[k]*.035))
    near.face(q,surface('#26302c',K.copper,-2))
  }
  // Seven rays.
  for(let i=-3;i<4;i++){
    const a=i*.47,[x,y,z]=band(a*.93,.98),d=[Math.sin(a)*1.04,.78*Math.cos(a)+.2,.6*Math.cos(a)],l=Math.hypot(...d),t=d.map(v=>v/l),long=i%2?2.45:2.74
    const s=[Math.cos(a),-Math.sin(a)*.6,-Math.sin(a)*.3],k=Math.hypot(...s),e=s.map(v=>v/k),w=[t[1]*e[2]-t[2]*e[1],t[2]*e[0]-t[0]*e[2],t[0]*e[1]-t[1]*e[0]]
    const tip=[x+t[0]*long,y+t[1]*long,z+t[2]*long],c=[[1,0],[0,1],[-1,0],[0,-1]].map(([p,q])=>[x,y,z].map((v,m)=>v-t[m]*.15+e[m]*p*.27+w[m]*q*.17))
    for(let j=0;j<4;j++){const A=c[j],B=c[(j+1)%4],g=[A,B,tip],m=[0,1,2].map(v=>(A[v]+B[v])/2-[x,y,z][v]),o=Math.hypot(...m);f.face(g,patina,[[.8,.8],[.8,.8],[.8,1]],g.map(()=>m.map(v=>v/o)))}
  }
}
function light(f,near){
  const [x,z]=torch,gold=surface('#f0b437',K.copper,-1)
  lathe(f,x,z,[[34.7,.02],[34.75,.3],[35.1,.42],[35.4,.3],[35.7,.36],[36.6,.42],[38.7,.5],[39,.66],[39.2,.52],[39.6,.62],[40,1.02],[40.35,1.55],[40.5,1.86],[40.72,1.9],[40.72,.5]],patina,24)
  // The gallery with its railing.
  lathe(f,x,z,[[41.62,1.8],[41.7,1.88],[41.8,1.88],[41.86,1.78]],patina,24)
  for(let i=0;i<24;i++){const a=TAU*i/24,p=[x+Math.sin(a)*1.8,z+Math.cos(a)*1.8];tube(near,[[p[0],40.7,p[1],.04],[p[0],41.7,p[1],.04]],patina,5,0)}
  lathe(f,x,z,[[40.7,.95],[41.2,1.02],[41.6,.86],[41.9,1.05],[42.05,1.12],[42.1,.7]],patina,24)
  // Copper covered in gold leaf.
  const body=[[42,.72],[42.4,1.13],[42.9,1.3],[43.5,1.16],[44.1,.9],[44.7,.62],[45.2,.38],[45.65,.17],[46.05,.01]]
  lathe(f,x,z,denser(body,34),gold,60,(a,y)=>.86+.34*Math.abs(Math.sin(a*3+(y-42)*1.25+.4*Math.sin(y*2.1)))**.7-.08*Math.abs(Math.sin(a*6-(y-42)*2.2)))
}
// The tablet of the law: 7.19 m high, 4.14 m wide, JULY IV MDCCLXXVI.
const strokes={J:[[.8,1,.8,.2],[.8,.2,.5,0],[.5,0,.15,.2]],U:[[.1,1,.1,.2],[.1,.2,.5,0],[.5,0,.9,.2],[.9,.2,.9,1]],L:[[.15,1,.15,0],[.15,0,.85,0]],Y:[[.05,1,.5,.5],[.95,1,.5,.5],[.5,.5,.5,0]],I:[[.5,1,.5,0]],V:[[.05,1,.5,0],[.5,0,.95,1]],
  M:[[.05,0,.05,1],[.05,1,.5,.3],[.5,.3,.95,1],[.95,1,.95,0]],D:[[.15,0,.15,1],[.15,1,.65,.9],[.65,.9,.9,.5],[.9,.5,.65,.1],[.65,.1,.15,0]],C:[[.9,.85,.5,1],[.5,1,.12,.6],[.12,.6,.12,.4],[.12,.4,.5,0],[.5,0,.9,.15]],X:[[.08,1,.92,0],[.08,0,.92,1]]}
function tablet(f,near){
  const yaw=.52,lean=-.13,roll=-.1,o=[4.42,22.15,3.05],T=(x,y,z)=>{
    const x1=x*Math.cos(roll)-y*Math.sin(roll),y1=x*Math.sin(roll)+y*Math.cos(roll),y2=y1*Math.cos(lean)-z*Math.sin(lean),z2=y1*Math.sin(lean)+z*Math.cos(lean)
    return [o[0]+x1*Math.cos(yaw)+z2*Math.sin(yaw),o[1]+y2,o[2]+z2*Math.cos(yaw)-x1*Math.sin(yaw)]
  }
  const block=(g,x,y,z,w,h,d,shade=.9)=>{
    const c=(a,b,e)=>T(x+a*w/2,y+b*h/2,z+e*d/2),uv=[[.5,shade],[.5,shade],[.5,shade],[.5,shade]]
    g.face([c(-1,-1,1),c(1,-1,1),c(1,1,1),c(-1,1,1)],patina,uv);g.face([c(1,-1,-1),c(-1,-1,-1),c(-1,1,-1),c(1,1,-1)],patina,uv);g.face([c(-1,-1,-1),c(-1,-1,1),c(-1,1,1),c(-1,1,-1)],patina,uv)
    g.face([c(1,-1,1),c(1,-1,-1),c(1,1,-1),c(1,1,1)],patina,uv);g.face([c(-1,1,1),c(1,1,1),c(1,1,-1),c(-1,1,-1)],patina,uv);g.face([c(-1,-1,-1),c(1,-1,-1),c(1,-1,1),c(-1,-1,1)],patina,uv)
  }
  const W=4.14,H=7.19
  block(f,0,0,0,W,H,.5);for(const s of [-1,1]){block(f,s*(W/2-.13),0,.3,.26,H,.14);block(f,0,s*(H/2-.13),.3,W,.26,.14)}
  // It has handles above and below, like a Roman tablet.
  for(const s of [-1,1])block(f,0,s*(H/2+.2),0,1.5,.42,.4)
  const write=(text,y,high)=>{const wide=Math.min(high*.62,(W-1)/text.length*.82),step=wide*1.24;[...text].forEach((c,i)=>{const x0=(i-(text.length-1)/2)*step-wide/2;for(const [a,b,c2,d] of strokes[c]){
    const p=T(x0+a*wide,y+(b-.5)*high,.27),q=T(x0+c2*wide,y+(d-.5)*high,.27);tube(near,[[...p,.045],[...q,.045]],patina,4,0)}})}
  write('JULY',1.75,.9);write('IV',.45,.9);write('MDCC',-.85,.9);write('LXXVI',-2.05,.85)
}
// Points move a little toward their neighbors, so the valleys of the folds run without teeth. Where two casts meet they stay.
function ease({points,normals,faces},times,fixed){
  const n=points.length;let p=points,m=normals
  for(let r=0;r<times;r++){
    const sum=p.map(()=>[0,0,0,0,0,0,0])
    for(let i=0;i<faces.length;i+=3)for(let k=0;k<3;k++){const a=sum[faces[i+k]],b=faces[i+(k+1)%3];for(let c=0;c<3;c++){a[c]+=p[b][c];a[c+3]+=m[b][c]}a[6]++}
    const [P,M]=[p,m];p=[];m=[]
    for(let i=0;i<n;i++){const s=sum[i],q=s[6]||1;p.push(s[6]&&!fixed(P[i][1])?P[i].map((v,c)=>v*.45+s[c]/q*.55):P[i]);const w=M[i].map((v,c)=>v*.5+s[c+3]/q*.5),l=Math.hypot(...w)||1;m.push(w.map(v=>v/l))}
  }
  return {points:p,normals:m,faces}
}
// Sculpted once for each size of cell: 1 is the finest.
const shapes=new Map()
export function sculpt(k=1){
  if(shapes.has(k))return shapes.get(k)
  const body=cast(figure,lines(-7,7,.2*k),lines(-.15,28.4,.24*k),lines(-5.6,5.8,.2*k),true)
  const top=cast(figure,lines(-2.35,2.35,.095*k,[[-1.1,1.1,.055*k]]),lines(28.1,34.4,.1*k,[[29.2,31.7,.053*k]]),lines(-3.4,2.75,.13*k,[[1,2.6,.055*k]]),true)
  const arm=cast(figure,lines(-7,-2.36,.2*k),lines(28.1,39.2,.2*k,[[35.8,39,.12*k]]),lines(-2.4,2.6,.18*k),true)
  const all=[ease(body,2,y=>y>27.9),ease(top,1,y=>y<28.6),arm]
  shapes.set(k,all)
  return all
}
export const liberty={
  name:'Statue of Liberty',at:[40.689252,-74.0445308],yaw:.582,size:{wide:90,high:93},stand:[-9,86],clear:62,near:160,reach:14000,detail:700,replaces:16,outline:[star,7.1],
  solids:[[0,0,31,31,12],[0,0,20,20,20],[0,0,17,17,46],[0,0,8.6,8,80],[-4.8,.7,3,3,93]],
  // In the Foundry she is small and needs less detail.
  build(far,near){
    pedestal(far,near)
    const f=far.at(0,feet),n=near.at(0,feet)
    for(const s of sculpt(far.b===near.b?1.8:1))put(f,s,.72)
    crown(f,n);light(f,n);tablet(f,n)
  }
}
