import {Bone,Group,Skeleton,SkinnedMesh,Sphere,Vector3} from 'three'
import {K} from './mesh.js'
import {TAU,clamp,lerp} from './math.js'
import {Skin,blend,denser,field,rgb,smooth} from './skin.js'

// The bald eagle, the bird of this world. Every feather one can tell apart is there: scales on the breast, rows on the
// folded wing, seven fingers at the tip. All in metres, z is ahead. A full-grown eagle stands .78 tall and spreads 2.2.
const add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const flat=(d,n)=>unit(add(d,n,-dot(d,n)))
const dark=rgb('#33251c'),brown=rgb('#463021'),warm=rgb('#65452c'),quill=rgb('#241a15')
const white=rgb('#f3f0e7'),shade=rgb('#d5cfc0'),beak=rgb('#efa920'),cere=rgb('#f2c23c'),horn=rgb('#c98d2e')
const noise=field(11)
// How wide a feather is from its root to its tip.
const cuts={
  round:[[0,.45],[.3,.95],[.62,1],[.86,.72],[1,.2]],
  lance:[[0,.6],[.25,1],[.55,.8],[.82,.4],[1,.04]],
  long:[[0,.35],[.15,.85],[.6,1],[.9,.8],[1,.3]],
  finger:[[0,.4],[.15,1],[.46,1],[.6,.62],[.88,.5],[1,.12]]
}
// One feather from `at` along `way`, seen from the side `up`. `bend` curves its end away from that side.
// Coordinates run -1 to 1 across and 0 to 1 along; a parameter below -30 asks the shader for a pale rim.
function plume(skin,at,way,up,long,wide,color,hold,{cut='round',bend=.1,lift=.05,roll=0,rim=true,bow=.12}={}){
  const b=skin.b,rows=cuts[cut],base=b.pos.length/3,d=flat(way,up)
  let a=cross(up,d);a=unit(add(a,up,roll));const n=unit(cross(d,a))
  rows.forEach(([t,w],i)=>{
    const p=add(add(at,d,t*long),n,long*(lift*t-bend*t*t)),h=hold(t,p),tilt=lift-2*bend*t
    for(const e of [-1,0,1]){
      const q=add(add(p,a,e*w*wide/2),n,e?-bow*w*wide*.5:0)
      b.pos.push(...q);b.norm.push(...unit(add(add(n,a,e*.42),d,-tilt)).map(v=>Math.round(v*127)))
      b.data.push(...color.map(v=>Math.round(clamp(v,0,255))),K.feather);b.uv.push(e,t);b.style.push(rim?-32-long*22:-1.5-long*22)
      for(let k=0;k<4;k++){skin.index.push(h[k]?.[0].userData.id||0);skin.weight.push(Math.round((h[k]?.[1]||0)*255))}
    }
    if(i)for(let e=0;e<2;e++){const o=base+(i-1)*3+e;b.indices.push(o,o+3,o+1,o+1,o+3,o+4)}
  })
}
const vary=(c,p,k=.16)=>{const f=1-k/2+k*noise(p[0]*63,p[1]*63,p[2]*63);return c.map(v=>v*f)}

