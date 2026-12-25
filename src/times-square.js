import {K,lit,metal,surface} from './mesh.js'
import {bounds,distance,inside,lerp,project,random} from './math.js'
import {mapPoint} from './geography.js'

// Times Square is made of light. Every facade that looks onto Broadway or
// Seventh Avenue between 41st and 49th Streets is stacked with screens, found
// from the mapped walls. The pieces everyone knows are placed by hand: One
// Times Square and its ball, the round corner screen at 43rd Street, the
// block-long screen at 45th, the stack over 47th and the red steps below it.
const centre={lat:40.758,lon:-73.9855}
// Street centrelines in metres east and south of the centre.
const seventh=[[118,-217],[-2.8,3.9],[-43,73],[-80.6,143.7],[-122.2,218.8],[-134,240]]
const broadway=[[57.4,-235],[30.7,-160],[8,-98],[-4,-35],[-20,30],[-31,85],[-48,165],[-68,215],[-82,252]]
const tower=[[-86,221.9],[-102.8,212.4],[-92.4,196.1],[-81,175.8],[-75.2,179.4]]
const steps=[[44.3,-139.9],[56.9,-132.7],[48.8,-116.9],[39.7,-121.8]]
// The mapped wall here zigzags, so the screen hangs on one smooth bow in front.
const ribbon=Array.from({length:17},(_,i)=>{const t=i/16;return [-.9-18.4*t+23.4*t*(1-t),-76.6+59.6*t]})
export const mast={x:-88,z:197,base:111,top:154}
// Screen kinds, matching the shapes on the advertising sheet.
export const wide=0,land=1,square=2,tall=3,ticker=4,year=5,lottery=6
const ratio=[4,2,1,.5]

const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.z-b.x*a.z},0)/2)
const near=(p,line)=>{let d=1e9;for(let i=1;i<line.length;i++)d=Math.min(d,project(p,line[i-1],line[i]).d);return d}

// The map stacks a tower out of overlapping parts, and walls drawn twice in
// one place shimmer. Parts wholly inside a taller one go, and a tower that
// shares a wall with its own base steps back from it a little.
export function untangle(world,here){
  const list=world.buildings.filter(b=>b.points?.length>2&&!b.oculus&&here(b.points[0])).map(b=>({b,q:bounds(b.points)})),gone=new Set()
  const touch=(m,n)=>m.x0<n.x1+.3&&m.x1>n.x0-.3&&m.z0<n.z1+.3&&m.z1>n.z0-.3
  const within=(p,pts)=>inside(p,pts)||near(p,[...pts,pts[0]])<.35
  list.sort((m,n)=>m.b.height-n.b.height)
  list.forEach((m,i)=>{
    const hold=list.slice(i+1).find(n=>touch(m.q,n.q)&&m.b.points.every((p,j)=>{const c=m.b.points[(j+1)%m.b.points.length];return within(p,n.b.points)&&within(mix(p,c,.5),n.b.points)}))
    if(hold){gone.add(m.b);hold.b.name||=m.b.name}
  })
  const kept=list.filter(m=>!gone.has(m.b)),steps=kept.map((n,i)=>kept.slice(0,i).filter(m=>touch(m.q,n.q)&&n.b.points.some((p,j)=>{
    const c=n.b.points[(j+1)%n.b.points.length],l=distance(p,c)
    if(l<2)return false
    // The same stretch of wall, seen from the same side.
    return [.2,.5,.8].some(t=>{const s=mix(p,c,t),nx=(c.z-p.z)/l*.6,nz=-(c.x-p.x)/l*.6;return near(s,[...m.b.points,m.b.points[0]])<.3&&[1,-1].some(k=>{const v={x:s.x+nx*k,z:s.z+nz*k};return inside(v,n.b.points)&&inside(v,m.b.points)})})
  })).length)
  kept.forEach(({b},i)=>{if(steps[i])b.points=shrink(b.points,Math.min(4,steps[i])*.4)})
  world.buildings=world.buildings.filter(b=>!gone.has(b))
  return {gone:gone.size,stepped:steps.filter(Boolean).length}
}
function shrink(points,by){
  const n=points.length,side=points.reduce((s,a,i)=>{const b=points[(i+1)%n];return s+a.x*b.z-b.x*a.z},0)>0?1:-1
  const normal=(a,b)=>{const l=distance(a,b)||1;return {x:-(b.z-a.z)/l*side,z:(b.x-a.x)/l*side}}
  const out=points.map((p,i)=>{
    const a=normal(points[(i+n-1)%n],p),b=normal(p,points[(i+1)%n]),d=by/Math.max(.35,1+a.x*b.x+a.z*b.z)
    return {...p,x:p.x+(a.x+b.x)*d,z:p.z+(a.z+b.z)*d}
  })
  // A sliver too thin to shrink stays as it was.
  return out.every(p=>inside(p,points))&&area(out)>area(points)*.6?out:points
}

