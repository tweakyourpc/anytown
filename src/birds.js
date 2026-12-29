import {Bone,Group,Skeleton,SkinnedMesh} from 'three'
import {K} from './mesh.js'
import {TAU,lerp} from './math.js'
import {Skin,blend,denser,field,rgb,smooth} from './skin.js'

// Birds, from the measures and colors of the registry (src/animals.js): one body at rest with folded wings, and one in
// the air whose wings bend at the shoulder and the wrist. z is ahead, the feet of a standing bird are at 0.

// build: how a bird is made. tilt: how upright it stands. wing: its outline. neckOut: neck stretched in flight, or drawn in.
const builds={
  song:{tilt:.55,wing:'round',tail:.24,bill:'cone'},
  dove:{tilt:.3,wing:'point',tail:.3,bill:'thin'},
  crow:{tilt:.32,wing:'finger',tail:.27,bill:'strong'},
  duck:{tilt:.05,wing:'point',tail:.13,bill:'flat',neckOut:1,plump:1.12},
  wader:{tilt:.3,wing:'broad',tail:.14,bill:'spear',slim:.8},
  raptor:{tilt:.95,wing:'finger',tail:.26,bill:'hook'},
  gull:{tilt:.12,wing:'long',tail:.2,bill:'strong'}
}
// Marks by species: which build, and where which color sits.
const marks={
  egret:{build:'wader',feet:'#1d1d1f'},
  heron:{build:'wader',brow:'#22262e',neck:'#a59c98',tips:'#2f3540',head:'#e9e8e4'},
  spoonbill:{build:'wader',neckOut:1,neck:'#f3ddde',head:'#c9cbb8',feet:'#a8646e'},
  stork:{build:'wader',neckOut:1,neck:'#75695f',head:'#5a5048',tips:'#1b1b1e',edge:'#1b1b1e',back:'#f0eee8'},
  flamingo:{build:'wader',neckOut:1,tips:'#1d1a1c',edge:'#1d1a1c',feet:'#da7880',tipBill:'#1c1a1b'},
  parakeet:{build:'song',bill:'hook',tail:.42,belly:'#a8bf8a',face:'#b9bcae',tips:'#3e5f8c'},
  grackle:{build:'crow',tail:.44,sheen:'#2f3a68',eye:'#e6d27a',bill:'strong'},
  robin:{build:'song',head:'#2f2a28',belly:'#e8e0d4',ring:'#efe9dc',bill:'thin'},
  sparrow:{build:'song',belly:'#cbbda6',cap:'#6d5138',streak:'#4d3b2a',throat:'#2c2520'},
  pigeon:{build:'dove',head:'#4c5462',neck:'#4f6f62',bar:'#2b2e35',feet:'#b4524c',rump:'#c9ccd1',eye:'#d8702a'},
  cardinal:{build:'song',mask:'#1d1614',tail:.34,beakThick:1.7},
  crow:{build:'crow',sheen:'#2b3042'},
  goose:{build:'duck',neck:'#17181a',head:'#17181a',cheek:'#f0ece1',belly:'#d9d2c5',rump:'#f0ece1',endTail:'#17181a',slender:1},
  mallard:{build:'duck',head:'#1f5a43',neck:'#1f5a43',collar:'#eeeade',breast:'#5c3426',belly:'#b9b4aa',back:'#7d776c',mirror:'#3d55a0',endTail:'#17181a',feet:'#dc7731'},
  junco:{build:'song',belly:'#e9e6df',endTail:'#e9e6df'},
  osprey:{build:'raptor',belly:'#f1eee6',back:'#4a4238',head:'#f1eee6',brow:'#3b322a',eye:'#e0ae4d',bars:'#4a4238',feet:'#9fa6a8'},
  eagle:{build:'raptor',head:'#f2f0e6',neck:'#f2f0e6',tailColor:'#f2f0e6',feet:'#d99230',eye:'#e0c04d'},
  hawk:{build:'raptor',belly:'#e6d9c4',tailColor:'#a9583a',bars:'#6a4c36',feet:'#d9a040',eye:'#7a4b24'},
  vulture:{build:'raptor',head:'#a8453c',neck:'#2a2320',under:'#8d8a86',small:.8,feet:'#b9a99a',tail:.3},
  gull:{build:'gull',belly:'#f4f3ef',back:'#a9b0b8',tips:'#1c1d20',mirrorTip:'#f4f3ef',tailColor:'#f4f3ef',feet:'#d6b23e',eye:'#d8c04a',tipBill:'#22201e'},
  bluejay:{build:'song',belly:'#dcdde0',tail:.34,brow:'#20242c',collar:'#20242c',bars:'#e9edf2',face:'#dfe2e6',bill:'strong'},
  dove:{build:'dove',tail:.42,endTail:'#e6e0d6',spots:'#3a322c',feet:'#b4524c'},
  pelican:{build:'wader',neckOut:0,neck:'#7a4a34',head:'#e9dcae',bill:'pouch',plump:1.15,feet:'#3b3a3a'}
}
export function birdLook(spec){
  const m=marks[spec.id]||{},b=builds[m.build||(spec.leg>.3?'wader':'song')]
  return {...b,...m}
}
// A path of [z, y, radius] becomes rows for a tube.
const rows=(path,flat=1)=>path.map(([z,y,r,up=1,down=1])=>[z,y,r,r*up*flat,r*down*flat])

