import {snag} from './eagle.js'
import {accessSign} from './bays.js'
import {drawCircuit} from './circuit.js'
import {Batch,K,lit,metal,surface,tint,pane} from './mesh.js'
import {whiteHouse} from './whitehouse.js'
import {random, TAU} from './math.js'
import {liveOak,palm} from './gulf.js'
import {brands,fuelBrands} from './brands.js'
import {models} from './models.js'
import {drawWorkshop} from './workshop.js'
import {drawFoundry} from './foundry.js'
import {pumpPrices} from './gasprices.js'
import {lightTree} from './holidays.js'
import {jackpots} from './lotteries.js'
import {drawBird} from './wildlife.js'
import {drawBronze,drawMast,drawPlaza,drawRedSteps} from './times-square.js'
import {animalById} from './animals.js'
import {drawSubwayEntry} from './subway-entry.js'
import {build} from './engine/shapes/kit.js'
import hydrant from './engine/shapes/hydrant.js'
const steel=metal('#414746'), gold=metal('#aa8860'), white='#e5d9c1', zinc=metal('#989c96')
const wood=surface('#905b35',K.wood,1)
const half=Math.PI/2

// Species by place (Tidal Basin cherries, Mall elms, scattered dogwood/redbud
// elsewhere) with bloom windows in seasonDay units (days since Dec 1).
let treeSeasonDay=-999
// Trees count forward from the last December 1; the holiday clock counts spring
// and summer back from the next one.
let leafDay=-999
export const leaves=day=>day<0?day+365:day
export function setTreeSeason(day){treeSeasonDay=day;leafDay=leaves(day)}
export const autumn=day=>leaves(day)>=310&&leaves(day)<=358

const BLOOM={cherry:[104,140],dogwood:[115,150],redbud:[95,135]}
export function speciesAt(x,z){
  const ex=(x+1126)/470,ez=(z-500)/270
  if(ex*ex+ez*ez<1.15)return 'cherry'
  if(z>15&&z<135&&x>-2050&&x<-600)return 'elm'
  const h=Math.abs(Math.round(x*3.7+z*9.1))%11
  return h===0?'dogwood':h===1?'redbud':'oak'
}

export function pine(f,h,r,lod){
  f.cyl(0,h*.12,0,h*.02,h*.24,surface('#5a4636',K.bark),6);f.shade(0,0,h*.4,h*.4,.7)
  const n=lod?4:7
  for(let i=0;i<n;i++){
    const t=i/n,c=tint('#3d5a3a',r.range(.85,1.2))
    f.at(0,0,0,i).cyl(0,h*(.2+.76*t+.1),0,h*.2*(1-t)+.12,h*.26,c,lod?6:9,.02,false)
  }
}

export function tree(f,h,r,lod,species='oak'){
  const bark=surface('#5e4533',K.bark)
  const bloom=BLOOM[species]
  const inBloom=bloom&&leafDay>=bloom[0]&&leafDay<=bloom[1]
  const color=inBloom?r.pick(species==='cherry'?['#f2b8c6','#f7cdd8','#efaabd']:species==='redbud'?['#c86a9e','#d47fb0']:['#f5f0e6','#efe6d4'])
    :species==='cherry'?r.pick(['#7fa653','#86ac58','#759a4c'])
    :species==='paloverde'?r.pick(['#9aa35a','#a8ab62','#8c9a55'])
    :species==='shade'?r.pick(autumn(leafDay)?['#c47731','#b49b45','#a8552f','#c98f3a','#7c883e','#d0a445']:['#66803f','#718244','#5c804c','#758a48','#6a8a4a','#587743'])
    :species==='elm'?r.pick(['#6f8f3e','#7d9b45','#66853a'])
    :r.pick(['#718244','#7c883e','#83793c','#758a48','#5c804c','#c47731','#b49b45','#73844f'])
  const size=h*r.range(.254,.358)*(species==='cherry'?1.18:species==='elm'?.84:1),base=h-size
  f.cyl(0,h*.282,0,h*.027,h*.56,bark,lod?5:8,h*.014)
  f.shade(0,0,size*1.35,size*1.35,.91)
  if(lod===2){
    for(let i=0;i<3;i++)f.at(0,base,0,i*Math.PI/3).panel(0,0,0,size*3.2,size*2.8,surface(color,K.leaf,1))
    return
  }
  const limbs=lod?5:9
  for(let j=0;j<limbs;j++){
    const branch=f.at(0,0,0,j*2.39)
    const y=base+(j/limbs-.5)*size*1.16
    const d=size*r.range(.38,.76)*(j===limbs-1?.12:1)
    const knee=[d*.57,y-size*.44,0]
    const end=[d,y,0]
    if(!lod){
      branch.tube([0,h*r.range(.31,.49),0],knee,h*.014,bark,5,.045)
      branch.tube(knee,end,.047,bark,5,.014)
      branch.tube(knee,[d*.55,y+.2,.34],.032,bark,4,.011)
    }
    const count=lod?3:8
    for(let i=0;i<count;i++){
      const a=branch.at(d+r.range(-.26,.26)*size,y+r.range(-.34,.34)*size,r.range(-.34,.34)*size,r.range(0,TAU))
      const w=size*r.range(.71,1.33)*(lod?1.74:1)
      const t=r.range(-.34,.41)*w
      const m=surface(tint(color,r.range(.81,1.39)),K.leaf,lod?.9:1)
      a.face([[-w*.5,-w*.445,t],[w*.5,-w*.445,t],[w*.5,w*.445,-t],[-w*.5,w*.445,-t]],m)
    }
  }
  if(!lod){
    f.cyl(0,.123,0,.65,.069,steel,12)
    f.cyl(0,.161,0,.55,.036,'#48362c',12)
    for(let i=0;i<12;i++)f.at(0,0,0,i*TAU/12).flat(.388,.182,0,.364,.038,steel)
  }
}

// Over the subway: a steel grating in the sidewalk or a vented manhole cover.
function drawVent(f,o){
  const steel=metal('#5a5d5c'),dark='#141516'
  if(o.grate){
    f.flat(0,.132,0,1.06,3.1,dark)
    for(const s of [-1,1]){f.box(s*.53,.137,0,.06,.016,3.16,steel,true);f.box(0,.137,s*1.55,1.1,.016,.06,steel,true)}
    for(let i=1;i<14;i++)f.flat(-.53+i*1.06/14,.139,0,.026,3.1,steel)
    for(const z of [-.78,0,.78])f.flat(0,.141,z,1.06,.05,steel)
    return
  }
  f.cyl(0,.034,0,.44,.02,metal('#4a4642'),20)
  f.cyl(0,.047,0,.38,.012,metal('#2b2927'),20)
  for(let j=0;j<8;j++)f.at(0,0,0,j*Math.PI/4).flat(.22,.055,0,.1,.05,dark)
}
// The light over a farmyard: a wooden pole, a short arm and one cool lamp.
function yardlight(f){
  f.cyl(0,3.9,0,.13,7.8,surface('#75614c',K.wood),8,.1)
  f.tube([0,7.2,0],[0,7.55,1.1],.035,metal('#8b9294'))
  f.cyl(0,7.45,1.15,.2,.26,metal('#9aa2a3'),10,.12)
  f.ball(0,7.27,1.15,.15,.13,.15,lit('#e9f1ff',1.8),7,4)
  f.glow(0,7.25,1.15,'#cfe0ff',4.6,.9);f.pool(0,1.15,10,'#d5e2f5',1.3)
}
function streetlamp(f,near){
  const bronze=metal('#39403d')
  f.cyl(0,2.91,0,.073,5.56,bronze,9,.048)
  f.cyl(0,.531,0,.141,.99,bronze,10,.109)
  f.cyl(0,.216,0,.2,.2,bronze)
  if(near)for(const y of [.418,.94,1.052,4.99,5.142])f.cyl(0,y,0,y<2?.127:.078,.058,gold)
  f.tube([0,5.55,0],[0,5.88,.46],.061,bronze)
  f.tube([0,5.88,.46],[0,5.88,1.39],.046,bronze)
  f.tube([0,5.09,0],[0,5.88,.901],.024,bronze)
  f.cyl(0,5.75,1.38,.364,.23,bronze,13,.119)
  f.cyl(0,5.609,1.38,.317,.081,lit('#ffe1a2',1.72))
  f.ball(0,5.554,1.38,.17,.087,.17,lit('#fff1b4',2),7,4)
  f.glow(0,5.51,1.38,'#ffcb71',4.32,.94)
  f.pool(0,1.15,7.9,'#ffd38a',1.48)
}

