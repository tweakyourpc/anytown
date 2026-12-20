// Anytown Holodeck: search the registry, watch the exhibit materialize on
// the pad in stages — cyber grid, glyph cloud, pixel voxels, then the real
// display model (drawBird folded display, as at the zoo). Animals without
// display geometry (horse/cow rides) stop at a solid pixel-stage body: the
// holodeck shows honestly how far the prototype has got. Display scale is
// x2.6 so a sparrow reads from the pad edge. Forward for the exhibit is -Z
// local (it faces whoever walks up to the zoo entrance pad).
import {K,lit,metal,surface} from './mesh.js'
import {random} from './math.js'
import {animalById} from './animals.js'
import {drawBird} from './wildlife.js'
import {models} from './models.js'

export const HOLODECK_STAGES=['cyber grid','glyphs','pixels','material']
const cyan=lit('#39e6ff',1.15), cyanDim=lit('#1d7f99',.7)
const padM=metal('#232a30'), darkM=metal('#39424a')

function volume(sp){
  const s=Math.min((sp.size||1.35)*2.6,4.4)
  const colour=sp.body||(sp.id==='cow'?'#7a5238':'#9a6b46')
  if(sp.lizard){
    return {colour,s,parts:[
      {c:[0,.16*s,0],r:[.1*s,.055*s,.26*s]},
      {c:[0,.18*s,-.24*s],r:[.07*s,.05*s,.08*s]}],
      tail:[[0,.15*s,.24*s],[0,.07*s,.62*s]],neck:[[0,.17*s,-.16*s],[0,.18*s,-.22*s]],legs:false}
  }
  if(!sp.size){ // horse / cow: a ride, not a display model yet
    return {colour,s,parts:[
      {c:[0,1.15,0],r:[.52,1.05,.5]},
      {c:[0,1.62,-1.3],r:[.3,.38,.28]}],
      tail:[[0,1.35,1.0],[0,.75,1.25]],neck:[[0,1.45,-.8],[0,1.6,-1.15]],legs:true}
  }
  const bodyY=(sp.leg||.12)*s+.5*s,headY=bodyY+(sp.neck||0)*s+.16*s
  return {colour,s,parts:[
    {c:[0,bodyY,0],r:[.16*s,.14*s,.32*s]},
    {c:[0,headY,-.3*s],r:[.1*s,.1*s,.11*s]}],
    neck:[[0,bodyY+.07*s,-.14*s],[0,headY-.04*s,-.26*s]],
    tail:[[0,bodyY+.03*s,.32*s],[0,bodyY-.06*s,.58*s]],legs:false}
}
const inside=(v,parts)=>parts.some(p=>{
  const q=p.r.map((r,i)=>((v[i]-p.c[i])/r)**2)
  return q[0]+q[1]+q[2]<=1
})
function samples(sp,count,seed){
  const vol=volume(sp),r=random('holodeck:'+sp.id+':'+seed),pts=[]
  const all=[...vol.parts]
  let guard=count*30
  while(pts.length<count&&guard-->0){
    const part=vol.parts[Math.floor(r()*vol.parts.length)]
    const v=part.c.map((c,i)=>c+(r()*2-1)*part.r[i])
    if(inside(v,all))pts.push(v)
  }
  const [a,b]=vol.tail,steps=Math.max(2,Math.floor(count/8))
  for(let i=0;i<=steps;i++)pts.push(a.map((v,k)=>v+(b[k]-v)*i/steps))
  if(vol.neck){const [na,nb]=vol.neck,nSteps=Math.max(2,Math.floor(count/10))
    for(let i=0;i<=nSteps;i++)pts.push(na.map((v,k)=>v+(nb[k]-v)*i/nSteps))}
  if(vol.legs)for(const sx of [-1,1])for(const sz of [-1,1])
    for(let y=.12;y<1.05;y+=.3)pts.push([sx*.38,y,sz*.72])
  return {pts,vol}
}
function ring(f,r,y,mat,seg=28,rad=.035){
  for(let i=0;i<seg;i++){
    const a=i/seg*Math.PI*2,b=(i+1)/seg*Math.PI*2
    f.tube([Math.sin(a)*r,y,Math.cos(a)*r],[Math.sin(b)*r,y,Math.cos(b)*r],rad,mat,4,rad,false,false)
  }
}
function arch(f,mat){
  for(let i=0;i<18;i++){
    const a=i/18*Math.PI,b=(i+1)/18*Math.PI
    f.tube([Math.cos(a)*2.9,Math.sin(a)*2.9,0],[Math.cos(b)*2.9,Math.sin(b)*2.9,0],.05,mat,5,.05,false,false)
  }
}
function chamber(f,lod){
  f.cyl(0,.03,0,5.25,.06,darkM,36)
  const panelM=surface('#2b3844',K.metal)
  for(let i=0;i<12;i++){
    const a=i/12*Math.PI*2
    if(Math.abs(Math.atan2(Math.sin(a-Math.PI),Math.cos(a-Math.PI)))<.42)continue
    const p=f.at(Math.sin(a)*5.2,0,Math.cos(a)*5.2,a)
    p.box(0,2.3,0,2.62,4.6,.22,panelM)
    if(lod<2){
      p.box(0,3.55,.13,2.62,.07,.03,cyanDim)
      p.box(-1.28,2.3,.13,.06,4.6,.03,cyanDim)
    }
  }
  f.cyl(0,4.72,0,5.4,.24,darkM,28)
  ring(f,2.3,4.55,cyan,28,.05)
  f.ball(0,4.5,0,.5,.32,.5,lit('#bfefff',1.1),12,6)
  if(lod<2)for(let i=0;i<4;i++){
    const a=i*Math.PI/2+.4
    f.tube([Math.sin(a)*2.3,4.5,Math.cos(a)*2.3],[Math.sin(a)*2.95,.18,Math.cos(a)*2.95],.028,cyanDim,4,.028,false,false)
    f.ball(Math.sin(a)*2.3,4.5,Math.cos(a)*2.3,.13,.13,.13,cyan,7,5)
  }
}
export function drawHolodeck(f,o,book,lod){
  if(!o.bare)chamber(f,lod)
  f.cyl(0,.07,0,3.3,.14,padM,36)
  ring(f,3.05,.15,cyan,36,.045)
  if(lod===2){
    if(o.exhibit?.stage>=2){
      const sp=o.exhibit.species?animalById(o.exhibit.species):{id:'design:'+(o.exhibit.model||'x'),size:1.1,leg:.35,neck:.08,body:'#59c8e8'}
      const vol=volume(sp)
      for(const p of vol.parts)f.ball(p.c[0],p.c[1],p.c[2],p.r[0],p.r[1],p.r[2],surface(vol.colour,K.paint),8,5,false)
    }
    return
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    f.box(sx*2.95,.55,sz*2.95,.3,1.1,.3,darkM)
    f.ball(sx*2.95,1.18,sz*2.95,.1,.1,.1,cyan,6,4)
  }
  if(o.door!==2){
    const t=o.doorT||0,leafM=metal('#6a7076'),trimM=metal('#3a4046')
    for(const s of [-1,1]){
      const x=s*(2.6-1.75*t)
      f.box(x,1.7,-5.5,1.7,3.4,.16,leafM)
      f.box(x,2.1,-5.4,1.3,1.1,.05,trimM)
      f.box(x-s*.78,1.7,-5.4,.08,3.4,.06,cyanDim)
    }
  }
  f.box(0,1.05,-3.62,.14,2.1,.14,darkM);f.box(0,1.05,3.62,.14,2.1,.14,darkM)
  f.box(0,2.15,-3.62,4.8,1.05,.12,padM)
  if(book){
    const stage=o.exhibit?HOLODECK_STAGES[Math.min(o.exhibit.stage,3)]:'READY'
    const sp=o.exhibit?.species?animalById(o.exhibit.species):null
    const label=sp?sp.common:(o.exhibit?.label||'')
    book.write(f.at(0,0,-3.62,Math.PI),0,2.15,.08,4.6,.9,label?`${label.toUpperCase()} · ${stage.replace('cyber grid','GRID').toUpperCase()}`:'HOLODECK · READY',padM.color,'#39e6ff','bold','SEARCH · PHASE IN · MATERIALIZE',.8,true)
  }
  const stage=o.exhibit?.stage
  if(stage===undefined||stage===0){
    for(const r of [1.1,2,2.85])ring(f,r,.17,cyanDim,28)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      f.tube([0,.17,0],[Math.sin(a)*2.95,.17,Math.cos(a)*2.95],.028,cyanDim,4,.028,false,false)
    }
    arch(f,cyanDim)
    return
  }
  const sp=o.exhibit.species?animalById(o.exhibit.species):null
  const spec=sp||{id:'design:'+(o.exhibit.model||o.exhibit.label||'x'),size:1.1,leg:.35,neck:.08,body:'#59c8e8'}
  if(!spec)return
  if(stage<3){
    for(const r of [1.1,2,2.85])ring(f,r,.17,cyanDim,28)
  }
  const g=f.at(0,0,0,.6)
  if(stage===1){
    const {pts}=samples(spec,240,'glyph')
    const m=lit('#7fd8ff',.85)
    for(const p of pts)g.box(p[0],p[1]+.14,p[2],.11,.11,.11,m)
  }else if(stage===2){
    const vol=volume(spec),step=lod?.42:.3
    const m=surface(vol.colour,K.paint)
    const xs=[...vol.parts,...vol.parts.map(p=>({c:p.c,r:p.r}))]
    const lo=vol.parts.reduce((a,p)=>p.c.map((c,i)=>Math.min(a[i],c-p.r[i])),[9,9,9])
    const hi=vol.parts.reduce((a,p)=>p.c.map((c,i)=>Math.max(a[i],c+p.r[i])),[-9,-9,-9])
    for(let x=lo[0];x<=hi[0];x+=step)for(let y=Math.max(lo[1],.1);y<=hi[1];y+=step)for(let z=lo[2];z<=hi[2];z+=step)
      if(inside([x,y,z],xs))g.box(x,y+.14,z,step*.92,step*.92,step*.92,m)
    const [a,b]=vol.tail,steps=Math.max(2,Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/step))
    for(let i=0;i<=steps;i++)g.box(a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps+.14,a[2]+(b[2]-a[2])*i/steps,step*.9,step*.9,step*.9,m)
    if(vol.neck){const [na,nb]=vol.neck,nSteps=Math.max(2,Math.floor(Math.hypot(nb[0]-na[0],nb[1]-na[1],nb[2]-na[2])/step))
      for(let i=0;i<=nSteps;i++)g.box(na[0]+(nb[0]-na[0])*i/nSteps,na[1]+(nb[1]-na[1])*i/nSteps+.14,na[2]+(nb[2]-na[2])*i/nSteps,step*.9,step*.9,step*.9,m)}
    if(vol.legs)for(const sx of [-1,1])for(const sz of [-1,1])g.box(sx*.38,.55,sz*.72,.24,1.1,.24,m)
  }else if(sp?.size){
    drawBird(g.at(0,.14,0,Math.PI),{...sp,size:sp.size*2.6},true)
  }else if(o.exhibit.model&&models[o.exhibit.model]){
    g.at(0,.14,0,0).model(models[o.exhibit.model])
  }else{
    const vol=volume(spec),m=surface(vol.colour,K.paint)
    for(const p of vol.parts)g.ball(p.c[0],p.c[1]+.14,p.c[2],p.r[0],p.r[1],p.r[2],m,10,7,false)
    if(vol.legs)for(const sx of [-1,1])for(const sz of [-1,1])g.box(sx*.38,.6,sz*.72,.26,1.2,.26,m)
  }
}
export function holodeckExhibitVolume(sp){
  const {parts}=volume(sp)
  return parts
}
