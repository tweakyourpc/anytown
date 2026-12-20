// White House residence, porticoes, colonnade terraces and (in the studio)
// grounds. Canonical copy: Anytown-assets/src/whitehouse.js re-exports this.
// Local +Z faces north; the game drawProp wrapper mirrors z for DC axes.
import {surface,metal,lit,pane,K} from './mesh.js'

const ft=.3048
export const whiteHouseDimensions=Object.freeze({
  length:168*ft, depth:85.5*ft, depthWithPorticoes:152*ft,
  parapetNorth:(50+4/12)*ft, roofNorth:(60+4/12)*ft,
  parapetSouth:60*ft, roofSouth:70*ft,
  porticoSouthWidth:61*ft, groundsAcres:18,
})
const {length:L,depth:D,parapetNorth:wallH,roofNorth:roofH}=whiteHouseDimensions
const white=surface('#f2eee3',K.hero,.42)
const trim=surface('#faf6ec',K.hero,.5)
const rust=surface('#e0d7bf',K.hero,.36)
const roofM=surface('#8fa39b',K.roof)
const glass=pane('#2e3f46')
const iron=metal('#2b2e33')
const grass=surface('#78945d',K.grass)
const lawn=surface('#84a266',K.grass)
const gravel='#c0ae90'
const asphalt=surface('#66686a',K.road)
const water=surface('#547f88',K.water)
const hedgeM=surface('#4b7044',K.leaf)
const trunkM=surface('#5b4b38',K.bark)
const tau=Math.PI*2

function column(f,x,z,y,h,r,lod,mat=trim){
  const n=[12,10,7][lod]
  f.cyl(x,y+h/2,z,r,h,mat,n,r*.85)
  if(lod<2){
    f.box(x,y+r*.7,z,r*2.2,r*1.4,r*2.2,mat)
    f.box(x,y+h-r*.6,z,r*2.35,r*1.2,r*2.35,mat)
  }
}
function disc(f,cx,cz,r,y,mat,n,a0=0,a1=tau){
  const p=f.at(cx,0,cz), steps=Math.max(2,Math.round(n*(a1-a0)/tau))
  const pt=a=>[r*Math.sin(a),y,r*Math.cos(a)]
  for(let i=0;i<steps;i++){
    const a=a0+(a1-a0)*i/steps,b=a0+(a1-a0)*(i+1)/steps
    p.face([[0,y,0],pt(a),pt(b)],mat)
  }
}
function band(f,cx,cz,rIn,rOut,y,mat,a0,a1,n){
  const p=f.at(cx,0,cz), steps=Math.max(2,Math.round(n*(a1-a0)/tau))
  const pt=(a,r)=>[r*Math.sin(a),y,r*Math.cos(a)]
  for(let i=0;i<steps;i++){
    const a=a0+(a1-a0)*i/steps,b=a0+(a1-a0)*(i+1)/steps
    p.face([pt(a,rIn),pt(a,rOut),pt(b,rOut),pt(b,rIn)],mat)
  }
}
function arcBand(f,cx,cz,r,y0,y1,mat,a0,a1,n){
  const p=f.at(cx,0,cz), steps=Math.max(2,Math.round(n*(a1-a0)/tau))
  const pt=(a,y)=>[r*Math.sin(a),y,r*Math.cos(a)]
  for(let i=0;i<steps;i++){
    const a=a0+(a1-a0)*i/steps,b=a0+(a1-a0)*(i+1)/steps
    p.face([pt(a,y0),pt(b,y0),pt(b,y1),pt(a,y1)],mat)
  }
}
function hipRoof(f,w,d,y0,y1,mat){
  const rw=(w-d)/2
  f.face([[-w/2,y0,d/2],[w/2,y0,d/2],[rw,y1,0],[-rw,y1,0]],mat)
  f.face([[w/2,y0,-d/2],[-w/2,y0,-d/2],[-rw,y1,0],[rw,y1,0]],mat)
  f.face([[w/2,y0,d/2],[rw,y1,0],[w/2,y0,-d/2]],mat)
  f.face([[-w/2,y0,-d/2],[-rw,y1,0],[-w/2,y0,d/2]],mat)
}
function windows(wall,xs,y,w,h,lod,pediment=false){
  xs.forEach((x,i)=>{
    wall.panel(x,y,.07,w,h,(i*5+Math.round(y))%6===0?lit('#e8b96a',.45):glass)
    if(lod<2){
      wall.box(x,y-h/2-.07,.09,w+.3,.14,.18,trim)
      if(pediment&&!lod){
        if(i%2)wall.box(x,y+h/2+.13,.09,w+.34,.17,.18,trim)
        else wall.face([[x-w/2-.2,y+h/2+.04,.08],[x+w/2+.2,y+h/2+.04,.08],[x,y+h/2+.58,.08]],trim)
      }else wall.box(x,y+h/2+.07,.08,w+.24,.12,.16,trim)
    }
  })
}
function tree(f,x,z,lod,big=false,special=false){
  const s=big?1.35:1
  f.cyl(x,1.9*s,z,.32*s,3.8*s,trunkM,5)
  const mat=special?surface('#3d6139',K.leaf):surface('#5f824b',K.leaf)
  f.ball(x,(3.8+2.6)*s,z,3.3*s,3.5*s,3.3*s,mat,[6,6,5][lod],[4,4,3][lod],false)
}
function fence(f,lod){
  const runs=[]
  const seg=(x1,z1,x2,z2)=>runs.push([x1,z1,x2,z2])
  seg(-120,130,-6,130);seg(6,130,120,130)
  seg(-120,-140,-120,130);seg(120,-140,120,130)
  seg(-120,-140,-6,-140);seg(6,-140,120,-140)
  for(const [x1,z1,x2,z2] of runs){
    const alongX=z1===z2,len=Math.hypot(x2-x1,z2-z1),cx=(x1+x2)/2,cz=(z1+z2)/2
    for(const y of [.72,1.18])f.box(cx,y,cz,alongX?len:.07,.07,alongX?.07:len,iron)
    if(!lod)for(let d=12;d<len;d+=24){
      const t=d/len
      f.box(x1+(x2-x1)*t,.65,z1+(z2-z1)*t,.14,1.3,.14,iron)
    }
  }
}