function tower(f,book,lod){
  const iron=metal('#4c4c45'), paint=surface('#c4d1c3',K.paint)
  for(let k=0;k<6;k++){
    const p=f.at(0,0,0,k*TAU/6)
    p.tube([3.61,.12,0],[2.42,13.2,0],.128,iron,7)
    p.cyl(3.61,.39,0,.345,.77,'#928674',7)
    for(let j=0;j<3;j++){
      const y=j*4.15+.51,x=3.6-j*.38
      const a=[x,y,0],b=[x*.5,y,x*.866],c=[x-.38,y+4.15,0],d=[(x-.38)*.5,y+4.15,(x-.38)*.866]
      p.tube(a,b,.074,iron,5);p.tube(a,d,.026,iron,4);p.tube(b,c,.026,iron,4)
    }
    if(!lod)for(let j=0;j<5;j++)p.at(0,0,0,j*TAU/30).cyl(3.987,14.45,0,.028,1.11,iron,5)
  }
  f.cyl(0,7,0,.356,14,iron)
  f.cyl(0,12.4,0,.59,3.1,paint,26,3.54)
  f.cyl(0,15.89,0,3.54,4,paint,32)
  f.cyl(0,17.953,0,3.76,.251,metal('#842e26'),32)
  f.cyl(0,18.925,0,3.806,1.79,metal('#8b402d'),32,.18)
  f.cyl(0,13.992,0,4.04,.121,iron,32)
  f.cyl(0,14.3,0,3.58,.17,metal('#8f392e'),32)
  for(const y of [14.35,14.98])for(let i=0;i<30;i++){
    const v=f.at(0,y,0,TAU*i/30)
    v.tube([4,0,0],[3.913,0,.832],.027,iron,5)
  }
  f.ball(0,19.94,0,.154,.192,.154,lit('#ff2c21',1.35))
  f.glow(0,20,0,'#ff3922',1.53,.9)
  const label=book.text('ANYTOWN','#d9dfc8','#53322a','bold','•   U S A   •')
  for(const a of [.31,3.45]){
    const p=f.at(0,16.13,0,a)
    for(let k=0;k<12;k++){
      const u=k/12,v=(k+1)/12,r=3.61
      const x1=Math.sin((u-.5)*1.81)*r,x2=Math.sin((v-.5)*1.81)*r
      const z1=Math.cos((u-.5)*1.81)*r,z2=Math.cos((v-.5)*1.81)*r
      const uv=(x,y)=>[label[0][0]+x*(label[1][0]-label[0][0]),label[y][1]]
      p.face([[x1,-.91,z1],[x2,-.91,z2],[x2,.91,z2],[x1,.91,z1]],surface(0xffffff,K.sign,.13),
        [uv(u,0),uv(v,0),uv(v,2),uv(u,2)])
    }
  }
}

function windmill(f){
  for(let i=0;i<4;i++){
    const p=f.at(0,0,0,i*half)
    p.tube([-1.23,0,1.23],[-.22,11.7,.22],.072,steel,6)
    for(let j=0;j<4;j++){
      const y=j*2.62,x=1.23-j*.222
      p.tube([-x,y,x],[x-.22,y+2.62,x-.22],.031,steel,4)
      p.tube([x,y,x],[-x+.22,y+2.62,x-.22],.031,steel,4)
    }
  }
  f.tube([0,11.73,-1.14],[0,11.73,.839],.146,metal('#733424'))
  f.box(0,11.8,-1.56,.126,1.093,1.21,metal('#923526'))
}

export function rotor(f){
  for(let i=0;i<18;i++){
    const a=i*TAU/18,b=(i+.77)*TAU/18
    const p=(r,u,z)=>[Math.cos(u)*r,Math.sin(u)*r,z]
    f.face([p(.75,a,0),p(2.73,a,0),p(2.73,b,.23),p(.75,b,.09)],zinc)
    f.tube([0,0,0],p(2.671,a,0),.021,steel,5)
    f.tube(p(2.232,a,0),p(2.232,a+TAU/18,0),.044,metal('#892c27'),6)
  }
}

function bicycle(f){
  const paint=metal('#bb4022')
  for(const s of [-1,1]){
    const x=.61*s,y=.52
    for(let i=0;i<22;i++){
      const p=q=>[x+.331*Math.sin(q*TAU/22),y+.331*Math.cos(q*TAU/22),0]
      f.tube(p(i),p(i+1),.027,'#26231f',5)
      if(i%2)f.tube([x,y,0],p(i),.006,zinc,3)
    }
  }
  const a=[-.61,.52,0],b=[-.16,.93,0],c=[0,.494,0],d=[.45,1,0],e=[.61,.52,0]
  for(const [u,v] of [[a,b],[a,c],[b,c],[c,d],[b,d],[d,e]])f.tube(u,v,.024,paint,6)
  f.tube(b,[-.2,1.051,0],.022,steel)
  f.ball(-.2,1.063,0,.125,.044,.063,'#362724')
  f.tube(d,[.39,1.187,0],.022,zinc)
  f.tube([.39,1.18,-.263],[.39,1.18,.263],.023,steel)
}

function gas(f,book){
  const prices=pumpPrices(),fmt=v=>'$'+Number(v).toFixed(2)
  f.box(0,4.7,0,13,.46,6,surface('#f2d49d',K.paint))
  f.box(0,4.72,0,13.09,.23,6.09,lit('#e35329',.72))
  for(const x of [-4,4]){
    const diesel=x<0
    f.box(x,2.48,0,.371,4.68,.371,white)
    f.box(x,.141,0,1.45,.18,4.22,'#a19387')
    f.box(x,4.432,0,1.88,.05,2.68,lit('#fff4cc',1.43))
    for(const s of [-1,1]){
      const p=f.at(x,0,s*1.18,s>0?0:Math.PI)
      p.loft([[.23,.8,.55],[1.43,.8,.49],[1.6,.72,.425]],surface(diesel?'#1f6b3a':'#b33324',K.paint))
      p.box(0,1.16,.257,.68,.443,.111,'#ded7c1')
      book.write(p,0,1.19,.323,.62,.32,fmt(diesel?prices.diesel:prices.regular),diesel?'#0d2b16':'#2e3a36',diesel?'#3ddc68':'#fff4cc','bold',diesel?'DIESEL':'REGULAR',1.05,true)
      p.tube([.385,.5,0],[.65,.36,0],.029,'#1c2627')
      p.tube([.65,.36,0],[.395,1.225,.049],.029,'#1c2627')
    }
    f.glow(x,4.3,0,'#ffe9b4',3,.36)
    f.pool(x,0,7,'#ffe8ac',1.43)
  }
}


