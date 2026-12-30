import {K,surface,tint} from './mesh.js'
import {TAU} from './math.js'

const bark=surface(0x665040,K.bark)
const plates=surface(0xffffff,K.bark,2),straw=surface(0x66523f,K.bark,3),cone=surface(0x6b4630,K.bark),moss=surface(0x838c78,K.bark,4)
const white=0xffffff
const leaf=surface(white,K.leaf)
const twig=(f,a,b,w,tip=w*.35)=>f.tube(a,b,w,bark,4,tip,false)

// A cloud of leaves with an uneven outline: light on top, dark underneath.
function puff(f,x,y,z,w,h,steps,rings,seed=0){
  const at=(i,j)=>{
    const a=TAU*(i%steps)/steps,t=Math.PI*(j/rings-.5)
    const k=1+.13*Math.sin(a*3+seed*2.1+t)+.09*Math.sin(a*2-seed*1.7+t*3),u=Math.cos(t)*k
    return [x+w*u*Math.cos(a),y+h*Math.sin(t)*(t<0?.72:1)*(.94+.06*k),z+w*u*Math.sin(a)]
  }
  const out=p=>{const n=[(p[0]-x)/w,(p[1]-y)/h+.12,(p[2]-z)/w],l=Math.hypot(...n)||1;return n.map(v=>v/l)}
  for(let j=0;j<rings;j++){
    const m=tint(white,.64+.36*Math.min(1,(j+.7)/(rings-.4)))
    for(let i=0;i<steps;i++){
      const q=[at(i+1,j),at(i,j),at(i,j+1),at(i+1,j+1)]
      // The ends are points: a triangle is enough.
      const v=j===0?[q[1],q[2],q[3]]:j===rings-1?[q[0],q[1],q[2]]:q
      f.face(v,m,undefined,v.map(out))
    }
  }
}

// Loose leaves at the edge of a cloud break its outline.
function spray(f,x,y,z,w,h,n,size,r){
  for(let i=0;i<n;i++){
    const a=r()*TAU,t=r.range(-.35,1),c=Math.sqrt(1-t*t*.8),s=size*r.range(.75,1.25)
    f.at(x+w*c*Math.cos(a),y+h*t*.9,z+w*c*Math.sin(a),r()*TAU)
      .face([[-s/2,-s*.4,.12*s],[s/2,-s*.4,.12*s],[s/2,s*.4,-.12*s],[-s/2,s*.4,-.12*s]],leaf)
  }
}

// How a crown sits: middle height, half height, and where the limbs leave the trunk.
const habit={round:[.64,.35,.3],oval:[.62,.37,.27],low:[.69,.27,.2],roots:[.66,.3,.22]}
function crown(f,kind,lod,r,bare){
  const [y,h,base]=habit[kind],near=!lod
  if(kind==='roots'&&lod<2)for(let i=0;i<8;i++){
    const g=f.at(0,0,0,i*2.4),knee=[0,.24,.16]
    twig(g,[0,.43,0],knee,.023,.016)
    twig(g,knee,[0,-.07,.25],.016)
  }
  f.cyl(0,.29,0,kind==='low'?.026:.021,.62,bark,near?7:3,.012,false)
  if(lod===2&&!bare){puff(f,0,y,0,.45,h,6,3,2);return}
  const count=near?9:lod===1?5:4
  if(!bare)puff(f,0,y-.02,0,.33,h*.85,near?8:6,near?4:3,1)
  for(let i=0;i<count;i++){
    const a=i*2.4,g=f.at(0,0,0,a),t=(i+.5)/count
    // Clouds wind around the middle from the skirt to the top.
    const d=.31*Math.sqrt(1-(t*.96)**2),top=y+h*(t*1.12-.5),knee=[d*.6,top-.13,.03],end=[d,top,0]
    if(near||bare){
      twig(g,[0,base+t*.19,0],knee,.013,.008)
      twig(g,knee,end,.008)
      if(lod<2&&bare)for(const side of [-1,1]){
        twig(g,knee,[d*1.25,top+.07,.12*side],.006)
        if(near)twig(g,end,[d+.05,top+.13,-.09*side],.004)
      }
    }
    if(bare)continue
    const w=near?r.range(.15,.2):.21,q=h*(near?.4:.5)
    puff(g,d,top,0,w,q,near?7:5,near?4:3,i)
    if(near)spray(g,d,top,0,w,q,5,.13,r)
  }
}