function bodyOf(skin,spec,look,bones,air){
  const s=spec.size,plump=look.plump||1,slim=look.slim||1,tilt=air?.02:look.tilt,ca=Math.cos(tilt),sa=Math.sin(tilt)
  const H=air?0:(spec.leg+.112)*s,at=(u,v=0)=>[(u*ca-v*sa)*s,H+(u*sa+v*ca)*s]
  const main=rgb(spec.body),wing=rgb(spec.wingCol||spec.body),belly=rgb(look.belly||spec.body),breast=rgb(look.breast||spec.breast||look.belly||spec.body)
  const neckC=rgb(look.neck||look.head||spec.head||spec.body),headC=rgb(look.head||spec.head||spec.body),back=rgb(look.back||spec.wingCol||spec.body),noise=field(7)
  const p=(z,k=1)=>.93+.14*noise(z[0]*30/s*k,z[1]*30/s,z[2]*30/s)
  const trunk=[[-.27,-.005,.022],[-.21,0,.055],[-.1,.002,.1*plump],[.02,0,.127*plump],[.12,.004,.122*plump],[.2,.022,.095]]
  const long=spec.neck>.15,n=spec.neck,k=.034*(look.build==='wader'?1:1.35)*(look.slender?1.15:1)
  // The neck: short and thick on most, a long S on herons, straight ahead in flight when it is not drawn in.
  let [nz,ny]=at(.2,.022),hz,hy
  const path=trunk.map(([u,v,r])=>[...at(u,v),r*slim*s,1,1.05])
  if(air){
    const out=long?(look.neckOut?n+.08:.13):.1
    hz=nz+out*s;hy=ny+(long&&!look.neckOut?.03:.03)*s
    if(long&&look.neckOut)for(const [t,r] of [[.25,.062],[.5,k],[.8,k]])path.push([nz+out*t*s,ny+.03*t*s,r*s,1,1])
    else path.push([nz+.05*s,ny+.012*s,.085*slim*s,1,1.25])
  }else if(long){
    const top=(n+.09)*s
    hz=nz+(look.build==='duck'?.05:.045)*s;hy=ny+top
    const bend=look.build==='duck'?.01:.055
    for(const [t,o,r] of [[.12,.6,.07],[.3,1,.045],[.52,.1,k],[.75,-.75,k],[.93,-.35,k]])path.push([lerp(nz,hz,t)+bend*o*s,ny+top*t,Math.max(k,r)*s,1,1])
  }else{hz=nz+.045*s*ca;hy=ny+(.105+n)*s;path.push([lerp(nz,hz,.55),lerp(ny,hy,.5),.084*s,1,1])}
  const skull=(look.build==='wader'?.055:look.build==='raptor'?.074:look.build==='duck'?.062:.074)*(look.small||1)
  path.push([hz-.012*s,hy-.012*s,skull*.9*s,1,1])
  const [root,neck,head]=bones,line=rows(path),from=trunk.length-1
  const total=line.length-1,start=from/total
  const holdNeck=(q,t)=>{const a=smooth((t-start+.04)/.12),b=smooth((t-.86)/.12);return [[root,1-a],[neck,a*(1-b)],[head,a*b]]}
  skin.tube(line,air?20:26,14,(q,t,j,nn)=>{
    const low=smooth(-nn[1]/127*1.6+(nn[2]>40?.35:0)),front=smooth((t/start-.62)/.3)
    let c=blend(blend(main,back,smooth(nn[1]/127*2)),blend(belly,breast,front),low)
    if(look.rump&&t<start*.42)c=blend(c,rgb(look.rump),.9)
    c=blend(c,neckC,smooth((t-start-.02)/.1))
    if(look.collar&&Math.abs(t-(long?lerp(start,1,.3):.8))<.028)c=rgb(look.collar)
    if(look.throat&&t>.78&&nn[2]>60)c=rgb(look.throat)
    if(look.streak&&nn[1]>0&&noise(q[0]*160/s,1,q[2]*18/s)>.62)c=blend(c,rgb(look.streak),.7)
    const f=p(q);return c.map(v=>Math.min(255,v*f))
  },holdNeck)
  const S=s*(look.small||1),fit=skull/.074*s
  skin.tube(rows([[hz-.078*fit,hy-.01*fit,.03*fit],[hz-.05*fit,hy+.002*fit,.064*fit],[hz,hy+.006*fit,.076*fit],[hz+.045*fit,hy,.062*fit],[hz+.078*fit,hy-.012*fit,.034*fit]]),12,14,(q,t,j,nn)=>{
    let c=headC
    if(look.cap&&nn[1]>55)c=rgb(look.cap)
    if(look.cheek&&nn[1]<30&&Math.abs(nn[0])>55&&t<.62)c=rgb(look.cheek)
    if(look.face&&t>.45&&nn[1]<70)c=rgb(look.face)
    if(look.brow&&Math.abs((q[1]-hy)/fit-.012-(.5-t)*.03)<.017&&t<.86&&Math.abs(nn[0])>45)c=rgb(look.brow)
    if(look.mask&&t>.66)c=rgb(look.mask)
    const f=p(q);return c.map(v=>Math.min(255,v*f))
  },()=>[[head,1]])
  for(const o of [-1,1]){
    if(look.ring)skin.ball(o*.058*fit,hy+.012*fit,hz+.034*fit,.0165*fit,look.ring,head,0,6)
    skin.ball(o*.0605*fit,hy+.012*fit,hz+.0355*fit,.0145*fit,look.eye||'#15110e',head,0,6)
    skin.ball(o*.0675*fit,hy+.012*fit,hz+.038*fit,.009*fit,'#0c0a09',head,K.glass,6)
  }
  if(spec.crest||spec.id==='bluejay')skin.tube(rows([[hz+.03*fit,hy+.05*fit,.028*fit],[hz-.03*fit,hy+.09*fit,.032*fit],[hz-.085*fit,hy+(air?.1:.145)*fit,.014*fit],[hz-.12*fit,hy+(air?.1:.17)*fit,.002*fit]]),8,8,()=>headC,()=>[[head,1]])
  // Bills: a cone, a hook, a spear, a flat one, a spoon, a pouch.
  const z=hz+.066*fit,y=hy-.014*fit,bl=spec.beakLen*S,beak=rgb(spec.beak),tip=rgb(look.tipBill||spec.beak),kind=spec.spoon?'spoon':look.bill,thick=(look.beakThick||1)*fit
  const shape={
    cone:[[0,0,.026,.026],[.45,-.003,.018,.018],[1,-.01,.002,.002]],thin:[[0,0,.015,.017],[.6,-.002,.008,.009],[1,-.008,.002,.002]],strong:[[0,0,.021,.028],[.55,.002,.014,.021],[.88,-.008,.008,.01],[1,-.018,.002,.003]],
    hook:[[0,0,.026,.034],[.4,.002,.021,.03],[.75,-.012,.013,.022],[.92,-.036,.007,.011],[.95,-.056,.002,.003]],spear:[[0,0,.017,.021],[.5,-.006,.011,.013],[1,-.02,.002,.002]],
    flat:[[0,0,.028,.024],[.4,-.012,.026,.012],[.8,-.018,.031,.008],[1,-.022,.018,.004]],spoon:[[0,0,.022,.016],[.5,-.012,.016,.009],[.75,-.02,.026,.007],[.92,-.024,.044,.006],[1,-.026,.02,.004]],
    pouch:[[0,-.012,.028,.045],[.3,-.022,.03,.05],[.65,-.03,.022,.034],[.93,-.034,.014,.012],[1,-.045,.004,.006]]}[kind]
  skin.tube(shape.map(([t,v,w,h])=>[z+t*bl,y+v*fit,w*thick,h*thick,h*thick]),10,8,(q,t)=>blend(beak,tip,smooth((t-.62)/.1)),()=>[[head,1]])
  return {at,H,s,wing,main,noise,p}
}
// A flat fan of feathers, seen from both sides.
function tailOf(skin,spec,look,bone,root,dir,{spread=.5}){
  const s=spec.size,long=look.tail*s,c=rgb(look.tailColor||spec.wingCol||spec.body),end=look.endTail&&rgb(look.endTail),N=9
  const grid=Array.from({length:6},(_,i)=>{const t=i/5;return Array.from({length:N},(_,j)=>{
    const u=j/(N-1)*2-1,w=(.035+(.05+spread*.11)*t)*s,r=long*t*(1-.13*u*u*(look.build==='crow'?1.4:.5))*(1-(j%2?.035:0)*t)
    return [u*w,root[1]+dir[1]*r+.012*s*(1-u*u),root[0]+dir[0]*r]
  })})
  const paint=(q,t,j)=>{const v=(Math.round(j*N)%2?.9:1.06)*(1-.12*t);return (end&&t>.78?end:look.bars&&spec.id!=='bluejay'&&t>.3&&Math.floor(t*9)%2?rgb(look.bars):c).map(x=>Math.min(255,x*v))}
  const hold=()=>[[bone,1]]
  skin.grid(grid,paint,hold,{closed:false});skin.grid(grid,paint,hold,{closed:false,inside:true})
}