// The trunk is a rounded tube along rows of [z, y, half width, back, belly]. `on(t, a)` is a point of its skin; a: 0 back, half a turn belly.
function trunkOf(rows){
  const line=denser(rows,41)
  const on=(t,a)=>{
    const f=clamp(t)*40,i=Math.min(39,Math.floor(f)),r=line[i].map((v,k)=>lerp(v,line[i+1][k],f-i)),p=line[Math.max(0,i-1)],q=line[Math.min(40,i+2)]
    const along=unit([0,q[1]-p[1],q[0]-p[0]]),back=[0,along[2],-along[1]],c=Math.cos(a),s=Math.sin(a),h=c>0?r[3]:r[4]
    const n=unit([s/r[2],back[1]*c/h,back[2]*c/h])
    return {p:[s*r[2],r[1]+back[1]*c*h,r[0]+back[2]*c*h],n,along,round:Math.PI*(r[2]+(r[3]+r[4])/2)}
  }
  // The way down the skin, for feathers that lie flat on a swelling breast.
  const fall=(t,a)=>unit(add(on(t-.09,a).p,on(t,a).p,-1))
  return {on,fall,line}
}
function headOf(skin,[y0,z0],bone,big=1){
  const at=(x,y,z)=>[x*big,y0+y*big,z0+z*big],only=()=>[[bone,1]]
  // Skull: flat on top, deep at the back.
  const skull=[[-.066,-.016,.012,.012,.014],[-.056,-.008,.038,.034,.044],[-.03,.002,.05,.045,.055],[.0,.006,.0495,.044,.05],[.026,.005,.042,.038,.043],[.046,.001,.032,.029,.035],[.06,-.003,.025,.0235,.028]]
  skin.tube(skull.map(([z,y,w,u,d])=>{const k=big*lerp(.88,1,smooth((z-.0)/.03));return [z0+z*big,y0+y*big,w*k,u*k,d*k]}),16,18,(q,t,j,n)=>{
    // Bare gray-yellow skin between the eye and the bill.
    const lore=smooth(((q[2]-z0)/big-.03)/.018)*smooth((.014-(q[1]-y0)/big)/.012)*smooth(((q[1]-y0)/big+.024)/.012)
    return blend(vary(n[1]<-40?shade:white,q,.07),rgb('#b9ae86'),lore*.75)
  },only,0,.86,{kind:0})
  // The bill is nearly as long as the head and deep, and its hook hangs far below the edge.
  const upper=[[.046,.002,.0245,.0235,.0205],[.06,.0035,.0228,.0245,.02],[.076,.0035,.02,.0238,.019],[.092,-.0005,.0162,.0215,.0175],[.105,-.0095,.012,.018,.0145],[.1125,-.0235,.0078,.013,.0105],[.1138,-.0365,.0042,.008,.006],[.1115,-.047,.001,.002,.0015]]
  skin.tube(upper.map(([z,y,w,u,d])=>[z0+(.046+(z-.046)*.87)*big,y0+y*big,w*big,u*big,d*big]),18,14,(q,t)=>blend(blend(cere,beak,smooth((t-.2)/.12)),horn,smooth((t-.72)/.28)*.7).map(v=>v*(.95+.06*noise(q[0]*200,q[1]*200,q[2]*90))),only,0,.9,{kind:K.glass,plain:true})
  const lower=[[.042,-.0185,.0205,.008,.011],[.06,-.019,.0182,.008,.0105],[.077,-.0195,.0142,.007,.009],[.091,-.0195,.0085,.005,.006],[.098,-.019,.002,.0015,.0015]]
  skin.tube(lower.map(([z,y,w,u,d])=>[z0+(.042+(z-.042)*.85)*big,y0+y*big,w*big,u*big,d*big]),10,10,()=>blend(beak,horn,.25),only,0,.95,{kind:K.glass,plain:true})
  for(const o of [-1,1]){
    // The corner of the mouth runs back under the eye.
    skin.rod([[...at(o*.0212,-.0128,.058),.0018*big],[...at(o*.0268,-.0148,.049),.0026*big],[...at(o*.0345,-.0182,.034),.0026*big],[...at(o*.0415,-.021,.02),.0008]],'#e3b03c',bone,6)
    skin.ball(...at(o*.0206,.0095,.0615),.0034,'#4a3514',bone,0,6)
    // A pale eye under a heavy brow: that is what makes it look stern.
    skin.ball(...at(o*.0366,.0095,.026),.0104*big,'#6b604a',bone,0,10)
    skin.ball(...at(o*.0388,.0092,.0272),.0106*big,'#ffe27a',bone,0,12)
    skin.ball(...at(o*.0454,.0094,.0296),.0052*big,'#0b0908',bone,K.glass,10)
    skin.ball(...at(o*.0498,.0118,.0312),.0011*big,'#ffffff',bone,0,6)
    const ridge=[[.056,.0125,.0225,.003],[.044,.0168,.032,.0075],[.028,.0195,.0408,.0098],[.008,.0205,.0435,.008],[-.014,.018,.043,.002]]
    skin.grid(denser(ridge,10).map(([z,y,x,r])=>Array.from({length:8},(_,j)=>{const a=TAU*j/8;return at(o*(x+Math.cos(a)*r*1.1),y+Math.sin(a)*r*.6,z)})),(q,t,j,n)=>vary(n[1]<-20?rgb('#8d8570'):white,q,.05),only,{kind:0})
  }
  // Fine feathers over the crown, the cheeks and down the nape, each row longer than the one before.
  const line=denser(skull,24),spot=(t,a)=>{
    const f=t*23,i=Math.min(22,Math.floor(f)),r=line[i].map((v,k)=>lerp(v,line[i+1][k],f-i)),c=Math.cos(a),s=Math.sin(a),h=c>0?r[3]:r[4]
    return {p:at(s*r[2],r[1]+c*h,r[0]),n:unit([s/r[2],c/h,t<.3?-(.3-t)*60:0])}
  }
  for(let i=0;i<20;i++){
    const t=.9-i*.0435,n=Math.round(13+Math.min(i,14)*.8)
    for(let j=0;j<n;j++){
      const a=TAU*(j+(i%2)/2)/n,{p,n:u}=spot(t,a),y=(p[1]-y0)/big,z=(p[2]-z0)/big
      if(z>.012&&y<.0215&&y>-.012||z>.036&&y<.013&&y>-.026)continue   // eye and bill stay free
      const next=spot(Math.max(0,t-.16),a).p,way=lerpAll(unit(add(next,p,-1)),[u[0]*.12,-1,-.12],.9*smooth((.62-t)/.34)+.08)
      plume(skin,add(p,u,-.0015),way,u,(.02+.0024*Math.min(i,14))*big,(.0125+.0004*i)*big,vary(blend(white,shade,.5*noise(i,j,7)),p,.07),only,{cut:'lance',lift:.12,bend:.1,rim:false,roll:.08*((j%3)-1)})
    }
  }
}
// Feathers in rows on the trunk. White hackles fall over the brown in a ragged line.
function coatOf(skin,{on,fall},hold,{white:from,rows,skip=()=>false}){
  for(let i=0;i<rows;i++){
    const t=lerp(.05,.985,i/(rows-1)),light=t>from,ring=on(t,0),wide=light?lerp(.024,.017,(t-from)/(1-from)):lerp(.046,.036,t)
    const n=Math.max(6,Math.round(ring.round/(wide*.74)))
    for(let j=0;j<n;j++){
      const a=TAU*(j+(i%2)/2)/n,{p,n:u}=on(t,a);if(skip(p,u,t,a))continue
      const roll=.16*(noise(i*3.1,j*1.7,2)-.5),front=smooth(.5-Math.cos(a)*.8),drop=fall(t,a),r=noise(j*2.3,i*1.9,5)
      if(light)plume(skin,add(p,u,-.004),drop,u,.062+.03*r,wide*1.15,vary(blend(white,shade,.55*(1-t)/(1-from)+.25*r),p,.08),hold,{cut:'lance',lift:.09,bend:.08,rim:false,roll})
      else plume(skin,add(p,u,-.005),drop,u,lerp(.092,.078,t)*(.9+.25*r),wide,vary(blend(brown,warm,front*(.25+.75*r)),p,.2),hold,{lift:.1,bend:.13,roll})
    }
  }
}
const skinOf=(skin,line,cut,hold)=>skin.tube(line.filter((_,i)=>i%4===0).map(([z,y,w,u,d])=>[z,y,w*.8,u*.8,d*.8]),24,20,(q,t)=>t>cut?shade:dark,hold,0,.98,{kind:0})
function feetOf(skin,bone,places,curl){
  for(const [x,top,ground] of places){
    // Scaly yellow legs as thick as a thumb, and claws longer than the toes are high.
    skin.rod([[...top,.017],[...lerpAll(top,ground,.5),.0125],[...add(ground,[0,.02,0]),.0145]],'#e8a925',bone,9)
    const o=Math.sign(x),from=add(ground,[0,.017,0])
    for(const [a,l] of [[-.55,.062],[0,.074],[.55,.062],[Math.PI-.15*o,.044]]){
      const s=Math.sin(a+o*.12),c=Math.cos(a+o*.12),q=(r,y,w)=>[from[0]+s*r,from[1]+y,from[2]+c*r,w]
      skin.rod([q(0,0,.0115),q(l*.35,.007,.0102),q(l*.6,.002,.0088),q(l*.8,.003-curl*.005,.0098),q(l,-.004-curl*.013,.0068)],'#edb12c',bone,8,'#d79a22')
      skin.rod([q(l*.95,-.001-curl*.011,.006),q(l+.014,.004-curl*.014,.0056),q(l+.029,-.004-curl*.02,.0038),q(l+.034,-.022-curl*.026,.0005)],'#1d1815',bone,7,'#0c0a09')
      for(let k=1;k<5;k++)skin.ball(...q(l*k*.19,.0085-curl*k*.0015,0).slice(0,3),.0048,'#f3c14a',bone,0,5)
    }
  }
}
const lerpAll=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))

