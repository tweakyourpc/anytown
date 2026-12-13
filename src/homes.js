import {liveOak,palm,shrub} from './gulf.js'
import {clearOfPavement} from './lanes.js'
import {ShapeUtils,Vector2} from 'three'
import {bounds,clamp,forward,random} from './math.js'
import {sidesOf} from './frontage.js'
import {K,surface,tint,lit} from './mesh.js'

const white='#f1ead7', concrete=surface('#c6bda9',K.stone)
const paint=['#eedfc7','#dcdfce','#dacbb7','#b9d3cd','#d9e3e1','#c8c9be','#eddbab','#e9dfd5','#b0c5cc']
const trim=['#346965','#315775','#7c4035','#604c3d','#536052','#ebe6d3']
// Observed facade accents, keyed to the county street number. The rest are seeded.
const webber={
  4060:['#aaa99e','#f8f3e7','#655246'],
  4328:['#f2f3e8','#275bb2','#82786a'],
  4343:['#f6f6ed','#b2cbcd','#878a87'],
  4504:['#f1eadc','#a22d2e','#8c7e69'],
  4550:['#b2b5a4','#efeadf','#746b5c'],
  4444:['#dabb8d','#664b37','#57483d']
}

function clipPlane(poly,side){
  const out=[]
  let a=poly.at(-1),da=side(a)
  for(const b of poly){
    const db=side(b)
    if(da*db<0){
      const t=da/(da-db)
      out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
    }
    if(db>=0)out.push(b)
    a=b;da=db
  }
  return out
}

// Cut footprint triangles against the ridge and hips. Even a concave L-shaped
// house keeps its notches without triangles spilling across the yard.
function roof(f,b,walls,h,wall,color,lod){
  const top=surface(color,b.style[1]==='m'?K.roof:K.shingle)
  const pts=b.points
  f.prism(pts,0,h,wall,b.rise?null:top)
  if(!b.rise)return
  const axis=walls.reduce((a,s)=>a.w>s.w?a:s).yaw
  const local=pts.map(p=>forward({x:0,z:0},-axis,p.z,p.x))
  const {x0,x1,z0,z1}=bounds(local)
  const spanX=(x1-x0)/2,spanZ=(z1-z0)/2
  const hip=b.style[0]==='h',along=spanX>=spanZ
  const slope=b.rise/Math.max(.5,Math.min(spanX,spanZ))
  const planes=[]
  if(hip||!along)planes.push(p=>p.x-x0,p=>x1-p.x)
  if(hip||along)planes.push(p=>p.z-z0,p=>z1-p.z)
  const level=p=>h+slope*Math.min(...planes.map(fn=>fn(p)))
  const q=f.at(0,0,0,axis)
  const triangles=ShapeUtils.triangulateShape(local.map(p=>new Vector2(p.x,p.z)),[])
  for(const ids of triangles){
    for(const plane of planes){
      let part=ids.map(i=>local[i])
      for(const other of planes){
        if(plane!==other&&part.length)part=clipPlane(part,p=>other(p)-plane(p))
      }
      const v=part.map(p=>[p.x,h+slope*plane(p),p.z])
      for(let j=2;j<v.length;j++)q.face([v[0],v[j-1],v[j]],top)
    }
  }
  // Split gable walls where a ridge or hip meets their top edge.
  for(let i=0;i<local.length;i++){
    const a=local[i],b=local[(i+1)%local.length]
    const cuts=[0,1]
    for(let j=0;j<planes.length;j++)for(let k=0;k<j;k++){
      const d=planes[j](a)-planes[k](a),e=planes[j](b)-planes[k](b)
      if(d*e<0)cuts.push(d/(d-e))
    }
    cuts.sort((u,v)=>u-v)
    const point=t=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
    for(let j=1;j<cuts.length;j++){
      const l=point(cuts[j-1]),r=point(cuts[j]),u=level(l),v=level(r)
      if(Math.max(u,v)>h+.001)q.face([[l.x,h,l.z],[r.x,h,r.z],[r.x,v,r.z],[l.x,u,l.z]],wall)
      if(lod>1)continue
      const edge=walls[i].yaw-axis,ox=.39*Math.sin(edge),oz=.39*Math.cos(edge)
      const A=[l.x+ox,u-.054,l.z+oz],B=[r.x+ox,v-.054,r.z+oz]
      q.face([[l.x,u,l.z],[r.x,v,r.z],B,A],top)
      q.face([A,B,[B[0],B[1]-.16,B[2]],[A[0],A[1]-.16,A[2]]],white)
      q.face([[l.x,u-.16,l.z],[r.x,v-.16,r.z],[B[0],B[1]-.16,B[2]],[A[0],A[1]-.16,A[2]]],'#b5aa96')
    }
  }
}

