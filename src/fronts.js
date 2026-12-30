import {hasRoom} from './displays.js'
import {K,lit,metal,surface,tint} from './mesh.js'
import {clamp,polygonDistance} from './math.js'
import {garageDoor,quad,steps} from './styles.js'
import {shopObject,wallSpace} from './streetscape.js'
import {groundY} from './elevation.js'
import {kinds} from './kinds.js'
import {brandOf} from './brands.js'

// Fronts that tell what a building is: shops by their window, lettering and sign,
// public buildings by the part everyone knows them by. In every drawing x runs along
// the wall, y up and z out into the street.
const half=Math.PI/2,iron=metal('#2d3034'),limestone='#cbc2ac',stone=color=>surface(color,K.stone)
const hex=c=>typeof c==='number'?'#'+c.toString(16).padStart(6,'0'):c
const part=(art,u0,u1)=>art.map(([,v],k)=>[art[0][0]+(art[1][0]-art[0][0])*(k===1||k===2?u1:u0),v])
const letters=(q,book,x,y,z,w,h,text,ground)=>book.write(q,x,y,z,w,h,text,hex(ground),'#3b362e','carved bold','',.35)

// ---- shops ----
const awnings=['#2f5a50','#7a2f2a','#27424f','#a8842f','#4a4038','#5a2f4a','#3b5a35']
const bold=['#8f2f2a','#234a6b','#2f5a3f','#b5702a','#4a3a5f','#2b2f33','#8a6a24','#1f5f66']
export function shopfront(q,x,w,book,name,kind,r,lod,modern,sign,small=false,building){
  // A low bulkhead, tall glass, a door, a sign band and sometimes an awning.
  kind||=kinds.gift
  if(kind.look==='garage'&&w>5){workshop(q,x,w,book,name,r,lod);return}
  const chain=brandOf(name),own=r.pick(modern?bold:awnings),color=chain?chain.band||chain.plate||chain.ink:own,board=chain&&(chain.plate||'#f4f1ea')
  const banking=!chain&&kind.look==='bank',frame=banking?'#b9b09a':modern?'#3b4245':tint(color,.8),fascia=modern&&!banking?color:hex(tint(color,.8))
  quad(q,x-w/2,x+w/2,0,3.75,frame,.02)
  if(lod>1){q.panel(x,1.7,.04,w-.5,2.5,surface('#3d4a50',K.glass));q.panel(x,3.35,.05,w-.3,.62,banking?frame:color);return}
  const art=book.shop(kind.window),glass=surface(0xffffff,K.window,.95),side=w<5.5?r()<.5?0:1:.5
  const n=Math.max(side===.5?2:1,Math.round((w-1.3)/(modern?2.1:1.7))),each=(w-1.6)/n,before=side===.5?Math.ceil(n/2):side*n
  const dx=x-w/2+.2+each*before+.6
  const close=!lod&&building&&q.b.details&&building.look.room>=1.5
  const wall={x:q.x,z:q.z,yaw:q.a}
  const clear=depth=>wallSpace(q.b.world,building,wall,x,w/2-.2,depth)
  const painted=close&&!modern&&!banking&&!kind.neon&&!hasRoom(kind.window)&&clear(.49)
  const left=dx-.6-(x-w/2+.2),right=w-1.6-left
  // On a sloping street the front reaches down to the sidewalk. Joinery made to stand on it may stretch a little, not more.
  function drop(u){
    const [x,,z]=q.point(u,0,.3)
    return groundY(q.b.world,{x,z})-groundY(q.b.world,building)
  }
  const level=u=>Math.abs(drop(u))<.45
  const detailed=painted&&level(dx)&&[left,right].every(span=>span<.01||span>=1.2&&span<=1.65||span>=2.4&&span<=4.6)
  function insert(id,u,scale,y=0,sy=1,z=.06){
    const [X,,Z]=q.point(u,0,z)
    if(!y){
      y=drop(u)
      sy*=(2.8-y)/2.8
    }
    if(/^shop/.test(id))id+=':'+hex(frame)
    q.b.details.push({id,x:X,z:Z,y,yaw:q.a,base:building,scale,sy})
  }
  // Flat panels back the close-up joinery when the visitor moves away.
  if(detailed){
    insert('shopdoor',dx,1)
    for(const [span,side] of [[left,-1],[right,1]]){
      if(span<.01)continue
      const u=dx+side*(.6+span/2)
      const narrow=span<2
      q.panel(u,1.46,.05,span-.04,narrow?1.9:2.8,glass,part(art,side<0?0:.5,side<0?.5:1))
      if(narrow)insert('window',u,(span-.03)/1.24,.48)
      else insert('shopwindow',u,(span-.03)/3.2)
    }
    q.panel(dx,1.4,.05,1.1,2.8,glass,part(art,.42,.58))
  }else{
    const low=modern?.18:.6
    for(let i=0;i<n;i++){
      const left=x-w/2+.2+each*(i+.5)+(i>=before?1.2:0),b=low+.02,t=2.82
      q.panel(left,(b+t)/2,.05,each-.09,t-b,glass,part(art,i/n,(i+1)/n))
      q.box(left,low/2+.02,.07,each,low,.12,tint(frame,1.15));q.box(left+each/2,1.72,.08,.07,2.4,.1,frame)
      if(!modern&&!lod)q.box(left,2.36,.075,each,.05,.07,frame)
    }
    // The carved door goes with every old front, also beside a window with a furnished room behind it.
    const door=close&&!modern&&!banking&&level(dx)&&clear(.49)
    if(door)insert('shopdoor',dx,1)
    q.panel(dx,1.2,.052,1,2.3,glass,part(art,.42,.58));q.box(dx,2.42,.08,1.15,.1,.12,frame)
    if(!lod&&!door){q.box(dx,.14,.09,.98,.26,.05,tint(frame,.8));q.box(dx+.36,1.1,.12,.035,.5,.05,metal('#b9a878'))}
  }
  q.box(x,3.38,.13,w-.06,.72,.22,board||(banking?frame:modern?color:frame))
  if(banking)for(const s of [-1,1])q.box(x+s*(w/2-.22),1.75,.16,.4,3.5,.32,'#cfc6b0')
  const wide=Math.min(w-.4,name.length*(kind.sign==='bold'?.38:.33)+1.4)
  if(chain)book.write(q,x,3.38,.255,Math.min(w-.4,chain.text.length*.38+1.4),.6,chain.text,board,chain.ink,{script:'italic bold',serif:'serif bold'}[chain.font]||'bold','',.9,small)
  else if(name){
    const text=kind.sign==='bold'?name.toUpperCase():name
    if(banking)letters(q,book,x,3.38,.255,wide,.56,text.slice(0,30),frame)
    else book.write(q,x,3.38,.255,wide,.56,text.slice(0,32),fascia,'#f6e8c8',kind.sign==='serif'?'serif bold':kind.sign==='italic'?'italic bold':'bold','',.8,small)
  }
  const cloth=sign!==false&&r()<kind.awning&&!/^(hair|bar)$/.test(kind.key)
  if(cloth&&close&&w>=4.4&&w<=6.4&&!kind.neon&&!/cafe|bakery|florist|grocery/.test(kind.key)&&clear(1.46)){
    insert('awning',x,(w-.4)/4,2.19,.63,.15)
  }else if(cloth){
    const c=surface(color,K.cloth),l=x-w/2+.15,R=x+w/2-.15,pale=surface('#e9e0cb',K.cloth),n=!lod&&/cafe|bakery|florist|grocery/.test(kind.key)?Math.max(2,Math.round((R-l)/.5)):1
    for(let i=0;i<n;i++){
      const a=l+(R-l)*i/n,b=l+(R-l)*(i+1)/n,m=i%2?pale:c
      q.face([[a,2.55,1.15],[b,2.55,1.15],[b,3.05,.2],[a,3.05,.2]],m);q.panel((a+b)/2,2.44,1.15,b-a,.24,m)
    }
    for(const s of [l,R])q.face([[s,2.55,1.15],[s,3.05,.2],[s,2.55,.2]],c)
  }
  if(lod)return
  if(kind.neon&&n>1&&w>3.4)book.write(q,x+(side?-1:1)*(w/2-1.1),2.42,.075,kind.neon.length*.17+.3,.27,kind.neon,'#17120f','#ff6a4a','bold','',1.5,true)
  if(close&&name)shopObject(q.b.world,q.b.details,building,{x,w,dx,kind})
  if(name)street(q,x,w,book,kind,r,cloth)
  q.pool(x,1.3,4.5,'#ffc678',.8);q.glow(x,2.3,.4,'#ffc678',2.4,.2)
}
// The object on the pavement or wall that marks each kind.
function street(q,x,w,book,kind,r,cloth){
  const edge=x+w/2-.32,out=metal('#5d6468')
  if(kind.key==='bank'){
    q.box(edge-.5,1.25,.17,.72,1.3,.3,'#4a5358');q.panel(edge-.5,1.52,.325,.4,.3,lit('#8fc3d8',.8));q.box(edge-.5,1.2,.36,.5,.05,.16,out);book.write(q,edge-.5,1.78,.33,.6,.16,'ATM','#23466a','#f4f1ea','bold','',.9,true)
  }else if(kind.key==='florist'||kind.key==='grocery'){
    for(let k=0;k<Math.min(4,Math.floor((w-2)/1.1));k++){
      const px=x-w/2+.75+k*.95;if(Math.abs(px-x)<1)continue
      if(kind.key==='grocery'){q.box(px,.36,.62,.8,.72,.6,surface('#8a6a45',K.wood),true);const c=r.pick(['#c23b36','#e08a2f','#7f9a3f','#d8b73f']);for(let i=0;i<4;i++)for(let j=0;j<3;j++)q.ball(px-.28+i*.19,.76,.44+j*.18,.095,.085,.095,c,5,3)}
      else{q.cyl(px,.2,.6,.14,.4,out,8,.18);for(let i=0;i<7;i++){const a=i*.9,c=r.pick(['#d8485a','#f1c84b','#f2eee6','#c76fb0']);q.ball(px+Math.sin(a)*.13,.55+i%3*.07,.6+Math.cos(a)*.13,.06,.055,.06,c,5,3)}q.ball(px,.45,.6,.17,.12,.17,surface('#4a6a3f',K.leaf),6,4)}
    }
  }else if(kind.key==='convenience'&&w>5){
    q.box(x-w/2+1,.8,.42,1.2,1.5,.66,'#b9c0c0');for(const s of [-.29,.29])q.box(x-w/2+1+s,.72,.76,.54,1.1,.03,'#a3adb0');q.box(x-w/2+1,1.4,.76,1.14,.2,.03,'#2f6f9a')
  }
  // Every other shop hangs a small sign out over the pavement.
  if(!cloth&&r()<.5&&!/bank|hair|bar/.test(kind.key)){
    const c=r.pick(bold);q.box(edge,3.1,.5,.035,.035,.8,iron);q.box(edge,2.72,.55,.05,.6,.6,surface(c,K.paint));q.box(edge,2.72,.55,.06,.46,.46,surface('#efe6cf',K.paint));q.box(edge,2.72,.55,.07,.3,.3,surface(c,K.paint))
  }
}
function rollers(q,xs,wide,tall,color,lod){
  for(const x of xs){
    q.box(x,tall/2+.12,.02,wide+.5,tall+.3,.16,limestone)
    garageDoor(q.at(x,0,.3),{x:0,w:wide,b:.03,t:tall},color,lod)
  }
}
function workshop(q,x,w,book,name,r,lod){
  const n=clamp(Math.floor((w-2.4)/4),1,4),color=r.pick(bold),wall=r.pick(['#d9d4c8','#c9ccca','#e3dcc8'])
  quad(q,x-w/2,x+w/2,0,3.75,wall,.02)
  if(lod>1){q.panel(x-1,1.6,.04,w-2.6,3,'#8f9698');q.panel(x,3.4,.05,w-.2,.6,color);return}
  const room=w-2.4,at=k=>x-w/2+2.2+room*(k+.5)/n
  rollers(q,Array.from({length:n},(_,k)=>at(k)),Math.min(3,room/n-.7),2.75,'#c9cccb',lod)
  q.panel(x-w/2+1.1,1.3,.07,1.5,2.4,surface(0xffffff,K.window,.8),part(book.shop('garage'),0,.3))
  q.box(x,3.42,.13,w-.06,.62,.22,color)
  if(name)book.write(q,x,3.42,.255,Math.min(w-.4,name.length*.36+1.6),.52,name.toUpperCase().slice(0,32),color,'#f6f2e6','bold','',.8)
  if(!lod)for(const [dx,h] of [[.4,3],[1.15,2]])for(let k=0;k<h;k++)q.cyl(x-w/2+dx,.13+k*.23,.75,.33,.21,surface('#1f2122',K.plain),10)
}