function facade(f,side,lod){
  const wall=f.at(0,0,side*D/2,side>0?0:Math.PI)
  const pitch=L/11, bays=Array.from({length:11},(_,i)=>(i-5)*pitch)
  const flanking=bays.filter((_,i)=>i<4||i>6)
  if(side>0){
    windows(wall,bays,11.3,1.3,2.0,lod)
    windows(wall,bays,6.3,1.5,3.2,lod,true)
    if(lod<2)windows(wall,bays,1.7,1.1,1.6,lod)
    wall.panel(0,5.1,.09,2.4,3.6,surface('#3a3128',K.wood))
    if(!lod)wall.panel(0,7.35,.09,2.0,.7,glass)
  }else{
    windows(wall,flanking,11.3,1.3,2.0,lod)
    windows(wall,flanking,6.3,1.5,3.2,lod,true)
    if(lod<2)windows(wall,flanking,1.7,1.1,1.6,lod)
  }
  if(lod<2)for(let i=0;i<12;i++){
    const x=-pitch*5.5+i*pitch
    wall.box(x,8.6,.05,.34,10.2,.08,white)
  }
}

function northPortico(f,lod){
  const z0=D/2, front=z0+8, half=6
  f.box(0,1.6,z0+4,17,3.2,9.5,rust)
  f.box(0,3.28,z0+4,17.4,.16,9.9,trim)
  for(let i=0;i<8;i++)f.box(0,3.2-(i+.5)*.4,z0+8.75+i*.55,7,.4,.55,rust)
  const xs=[-half,-2,2,half]
  for(const x of xs)column(f,x,front,3.36,9.3,.58,lod)
  for(const s of [-1,1])for(const dz of [3.1,6.2])column(f,s*half,front-dz,3.36,9.3,.58,lod)
  f.box(0,13.05,z0+4.1,15.4,.85,9.4,white)
  f.box(0,12.5,z0+4.1,15.7,.3,9.7,trim)
  f.face([[-7.7,13.45,front+.75],[7.7,13.45,front+.75],[0,15.25,front+.75]],white)
  f.face([[-7.7,13.45,front+.2],[0,15.25,front+.2],[7.7,13.45,front+.2]],trim)
  f.face([[-7.7,13.45,front+.75],[0,15.25,front+.75],[0,15.25,front+.2],[-7.7,13.45,front+.2]],trim)
  f.face([[0,15.25,front+.75],[7.7,13.45,front+.75],[7.7,13.45,front+.2],[0,15.25,front+.2]],trim)
  if(lod<2){
    for(const s of [-1,1])f.box(s*7.45,13.95,z0+4.1,.22,.9,8.6,trim)
    f.box(0,10.6,front-1.2,.34,.62,.34,iron)
    f.ball(0,10.25,front-1.2,.3,.3,.3,lit('#ffdba1',.9),7,5)
    f.pool(0,z0+4,9,'#ffce85',.65)
  }
}