function windowBay(f,book,x,y,w,r,detail,shutters,accent){
  f.panel(x,y,.038,w+.15,1.49,white)
  f.panel(x,y,.05,w,1.32,surface(0xffffff,K.window,r.range(.18,.85)),book.window(r.int(0,11)))
  if(!detail)return
  f.box(x,y-.716,.086,w+.23,.094,.21,white)
  f.box(x,y+.08,.079,w,.048,.065,white)
  const n=Math.max(2,Math.round(w/.76))
  for(let i=1;i<n;i++)f.box(x+w*(i/n-.5),y,.08,.042,1.35,.06,white)
  if(shutters)for(const s of [-1,1])f.box(x+s*(w/2+.21),y,.06,.27,1.46,.09,surface(accent,K.wood))
}
function entry(f,book,b,x,accent){
  f.box(x,.07,.65,1.96,.14,1.33,concrete,true)
  f.box(x,1.19,.057,1.31,2.25,.135,white)
  f.panel(x,1.18,.132,1.09,2.14,surface(accent,K.wood,1))
  if(b.design==='carport')f.panel(x,1.28,.143,.136,1.16,'#304353')
  else if(b.design!=='arch')f.panel(x,1.67,.14,.67,.73,surface(0xffffff,K.window,.62),book.window(7))
  f.box(x+.42,1.1,.176,.056,.19,.09,'#cfab60')
  f.box(x,2.48,.61,2.39,.16,1.27,white)
  f.box(x-.86,1.23,1.05,.115,2.49,.115,white)
  f.box(x+.84,1.91,.14,.16,.28,.18,lit('#ffdda2',1.23))
  f.pool(x,.8,3.5,'#ffb472',.56)
  if(b.address&&!b.plan?.open)book.digits(f,x,2.477,1.256,.155,b.address,'#f1ead7','#1d2a31')
}
function parkingBay(f,book,b,accent,detail){
  const {width:w,offset:x,open}=b.plan
  f.box(x,1.18,.072,w+.28,2.36,.15,white)
  if(open){
    f.panel(x,1.1,.16,w,2.2,'#25283a')
    f.panel(x,1.07,.168,w*.57,2.06,'#303049')
    f.box(x,.05,1.25,w,.095,2.5,'#746e70')
    f.box(x,2.39,1.22,w+.34,.2,2.5,white)
    for(const s of [-1,1]){
      f.box(x+s*w*.5,1.17,2.31,.16,2.34,.16,accent)
      f.box(x+s*w*.5,.41,1.18,.12,.82,2.33,tint(accent,.81))
      f.tube([x+s*w*.5,.64,2.31],[x+s*w*.5,2.31,1.82],.049,accent,5)
    }
    if(b.address)book.digits(f,x,2.39,2.49,.17,b.address,'#f1ead7','#1d2a31')
  }else{
    f.panel(x,1.14,.16,w,2.23,'#cfcbbf')
    if(detail)for(let j=0;j<5;j++){
      f.box(x,.244+j*.44,.167,w-.04,.408,.055,'#e7e3d8')
      if(j===4)for(let k=0;k<4;k++)f.panel(x+w*(k-1.5)/4,2.01,.202,w*.184,.21,'#53676b')
    }
  }
}
function apartments(q,book,w,floors,r,lod,accent){
  const n=Math.floor(w/4.1)
  if(n<1)return
  for(let j=0;j<floors;j++){
    const f=q.at(0,j*2.84,0)
    if(w>9){
      f.box(0,.065,.75,w,.15,1.56,white)
      f.box(0,2.74,.74,w,.16,1.58,accent)
      if(j){
        for(const y of [.28,1.09])f.box(0,y,1.49,w,.066,.06,'#405554')
        const count=Math.ceil(w/(lod?.6:.225))
        for(let k=0;k<count;k++)f.box((k/count-.5)*w,.685,1.49,.035,.85,.036,'#516460')
      }
    }
    for(let i=0;i<n;i++){
      const x=w*((i+.5)/n-.5)
      if(w>9){
        f.box(x-w/n/2+.1,1.42,1.4,.2,2.84,.2,white)
        f.panel(x-1.15,1.18,.055,1,2.12,accent)
      }
      windowBay(f,book,x+(w>9?.63:0),1.5,1.81,r,!lod,false,accent)
    }
  }
}

