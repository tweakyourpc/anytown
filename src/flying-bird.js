import {Group,InstancedMesh,Matrix4,Mesh} from 'three'
import {Batch,tint} from './mesh.js'
import {TAU,clamp,lerp} from './math.js'

// Birds in the air. People tell birds apart by outline first: how long the wings
// are and how they end, what the tail does, whether the neck is stretched or
// folded and whether legs trail behind. Each species says so in one line here.
//   half   half the wingspan, chord  width of the wing (both for a bird of size 1)
//   tip    round (songbirds) · point (ducks, doves) · finger (crows, herons, raptors)
//   neck   short · out (stretched forward, with a length) · fold (pulled in like a heron)
//   style  flap · bound (a few beats, then wings shut) · glide (a few beats, then a glide)
//   group  [fewest, most, form, height] when they cross the sky together
const white='#f1efe8',black='#17181b'
const looks={
  egret:{half:1.12,chord:.4,tip:'finger',neck:'fold',tail:[.17,.3],trail:true,style:'flap',quill:white,under:'#e2e1da',group:[2,5,'line',24]},
  heron:{half:1.22,chord:.42,tip:'finger',neck:'fold',tail:[.17,.3],trail:true,style:'flap',head:'#dfe1e0',quill:'#30353f',under:'#8f99a8'},
  spoonbill:{half:1,chord:.36,tip:'finger',neck:'out',reach:.3,tail:[.15,.35],trail:true,style:'glide',head:'#dcd8c6',quill:'#f08aa6',under:'#f7b4c4',group:[3,7,'line',26]},
  stork:{half:1.18,chord:.42,tip:'finger',neck:'out',reach:.34,tail:[.15,.35],trail:true,style:'glide',head:'#443e41',wing:white,quill:black,under:'#d9d7d0'},
  flamingo:{half:.92,chord:.32,tip:'finger',neck:'out',reach:.62,tail:[.13,.3],trail:true,style:'flap',quill:black,under:'#ee7f98'},
  parakeet:{half:.66,chord:.23,tip:'point',neck:'short',tail:[.5,.12],style:'flap',breast:'#b7bdae',quill:'#2d4f9c',under:'#86a878',group:[6,13,'loose',17]},
  grackle:{half:.7,chord:.29,tip:'round',neck:'short',tail:[.46,.2],style:'flap',head:'#262a4a',quill:'#191a22',under:'#34343d',group:[8,18,'loose',19]},
  robin:{half:.66,chord:.27,tip:'round',neck:'short',tail:[.3,.2],style:'flap',head:'#2f2a28',belly:'#d9d4ca',quill:'#3a312b',under:'#c0703f'},
  sparrow:{half:.6,chord:.27,tip:'round',neck:'short',tail:[.26,.17],style:'bound',belly:'#d5cbbb',quill:'#57442f',under:'#cdbfa9'},
  junco:{half:.6,chord:.26,tip:'round',neck:'short',tail:[.29,.2],edge:white,style:'bound',belly:white,quill:'#363b42',under:'#b9bdc0'},
  pigeon:{half:.88,chord:.31,tip:'point',neck:'short',tail:[.26,.32],band:'#2b2e35',style:'glide',head:'#494b62',breast:'#6d7a80',quill:'#3f434d',under:'#dfe2e5',group:[6,13,'loose',22]},
  cardinal:{half:.58,chord:.27,tip:'round',neck:'short',tail:[.4,.16],mask:black,style:'bound',quill:'#7d2a22',under:'#d9705d'},
  crow:{half:1,chord:.37,tip:'finger',neck:'short',tail:[.3,.38],style:'flap',quill:'#121317',under:'#34363e',group:[3,8,'loose',32]},
  goose:{half:.98,chord:.31,tip:'point',neck:'out',reach:.42,thick:.05,tail:[.15,.4],band:black,style:'flap',head:black,cheek:white,belly:'#d8d1c3',quill:'#463f37',under:'#8f867a',group:[5,11,'V',36]},
  mallard:{half:.84,chord:.28,tip:'point',neck:'out',reach:.16,thick:.062,tail:[.17,.3],style:'flap',head:'#1f5a43',collar:white,breast:'#62362b',belly:'#cfcac0',quill:'#5b4d3d',patch:'#2f55b5',under:'#e6e3dc',group:[2,6,'V',26]},
  osprey:{half:1.32,chord:.34,tip:'finger',neck:'short',tail:[.26,.36],mask:'#33291f',style:'glide',head:white,wing:'#4a4238',back:'#4a4238',belly:white,quill:'#2e2822',under:'#e9e5db'},
  eagle:{half:1.3,chord:.46,tip:'finger',neck:'short',tail:[.3,.42],tailColor:white,style:'glide',quill:'#35251a',under:'#4c3828'},
}
const tips={
  round:{n:7,from:1.42,to:.3,sharp:.62,long:t=>.94-.5*(t-.66)**2-.5*Math.max(0,t-.8)},
  point:{n:7,from:1.4,to:.2,sharp:.35,long:t=>.62+.42*t},
  finger:{n:8,from:1.4,to:.02,sharp:.42,long:t=>.8+.34*t-.36*Math.max(0,t-.72)},
}
export const lookOf=spec=>looks[spec.id]||looks.sparrow