// Hero monuments: stacked prism tiers scaled about the footprint centroid
// (obelisk taper, dome steps, memorial podium) plus optional perimeter columns.
function drawPortal(f,s=1){
  const glow=surface('#37e0ff',K.light,1.9),mist=surface('#1b6f8f',K.light,.38)
  for(let i=0;i<20;i++){
    const a1=i/20*Math.PI*2,a2=(i+1)/20*Math.PI*2
    f.tube([Math.cos(a1)*1.9*s,2*s+Math.sin(a1)*1.9*s,0],[Math.cos(a2)*1.9*s,2*s+Math.sin(a2)*1.9*s,0],.1*s,glow,6)
  }
  f.ball(0,2*s,0,1.72*s,1.72*s,.07,mist,20,10)
  f.box(0,.18,0,1.5,.36,.5,surface('#3a3f45',K.metal))
}
function drawHero(f,o){
  const ring0=[...o.footprint]
  // OSM rings flip winding when latitude becomes game -z; prism faces match the
  // rect() convention (positive shoelace area in xz), so normalize to that.
  let area=0
  for(let i=0;i<ring0.length;i++){const p=ring0[i],q=ring0[(i+1)%ring0.length];area+=p[0]*q[1]-q[0]*p[1]}
  if(area<0)ring0.reverse()
  if(!ring0?.length)return
  const cx=ring0.reduce((s,p)=>s+p[0],0)/ring0.length,cz=ring0.reduce((s,p)=>s+p[1],0)/ring0.length
  const at=scale=>ring0.map(([x,z])=>({x:cx+(x-cx)*scale,z:cz+(z-cz)*scale}))
  const mat=surface(o.color||'#cfc8b8',K.hero),roof=surface(o.roof||o.color||'#a89a7e',K.hero)
  let y=0
  for(const seg of o.segments||[]){
    const h=seg.to-y
    if(h<=0)continue
    f.prism(at(seg.scale??1),y,h,mat,roof)
    y=seg.to
  }
  if(o.columns){
    const pts=ring0.map(([x,z])=>[cx+(x-cx)*.94,cz+(z-cz)*.94])
    const edges=[];let total=0
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+1)%pts.length],len=Math.hypot(b[0]-a[0],b[1]-a[1])
      edges.push([a,b,len]);total+=len
    }
    const {count,from,to,r}=o.columns,mid=(from+to)/2,hh=to-from
    for(let k=0;k<count;k++){
      let d=total*k/count
      for(const [a,b,len] of edges){
        if(d<=len){
          const t=len?d/len:0
          f.cyl(a[0]+(b[0]-a[0])*t,mid,a[1]+(b[1]-a[1])*t,r,hh,mat,10)
          break
        }
        d-=len
      }
    }
  }
}
// White House: measured residence/porticoes/terraces (src/whitehouse.js), the
// studio study's canonical generator. That model faces local +Z north; DC game
// axes run +z south, so emit it mirrored in z (winding flipped) into the prop
// frame. Grounds are not drawn here: DC terrain, roads and trees already carry
// the setting, and grounds boxes would bury them.
function drawWhiteHouse(f,o,book,lod){
  const tmp=new Batch()
  whiteHouse(tmp.at(),null,book,lod,{grounds:false})
  const b=f.b,base=b.pos.length/3
  for(let i=0;i<tmp.pos.length;i+=3){
    const [wx,wy,wz]=f.point(tmp.pos[i],tmp.pos[i+1],-tmp.pos[i+2])
    b.pos.push(wx,wy,wz)
    const nx=tmp.norm[i]/127,ny=tmp.norm[i+1]/127,nz=-tmp.norm[i+2]/127
    const q=v=>Math.round(127*Math.max(-1,Math.min(1,v)))
    b.norm.push(q(f.c*nx+f.s*nz),q(ny),q(f.c*nz-f.s*nx))
    b.data.push(...tmp.data.slice(i/3*4,i/3*4+4))
    b.uv.push(...tmp.uv.slice(i/3*2,i/3*2+2))
    b.style.push(tmp.style[i/3])
  }
  for(let i=0;i<tmp.indices.length;i+=3)b.indices.push(base+tmp.indices[i],base+tmp.indices[i+2],base+tmp.indices[i+1])
  for(const g of tmp.glows)b.glows.push({...g,pos:f.point(g.pos[0],g.pos[1],-g.pos[2])})
  for(const p of tmp.pools)b.pools.push({...p,pos:f.point(p.pos[0],p.pos[1],-p.pos[2])})
  for(const s of tmp.shades)b.shades.push({...s,pos:f.point(s.pos[0],s.pos[1],-s.pos[2]),yaw:f.a-s.yaw})
}
// Lincoln Memorial: high-fidelity packed models (scripts/export-lincoln.py ->
// scripts/sculta-models.mjs) drawn through the same Batch/shader as every other
// prop, so fog, snow, night and the post pass apply unchanged. Model-local axes
// are glTF: x = memorial north, y = up from the stylobate, z = east (front).
// The frame y offset puts the plaza (4.27 m below the stylobate) at street
// level; terrace, steps and interior floor are walked via world.floors
// (src/elevation.js floorAt). Inscriptions
// and murals are canvas panels (see lincolnText/lincolnMural): the .blend FONT
// objects do not survive glTF, and the packed model format carries no UVs.
const muralImages = {}
let muralBook = null
function muralImage(key, b64) {
  if (!muralImages[key]) {
    const im = muralImages[key] = new Image()
    im.onload = () => {
      if (muralBook) for (const k of Object.keys(muralImages)) muralBook.repaint('lincoln-mural-' + k, ['loaded'], (c, w, h) => lincolnMuralPaint(c, w, h, k))
    }
    im.src = 'data:image/jpeg;base64,' + b64
  }
  return muralImages[key]
}
function lincolnMuralPaint(c, w, h, key) {
  const im = muralImages[key]
  if (im?.complete && im.naturalWidth) { c.drawImage(im, 0, 0, w, h); return }
  const g = c.createLinearGradient(0, 0, 0, h)
  if (key === 'unity') { g.addColorStop(0, '#33465e'); g.addColorStop(1, '#8a6f3c') }
  else { g.addColorStop(0, '#5e4630'); g.addColorStop(1, '#2e3a4a') }
  c.fillStyle = g; c.fillRect(0, 0, w, h)
}
function wrapLines(c, text, maxW) {
  const lines = []
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1]
    if (last && c.measureText(last + ' ' + word).width <= maxW) lines[lines.length - 1] = last + ' ' + word
    else lines.push(word)
  }
  return lines
}
function lincolnTextTile(book, key, w, h, draw) {
  return book.tile(key, w, h, (c) => {
    c.fillStyle = '#c9bda0'; c.fillRect(0, 0, w, h)
    c.fillStyle = '#5a4630'; c.textBaseline = 'top'
    draw(c, w, h)
  })
}
function inscriptionPanel(book, f, key, draw, w, h, tw, th) {
  const uv = lincolnTextTile(book, key, tw, th, draw)
  f.panel(0, 0, 0, w, h, surface(0xffffff, K.sign, .55), uv)
}
function drawLincoln(batch, o, book, lod) {
  if (lod === 2) { drawHero(batch.at(o.x, 0, o.z, 0), o); return }
  const arch = models['lincoln-arch'], statue = models['lincoln-statue']
  if (!arch?.palette) { drawHero(batch.at(o.x, 0, o.z, 0), o); return }
  muralBook = book
  const f = batch.at(o.x, 0, o.z, o.yaw ?? Math.PI / 2).at(0, 4.27, 0)
  f.model(arch)
  if (statue?.palette) f.model(statue)
  const texts = arch.texts || {}
  // Epitaph on the west wall (model z=-11.65), above the statue, facing east (+z).
  if (texts.epitaph) {
    const ep = f.at(0, 15.2, -11.45, 0)
    inscriptionPanel(book, ep, 'lincoln-epitaph', (c, w) => {
      c.font = '34px Georgia, serif'; c.textAlign = 'center'
      try { c.letterSpacing = '3px' } catch {}
      texts.epitaph.forEach((line, i) => c.fillText(line, w / 2, 18 + i * 44))
    }, 15, 3.4, 1024, 256)
  }
  // Inscription walls + murals: north (x=+20.75) faces -x, south (x=-20.75) faces +x.
  const walls = [
    {x: 20.45, yaw: -Math.PI / 2, text: texts.inaugural, key: 'inaugural', mural: 'unity'},
    {x: -20.45, yaw: Math.PI / 2, text: texts.gettysburg, key: 'gettysburg', mural: 'emancipation'},
  ]
  for (const wall of walls) {
    if (wall.text) {
      const p = f.at(wall.x, 9.6, 0, wall.yaw)
      if (wall.key === 'inaugural') {
        inscriptionPanel(book, p, 'lincoln-inaugural', (c, w) => {
          c.font = '19px Georgia, serif'; c.textAlign = 'left'
          const words = wall.text.split(/\s+/), third = Math.ceil(words.length / 3)
          for (let col = 0; col < 3; col++) {
            const lines = wrapLines(c, words.slice(col * third, (col + 1) * third).join(' '), w / 3 - 30)
            lines.forEach((line, i) => c.fillText(line, 15 + col * (w / 3), 12 + i * 24))
          }
        }, 21, 9.5, 1536, 672)
      } else {
        inscriptionPanel(book, p, 'lincoln-gettysburg', (c, w) => {
          c.font = '22px Georgia, serif'; c.textAlign = 'center'
          wrapLines(c, wall.text, w - 64).forEach((line, i) => c.fillText(line, w / 2, 12 + i * 29))
        }, 14, 9.5, 1024, 704)
      }
    }
    if (arch.murals?.[wall.mural]) {
      const p = f.at(wall.x, 16.6, 0, wall.yaw)
      const uv = book.tile('lincoln-mural-' + wall.mural, 1024, 230, (c, w, h) => lincolnMuralPaint(c, w, h, wall.mural))
      muralImage(wall.mural, arch.murals[wall.mural])
      if (muralImages[wall.mural]?.complete && muralImages[wall.mural]?.naturalWidth)
        book.repaint('lincoln-mural-' + wall.mural, ['loaded'], (c, w, h) => lincolnMuralPaint(c, w, h, wall.mural))
      p.panel(0, 0, 0, 17.8, 3.9, surface(0xffffff, K.sign, .85), uv)
    }
  }
  // Warm interior light from the amber ceiling and onto the statue (light-texture
  // stamps, same system as streetlamp glows), plus grounding shade under the mass.
  f.glow(0, 19.5, 0, '#ffb45e', 16, .85)
  f.glow(-10, 19.5, 0, '#ffb45e', 12, .6)
  f.glow(10, 19.5, 0, '#ffb45e', 12, .6)
  f.glow(0, 9, -4, '#ffe2b0', 7, .9)
  f.pool(0, -2, 9, '#ffd9a0', 1.1)
  f.shade(0, 0, 46, 30, .5)
}