// ---- public buildings ----
const face=(book)=>book.tile('clockface',128,128,(c,w,h)=>{
  c.fillStyle='#f4efdf';c.fillRect(0,0,w,h);c.translate(w/2,h/2);c.fillStyle='#23211e'
  c.beginPath();c.arc(0,0,62,0,7);c.arc(0,0,55,0,7,true);c.fill()
  for(let i=0;i<12;i++){c.save();c.rotate(i*Math.PI/6);c.fillRect(-2.5,-50,5,i%3?9:15);c.restore()}
  for(const [a,l,t] of [[5.24,29,7],[1.05,43,5]]){c.save();c.rotate(a);c.fillRect(-t/2,-l,t,l+8);c.restore()}
})
// Columns under a pediment, up a flight of steps.
export function portico(q,book,b,w,h,room,color,lod){
  const base=room>4?clamp(h*.1,.5,1.3):.3,H=clamp(h*.68,3.2,9.5),n=w>24?6:4,r=H*.056
  const span=Math.min(w*.62,(n-1)*H*.36),deep=room>6.5?2.9:1.5,top=base+H,m=stone(color),pale=stone(tint(color,1.06))
  q.box(0,base/2,deep/2,span+2.2*r+.9,base,deep+.5,stone(tint(color,.86)),true)
  if(room>4)steps(q,0,base,span+.4,stone(tint(color,.9)),lod,false,deep+.2)
  for(let i=0;i<n;i++){
    const x=span*(i/(n-1)-.5),z=deep-.35
    q.cyl(x,base+H/2,z,r,H,m,lod>1?6:lod?9:16,r*.84,false)
    if(lod>1)continue
    q.box(x,base+.12,z,r*2.7,.24,r*2.7,pale);q.box(x,top-.1,z,r*2.5,.2,r*2.5,pale)
    if(!lod){q.cyl(x,base+.32,z,r*1.18,.16,pale,16);q.cyl(x,top-.27,z,r*1.12,.14,pale,16)}
  }
  const wide=span+2.6*r+.3,beam=clamp(H*.13,.6,1.15),rise=wide*.17,z=deep+.02
  q.box(0,top+beam/2,deep/2,wide,beam,deep,m);q.box(0,top+beam+.09,deep/2+.1,wide+.5,.2,deep+.45,pale)
  const y=top+beam+.19,W=wide/2+.25
  q.face([[-W+.3,y,z-.12],[W-.3,y,z-.12],[0,y+rise,z-.12]],stone(tint(color,.95)))
  for(const s of [-1,1]){
    const slab=[[s*W,y,z+.2],[0,y+rise+.12,z+.2],[0,y+rise+.12,-.4],[s*W,y,-.4]],up=slab.map(([a,c,d])=>[a,c+.26,d])
    q.face(up,surface('#6f7672',K.roof));q.face([slab[0],slab[1],up[1],up[0]],pale);q.face([slab[3],slab[0],up[0],up[3]],pale)
  }
  q.face([[-W,y,-.4],[W,y,-.4],[0,y+rise+.3,-.4]],m)
  if(lod>1)return
  if(b.name)letters(q,book,0,top+beam/2,z+.015,Math.min(wide-.3,b.name.length*beam*.62+.6),beam*.74,b.name.toUpperCase().slice(0,44),color)
  // Three tall doors behind the columns.
  const tall=Math.min(H*.52,3.6)
  for(const x of n>4?[-H*.36,0,H*.36]:[0]){q.box(x,base+tall/2+.1,.05,1.9,tall+.35,.12,pale);q.panel(x,base+tall/2,.13,1.5,tall,'#4a3222');for(const s of [-1,1])q.panel(x+s*.36,base+tall*.55,.145,.56,tall*.72,surface(0xffffff,K.window,.7),book.window(5))}
  if(!lod)for(const s of [-1,1]){q.pool(s*span*.3,deep,5,'#ffdca0',.7);q.glow(s*span*.3,top-.8,deep*.4,'#ffdca0',2.2,.2)}
}
// The tower on a courthouse or city hall roof: clock stage, then a dome or a spire.
export function crown(f,b,book,h,kind,color,lod){
  const p=b.points,mid={x:p.reduce((s,a)=>s+a.x,0)/p.length,z:p.reduce((s,a)=>s+a.z,0)/p.length}
  const hit=polygonDistance(mid,p),s=clamp(Math.min(b.look.w,b.look.d)*.27,2.6,8)
  if(!hit.inside||hit.d<s*.62)return false
  const q=f.at(mid.x,h,mid.z,b.look.yaw||0),m=stone(color),pale=stone(tint(color,1.06)),copper=surface(kind==='gold'?'#c9a13f':'#6f9484',kind==='gold'?K.metal:K.roof)
  let y=0
  const stage=(w,t,mat)=>{q.box(0,y+t/2,0,w,t,w,mat,true);y+=t}
  stage(s,s*.42,m);stage(s*1.08,.22,pale)
  const from=y;stage(s*.8,s*.82,m)
  if(lod<2)for(let k=0;k<4;k++){
    const d=q.at(0,from+s*.44,0,k*half)
    d.box(0,0,s*.4,s*.56,s*.56,.1,pale);d.panel(0,0,s*.4+.06,s*.48,s*.48,surface(0xffffff,K.sign,.55),face(book))
    for(const e of [-1,1])d.box(e*s*.37,0,s*.4,s*.07,s*.82,.12,pale)
  }
  stage(s*.94,.24,pale)
  if(kind==='spire'){q.at(0,0,0,Math.PI/4).cyl(0,y+s*.75,0,s*.6,s*1.5,surface('#57605f',K.shingle),4,.05);y+=s*1.5}
  else{
    const n=lod>1?6:lod?10:18,R=s*.4
    q.cyl(0,y+s*.16,0,R*.98,s*.32,m,n);if(!lod)for(let k=0;k<8;k++){const a=k*half/2;q.cyl(Math.sin(a)*R,y+s*.16,Math.cos(a)*R,s*.028,s*.32,pale,6)}
    y+=s*.32;q.cyl(0,y+.08,0,R*1.12,.16,pale,n);y+=.16
    for(let k=0,K=lod>1?2:5;k<K;k++){const a=k/K*half,c=(k+1)/K*half;q.cyl(0,y+R*1.05*(Math.sin(a)+Math.sin(c))/2,0,Math.cos(a)*R,R*1.05*(Math.sin(c)-Math.sin(a)),copper,n,Math.max(.02,Math.cos(c)*R),false)}
    y+=R*1.02
  }
  if(lod<2){q.cyl(0,y+s*.14,0,.09,s*.3,iron,5,.03);q.ball(0,y+s*.3,0,.14,.14,.14,metal('#c9a13f'),7,5)}
  return true
}
// A flat roof over the door of a police station, school, hospital or post office.
function canopy(q,book,w,wide,text,band,color,lod,room,deep=2.4){
  // The posts stay off the pavement where the street is close.
  deep=clamp(room-1.6,.9,deep)
  const W=Math.min(w-.6,wide)
  q.box(0,3.05,deep/2,W,.34,deep,stone('#d5d1c6'));if(band)q.box(0,3.05,deep+.01,W+.04,.36,.05,band)
  if(deep>1.5)for(const s of [-1,1])q.box(s*(W/2-.3),1.45,deep-.3,.24,2.9,.24,stone('#c2bdb0'))
  if(lod>1)return
  q.box(0,1.35,.06,3.3,2.75,.12,'#4a5256');for(let i=0;i<4;i++)q.panel((i-1.5)*.8,1.32,.13,.74,2.5,surface(0xffffff,K.window,.9),part(book.shop('office'),i/4,(i+1)/4))
  if(text)book.write(q,0,3.6,deep-.1,Math.min(W,text.length*.42+1),.62,text,color,'#f6f3ea','bold','',.75)
  if(!lod){q.pool(0,deep*.6,5,'#fff0cc',.8);q.glow(0,2.8,deep*.5,'#fff0cc',2.4,.22)}
}
const title=(q,book,b,w,y,ground)=>b.name&&letters(q,book,0,y,.09,Math.min(w-.8,b.name.length*.42+.8),.68,b.name.toUpperCase().slice(0,44),ground)
// The front of a public building. Returns false when the plain door will do.
export function publicFront(q,book,b,spec,w,h,room,r,lod){
  const place=b.look.place,trim=spec.trim||limestone,y=Math.min(h-.75,4.75)
  if(spec.portico&&w>9&&h>5.2){portico(q,book,b,w,h,room,trim,lod);return true}
  if(w<5)return false
  if(place==='fire'){
    const n=clamp(Math.floor((w-2.6)/4.9),1,5),tall=Math.min(3.9,h-2.2),span=Math.min(w-2.6,n*5.2),shift=w>8?-1.1:0
    rollers(q,Array.from({length:n},(_,k)=>shift+span*((k+.5)/n-.5)),Math.min(3.7,span/n-.8),tall,'#a3262a',lod)
    if(lod<2){
      const x=shift+span/2+1.1;if(x+.6<w/2){q.box(x,1.2,.05,1.2,2.4,.14,limestone);q.panel(x,1.15,.13,.95,2.2,'#7c2f2a')}
      const name=(b.name||'Fire Station').toUpperCase().slice(0,40);letters(q,book,shift,tall+.78,.12,Math.min(w-.6,name.length*.44+.8),.7,name,trim)
      if(!lod)for(let k=0;k<n;k++){const x=shift+span*((k+.5)/n-.5);q.box(x,tall+.2,.3,.3,.2,.4,iron);q.glow(x,tall+.1,.5,'#ffdca0',1.8,.25);q.pool(x,2,4.5,'#ffdca0',.6)}
    }
    return true
  }
  if(place==='police'){
    canopy(q,book,w,6.4,'POLICE','#23466a','#23466a',lod,room)
    if(lod<2){if(h>6)title(q,book,b,w,y+.35,trim);for(const s of [-1,1]){const x=s*(Math.min(w-.6,6.4)/2+.45);if(Math.abs(x)<w/2){q.box(x,2.1,.2,.08,.08,.4,iron);q.ball(x,2.3,.38,.17,.2,.17,lit('#5c8fe0',.9),9,6)}}}
    return true
  }
  if(place==='hospital'){canopy(q,book,w,b.name?11:6,b.name?'EMERGENCY':'',b.name?'#b3262e':'#5d6468','#b3262e',lod,room,4.6);if(lod<2&&h>7)title(q,book,b,w,y+.5,trim);return true}
  if(place==='post'){canopy(q,book,w,5,'','#23466a','#23466a',lod,room,1.8);if(lod<2){const text='UNITED STATES POST OFFICE';letters(q,book,0,Math.min(h-.5,3.75),.09,Math.min(w-.5,9.5),.62,text,trim)}return true}
  if(/school|community|government/.test(place)&&!spec.portal){canopy(q,book,w,5.6,'',spec.band||'#5d6468','#3a4a55',lod,room);if(lod<2)title(q,book,b,w,Math.min(h-.5,3.85),trim);return true}
  if(place==='jail'){canopy(q,book,w,4.4,'','#5d6468','#3a4a55',lod,room,1.6);if(lod<2)title(q,book,b,w,Math.min(h-.5,3.85),trim);return true}
  if(place==='hotel'){
    const W=Math.min(w-.5,7),deep=clamp(room-2.2,1.4,2.8)
    q.box(0,3.35,deep/2,W,.42,deep,'#3a3630');q.box(0,3.17,deep/2,W+.06,.06,deep+.06,lit('#ffe2b0',1.1))
    if(lod<2){
      q.box(0,1.5,.05,W-.8,3,.1,'#4a4036');for(let i=0;i<4;i++)q.panel((i-1.5)*(W-1)/4,1.45,.12,(W-1)/4-.12,2.7,surface(0xffffff,K.window,1.05),part(book.shop('office'),i/4,(i+1)/4))
      if(b.name)book.write(q,0,3.36,deep+.02,W-.3,.4,b.name.slice(0,34),'#3a3630','#f3dfae','serif bold','',1.1)
      q.pool(0,deep*.6,6,'#ffd9a0',1);q.glow(0,3,deep*.6,'#ffd9a0',3,.3)
    }
    blade(q,book,b.name,w/2-.4,h,'#5a2230',lod);return true
  }
  if(place==='theatre'){
    const W=Math.min(w-.4,11),deep=clamp(room-2,1.5,3)
    q.box(0,3.75,deep/2,W,1.25,deep,'#7a1f28');for(const y of [3.14,4.36])q.box(0,y,deep/2,W+.12,.09,deep+.12,lit('#ffcf7a',1.5))
    if(lod>1)return true
    book.write(q,0,3.75,deep+.02,W-.3,1.05,(b.name||'THEATER').toUpperCase().slice(0,30),'#f2ead6','#2a1a1c','bold','',1)
    q.box(0,1.45,.05,W-1.2,2.9,.1,'#3a2420');for(let i=0;i<6;i++)q.panel((i-2.5)*(W-1.6)/6,1.4,.12,(W-1.6)/6-.14,2.6,surface(0xffffff,K.window,1.1),part(book.shop('cinema'),i/6,(i+1)/6))
    if(!lod)for(let i=0;i<=W/.4;i++)q.ball(-W/2+i*.4,3.02,deep+.02,.05,.05,.05,lit('#ffe1a8',2),5,3)
    q.pool(0,deep,7,'#ffb25e',1.2);q.glow(0,3,deep*.6,'#ffc27a',3.2,.35);blade(q,book,b.name,w/2-.5,Math.max(h,8),'#7a1f28',lod);return true
  }
  return false
}
// A tall sign that stands out from the wall, read from top to bottom.
function blade(q,book,name,x,h,color,lod){
  if(!name||h<7.5||lod>1)return
  const tall=Math.min(h-4.9,Math.max(2.6,name.length*.42),11),y=4.7+tall/2,s=q.at(x,y,.95)
  s.box(0,0,0,.3,tall+.2,1.15,color);for(const e of [-1,1])s.box(0,e*(tall/2-.4),-.75,.08,.08,.5,iron)
  const [a,b,c,d]=book.text(name.toUpperCase().slice(0,26),color,'#ffe6b0','bold')
  for(const e of [-1,1])s.at(0,0,0,e*half).panel(0,0,.165,1,tall,surface(0xffffff,K.sign,1.1),e>0?[b,c,d,a]:[b,c,d,a])
}