// One body part in its own batch. Sizes are for a bird of size 1.
function make(s,draw){
  const batch=new Batch(),f=batch.at()
  const p=v=>[v[0]*s,v[1]*s,v[2]*s]
  // Thin sheets have two colors. The material draws both sides of a face, so the
  // underside lies a little lower or the two would flicker.
  const sheet=(pts,top,bottom,deep=.02)=>{
    const [a,b,c]=pts,up=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])
    const q=pts.map(p),low=pts.map(([x,y,z])=>p([x,y-deep,z]))
    f.face(up>0?q:q.reverse(),top);f.face(up>0?low.reverse():low,bottom)
  }
  // A feather from `at`, pointing out (angle 0) or back (angle 90 degrees).
  const feather=(side,[x,y,z],angle,long,wide,sharp,top,bottom)=>{
    const dx=Math.cos(angle),dz=-Math.sin(angle),px=-dz,pz=dx
    const at=(l,w)=>[side*(x+dx*l*long+px*w*wide),y-.03*l*l*long,z+dz*l*long+pz*w*wide]
    sheet([at(0,-.4),at(0,.4),at(.62,.5),at(.62,-.5)],top,bottom)
    sheet([at(.62,-.5),at(.62,.5),at(1,.5*sharp),at(1,-.5*sharp)],top,bottom)
  }
  const ball=(x,y,z,a,b,c,color,n=9,m=6)=>f.ball(x*s,y*s,z*s,a*s,b*s,c*s,color,n,m)
  const tube=(a,b,r,r2,color,n=7)=>f.tube(p(a),p(b),r*s,color,n,r2*s)
  // A smooth body along z: rows of [z, half width, half height, middle, color above, color below], front first.
  const hull=(rows,n=12)=>{
    const ring=([z,w,h,y],slope)=>Array.from({length:n+1},(_,i)=>{
      const a=TAU*i/n,c=Math.cos(a),d=Math.sin(a),l=Math.hypot(1,slope)
      return {v:p([w*c,y+h*d,z]),n:[c/l,d/l,slope/l]}
    })
    const slope=i=>{const a=rows[Math.max(0,i-1)],b=rows[Math.min(rows.length-1,i+1)];return clamp((b[1]-a[1])/(a[0]-b[0]),-3,3)}
    for(let j=1;j<rows.length;j++){
      const a=ring(rows[j-1],slope(j-1)),b=ring(rows[j],slope(j))
      for(let i=0;i<n;i++){
        const low=Math.sin(TAU*(i+.5)/n)<-.2,q=[a[i],b[i],b[i+1],a[i+1]]
        f.face(q.map(k=>k.v),low?rows[j][5]:rows[j][4],undefined,q.map(k=>k.n))
      }
    }
  }
  draw({sheet,feather,ball,tube,hull})
  return batch.geometry()
}