// Lottery jackpot billboard: live Powerball/Mega Millions estimates
// (src/lotteries.js), redrawn when the amounts bucket changes.
function drawLotteryBoard(f,o,book){
  const steel=metal('#3c3f42')
  for(const s of [-1,1])f.box(s*4.3,2.6,0,.34,5.2,.34,steel)
  f.box(0,6.3,0,11.4,3.5,.35,surface('#101c3f',K.paint))
  const fmt=v=>!v?'—':v>=1e9?'$'+(v/1e9).toFixed(2)+' BILLION':'$'+Math.round(v/1e6)+' MILLION'
  const uv=book.tile('lottery-'+jackpots.powerball+'-'+jackpots.mega,1024,320,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#1b2f6e');g.addColorStop(1,'#0a1226')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    c.textAlign='center';c.textBaseline='middle'
    c.fillStyle='#ff5a4e';c.font='bold 34px Arial';c.fillText('POWERBALL',w/2,44)
    c.fillStyle='#fff3d6';c.font='900 92px Arial';c.fillText(fmt(jackpots.powerball),w/2,118)
    c.fillStyle='#f2c14e';c.font='bold 34px Arial';c.fillText('MEGA MILLIONS',w/2,196)
    c.fillStyle='#fff3d6';c.font='900 92px Arial';c.fillText(fmt(jackpots.mega),w/2,268)
  })
  for(const dir of [0,Math.PI])f.at(0,6.3,0,dir).panel(0,0,.19,11,3.2,surface(0xffffff,K.sign,.9),uv)
}
// ALPR camera (Flock Safety style): pole, base cabinet, tilted camera head
// and a sloped solar panel on top. Placed from OpenStreetMap locations.
function drawFlockCam(f){
  const grey=metal('#6a7076'),dark=metal('#2e3236')
  f.cyl(0,2.3,0,.07,4.6,grey,8)
  f.box(0,.55,0,.62,1.1,.42,dark)
  f.box(0,4.35,.22,.5,.34,.85,dark)
  f.tube([0,4.3,.62],[0,4.16,.8],.11,surface('#15181c',K.plain),10)
  f.face([[-.42,4.62,-.38],[.42,4.62,-.38],[.42,4.95,.28],[-.42,4.95,.28]],surface('#1d2f4d',K.glass))
}
// Green distance sign: nearest towns with distances (from world.towns in
// the district pack, road distance approximated at 1.2x straight-line).
function drawDistanceSign(f,o,book,lod){
  const steel=metal('#3c3f42')
  for(const s of [-1,1])f.box(s*1.9,2.2,0,.16,4.4,.16,steel)
  f.box(0,4.9,0,5.6,2.2,.18,surface('#0b6b3d',K.paint))
  // The words are unreadable from far off, and there are hundreds of these.
  if(lod>1)return
  const uv=book.tile('distsign-'+o.rows.map(r=>r.join(':')).join('|'),640,256,(c,w,h)=>{
    c.fillStyle='#0b6b3d';c.fillRect(0,0,w,h)
    c.strokeStyle='#f4f7f2';c.lineWidth=5;c.strokeRect(10,10,w-20,h-20)
    c.fillStyle='#f4f7f2';c.font='bold 44px Arial';c.textBaseline='middle'
    o.rows.forEach(([name,dist],i)=>{
      const y=50+i*56
      c.textAlign='left';c.fillText(name,34,y)
      c.textAlign='right';c.fillText(dist,w-34,y)
    })
  })
  // Bare metal behind: oncoming drivers have their own sign.
  f.panel(0,4.9,.11,5.3,2.05,surface(0xffffff,K.sign,.85),uv)
  f.box(0,4.9,-.1,5.6,2.2,.02,steel)
}
// Rockefeller Center Christmas Tree: a giant light-covered spruce over the
// rink, up for the season only (roughly late November to mid-January).
function drawRockTree(f){
  if(treeSeasonDay<-10||treeSeasonDay>45)return
  f.cyl(0,.5,-4,.7,1,metal('#5a4632'),8)
  lightTree(f.at(0,0,-4),9.5,0)
  // Spiral garland strands wrapping the cone, plus the star topper and glow.
  const cols=['#ff2839','#ffce42','#34ea85','#559aff','#ff7933']
  for(const phase of [0,2.1,4.2]){
    const steps=42
    for(let i=0;i<=steps;i++){
      const t=i/steps,y=2.5+t*20,a=phase+t*Math.PI*5,r=9.6-7*t
      f.ball(Math.cos(a)*r,y,-4+Math.sin(a)*r,.16,.16,.16,surface(cols[(i+((phase*10)|0))%5],K.festoon,0),6,4)
    }
  }
  f.ball(0,26.2,-4,1.3,1.4,1.3,surface('#ffdb59',K.bulb,1.2),7,5)
  f.glow(0,12,-4,'#ffd9a0',30,1.1)
  f.cyl(0,.08,13,15,.16,surface('#bcd9e8',K.water),36)
  f.cyl(0,.18,13,15.4,.05,surface('#e8e2d2',K.stone),36)
  for(let i=0;i<40;i++){
    const a=i/40*Math.PI*2
    f.ball(Math.cos(a)*15.4,.42,13+Math.sin(a)*15.4,.14,.14,.14,surface(cols[i%5],K.festoon,0),6,4)
  }
  f.pool(0,13,20,'#ffe2b0',1.2)
}
// Reflecting Pool: a water ribbon following the terrain (legs carry heights
// relative to the prop centre, matching fitMesh's base offset).
function drawPool(f,o){
  // Water just above the terrain mesh, coping and paths raised above it:
  // the surface reads a few inches below grade. Wet inner wall, pale granite
  // coping, gravel paths both sides, and a low chain fence on the path's
  // outer edge. Legs carry [dx,dz,waterY,groundY] relative to the frame.
  const water=surface('#93a8b2',K.water),wet=surface('#6b6f6a',K.stone),cope=surface('#cfd0c8',K.stone)
  const path=surface('#b3aa9c',K.dirt),fenceM=metal('#3c4147')
  const legs=o.legs||[],W=(o.width||58)/2
  for(let i=0;i<legs.length-1;i++){
    const [x0,z0,w0,g0=w0+.2]=legs[i],[x1,z1,w1,g1=w1+.2]=legs[i+1]
    const mx=(x0+x1)/2,mz=(z0+z1)/2,len=Math.hypot(x1-x0,z1-z0)+1.2
    const yaw=-Math.atan2(z1-z0,x1-x0),p=f.at(mx,0,mz,yaw)
    const wy=(w0+w1)/2,gy=(g0+g1)/2
    if(!o.filled)p.box(0,wy-.06,0,len,.12,W*2,water)
    const base=gy+.17
    for(const s of [-1,1]){
      p.box(0,(base+wy)/2-.02,s*(W+.35),len,(base-wy)+.1,.7,wet)
      p.box(0,gy+.09,s*(W+.75),len,.22,1.5,cope)
      p.box(0,gy+.105,s*(W+3.6),len,.13,4.2,path)
      // Chain fence: a post plus two sagging rails per segment.
      const fx=s*(W+5.85)
      p.cyl(len/2-.4,base+.42,fx,.03,.85,fenceM,6)
      if(i%2===0)p.cyl(-len/2+.4,base+.42,fx,.03,.85,fenceM,6)
      for(const ry of [.8,.45]){
        const mid=[0,base+ry-.09,fx]
        p.tube([-len/2,base+ry,fx],mid,.014,fenceM,4)
        p.tube(mid,[len/2,base+ry,fx],.014,fenceM,4)
      }
    }
  }
  // End coping where the pool meets the plazas.
  for(const [leg,next] of [[legs[0],legs[1]],[legs.at(-1),legs.at(-2)]]){
    if(!leg||!next)continue
    const yaw=-Math.atan2(leg[1]-next[1],leg[0]-next[0])
    f.at(leg[0],0,leg[1],yaw).box(0,(leg[3]??leg[2]+.2)+.09,0,1.6,.22,W*2+3,cope)
  }
}
// Washington Monument: a true tapered obelisk (square shaft with a continuous
// profile and pyramidion cap) instead of stacked prism tiers scaled about the
// footprint centroid, which leaned and stepped. Two-tone marble break at 46 m
// where the quarry changed mid-construction.
function drawObelisk(f,o){
  const col=o.color||'#b3a284'
  const lower=surface(tint(col,1.02),K.hero,.5),upper=surface(tint(col,1.12),K.hero,.62),plinth=surface(tint(col,1.08),K.hero,.3)
  f.box(0,.75,0,21,1.5,21,plinth)
  f.box(0,1.9,0,16.5,1.1,16.5,lower)
  const y0=2.45,top=152,apex=169.3
  const half=y=>{const t=(y-y0)/(top-y0);return 5.3+(2.55-5.3)*Math.pow(t,.94)}
  const ring=h=>[[-h,-h],[h,-h],[h,h],[-h,h]]
  const N=16
  for(let i=0;i<N;i++){
    const yA=y0+(top-y0)*i/N,yB=y0+(top-y0)*(i+1)/N,hA=half(yA),hB=half(yB)
    const m=yA<46?lower:upper,a=ring(hA),b=ring(hB)
    for(let s=0;s<4;s++){
      const t=(s+1)%4
      f.face([[a[s][0],yA,a[s][1]],[a[t][0],yA,a[t][1]],[b[t][0],yB,b[t][1]],[b[s][0],yB,b[s][1]]],m)
    }
  }
  const t2=ring(half(top))
  for(let s=0;s<4;s++){
    const t=(s+1)%4
    f.face([[t2[s][0],top,t2[s][1]],[t2[t][0],top,t2[t][1]],[0,apex,0]],upper)
  }
  // Pyramidion aircraft-warning lights, two per face (real detail).
  for(let s=0;s<4;s++){
    const a=s*Math.PI/2+Math.PI/4
    for(const y of [148,156])for(const off of [-1,1]){
      const px=Math.cos(a)*3.4+off*.7*Math.cos(a+Math.PI/2),pz=Math.sin(a)*3.4+off*.7*Math.sin(a+Math.PI/2)
      f.box(px,y,pz,.22,.22,.22,lit('#ff3b30',1.4))
    }
  }
  // Floodlight fixtures at the plinth corners and their ground spill; the
  // shaft wash itself is the hero-kind floodlight term in world.frag.
  for(const sx of [-1,1])for(const sz of [-1,1]){
    f.box(sx*9.5,.42,sz*9.5,.7,.5,.7,metal('#3c4147'))
    f.box(sx*9.5,.72,sz*9.5,.45,.12,.45,lit('#ffd9a0',1.3))
    f.glow(sx*9.5,1.2,sz*9.5,'#ffd9a0',7,.8)
  }
  f.pool(0,0,30,'#ffdfae',.75)
}
function drawStatue(f,o){
  const h=o.height||5,u=h/5
  const stone=surface('#8f8a7d',K.paint),bronze=surface('#4c3d2c',K.metal)
  if(o.kind==='obelisk'){
    f.box(0,.45*u,0,1.9*u,.9*u,1.9*u,stone)
    f.box(0,1.35*u,0,1.3*u,.9*u,1.3*u,stone)
    f.at(0,0,0,Math.PI/4).cyl(0,2.75*u,0,.62*u,1.9*u,stone,4,.07*u)
    return
  }
  if(o.kind==='abstract'){
    f.box(0,.5*u,0,1.5*u,1*u,1.5*u,stone)
    f.at(0,1*u,0,.6).box(0,.7*u,0,1.5*u,1.4*u,.7*u,bronze)
    f.at(0,2*u,0,-.4).box(0,.6*u,0,.9*u,1.2*u,.5*u,bronze)
    return
  }
  f.box(0,.5*u,0,1.7*u,1*u,1.7*u,stone)
  f.box(0,1.15*u,0,1.1*u,.3*u,1.1*u,stone)
  f.box(-.18*u,2.05*u,0,.24*u,1.5*u,.3*u,bronze)
  f.box(.18*u,2.05*u,0,.24*u,1.5*u,.3*u,bronze)
  f.box(0,3.05*u,0,.72*u,1.05*u,.4*u,bronze)
  f.at(-.5*u,3.3*u,0,.5).box(0,.55*u,0,.18*u,1.1*u,.18*u,bronze)
  f.box(.5*u,3.05*u,0,.18*u,1.1*u,.18*u,bronze)
  f.ball(0,3.82*u,0,.2*u,.25*u,.2*u,bronze,8,6)
}
export function drawProp(batch,o,book,lod){
  const {x,z,type,yaw=0,size=1}=o
  // Highway signs stand on their own road, which may be a bridge.
  const f=batch.at(x,/^(exit|gore|limit|mile|tunnel)$/.test(type)&&o.deck||0,z,yaw),r=random(x+':'+z)
  if(type==='footway'){
    f.flat(0,.012,0,2.52,o.length+.62,surface('#cfc1a7',K.stone))
    return
  }
  if(type==='metroEntry'){
    const tile=surface('#b8ac98',K.stone)
    f.box(0,.012,3.67,4.64,.076,7.3,tile)
    for(let i=-1;i<=1;i++)f.flat(i*1.16,.052,3.67,.014,7.3,'#82796d')
    for(let i=1;i<7;i++)f.flat(0,.052,i*1.16,4.64,.014,'#82796d')
    for(const k of [-1,1]){
      f.box(2.38*k,.042,.92,.19,.15,3.18,tile)
      f.pool(k*1.58,1.82,5.66,'#ffdd9e',1.29)
      f.glow(k*1.64,2.46,.44,'#ffe3ba',1.65,.58)
    }
    f.shade(0,-2.94,4.5,6.73,.89)
    return
  }
  if(type==='workshop'){drawWorkshop(f,o,book,lod);return}
  if(type==='foundry'){drawFoundry(f,o,book,lod);return}
  if(type==='kerb'||type==='startLine'){drawCircuit(f,book,type==='startLine');return}
  if(type==='attraction'){
    const {vertices,faces,scale,offset,color}=o.visual
    const points=vertices.map(([x,y,z])=>[x*scale,y*scale+offset,z*scale])
    for(const face of faces)f.face(face.map(i=>points[i]),color)
    return
  }
  if(type==='model'){if(models[o.model])f.at(0,o.dy||0,0).model(models[o.model]);return}
  if(type==='tree'){
    if(o.gulf)(r()<.38?palm:liveOak)(f,size,r,lod)
    else if(o.species==='palm')palm(f,size,r,lod)
    else if(o.species==='liveoak')liveOak(f,size,r,lod)
    else if(o.species==='pine')pine(f,size*1.25,r,lod)
    else tree(f,size,r,lod,o.species||speciesAt(x,z))
    return
  }
  if(type==='lamp'){streetlamp(f,!lod);return}
  if(type==='yardlight'){yardlight(f);return}
  if(type==='vent'){drawVent(f,o);return}
  if(type==='subwayEntry'){drawSubwayEntry(f,o,book,lod);return}
  if(type==='tower'){tower(f,book,lod);return}
  if(type==='windmill'){windmill(f);return}
  if(type==='bike'){bicycle(f);return}
  if(type==='gas'){gas(f,book);return}
  if(type==='hero'){drawHero(f,o);return}
  if(type==='lincoln'){if(lod===2)drawHero(batch.at(x,0,z,0),o);else drawLincoln(batch,o,book,lod);return}
  if(type==='obelisk'){drawObelisk(f,o);return}
  if(type==='whitehouse'){drawWhiteHouse(f,o,book,lod);return}
  if(type==='pool'){drawPool(f,o);return}
  if(type==='lotteryboard'){drawLotteryBoard(f,o,book);return}
  if(type==='distancesign'){drawDistanceSign(f,o,book,lod);return}
  if(type==='plaza'){drawPlaza(batch,o,lod);return}
  if(type==='redsteps'){drawRedSteps(f,o,book,lod);return}
  if(type==='ballmast'){drawMast(f,lod);return}
  if(type==='bronze'){drawBronze(f,o,lod);return}
  if(type==='rocktree'){drawRockTree(f);return}
  if(type==='flockcam'){drawFlockCam(f);return}
  if(type==='portal'){drawPortal(f,o.size||1);return}
  if(type==='statue'){drawStatue(f,o);return}
  if(type==='parked'){parkedCar(f,o,lod);return}
  if(type==='exit'){exitSign(f,o,book,lod);return}
  if(type==='access'){accessSign(f,o,book);return}
  if(type==='mile'){mileSign(f,o.mile,book);return}
function drawBufferStop(f){
  const timber=surface('#6e5136',K.wood),red=surface('#b33324',K.paint),cream=surface('#e8e4da',K.paint)
  for(const s of [-1,1]){
    f.box(0,.75,s*1.15,.5,1.5,.42,timber)
    f.box(-.85,.3,s*1.15,1.7,.34,.4,timber)
  }
  f.box(.18,1.35,0,.5,.62,3.1,timber)
  for(let i=0;i<5;i++)f.box(.48,1.35,-1.24+i*.62,.06,.5,.58,i%2?cream:red)
}
// Grade-crossing gate for one approach lane: mast on the right shoulder,
// arm reaching only to the centreline (local -x), lights facing the driver
// (+z local). Alternate red/white arm segments, crossbuck on top.
function drawCrossingGate(f,o){
  const span=o.span||3.3,steelM=metal('#5a6068'),darkM=metal('#2b2e33')
  f.box(0,.35,0,.55,.7,.55,darkM)
  f.cyl(0,1.9,0,.06,3.8,steelM,8)
  f.ball(0,3.85,0,.09,.09,.09,metal('#c9a640'),6,4)
  const white=surface('#f2efe6',K.paint)
  for(const ang of [.6,-.6]){
    const c=Math.cos(ang),sn=Math.sin(ang),L=.62,W=.11,pts=[[-L,-W],[L,-W],[L,W],[-L,W]].map(([x,y])=>[x*c-y*sn,3.78+x*sn+y*c,.06])
    f.face(pts,white);f.face([pts[0],pts[2],pts[1],pts[3]],white)
  }
  for(const sx of [-1,1]){
    f.box(sx*.22,3.32,.1,.3,.42,.12,darkM)
    f.tube([sx*.22,3.32,.16],[sx*.22,3.32,.24],.085,lit('#ff3b30',1.5),10)
  }
  f.tube([-1.1,3.45,.22],[1.1,3.45,.22],.03,steelM,6)
  const segs=5,segL=span/segs
  for(let i=0;i<segs;i++){
    f.box(-.3-segL*(i+.5),1.05,0,segL,.16,.06,i%2?white:surface('#c22e24',K.paint))
  }
  f.box(-.3-span,1.05,0,.1,.2,.1,lit('#ff3b30',1.4))
  f.box(.3,1.05,0,.35,.3,.3,darkM)
}
// Flush crossing panels: the road surface continues over the rails.
function drawCrossPanel(f,o){
  const panel=surface('#8f8c85',K.stone),w=o.w||9.6
  f.box(0,.1,0,w,.14,1.15,panel)
  for(const s of [-1,1])f.box(0,.1,s*1.5,w,.14,.75,panel)
}
function drawTrain(f){
  // Steam-era local train along local +x: loco, tender, three coaches.
  const paint=surface('#274435',K.paint),darkM=metal('#2b2e33'),roofM=surface('#4a4d52',K.roof)
  const wheel=(x,z,r)=>f.tube([x,.42,z-.75],[x,.42,z+.75],r,darkM,10)
  const car=(cx,len,bodyM,windows=true)=>{
    f.box(cx,1.85,0,len,2.3,2.7,bodyM)
    f.box(cx,3.12,0,len+.3,.28,2.85,roofM)
    if(windows)for(const s of [-1,1])for(let i=0;i<Math.floor(len/1.4);i++)
      f.box(cx-len/2+.9+i*1.4,2.25,s*1.37,.85,.85,.06,lit('#ffd9a0',1.1))
    for(const dx of [-len/2+1.1,len/2-1.1])for(const s of [-1,1])f.tube([cx+dx,.42,s*.95],[cx+dx,.42,s*1.15],.42,darkM,10)
    f.box(cx,.55,0,len-.6,.7,2.2,darkM)
  }
  // Loco: boiler along +x, cab at the back (-x), chimney and dome up front.
  f.tube([2.2,2.1,0],[7.2,2.1,0],.85,paint,14)
  f.box(7.45,1.85,0,.5,2.2,2.5,paint)
  f.box(4.4,3.15,0,3.4,.5,2.6,paint)
  f.cyl(6.6,3.35,0,.22,.9,darkM,8)
  f.ball(5.2,3.05,0,.4,.35,.4,metal('#8a6f3c'),9,6)
  f.box(1.4,2.5,0,2.2,2.9,2.6,paint)
  f.box(1.4,3.9,0,2.5,.3,2.8,roofM)
  for(const s of [-1,1])f.box(1.4,3.1,s*1.32,.9,.9,.06,lit('#ffe2b0',1.2))
  f.box(7.8,1.5,0,.35,1.1,2.3,darkM)
  f.box(7.85,2.6,0,.18,.5,.5,lit('#fff2cc',1.5))
  for(const [x,r] of [[6.4,.5],[4.6,.62],[2.2,.62],[.4,.5]])wheel(x,0,r)
  // Tender with coal heap.
  car(-2.4,5.2,surface('#333a36',K.paint),false)
  f.ball(-2.4,3.05,0,2.1,.55,1.05,surface('#17181a',K.roof),10,6)
  // Coaches.
  const coachM=surface('#5d2f28',K.paint)
  car(-9.6,7.4,coachM);car(-17.8,7.4,coachM);car(-26,7.4,surface('#274435',K.paint))
}
  if(type==='train'){drawTrain(f);return}
  if(type==='birdmodel'&&o.species==='eagle'){snag(f);return}
  if(type==='birdmodel'){const sp=animalById(o.species);if(sp)drawBird(f,sp,true);return}
  if(type==='crossinggate'){drawCrossingGate(f,o);return}
  if(type==='crosspanel'){drawCrossPanel(f,o);return}
  if(type==='bufferstop'){drawBufferStop(f);return}
  if(type==='silo'){
    f.cyl(0,6.6,0,3.418,13.2,surface('#aab2b3',K.roof),24)
    f.ball(0,13.13,0,3.43,2.54,3.43,metal('#8d9599'),18,10)
    for(let i=1;i<=13;i++)f.cyl(0,i,0,3.45,.048,steel,24,3.45,false)
    if(!lod){
      for(const s of [-1,1])f.cyl(s*.232,6.7,3.49,.033,13.4,steel,6)
      for(let j=0;j<38;j++)f.box(0,j*.347,3.49,.51,.046,.046,zinc)
      // Top hatch platform where the ladder arrives.
      f.box(0,13.18,3.25,1.9,.12,1.3,steel)
      for(const x of [-.9,.9])f.box(x,13.7,3.85,.06,1.05,.06,steel)
      f.tube([-0.9,14.22,3.85],[0.9,14.22,3.85],.03,steel,6)
    }
  }else if(type==='pole'){
    f.cyl(0,4.34,0,.139,8.68,wood,7,.083)
    f.box(0,8.11,0,.181,.144,2.22,wood)
    if(!lod)f.cyl(0,6.9,.346,.217,.71,zinc,9)
    for(const s of [-1,1]){
      f.cyl(0,8.25,s*.912,.067,.2,pane('#72897c'),7)
      if(lod!==2&&size>1){
        const pos=u=>[size*u,8.33-3.36*u*(1-u),s*.912]
        for(let i=0;i<10;i++)f.tube(pos(i/10),pos((i+1)/10),.017,'#302e2c',4,.017,false,false)
      }
    }
  }else if(type==='bale'){
    f.tube([-.793,.785,0],[.793,.785,0],.776,surface('#c79f53',K.grain),12)
    for(const s of [-1,1])f.tube([s*.5,.786,0],[s*.54,.786,0],.797,'#806233',12,.797,false)
  }else if(type==='fence'){
    for(const y of [.49,.94])f.box(0,y,0,size,.133,.109,wood)
    for(const sx of [-.5,0])f.box(size*sx,.592,.071,.155,1.184,.145,wood)
  }else if(type==='mailbox'){
    const box=o.body?metal(o.body):steel
    f.box(0,.6,0,.13,1.19,.134,o.post?surface(o.post,K.wood,1):wood)
    f.box(0,1.29,0,.351,.242,.61,box)
    f.box(0,1.41,0,.35,.06,.58,box)
    // The pivot sits above the street number. Fold the arm toward the back.
    f.box(.188,1.36,.144,.035,.038,.038,zinc)
    if(o.flag){
      f.box(.207,1.49,.144,.024,.28,.032,'#c83124')
      f.box(.207,1.593,.082,.025,.084,.135,'#d83829')
    }else{
      f.box(.207,1.36,.014,.024,.027,.28,'#a32e22')
      f.box(.207,1.387,-.09,.025,.076,.078,'#bf3829')
    }
    if(o.number){
      const light=/^#(ee|b8)/.test(o.body||''),fg=light?'#141516':'#f1ead2',bg=o.body||'#1b1d1f'
      for(const s of [-1,1])book.digits(f.at(s*.186,0,0,s*Math.PI/2),-s*.07,1.28,0,.085,o.number,bg,fg)
    }
  }else if(type==='drive'){
    f.flat(0,.018,0,size,o.length,surface('#baa885',K.dirt))
  }else if(type==='flag'){
    const fs=o.size||1
    f.cyl(0,4.5*fs,0,.054*fs,9*fs,zinc,8)
    f.box(0,9.06*fs,0,.14*fs,.14*fs,.14*fs,metal('#c9a640'))
    f.box(0,.1*fs,0,.36*fs,.2*fs,.36*fs,surface('#9a9890',K.stone))
  }else if(type==='sign'){
    for(const s of [-1,1])f.box(s*1.36,1.57,0,.122,3.16,.113,wood)
    f.box(0,2.41,0,4.25,1.38,.15,wood)
    for(const dir of [0,Math.PI])book.write(f.at(0,0,0,dir),0,2.41,.088,4.14,1.26,o.text,'#165642','#f4eac9','bold',
      o.text==='ANYTOWN'?'HEARTLAND COUNTY   •   USA':'EST.  1924',.44)
  }else if(type==='tunnel'){
    // The mouth of a tunnel: a dark opening in a concrete wall.
    const w=o.width+2.2,wall=surface('#a8a295',K.stone),cap=surface('#bbb5a7',K.stone)
    f.panel(0,2.6,-.5,w,5.8,surface('#060708'))
    f.box(0,3.1,-2.2,w,6.4,1.2,wall)
    for(const s of [-1,1]){
      f.box(s*(w/2+.65),2.9,-1,1.3,7,3.4,wall)
      f.box(s*(w/2+3.1),2,-1.6,3.8,5.2,1,wall);f.box(s*(w/2+3.1),4.7,-1.6,4,.3,1.3,cap)
    }
    f.box(0,6.2,-1,w,1.4,3.4,wall);f.box(0,7,-1,w+3.4,.42,3.8,cap)
    for(let x=-w/2+1.4;x<w/2-1;x+=2.6)f.box(x+.4,5.36,-.35,1.5,.09,.16,lit('#ffe2ae',1.2))
  }else if(type==='pylon'){
    const b=brands.find(x=>x.key===o.brand)
    for(const s of [-1,1])f.box(s*1.53,3,0,.27,6,.27,tint(b?.wall||'#8a8f96',.72))
    f.box(0,5.65,0,4.86,.22,.59,b?.band||b?.ink||'#b33324')
    f.box(0,6.55,0,4.78,1.51,.4,b?.plate||b?.wall||'#f2e8d5')
    for(const dir of [0,Math.PI]){
      const bp=f.at(0,0,0,dir)
      if(b)book.brand(bp,0,6.55,.215,4.61,1.15,b,1.12)
      else book.write(bp,0,6.55,.215,4.61,1.15,'GAS','#f2e8d5','#a33327','bold','SERVICE',1.12)
    }
    if(!b||fuelBrands.has(b.key)){
      // LED price board under the brand sign: live state averages, diesel green.
      const prices=pumpPrices(),fmt=v=>'$'+Number(v).toFixed(2)
      const rows=[['REG '+fmt(prices.regular),'#ffc46b'],['PLUS '+fmt(prices.midGrade),'#ffc46b'],
        ['SUPER '+fmt(prices.premium),'#ffc46b'],['DSL '+fmt(prices.diesel),'#3ddc68']]
      f.box(0,4.62,0,3.7,1.72,.3,'#14161a')
      for(const dir of [0,Math.PI]){
        const p=f.at(0,0,0,dir)
        rows.forEach(([txt,fg],i)=>book.write(p,0,5.28-i*.4,.17,3.3,.34,txt,'#14161a',fg,'bold','',.95,true))
      }
    }
    f.box(0,.32,0,3.91,.64,.86,surface('#9a9890',K.stone))
  }else if(type==='gore'){
    f.box(0,1.15,0,.09,2.3,.09,metal('#9aa09d'))
    f.box(0,2.08,0,1.89,.65,.07,'#0b5d36')
    book.write(f,0,2.08,.04,1.82,.59,'EXIT '+(o.exit?o.exit+' ':'')+(o.left?'↖':'↗'),'#0b6b3d','#f6f7f2','bold','',.6,true)
  }else if(type==='limit'){
    f.box(0,1.2,0,.07,2.4,.07,metal('#9aa09d'))
    if(o.metric)f.box(0,2.15,0,.66,.66,.04,'#c3232b')
    else f.box(0,2.12,0,.64,.8,.04,'#16181a')
    book.limit(f,0,o.metric?2.15:2.12,.05,o.metric?.64:.6,o.metric?.64:.76,String(o.speed),o.metric)
  }else if(type==='crossing'){
    const r=.76*Math.SQRT1_2,grey=metal('#9aa09d')
    f.box(0,1.3,0,.07,2.6,.07,grey)
    f.face([[0,2.1-r,.036],[-r,2.1,.036],[0,2.1+r,.036],[r,2.1,.036]],grey)
    book.warning(f,2.1,.045,.76,o.animal)
  }else if(type==='bench'){
    for(let i=0;i<5;i++)f.box(0,.585,i*.101-.201,1.84,.064,.079,wood)
    for(let i=0;i<3;i++)f.box(0,.739+i*.141,-.22,1.84,.111,.06,wood)
    for(const s of [-.737,.737]){
      f.box(s,.571,-.212,.045,.98,.084,steel)
      f.box(s,.36,.175,.066,.489,.06,steel)
      f.box(s,.5,0,.073,.069,.55,steel)
    }
    f.shade(0,0,2.19,.87,.79)
  }else if(type==='bin'){
    f.cyl(0,.571,0,.226,.927,metal('#23493d'),10,.29)
    f.cyl(0,1.031,0,.302,.065,steel)
    f.cyl(0,1.08,0,.174,.048,'#171917')
    for(let i=0;i<10;i++)f.at(0,.61,0,i*TAU/10).box(0,0,.264,.019,.711,.048,'#476353')
  }else if(type==='mail'){
    const blue=metal('#204577')
    f.box(0,.743,0,.627,.789,.516,blue)
    f.tube([-.31,1.119,0],[.31,1.119,0],.257,blue,10)
    f.box(0,1.142,.247,.519,.122,.066,'#0c1930')
    f.box(0,.797,.266,.312,.158,.018,white)
    for(const s of [-1,1])f.box(s*.246,.267,0,.081,.297,.411,blue)
  }else if(type==='hydrant'){
    build(hydrant,f.at(0,.13,0),lod)
  }else if(type==='progress'){
    // Tells how far a place is: wire model, being built, or a first version.
    const post=wood,frame={soon:'#2f6fa3',building:'#d9822b',phase1:'#4d6b45',phase2:'#2e7d5b',phase3:'#8a6a1f'}[o.far]
    for(const s of [-1,1])f.box(s*1.02,.95,0,.1,1.9,.1,post)
    f.box(0,1.42,.02,2.3,1.02,.08,frame)
    book.write(f,0,1.67,.066,2.16,.42,o.title,frame,'#ffffff','bold','',.5)
    book.write(f,0,1.2,.066,2.16,.46,o.name,'#f6f1e4','#24312a','bold',o.text,.5)
    f.shade(0,0,2.3,.5)
  }else if(type==='board'){
    for(const x of [-.35,.35])for(const s of [-1,1])f.tube([x,.117,s*.289],[x,1.336,0],.042,wood,5)
    f.box(0,.792,0,.762,.967,.181,wood)
    book.write(f,0,.884,.11,.701,.677,o.text,'#253531','#f5dfb2','bold','•  TODAY  •',.44,true)
    f.shade(0,0,.92,.739)
  }else if(type==='produce'){
    for(let k=0;k<3;k++){
      const p=f.at((k-1)*.673,.1,0)
      p.box(0,.234,0,.61,.466,.588,wood)
      p.box(0,.612,0,.64,.241,.62,wood)
      for(let i=0;i<3;i++)for(let j=0;j<4;j++)p.ball((i-1)*.177,.747+r()*.045,(j-1.5)*.122,.081,.087,.076,
        tint(['#df3724','#85a639','#ff902e'][k],r.range(.74,1.29)),6,4)
    }
  }
}

