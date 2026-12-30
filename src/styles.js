import {K,lit,metal,surface,tint} from './mesh.js'
import {clamp,random} from './math.js'
import {entryPath,plantings,sidesOf} from './frontage.js'
import {roof} from './homes.js'
import {drawFarm} from './farm.js'
import {palm,shrub} from './gulf.js'
import {pine,tree} from './props.js'
import {clearOfPavement} from './lanes.js'
import {kindOf,kinds} from './kinds.js'
import {brandOf} from './brands.js'
import {crown,publicFront,shopfront} from './fronts.js'

// What stands beside a shop when the map does not say.
const usual=['restaurant','cafe','clothes','office','beauty','gift','grocery','books','furniture','bar','pharmacy','fastfood']

// Regional buildings from a kit of parts. Three habits do most of the work:
// openings are cut into the wall so they cast a real shadow, every front has a
// base, a middle and a top, and the roofline is never bare. Beyond the nearest
// tiles one quad per storey carries the same windows, drawn in world.frag.
const half=Math.PI/2,iron=metal('#2d3034'),white='#eee9db',limestone='#cbc2ac'
const walls={brick:0,stone:1,stucco:1,siding:2,ashlar:3}
const skin={brick:K.brick,stone:K.stone,stucco:K.stone,siding:K.wood,ashlar:K.ashlar}
const mat=(kind,color)=>surface(color,skin[kind])

// ---- walls ----
const pack=(kind,w,h,sill)=>walls[kind]*1e6+Math.round(clamp(sill,.01,.98)*100)*1e4+Math.round(clamp(w,.01,.98)*100)*100+Math.round(clamp(h,.01,.98)*100)
export function quad(q,l,r,b,t,m,z=0){if(r-l>.005&&t-b>.005)q.face([[l,b,z],[r,b,z],[r,t,z],[l,t,z]],m)}
// Even bays across a wall, shared by every storey so windows line up.
function bays(w,step){
  const n=w<1.5?0:Math.max(1,Math.round((w-.5)/step))
  return Array.from({length:n},(_,i)=>w*((i+.5)/n-.5))
}
// One storey of wall with openings cut out of it. Returns nothing; holes are
// {x,w,b,t,deep}. The jambs, head and sill are real faces.
function pierced(q,w,b,t,holes,m,deep=.14){
  let x=-w/2
  for(const h of holes){
    const l=h.x-h.w/2,r=h.x+h.w/2,d=h.deep||deep
    quad(q,x,l,b,t,m);quad(q,l,r,b,h.b,m);quad(q,l,r,h.t,t,m)
    q.face([[l,h.b,0],[l,h.b,-d],[l,h.t,-d],[l,h.t,0]],m)
    q.face([[r,h.b,-d],[r,h.b,0],[r,h.t,0],[r,h.t,-d]],m)
    q.face([[l,h.b,0],[r,h.b,0],[r,h.b,-d],[l,h.b,-d]],m)
    q.face([[l,h.t,-d],[r,h.t,-d],[r,h.t,0],[l,h.t,0]],m)
    x=r
  }
  quad(q,x,w/2,b,t,m)
}
function sash(q,book,h,win,r,z=-.13){
  const lamp=r()<.3,room=book.window(4*r.int(0,2)+(lamp?r.int(1,3):0))
  const glass=surface(0xffffff,K.window,lamp?r.range(.5,1.05):.05),f=.055
  q.panel(h.x,(h.b+h.t)/2,z,h.w,h.t-h.b,win.frame||white)
  const [cols,rows]=win.panes||[1,2],w=(h.w-f)/cols,ht=(h.t-h.b-f)/rows
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
    q.panel(h.x-h.w/2+f/2+w*(i+.5),h.b+f/2+ht*(j+.5),z+.012,w-f*(cols>2?.6:1),ht-f*(rows>2?.6:1),glass,
      [[i/cols,j/rows],[(i+1)/cols,j/rows],[(i+1)/cols,(j+1)/rows],[i/cols,(j+1)/rows]].map(([u,v])=>[room[0][0]+(room[1][0]-room[0][0])*u,room[0][1]+(room[2][1]-room[0][1])*v]))
}
function dressing(q,h,win,m){
  const w=h.w,y=h.t,trim=win.trim||limestone
  q.box(h.x,h.b-.045,.045,w+.2,.09,.17,trim)
  if(win.head==='lintel')q.box(h.x,y+.12,.012,w+.32,.24,.05,trim)
  if(win.head==='hood'){
    q.box(h.x,y+.13,.035,w+.24,.22,.1,trim);q.box(h.x,y+.28,.09,w+.44,.09,.24,trim)
    for(const s of [-1,1])q.box(h.x+s*(w/2+.1),y+.1,.08,.1,.3,.17,trim)
  }
  if(win.head==='arch'){
    const R=w*.62,cy=y-Math.sqrt(Math.max(0,R*R-w*w/4))+.02,a0=Math.asin(Math.min(1,w/2/R))
    for(let i=0;i<6;i++){
      const a=-a0+i*a0/3,b=a+a0/3,p=(t,d)=>[h.x+Math.sin(t)*(R+d),cy+Math.cos(t)*(R+d),.03]
      q.face([p(a,0),p(b,0),p(b,.24),p(a,.24)],tint(m.color??m,.82))
    }
  }
  if(win.head==='casing'){
    q.box(h.x,y+.075,.025,w+.3,.15,.06,win.casing||white);q.box(h.x,y+.17,.05,w+.38,.05,.12,win.casing||white)
    for(const s of [-1,1])q.box(h.x+s*(w/2+.06),(h.b+y)/2,.02,.12,y-h.b,.05,win.casing||white)
  }
  if(win.shutters)for(const s of [-1,1])q.box(h.x+s*(w/2+.24),(h.b+y)/2,.03,.32,y-h.b+.04,.06,surface(win.shutters,K.wood))
}
// A storey at any distance. `cut` lists doors and garages already placed.
function storey(q,book,w,b,t,step,win,kind,color,r,lod,cut=[],seed=0){
  const m=mat(kind,color),H=t-b
  let xs=bays(w,step)
  if(win.none)xs=[]
  const ww=Math.min(win.w,w/Math.max(1,xs.length)-.35),wh=Math.min(win.h,H-.5),sill=win.sill??Math.max(.25,Math.min(.9,H-wh-.42))
  if(!xs.length||ww<Math.min(.4,win.w*.9)){pierced(q,w,b,t,lod?[]:cut,m);return}
  if(lod){
    const n=xs.length,u=seed%97
    q.face([[-w/2,b,0],[w/2,b,0],[w/2,t,0],[-w/2,t,0]],surface(color,K.facade,pack(kind,ww/(w/n),wh/H,sill/H)),
      [[u,seed%31],[u+n,seed%31],[u+n,seed%31+.9999],[u,seed%31+.9999]])
    return
  }
  const holes=cut.slice()
  for(const x of xs)if(!cut.some(c=>Math.abs(c.x-x)<(c.w+ww)/2+.28))holes.push({x,w:ww,b:b+sill,t:b+sill+wh,window:true})
  holes.sort((a,b)=>a.x-b.x)
  pierced(q,w,b,t,holes,m,win.deep)
  for(const h of holes)if(h.window){sash(q,book,h,win,r,-(win.deep||.14)+.004);dressing(q,h,win,m)}
}
// A slanted or square bay standing off the wall, one storey at a time.
function bay(q,book,x,width,deep,slant,y0,y1,fh,win,kind,color,r,lod,cap){
  const l=x-width/2,R=x+width/2,s=slant?Math.min(deep*.8,width*.27):.001
  const line=[[l,0],[l+s,deep],[R-s,deep],[R,0]]
  for(let i=0;i<3;i++){
    const a=line[i],b=line[i+1],dx=b[0]-a[0],dz=b[1]-a[1],w=Math.hypot(dx,dz)
    const f=q.at((a[0]+b[0])/2,0,(a[1]+b[1])/2,Math.atan2(-dz,dx))
    for(let y=y0,j=0;y<y1-.5;y+=fh,j++)
      storey(f,book,w,y,Math.min(y1,y+fh),w>2?1.15:9,{...win,w:Math.min(win.w,w-.34),none:!slant&&i!==1||w<.75},kind,color,r,lod,[],j*7+i)
    if(lod<2)f.box(0,y1+.09,.04,w+.12,.18,.2,cap)
  }
  q.face([[l,y1+.18,0],[line[1][0],y1+.18,deep],[line[2][0],y1+.18,deep],[R,y1+.18,0]],surface('#5b5550',K.roof))
  q.face([[R,y0,0],[line[2][0],y0,deep],[line[1][0],y0,deep],[l,y0,0]],tint(color,.7))
}