// Two screens clash when they cover the same height and lie nearly in one
// plane, one close in front of the other, or cut through each other.
export function clash(a,b){
  if(Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)<.02)return false
  for(let i=1;i<a.path.length;i++){
    const p=a.path[i-1],q=a.path[i],l=distance(p,q)||1,ux=(q.x-p.x)/l,uz=(q.z-p.z)/l
    for(let j=1;j<b.path.length;j++){
      const [s,t]=[b.path[j-1],b.path[j]].map(k=>({u:(k.x-p.x)*ux+(k.z-p.z)*uz,v:(k.z-p.z)*ux-(k.x-p.x)*uz}))
      // The stretch of b that passes in front of or behind a.
      const du=t.u-s.u,dv=t.v-s.v
      let k0=0,k1=1
      if(Math.abs(du)<1e-6){if(s.u<.1||s.u>l-.1)continue}
      else{const m=(.1-s.u)/du,n=(l-.1-s.u)/du;k0=Math.max(0,Math.min(m,n));k1=Math.min(1,Math.max(m,n))}
      if(k0>=k1)continue
      const v0=s.v+dv*k0,v1=s.v+dv*k1
      if(v0*v1<=0||Math.min(Math.abs(v0),Math.abs(v1))<(Math.abs(du)>Math.abs(dv)?2.6:.1))return true
    }
  }
  return false
}

// Stack screens up one stretch of wall. Local u runs along it from 0 to `long`.
function stack(out,a,b,y0,y1,r){
  const long=distance(a,b),usable=long-.8
  if(usable<3.6||y1-y0<3)return
  const n=usable>30?Math.max(2,Math.round(usable/21)):1,cuts=[0]
  for(let i=1;i<n;i++)cuts.push((i+r.range(-.18,.18))/n)
  cuts.push(1)
  const on=t=>({x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t)})
  for(let i=0;i<n;i++){
    const t0=(.4+usable*cuts[i]+(i?.35:0))/long,t1=(.4+usable*cuts[i+1]-(i<n-1?.35:0))/long,w=(t1-t0)*long
    let y=y0+r.range(0,1.2)
    const top=y1-(n>1?r.range(0,(y1-y0)*.15):0)
    for(let tries=0;tries<9&&top-y>2.4;tries++){
      const fits=[wide,land,square,tall].filter(k=>{const h=w/ratio[k];return h>2.3&&h<27&&h<=top-y})
      let kind,h
      if(fits.length){kind=r.pick(fits);h=w/ratio[kind]}
      else if(top-y>w/5.6){kind=wide;h=Math.min(top-y,w/3.2)}
      else{kind=ticker;h=Math.min(2.2,top-y)}
      // Here and there a strip of the real building shows through.
      if(r()>.03)out.push({path:[on(t0),on(t1)],y,h,kind,seed:r()})
      y+=h+r.range(.45,1.2)
    }
  }
}