function southPortico(f,lod){
  const cz=-D/2, R=whiteHouseDimensions.porticoSouthWidth/2, n=[36,28,18][lod]
  f.cyl(0,1.7,cz,R,3.4,rust,n)
  disc(f,0,cz,R+.25,3.46,trim,n,Math.PI-1.42,Math.PI+1.42)
  const bowR=4.2
  for(let i=0;i<12;i++){
    const a=-1.35+2.7*i/12,b=-1.35+2.7*(i+1)/12
    const pt=(ang,y)=>[bowR*Math.sin(ang),y,cz-bowR*Math.cos(ang)]
    f.face([pt(a,0),pt(b,0),pt(b,3.4),pt(a,3.4)],rust)
    f.face([pt(a,3.4),pt(b,3.4),pt(b,13.7),pt(a,13.7)],white)
  }
  for(const a of [-.7,0,.7]){
    const w=f.at(bowR*Math.sin(a),0,cz-bowR*Math.cos(a),Math.PI-a)
    w.panel(0,a?6.3:5.2,.07,a?1.4:2.2,a?3.2:3.6,a?glass:surface('#3a3128',K.wood))
    if(!a&&lod<2)w.panel(0,11.3,.07,1.3,2.0,glass)
  }
  for(let i=0;i<6;i++){
    const a=Math.PI-1.31+i*2.62/5
    column(f,(R-.7)*Math.sin(a),cz+(R-.7)*Math.cos(a),3.4,9.3,.56,lod)
  }
  arcBand(f,0,cz,R+.15,12.7,13.55,white,Math.PI-1.42,Math.PI+1.42,n)
  disc(f,0,cz,R+.45,13.62,trim,n,Math.PI-1.42,Math.PI+1.42)
  if(lod<2){
    arcBand(f,0,cz,R+.28,13.62,14.45,trim,Math.PI-1.3,Math.PI+1.3,n)
    for(const s of [-1,1]){
      f.box(s*13.5,11.8,cz-3.2,.3,.5,.3,iron)
      f.ball(s*13.5,11.4,cz-3.2,.26,.26,.26,lit('#ffdba1',.9),6,4)
    }
    f.pool(0,cz-4,10,'#ffce85',.65)
  }
  for(const s of [-1,1])for(let i=0;i<9;i++)
    f.box(s*8.2,3.05-i*.34,-D/2-9.4-i*.85,3.4,.32,.9,rust)
}

function colonnade(f,side,lod){
  const cx=side*(L/2+13), cz=0
  f.box(cx,2.3,cz,26,4.6,3.6,white)
  f.box(cx,.25,cz,26.5,.5,7.4,trim)
  f.box(cx,4.75,cz,26.5,.35,7.4,trim)
  if(lod<2)for(let i=0;i<8;i++)for(const s of [-1,1])
    column(f,cx-11.4+i*3.25,s*3.2,.5,3.9,.27,lod)
  if(!lod)for(let i=0;i<6;i++)for(const s of [-1,1])
    f.panel(cx-9.5+i*3.8,2.5,s*1.84,1.1,1.9,glass)
}

function fountain(f,x,z,r,lod,jets=1){
  const n=[28,22,14][lod]
  f.cyl(x,.3,z,r,.6,trim,n)
  disc(f,x,z,r-.8,.52,water,n)
  if(lod<2){
    f.cyl(x,1.75,z,.08,2.4,lit('#a8c8c4',.3),6)
    f.ball(x,3.05,z,.62,.38,.62,lit('#a8c8c4',.3),7,4)
    if(jets>1)for(let i=0;i<8;i++){
      const a=i*tau/8
      f.cyl(x+(r-.24)*Math.sin(a),1.05,z+(r-.24)*Math.cos(a),.05,1.3,lit('#a8c8c4',.3),5)
    }
  }
}