// ---- tops ----
function cornice(q,w,h,color,size,lod){
  if(lod>1){q.box(0,h-size*.3,size*.32,w+.02,size*.6,size*.64,color);return}
  q.box(0,h-size*.12,size*.42,w+size*.3,size*.24,size*.84,color)
  q.box(0,h-size*.36,size*.28,w+size*.1,size*.24,size*.56,tint(color,.94))
  q.box(0,h-size*1.02,size*.09,w,size*.14,size*.18,color)
  if(lod)return
  const n=Math.max(2,Math.round(w/Math.max(.5,size)))
  for(let i=0;i<n;i++)q.box(w*((i+.5)/n-.5),h-size*.68,size*.2,size*.17,size*.42,size*.4,tint(color,.9))
}
function parapets(f,b,sides,h,kind,color,lod,tall=.55,cope=limestone){
  if(lod>1)return
  for(const s of sides){
    const q=f.at(s.x,0,s.z,s.yaw)
    q.box(0,h+tall/2,-.13,s.w,tall,.26,mat(kind,color),true)
    q.box(0,h+tall+.035,-.13,s.w+.06,.07,.36,cope)
  }
}
function clutter(f,b,look,h,r,lod){
  for(const t of look.tanks||[])waterTank(f,t,h,lod)
  if(lod>1||look.area<90)return
  const n=clamp(Math.round(look.area/160),1,5),span=Math.min(look.w,look.d)*.24
  for(let i=0;i<n;i++){
    const x=b.x+r.range(-1,1)*span,z=b.z+r.range(-1,1)*span,q=f.at(x,h,z,sidesOf(b.points)[look.face].yaw)
    if(look.tanks?.some(t=>Math.hypot(t.x-x,t.z-z)<t.r+1.7)){r();continue}
    if(r()<.68){
      q.box(0,.62,0,1.7,1.05,1.35,metal('#8d8f8b'),true);q.cyl(0,1.18,0,.44,.1,iron,8)
    }else if(r()<.6)q.box(0,1.15,0,2.5,2.3,2.7,surface('#8b8175',K.stone),true)
    else for(let k=0;k<3;k++)q.cyl(k*.5,.45,0,.07,.9,iron,6)
  }
}
// A wooden tank on a steel stand. It is there to be seen against the sky, so
// it keeps its outline at every distance.
function waterTank(f,t,h,lod){
  const q=f.at(t.x,h,t.z,t.yaw),{r:R,stand}=t,tall=R*1.95,leg=R*.72,top=stand+tall
  const wood=surface(t.wood,K.wood,1),cap=surface(t.cap,K.roof)
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])q.box(x*leg,stand/2,z*leg,.17,stand,.17,iron,true)
  q.cyl(0,stand+tall/2,0,R,tall,wood,lod>1?8:lod?12:20,R*.95,false)
  q.cyl(0,top+R*.3,0,R*1.09,R*.6,cap,lod>1?8:lod?12:20,.04)
  if(lod>1)return
  q.box(0,stand-.08,0,R*2.02,.16,R*2.02,surface('#4b4037',K.wood))
  for(let k=0;k<4;k++){
    const s=q.at(0,0,0,k*half)
    s.box(0,stand*.5,leg,leg*2,.09,.09,iron)
    s.tube([-leg,.1,leg],[leg,stand*.5,leg],.035,iron,4);s.tube([leg,.1,leg],[-leg,stand*.5,leg],.035,iron,4)
  }
  q.cyl(0,stand/2,0,.16,stand,metal('#6d6a64'),6)
  for(let k=0;k<6;k++){const u=((k+.4)/6)**1.25;q.cyl(0,stand+tall*u,0,R*(1-.05*u)+.025,.055,iron,lod?12:20)}
  if(lod)return
  const z=R+.16
  for(const s of [-1,1])q.box(s*.2,top/2,z,.04,top,.04,iron)
  for(let y=.3;y<top;y+=.34)q.box(0,y,z,.4,.03,.03,iron)
  q.box(R*.35,top+R*.33,R*.42,.55,.07,.55,metal('#6d6a64'))
}
function chimney(q,h,color='#8d4a38',d=.5,x=0){
  q.box(x,h/2,d/2-.02,1.05,h,d,surface(color,K.brick),true)
  q.box(x,h+.07,d/2-.02,1.2,.14,d+.16,limestone)
}
function dormer(q,x,y,back,w,h,book,wallM,top,r,lod){
  // y is the roof height where the front face stands, `back` how far it runs in.
  const peak=h+w*.36
  quad(q,x-w/2,x+w/2,y-.35,y+h,wallM,0)
  q.face([[x-w/2,y+h,0],[x+w/2,y+h,0],[x,y+peak,0]],wallM)
  for(const s of [-1,1]){
    q.face([[x+s*w/2,y-.35,0],[x+s*w/2,y-.35,-back],[x+s*w/2,y+h,-back],[x+s*w/2,y+h,0]],wallM)
    q.face([[x+s*(w/2+.16),y+h-.11,.2],[x+s*(w/2+.16),y+h-.11,-back],[x,y+peak+.04,-back],[x,y+peak+.04,.2]],top)
    if(!lod)q.tube([x+s*(w/2+.16),y+h-.13,.2],[x,y+peak+.02,.2],.05,white,4)
  }
  const hole={x,w:w*.56,b:y+.12,t:y+h-.08}
  if(lod<2)sash(q,book,hole,{panes:[2,2]},r,.02)
}
function crossGable(q,x,w,h,pitch,back,wallM,top,lod,out=.12){
  const rise=w/2*pitch
  q.face([[x-w/2,h,out],[x+w/2,h,out],[x,h+rise,out]],wallM)
  for(const s of [-1,1]){
    q.face([[x+s*(w/2+.35),h-.35*pitch,out+.32],[x+s*(w/2+.35),h-.35*pitch,-.4],[x,h+rise,-back],[x,h+rise,out+.32]],top)
    if(lod<2)q.tube([x+s*(w/2+.35),h-.35*pitch-.05,out+.32],[x,h+rise-.05,out+.32],.085,white,4)
  }
}

// ---- entrances ----
function door(q,x,b,color,lod,wide=.96,tall=2.12,glass=null){
  const z=lod?.03:-.1
  if(lod>1)return
  q.panel(x,b+tall/2,z,wide+.18,tall+.1,white)
  q.panel(x,b+tall/2-.03,z+.014,wide,tall,surface(color,K.wood,1))
  if(lod)return
  if(glass)q.panel(x,b+tall*.7,z+.026,wide*.62,tall*.38,surface(0xffffff,K.window,.55),glass)
  else for(const y of [.27,.68])for(const s of [-1,1])q.panel(x+s*wide*.22,b+tall*y,z+.026,wide*.3,tall*.28,tint(color,.8))
  q.ball(x+wide*.38,b+1,z+.06,.04,.04,.04,metal('#cfab60'),5,3)
}
export function steps(q,x,base,w,color,lod,rail=false,z=0){
  if(base<.12)return 0
  const n=Math.max(1,Math.round(base/.185)),run=.29
  if(lod>1){q.box(x,base/2,z+n*run/2,w,base,n*run*.6,color,true);return n*run}
  q.box(x,base/2,z+.42,w,base,.84,color,true)
  for(let i=1;i<n;i++)q.box(x,(base-i*base/n)/2,z+.84+run*(i-.5),w,base-i*base/n,run,color,true)
  const out=.84+run*(n-1)
  if(rail&&!lod)for(const s of [-1,1]){
    q.tube([x+s*(w/2-.05),base+.88,z+.1],[x+s*(w/2-.05),base+.88,z+.84],.022,iron,4)
    q.tube([x+s*(w/2-.05),base+.88,z+.84],[x+s*(w/2-.05),.95,z+out],.022,iron,4)
    for(let i=0;i<=n;i++){const t=i/n,y=t<.2?base:base*(1-(t-.2)/.8);q.box(x+s*(w/2-.05),y+.44,z+.12+(out-.12)*t,.022,.88,.022,iron)}
  }
  return out
}
function post(q,x,z,b,t,kind,color,lod){
  const h=t-b
  if(kind==='tapered'){
    q.box(x,b+.5,z,.52,1,.52,surface('#8f5a45',K.brick),true);q.box(x,b+1.03,z,.62,.08,.62,limestone)
    if(lod)q.box(x,b+1.05+(h-1.05)/2,z,.27,h-1.05,.27,color)
    else q.cyl(x,b+1.05+(h-1.05)/2,z,.25,h-1.05,color,4,.17)
  }else if(kind==='round')q.cyl(x,b+h/2,z,.15,h,color,lod?6:10,.125)
  else if(kind==='turned'){
    q.box(x,b+h/2,z,.1,h,.1,color)
    if(!lod){q.cyl(x,b+1.1,z,.085,.12,color,6);q.box(x,b+.45,z,.15,.9,.15,color)
      for(const s of [-1,1])q.face([[x,t-.02,z],[x+s*.42,t-.02,z],[x,t-.5,z]],color)}
  }else q.box(x,b+h/2,z,.16,h,.16,color)
}
function railing(q,x0,x1,z,b,color,lod,gap=.14){
  q.box((x0+x1)/2,b+.86,z,x1-x0,.07,.08,color)
  if(lod){q.box((x0+x1)/2,b+.45,z,x1-x0,.05,.05,color);return}
  q.box((x0+x1)/2,b+.12,z,x1-x0,.05,.06,color)
  const n=Math.floor((x1-x0)/gap)
  for(let i=1;i<n;i++)q.box(x0+(x1-x0)*i/n,b+.48,z,.032,.7,.032,color)
}
function porch(q,x,w,base,deep,top,opt,entry,lod,floors=1,fh=2.75){
  const {columns='square',color=white,deck='#857663',cover,rail=true,gable=0}=opt
  if(lod>1){
    for(let j=0;j<floors;j++)q.box(x,top+j*fh+.1,deep/2,w+.3,.2,deep+.3,cover,true)
    q.box(x,base/2,deep/2,w,base,deep,tint(deck,.7),true);return
  }
  const n=Math.max(2,Math.round(w/2.6)+1)
  for(let j=0;j<floors;j++){
    const b=base+j*fh,t=top+j*fh
    if(j)q.box(x,b-.09,deep/2,w,.18,deep,deck)
    else q.box(x,base/2,deep/2,w,base,deep,surface(tint(deck,.8),K.stone),true)
    q.box(x,b+.015,deep/2,w+.08,.05,deep+.08,surface(deck,K.wood))
    q.box(x,t-.1,deep-.14,w,.24,.2,color)
    for(let i=0;i<n;i++)post(q,x+(i/(n-1)-.5)*(w-.3),deep-.16,b,t-.2,j&&columns==='tapered'?'square':columns,color,lod)
    if(rail)for(let i=1;i<n;i++){
      const a=x+((i-1)/(n-1)-.5)*(w-.3)+.12,c=x+(i/(n-1)-.5)*(w-.3)-.12
      if(!j&&entry>a-.2&&entry<c+.2)continue
      railing(q,a,c,deep-.16,b,color,lod)
    }
  }
  const y=top+(floors-1)*fh,o=.28,rise=gable?w/2*gable:deep*.3
  if(gable){
    q.face([[x-w/2,y,deep],[x+w/2,y,deep],[x,y+rise,deep]],opt.gableWall||color)
    for(const s of [-1,1]){
      q.face([[x+s*(w/2+o),y-o*gable,deep+o],[x+s*(w/2+o),y-o*gable,-.6],[x,y+rise,-.6],[x,y+rise,deep+o]],cover)
      q.tube([x+s*(w/2+o),y-o*gable-.04,deep+o],[x,y+rise-.04,deep+o],.07,color,4)
    }
  }else{
    const l=x-w/2-o,R=x+w/2+o,z=deep+o
    q.face([[l,y,z],[R,y,z],[R-deep*.5,y+rise,0],[l+deep*.5,y+rise,0]],cover)
    q.face([[l,y,0],[l,y,z],[l+deep*.5,y+rise,0]],cover);q.face([[R,y,z],[R,y,0],[R-deep*.5,y+rise,0]],cover)
    q.face([[R,y,z],[l,y,z],[l,y,0],[R,y,0]],tint('#c9c2b2',.9))
    q.box(x,y-.03,z,R-l,.13,.07,color)
  }
  if(base>.15)steps(q,entry,base,1.5,surface(tint(deck,1.05),K.stone),lod,false,deep-.84)
}
export function garageDoor(q,h,color,lod){
  const z=lod?.03:-.18,H=h.t-h.b
  if(lod>1)return
  q.panel(h.x,(h.b+h.t)/2,z,h.w,H,color)
  if(lod)return
  const n=Math.round(h.w/.62)
  for(let j=0;j<4;j++)for(let i=0;i<n;i++)q.panel(h.x+h.w*((i+.5)/n-.5),h.b+H*(j+.5)/4,z+.012,h.w/n-.1,H/4-.11,j===3?surface('#3c4a52',K.glass):tint(color,.91))
}