export function installTimesSquare(world){
  if(!world.osm||!world.projection)return
  const o=mapPoint(world,centre),{x0,x1,z0,z1}=world.limit,pad=60
  if(o.x<x0+pad||o.x>x1-pad||o.z<z0+pad||o.z>z1-pad)return
  const place=([x,z])=>({x:o.x+x,z:o.z+z}),lines=[seventh.map(place),broadway.map(place)]
  const street=p=>Math.min(near(p,lines[0]),near(p,lines[1]))
  untangle(world,p=>street(p)<170)
  const list=world.buildings.map(b=>({b,q:bounds(b.points)})).filter(({q})=>street({x:(q.x0+q.x1)/2,z:(q.z0+q.z1)/2})<110)
  if(list.length<20)return
  const holds=({b,q},p)=>p.x>q.x0&&p.x<q.x1&&p.z>q.z0&&p.z<q.z1&&inside(p,b.points)
  const middle=q=>({x:(q.x0+q.x1)/2,z:(q.z0+q.z1)/2}),one=place([-89,197]),booth=place([47.4,-127.8]),drum=place([-42,183])
  // The ticket booth becomes the red steps. One Times Square keeps its height.
  const gone=new Set(list.filter(({b,q})=>distance(middle(q),booth)<8&&area(b.points)<420).map(l=>l.b))
  const ones=new Set(list.filter(({q})=>distance(middle(q),one)<16).map(l=>l.b))
  world.buildings=world.buildings.filter(b=>!gone.has(b))
  const walls=list.filter(l=>!gone.has(l.b)),screens=[],stacks=[]
  for(const {b,q} of walls){
    if(distance(middle(q),drum)<7&&area(b.points)<500)b.height=39
    if(ones.has(b)){b.height=Math.min(b.height,mast.base);if(b.look)b.look.curtain=false}
    if(b.look&&/house|shed/.test(b.look.type)&&street(middle(q))<30)b.pavilion=true
    // Behind the screens the towers are plain modern offices.
    if(b.look&&b.look.type!=='house'&&b.look.type!=='church'&&street(middle(q))<60&&b.height>24&&!ones.has(b)){b.look.type='office';b.look.era=4;delete b.look.spec}
  }
  const ribs=ribbon.map(place),round=p=>distance(p,drum)<13
  for(const l of walls){
    const {b}=l,pts=b.points,r=random('screens'+Math.round(pts[0].x-o.x)+','+Math.round(pts[0].z-o.z)+','+Math.round(b.height))
    if(ones.has(b)||b.height<9)continue
    for(let i=0;i<pts.length;i++){
      let a=pts[i],c=pts[(i+1)%pts.length]
      const len=distance(a,c)
      if(len<4.4)continue
      const mid={x:(a.x+c.x)/2,z:(a.z+c.z)/2}
      let nx=(c.z-a.z)/len,nz=-(c.x-a.x)/len
      if(inside({x:mid.x+nx*.3,z:mid.z+nz*.3},pts)){nx=-nx;nz=-nz}
      if(street(mid)>36||round(mid))continue
      const out=d=>({x:mid.x+nx*d,z:mid.z+nz*d})
      // Look outward: open air as far as the avenue, or a corner beside it.
      let seen=false,open=0
      for(let d=1;d<34;d+=1.5){
        const p=out(d)
        if(walls.some(w=>w.b!==b&&w.b.height>8&&!holds(w,mid)&&holds(w,p)))break
        open=d
        if(street(p)<4){seen=true;break}
      }
      const corner=!seen&&open>7&&street(mid)<17
      if(!seen&&!corner)continue
      // A tower on a podium starts its screens at the podium roof.
      // Some parts are mapped twice, a hand's width apart: hang clear of both.
      const front=[.4,.9,1.4,1.9].find(d=>!walls.some(w=>w.b!==b&&w.b.height>5&&holds(w,out(d))))||.4
      let base=5.7
      for(const w of walls)if(w.b!==b&&w.b.height<b.height+.5&&holds(w,out(front)))base=Math.max(base,w.b.height+1.2)
      if(walls.some(w=>w.b!==b&&w.b.height>=b.height+.5&&holds(w,out(front)))||base>48)continue
      // Shops line the sidewalk under the screens.
      if(base<6&&b.look)(b.look.arcade??=[]).push(i)
      if(near(mid,ribs)<8)base=Math.max(base,37)
      const top=Math.min(b.height-1,base+(corner?r.range(14,26):base>10?r.range(20,38):r.range(32,54)))
      // Screens read left to right when seen from the street.
      if((c.x-a.x)*nz-(c.z-a.z)*nx<0)[a,c]=[c,a]
      const lift=p=>({x:p.x+nx*(front+.02),z:p.z+nz*(front+.02)})
      const one=[]
      stack(one,lift(a),lift(c),base,top,r)
      stacks.push({size:len*(top-base),one})
    }
  }
  // `clock` marks the screens that count down the last week of the year.
  const put=(path,y,h,kind,seed,clock=false)=>screens.push({path,y,h,kind,seed,clock})
  // One Times Square: a ribbon of news around it, screens to the top in front.
  const t=tower.map(place),mid=t.reduce((s,p)=>({x:s.x+p.x/5,z:s.z+p.z/5}),{x:0,z:0})
  for(let i=0;i<5;i++){
    const p=t[i],q=t[(i+1)%5],len=distance(p,q),n={x:(q.z-p.z)/len,z:-(q.x-p.x)/len},s=(p.x+n.x-mid.x)*n.x+(p.z+n.z-mid.z)*n.z>0?1:-1
    const lift=v=>({x:v.x+n.x*s*.5,z:v.z+n.z*s*.5}),flip=((q.x-p.x)*n.z-(q.z-p.z)*n.x)*s<0,[a,c]=flip?[lift(q),lift(p)]:[lift(p),lift(q)]
    if(i===3){
      let y=9
      for(const [kind,seed] of [[tall,.13],[square,.71],[tall,.37],[square,.05],[tall,.83],[tall,.59],[square,.27]]){const h=(len-.2)/ratio[kind];put([a,c],y,h,kind,seed,seed===.71);y+=h+.7}
      put([a,c],Math.min(y+.4,mast.base-4.4),len/2,year,.5)
    }else if(i!==0)stack(screens,a,c,9,i===4?66:58,random('one'+i))
  }
  // The news runs around the tower as one unbroken band. Its ends meet at a
  // back corner, away from the square.
  put(band(t,.5),5.2,2.3,ticker,0)
  // The round corner at 43rd Street and the block-long screen at 45th.
  put(Array.from({length:19},(_,i)=>{const a=1.05+i/18*3.5;return {x:drum.x-Math.sin(a)*9.4,z:drum.z+Math.cos(a)*9.4}}).reverse(),8,29,land,.44,true)
  put(ribs.reverse(),12.5,22.5,wide,.62)
  // Over 47th Street, facing down the square.
  const south=[place([55.1,-166.6]),place([72.3,-159.3])];let y=19.6
  for(const [kind,seed] of [[wide,.31],[square,.92],[land,.18],[square,.48]]){const h=distance(...south)/ratio[kind];put(south,y,h,kind,seed,seed===.92);y+=h+.9}
  put([place([52.9,-156.6]),place([62.8,-150.7])],6,11.5,square,.77)

  // The map builds a tower from several parts that share walls, so the same
  // wall can come up more than once. The largest stretch gets its screens and
  // the rest only fill what is still bare.
  for(const {one} of stacks.sort((a,b)=>b.size-a.size))for(const s of one)if(!screens.some(o=>clash(s,o)))screens.push(s)
  // One sign over the avenue belongs to the lottery.
  const seat=s=>{const [a,b]=[s.path[0],s.path.at(-1)],m=mix(a,b,.5);return Math.min(distance(a,b)*s.h,220)/(1+street(m)*.05)/(1+distance(m,o)*.02)*(s.y<30?1:.3)}
  const pick=screens.filter(s=>s.kind===land&&s.path.length===2&&!s.clock).sort((a,b)=>seat(b)-seat(a))[0]
  if(pick)pick.kind=lottery

  // Neighbors in a stack never show the same picture at once.
  const turn=[0,0,0,0,0,0,0]
  for(const s of screens)s.order=turn[s.kind]++*(s.kind===tall?5:s.kind===wide?2:3)
  pave(world,o,walls,street)
  const red=steps.map(place),top=mix(red[0],red[1],.5),foot=mix(red[3],red[2],.5),yaw=Math.atan2(foot.x-top.x,foot.z-top.z),deep=distance(top,foot)
  world.props.push({type:'redsteps',x:booth.x,z:booth.z,yaw:0,points:red,name:'Red steps'})
  ;(world.floors??=[]).push({x:(top.x+foot.x)/2,z:(top.z+foot.z)/2,yaw,w:10.6,d:deep,y0:4.9,y1:.35})
  for(const [i,j] of [[0,1],[1,2],[3,0]]){
    const p=red[i],q=red[j],l=distance(p,q),n={x:(q.z-p.z)/l*.12,z:-(q.x-p.x)/l*.12},points=[{x:p.x+n.x,z:p.z+n.z},{x:q.x+n.x,z:q.z+n.z},{x:q.x-n.x,z:q.z-n.z},{x:p.x-n.x,z:p.z-n.z}]
    ;(world.walls??=[]).push({points})
  }
  world.props.push({type:'ballmast',...place([mast.x,mast.z]),yaw:0})
  for(const [x,z,cross] of [[42.4,-112.6,true],[29.8,-84.8,false]])world.props.push({type:'bronze',...place([x,z]),yaw:-.45,cross})
  world.places.push({name:'Times Square · Red steps',...place([42,-108]),role:'mapped'})
  world.timesSquare={screens,lines,mast:{...place([mast.x,mast.z]),base:mast.base,top:mast.top},centre:o,street}
}
// A closed path a set distance outside a convex outline, starting at its first
// corner and ordered so that type on it reads from left to right.
export function band(points,out){
  const turn=points.reduce((s,a,i)=>{const b=points[(i+1)%points.length];return s+a.x*b.z-b.x*a.z},0),ring=turn<0?points:[points[0],...points.slice(1).reverse()],n=ring.length
  const normal=i=>{const a=ring[i%n],b=ring[(i+1)%n],l=distance(a,b);return {x:-(b.z-a.z)/l,z:(b.x-a.x)/l}}
  return Array.from({length:n+1},(_,k)=>{
    const p=ring[k%n],a=normal((k+n-1)%n),b=normal(k%n),d=out/(1+a.x*b.x+a.z*b.z)
    return {x:p.x+(a.x+b.x)*d,z:p.z+(a.z+b.z)*d}
  })
}
const mix=(a,b,t)=>({x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t)})

