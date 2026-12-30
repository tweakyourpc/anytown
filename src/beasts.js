import {Vector3} from 'three'
import {K} from './mesh.js'
import {TAU,clamp,hash,lerp,random} from './math.js'
import {boneset,moment,strideAt} from './gait.js'
import {Skin,blend,denser,field,rgb,smooth} from './skin.js'
import {hangingEar,muzzle} from './muzzle.js'
import {along,bite,cast,egg,join,limb,lines,trunk} from './clay.js'

// Four-legged animals: sculpted in one piece, with hair, over a skeleton that walks, trots and gallops.
// A species is a table of measures (src/species.js). Metres, z ahead, y up, the ground at 0.

// An animal is of one breed or another. The table says how they differ, its name decides which one it is.
export function breedOf(v,spec){
  const all=spec.breeds
  if(!all)return spec
  const b=all[v.breed??hash(String(v.id))%all.length]
  return b?{...spec,coat:{...spec.coat,...b}}:spec
}
// How far the neck bends and the head turns until the mouth is at the grass.
export function grazing(spec){
  const m=spec.head.at(-1),swing=([z,y],a)=>[z*Math.cos(a)+y*Math.sin(a),y*Math.cos(a)-z*Math.sin(a)]
  const [n,q,p]=[spec.neck,spec.mid,spec.poll],turnHead=Math.PI-.3-Math.atan2(m[0]-p[0],m[1]-p[1])
  const face=swing([m[0]-p[0],m[1]-p[1]],turnHead)
  let all=0
  for(;all<1.9;all+=.04){
    const a=swing([q[0]-n[0],q[1]-n[1]],all*.6),b=swing([p[0]-q[0],p[1]-q[1]],all)
    if(n[1]+a[1]+b[1]+face[1]<.03*spec.tall)break
  }
  return [all*.6,all*.4,turnHead-all]
}
// The joints of an animal and its bones. Where a table has no joints of its own they follow from its size.
const rigs=new WeakMap()
export function rigOf(spec){
  if(rigs.has(spec))return rigs.get(spec)
  const {fore:f,hind:h,tall:t}=spec,toe=r=>[r.rows.at(-1)[1]+r.rows.at(-1)[3]*.7,0]
  const fore={blade:f.blade,shoulder:f.shoulder,elbow:f.elbow,knee:f.knee,foot:f.foot,toe:toe(f)},hind={hip:h.hip,stifle:h.stifle,hock:h.hock||h.knee,foot:h.foot,toe:toe(h)}
  const a=boneset(hind,false),b=boneset(fore,true),back=spec.neck[1],loin=spec.loin||[lerp(h.hip[0],f.blade[0],.36),back+.06*t]
  const rig={leg:f.shoulder[1],sets:[a,a,b,b],fore,hind,back,loin,supple:spec.supple??.08}
  rigs.set(spec,rig)
  return rig
}
// A muscle from one joint to another, as an egg for the sculptor: side, half width, half depth, how far it goes past its ends, moved ahead by `off`.
const muscle=(x,a,b,w,d,past,off,k)=>{
  const dz=a[0]-b[0],dy=a[1]-b[1],l=Math.hypot(dz,dy)
  return [x,(a[1]+b[1])/2-off*dz/l,(a[0]+b[0])/2+off*dy/l,w,l/2+past,d,Math.atan2(dz,dy),k]
}
// The whole animal as one form: trunk, neck, head and legs, with muscles and bones that push out and hollows between them.
function sculpture(spec){
  const {tall}=spec,[nz]=spec.neck,rows=spec.trunk||spec.body.filter(r=>r[0]<=nz+.001).map(([z,y,w,up,down])=>[z,y+up,y-down,w])
  if(!spec.trunk){const [z,top,low,w]=rows.at(-1);rows.push([z+.05*tall,top-.05*tall,low+.01*tall,w*.93],[z+.1*tall,top-.13*tall,low+.045*tall,w*.76],[z+.14*tall,top-.21*tall,low+.1*tall,w*.5],[z+.165*tall,top-.27*tall,low+.155*tall,w*.22])}
  // The neck begins thinner than the body and deep inside it, or its end would show as a seam on the shoulder.
  const start=spec.crest?0:Math.max(0,spec.body.findIndex(r=>r[0]>=nz-.001)-1),slim=[[.6,.62,.5],[.8,.82,.66],[.95,.97,.86]]
  const body=trunk(rows),neck=along(spec.crest||spec.body.slice(start).map(([z,y,w,up,down],i)=>{const [a,b,c]=slim[i]||[1,1,1];return [z,y,w*a,up*b,down*c]}),22),head=along(spec.head,24)
  const fore=limb(spec.fore.rows,spec.fore.x),hind=limb(spec.hind.rows,spec.hind.x),f=spec.fore,h=spec.hind
  const [ex,ey,ez,er]=spec.eye,[bx,by,bk]=spec.brow||[-.55,.75,1]
  // Shoulder blade, upper arm, thigh and buttock lie between the joints. A species adds its own forms.
  const {fore:F,hind:H}=rigOf(spec),fw=f.rows[2][2],hw=h.rows[2][2],m=tall/1.5,strong=spec.strong||1
  const add=[
    muscle(f.x*.96,F.blade,F.shoulder,fw*.75,.12*m*strong,-.05*m,-.02*m,.13),muscle(f.x*1.02,F.shoulder,F.elbow,fw*.85,.085*m*strong,.03*m,-.015*m,.07),
    muscle(f.x*.98,[F.blade[0]-.05*m,(F.blade[1]+F.elbow[1])/2],F.elbow,fw*.8,.1*m*strong,.01*m,-.02*m,.08),
    muscle(h.x*.92,H.hip,H.stifle,hw*1.05,.13*m*strong,.05*m,-.02*m,.1),muscle(h.x*.92,[H.hip[0]-.14*m,H.hip[1]-.03*m],[lerp(H.stifle[0],H.hock[0],.55),lerp(H.stifle[1],H.hock[1],.4)],hw*.9,.11*m*strong,.02*m,0,.1),
    muscle(h.x,H.stifle,[lerp(H.stifle[0],H.hock[0],.6),lerp(H.stifle[1],H.hock[1],.6)],hw*.62,.075*m*strong,.02*m,-.01*m,.06),
    ...(spec.add||[])].map(e=>[egg(e),(e[7]||.05)*tall/1.5])
  const cut=[...(spec.cut||[])].map(e=>[egg(e),(e[7]||.05)*tall/1.5]),brow=[egg([ex+er*bx,ey+er*by,ez,er*1.25,er*.95,er*1.9*bk]),egg([ex+er*.35,ey,ez+er*.1,er*1.15,er*.95,er*1.35*bk])]
  const s=m
  const form=(x,y,z)=>{
    const legs=Math.min(fore(x,y,z),hind(x,y,z))
    let d=join(body(x,y,z),neck(x,y,z),(spec.trunk?.13:.2)*s)
    for(const [e,k] of add)d=join(d,e(x,y,z),k)
    d=join(d,legs,.055*s)
    let q=head(x,y,z)
    if(q<.2*s){q=join(q,brow[0](x,y,z),er*1.2);q=bite(q,brow[1](x,y,z),er*.7)}
    d=join(d,q,.045*s)
    for(const [e,k] of cut)d=bite(d,e(x,y,z),k)
    return d
  }
  return {form,body,neck,head,fore,hind,rows}
}
const casts=new WeakMap()
// Every point takes a little of what its neighbors hang on, a few times over, so skin stretches evenly and never tears.
function eased({points,faces,hold},times){
  const n=points.length,bones=1+Math.max(...hold.flat().map(h=>h[0])),near=Array.from({length:n},()=>[])
  for(let i=0;i<faces.length;i+=3)for(let k=0;k<3;k++)near[faces[i+k]].push(faces[i+(k+1)%3])
  let now=new Float32Array(n*bones),next=new Float32Array(n*bones)
  hold.forEach((h,i)=>{for(const [b,w] of h)now[i*bones+b]=w})
  for(let r=0;r<times;r++){
    for(let i=0;i<n;i++){const q=near[i];for(let b=0;b<bones;b++){let sum=0;for(const o of q)sum+=now[o*bones+b];next[i*bones+b]=now[i*bones+b]*.4+(q.length?sum/q.length*.6:now[i*bones+b]*.6)}}
    [now,next]=[next,now]
  }
  return hold.map((_,i)=>{
    const all=[];for(let b=0;b<bones;b++){const w=now[i*bones+b];if(w>.006)all.push([b,w])}
    all.sort((a,b)=>b[1]-a[1]);all.length=Math.min(4,all.length);const sum=all.reduce((s,h)=>s+h[1],0)
    return all.map(([b,w])=>[b,w/sum])
  })
}
// The box around it has to hold strong thighs, too: what reaches its wall is cut open.
// Made once for a species and shared: the shape, which bones hold each point, and how much light reaches it.
export function shapeOf(spec,detail){
  const known=casts.get(spec)||{};casts.set(spec,known)
  if(known[detail])return known[detail]
  const m=sculpture(spec),t=spec.tall,s=t/1.5,rows=spec.trunk||spec.body,
    // Low and long ones get coarser cells close by: as many for an opossum as for a horse. The far shape has few already.
    c=detail?.039*s*clamp((spec.head.at(-1)[0]-rows[0][0])/t/1.5,1,spec.fur?3:1.05):.066*s,{fore:f,hind:h}=spec,wide=Math.max(...m.rows.map(r=>r[3]*1.12),...[f,h].flatMap(l=>l.rows.map(r=>l.x+r[2]*1.25)),...(spec.add||[]).map(q=>Math.abs(q[0])+q[3]*1.1))+.07*s
  const legs=r=>[Math.min(...r.rows.map(q=>q[1]-q[3])),Math.max(...r.rows.slice(4).map(q=>q[1]+q[3]))]
  const tips=spec.head,faceZ=[spec.poll[0],tips.at(-1)[0]+.03*s],xs=lines(.009*s,wide,c,[[.0,Math.max(f.x,h.x)+.05*s,c*.62]])
  const ys=lines(-.07*s,Math.max(...m.rows.map(r=>r[1]),...(spec.crest||spec.body).map(r=>r[1]+r[3]),...tips.map(r=>r[1]+r[3]))+.06*s,c,[[-.02,f.foot[1]*1.3,c*.55],[Math.min(...tips.map(r=>r[1]-r[4])),Math.max(...tips.map(r=>r[1]+r[3])),c*(detail?.6:.8)]])
  const zs=lines(m.rows[0][0]-.08*s,faceZ[1]+.02*s,c,[[...legs(f),c*.72],[...legs(h),c*.72],[...faceZ,c*(detail?.52:.75)]])
  const out=cast(m.form,xs,ys,zs),[nz,ny]=spec.neck,[mz,my]=spec.mid,[pz,py]=spec.poll
  const far=(p,a,b)=>((p[2]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/Math.hypot(b[0]-a[0],b[1]-a[1]),bend=spec.bend||.24*t
  // Bones by number: root, neck, mid, head, pelvis, then the legs in the order of beastMesh: thigh, shin, cannon, foot twice, and
  // blade, upper arm, forearm, cannon, foot twice.
  const rig=rigOf(spec),R=rig.fore,Q=rig.hind
  const holdNeck=p=>{
    const a=smooth(far(p,[nz,ny],[mz,my])/bend/2+.5),b=smooth(far(p,[mz,my],[pz,py])/bend/2+.5),e=smooth((rig.loin[0]-p[2])/(.3*t)+.5)
    return [[0,(1-a)*(1-e)],[4,(1-a)*e],[1,a*(1-b)],[2,a*b]]
  }
  // A joint parts what is above from what is below it, across the line that halves its angle.
  const split=(a,j,b)=>{
    const u=[j[0]-a[0],j[1]-a[1]],v=[b[0]-j[0],b[1]-j[1]],lu=Math.hypot(...u),lv=Math.hypot(...v),n=[u[0]/lu+v[0]/lv,u[1]/lu+v[1]/lv],l=Math.hypot(...n)
    return (p,w)=>smooth(((p[2]-j[0])*n[0]+(p[1]-j[1])*n[1])/l/w+.5)
  }
  const away=(p,a,b)=>{const z=b[0]-a[0],y=b[1]-a[1],q=clamp(((p[2]-a[0])*z+(p[1]-a[1])*y)/(z*z+y*y));return Math.hypot(p[2]-a[0]-z*q,p[1]-a[1]-y*q)}
  const parts={
    fore:[[R.blade,R.shoulder,R.elbow,R.knee,R.foot,R.toe],[.16,.12,.075,.05]],
    hind:[[Q.hip,Q.stifle,Q.hock,Q.foot,Q.toe],[.16,.08,.05]]
  }
  for(const o of Object.values(parts)){const [q,w]=o;o.push(w.map((v,i)=>[split(q[i],q[i+1],q[i+2]),v*t]))}
  out.hold=[];out.light=[];out.face=[];out.leg=[]
  // Folds and the underside get less light: there the skin is close to other skin.
  const lit=(n,p)=>{let light=0;for(const e of [.05,.13])light+=clamp(m.form(Math.abs(p[0]+n[0]*e*s),p[1]+n[1]*e*s,p[2]+n[2]*e*s)/(e*s));out.light.push(.42+.29*light)}
  for(const [i,p] of out.points.entries()){
    const x=Math.abs(p[0]),n=out.normals[i],dh=m.head(x,p[1],p[2]),dn=Math.min(m.neck(x,p[1],p[2]),m.body(x,p[1],p[2])),d1=m.fore(x,p[1],p[2]),d2=m.hind(x,p[1],p[2])
    const on=p[2]>mz&&dh<.2*s?smooth((dn-dh)/(.09*s)+.42):0,front=p[2]>(R.elbow[0]+Q.stifle[0])/2,[q,,cuts]=front?parts.fore:parts.hind
    // The skin over a shoulder blade or a thigh goes along with it, less and less toward the back and the belly.
    const wide=(front?.115:.15)*t,close=smooth((wide*1.75-away(p,q[0],q[1]))/(wide*1.3)),beside=smooth((x-.012*t)/((front?f:h).x*.75))
    const upper=Math.min(1,close*beside*(front?.72:.95)),limb=smooth((dn-(front?d1:d2))/(.1*s)+.5)*smooth((q[front?2:1][1]+.02*t-p[1])/(.12*t)+.5)
    const L=Math.max(limb,upper),all=new Map(),give=(b,w)=>{if(w>.004)all.set(b,(all.get(b)||0)+w)}
    if(spec.udder){const [z,y,q]=spec.udder,d=Math.hypot(x,p[1]-y,(p[2]-z)*.8)/q;if(p[1]<y+q*.6&&d<1.5){out.hold.push([[4,1]]);out.face.push(-1);out.leg.push(0);lit(n,p);continue}}
    give(3,on)
    for(const [b,w] of holdNeck(p))give(b,w*(1-on)*(1-L))
    const id=front?13+(p[0]>0?5:0):5+(p[0]>0?4:0);let left=(1-on)*L
    cuts.forEach(([cut,w],k)=>{const past=cut(p,w);give(id+k,left*(1-past));left*=past});give(id+cuts.length,left)
    const list=[...all].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=list.reduce((a,b)=>a+b[1],0)||1
    out.hold.push(list.map(([b,w])=>[b,w/sum]))
    lit(n,p)
    out.face.push(on>.3?m.head.part(p[1],p[2]):-1);out.leg.push(limb)
  }
  out.hold=eased(out,detail?6:3)
  out.form=m.form
  return known[detail]=out
}
// A lock lies on the body: from a point it goes down, held `off` metres above the skin.
function drape(shape,from,way,long,off,steps=6){
  const len=v=>Math.hypot(...v)||1,on=q=>{for(let k=0;k<3;k++){const g=shape.slope(...q),l=len(g),d=shape.form(Math.abs(q[0]),q[1],q[2])/l;q=q.map((v,c)=>v+g[c]/l*(off*.6-d))}return q}
  let p=on([...from]),w=[...way];const path=[p],across=[]
  for(let i=0;i<=steps;i++){
    let g=shape.slope(...p);const l=len(g);g=g.map(v=>v/l)
    const flat=w[0]*g[0]+w[1]*g[1]+w[2]*g[2],d=shape.form(Math.abs(p[0]),p[1],p[2])/l
    let go=w.map((v,k)=>v-g[k]*(d<off*2?flat:0));const a=len(go);go=go.map(v=>v/a)
    const side=[go[1]*g[2]-go[2]*g[1],go[2]*g[0]-go[0]*g[2],go[0]*g[1]-go[1]*g[0]],b=len(side);across.push(side.map(v=>v/b))
    if(i===steps)break
    p=p.map((v,k)=>v+go[k]*long/steps);const e=shape.form(Math.abs(p[0]),p[1],p[2]);if(e<off)p=p.map((v,k)=>v+g[k]*(off-e))
    path.push(p);w=[w[0]*.8,w[1]*.9-.16,w[2]*.9]
  }
  return [path,across]
}
export function beastMesh(v,kind,material,detail=true,geometry){
  const spec=breedOf(v,kind),s=new Skin(),c=spec.coat,r=random(v.id),noise=field(Math.floor(r()*997)),mottle=field(5)
  const main=rgb(v.color&&spec.dyed?v.color:c.main),under=rgb(c.under||c.main),low=rgb(c.legs||c.main),patch=c.patch&&rgb(c.patch),nose=rgb(c.muzzle||c.main),wool=c.front&&rgb(c.front[0])
  const [nz,ny]=spec.neck,[mz,my]=spec.mid,[pz,py]=spec.poll,t=spec.tall,back=spec.neck
  const root=s.bone(null,0,back[1],0),neck=s.bone(root,0,ny,nz),mid=s.bone(neck,0,my,mz),head=s.bone(mid,0,py,pz),size=t,rig=rigOf(kind)
  const pelvis=s.bone(root,0,rig.loin[1],rig.loin[0])
  const legs=[[-1,0],[1,0],[-1,1],[1,1]].map(([side,fore])=>{
    const q=fore?rig.fore:rig.hind,x=side*spec[fore?'fore':'hind'].x;let up=fore?root:pelvis
    return (fore?[q.blade,q.shoulder,q.elbow,q.knee,q.foot]:[q.hip,q.stifle,q.hock,q.foot]).map(([z,y])=>up=s.bone(up,x,y,z))
  })
  const ears=[-1,1].map(side=>{
    const [x,y,z]=spec.ear.at
    return {bone:s.bone(head,side*x,y,z),side}
  })
  const [tz,ty]=spec.tail.at,tl=spec.tail.long,ways=spec.tail.way,way=[[ty,tz]]
  if(ways)for(let i=0;i<40;i++){const u=i/39*(ways.length-1),k=Math.min(ways.length-2,Math.floor(u)),a=lerp(ways[k],ways[k+1],smooth(u-k))*Math.PI/180;way.push([way[i][0]+tl/40*Math.sin(a),way[i][1]-tl/40*Math.cos(a)])}
  const [jy,jz]=ways?way[16]:[ty-tl*.4,tz-tl*.12],t1=s.bone(pelvis,0,ty,tz),t2=s.bone(t1,0,jy,jz),a1=t1.userData.id,a2=t2.userData.id
  // The worker already fitted this skin. Only the joints belong to the individual.
  if(geometry)return animated()
  const shape=shapeOf(kind,detail),[ex,ey,ez,er]=spec.eye,hoofTop=spec.hoof??.055*t,fur=spec.fur||{},grown=smooth
  // Spots run around bends, so they never look like a chessboard.
  const spots=p=>{
    const k=c.spots,x=p[0]*k+40,y=p[1]*k,z=p[2]*k,w=1.1*(noise(x*.9+9,y*.9,z*.9)-.5),u=1.1*(noise(x*.9,y*.9+7,z*.9)-.5)
    return noise(x+w,y+u,z+w)*.8+.2*noise(x*2.7,y*2.7,z*2.7)-(c.much??.5)
  }
  const look=i=>{
    const p=shape.points[i],n=shape.normals[i],f=shape.face[i],l=shape.leg[i],ax=Math.abs(p[0])
    let col=main,spot=-1
    if(patch)spot=spots(p)-(c.clean??.35)*l*smooth((spec.hind.top[1]*.62-p[1])/(.12*t))
    if(wool)col=blend(col,wool,smooth((p[2]+.12*mottle(p[0]*7,p[1]*7,3)*t-c.front[1])/(.16*t)+.5))
    if(c.saddle)col=blend(col,rgb(c.saddle),smooth((p[1]/t-(c.high??.72)+.1*(mottle(p[2]*5,p[1]*5,1)-.5))/.16+.5)*(f<0?1:.8))
    // A tabby: dark bands around body and legs that waver and break off.
    if(c.stripes&&f<0){const w=(l>.4?p[1]:p[2])*c.stripes[0]/t+1.6*mottle(p[0]*9,p[1]*9,p[2]*4+3);col=blend(col,rgb(c.stripes[1]),smooth((Math.sin(TAU*w)-.15)/.5+.5)*(c.stripes[2]||.6)*smooth((p[1]/t-.12)/.2))}
    if(c.dapple)col=blend(col,rgb(c.dapple),.6*smooth((mottle(p[0]*17,p[1]*17,p[2]*17)-.5)/.16+.5)*(1-l))
    col=blend(col,under,smooth((-n[1]-(c.belly??.45))/.3)*(1-l*.6))
    if(c.legs)col=blend(col,low,l*smooth(((c.black??spec.fore.knee[1]*1.12)-p[1])/(.1*t)+.5))
    if(f>=0){
      if(c.face)col=blend(col,rgb(c.face),smooth((f-(c.faceAt??.2))/.1)),spot=c.face?-1:spot
      if(c.blaze&&f>.14&&n[1]>.05){const edge=smooth((.02*t*(c.wide||1)*(1.15-.5*Math.abs(f-.5))-ax)/(.006*t)+.5);col=blend(col,rgb(c.blaze),edge);if(edge>.5)spot=-1}
      const soft=smooth((f-(c.nose??.72))/.12);col=blend(col,nose,soft);if(soft>.3)spot=-1
      // The mouth is a line, the eye has a dark rim.
      const my2=(Math.hypot(ax-ex,p[1]-ey,p[2]-ez)-er)/er;const rim=spec.rim||1.1;if(my2<rim)col=blend(col,rgb('#1d1613'),(1-my2/rim)*.8)
    }
    if(p[1]<hoofTop){col=rgb(c.hoof||'#2f2822');spot=-1}
    else if(c.sock){const at=(p[2]>0?2:0)+(p[0]>0?1:0),high=(c.sock[at]||0)*t;if(p[1]<high&&l>.5)col=blend(col,rgb('#ebe6da'),smooth((high-p[1])/(.02*t)))}
    if(spec.udder){const [z,y,q]=spec.udder,d=Math.hypot(ax,p[1]-y,(p[2]-z)*.8)/q;if(d<1.35&&p[1]<y+q*.6){col=blend(rgb('#d9a79c'),col,smooth((d-1.05)/.3));spot=-1}}
    const f2=.94+.12*mottle(p[0]*6+7,p[1]*6,p[2]*6)
    return [...col.map(q=>Math.min(255,q*f2)),clamp(spot,-1,1),shape.light[i]]
  }
  const code=patch?(patch[0]>>3)*1024+(patch[1]>>3)*32+(patch[2]>>3):0
  // How long the hair is at a point.
  const hair=spec.fur&&shape.points.map((p,i)=>{
    const f=shape.face[i],l=shape.leg[i];if(p[1]<hoofTop*1.2)return 0
    let h=f>=0?(fur.head||0)*(1-smooth((f-(fur.bare??.42))/.2)):lerp(fur.body||0,(fur.legs||0)*smooth((p[1]-spec.fore.knee[1]*.9)/(.12*t)),smooth(l*1.6))
    if(fur.front)h=Math.max(h,fur.front[1]*grown((p[2]-fur.front[0])/(.42*t)+.4)*(f>=0?1-smooth((f-(fur.bare??.42))/.2):1)*(l>.3?smooth((p[1]-spec.fore.knee[1])/(.1*t)):1))
    return h*(.8+.4*mottle(p[0]*11,p[1]*11,p[2]*11))
  })
  s.cast(shape,look,{kind:K.fur,code,hair,shells:detail?fur.shells||4:0})
  // Eyes and nostrils sit in the skin, wherever the skin is.
  const sunk=([x,y,z],deep)=>{let q=[x,y,z];for(let k=0;k<4;k++){const g=shape.slope(...q),l=Math.hypot(...g)||1,d=shape.form(Math.abs(q[0]),q[1],q[2])/l;q=q.map((v,i)=>v-g[i]/l*(d+deep)*.8)}return q}
  const eyeAt=sunk([ex,ey,ez],er*(spec.deep??.62)),nose2=spec.nostril&&sunk(spec.nostril,spec.nostril[3]*.72)
  for(const side of [-1,1]){
    s.ball(side*eyeAt[0],eyeAt[1],eyeAt[2],er,c.eye||'#17120e',head,K.paint)
    if(c.pupil)s.ball(side*(eyeAt[0]+er*.34),eyeAt[1],eyeAt[2]+er*.12,er*.74,'#0b0908',head,K.paint)
    if(spec.glint)s.ball(side*(eyeAt[0]+er*.52),eyeAt[1]+er*.42,eyeAt[2]+er*.72,er*.17,'#ffffff',head,K.paint,6)
    if(nose2)s.ball(side*nose2[0],nose2[1],nose2[2],spec.nostril[3],'#1c1513',head,0,6)
  }
  if(spec.face)muzzle(s,spec.face,c,head)
  // Ears turn by themselves: a leaf shape with a hollow inside.
  for(const {side,bone} of ears){
    const [x,y,z]=spec.ear.at,{long,wide:w,out,ahead=0,hang}=spec.ear
    if(hang){hangingEar(s,hang,bone,side,rgb(c.earBack||c.main),rgb(c.ear||c.main));continue}
    const up=new Vector3(side*Math.sin(out),Math.cos(out)*Math.cos(ahead),Math.sin(ahead)*Math.cos(out)),across=new Vector3(0,0,1).cross(up).normalize(),deep=up.clone().cross(across)
    const leaf=Array.from({length:7},(_,i)=>{
      const q=i/6,open=w*Math.sin(Math.PI*Math.min(1,.2+q*.8))**.8*(1-q*.25)+.001
      return Array.from({length:10},(_,j)=>{
        const a=TAU*j/10,e=Math.sin(a)*open,o=Math.max(-.2,-Math.cos(a))*open*-.6
        return [side*x+up.x*long*q+across.x*e+deep.x*o,y+up.y*long*q+across.y*e+deep.y*o,z+up.z*long*q+across.z*e+deep.z*o]
      })
    })
    const inner=rgb(c.ear||c.under||c.main),outer=rgb(c.earBack||(patch&&spots([side*x,y,z])>0?c.patch:c.face||(v.color&&spec.dyed?v.color:c.front?.[0]||c.main)))
    s.grid(leaf,(p,q,j,n)=>blend(outer,inner.map(o=>o*(.55+.45*q)),n[2]>30?.85:0),()=>[[bone,1]])
  }
  for(const h of spec.horns||[])for(const side of [-1,1])s.rod(h.map(([x,y,z,q])=>[side*x,y,z,q]),c.horn||'#cfc3a6',head,detail?8:5,c.tip||c.horn||'#5b4d3b')
  const neckHold=p=>{
    const far=(a,b)=>((p[2]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/Math.hypot(b[0]-a[0],b[1]-a[1]),w=(spec.bend||.24*t)*2
    const a=smooth(far([nz,ny],[mz,my])/w+.5),b=smooth(far([mz,my],[pz,py])/w+.5),d=smooth(far([pz,py],[pz+pz-mz,py+py-my])/(.1*t)+.5)
    return [[0,1-a],[1,a*(1-b)],[2,a*b*(1-d)],[3,a*b*d]].filter(q=>q[1]>.004)
  }
  const maneColor=rgb(c.mane||c.main),shade=()=>{const k=.78+.42*r();return maneColor.map(q=>q*k)}
  if(spec.mane){
    // Locks grow along the crest and fall to one side, in two layers. Some stand up as a ridge.
    const {from,to,long}=spec.mane,crest=denser(spec.crest||spec.body.slice(-6),40).filter((_,i)=>i/39>=from&&i/39<=to),n=detail?Math.round(crest.length*2):crest.length
    for(let i=0;i<n;i++){
      const [z,y,,up]=crest[Math.min(crest.length-1,Math.floor(i/n*crest.length))],e=i/n,l=long*(.75+.4*r())*Math.min(1,.45+e*2.2),side=r()<.86?1:-1
      const h=neckHold([0,y,z]),[path,across]=drape(shape,[side*.012,y+up*.985,z+.012*(r()-.5)],[side*1,.12,-.22-.2*r()],l,.006+.012*r(),6)
      s.lock(path,across,(detail?.075:.12)*t/1.6,shade(),()=>h,Math.floor(r()*40)/7)
    }
    if(spec.mane.lock)for(let i=0;i<(detail?6:3);i++){
      const [y,z,l]=spec.mane.lock,[path,across]=drape(shape,[(r()-.5)*.05,y,z],[(r()-.5)*.5,-.2,1],l*(.8+.35*r()),.007+.01*r(),5)
      s.lock(path,across,.055*t/1.6,shade(),()=>[[3,1]],Math.floor(r()*40)/7)
    }
  }
  // Locks that hang free: a beard, or long hair under the throat and on the forelegs.
  for(const [x,y,z,l,w,n,bone] of spec.beard||[])for(let i=0;i<(detail?n:Math.ceil(n/3));i++){
    const a=r()*TAU,d=Math.sqrt(r()),q=[x+Math.cos(a)*d*w*.7,y+.02*t*r(),z+Math.sin(a)*d*w],k=l*(.65+.45*r())*(1-d*.45),yaw=r()*TAU
    const path=Array.from({length:5},(_,j)=>{const e=j/4;return [q[0]*(1-.35*e),q[1]-k*e,q[2]-.12*k*e*e]})
    s.lock(path,path.map(()=>[Math.cos(yaw),0,Math.sin(yaw)]),(detail?.06:.1)*t/1.5,shade(),()=>[[bone,1]],Math.floor(r()*40)/7)
  }
  // The tail hangs from two bones, or goes its own `way`: angles above straight back, in degrees, evenly spread along it.
  const tailHold=q=>{const k=smooth((q-.3)/.25);return [[a1,1-k],[a2,k]].filter(w=>w[1]>.004)},course=q=>{
    if(!ways)return [ty-tl*q,tz-tl*(.02+.16*Math.sin(Math.min(1,q*1.6)*1.5))]
    const u=clamp(q)*40,k=Math.min(39,Math.floor(u));return [lerp(way[k][0],way[k+1][0],u-k),lerp(way[k][1],way[k+1][1],u-k)]
  }
  if(spec.tail.hair||spec.tail.tuft){
    const flow=spec.tail.hair,start=flow?0:.7,rows=spec.tail.rows.filter(q=>!flow||q[0]<.35),n=Math.round((flow?34:12)*(detail?1:.5)),hue=flow?maneColor:rgb(c.tuft||c.patch||c.main)
    s.tube(rows.map(([q,w],i)=>{const [y,z]=course(q),k=flow?w*.6*(i===rows.length-1?.2:1):q>.8?.004:w;return [z,y,k,k,k]}),10,8,(p,q)=>flow?hue.map(o=>o*.8):blend(main,hue,smooth((q-.7)/.1)),(p,q)=>tailHold(q*rows.at(-1)[0]).map(([b,w])=>[s.bones[b],w]),0,.92,{kind:K.fur,param:0,plain:true})
    for(let i=0;i<n;i++){
      const from=start+(flow?.24*r():.1*r()),l=(1-from)*(.72+.32*r()),yaw=r()*TAU,out=(flow?.05+.05*r():.02)*t/1.6,k=.78+.42*r()
      const path=Array.from({length:7},(_,j)=>{const e=j/6,q=from+l*e,[y,z]=course(q),b=out*Math.sin(Math.PI*(.12+e*.72));return [Math.cos(yaw)*b,y,z+Math.sin(yaw)*b]})
      s.lock(path,path.map(()=>[-Math.sin(yaw+.4),0,Math.cos(yaw+.4)]),(flow?.085:.05)*t/1.6,hue.map(o=>o*k),e=>tailHold(from+l*e),Math.floor(r()*40)/7)
    }
  }else{
    // Rings, a tip in its own color, and fur that stands off all around.
    const rings=c.rings,end=c.end,hue=c.tail?rgb(c.tail):main,fluff=spec.tail.fur||0
    const paint=(p,q,j,n)=>{
      let col=ways||fluff?blend(hue,under,c.tailUnder?smooth((-n[1]-20)/60)*c.tailUnder:0):blend(hue,under,n[2]>0||n[1]<-60?.8:0)
      if(rings)col=blend(col,rgb(rings[1]),smooth((Math.sin(TAU*(q*rings[0]-.1))-.1)/.3+.5))
      return end?blend(col,rgb(end[1]),smooth((q-end[0])/.05+.5)):col
    }
    s.tube(spec.tail.rows.map(([q,w])=>{const [y,z]=course(q);return [z,y,w,w,w]}),detail?26:14,detail?12:8,paint,(p,q)=>tailHold(q).map(([b,w])=>[s.bones[b],w]),0,1,fluff?{kind:K.fur,plain:true,hair:(p,q)=>fluff*Math.sin(Math.PI*clamp(q*.9+.1))**.6,shells:detail?4:0}:{})
  }
  if(spec.udder){const [z,y,q]=spec.udder;for(const a of [-1,1])for(const b of [-1,1])s.ball(a*q*.42,y-q*.72,z+b*q*.42,q*.19,'#cf9a8e',pelvis,0,6)}
  return animated()

  function animated(){
    const leg=rig.leg,g=grazing(spec),wild=(v.phase||0)*9.7+r()*40
    let turn=r(),last=v.odo||0,eat=0,before=null
    return s.finish(material,time=>{
      const speed=v.speed||0,go=clamp(Math.abs(speed)/(.35*Math.sqrt(leg))),k=strideAt(speed,leg),dt=before===null?0:clamp(time-before,0,.1)
      before=time
      turn=(turn+((v.odo||0)-last)/k.long+9)%1;last=v.odo||0
      // Standing still they graze for a while, then lift the head and look around.
      const calm=Math.sin(time*.19+wild)+.45*Math.sin(time*.47+wild*2),want=go>.05||v.ridden||v.alerted?0:v.sleeping?.76:v.mode==='graze'?1:smooth(calm*1.6+.55)
      if(v.alerted)eat=0
      eat+=clamp(want-eat,-dt*.8,dt*.55)
      const down=smooth(eat),beat=TAU*turn,rock=k.run*go,now=moment(rig,speed,turn,go)
      root.position.y=back[1]+now.y+(1-go)*.004*Math.sin(time*1.7+wild)
      root.rotation.x=now.pitch;root.rotation.z=go*(1-k.run)*.014*Math.sin(beat);pelvis.rotation.x=now.spine
      now.legs.forEach(({turns},i)=>{let up=now.pitch+(i<2?now.spine:0);turns.forEach((a,j)=>{legs[i][j].rotation.x=a-up;up=a})})
      const look=(1-go)*(1-down)*.45*Math.sin(time*.31+wild)*smooth(Math.sin(time*.23+wild*3)*3)
      // The head nods once for each front foot and stays level while the body rocks.
      neck.rotation.set(g[0]*down+rock*(.3-.1*Math.sin(beat+.5))+go*(1-k.run)*.05*Math.cos(2*beat+.8)-now.pitch*.6,look*.6,0)
      mid.rotation.set(g[1]*down+rock*.12,look*.6,0)
      head.rotation.set(g[2]*down-rock*.3+(1-go)*down*.05*Math.sin(time*5.2)-go*.03*Math.cos(2*beat),look*.3,0)
      t1.rotation.set(v.flag?2.25:rock*.75+go*.1,0,.16*Math.sin(time*1.9+wild)*(1-rock));t2.rotation.set(rock*.35,0,.3*Math.sin(time*1.9+wild-.9)+.25*Math.max(0,Math.sin(time*.7+wild))**8*Math.sin(time*9))
      for(const e of ears)e.bone.rotation.set(-rock*.6-.25*Math.max(0,Math.sin(time*.83+wild+e.side*1.3))**12,e.side*.35*Math.sin(time*.37+wild+e.side),0)
    },size,geometry)
  }
}