// ---- homes ----
const reds=['#a8654f','#9c5a47','#b07460','#a2614c','#8f4f40'],pastels=['#e9d9b0','#b9cfc8','#d9b7a0','#c4cfa9','#e3c9c4','#a9bfcf','#efe6d2','#d7c58e']
const quiet=['#ebe7db','#e6dfcb','#d9cdb4','#c9b795','#b9b48f','#a9b0a4','#b4a48c','#8f9b86','#a8a196','#9aa7a8','#cdb9a0','#d8c48f'],earth=['#c9a37a','#bf9570','#d0ad86','#b98d69','#c7a98c']
const stuccos=['#e5d3b3','#dcc3a0','#d9bfa2','#cfae8c','#ead9bf','#d3b8a0'],bolds=['#4f7d86','#c98b4a','#7d9a6b','#b8584a','#e0b95a','#6d6f9c','#d9a5a0','#5f8f7a','#e8dcc0']
const slates=['#5d5a57','#4f4d4d','#6a6259','#5a5148','#66605c'],doors=['#7c2f2a','#27424f','#2f4a3a','#4b3527','#1f2a33','#8a5a2b','#5a2438']
function recipe(b,look){
  // Street choices repeat along a block; personal ones change house by house.
  const s=random('street'+look.street),o=random('own'+look.seed),st=look.style,region=look.region
  const spec={wall:'siding',color:o.pick(quiet),trim:white,door:o.pick(doors),roof:o.pick(slates),step:2.7,plinth:'#8c867b',
    win:{w:1,h:1.5,head:'casing',panes:[1,2]},yard:'grass',tree:'shade'}
  const set=x=>Object.assign(spec,x),warm=/southwest|pueblo|socal|florida/.test(region),coin=s(),flip=o()
  if(st==='philly')set({wall:'brick',color:tint(s.pick(reds),o.range(.9,1.12)),trim:limestone,step:1.95,win:{w:.92,h:1.6,head:s()<.5?'lintel':'arch',panes:[1,2]},cornice:.62,corniceColor:o.pick([white,'#59402f','#324a43','#6d2f28']),entry:'marble',plinth:s()<.5?'#d8d3c6':'#9a9388',first:o()<.12?'ashlar':null})
  if(st==='dcrow')set({wall:'brick',color:o()<.38?o.pick(['#8fa7a3','#c9b27c','#7c8fa0','#b9a7a0','#a8b08e','#dcd6c6','#59656b']):tint(s.pick(reds),o.range(.85,1.12)),step:2,trim:limestone,win:{w:.95,h:1.85,head:s()<.5?'lintel':'arch',panes:[1,2]},cornice:.6,corniceColor:o.pick(['#3f3a36',white,'#5a4636','#38463f']),entry:'iron',bay:s()<.75?s()<.6?'slant':'square':null,turret:o()<.3})
  if(st==='brownstone')set({wall:'stone',color:s.pick(region==='newyork'?['#7a5444','#80594a','#6c4b3f']:['#8c4f40','#9b5a48','#84473a']),step:2,trim:tint('#7a5444',.94),win:{w:1.02,h:1.95,head:'hood',panes:[1,2]},cornice:.85,corniceColor:'#3f3230',entry:'high'})
  if(region==='newengland'&&st==='brownstone')set({wall:'brick',trim:limestone,bay:'bow',win:{w:.95,h:1.8,head:'lintel',panes:[1,2]}})
  if(st==='greystone')set({wall:coin<.5?'ashlar':'brick',color:coin<.5?tint('#b3ad9c',o.range(.9,1.05)):tint(s.pick(reds),o.range(.85,1.05)),trim:limestone,step:2.3,win:{w:1.05,h:1.75,head:'lintel',panes:[1,2]},cornice:.55,corniceColor:'#8d877b',entry:'stone',bay:'slant',side:'#a57c62'})
  if(st==='tripledecker')set({color:o.pick(quiet),step:2.5,win:{w:.95,h:1.55,head:'casing',panes:[1,2]},cornice:.55,corniceColor:white,stack:true,bay:s()<.6?'slant':null})
  if(st==='brickwalkup')set({wall:'brick',color:tint(s.pick(reds),.95),trim:limestone,step:2.4,win:{w:1.05,h:1.6,head:'lintel',panes:[2,2]},cornice:.55,corniceColor:limestone,entry:'stone',escape:region==='newyork'})
  if(st==='painted'||st==='victorian')set({color:o.pick(st==='painted'?[...pastels,...bolds]:pastels),step:2.2,win:{w:.92,h:1.85,head:'hood',trim:white,panes:[1,2]},bay:'slant',front:true,gable:'shingles',entry:st==='painted'?'high':null,porch:st==='victorian'?{columns:'turned',deep:2.1}:null,
    cornice:st==='painted'?.4:0,corniceColor:white,shingleColor:o.pick(bolds)})
  if(st==='townhome')set({wall:warm?'stucco':coin<.7?'brick':'siding',color:warm?o.pick(stuccos):coin<.7?tint(o.pick(reds),1.08):o.pick(quiet),step:2.4,win:{w:1.05,h:1.5,head:'casing',panes:[2,2]},entry:'plain'})
  if(st==='colonial')set({wall:region==='midatlantic'||region==='capital'||o()<.25?'brick':'siding',color:o()<.6?'#ece8dc':o.pick(quiet),step:2.4,win:{w:.98,h:1.5,head:'casing',panes:[3,4],shutters:s.pick(['#26363a','#2f4636','#5a2a2a','#1f2733'])},entry:'portico',chimney:1,dorm:o()<.2?3:0})
  if(st==='colonial'&&spec.wall==='brick')spec.color=tint(o.pick(reds),1.05)
  if(st==='cape')set({wall:region==='midatlantic'&&flip<.6?'brick':'siding',color:o()<.35?'#ece8dc':o.pick(quiet),step:2.7,win:{w:1.02,h:1.3,head:'casing',panes:[3,4],shutters:o()<.7?o.pick(['#2a3d44','#37503f','#6a2e2c']):null},dorm:2,chimney:1,entry:'plain'})
  if(st==='cape'&&spec.wall==='brick')spec.color=tint(o.pick(reds),1.05)
  if(st==='foursquare')set({color:o.pick(quiet),wall:o()<.2?'brick':'siding',step:3,win:{w:1.15,h:1.6,head:'casing',panes:[1,2]},hip:true,dorm:1,porch:{columns:o()<.5?'tapered':'square',deep:2.4,wide:true},over:.62})
  if(st==='foursquare'&&spec.wall==='brick')spec.color=o.pick(reds)
  if(st==='farmhouse')set({color:o()<.65?'#eceade':o.pick(quiet),step:2.6,win:{w:.9,h:1.6,head:'casing',panes:[2,2]},front:o()<.5,porch:{columns:'turned',deep:2,wide:true},chimney:o()<.5?1:0})
  if(st==='bungalow')set({color:o.pick(['#8c9a7a','#a9906c','#7b8a8c','#b7a98a','#6f7f6c','#94755a','#d8d0bb','#7d6a58']),win:{w:1.25,h:1.35,head:'casing',panes:[1,2]},step:3,front:s()<.6,over:.78,porch:{columns:'tapered',deep:2.4,wide:true,gable:o()<.55?.5:0},dorm:o()<.4?1:0,chimney:1,gable:'shingles',shingleColor:tint('#8c7a5e',o.range(.8,1.2)),rafters:true})
  if(st==='brickbungalow')set({wall:'brick',color:s.pick(['#9c6a4d','#8a4f3c','#a67a58']),trim:limestone,win:{w:1.1,h:1.5,head:'lintel',panes:[1,2]},step:2.2,hip:true,over:.5,dorm:1,bay:'slant',entry:'stone'})
  if(st==='cottage')set({color:o.pick(quiet),front:true,step:2.2,win:{w:.92,h:1.6,head:'casing',panes:[1,2]},entry:'stone'})
  if(st==='shotgun'||st==='creole'||st==='raised')set({color:o.pick([...pastels,...bolds]),step:st==='shotgun'?2:2.2,win:{w:.92,h:2.05,sill:.32,head:'casing',panes:[2,3],shutters:o.pick(['#2f5a50','#27424f','#5c2f2a','#3b5a35'])},front:st==='shotgun',hip:st==='shotgun'&&s()<.45,over:.42,porch:{columns:st==='shotgun'?'turned':'round',deep:st==='creole'?1.6:1.9,wide:true},gable:'shingles',shingleColor:white,tree:'oak'})
  if(st==='ranch')set({color:o.pick(quiet),step:3.4,win:{w:1.6,h:1.15,head:'casing',panes:[2,1],shutters:o()<.4?o.pick(['#3a4a50','#5b3230','#38503f']):null},wainscot:o()<.6?tint(o.pick(reds),1.1):null,hip:o()<.35,over:.62,picture:true,entry:'plain',chimney:o()<.5?1:0})
  if(st==='brickranch')set({wall:'brick',color:tint(o.pick([...reds,'#b08a6a','#a98573']),1.08),step:3.2,win:{w:1.25,h:1.4,head:'none',panes:[2,2],shutters:o()<.6?o.pick(['#2b3135','#3c3027','#e2ddd0']):null},hip:o()<.6,over:.55,picture:true,entry:'portico',chimney:o()<.4?1:0})
  if(st==='stuccoranch'||st==='marina')set({wall:'stucco',color:o.pick([...stuccos,'#cfd6c8','#e8d8cf']),step:3,win:{w:1.5,h:1.2,head:'none',panes:[2,1]},hip:o()<.6,over:.55,picture:true,entry:'plain',tree:region==='bayarea'?'shade':o()<.45?'palm':'shade'})
  if(st==='blockranch')set({wall:'stucco',color:o.pick([...stuccos,'#d9dccb','#c9bba6','#e6ddcc']),roof:o.pick(['#8c8277','#a29a8c','#77706a']),step:3.3,win:{w:1.7,h:1.05,head:'none',panes:[3,1],frame:'#8d9291'},over:.85,wainscot:o()<.4?'#a4694f':null,entry:'plain',picture:true})
  if(st==='stuccotile'||st==='spanish')set({wall:'stucco',color:o.pick(st==='spanish'?['#efe6d3','#eadcc0','#e4d2b4']:stuccos),roof:o.pick(['#a75f42','#b06a4b','#97553d','#9d6b52']),tile:true,step:2.9,win:{w:1.05,h:1.45,head:st==='spanish'?'none':'casing',casing:tint(o.pick(stuccos),1.08),panes:st==='spanish'?[3,3]:[2,2],frame:st==='spanish'?'#4c3a2c':white},hip:st==='stuccotile',over:.42,entry:'arch',cross:st==='stuccotile'})
  if(st==='adobe')set({wall:'stucco',color:o.pick(earth),step:3,win:{w:1,h:1.2,head:'none',panes:[2,2],frame:o.pick(['#3f8f94','#2f6f88','#6b4a33']),deep:.3},adobe:true,door:o.pick(['#2f8a90','#2f6f88','#7a3f2a']),entry:'plain'})
  if(st==='suburb')set({color:o.pick(['#d9d2c2','#c4bca8','#b9bfbd','#a7afa8','#cfc3ad','#9aa5ab']),step:2.7,win:{w:1.1,h:1.5,head:'casing',panes:[2,2]},cross:true,over:.36,entry:'portico',veneer:o()<.7?region==='mountain'||region==='northwest'?'#8e8674':tint(o.pick(reds),1.1):null})
  if(st==='mobile')set({color:o.pick(['#e4e2d8','#cfd6d4','#d8cbb0','#bfcbc0']),step:2.6,win:{w:.95,h:.95,head:'none',panes:[1,2]},entry:'wood',over:.14,skirt:'#a9a596'})
  if(/southwest|pueblo/.test(region))set({yard:'gravel',tree:o()<.4?'palm':'desert'})
  if(region==='socal'||region==='florida')spec.tree=o()<.6?'palm':'shade'
  if(look.rustic)set({wall:'siding',color:o.pick(['#6b4a33','#7a5a40','#5f4a38','#6d5a48']),trim:'#8c7a55',roof:o.pick(['#46554a','#5a4a3e','#4d4a45']),plinth:'#8d8778',porch:st==='mobile'?undefined:spec.porch,cornice:0,yard:'gravel',tree:'none'})
  if(region==='northwest'||region==='mountain')spec.tree=o()<.6?'pine':'shade'
  if(/south|gulf|texas/.test(region)&&spec.tree==='shade'&&o()<.4)spec.tree='oak'
  return spec
}
function saguaro(f,h,r){
  const c=surface('#5f7a4c',K.wood,1)
  f.cyl(0,h/2,0,.17,h,c,9,.14)
  for(const s of [-1,1])if(r()<.7){const y=h*r.range(.35,.55);f.tube([0,y,0],[s*.62,y+.1,0],.11,c,6);f.cyl(s*.62,y+.1+h*.16,0,.12,h*.32,c,6,.1)}
}
function planting(f,world,b,spec,look,sides,lod){
  const plan=b.plan,d=plan?.drive
  if(!d)return
  const r=random('yard'+b.seed),front=sides[plan.door],walk=f.at(d.x,0,d.z,d.yaw),len=d.length,q=f.at(front.x,0,front.z,front.yaw)
  const row=look.row
  if(spec.yard==='gravel'&&!row){
    const g=surface('#b79f7f',K.dirt)
    q.flat(0,.016,len*.46,front.w+2.4,len*.9,g)
  }
  const spot=(x,z)=>{const p=walk.at(x,0,z);return clearOfPavement(world,p)?p:null}
  const plant=(x,z,kind)=>{
    const p=spot(x,z)
    if(!p)return
    if(kind==='palm')palm(p,r.range(5.5,9),r,lod)
    else if(kind==='pine')pine(p,r.range(7,13),r,lod)
    else if(kind==='desert'){if(lod<2)saguaro(p,r.range(2.2,3.8),r)}
    else tree(p,kind==='oak'?r.range(7.5,10):r.range(5,8.6),r,lod,kind==='oak'?'elm':'shade')
  }
  if(!world.osm)plantings(b,r,(x,z)=>plant(x,z,spec.tree))
  if(lod>1)return
  const paving=surface('#bcb3a2',K.stone)
  walk.flat(0,.021,0,d.width,len,paving)
  if(plan.width){
    if(!lod)for(let z=-len/2+3;z<len/2;z+=3)walk.flat(0,.024,z,d.width,.025,'#8f8878')
    const path=plan.garage===plan.door&&entryPath(front,plan.entry,d)
    if(path)f.at(path.x,0,path.z,path.yaw).flat(0,.03,0,path.width,path.length,paving)
  }
  if(world.osm||row||spec.porch?.wide||spec.yard==='gravel')return
  for(const s of [-1,1]){
    const x=s*front.w*.32
    if(plan.width&&plan.garage===plan.door&&Math.abs(x-plan.offset)<plan.width/2+1.1||Math.abs(x-plan.entry)<front.w*.16+1)continue
    shrub(q,x,.72,Math.min(4,front.w*.2),r.range(.6,.95),lod)
  }
}