export function home(f,b,book,lod,world){
  const r=random(b.seed),walls=sidesOf(b.points),h=b.height-b.rise
  const [color,accent,tiles]=b.street==='WEBBER ST'&&webber[b.address]||
    [r.pick(paint),r.pick(trim),b.style[1]==='m'?'#a5b2ae':b.style[1]==='t'?'#ae6447':r.pick(['#716355','#696869','#5e5348','#7a7770'])]
  const wall=surface(color,b.style[2]==='w'?K.wood:b.style[2]==='b'?K.brick:K.stone)
  roof(f,b,walls,h,b.design==='carport'?surface(color,K.stone):wall,tiles,lod)
  if(b.kind===1&&b.plan?.drive)yard(f,b,walls,lod,world)
  if(b.kind===2&&lod<2){
    const s=walls.reduce((a,s)=>a.w>s.w?a:s)
    const face=f.at(s.x,0,s.z,s.yaw)
    for(const side of [-1,1])shrub(face,side*s.w*.32,2.42,Math.min(5,s.w*.19),.86,lod)
  }
  if(lod>1)return
  const plan=b.plan||{door:walls.indexOf(walls.reduce((a,s)=>a.w>s.w?a:s)),entry:0}
  const d=plan.drive
  if(d){
    const drive=f.at(d.x,0,d.z,d.yaw)
    drive.flat(0,.021,0,d.width,d.length,concrete)
    if(!lod)for(let z=-d.length/2+3;z<d.length/2;z+=3)drive.flat(0,.024,z,d.width,.025,'#998f7a')
  }
  const shutters=b.design==='court'
  for(const [i,s] of walls.entries()){
    const q=f.at(s.x,0,s.z,s.yaw),w=s.w
    if(w<1.2)continue
    if(b.kind===2){
      apartments(q,book,w,b.floors,r,lod,accent)
      continue
    }
    if(b.design==='carport')q.panel(0,.38,.025,w,.76,accent)
    const door=plan.door===i,garage=plan.garage===i&&plan.width
    if(door){
      entry(q,book,b,plan.entry,plan.open?white:accent)
      if(b.design==='arch')portico(q,plan.entry,garage?plan.offset:plan.entry,garage||0,color)
      if(b.design==='patio'){
        q.box(-w*.22,2.5,1,w*.55,.17,2,white)
        q.box(-w*.47,1.26,1.86,.12,2.52,.12,white)
        for(const x of [-w*.26,-w*.18]){
          q.box(x,.49,.64,.61,.09,.54,white)
          q.box(x,.79,.4,.61,.65,.071,white)
          for(const side of [-1,1])q.box(x+side*.25,.24,.81,.065,.49,.065,white)
        }
      }
      if(b.design==='court'){
        q.box(-w*.11,h+.74,-1.5,.77,2.28,.82,'#85817a')
        q.box(-w*.11,h+1.94,-1.5,.94,.14,.93,'#696561')
      }
    }
    if(garage)parkingBay(q,book,b,accent,!lod)
    for(let j=0;j<b.floors;j++){
      const cuts=[]
      if(!j&&door)cuts.push([plan.entry-1.18,plan.entry+1.18])
      if(!j&&door&&b.design==='patio')cuts.push([-w/2,-1.19])
      if(!j&&garage)cuts.push([plan.offset-garage/2-.21,plan.offset+garage/2+.21])
      cuts.sort((a,b)=>a[0]-b[0])
      let start=-w/2
      for(const [end,next] of [...cuts,[w/2,w/2]]){
        const span=end-start,n=Math.floor(span/2.16)
        const count=Math.min(n,Math.ceil(span/(door?5:5.7)))
        for(let k=0;k<count;k++){
          const x=start+span*(k+.5)/count
          const width=clamp(span/count-.95,1,door?2.93:1.89)
          windowBay(q,book,x,1.48+j*2.84,width,r,!lod,shutters,b.design==='court'?'#294337':accent)
          if(b.design==='siding'&&!lod)for(let k=0;k<5;k++)q.box(x,.99+k*.238,.093,width,.038,.056,white)
        }
        start=Math.max(start,next)
      }
    }
  }
}