export function flyingGeometry(spec){
  const s=spec.size,l=lookOf(spec),back=l.back||spec.body,head=l.head||spec.head||spec.body
  const breast=l.breast||spec.breast||spec.body,belly=l.belly||breast,wing=l.wing||spec.wingCol||spec.body
  const quill=l.quill,under=l.under,quillUnder=tint(under,.78),shape=tips[l.tip]
  const long=l.neck!=='short',raptor=spec.id==='eagle'||spec.id==='osprey'
  const body=make(s,({feather,ball,tube,hull})=>{
    const root=-.25
    // Tail first: it closes the body behind the legs.
    const [tail,spread]=l.tail,n=7,fan=l.tailColor||(l.band?back:quill)
    for(let i=0;i<n;i++){
      const u=i/(n-1)*2-1,color=l.edge&&Math.abs(u)>.9?l.edge:fan
      const length=tail*(tail>.38?1-.34*u*u:1-.08*u*u),angle=Math.PI/2+u*spread
      const at=[u*.03,-.004*Math.abs(u*3),root+.05]
      feather(1,at,angle,length+.05,.085+tail*spread*.24,.8,color,tint(color,.82))
      if(l.band)feather(1,[at[0]+Math.cos(angle)*length*.72,at[1]+.004,at[2]-Math.sin(angle)*length*.72],angle,length*.3,.1+tail*spread*.26,.85,l.band,l.band)
    }
    const chest=long?.2:.17
    hull([
      [chest+.06,.055,.055,.012,breast,breast],[chest+.02,.09,.09,.004,back,breast],[chest-.08,.122,.118,-.006,back,breast],
      [.0,.126,.118,-.008,back,belly],[-.12,.1,.09,.0,back,belly],[-.21,.062,.05,.006,back,belly],[root-.05,.03,.02,.006,fan,belly]
    ])
    let hz,hy,skull
    if(l.neck==='out'){
      const thick=l.thick||.036,end=chest+.02+l.reach
      hull([[end,thick,thick,.035,head,head],[lerp(chest,end,.62),thick*1.05,thick*1.05,.024,l.head===black?head:back,l.head===black?head:breast],
        [lerp(chest,end,.28),thick*1.35,thick*1.35,.012,l.collar||(l.head===black?head:back),l.collar||(l.head===black?head:breast)],[chest,.085,.082,.004,back,breast]],10)
      hz=end+.03;hy=.042;skull=l.thick?.062:.055
    }else if(l.neck==='fold'){
      // The neck is pulled back in an S, so a bulge hangs under the throat.
      ball(0,-.03,chest+.07,.058,.075,.085,spec.body);ball(0,.035,chest+.09,.05,.05,.075,spec.body)
      hz=chest+.17;hy=.05;skull=.05
    }else{
      ball(0,.018,chest+.045,.088,.088,.085,head===spec.body?back:head)
      hz=chest+(raptor?.12:.1);hy=.03;skull=raptor?.08:.076
    }
    ball(0,hy,hz,skull,skull*.95,skull*1.18,head,12,8)
    if(l.cheek)for(const k of [-1,1])ball(k*skull*.62,hy-.014,hz-.006,skull*.5,skull*.62,skull*.6,l.cheek)
    if(l.mask)raptor?[-1,1].forEach(k=>ball(k*skull*.72,hy+.006,hz-.01,skull*.4,skull*.32,skull*1.05,l.mask)):ball(0,hy-.012,hz+skull*.8,skull*.62,skull*.62,skull*.5,l.mask)
    if(spec.crest)tube([0,hy+.03,hz-.005],[0,hy+.13,hz-.12],.045,.004,head)
    for(const k of [-1,1])ball(k*skull*.86,hy+.018,hz+skull*.42,.012,.014,.014,raptor?'#e0ae4d':'#0d0d0f',6,4)
    const tip=hz+skull*1.05,bill=spec.beakLen
    if(raptor||spec.id==='parakeet'){
      tube([0,hy,tip-.02],[0,hy-.008,tip+bill*.6],.032,.022,spec.beak);tube([0,hy-.008,tip+bill*.6],[0,hy-.055,tip+bill*.68],.022,.004,spec.beak)
    }else if(spec.spoon||l.thick){
      ball(0,hy-.014,tip+bill*.4,.03,.013,bill*.62,spec.beak)
      if(spec.spoon)ball(0,hy-.014,tip+bill*.9,.046,.011,.05,spec.beak)
    }else tube([0,hy-.004,tip-.02],[0,hy-.018,tip+bill],spec.crest?.036:.022,.003,spec.beak)
  })
  // Two pieces per wing, so it bends at the wrist. Both hang from their inner end.
  const {half,chord:c}=l,arm=half*.42,hand=half-arm,wings={}
  for(const side of [-1,1]){
    const name=side>0?'Right':'Left'
    wings['arm'+name]=make(s,({sheet,feather})=>{
      const n=6
      for(let i=0;i<n;i++){
        const t=i/(n-1),patch=l.patch&&i>1
        feather(side,[lerp(.01,arm*.97,t),-.004-.001*i+.02*Math.sin(Math.PI*t),-.02+.03*t],Math.PI/2-.1*t,c*lerp(.7,.62,t),arm/n*1.7,.85,patch?l.patch:quill,quillUnder)
      }
      const x=[-.02,arm*.5,arm],lead=[.33*c,.44*c,.42*c],trail=[-.3*c,-.22*c,-.16*c],y=[0,.022,.01]
      for(let i=0;i<2;i++)sheet([[side*x[i],y[i],trail[i]],[side*x[i+1],y[i+1],trail[i+1]],[side*x[i+1],y[i+1],lead[i+1]],[side*x[i],y[i],lead[i]]],wing,under,.036)
      // A thicker front edge catches the light like a real wing.
      for(let i=0;i<2;i++)sheet([[side*x[i],y[i],lead[i]],[side*x[i+1],y[i+1],lead[i+1]],[side*x[i+1],y[i+1]-.024,lead[i+1]-.05],[side*x[i],y[i]-.03,lead[i]-.06]],wing,under)
    })
    wings['hand'+name]=make(s,({sheet,feather})=>{
      for(let i=0;i<shape.n;i++){
        const t=i/(shape.n-1),angle=lerp(shape.from,shape.to,t**.85),x=hand*(.38*t-.02)
        const length=lerp(c*.66,(hand-x)/Math.cos(shape.to),t**.9)*shape.long(t)
        feather(side,[x,-.001-.001*(shape.n-i),lerp(-.03,.3*c,t)],angle,length,c*(l.tip==='finger'?.2:.27),shape.sharp,quill,quillUnder)
      }
      sheet([[side*-.045,.006,-.2*c],[side*hand*.3,.004,-.04*c],[side*hand*.42,.002,.34*c],[side*-.045,.008,.42*c]],wing,raptor&&!l.tailColor?quill:under,.036)
    })
  }
  // Legs trail behind long-legged birds. The others show theirs only to take off and land.
  const legs=make(s,({tube})=>{
    const long=Math.max(.13,spec.leg),color=spec.id==='flamingo'?'#da7880':raptor?'#d99230':l.trail?black:'#6a5445'
    for(const k of [-1,1]){
      tube([k*.045,0,0],[k*.04,-long,0],.014,.009,color,5)
      for(const u of [-1,0,1])tube([k*.04,-long,0],[k*.04+u*.03,-long-.012,.07],.007,.003,color,4)
    }
  })
  return {body,legs,...wings}
}