export function dwelling(f,b,book,lod,world){
  const look=b.look,spec=look.spec||=recipe(b,look),sides=sidesOf(b.points),r=random(b.seed)
  const {base,fh,floors,rise,party}=look,h=base+floors*fh,plan=b.plan||{},at=plan.door??look.face,front=sides[at]
  const shell=mat(spec.wall,spec.color),pitched=look.roof!=='flat'
  const top=surface(spec.roof,spec.tile?K.tiles:look.style==='mobile'?K.roof:K.shingle)
  const gable=spec.gable==='shingles'?surface(spec.shingleColor,K.shingle):shell
  if(pitched)roof(f,b,sides,h,gable,spec.roof,lod,{top,hip:!!spec.hip,axis:front.yaw,along:spec.front?false:undefined,over:spec.over??.38,open:true,trim:spec.tile?tint(spec.color,1.05):white,rise})
  else f.prism(b.points,h-.02,.02,shell,surface('#5f5952',K.roof))
  for(const [i,s] of sides.entries()){
    const q=f.at(s.x,0,s.z,s.yaw),w=s.w,isFront=i===at
    const garage=plan.width&&plan.garage===i?{x:plan.offset,w:plan.width,b:.03,t:2.3,deep:.2}:null
    const x=isFront?plan.entry||0:0,joined=party.includes(i)
    // Side and rear walls are plainer, as they are on a real street.
    const plainSide=!isFront&&!garage,step=plainSide?spec.step*1.45:spec.step
    const win={...spec.win}
    if(plainSide){win.head=win.head==='casing'?'casing':'none';win.shutters=null}
    if(joined||w<1.7)win.none=true
    const color=plainSide&&spec.side||spec.color,kind=plainSide&&(spec.wall==='ashlar'||look.style==='brownstone')?'brick':spec.wall
    if(base>.05)quad(q,-w/2,w/2,0,base,surface(spec.skirt||spec.plinth,K.stone),garage?-.01:.02)
    const hasDoor=isFront&&w>1.9,tall=look.style==='brownstone'?2.5:2.12,bayW=clamp(w*.44,1.9,2.9),bayX=-Math.sign(x||1)*(w/2-bayW/2-.22)
    const withBay=isFront&&spec.bay&&spec.bay!=='bow'&&w>4.5&&!garage
    for(let j=0;j<floors;j++){
      const y=base+j*fh,cut=[]
      if(!j&&hasDoor)cut.push({x,w:1.02,b:y,t:y+tall+.05,deep:.16})
      if(!j&&garage)cut.push(garage)
      if(withBay)cut.push({x:bayX,w:bayW-.3,b:y+.02,t:y+.03,deep:.01})
      const wide=!j&&isFront&&spec.picture&&w>8?{...win,w:Math.min(2.3,win.w*1.35),shutters:null}:win
      cut.sort((a,b)=>a.x-b.x)
      storey(q,book,w,y,y+fh,step,wide,!j&&isFront&&spec.first||kind,color,r,lod,cut,b.seed%1000+j*11+i*3)
      if(lod&&garage&&!j)quad(q,garage.x-garage.w/2-.2,garage.x+garage.w/2+.2,base,Math.min(h,2.55),mat(kind,color),.012)
    }
    if(garage)garageDoor(q,garage,spec.color===white?'#d8d5ca':'#ebe8de',lod)
    if(spec.wainscot&&isFront&&lod<2)for(const [l,R] of gaps(w,[hasDoor&&[x-.65,x+.65],garage&&[garage.x-garage.w/2-.1,garage.x+garage.w/2+.1]]))
      q.box((l+R)/2,base+.42,.035,R-l,.84,.07,surface(spec.wainscot,K.brick))
    if(spec.veneer&&garage&&lod<2)for(const s of [-1,1])q.box(garage.x+s*(garage.w/2+.21),1.25,.04,.4,2.5,.1,surface(spec.veneer,K.brick),true)
    if(lod<2&&!joined&&pitched&&!plainSide&&kind==='siding')for(const s of [-1,1])q.box(s*(w/2-.06),(base+h)/2,.018,.12,h-base,.04,white)
    if(withBay){
      const dc=look.style==='dcrow'||look.style==='brickbungalow',y1=look.style==='brickbungalow'||look.style==='victorian'&&floors<2?base+fh:h-(pitched?.12:.75)
      bay(q,book,bayX,bayW,spec.bay==='slant'?.85:.65,spec.bay==='slant',base,y1,fh,{...spec.win,head:spec.win.head==='hood'?'casing':spec.win.head},spec.wall,spec.color,r,lod,spec.trim)
      if(dc&&spec.turret&&lod<2)q.cyl(bayX,h+.85,.1,bayW*.62,2.3,surface('#4f5552',K.shingle),8,.05)
    }
    if(isFront&&spec.bay==='bow'&&w>4.4){
      const bw=w*.5,bx=-Math.sign(x||1)*(w/2-bw/2-.18)
      bay(q,book,bx,bw,.95,true,base,h-.8,fh,spec.win,spec.wall,spec.color,r,lod,spec.trim)
    }
    if(!pitched&&!joined&&!spec.adobe){
      if(isFront)cornice(q,w,h+.34,spec.corniceColor||limestone,spec.cornice||.5,lod)
      if(lod<2)q.box(0,h+.15,-.12,w,.34,.24,mat(kind,color),true)
    }
    if(spec.adobe){
      // Rounded parapet and roof beams showing through the wall.
      q.box(0,h+.22,-.17,w+.02,.44,.36,shell,true)
      if(lod<2){q.tube([-w/2,h+.42,-.17],[w/2,h+.42,-.17],.19,shell,6)
        if(isFront||w>7)for(let x=-w/2+.7;x<w/2-.4;x+=.95)q.tube([x,h-.24,.02],[x,h-.24,.42],.075,surface('#6b4a33',K.wood),6)}
    }
    if(spec.chimney&&lod<2&&!spec.done&&!isFront&&!joined&&w>5&&Math.abs(Math.sin(s.yaw-front.yaw))>.8){spec.done=true;chimney(q,h+rise*(spec.hip||spec.front?.5:1)+.8,spec.wall==='brick'?tint(spec.color,.92):'#8d4f3d')}
    if(isFront)entrance(q,book,b,spec,look,x,w,h,r,lod,garage,tall,top)
  }
  spec.done=false
  if(pitched&&spec.dorm&&rise>1.1&&!spec.front){
    const q=f.at(front.x,0,front.z,front.yaw),run=(spec.hip?Math.min(look.w,look.d):look.d)/2,slope=rise/run,back=run*.3
    const n=spec.dorm,m=spec.wall==='brick'?surface(white,K.wood):shell
    for(let i=0;i<n;i++)dormer(q.at(0,0,-back),n===1?0:front.w*(i/(n-1)-.5)*.52,h+slope*back,Math.min(run*.62,1.25/slope),n===1?2:1.35,1.12,book,m,top,r,lod)
  }
  if(!pitched)clutter(f,b,look,h,r,look.area<120&&!look.tanks?2:lod)
  planting(f,world,b,spec,look,sides,lod)
}
function gaps(w,cuts){
  const out=[];let l=-w/2
  for(const [a,b] of cuts.filter(Boolean).sort((p,q)=>p[0]-q[0])){if(a>l+.1)out.push([l,a]);l=Math.max(l,b)}
  if(l<w/2-.1)out.push([l,w/2])
  return out
}
function entrance(q,book,b,spec,look,x,w,h,r,lod,garage,tall,top){
  const {base,fh,floors}=look,kind=spec.entry
  door(q,x,base,spec.door,lod,.96,tall,r()<.5?book.window(7):null)
  const stone=surface(kind==='marble'?'#dedad0':look.style==='brownstone'?spec.color:'#a39b8c',K.stone)
  if(spec.porch){
    const p=spec.porch,room=garage?w-garage.w-1:w,pw=p.wide&&!garage?w*.97:Math.min(room,4.6)
    porch(q,p.wide&&!garage?0:clamp(x,-w/2+pw/2,w/2-pw/2),pw,base,p.deep,base+2.5,{columns:p.columns,cover:top,gable:p.gable,color:spec.trim===limestone?white:spec.trim,gableWall:surface(spec.shingleColor||spec.color,K.shingle)},x,lod)
  }else if(spec.stack)porch(q,x>0?w*.2:-w*.2,w*.56,base,2,base+2.55,{columns:'square',cover:surface('#57524d',K.roof)},x>0?w*.2:-w*.2,lod,floors,fh)
  else if(kind==='wood'){q.box(x,base/2,.7,1.5,base,1.4,surface('#8a7358',K.wood),true);if(lod<2)for(const s of [-1,1])railing(q.at(x+s*.7,0,.7,half),-.65,.65,0,base,'#8a7358',lod)}
  else if(base>.15)steps(q,x,base,kind==='high'?1.7:kind==='marble'?1.25:1.45,stone,lod,/high|iron|stone/.test(kind||''))
  if(lod>1)return
  const y=base+tall
  if(kind==='portico'){
    for(const s of [-1,1])post(q,x+s*.85,1.15,base>.15?0:0,y+.18,'round',white,lod)
    q.box(x,y+.28,.65,2.1,.22,1.35,white)
    for(const s of [-1,1])q.face([[x+s*1.2,y+.38,1.4],[x+s*1.2,y+.38,0],[x,y+1.05,0],[x,y+1.05,1.4]],top)
    q.face([[x-1.05,y+.38,1.3],[x+1.05,y+.38,1.3],[x,y+.98,1.3]],white)
  }else if(kind==='arch'){
    const m=mat('stucco',tint(spec.color,1.04)),W=Math.min(2.6,w*.4)
    const holes=[{x:0,w:1.35,b:.02,t:2.35,deep:.35}],p=q.at(clamp(x,-w/2+W/2,w/2-W/2),0,1.3)
    pierced(p,W,0,3.05,holes,m,.35)
    for(let i=0;i<6;i++){const a=i*half/3-half,c=a+half/3,v=t=>[Math.sin(t)*.675,2.35-.6*(1-Math.cos(t)),.004];p.face([[Math.sin(a)*.675,2.4,.004],v(a),v(c),[Math.sin(c)*.675,2.4,.004]],m)}
    for(const s of [-1,1])p.at(s*W/2,0,-.65,s*half).panel(0,1.52,0,1.3,3.05,m)
    p.face([[-W/2-.2,3,.25],[W/2+.2,3,.25],[W/2+.2,3.55,-1.3],[-W/2-.2,3.55,-1.3]],top)
  }else if(kind==='high'){
    q.box(x,y+.5,.12,1.75,.26,.3,spec.trim);q.box(x,y+.72,.22,2.1,.16,.5,spec.trim)
    for(const s of [-1,1])q.box(x+s*.72,base+tall*.55,.08,.22,tall*1.1,.2,spec.trim)
  }else if(kind==='stone'||kind==='iron'||kind==='marble')q.box(x,y+.22,.05,1.5,.3,.14,spec.trim)
  else if(kind==='plain'&&!spec.picture)q.box(x,y+.2,.32,1.7,.1,.7,white)
  if(!lod){
    q.box(x+.82,base+1.75,.1,.14,.26,.16,lit('#ffdda2',1.1));q.pool(x,1.4,3.2,'#ffb472',.45)
    if(b.address)book.digits(q,x-.0,y+.2,spec.entry==='portico'?1.42:kind==='plain'?.7:.16,.14,b.address,'#f1ead7','#1d2a31')
  }
  if(spec.cross&&w>7){
    const gx=garage?garage.x:-Math.sign(x||1)*w*.24,gw=Math.min(garage?garage.w+1.3:w*.42,w*.62)
    crossGable(q,clamp(gx,-w/2+gw/2,w/2-gw/2),gw,h,spec.tile?.42:.78,look.d*.36,mat(spec.wall,tint(spec.color,.94)),top,lod)
  }
}