export function whiteHouse(f,_lot,_book,lod,opts={}){
  const n=[64,48,32][lod]
  if(opts?.grounds!==false){
    f.box(0,-.22,-5,240,.45,270,grass)
    f.box(0,.015,-5,238,0.03,268,lawn)
  }
  f.box(0,wallH/2,0,L,wallH,D,white)
  for(const s of [-1,1]){
    facade(f,s,lod)
    f.box(0,1.7,0,L+.18,3.4,D+.18,rust)
  }
  f.box(0,3.5,0,L+.3,.26,D+.3,trim)
  f.box(0,13.62,0,L+.5,.42,D+.5,trim)
  if(!lod)for(let i=0;i<33;i++){
    const x=-L/2+1+i*(L-2)/32
    for(const s of [-1,1])f.box(x,13.32,s*(D/2+.28),.42,.26,.12,trim)
  }
  f.box(0,wallH-.35,0,L+.3,.75,D+.3,white)
  hipRoof(f,L-1.4,D-1.4,wallH-.25,roofH,roofM)
  if(lod<2)for(const x of [-20,-12,-4,4,12,20])f.box(x,roofH-.5,0,1.25,2.6,1.25,white)
  else for(const x of [-12,12])f.box(x,roofH-.5,0,1.25,2.6,1.25,white)
  f.shade(0,0,L+10,D+30,.5)
  northPortico(f,lod)
  southPortico(f,lod)
  colonnade(f,-1,lod)
  colonnade(f,1,lod)
  f.box(-56,2.4,-12.5,14,4.8,22,white)
  f.box(-56,4.95,-12.5,14.5,.35,22.5,trim)
  if(lod<2){
    const south=f.at(0,0,-23.55,Math.PI),west=f.at(-63.05,0,0,Math.PI/2)
    for(let i=0;i<4;i++){
      south.panel(60.5-i*3.2,2.4,0,1.5,2.0,glass)
      west.panel(19-i*4.6,2.4,0,1.5,2.0,glass)
    }
  }
  if(opts?.grounds!==false){
  f.box(65,.06,0,26,.1,36,gravel)
  f.box(0,.05,64,7,.04,106,gravel)
  f.box(0,.05,28,7,.04,14,gravel)
  band(f,0,14,44,51,.035,asphalt,-1.54,1.54,n)
  disc(f,0,44,12,.03,gravel,n)
  fountain(f,0,44,8.5,lod)
  band(f,0,-52,30,37,.035,asphalt,0,tau,n)
  f.box(0,.04,-95,240,.05,7,asphalt)
  f.box(0,.045,-91.5,7,.04,8,gravel)
  f.box(0,.045,-25,6,.04,7,gravel)
  disc(f,0,-108,13,.03,gravel,n)
  fountain(f,0,-108,9.5,lod,8)
  for(const s of [-1,1]){
    const g=f.at(s*59,.55,-28)
    g.box(0,0,-10,38,.1,1.1,hedgeM);g.box(0,0,10,38,.1,1.1,hedgeM)
    g.box(-19,0,0,1.1,.1,20,hedgeM);g.box(19,0,0,1.1,.1,20,hedgeM)
    if(lod<2){g.flat(0,.03,0,36,2.2,gravel);g.flat(0,.03,0,2.2,18,gravel)}
  }
  const place=(x,z,big=false,special=false)=>{
    if(Math.hypot(x,z-14)>42&&Math.hypot(x,z-14)<54&&z>14)return
    if(Math.abs(x)<9&&z>18)return
    if(Math.hypot(x,z-44)<15||Math.hypot(x,z+108)<16)return
    const dRing=Math.hypot(x,z+52)
    if(dRing>27&&dRing<40)return
    if(Math.abs(z+95)<7)return
    tree(f,x,z,lod,big,special)
  }
  for(const sx of [-1,1])for(let i=0;i<5;i++)for(let j=0;j<4;j++){
    const jx=Math.sin(i*7.3+j*3.1)*3,jz=Math.cos(i*5.7+j*9.4)*3
    place(sx*(62+i*13)+jx,34+j*24+jz)
    place(sx*(48+i*14)+jx,-34-j*22+jz,j===1)
  }
  place(-14,-25,true,true);place(14,-25,true,true)
  fence(f,lod)
  if(lod<2)for(const [x,z] of [[-54,84],[34,-118]]){
    f.cyl(x,15,z,.13,30,metal('#c9ced2'),6)
    f.ball(x,30.25,z,.3,.3,.3,metal('#c9a640'),6,4)
    const stripe=[surface('#a63a42',K.cloth),surface('#e8e4da',K.cloth),surface('#a63a42',K.cloth)]
    stripe.forEach((m,i)=>f.box(x+2.4,29.25-i*.82,z,4.8,.78,.06,m))
    f.box(x+1.25,28.85,z+.05,2.3,1.55,.07,surface('#2c3e63',K.cloth))
  }else for(const [x,z] of [[-54,84],[34,-118]])f.cyl(x,15,z,.13,30,metal('#c9ced2'),5)
  }
}