const parts=['body','armRight','armLeft','handRight','handLeft','legs']
// How the wings stand at time t: arm and hand up or down, how far they are swept back, and how much the bird rises on the beat.
export function wingPose(spec,t,phase,{hard=false,brake=0}={},out={}){
  const l=lookOf(spec),beat=(t*spec.flap+phase)*TAU
  // Beats come in runs: a glider rests on open wings, a small bird shuts them and drops a little.
  const run=l.style==='bound'?1.05:l.style==='glide'?4.6:0,part=run?((t/run+phase*.37)%1+1)%1:0
  const rest=hard||!run?0:clamp((part-(l.style==='bound'?.62:.42))*(l.style==='bound'?9:6))*clamp((1-part)*(l.style==='bound'?12:7))
  const shut=l.style==='bound'?rest:0,open=rest-shut,size=hard?1.12:1,big=l.tip==='finger'?.5:.64
  const down=Math.sin(beat),late=Math.sin(beat-.95),rising=Math.max(0,Math.cos(beat-.35))
  out.arm=lerp(lerp(.1+down*big*size,l.style==='glide'&&l.tip==='point'?.3:.09,open),-.18,shut)
  out.hand=lerp(lerp(late*big*.62*size-.1*rising,.05,open),.05,shut)
  out.sweep=lerp(lerp(.08+.12*rising,.04,open),1.12,shut)
  out.fold=lerp(lerp(.12+.42*rising,.1,open),.95,shut)
  out.pitch=-.55*brake
  out.lift=(-down*.035*spec.size*(l.half>.9?1.3:.7)*(1-rest))+(l.style==='bound'&&!hard?Math.sin(part*TAU)*.32*spec.size:0)
  out.legs=l.trail?lerp(1.5,.25,brake):lerp(1.5,-.1,brake)
  out.showLegs=l.trail||brake>.05
  return out
}
// Where a part hangs on the body, for a bird of size 1.
const wristOf=l=>[l.half*.42,.01,.02]
const shoulder=[.06,.045,.05],hip=[0,-.07,-.1]