// A pine carries flat clouds of needles on a long bare trunk. Its cones and needles lie around it.
function pine(f,lod,r){
  f.cyl(0,.45,0,.021,.92,plates,lod?4:9,.008,false)
  const n=[10,5,2][lod]
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,y=.55+.39*t,d=(1-t*.9)*(.17+.14*((i*7)%3)/2),g=f.at(0,0,0,i*2.4+.4),w=lod===2?.34-.12*t:.19-.07*t+.05*lod
    if(!lod)g.tube([0,y-.09,0],[d,y-.01,0],.008,plates,4,.003,false)
    puff(g,lod===2?0:d,y,0,w,lod===2?.12:.058,lod?5:7,lod?2:3,i)
    if(lod)continue
    spray(g,d,y,0,w,.06,6,.1,r)
    // Needles stand in brushes at the end of a twig.
    for(let k=0;k<7;k++){const a=k*TAU/7;g.face([[d+w*.7,y,0],[d+w*.7,y,0],[d+w*(.95+.25*Math.cos(a)),y+.035+.03*Math.sin(a*2),w*.5*Math.sin(a)],[d+w*(.9+.2*Math.cos(a)),y+.02,w*.42*Math.sin(a+.3)]],tint(white,.86))}
    if(i%2)g.ball(d+w*.55,y-.045,.02,.011,.0062,.011,cone,6,4)
  }
  if(lod)return
  for(let i=0;i<16;i++){
    const a=r()*TAU,d=r.range(.02,.3),s=r.range(.1,.2)
    f.at(d*Math.cos(a),.0049+.0001*i,d*Math.sin(a),r()*TAU).face([[-s,0,s],[s,0,s],[s,0,-s],[-s,0,-s]],straw,undefined,[[0,1,0],[0,1,0],[0,1,0],[0,1,0]])
  }
  for(let i=0;i<9;i++){const a=r()*TAU,d=r.range(.05,.33);f.ball(d*Math.cos(a),.0075,d*Math.sin(a),.012,.0038,.0085,cone,6,4)}
}

// Spanish moss: gray beards that hang from the limbs, longest under the skirt of the crown.
function beards(f,kind,lod,r){
  if(lod===2)return
  const [y,h]=habit[kind]
  for(let i=0;i<(lod?22:84);i++){
    const a=i*2.4,d=r.range(.08,.46),long=r.range(.09,.3)*(lod?1.15:1),w=(lod?.034:.021)*r.range(.7,1.5),top=y-h*.55*Math.sqrt(1-(d/.5)**2)+r.range(.01,.09)
    const g=f.at(d*Math.cos(a),top,d*Math.sin(a),r()*TAU),n=[[0,.6,.8],[0,.6,.8],[0,.6,.8],[0,.6,.8]]
    g.face([[-w*.8,-long,0],[w*.8,-long,0],[w,0,0],[-w,0,0]],moss,undefined,n)
    if(!lod)g.face([[0,-long*.8,-w*.7],[0,-long*.8,w*.7],[0,0,w*.8],[0,0,-w*.8]],moss,undefined,n)
  }
}

// Kudzu swallows a tree whole: a green robe from the top to the ground.
function robe(f,lod,r){
  if(lod===2){puff(f,0,.5,0,.36,.52,6,3,1);return}
  const n=lod?5:11
  puff(f,0,.45,0,.3,.55,lod?6:9,lod?3:5,2)
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,g=f.at(0,0,0,i*2.4),d=.3*(1-t*.75)
    puff(g,d,.1+.78*t,0,.2-.07*t,.17,lod?5:7,3,i)
    if(!lod)spray(g,d,.1+.78*t,0,.19,.16,7,.085,r)
  }
}
function vines(f,lod,r){
  puff(f,0,.12,0,.46,.5,lod?6:9,lod?2:3,3)
  if(lod)return
  for(let i=0;i<5;i++)puff(f.at(0,0,0,i*2.4),.32,.1,0,.24,.42+.25*(i%2),7,3,i)
  spray(f,0,.2,0,.52,.5,26,.16,r)
}