function portico(f,door,garage,width,wall){
  const left=Math.min(garage-width/2-.23,door-1.06),right=Math.max(door+1.06,garage+width/2+.23)
  const x=(left+right)/2,w=right-left
  f.box(x,2.71,1.3,w,.4,.34,wall)
  f.face([[left,2.91,1.48],[right,2.91,1.48],[x,3.91,1.48]],surface(wall,K.wood,1))
  for(const edge of [left,right]){
    f.box(edge,1.29,1.28,.31,2.58,.42,wall)
    f.face([[edge,2.91,1.65],[x,3.91,1.65],[x,3.91,-2],[edge,2.91,-2]],'#766e65')
    f.tube([edge,2.91,1.65],[x,3.91,1.65],.094,white,5)
  }
  for(const side of [-1,1]){
    const post=door+side*.935
    f.box(post,1.26,1.31,.25,2.52,.37,wall)
    for(let k=0;k<6;k++){
      const a=k*Math.PI/12,b=a+Math.PI/12
      const arc=t=>[post-side*.46*(1-Math.cos(t)),2.035+.48*Math.sin(t),1.5]
      f.face([[post,2.55,1.5],arc(a),arc(b),[arc(b)[0],2.55,1.5]],wall)
    }
  }
}
function yard(f,b,walls,lod,world){
  const plan=b.plan,d=plan.drive,wall=walls[plan.door],r=random('yard'+b.seed)
  const walk=f.at(d.x,0,d.z,d.yaw),len=d.length,half=d.width/2
  const q=f.at(wall.x,0,wall.z,wall.yaw)
  const garden=b.design
  const x=plan.entry
  const tree=(x,z,h,oak=false)=>{
    const p=walk.at(x,0,z)
    if(!clearOfPavement(world,p))return
    if(oak)liveOak(p,h,r,lod)
    else palm(p,h,r,lod)
  }
  const side=plan.offset>0?-1:1
  if(garden==='court'){
    for(const s of [-1,1])tree(s*(half+1.93),len*.14,3.46)
    tree(-5.2,-len*.26,6)
  }else if(garden==='ranch'){
    tree(half+3.9,len*.21,7.7)
    tree(half+6.5,len*.11,8.9)
  }else if(garden==='arch'){
    tree(side*(half+3.8),-len*.13,6.3)
    tree(side*(half+5.87),len*.17,5.5)
  }else if(garden==='siding')tree(-half-2.91,.13*len,9.3,true)
  else if(garden==='patio')tree(half+3.43,.18*len,7.8)
  else if(r()<.53)tree(side*(half+2.46),.12*len,5.9)
  if(lod>1)return
  const from=forward(wall,wall.yaw,1.4,x),to=forward(d,d.yaw,-len/2+Math.min(4,len*.37))
  const dist=Math.hypot(to.x-from.x,to.z-from.z)
  if(dist>.6&&dist<12)f.at((from.x+to.x)/2,0,(from.z+to.z)/2,Math.atan2(to.x-from.x,to.z-from.z))
    .flat(0,.032,0,1.19,dist+.9,concrete)
  if(garden==='court')walk.flat(0,.027,-len*.235,Math.min(wall.w*.83,12),len*.32,concrete)
  if(garden==='carport'){
    const h=walk.at(0,0,-len/2)
    h.box(-half-.35,.21,2,.18,.42,4,'#325795')
    h.box(-half-2.17,.21,1.12,3.75,.42,.18,'#325795')
    shrub(h,-half-1.93,.72,2.8,.71,lod)
  }
  if(garden==='ranch'||garden==='court'){
    for(const s of [-1,1]){
      const center=s*(wall.w*.34)
      if(plan.door===plan.garage&&plan.width&&Math.abs(center-plan.offset)<half+1.5)continue
      shrub(q,center,.73,wall.w*.189,.86,lod)
    }
  }
  if(garden==='siding')shrub(q,-wall.w*.22,1.1,1.63,.87,lod)
}