function perched(){
  const skin=new Skin(),root=skin.bone(null,0,.3,-.03),neck=skin.bone(root,0,.575,.03),head=skin.bone(neck,0,.7,.055),tail=skin.bone(root,0,.24,-.11),wings=[-1,1].map(o=>skin.bone(root,o*.1,.53,.03))
  const rows=[[-.14,.19,.03,.026,.03],[-.105,.235,.075,.05,.07],[-.055,.31,.116,.082,.112],[-.012,.4,.138,.098,.138],[.012,.485,.138,.098,.134],[.022,.555,.116,.088,.112],[.03,.612,.092,.077,.094],[.042,.66,.073,.066,.076],[.056,.7,.056,.052,.058]]
  const trunk=trunkOf(rows)
  const hold=(t,p)=>{const a=smooth((p[1]-.52)/.09),b=smooth((p[1]-.645)/.06);return [[root,1-a],[neck,a*(1-b)],[head,a*b]].sort((x,y)=>y[1]-x[1])}
  skinOf(skin,trunk.line,.74,p=>hold(0,p))
  // Trousers of feathers to the ankle.
  for(const o of [-1,1]){
    const leg=trunkOf([[.022,.075,.021,.021,.023],[.027,.12,.036,.038,.04],[.022,.185,.056,.058,.062],[-.002,.27,.052,.05,.06]])
    const move=e=>({...e,p:[e.p[0]+o*.056,e.p[1],e.p[2]]})
    skin.tube(leg.line.filter((_,i)=>i%5===0),10,12,()=>dark,()=>[[root,1]],o*.056)
    for(let i=0;i<8;i++){const n=11;for(let j=0;j<n;j++){const {p,n:u,along}=move(leg.on(.02+i*.125,TAU*(j+(i%2)/2)/n));plume(skin,p,along.map(v=>-v),u,.056,.03,vary(blend(brown,warm,.55*noise(i,j,1)),p,.2),()=>[[root,1]],{lift:.08,bend:.12})}}
  }
  coatOf(skin,trunk,hold,{white:.7,rows:22,skip:(p,u,t)=>t<.66&&Math.abs(u[0])>.62&&u[2]<.35})
  headOf(skin,[.722,.074],head,1.16)
  feetOf(skin,root,[[-.056,[-.056,.095,.026],[-.06,0,.034]],[.056,[.056,.095,.026],[.06,0,.034]]],1)
  // White tail, closed: a stack of long feathers, with short ones over the root.
  const down=unit([0,-.9,-.43]),behind=unit([0,.43,-.9])
  for(let i=0;i<9;i++){const u=(i-4)/4,k=4-Math.abs(i-4);plume(skin,[u*.022,.235,-.125-.0026*k],unit(add(down,[u*.13,0,0])),add(behind,[u*.25,0,0]),.29-.012*Math.abs(u),.056,vary(white,[u,1,2],.06),()=>[[tail,1]],{cut:'long',lift:.015,bend:.02,rim:false})}
  for(let i=0;i<14;i++){const u=(i%7-3)/3,r=i>6?1:0;plume(skin,[u*.045,.27-r*.03,-.105-.004*r],unit(add(down,[u*.22,0,0])),r?behind:unit([u*.5,.2,-1]),.1,.045,vary(i%3?white:shade,[u,r,4],.1),()=>[[tail,1]],{lift:.03,rim:false})}
  for(let i=0;i<10;i++){const u=(i%5-2)/2;plume(skin,[u*.04,.225-.03*(i>4),-.075-.02*(i>4)],down,unit([u*.4,-.3,1]),.1,.045,vary(white,[u,i,4],.1),()=>[[tail,1]],{rim:false})}
  // The folded wing is a shell along the side. u: shoulder to tip, v: its front edge to the edge on the back.
  const spine=denser([[.098,.575,.045,.02],[.136,.52,.042,.075],[.148,.42,.018,.106],[.122,.3,-.028,.1],[.092,.19,-.085,.076],[.06,.08,-.14,.045],[.045,.0,-.178,.022]],33)
  const shell=(o,u,v)=>{
    const f=clamp(u)*32,i=Math.min(31,Math.floor(f)),r=spine[i].map((x,k)=>lerp(x,spine[i+1][k],f-i)),p=spine[Math.max(0,i-1)],q=spine[Math.min(32,i+2)]
    const along=unit([o*(q[0]-p[0]),q[1]-p[1],q[2]-p[2]]),out=flat([o,.12,-.1],along),fore=unit(cross(out,along)),front=fore[2]>0?fore:fore.map(k=>-k)
    const a=lerp(1.25,-1.32,v),R=r[3],n=add(front.map(k=>k*Math.sin(a)),out,Math.cos(a))
    return {p:add([o*(r[0]-R*.66),r[1],r[2]],n,R*.98),n:unit(n),along,front}
  }
  wings.forEach((bone,k)=>{
    const o=k?1:-1,w=()=>[[bone,1]]
    skin.grid(Array.from({length:12},(_,i)=>Array.from({length:9},(_,j)=>{const e=shell(o,i/11,j/8);return add(e.p,e.n,-.007)})),()=>quill,w,{closed:false,inside:o<0})
    const lay=(u,v,long,wide,color,more={})=>{const e=shell(o,u,v);plume(skin,add(e.p,e.n,more.up||0),add(e.along,e.front,more.turn||0),e.n,long,wide,vary(color,e.p,.2),w,more)}
    // From the tip up, so that each row covers the roots of the one below.
    for(let i=0;i<7;i++)lay(.5+.035*i,.2+.05*i,.36-.026*i,.05,quill,{cut:'long',bend:.015,lift:.0,up:-.002+.0016*i,turn:-.05})
    for(let i=0;i<9;i++)lay(.47,.16+.083*i,.215-.004*i,.05,blend(quill,dark,.4),{cut:'long',bend:.03,lift:.012,up:.003+.0008*i,turn:.05-.02*i})
    for(let i=0;i<8;i++)lay(.4,.84-.095*i,.125,.052,blend(dark,brown,.3),{bend:.06,lift:.03,up:.008,roll:-.06*o})
    for(let i=0;i<9;i++)lay(.31,.92-.1*i,.1,.047,blend(dark,brown,.55),{bend:.08,lift:.05,up:.008})
    for(let r=0;r<8;r++)for(let i=0;i<10;i++)lay(.265-.037*r,.97-.1*(i+(r%2)/2),.075-.004*r,.04-.0012*r,blend(brown,warm,.25+.5*noise(r*2.1,i*1.7,3)),{bend:.12,lift:.08,up:.006})
  })
  return {skin,bones:[root,neck,head,tail,...wings]}
}