// Spruce and fir: skirts of branches that hang, each with a torn edge.
function spire(f,lod){
  const start=.09,n=[9,5,3][lod],steps=[10,6,5][lod]
  f.cyl(0,start/2,0,.022,start+.06,bark,lod?3:6,.018,false)
  for(let i=0;i<n;i++){
    const t=i/n,y=start+(1-start)*t,h=(1-start)*Math.min(1.9/n,1-t),w=.47*(1-t)**.86,g=f.at(0,0,0,i*2.4)
    const rim=k=>{const a=TAU*(k%(steps*2))/(steps*2),tip=k%2?1:.74;return [w*tip*Math.cos(a),y-(k%2?.028:-.012),w*tip*Math.sin(a)]}
    const m=tint(white,.7+.3*t),up=p=>{const l=Math.hypot(p[0],p[2])||1,v=[p[0]/l*.8,.6,p[2]/l*.8];return v}
    for(let k=0;k<steps*2;k++){const a=rim(k+1),b=rim(k),top=[0,y+h,0];g.face([a,b,top],m,undefined,[up(a),up(b),[0,1,0]])}
  }
}

function palm(f,lod){
  f.cyl(0,.405,0,.038,.86,bark,lod?4:8,.026,false)
  for(let i=0;i<[15,9,5][lod];i++){
    const g=f.at(0,.84,0,i*2.4),h=.13-i%4*.052
    const m=tint(white,.98-i%4*.072)
    g.face([[-.014,0,0],[.014,0,0],[.078,h,.25],[-.078,h,.25]],m)
    if(lod)g.face([[-.078,h,.25],[.078,h,.25],[0,2*h-.16,.5]],m)
    else for(let j=-3;j<=3;j++)g.face([[j*.022-.012,h,.25],[j*.022+.012,h,.25],[j*.042,2*h-.13,.51-.024*Math.abs(j)]],m)
  }
}

function rosette(f,kind,lod,r){
  if(kind==='pear'){
    for(let i=0;i<(lod?3:6);i++){
      const g=f.at(0,0,0,i*2.4)
      g.ball(.09,.22,0,.15,.27,.061,white,5,4)
      g.ball(.22,.56,0,.13,.2,.052,0xeaeaea,5,4)
      if(i%2)g.ball(.21,.83,0,.085,.15,.04,white,5,3)
    }
    return
  }
  for(let i=0;i<(lod?8:21);i++){
    const g=f.at(0,0,0,i*2.4),d=r.range(.08,.5),h=1-d*1.3
    if(kind==='ocotillo'){
      g.tube([0,0,0],[0,h,d],.012,white,3,.005,false)
      if(!lod)g.cyl(0,h,d,.017,.05,surface(0xc14727,K.bark),4,.004)
    }else g.face([[0,0,0],[.064,h*.46,d*.64],[0,h,d],[-.064,h*.46,d*.64]],tint(white,r.range(.68,1)))
  }
}

// Blades take the light of the open sky, whichever way they face.
const sun=[[0,.9,.4],[0,.9,.4],[0,1,0],[0,1,0]]
function reeds(f,kind,lod,r){
  for(let i=0;i<[56,30,17][lod];i++){
    const g=f.at(r.range(-.56,.56),0,r.range(-.56,.56),r()*TAU)
    const h=r.range(.56,1),w=[.016,.04,.075][lod],d=r.range(.02,.18)
    const m=tint(white,r.range(.66,1))
    g.face([[-w,-.08,0],[w,-.08,0],[0,h,d]],m,undefined,sun)
    if(lod)continue
    g.face([[-w,-.08,0],[w,-.08,0],[w,h*.6,-.08],[0,h*.78,-d]],m,undefined,sun)
    if(i%5===0&&(kind==='cattail'||kind==='pickerelweed')){
      g.cyl(0,.46,0,.005,.94,m,3,.004,false)
      g.cyl(0,.97,0,.012,.15,surface(kind==='cattail'?0x603b24:0x9880dc,K.bark),5,.007)
    }
  }
}

export function plantShape(f,kind,lod,r,bare){
  if(kind.endsWith('moss')){const of=kind.slice(0,-4);crown(f,of,lod,r,bare);beards(f,of,lod,r)}
  else if(['round','oval','low','roots'].includes(kind))crown(f,kind,lod,r,bare)
  else if(kind==='robe')robe(f,lod,r)
  else if(kind==='vines')vines(f,lod,r)
  else if(kind==='pine')pine(f,lod,r)
  else if(kind==='spire')spire(f,lod)
  else if(kind==='palm')palm(f,lod)
  else if(['agave','ocotillo','pear'].includes(kind))rosette(f,kind,lod,r)
  else if(kind==='shrub'||kind==='hedge'){
    puff(f,0,.42,0,.44,.56,lod?6:8,lod?3:4)
    if(!lod)spray(f,0,.45,0,.44,.55,14,.36,r)
  }else reeds(f,kind,lod,r)
}