// ---- everything that is not a house ----
// How each public building is built, on top of what its age and region give it.
const concrete=['#b9b5aa','#c6c1b4','#aaa79d']
function publicScheme(look,base,old,warm,o){
  const place=look.place,towers=look.named&&look.area>260&&look.area<6500
  const slim={w:1.1,h:2.6,head:'none',panes:[1,3],frame:'#3a4246',deep:.42}
  const plain={...base,portal:false},masonry={wall:warm&&!old?'stucco':'brick',ground:old?'ashlar':null}
  switch(place){
    case 'courthouse':case 'capitol':return old||place==='capitol'||o()<.5?
      {...base,...(look.region==='midwest'||look.region==='south')&&o()<.5?{wall:'brick',color:tint(o.pick(reds),1.02),ground:'ashlar'}:{},portico:true,columns:false,portal:false,cornice:1.1,trim:'#d9d3c2',redRoof:false,crown:towers?place==='capitol'?'gold':o.pick(['dome','dome','spire','gold']):null}:
      {...base,wall:'stone',color:o.pick(concrete),step:2.2,fh:3.9,win:slim,ground:null,columns:false,cornice:.5,trim:'#d3cec1',portico:true,redRoof:false,flat:true}
    case 'cityhall':return old||o()<.6?{...base,wall:o()<.6?'brick':'ashlar',color:o()<.6?tint(o.pick(reds),1.02):'#cdc6b2',ground:'ashlar',portico:true,columns:false,portal:false,trim:'#e4dfd0',cornice:.9,crown:towers?o.pick(['dome','spire','spire']):null}:
      {...base,wall:'stone',color:o.pick(concrete),win:slim,step:2.4,portico:true,columns:false,portal:false,flat:true}
    case 'government':return look.type==='federal'?{...base,redRoof:look.redRoof}:{...plain,wall:old?'ashlar':'stone',color:o.pick(concrete)}
    case 'police':return {...plain,...masonry,band:'#23466a'}
    case 'fire':return {...plain,wall:'brick',color:tint(o.pick(reds),1.04),ground:null,cornice:old?.8:.4}
    case 'jail':return {...plain,wall:'stone',color:o.pick(concrete),step:2.4,fh:3.2,win:{w:.32,h:1.25,sill:1.3,head:'none',panes:[1,1],frame:'#2b2f31',deep:.3},ground:null,piers:0,cornice:.3,flat:true}
    case 'library':return {...base,...old?{wall:'ashlar',color:'#c9c2ae'}:{},win:{w:1.9,h:2.7,head:old?'arch':'none',panes:[3,5],deep:.3},step:3.4,portico:old,portal:!old}
    case 'museum':return {...base,portico:base.columns!==undefined&&look.region!=='capital'&&(old||o()<.6),columns:look.region==='capital'}
    case 'post':return {...plain,wall:warm?'stucco':'brick',color:warm?'#ddd0b6':'#b58a6c',ground:null,band:'#dcd8cc'}
    case 'school':return {...plain,...masonry,step:4,win:{w:3,h:1.9,head:old?'lintel':'none',panes:[5,3],frame:'#e6e2d6',deep:.2},band:old?null:o.pick(['#7a2f2a','#23466a','#2f5a3f'])}
    case 'college':return {...base,portico:old&&look.named,portal:!old||!look.named,crown:old&&towers&&o()<.35?'dome':null}
    case 'hospital':return {...plain,wall:'stone',color:o.pick(['#d8d5cb','#cfd3d2','#c9bda8']),step:4.2,fh:3.9,win:{w:3.5,h:1.6,head:'none',panes:[4,1],frame:'#4d5a60',deep:.16},ground:null,piers:0,flat:true}
    case 'station':return {...base,win:{w:2.1,h:3,head:'arch',panes:[3,5],deep:.3},step:3.8,crown:old&&towers&&o()<.6?'spire':null}
    case 'worship':return {...base,wall:warm?'stucco':o()<.5?'ashlar':'brick',color:warm?'#e2d6bd':'#c4b89f',win:{w:1.2,h:2.7,head:'arch',panes:[2,5],frame:'#3b2f2a',deep:.28},step:3,portal:true}
    case 'community':return {...plain,...masonry,band:o.pick(['#4a6a5a','#8a5a2b','#3f5a6d'])}
    case 'hotel':return {...base,balconies:false,portal:false,shops:false,escape:false}
    case 'theatre':return {...base,wall:'brick',shops:false,strip:false,box:false,portal:false,cornice:1,tileRoof:false}
  }
  return base
}
function scheme(b,look){
  const o=random('public'+look.seed),warm=/southwest|pueblo|socal|florida/.test(look.region)
  return look.rustic||look.type==='church'?plainScheme(b,look):publicScheme(look,plainScheme(b,look),look.era<2,warm,o)
}
function plainScheme(b,look){
  const s=random('street'+look.street),o=random('own'+look.seed),old=look.era===0,{region,type}=look
  const warm=region==='southwest'||region==='pueblo'||region==='socal'||region==='florida'
  const brick=tint(o.pick([...reds,'#a9765a','#b08a6a']),o.range(.92,1.1)),coin=o()
  // National park lodges: dark timber on a base of field stone, under a wide roof.
  if(look.rustic&&type!=='church')return {wall:'siding',color:o.pick(['#6b4a33','#75513a','#5f4530']),step:2.9,fh:3.1,win:{w:1.35,h:1.6,head:'casing',trim:'#8c7a55',panes:[2,2],frame:'#3c4a38'},ground:'ashlar',trim:'#54402f',lodge:o.pick(['#46554a','#5a4a3e','#4d4a45'])}
  if(type==='federal')return {wall:'ashlar',color:s.pick(['#cdc6b2','#d3ccba','#c6bea9']),step:3.6,fh:4.2,win:{w:1.35,h:2.4,head:'lintel',trim:'#d9d3c2',panes:[2,3],frame:'#5b5a4e',deep:.32},ground:'ashlar',columns:true,cornice:1.15,trim:'#d9d3c2',redRoof:region==='capital'&&o()<.45}
  if(type==='church')return {wall:old||o()<.5?o()<.5?'ashlar':'brick':'siding',color:null,step:3.4,win:{w:.95,h:3,sill:1.1,head:'arch',panes:[2,5],frame:'#3b2f2a',deep:.26}}
  if(type==='industrial')return old?{wall:'brick',color:tint(s.pick(reds),1.05),step:4.4,fh:4.2,win:{w:3,h:2.3,head:'lintel',panes:[6,4],frame:'#3a4a4d',deep:.24},piers:.5,cornice:.5,trim:limestone,clerestory:o()<.5}
    :{wall:'stucco',color:o.pick(['#c9c7bd','#b7bab6','#d2c9b6','#aeb7bc']),step:7,fh:6,win:{w:3.2,h:.9,sill:3.6,head:'none',panes:[4,1],frame:'#5d676b'},band:o.pick(['#37506b','#7a3a32','#3e5a4a','#5a5f63']),docks:true}
  if(type==='civic')return old?{wall:'brick',color:tint(s.pick(reds),1.02),step:3.2,fh:3.9,win:{w:1.7,h:2.3,head:'lintel',panes:[3,4],deep:.22},ground:'ashlar',cornice:.75,trim:limestone,portal:true,piers:.25}
    :{wall:warm?'stucco':'brick',color:warm?o.pick(stuccos):o.pick(['#a9745a','#b58a6c','#98604c']),step:3.6,fh:3.6,win:{w:3,h:1.7,head:'none',panes:[4,2],frame:'#54636a'},cornice:.4,trim:'#b9b5a8',portal:true,flat:true}
  if(type==='flats')return old?{wall:'brick',color:brick,step:2.7,fh:3.15,win:{w:1.15,h:1.65,head:'lintel',panes:[1,2]},ground:o()<.4?'ashlar':null,cornice:.8,trim:limestone,portal:true,belt:true,escape:region==='newyork'||region==='chicago'&&o()<.4,bays:o()<.45&&region!=='newyork'}
    :{wall:!warm&&coin<.5?'brick':'stucco',color:warm?o.pick(stuccos):coin<.5?brick:o.pick(['#cbc5b8','#b8b4a8','#d6d0c2']),step:3.6,fh:2.95,win:{w:1.9,h:1.55,head:'none',panes:[3,1],frame:'#5c6468'},balconies:true,cornice:.32,trim:'#d7d2c6',portal:true}
  if(type==='office')return old?{wall:coin<.55?'ashlar':'brick',color:coin<.55?s.pick(['#c9c0a9','#bfb59d','#d2cab8']):brick,step:3,fh:3.6,win:{w:1.45,h:2,head:'lintel',panes:[1,2],frame:'#3f4a4c',deep:.22},ground:'ashlar',shops:true,cornice:1.05,trim:limestone,belt:true,piers:.2}
    :{wall:'stone',color:o.pick(['#c8c2b4','#a9a69c','#8f8a80','#bda98f','#7d8588','#d3cec2']),step:o()<.5?3:4.6,fh:3.5,win:{w:o()<.5?2.4:4,h:1.9,sill:.85,head:'none',panes:[2,1],frame:'#2c3438',deep:.34},shops:true,cornice:.25,trim:'#9b978c',flat:true}
  // Shops: a brick block downtown, a long low strip on the edge of town, or a small box between.
  const strip=!old&&look.w>24&&b.height<9
  return old?{main:true,wall:region==='pueblo'?'stucco':'brick',color:region==='pueblo'?o.pick(earth):o()<.2?o.pick(['#d5cdbb','#a5aea6','#8b9aa0']):brick,step:2.2,fh:3.4,win:{w:1.05,h:1.85,head:o()<.5?'arch':'hood',trim:limestone,panes:[1,2]},cornice:region==='pueblo'?0:.85,trim:o.pick([limestone,'#5c4a3a','#3f5148',white]),shops:true,belt:true,piers:.18}
    :{strip,box:!strip,wall:warm?'stucco':'brick',color:warm?o.pick(stuccos):o.pick(['#b49a80','#a98a72','#c2b6a2','#9c6a54']),step:3.2,fh:3.6,win:{w:2.2,h:1.9,sill:.5,head:'none',panes:[2,1],frame:'#3b4245'},cornice:.28,trim:o.pick(['#d9d2c2','#8d8578','#5c6660']),shops:true,tileRoof:strip&&warm,flat:true}
}
function portal(q,x,w,book,b,trim,r,lod,big){
  if(lod>1)return
  const h=big?4:3
  for(const s of [-1,1])q.box(x+s*(big?1.7:1.15),h/2,.2,.42,h,.42,trim)
  q.box(x,h+.22,.26,(big?4.3:3)+.2,.44,.6,trim);q.box(x,h+.52,.32,(big?4.5:3.2)+.3,.16,.76,trim)
  q.panel(x,h/2,.06,big?2.9:1.95,h,'#2b3236');for(const s of [-1,1])q.panel(x+s*(big?.72:.48),h*.44,.08,big?1.3:.86,h*.8,surface(0xffffff,K.window,.8),book.window(5))
  steps(q,x,.36,big?5:3.4,surface('#b8b0a0',K.stone),lod)
  if(b.name)book.write(q,x,h+.24,.575,Math.min(w-.6,big?4.1:2.9),.34,b.name,'#4a463e','#efe6cf','bold','',.5,true)
}