function parkedCar(f,o,lod){
  const paint=metal(o.color),glass='#1c252d',tire='#141414'
  const long=o.body==='pickup'?5.3:o.body==='hatch'?4:4.6,tall=o.body==='suv'||o.body==='pickup'
  const lift=tall?.12:0
  f.box(0,.55+lift,0,1.8,.6,long,paint)
  if(o.body==='pickup'){
    f.box(0,1.08+lift,.75,1.66,.5,1.7,glass)
    f.box(0,1.36+lift,.75,1.58,.07,1.6,paint)
    f.box(0,.92+lift,-1.35,1.74,.18,2.2,paint)
  }else{
    const cab=o.body==='suv'?2.9:o.body==='hatch'?2.2:2.3,z=o.body==='suv'||o.body==='hatch'?-.25:-.1
    f.box(0,1.1+lift,z,1.64,.52,cab,glass)
    f.box(0,1.39+lift,z,1.56,.07,cab-.2,paint)
  }
  if(lod)return
  for(const sx of [-.84,.84])for(const sz of [-long*.3,long*.3])f.box(sx,.33,sz,.24,.66,.66,tire)
  for(const sx of [-.6,.6]){
    f.box(sx,.62+lift,long/2+.005,.34,.14,.02,'#f4efd8')
    f.box(sx,.66+lift,-long/2-.005,.3,.12,.02,'#9b1a1a')
  }
  f.shade(0,0,long+.5,2.2,.55)
}