// Along the open wing: distance from the shoulder, front edge, thickness.
const edge=denser([[0,.09,.034],[.12,.135,.034],[.27,.16,.03],[.42,.185,.026],[.52,.185,.02],[.66,.145,.014],[.78,.095,.007]],27)
const span=[.085,.035,.06]
const frontAt=x=>{const f=clamp(x/.78)*26,i=Math.min(25,Math.floor(f));return edge[i].map((v,k)=>lerp(v,edge[i+1][k],f-i))}
function flying(){
  const skin=new Skin(),root=skin.bone(null,0,0,0),neck=skin.bone(root,0,.01,.19),head=skin.bone(neck,0,.02,.3),tail=skin.bone(root,0,.0,-.24),bones=[root,neck,head,tail]
  const rows=[[-.31,-.002,.03,.022,.024],[-.22,0,.068,.05,.056],[-.08,0,.1,.08,.092],[.06,0,.108,.084,.098],[.16,.006,.093,.074,.082],[.225,.012,.077,.064,.07],[.275,.018,.06,.053,.057],[.315,.022,.045,.04,.044]]
  const trunk=trunkOf(rows)
  const hold=(t,p)=>{const a=smooth((p[2]-.14)/.09),b=smooth((p[2]-.25)/.06);return [[root,1-a],[neck,a*(1-b)],[head,a*b]].sort((x,y)=>y[1]-x[1])}
  skinOf(skin,trunk.line,.74,p=>hold(0,p))
  coatOf(skin,trunk,hold,{white:.7,rows:20})
  headOf(skin,[.026,.335],head,1.12)
  // The tail is a white fan of twelve feathers.
  for(let i=0;i<12;i++){
    const u=(i-5.5)/5.5,a=u*.56,k=.004*(1-Math.abs(u));plume(skin,[u*.034,k,-.275+.012*Math.abs(u)],[Math.sin(a),0,-Math.cos(a)],[u*.12,1,0],.285-.02*u*u,.068,vary(white,[u*9,2,1],.07),()=>[[tail,1]],{cut:'long',lift:0,bend:.03,rim:false,roll:.05})
  }
  for(let i=0;i<18;i++){const u=(i%9-4)/4,under=i>8;plume(skin,[u*.04,under?-.02:.02,-.235],[u*.5,0,-1],[u*.3,under?-1:1,0],.12,.045,vary(white,[u,i,1],.1),()=>[[tail,1]],{rim:false,lift:0})}
  // Feet lie drawn up under the tail.
  for(const o of [-1,1]){
    skin.rod([[o*.045,-.06,-.12,.03],[o*.044,-.068,-.19,.017],[o*.042,-.062,-.23,.0125]],'#46301f',root,8,'#e8a925')
    for(const a of [-.3,0,.3]){const x=o*.042+a*.05;skin.rod([[x,-.06,-.235,.011],[x+a*.02,-.066,-.265,.0095],[x+a*.03,-.076,-.283,.007]],'#edb12c',root,6);skin.rod([[x+a*.03,-.076,-.283,.005],[x+a*.03,-.09,-.292,.0035],[x+a*.03,-.1,-.284,.0005]],'#171310',root,5)}
  }
  for(const o of [-1,1]){
    const at=(x,y,z)=>[o*(span[0]+x),span[1]+y,span[2]+z-.06]
    const inner=skin.bone(root,...at(0,0,0)),outer=skin.bone(inner,...at(.45,0,.1)),tips=skin.bone(outer,...at(.82,0,.06));bones.push(inner,outer,tips)
    const share=x=>{const b=smooth((x-.38)/.14);return [[inner,1-b],[outer,b]].sort((p,q)=>q[1]-p[1])}
    // The arm: thick in front, thin behind.
    const M=10,arm=Array.from({length:20},(_,i)=>{const x=i/19*.78,[,f,h]=frontAt(x),c=lerp(.2,.09,i/19);return Array.from({length:M*2},(_,j)=>{
      const top=j<M,v=top?j/(M-1):1-(j-M)/(M-1),y=h*(1.5*Math.sqrt(v)*(1-v)*1.35);return at(x,top?y+.012:-y*.12+.006,f-v*c)})})
    skin.grid(arm,(q,t,j)=>j<.5?brown:dark,q=>share(Math.abs(q[0])-span[0]),{inside:o>0})
    const lay=(x,y,z,a,long,wide,color,up,more={})=>{
      const keep=more.hold||(()=>share(x)),p=at(x,y,z);plume(skin,p,[o*Math.cos(a),0,-Math.sin(a)],[0,up,0],long,wide,vary(color,p,.18),keep,{bend:.03,lift:0,...more})
    }
    // Flight feathers: the outer ones are the fingers, bent up by the air they rest on.
    for(let i=0;i<15;i++){const t=i/14,x=lerp(.0,.45,t);lay(x,.004+.001*(i%2),frontAt(x)[1]-lerp(.12,.09,t),lerp(1.68,1.5,t),lerp(.31,.33,t),.058,quill,1,{cut:'long',roll:-.05*o,bend:.05,rim:false})}
    for(let i=0;i<10;i++){
      const t=i/9,x=lerp(.47,.765,t),a=lerp(1.44,.12,t**.92),long=[.3,.315,.335,.36,.385,.405,.41,.4,.375,.33][i],far=i>2
      lay(x,.004+.0012*i,frontAt(x)[1]-lerp(.085,.012,t),a,long,far?.054:.058,quill,1,{cut:far?'finger':'long',bend:-.12*t-.02,roll:-.05*o,rim:false,
        hold:k=>{const b=smooth((k-.3)/.45)*smooth(i/3);return [[outer,1-b],[tips,b]].sort((p,q)=>q[1]-p[1])}})
    }
    // Coverts, above and below, in rows toward the front edge.
    for(const up of [1,-1])for(const [r,back,long,wide,count] of [[0,.105,.14,.05,17],[1,.075,.1,.044,20],[2,.05,.075,.04,22],[3,.03,.06,.036,24],[4,.012,.05,.034,25],[5,-.006,.045,.034,25]]){
      for(let i=0;i<count;i++){
        const t=(i+(r%2)/2)/count,x=t*.75,[,f,h]=frontAt(x),turn=lerp(1.66,1.02,smooth((x-.35)/.4)),narrow=lerp(1,.6,smooth((x-.4)/.4))
        const c=up>0?blend(dark,blend(brown,warm,.6),r/6*(.5+.8*noise(i*1.3,r,o))):blend(quill,brown,.12+.09*r)
        lay(x,up>0?.02+.0042*r+h*.45*Math.min(1,r/2):-.006-.003*r,f-back*narrow-.004,turn,long*narrow,wide*lerp(1,.8,t),c,up,{lift:.02,bend:.07})
      }
    }
  }
  return {skin,bones}
}