// Broadway is a plaza here. Dark granite pavers fill the open ground between
// the buildings and the curbs, with red cafe chairs out all year.
export function pave(world,o,walls,street,{reach=27,tones='dark',yaw=-.49,back=1.9}={}){
  const s=Math.sin(yaw),c=Math.cos(yaw),size=3,chunks=new Map(),roads=world.segments.filter(r=>street(r.a)<reach+70||street(r.b)<reach+70),wide=tones==='dark'?24:Math.ceil(reach/size),long=tones==='dark'?84:wide
  const near=walls.filter(({q})=>street({x:(q.x0+q.x1)/2,z:(q.z0+q.z1)/2})<reach+110)
  for(let i=-wide;i<=wide;i++)for(let j=-long;j<=long;j++){
    const u=i*size,v=j*size,p={x:o.x+c*u+s*v,z:o.z-s*u+c*v}
    if(street(p)>reach)continue
    let gap=1e9
    for(const r of roads)gap=Math.min(gap,project(p,r.a,r.b).d-r.width/2)
    if(gap<Math.max(back,1.9)||near.some(({b,q})=>p.x>q.x0-1&&p.x<q.x1+1&&p.z>q.z0-1&&p.z<q.z1+1&&inside(p,b.points)))continue
    const key=Math.floor(i/4)+','+Math.floor(j/4),r=random('paver'+i+','+j)
    let chunk=chunks.get(key)
    if(!chunk)chunks.set(key,chunk={type:'plaza',x:p.x,z:p.z,yaw,tones,cells:[]})
    chunk.cells.push({x:p.x,z:p.z,tone:r.int(0,2),disc:r()<.12,cafe:tones==='dark'&&gap>4&&r()<.05})
  }
  world.props.push(...chunks.values())
}