function mileSign(f,mile,book){
  const [whole,part]=String(mile).split('.')
  const rows=[...whole]
  if(part)rows.push('.'+part)
  const w=.64,h=.4+rows.length*.42,y=1.04+h/2
  f.box(0,y,0,.076,y*2,.064,zinc)
  f.box(0,y,.058,w,h,.048,metal('#afb5af'))
  const uv=book.tile('mile|'+mile,96,60+rows.length*63,(c,W,H)=>{
    c.fillStyle='#006044';c.fillRect(0,0,W,H)
    c.strokeStyle=c.fillStyle='#fffef4';c.lineWidth=3
    c.beginPath();c.roundRect(6,6,W-12,H-12,8);c.stroke()
    c.textAlign='center';c.textBaseline='middle';c.font='bold 31px Arial'
    c.fillText('MILE',W/2,32,W-23)
    c.font='bold 62px Arial'
    rows.forEach((v,i)=>c.fillText(v,W/2,85+63*i,W-28))
  })
  f.panel(0,y,.087,w,h,surface(0xffffff,K.sign,.8),uv)
}

function exitSign(f,o,book,lod){
  const steel=metal('#aaaead'),dir=o.left?-1:1,w=8.2,h=3.38,y=7.74
  const x=-dir*((o.reach??3.4)+o.span*.24),end=x-dir*w*.49
  f.cyl(0,4.34,0,.235,8.68,steel,8)
  f.cyl(0,.4,0,.47,.8,'#999892',8)
  for(const height of [7,8.41])f.box(end/2,height,0,Math.abs(end),.15,.15,steel)
  if(lod<2)for(let i=0;i<8;i++)f.tube([end*i/8,7+(i%2)*1.41,0],[end*(i+1)/8,8.41-(i%2)*1.41,0],.055,steel,4)
  const green='#006348',white='#faf9ee'
  f.box(x,y,.18,w,h,.21,green)
  const uv=book.tile(['exit',o.exit,o.text,o.arrow,o.left,o.beeRidge].join('|'),512,208,(c,W,H)=>{
    c.fillStyle=green;c.fillRect(0,0,W,H)
    c.strokeStyle=c.fillStyle=white;c.lineWidth=4
    c.beginPath();c.roundRect(8,8,W-16,H-16,11);c.stroke()
    c.textAlign='center';c.textBaseline='middle'
    if(o.beeRidge){
      c.fillRect(100,18,98,48)
      c.fillStyle='#192824';c.font='900 44px Arial';c.fillText('758',149,45);c.fillStyle=white;c.font='bold 38px Arial';c.fillText('Sarasota',318,45)
    }
    c.fillStyle=white;c.font='bold 57px Arial'
    c.fillText(o.text||'EXIT '+o.exit,256,o.beeRidge?103:77,462)
    c.font='bold 40px Arial'
    if(o.arrow){
      c.save();c.translate(256,o.beeRidge?158:145);c.scale(dir,1)
      c.beginPath();c.moveTo(-29,19);c.lineTo(27,-17);c.lineTo(-6,-17);c.moveTo(27,-17);c.lineTo(27,12)
      c.lineWidth=10;c.stroke();c.restore()
    }else c.fillText(o.sub,256,o.beeRidge?165:145,446)
  })
  f.panel(x,y,.299,w,h,surface(0xffffff,K.sign,.78),uv)
  if(o.exit&&o.text){
    const tx=x+dir*2.36
    f.box(tx,y+2.11,.18,3.48,.84,.2,green)
    book.write(f,tx,y+2.11,.292,3.48,.84,'EXIT '+o.exit,green,white,'bold','',.86,true)
  }
}