const made={}
function kindOf(name){
  if(!made[name]){
    const {skin,bones}=name==='air'?flying():perched(),mesh=skin.finish(null,null,1.1)
    made[name]={geometry:mesh.geometry,all:skin.bones.map(b=>({at:b.position.clone(),up:b.parent?.isBone?b.parent.userData.id:-1})),main:bones.map(b=>b.userData.id)}
  }
  const {geometry,all,main}=made[name]
  return {geometry,all,main}
}
function body(name,mat){
  const {geometry,all,main}=kindOf(name),bones=all.map(b=>{const o=new Bone();o.position.copy(b.at);return o}),mesh=new SkinnedMesh(geometry,mat)
  all.forEach((b,i)=>{if(b.up>=0)bones[b.up].add(bones[i])})
  mesh.add(bones[0]);mesh.updateMatrixWorld(true);mesh.bind(new Skeleton(bones));mesh.boundingSphere=new Sphere(new Vector3(0,.3,0),1.5)
  return {mesh,bones:main.map(i=>bones[i])}
}
// An eagle that sits and watches.
export class PerchedEagle extends Group{
  constructor(mat){super();const b=body('rest',mat);this.add(b.mesh);[this.root,this.neck,this.head,this.tail,...this.wings]=b.bones}
  // Eagles hold still, then turn the head at once. `alert` draws the neck up.
  watch(t,seed=0,alert=0){
    const at=t*.42+seed,step=Math.floor(at),k=smooth((at-step)*5),turn=n=>(noise(n*1.7,seed,3)-.5)*2.3,look=lerp(turn(step-1),turn(step),k),nod=(noise(step*2.3,seed,8)-.5)*.3
    this.neck.rotation.set(-.08*alert,look*.35,0);this.head.rotation.set(nod*(1-alert)+.02*Math.sin(t*1.3),look*.75,(noise(step*3.1,seed,1)-.5)*.22)
    this.root.scale.z=1+.012*Math.sin(t*1.7+seed);this.tail.rotation.x=.05*Math.max(0,Math.sin(t*.31+seed))**12
    this.wings.forEach((w,i)=>{w.rotation.z=(i?1:-1)*(.02*alert+.012*Math.max(0,Math.sin(t*.23+seed))**20*6)})
  }
}
// An eagle in the air. It carries itself on flat wings and beats them slowly and deep only when it must.
export class FlyingEagle extends Group{
  constructor(mat){super();const b=body('air',mat);this.pose={};this.add(b.mesh);[this.root,this.neck,this.head,this.tail,...this.arms]=b.bones}
  fly(t,phase,{hard=false,brake=0,soar=false}={}){
    const p=this.pose,at=((t/8.5+phase*.37)%1+1)%1,power=hard?1:soar?smooth((at-.86)*12)*smooth((1-at)*12)*.6:smooth(at*12)*smooth((.45-at)*9)
    const w=(t*(hard?2.9:2.4)+phase)*TAU,up=Math.sin(w),late=Math.sin(w-.8),last=Math.sin(w-1.5),rise=Math.max(0,Math.cos(w-.3)),calm=1-power,air=.02*Math.sin(t*1.9+phase*5)
    for(let i=0;i<2;i++){
      const o=i?1:-1,[arm,hand,tips]=this.arms.slice(i*3,i*3+3)
      arm.rotation.set(-power*.12*Math.cos(w)-brake*.5,-o*power*.1*rise,o*(calm*(.05+air*o)+power*(.12+.5*up)))
      hand.rotation.set(-power*.1*Math.cos(w-.5),o*power*.36*rise,o*(calm*(.03-air)+power*(late*.36-.05)))
      tips.rotation.set(0,0,o*(calm*(.13+.03*Math.sin(t*5.3+phase+i))-power*.4*last*.7))
    }
    this.head.rotation.set(brake*.45,.35*Math.sin(t*.37+phase*4)*calm,0);this.neck.rotation.x=.1*brake
    this.tail.rotation.set(brake*.7+.05*Math.sin(t*.9),0,.18*Math.sin(t*.6+phase));this.tail.scale.set(1+brake*.5,1,1)
    p.lift=-Math.cos(w)*power*.05;p.pitch=-.6*brake
    return p
  }
}
// A gray dead limb on a stump, the kind of place an eagle picks.
export function snag(f,high=1.6){
  const bark={color:'#8d8478',k:K.bark,p:0},limb=(a,b,r,r2)=>f.tube(a,b,r,bark,8,r2)
  limb([0,0,0],[.03,high*.62,-.02],.12,.085);limb([.03,high*.62,-.02],[-.05,high-.06,.0],.085,.05)
  limb([-.5,high-.12,.02],[-.05,high-.05,.0],.022,.043);limb([-.05,high-.05,.0],[.42,high-.043,.0],.043,.036);limb([.42,high-.043,.0],[.8,high+.12,-.05],.036,.012)
  limb([-.5,high-.12,.02],[-.72,high+.04,.1],.022,.006);limb([.5,high-.02,-.01],[.62,high-.2,.12],.02,.005);limb([.02,high*.45,0],[-.3,high*.62,.2],.035,.008)
}