// Along the wing from the shoulder to the tip: leading edge and trailing edge, as parts of the chord.
const outlines={
  round:[[0,.42,-.6],[.25,.5,-.62],[.5,.46,-.6],[.75,.28,-.5],[.92,.06,-.34],[1,-.12,-.2]],
  point:[[0,.4,-.62],[.25,.5,-.56],[.45,.52,-.44],[.7,.2,-.34],[.9,-.12,-.32],[1,-.32,-.36]],
  broad:[[0,.42,-.62],[.25,.5,-.64],[.5,.48,-.6],[.75,.34,-.52],[.92,.12,-.36],[1,-.08,-.2]],
  finger:[[0,.4,-.62],[.25,.5,-.68],[.5,.5,-.62],[.7,.42,-.5],[.8,.36,-.4],[.84,.3,-.3]],
  long:[[0,.36,-.5],[.25,.46,-.46],[.42,.52,-.4],[.65,.26,-.3],[.88,-.1,-.24],[1,-.34,-.36]]
}
function wingOf(skin,spec,look,side,inner,outer,root){
  const s=spec.size,B=spec.wing*s,chord={round:.55,point:.46,broad:.42,finger:.44,long:.32}[look.wing]*B,wrist=.44*B,noise=field(3)
  const top=rgb(look.back||spec.wingCol||spec.body),low=blend(rgb(look.under||look.belly||spec.wingCol||spec.body),top,look.under?0:.35),dark=rgb(look.tips||spec.wingCol||spec.body)
  const edge=look.edge&&rgb(look.edge),bars=look.bars&&rgb(look.bars),line=denser(outlines[look.wing],19),M=7
  const point=(i,j,lift)=>{
    const [t,a,b]=line[i],v=j/(M-1),z=lerp(a,b,v)*chord,feather=j===M-1&&i%2?.055*chord:0
    // Curved like a real wing: thick in front, thin behind, tips a little up.
    return [root[0]+side*(t*B),root[1]+(.1*Math.sin(Math.PI*Math.min(1,v*1.25))*(1-t*.7)*chord+.05*t*t*B)+lift*(1-v)*.035*chord*(1-t),root[2]+z+feather]
  }
  const paint=under=>(q,t,j)=>{
    const v=j*M/(M-1)
    let c=blend(under?low:top,dark,smooth((t-.62)/.18)*(look.tips?1:.3))
    if(edge&&v>.55)c=blend(c,edge,.95)
    if(look.bar&&!under&&t<.6&&(Math.abs(v-.62)<.06||Math.abs(v-.86)<.06))c=rgb(look.bar)
    if(look.mirror&&t>.1&&t<.45&&v>.66)c=rgb(look.mirror)
    if(bars&&v>.4&&Math.floor(v*9+t*2)%2)c=blend(c,bars,.55)
    if(look.mirrorTip&&t>.93)c=rgb(look.mirrorTip)
    // Rows of feathers: small ones in front, long quills behind.
    const f=v<.45?.94+.12*noise(q[0]*50/s,v*9,1):(Math.floor(t*19)%2?.87:1.05)
    return c.map(x=>Math.min(255,x*f*(under?.92:1)))
  }
  const hold=q=>{const x=Math.abs(q[0]-root[0]),b=smooth((x-wrist)/(.16*B)+.5);return [[inner,1-b],[outer,b]]}
  const sheet=l=>line.map((_,i)=>Array.from({length:M},(_,j)=>point(i,j,l)))
  skin.grid(sheet(1),paint(false),hold,{closed:false,inside:side<0});skin.grid(sheet(-1),paint(true),hold,{closed:false,inside:side>0})
  if(look.wing==='finger')for(let k=0;k<6;k++){
    // The long quills at the tip stand apart like fingers.
    const a=-.32+k*.21,x0=(.8-.012*k)*B,z0=lerp(.3,-.34,k/5)*chord,l=(.235-.018*Math.abs(k-1.6))*B,w=.032*B
    const quill=Array.from({length:6},(_,i)=>{const t=i/5,h=w*Math.sin(Math.PI*Math.min(1,.28+t*.72))**.6+1e-4;return [-1,0,1].map(e=>[root[0]+side*(x0+Math.cos(a)*l*t-Math.sin(a)*e*h*.4),root[1]+.035*B+.09*l*t*t+(e?0:.004*s),root[2]+z0-Math.sin(a)*l*t-e*h*Math.cos(a)])})
    for(const under of [0,1])skin.grid(quill,(q,t)=>blend(under?low:top,dark,look.tips?1:.45).map(v=>v*(1-.25*t)),()=>[[outer,1]],{closed:false,inside:under?side>0:side<0})
  }
}
function legsOf(skin,spec,look,bones,air,at){
  const s=spec.size,feet=look.feet||'#625044',wader=look.build==='wader',thin=(wader?.011:.0085)*s*(look.build==='raptor'||look.build==='duck'?1.5:1)
  for(const [i,o] of [[0,-1],[1,1]]){
    const x=o*.05*s,[z,y]=at(-.02,-.09),upper=bones[i*2],lower=bones[i*2+1]
    if(air){
      // Long legs trail behind the tail, short ones are drawn into the feathers.
      if(!wader)continue
      const l=(spec.leg*.9)*s
      skin.rod([[x*.5,y,z,thin],[x*.35,y+.01*s,z-.2*s,thin*.8],[x*.3,y+.02*s,z-.2*s-l*.6,thin*.7],[x*.3,y+.015*s,z-.2*s-l,thin*.5]],feet,bones[0],5)
      continue
    }
    const kneeY=y*.5,kz=z-.045*s
    skin.tube(rows([[z+.002,y+.05*s,.03*s],[z-.012*s,y-.012*s,.024*s],[kz+.012*s,lerp(y,kneeY,.5),thin*1.3],[kz,kneeY,thin*1.1]]),6,6,()=>look.build==='raptor'||!wader?rgb(look.belly||spec.body):rgb(feet),()=>[[upper,1]],x)
    skin.rod([[x,kneeY,kz,thin*1.25],[x,kneeY*.5,z-.012*s,thin*.85],[x,.012*s,z+.018*s,thin*.9]],feet,lower,5)
    for(const a of [-.5,0,.5,Math.PI]){
      const l=(a===Math.PI?.035:wader?.085:.062)*s*(look.build==='raptor'?1.2:1)
      skin.rod([[x,.012*s,z+.018*s,thin*.8],[x+Math.sin(a)*l*.6,.008*s,z+.018*s+Math.cos(a)*l*.6,thin*.7],[x+Math.sin(a)*l,.003*s,z+.018*s+Math.cos(a)*l,thin*.25]],feet,lower,4)
    }
    if(look.build==='duck'||look.build==='gull'||spec.id==='flamingo'||spec.id==='pelican'){
      const w=.05*s,f=[[[x,.007*s,z+.02*s],[x,.007*s,z+.02*s],[x,.007*s,z+.02*s]],[[x-w*.55,.005*s,z+.07*s],[x,.007*s,z+.075*s],[x+w*.55,.005*s,z+.07*s]]]
      skin.grid(f,()=>rgb(feet),()=>[[lower,1]],{closed:false});skin.grid(f,()=>rgb(feet),()=>[[lower,1]],{closed:false,inside:true})
    }
  }
}