const granite={dark:['#5d5f63','#66686c','#55575b'],light:['#a5a6a3','#adaeab','#9b9d9b']}
for(const k in granite)granite[k]=granite[k].map(t=>surface(t,K.stone))
export function drawPlaza(batch,o,lod){
  for(const cell of o.cells){
    const q=batch.at(cell.x,0,cell.z,o.yaw)
    q.flat(0,.034,0,3.02,3.02,granite[o.tones][cell.tone])
    if(lod)continue
    if(cell.disc)q.cyl(.8,.036,.6,.07,.006,surface('#d5d9da',K.metal),8)
    if(!cell.cafe)continue
    const red=surface('#c3202b',K.paint)
    q.cyl(0,.38,0,.03,.72,red,6);q.cyl(0,.75,0,.36,.03,red,14);q.cyl(0,.05,0,.22,.03,red,10)
    for(let k=0;k<3;k++){
      const e=q.at(0,0,0,k*2.09+cell.x).at(0,0,.74)
      e.box(0,.45,0,.4,.03,.4,red);e.box(0,.72,.2,.4,.3,.03,red)
      for(const x of [-.17,.17])for(const z of [-.17,.18])e.box(x,.24,z,.025,.44,.025,red)
    }
  }
}
// The red glass steps over the ticket windows, facing down the square.
export function drawRedSteps(f,o,book,lod){
  const [nw,ne,se,sw]=o.points,at=(u,v,y)=>{const a=mix(nw,ne,u),b=mix(sw,se,u);return [lerp(a.x,b.x,v)-o.x,y,lerp(a.z,b.z,v)-o.z]}
  const n=lod>1?6:lod?13:27,tread=lit('#c5141f',.42),riser=lit('#ff2330',.95),glass=surface('#a9c0c8',K.glass)
  const height=i=>4.9-(4.9-.35)*(i+.5)/n
  for(let i=0;i<n;i++){
    const v0=i/n,v1=(i+1)/n,y=height(i),next=i===n-1?0:height(i+1)
    f.face([at(0,v1,y),at(1,v1,y),at(1,v0,y),at(0,v0,y)],tread)
    f.face([at(0,v1,next),at(1,v1,next),at(1,v1,y),at(0,v1,y)],riser)
    for(const u of [0,1]){
      const slope=v=>lerp(4.9,.35,v)+(lod?0:.95),p=[at(u,v0,0),at(u,v1,0),at(u,v1,slope(v1)),at(u,v0,slope(v0))]
      f.face(u?p.reverse():p,glass)
    }
  }
  // Ticket windows on the north side.
  const yaw=Math.atan2(nw.z-ne.z,ne.x-nw.x)+Math.PI,w=distance(nw,ne),q=f.at((nw.x+ne.x)/2-o.x,0,(nw.z+ne.z)/2-o.z,yaw)
  q.panel(0,2.45,.03,w,4.9,surface('#e9ecec',K.paint));q.panel(0,1.5,.06,w-1,1.5,lit('#fff0cf',.9))
  if(lod>1)return
  for(let i=0;i<=8;i++)q.box((i/8-.5)*(w-1),1.5,.1,.09,1.6,.1,metal('#8c979c'))
  book.write(q,0,3.65,.07,w-1.2,1.5,'THEATRE TICKETS','#e9ecec','#c5141f','bold','TODAY   ·   TONIGHT',.8)
  for(const v of [.2,.5,.8,1.1])f.pool(at(.5,v,0)[0],at(.5,v,0)[2],9,'#ff4a4a',.8)
}
export function drawMast(f,lod){
  const m=metal('#b9c0c4')
  f.box(0,mast.base+1.2,0,9,2.4,7,surface('#7d8488',K.paint))
  f.cyl(0,(mast.base+mast.top)/2,0,.34,mast.top-mast.base,m,lod?5:10,.18)
  for(let i=0;i<4;i++)f.tube([Math.cos(i*1.571)*3.4,mast.base+2.4,Math.sin(i*1.571)*3],[0,mast.base+15,0],.1,m,5)
}
export function drawBronze(f,o,lod){
  const stone=surface('#8d8a84',K.ashlar),bronze=surface('#4d5a4c',K.metal)
  f.box(0,.3,0,3,.6,2.6,stone);f.box(0,1.35,0,1.7,1.5,1.5,stone)
  if(o.cross){f.box(0,4.2,-.45,.62,4.4,.34,stone);f.box(0,5.1,-.45,2.1,.6,.34,stone)}
  f.cyl(0,3.05,0,.27,1.05,bronze,lod?6:10,.22);f.ball(0,3.88,0,.17,.2,.18,bronze,lod?6:10,7)
  for(const s of [-1,1]){f.tube([s*.12,2.1,0],[s*.13,2.65,0],.12,bronze,7);f.tube([s*.27,3.5,0],[s*.3,2.85,.12],.08,bronze,6)}
  if(!o.cross)f.tube([.3,2.85,.12],[.5,2.1,.3],.025,bronze,5)
}