// Glass towers. Bands at every floor, slim fins, and lit rooms after dark.
const tints=['#6d8b9a','#577181','#86a1ad','#4a626f','#93adb6','#607f86']
const isGlass=b=>{
  const h=b.height,t=b.look.type
  if(b.look.curtain!==undefined)return b.look.curtain
  if(h<85||!/office|flats|civic|shop/.test(t))return false
  // Mapped parts of one tower share a choice.
  return random('glass'+Math.round(b.x/55)+','+Math.round(b.z/55))()<(h>190?.8:.5)
}
function curtain(f,b,book,lod){
  const r=random(b.seed),tone=random('glass'+Math.round(b.x/55)+','+Math.round(b.z/55)).pick(tints),h=b.height,fh=4,floors=Math.round((h-6)/fh)
  const glass=surface(tone,K.glass),band=surface(tint(tone,.58),K.metal),fin=surface('#c3ccd0',K.metal)
  f.prism(b.points,h-.02,.02,band,surface('#6b6f70',K.roof))
  for(const s of sidesOf(b.points)){
    const q=f.at(s.x,0,s.z,s.yaw),w=s.w
    if(w<.4)continue
    // One pane every few floors keeps reflections from sliding as one sheet.
    for(let y=0;y<h;y+=24)quad(q,-w/2,w/2,y,Math.min(h,y+24),glass)
    const skip=lod>1?3:1
    for(let j=0;j<=floors;j+=skip)quad(q,-w/2,w/2,6+j*fh-.42*skip**.5,Math.min(h,6+j*fh),band,.03)
    for(let j=0;j<floors;j++)for(let k=r.int(0,Math.min(4,1+Math.floor(w/9)));k>0;k--){
      // Offices still at work: a run of lit rooms behind the glass.
      const n=Math.max(1,Math.round(w/3)),pane=w/n,at=r.int(0,n-1),m=surface(0xffffff,K.window,r.range(.6,1.15)),uv=book.window(4*r.int(0,2)+r.int(1,3))
      for(let i=at;i<Math.min(n,at+r.int(1,lod>1?1:3));i++)q.panel((i+.5)*pane-w/2,6+j*fh+1.75,.02,pane-.12,3.3,m,uv)
    }
    if(lod<2)for(let k=0,n=Math.max(1,Math.round(w/3));k<=n;k++)q.box((k/n-.5)*w,(h+5)/2,.07,.09,h-5,.16,fin,true)
    q.box(0,5.3,.12,w,.7,.4,fin)
  }
}
export function block(f,b,book,lod){
  const look=b.look
  if(look.curtain??=isGlass(b)){curtain(f,b,book,lod);return}
  const spec=look.spec||=scheme(b,look),sides=sidesOf(b.points),r=random(b.seed),{type,party,region}=look
  const h=b.height-(b.rise||0)
  if(type==='shed'){
    const m=surface(r.pick(['#c9c3b2','#a5a89d','#b7a58c','#8f8579']),K.wood)
    f.prism(b.points,0,h,m,null)
    roof(f,b,sides,h,m,'#66605a',lod,{hip:false,over:.18,rise:b.rise})
    const s=sides[look.face]
    if(lod<2&&s.w>2.4)garageDoor(f.at(s.x,0,s.z,s.yaw),{x:0,w:Math.min(s.w-.5,2.7),b:.03,t:Math.min(2.2,h-.3)},'#dedbd0',1)
    return
  }
  if(type==='church'){chapel(f,b,book,lod,look,spec,sides,r,h);return}
  const shops=(spec.shops||look.arcade)&&h>3.7,first=shops?4.05:Math.min(h,spec.fh*(type==='federal'?1.05:1)+(h>12?.5:.15))
  const above=h-first,floors=Math.max(0,Math.round(above/spec.fh)),fh=floors?above/floors:0
  f.prism(b.points,h-.02,.02,surface(spec.color,K.stone),surface(region==='southwest'||region==='florida'?'#c9c5ba':'#6b655d',K.roof))
  const own=kinds[look.place]||kindOf(b.name,b.trade)
  // Each tenant stands behind the wall its map point is closest to.
  const rooms=new Map()
  if(shops)for(const t of b.shops||[]){
    let wall=look.face,near=Infinity
    for(const [i,s] of sides.entries()){
      if(s.w<4.2||party.includes(i))continue
      const u=(t.x-s.x)*Math.cos(s.yaw)-(t.z-s.z)*Math.sin(s.yaw),out=Math.abs((t.x-s.x)*Math.sin(s.yaw)+(t.z-s.z)*Math.cos(s.yaw)),d=out+Math.max(0,Math.abs(u)-s.w/2)-(i===look.face?6:0)
      if(d<near){near=d;wall=i}
    }
    const s=sides[wall];(rooms.get(wall)||rooms.set(wall,[]).get(wall)).push({...t,u:(t.x-s.x)*Math.cos(s.yaw)-(t.z-s.z)*Math.sin(s.yaw)})
  }
  for(const [i,s] of sides.entries()){
    const q=f.at(s.x,0,s.z,s.yaw),w=s.w,isFront=i===look.face,joined=party.includes(i),wallOf=surface(spec.color,skin[spec.wall])
    const street=isFront||!joined&&w>9&&Math.cos(s.yaw-sides[look.face].yaw)>-.3
    const win={...spec.win,none:joined||w<1.8},detail=lod||w>95?Math.max(lod,1):0
    const seed=b.seed%1000+i*5
    // Base
    const kind=spec.ground||spec.wall,tone=spec.ground?tint(limestone,.95):spec.color,arcade=!!look.arcade?.includes(i),tenants=(rooms.get(i)||[]).sort((p,q)=>p.u-q.u)
    const count=isFront||arcade||tenants.length?Math.max(1,Math.round(w/(spec.strip?7.5:spec.box?14:8.5)),Math.min(tenants.length,Math.floor(w/4.6))):0
    const shopped=shops&&w>4.2&&(arcade||tenants.length>0||isFront&&!(type==='office'&&w<7)||spec.main&&street&&w<20&&w>9&&r()<.4)
    if(shopped){
      quad(q,-w/2,w/2,0,first,mat(spec.wall,spec.color))
      const n=count||1,each=Math.min(w/n,18),slots=Array(Math.min(n,14)).fill(null)
      for(const t of tenants){
        const want=clamp(Math.floor((t.u/w+.5)*n),0,slots.length-1),k=slots.map((v,j)=>[v?99:Math.abs(j-want),j]).sort((p,q)=>p[0]-q[0])[0]
        if(k[0]<99)slots[k[1]]={name:t.name,kind:kinds[t.kind]}
      }
      const middle=Math.floor(n/2)
      if(isFront&&b.name&&own&&/shop|bank|garage/.test(own.look)&&!slots.some(t=>t?.name===b.name))slots[slots[middle]?Math.max(0,slots.indexOf(null)):middle]??={name:b.name,kind:own}
      // Shops the map knows nothing about keep a blank sign.
      slots.forEach((t,k)=>shopfront(q,w*((k+.5)/n-.5),each-(spec.piers?.7:.35),book,t&&!(spec.strip&&!lod&&n===1)?t.name:'',t?.kind||kinds[r.pick(usual)],r,lod,!spec.main,!spec.strip,n>1,isFront&&b))
    }else storey(q,book,w,0,first,spec.step,{...win,h:Math.min(win.h*1.08,first-1.4),sill:spec.docks?win.sill:1},kind,tone,r,detail,[],seed)
    // Too low for another floor: plain wall up to the roof.
    if(!floors&&above>.02)quad(q,-w/2,w/2,first,h,wallOf)
    // Middle: the lower floors in full, the rest as drawn storeys.
    for(let j=0;j<floors;j++)storey(q,book,w,first+j*fh,first+(j+1)*fh,spec.step,win,spec.wall,spec.color,r,j<6?detail:Math.max(1,lod),[],seed+j*13)
    if(joined||lod>1){
      if(street&&!spec.flat)cornice(q,w,h+.3,spec.trim||limestone,(spec.cornice||.4)*.9,2)
      continue
    }
    if(spec.belt||spec.ground)q.box(0,first+.08,.07,w+.04,.22,.2,spec.trim)
    const xs=bays(w,spec.step),pitch=w/Math.max(1,xs.length)
    if(spec.piers&&floors&&xs.length&&w<120)for(let k=0;k<=xs.length;k++)q.box(clamp(-w/2+k*pitch,-w/2+.25,w/2-.25),(first+h)/2,spec.piers*.3,type==='industrial'?.62:.44,h-first,spec.piers*.6,wallOf)
    if(spec.columns&&street&&w>22&&floors>1){
      const t=Math.min(floors,3)*fh+first
      for(let k=1;k<xs.length;k++)if(lod)q.box(-w/2+k*pitch,(first+t)/2,.3,.8,t-first,.6,spec.trim);else{
        const x=-w/2+k*pitch
        q.cyl(x,(first+t)/2,.42,.46,t-first-.5,spec.trim,12,.39);q.box(x,first+.24,.42,1.15,.3,1.1,spec.trim);q.box(x,t-.2,.42,1.1,.32,1.05,spec.trim)
      }
      q.box(0,t+.28,.45,w,.56,1,spec.trim);q.box(0,t+.62,.55,w+.2,.16,1.25,spec.trim)
    }
    if(spec.balconies&&!joined&&floors&&w>7)for(let j=0;j<Math.min(floors,12);j++)for(let k=0;k<xs.length;k++)if((k+look.seed)%3===0){
      const y=first+j*fh
      q.box(xs[k],y+.04,.7,Math.min(3,pitch-.4),.16,1.4,'#c6c1b5')
      if(detail)q.box(xs[k],y+.58,1.36,Math.min(3,pitch-.4),.92,.06,'#5b6569')
      else{railing(q,xs[k]-Math.min(3,pitch-.4)/2,xs[k]+Math.min(3,pitch-.4)/2,1.36,y+.12,'#41484b',0,.2);for(const s of [-1,1])q.box(xs[k]+s*Math.min(3,pitch-.4)/2,y+.6,.7,.04,.9,1.3,'#59636a')}
    }
    if(spec.bays&&street&&floors>1)for(let k=0;k<xs.length;k++)if(k%3===1)bay(q,book,xs[k],Math.min(2.5,pitch-.2),.75,true,first+.2,h-.9,fh,spec.win,spec.wall,spec.color,r,detail,spec.trim)
    if(spec.escape&&isFront&&floors>1&&!detail)escape(q.at(xs[Math.floor(xs.length/2)]||0,first+.5,.02),Math.min(4.2,w*.5),Math.min(floors,6),fh)
    const front=!shopped&&isFront&&publicFront(q,book,b,spec,w,h,look.room??9,r,lod)
    if(!front&&!shopped&&isFront&&w>5&&(spec.portal||type==='federal'))portal(q,0,w,book,b,spec.trim||limestone,r,lod,type==='federal'||type==='civic'&&w>20)
    if(spec.docks&&isFront)for(let k=0;k<Math.min(8,Math.floor(w/7));k++)garageDoor(q,{x:-w/2+3.6+k*7,w:3.4,b:.05,t:Math.min(3.4,h-.6)},'#d9d7cc',Math.min(1,lod))
    if(spec.band)q.box(0,h-.5,.05,w+.04,look.place?.45:.9,.12,spec.band)
    if(spec.clerestory&&w>8)q.box(0,h+.7,-.9,w-1.4,1.4,.3,surface('#8f9995',K.roof))
    if(spec.strip&&isFront){
      // Covered walk along the shops, with a taller section over the anchor.
      q.box(0,3.95,1.5,w,.5,3,mat(spec.wall,tint(spec.color,1.04)));q.box(0,4.28,1.5,w+.2,.16,3.2,spec.trim)
      for(let k=0;k<=count;k++)q.box(clamp(-w/2+w*k/count,-w/2+.3,w/2-.3),1.85,2.8,.22,3.7,.22,spec.trim,true)
      if(b.name&&!lod){const c=brandOf(b.name);book.write(q,0,3.95,3.02,Math.min(w-.6,b.name.length*.42+1.6),.44,(c?.text||b.name.toUpperCase()).slice(0,30),c?c.plate||'#f4f1ea':'#2c3438',c?.ink||'#f6e8c8','bold','',.8)}
      if(spec.tileRoof)q.face([[-w/2-.2,4.35,3.2],[w/2+.2,4.35,3.2],[w/2+.2,5.4,.4],[-w/2-.2,5.4,.4]],surface('#a65f43',K.tiles))
      q.box(0,h+.75,.3,Math.min(9,w*.3),1.9,.7,mat(spec.wall,tint(spec.color,1.06)))
    }
    if(spec.cornice)cornice(q,w,h+.35,street?spec.trim||limestone:tint(spec.color,.9),street?spec.cornice:Math.min(.4,spec.cornice),type==='federal'&&lod?1:lod)
  }
  parapets(f,b,sides,h,spec.wall==='ashlar'?'ashlar':spec.wall,spec.color,lod,spec.main?.75:.6,spec.trim||limestone)
  const crowned=spec.crown&&h<34&&crown(f,b,book,h+.2,spec.crown,spec.trim||limestone,lod)
  if(spec.redRoof)roof(f,b,sides,h+.35,mat('stone',spec.color),'#9a4f38',lod,{top:surface('#9a4f38',K.tiles),hip:true,over:.1,rise:clamp(Math.min(look.w,look.d)*.16,1.5,5),open:true})
  else if(spec.lodge)roof(f,b,sides,h+.35,mat('siding',spec.color),spec.lodge,lod,{top:surface(spec.lodge,K.shingle),hip:look.area>500,over:.9,rise:clamp(Math.min(look.w,look.d)*.3,1.8,6.5),open:true})
  else if(!crowned)clutter(f,b,look,h,r,lod)
}
function escape(f,w,floors,fh){
  for(let j=0;j<floors;j++){
    const y=j*fh
    f.box(0,y,.55,w,.08,1.05,iron);f.box(0,y+.9,1.05,w,.05,.05,iron)
    for(let k=0;k<=w/.3;k++)f.box(-w/2+k*.3,y+.46,1.05,.022,.88,.022,iron)
    if(j+1===floors)break
    const a=(j%2?1:-1)*(w/2-.35)
    for(const z of [.25,.75])f.tube([a,y,z],[-a,y+fh,z],.04,iron,4)
    for(let n=0;n<9;n++)f.box(a*(1-n/4.5),y+n*fh/9,.5,.24,.03,.5,iron)
  }
}
function chapel(f,b,book,lod,look,spec,sides,r,h){
  if(!spec.color)spec.color=spec.wall==='siding'?'#ece9de':spec.wall==='brick'?r.pick(reds):'#a39d90'
  const front=sides[look.face],m=mat(spec.wall,spec.color),top='#4c4a4c'
  roof(f,b,sides,h,m,top,lod,{hip:false,axis:front.yaw,along:false,over:.3,rise:b.rise,open:true})
  for(const [i,s] of sides.entries()){
    const q=f.at(s.x,0,s.z,s.yaw),isFront=i===look.face
    storey(q,book,s.w,0,h,spec.step,{...spec.win,h:Math.min(spec.win.h,h-2),none:s.w<3||look.party.includes(i)},spec.wall,spec.color,r,lod,isFront&&!lod?[{x:0,w:2,b:.02,t:3,deep:.35}]:[],b.seed%90+i)
    if(lod<2&&!isFront&&spec.wall!=='siding'){const xs=bays(s.w,spec.step),p=s.w/Math.max(1,xs.length);for(let k=0;k<=xs.length;k++)q.box(clamp(-s.w/2+k*p,-s.w/2+.3,s.w/2-.3),h*.4,.3,.55,h*.8,.6,m)}
    if(!isFront)continue
    if(!lod)for(const x of [-.5,.5])door(q.at(x,0,-.2),0,.02,'#5a2f22',0,.9,2.75)
    else q.panel(0,1.4,.03,2,2.8,'#4a2a20')
    if(b.name&&lod<2)book.write(q,0,3.5,.07,Math.min(s.w-1,5),.5,b.name,'#2e2a26','#efe6cf','bold','',.4,true)
    // Bell tower: a square shaft, louvers and a spire.
    const tw=clamp(s.w*.3,2.6,5),x=s.w>14?-s.w/2+tw/2+.3:0,z=s.w>14?-tw/2+.4:-tw/2-.4,y=h+b.rise*.75
    q.box(x,(y+2.6)/2,z,tw,y+2.6,tw,m,true)
    if(lod<2)for(let k=0;k<4;k++)q.at(x,y+1.2,z,k*half).panel(0,0,tw/2+.02,tw*.42,1.7,'#3a3632')
    q.box(x,y+2.68,z,tw+.4,.2,tw+.4,limestone)
    q.at(x,0,z,Math.PI/4).cyl(0,y+2.7+tw*1.05,0,tw*.7,tw*2.1,surface(top,K.shingle),4,.03)
  }
}
export function drawLook(f,b,book,lod,world){
  if(b.look.type==='farm')drawFarm(f,b,lod)
  else if(b.look.type==='house')dwelling(f,b,book,lod,world)
  else block(f,b,book,lod)
}