export class FlyingBird extends Group {
  constructor(spec,geometry,mat){
    super()
    this.spec=spec;this.pose={}
    for(const k of parts){this[k]=new Mesh(geometry[k],mat);if(!k.startsWith('hand'))this.add(this[k])}
    const s=spec.size,[x,y,z]=wristOf(lookOf(spec))
    for(const [k,name] of [[1,'Right'],[-1,'Left']]){
      this['arm'+name].position.set(k*shoulder[0]*s,shoulder[1]*s,shoulder[2]*s)
      this['hand'+name].position.set(k*x*s,y*s,z*s)
      this['arm'+name].add(this['hand'+name])
    }
    this.legs.position.set(0,hip[1]*s,hip[2]*s)
  }
  fly(t,phase,how){
    const p=wingPose(this.spec,t,phase,how,this.pose)
    for(const [k,name] of [[1,'Right'],[-1,'Left']]){
      this['arm'+name].rotation.set(0,k*p.sweep,k*p.arm,'ZYX')
      this['hand'+name].rotation.set(0,k*p.fold,k*p.hand,'ZYX')
    }
    this.legs.rotation.x=p.legs;this.legs.visible=p.showLegs
    this.body.rotation.x=p.pitch*.5
    return p
  }
}

// Many birds of one kind, drawn together.
export class BirdCrowd {
  constructor(spec,geometry,mat,most){
    this.spec=spec;this.bird=new FlyingBird(spec,geometry,mat);this.most=most;this.at=new Matrix4()
    this.meshes=parts.map(k=>{const m=new InstancedMesh(geometry[k],mat,most);m.frustumCulled=false;m.count=0;return m})
  }
  draw(birds,t){
    const bird=this.bird,n=Math.min(birds.length,this.most)
    bird.rotation.order='YXZ'
    for(let i=0;i<n;i++){
      const b=birds[i],p=bird.fly(t,b.phase)
      bird.position.set(b.x,b.y+p.lift,b.z)
      bird.rotation.set(b.pitch||0,b.heading,b.roll||0)
      bird.scale.setScalar(b.f?b.scale*clamp((b.f.sight-b.range)/8):1)
      bird.updateMatrixWorld(true)
      parts.forEach((k,j)=>this.meshes[j].setMatrixAt(i,bird[k].matrixWorld))
    }
    parts.forEach((k,j)=>{const m=this.meshes[j];m.count=k==='legs'&&!lookOf(this.spec).trail?0:n;m.visible=m.count>0;m.instanceMatrix.needsUpdate=true})
  }
}

// Birds crossing the sky together: geese in a V, waders in a line, the rest in a loose bunch.
export function formation(form,i,wide,rand){
  if(form==='V'){const row=Math.ceil(i/2),side=i%2?1:-1;return [side*row*wide*1.05+(rand()-.5)*wide*.2,(rand()-.5)*wide*.2,-row*wide*1.1+(rand()-.5)*wide*.25]}
  if(form==='line')return [i*wide*.75+(rand()-.5)*wide*.3,(rand()-.5)*wide*.3,-i*wide*1.25]
  const a=i*2.4,r=wide*1.05*Math.sqrt(i)
  return [Math.cos(a)*r+(rand()-.5)*wide,(rand()-.5)*wide*1.6,Math.sin(a)*r*1.35+(rand()-.5)*wide]
}