const store=new Map()
// The skin is made once for a species, every bird gets bones of its own.
function made(spec,air){
  const key=spec.id+(air?' air':''),old=store.get(key)
  if(old)return old
  const look=birdLook(spec),s=spec.size,skin=new Skin(),H=air?0:(spec.leg+.112)*s,tilt=air?.02:look.tilt
  const root=skin.bone(null,0,H,0),nz=Math.cos(tilt)*.17*s,ny=H+Math.sin(tilt)*.17*s+.02*s,long=spec.neck>.15
  const neck=skin.bone(root,0,ny,nz),head=skin.bone(neck,0,air?ny+.02*s:ny+(long?spec.neck+.09:.1+spec.neck)*s,nz+(air?(long&&look.neckOut?spec.neck+.08:.1)*s:.05*s))
  const tail=skin.bone(root,0,H-Math.sin(tilt)*.24*s,-Math.cos(tilt)*.24*s),legs=[]
  for(const o of [-1,1]){const y=H-.09*s,u=skin.bone(root,o*.05*s,y,0);legs.push(u,skin.bone(u,o*.05*s,y*.5,-.045*s))}
  const b=bodyOf(skin,spec,look,[root,neck,head],air)
  const [tz,ty]=b.at(-.235,.01),down=air?0:-Math.min(.35,tilt*.5)
  tailOf(skin,spec,look,tail,[tz,ty],[-Math.cos(tilt+down),-Math.sin(tilt+down)],{spread:air?(look.build==='raptor'?1.2:.7):.12})
  legsOf(skin,spec,look,legs,air,b.at)
  if(air){
    for(const o of [-1,1]){
      const at=[o*.07*s,.045*s,.07*s],inner=skin.bone(root,...at),outer=skin.bone(inner,at[0]+o*.44*spec.wing*s,at[1],at[2])
      wingOf(skin,spec,look,o,inner,outer,at)
    }
  }else for(const o of [-1,1]){
    // A folded wing lies along the side: small feathers in front, long quills to the tail.
    const line=[[.16,.03,.012,.03],[.1,.03,.026,.072],[0,.03,.032,.088],[-.12,.028,.028,.07],[-.24,.03,.018,.04],[-.36,.03,.007,.014]].map(([u,v,w,h])=>{const [z,y]=b.at(u,v);return [z,y,w*s,h*s,h*s]})
    const wing=rgb(look.back||spec.wingCol||spec.body),far=rgb(look.tips||spec.wingCol||spec.body),noise=b.noise
    skin.tube(line,16,12,(q,t,j)=>{
      let c=blend(wing,far.map(v=>v*(look.tips?1:.8)),smooth((t-.62)/.2))
      if(look.bar&&(Math.abs(t-.52)<.03||Math.abs(t-.66)<.03))c=rgb(look.bar)
      if(look.mirror&&t>.45&&t<.62&&Math.cos(j*TAU)<.1)c=rgb(look.mirror)
      if(look.bars&&t>.35&&Math.floor(t*13)%2)c=blend(c,rgb(look.bars),.6)
      if(look.spots&&noise(q[1]*70/s,q[2]*70/s,2)>.76)c=rgb(look.spots)
      if(look.streak&&Math.floor(j*24)%3===0)c=blend(c,rgb(look.streak),.55)
      const f=t<.4?.92+.16*noise(q[2]*60/s,q[1]*60/s,4):Math.floor(j*24)%2?.84:1.06
      return c.map(v=>Math.min(255,v*f))
    },()=>[[root,1]],o*.092*s*(look.plump||1)*(look.slim||1))
  }
  const mesh=skin.finish(null,null,s*(air?Math.max(1,spec.wing):.9)),out={geometry:mesh.geometry,sphere:mesh.boundingSphere,bones:skin.bones.map(b=>({at:b.position.clone(),up:b.parent?.userData.id??-1}))}
  store.set(key,out)
  return out
}
function body(spec,mat,air){
  const g=made(spec,air),bones=g.bones.map(b=>{const o=new Bone();o.position.copy(b.at);return o}),mesh=new SkinnedMesh(g.geometry,mat)
  g.bones.forEach((b,i)=>{if(b.up>=0)bones[b.up].add(bones[i])})
  mesh.add(bones[0]);mesh.updateMatrixWorld(true);mesh.bind(new Skeleton(bones));mesh.boundingSphere=g.sphere
  const [root,neck,head,tail,l1,l2,r1,r2,wi1,wo1,wi2,wo2]=bones
  return {mesh,root,neck,head,tail,legs:[[l1,l2],[r1,r2]],wings:air?[[wi1,wo1,-1],[wi2,wo2,1]]:[]}
}
// A bird that can stand and fly. `pose` takes what it is doing.
export function birdMesh(spec,mat){
  const group=new Group(),rest=body(spec,mat,false),air=body(spec,mat,true),look=birdLook(spec)
  air.root.position.y=(spec.leg+.112)*spec.size
  group.add(rest.mesh,air.mesh);air.mesh.visible=false
  // walk: steps taken. peck, turn: 0 to 1 and radians for the head.
  group.userData.rest=({walk=0,going=0,peck=0,turn=0,breathe=0})=>{
    rest.mesh.visible=true;air.mesh.visible=false
    const long=spec.neck>.15,step=walk*Math.PI
    rest.root.rotation.x=peck*(long?.35:.95)*(look.tilt>.5?1.15:1);rest.root.rotation.z=going*.05*Math.sin(step)
    // The head stays level and jerks ahead with every step, as birds do.
    rest.neck.rotation.set(peck*(long?1.5:.5)+going*.12*Math.sin(step*2)+breathe*.02,turn*.45,0)
    rest.head.rotation.set(peck*(long?.75:.1)-rest.neck.rotation.x*(peck?0:1),turn*.55,0)
    rest.tail.rotation.x=-.1*Math.max(0,Math.sin(breathe*.6))**6
    rest.legs.forEach(([u,l],i)=>{const a=step+i*Math.PI,f=Math.max(0,Math.sin(a));u.rotation.x=-rest.root.rotation.x+going*.5*Math.cos(a);l.rotation.x=going*f*.9})
  }
  // beat: turns of the wing. power: 0 gliding, 1 flapping. fold: wings closed for a moment. flare: braking to land.
  group.userData.fly=({beat=0,power=1,fold=0,flare=0,sway=0,rise=0})=>{
    rest.mesh.visible=false;air.mesh.visible=true
    const w=beat*TAU,up=Math.sin(w),late=Math.sin(w-.85),glide=look.build==='raptor'&&spec.id==='vulture'?.3:look.wing==='long'?.06:.1,deep=look.wing==='finger'||look.wing==='broad'?.5:.72
    for(const [i,o,side] of air.wings){
      i.rotation.set(-power*.16*Math.cos(w)-flare*.45,side*-fold*1.15,side*(lerp(glide,.12+up*deep,power)+sway*side*.12)*(1-fold))
      // The hand follows late and folds on the way up.
      o.rotation.set(0,side*(power*.42*Math.max(0,Math.cos(w-.3))+fold*1.5+.06),side*(lerp(look.wing==='long'?-.2:.05,late*deep*.75-.1,power))*(1-fold))
    }
    const lift=-Math.cos(w)*power*.03*spec.size*(spec.wing>.5?1.6:1)
    air.root.position.y=(spec.leg+.112)*spec.size+lift
    air.root.rotation.x=-flare*.75-rise*.25;air.neck.rotation.x=flare*.35-lift*.8;air.head.rotation.x=flare*.35+rise*.2
    air.tail.rotation.x=flare*.6;air.tail.scale.set(1+flare*.9,1,1);air.tail.rotation.z=sway*.35
  }
  group.userData.rest({})
  return group
}
