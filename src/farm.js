// Farm country: what grows in the fields on this day of the year, and which mapped buildings are the barn, the machine shed and the grain bins.
import {InstancedMesh,Matrix4} from 'three'
import {Batch,K,metal,surface} from './mesh.js'
import {stateCodeAt} from './gasprices.js'
import {coverAt} from './wild.js'
import {groundY} from './elevation.js'
import {bounds,clamp,distance,forward,hash,random} from './math.js'

const step=4,crops=['','corn','soy','wheat','cotton','hay']
// What is mostly sown, by state: shares of corn, soybeans, wheat, cotton and hay. Estimates for the look of the land.
const sown=Object.fromEntries(Object.entries({
  'IA IL IN':[55,40,0,0,5],'MN OH MO WI':[42,38,4,0,16],'NE SD':[48,30,10,0,12],'ND MT':[8,22,55,0,15],'KS OK':[18,14,52,4,12],
  'AR MS LA TN':[22,52,4,16,6],'TX':[14,4,28,40,14],'GA AL NC SC':[24,30,4,28,14],'KY VA MD DE PA NY MI NJ':[34,30,8,0,28],
  'WA OR ID':[8,0,55,0,37],'CA AZ':[12,0,14,18,56],'CO NM WY UT NV':[14,0,34,2,50],'VT NH ME MA CT RI WV FL':[18,4,0,2,76]
}).flatMap(([states,shares])=>states.split(' ').map(s=>[s,shares])))
// Where the map says nothing about open land, it is plowed nearly everywhere in these states.
const plowed=/^(IA|IL|IN|NE|KS|ND|SD|MN|OH)$/

// Color, height in meters and shape of a crop on a day of the year (1 to 365). `late` shifts one field against another by up to two weeks.
export function growth(crop,day,late=0,lat=41){
  const d=day-late*14-(lat-41)*2.5,up=(a,b,h)=>.08+h*clamp((d-a)/(b-a))
  if(crop==='corn')return d<118||d>300?late>.62?{color:'#6b5642',high:0}:{color:'#b3a07a',high:.26,shape:'stub'}:d<138?{color:'#6f5843',high:0}:
    d<250?{color:d<200?'#56752f':'#4a6a2b',high:up(138,202,2.4),shape:'corn'}:{color:'#9c8650',high:2.4,shape:'corn',dry:1}
  if(crop==='soy')return d<135||d>281?late>.7?{color:'#6b5642',high:0}:{color:'#a5916d',high:0}:d<148?{color:'#6f5843',high:0}:
    d<252?{color:'#4f7431',high:up(148,208,.85),shape:'low'}:{color:d<268?'#a8923f':'#80673f',high:.7,shape:'low',dry:1}
  if(crop==='wheat')return d<92?{color:'#8c9a62',high:0}:d<158?{color:'#64803a',high:up(92,150,.8),shape:'blade'}:d<190?{color:'#b8964a',high:.9,shape:'blade',dry:1}:d<275?{color:'#cbb581',high:0}:{color:'#829654',high:0}
  if(crop==='cotton')return d<128||d>318?{color:'#8a7355',high:0}:d<270?{color:'#668748',high:up(128,215,1),shape:'low'}:{color:'#d8d2c0',high:.95,shape:'low',bolls:1}
  return d>95&&d<300?{color:'#7f994c',high:0}:{color:'#a39a68',high:0}
}
export const yearday=(ms,offset=0)=>{const d=new Date(ms+offset);return Math.floor((d-Date.UTC(d.getUTCFullYear(),0,0))/864e5)}

// A picture of the district in squares of four meters: which field is where, clear of roads, ditches, yards and lots.
export function plantFields(world){
  world.farmland=null
  const shares=sown[stateCodeAt(world.lat,world.lon)]
  if(!shares||!world.open||world.wild||world.park||!world.cover)return
  const L=world.limit,w=Math.ceil((L.x1-L.x0)/step),h=Math.ceil((L.z1-L.z0)/step),data=new Uint8Array(w*h),silent=plowed.test(stateCodeAt(world.lat,world.lon)),fields=[{late:0,crop:''}]
  const known=new Map(),total=shares.reduce((a,b)=>a+b)
  const fieldOf=(x,z)=>{
    const i=Math.floor(x/402),half=hash(i+'|'+Math.floor(z/402)+world.seed.length)%3,j=Math.floor(z/(half?201:402)),k=i+','+half+','+j
    if(!known.has(k)){
      const r=random('field '+k+Math.round(world.lat*20));let n=r()*total,c=0
      while(c<4&&(n-=shares[c])>0)c++
      known.set(k,fields.length<255?fields.push({crop:crops[c+1],late:r()})-1:1)
    }
    return known.get(k)
  }
  let any=false
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=L.x0+(i+.5)*step,z=L.z0+(j+.5)*step
    if(world.solarAt?.(x,z)||!world.open({x,z}))continue
    const cover=coverAt(world.cover,x,z)
    if(cover!==7&&!(cover===0&&silent))continue
    // A strip of grass between two fields.
    const u=((x%402)+402)%402,v=((z%201)+201)%201
    if(u<5||v<3)continue
    data[j*w+i]=fieldOf(x,z);any=true
  }
  if(!any)return
  const clear=(x,z,r)=>{
    const a=Math.max(0,Math.floor((x-r-L.x0)/step)),b=Math.min(w-1,Math.floor((x+r-L.x0)/step)),c=Math.max(0,Math.floor((z-r-L.z0)/step)),d=Math.min(h-1,Math.floor((z+r-L.z0)/step))
    for(let j=c;j<=d;j++)for(let i=a;i<=b;i++)if((L.x0+(i+.5)*step-x)**2+(L.z0+(j+.5)*step-z)**2<=r*r)data[j*w+i]=0
  }
  for(const s of world.segments)for(let t=0;t<=s.len;t+=step)clear(s.a.x+(s.b.x-s.a.x)*t/s.len,s.a.z+(s.b.z-s.a.z)*t/s.len,s.width/2+(s.gravel||s.kind==='service'?5:8))
  for(const b of world.buildings){const q=b.x0==null?bounds(b.points):b;clear((q.x0+q.x1)/2,(q.z0+q.z1)/2,Math.hypot(q.x1-q.x0,q.z1-q.z0)/2+16)}
  for(const l of world.lots||[]){const q=bounds(l.points);clear((q.x0+q.x1)/2,(q.z0+q.z1)/2,Math.hypot(q.x1-q.x0,q.z1-q.z0)/2+6)}
  for(const p of world.props)if(/^(silo|grainbin|yardlight|tree|pylon|lotteryboard|distancesign)$/.test(p.type))clear(p.x,p.z,7)
  for(const t of world.turbines||[])clear(t.x,t.z,11)
  world.farmland={x0:L.x0,z0:L.z0,w,h,data,fields}
}
export function fieldAt(world,x,z){
  const m=world.farmland
  if(!m)return null
  const i=Math.floor((x-m.x0)/step),j=Math.floor((z-m.z0)/step)
  return i<0||j<0||i>=m.w||j>=m.h?null:m.data[j*m.w+i]?m.fields[m.data[j*m.w+i]]:null
}
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
// The color of the soil or of what stands on it, for the ground painter.
export function fieldPaint(world){
  if(!world.farmland)return null
  const day=world.yearday||172,tone=new Map()
  return (x,z)=>{
    const f=fieldAt(world,x,z)
    if(!f)return null
    if(!tone.has(f))tone.set(f,[...rgb(growth(f.crop,day,f.late,world.lat).color).map(v=>Math.round(v*(.94+.12*f.late))),K.grain])
    return tone.get(f)
  }
}

// ---- buildings
const areaOf=pts=>Math.abs(pts.reduce((s,a,i)=>{const b=pts[(i+1)%pts.length];return s+a.x*b.z-b.x*a.z},0))/2
// The longest wall gives the direction; width and length across and along it.
function box(points){
  let yaw=0,best=0
  points.forEach((a,i)=>{const b=points[(i+1)%points.length],d=distance(a,b);if(d>best){best=d;yaw=Math.atan2(b.x-a.x,b.z-a.z)}})
  const c=Math.cos(yaw),s=Math.sin(yaw),q=bounds(points.map(p=>({x:p.x*c-p.z*s,z:p.x*s+p.z*c}))),x=(q.x0+q.x1)/2,z=(q.z0+q.z1)/2
  return {yaw,wide:q.x1-q.x0,long:q.z1-q.z0,x:x*c+z*s,z:z*c-x*s}
}
// Buildings that stand together in open country are a farm: one is the house, the big ones are barns and sheds, small round or square ones are grain bins.
export function farmsteads(world){
  world.farms=[]
  if(!world.open||world.wild||world.park||!sown[stateCodeAt(world.lat,world.lon)])return
  // Hangars and sheds on an airfield are never a farm: no barns, silos, yard lights or windbreaks at airports.
  const airfield=q=>coverAt(world.landuse,(q.x0+q.x1)/2,(q.z0+q.z1)/2)===3
  const todo=new Set(world.buildings.filter(b=>{if(b.name||b.style||b.role)return false;const q=bounds(b.points);return world.open(q)&&!airfield(q)})),mid=new Map()
  for(const b of todo){const q=bounds(b.points);mid.set(b,{x:(q.x0+q.x1)/2,z:(q.z0+q.z1)/2,area:areaOf(b.points)})}
  for(const first of todo){
    const group=[first];todo.delete(first)
    for(let i=0;i<group.length&&group.length<40;i++)for(const b of todo)if(distance(mid.get(b),mid.get(group[i]))<62){todo.delete(b);group.push(b)}
    if(group.length<2)continue
    const road=p=>Math.min(200,...[...world.streets.near(p,90)].map(s=>Math.hypot((s.a.x+s.b.x)/2-p.x,(s.a.z+s.b.z)/2-p.z)))
    const homes=group.filter(b=>mid.get(b).area>75&&mid.get(b).area<330).sort((a,b)=>(b.address?1:0)-(a.address?1:0)||road(mid.get(a))-road(mid.get(b)))
    const house=homes[0],rest=group.filter(b=>b!==house).sort((a,b)=>mid.get(b).area-mid.get(a).area)
    let old=false,big=0
    for(const b of rest){
      const q=box(b.points),{area}=mid.get(b),r=hash('farm'+Math.round(q.x)+','+Math.round(q.z))%100/100,full=area/(q.wide*q.long)
      if(full<.72&&b.points.length<8||area<24)continue
      if(area<115&&q.long/q.wide<1.2&&group.length>3)b.farm={...q,kind:'bin',tone:r}
      else if(area>=95&&full>.8){big++;b.farm={...q,tone:r,kind:!old&&area<560&&q.long/q.wide<2.6?'barn':'shed'};old||=b.farm.kind==='barn'}
    }
    if(big)world.farms.push({house:house&&mid.get(house),barn:rest.find(b=>b.farm?.kind==='barn')?.farm||rest.find(b=>b.farm)?.farm,size:group.length,bins:rest.filter(b=>b.farm?.kind==='bin').length})
  }
}
// How tall such a building is.
export function farmHeight(b){
  const {kind,wide,tone}=b.farm,wall=kind==='barn'?clamp(wide*.38,3.4,5.4):kind==='bin'?wide*(.8+tone*.35):clamp(wide*.26,3.4,5.6)
  b.rise=kind==='barn'?wide*.44:kind==='bin'?wide*.24:wide*.17
  b.height=wall+b.rise
}
const reds=['#8e2f25','#9a3a2b','#7f2b24','#e7e2d4','#8b8378'],steels=['#d9d7cd','#c9c3b0','#7f8f86','#b8bec0','#8e3a30']
export function drawFarm(f,b,lod){
  const {kind,wide:w,long:l,x,z,yaw,tone}=b.farm,h=b.height-b.rise,q=f.at(x,0,z,yaw)
  if(kind==='bin'){
    const zinc=surface('#c3c8c8',K.metal),r=w/2
    q.cyl(0,h/2,0,r,h,zinc,lod?12:20)
    q.cyl(0,h+b.rise/2,0,r+.08,b.rise,surface('#aeb5b6',K.metal),lod?12:20,.35)
    if(!lod){for(let y=1;y<h;y+=1.1)q.cyl(0,y,0,r+.03,.06,metal('#a4abac'),20,r+.03,false);q.box(0,1.1,r+.02,.9,2,.1,metal('#8d9597'));for(const s of [-1,1])q.box(r+.1,h/2,s*.2,.05,h,.05,metal('#8d9597'))}
    return
  }
  const barn=kind==='barn',color=barn?reds[Math.floor(tone*reds.length)]:steels[Math.floor(tone*steels.length)],wall=surface(color,barn?K.wood:K.metal,barn?1:0),top=surface(barn?tone>.5?'#6d7174':'#4d4a48':tone>.5?'#d5d6d1':'#9aa3a4',K.roof),trim=barn&&color!=='#e7e2d4'?'#ece7da':'#a7a397'
  q.box(0,h/2,0,w,h,l,wall,true)
  // A barn has the broken gambrel roof with room for hay, a machine shed a low gable.
  const line=barn?[[w/2+.35,h-.12],[w*.3,h+b.rise*.66],[0,h+b.rise]]:[[w/2+.4,h-.08],[0,h+b.rise]],e=l/2+.35
  for(const s of [-1,1]){
    const g=q.at(0,0,0,s>0?0:Math.PI)
    for(let i=1;i<line.length;i++)g.face([[line[i-1][0],line[i-1][1],e],[line[i-1][0],line[i-1][1],-e],[line[i][0],line[i][1],-e],[line[i][0],line[i][1],e]],top)
    const knee=h+b.rise*.66
    if(barn)g.face([[-w/2,h,l/2],[w/2,h,l/2],[w*.3,knee,l/2],[-w*.3,knee,l/2]],wall)
    g.face(barn?[[-w*.3,knee,l/2],[w*.3,knee,l/2],[0,h+b.rise,l/2]]:[[-w/2,h,l/2],[w/2,h,l/2],[0,h+b.rise,l/2]],wall)
    if(lod>1)continue
    const p=g.at(0,0,l/2),dw=Math.min(barn?3.8:5,w*.5),dh=Math.min(h-.3,barn?3.4:4.4)
    p.box(0,dh/2,.06,dw,dh,.08,barn?wall:surface('#c8c9c4',K.metal))
    for(const k of [-1,1])p.box(k*dw/2,dh/2,.12,.14,dh,.06,trim)
    p.box(0,dh,.12,dw+.14,.16,.06,trim)
    if(barn){for(const k of [-1,1])p.tube([-k*dw/2,.1,.13],[k*dw/2,dh,.13],.05,trim,4);p.box(0,h+b.rise*.3,.05,1.3,1.5,.08,trim);p.box(0,h+b.rise*.3,.1,1.05,1.25,.06,'#3d342c')}
  }
  if(barn&&lod<2){for(const k of l>16?[-.25,.25]:[0]){q.box(0,h+b.rise+.35,k*l,.9,.8,.9,wall);q.cyl(0,h+b.rise+1.05,k*l,.85,.6,metal('#4c4a48'),4,.05)}
    for(const s of [-1,1])for(let k=-l/2+2;k<l/2-1.4;k+=3){const g=q.at(s*w/2,0,k,s*Math.PI/2);g.box(0,h*.55,.02,.85,.75,.05,trim);g.box(0,h*.55,.05,.65,.55,.04,'#39424a')}}
}
// One light on a pole over the yard, a silo or two beside the barn, and trees against the wind from the northwest.
export function yards(world,blocked){
  const out=[],free=(p,r)=>!blocked(world,p,r)&&!out.some(o=>distance(o,p)<r+2.5)&&![...world.streets.near(p,24)].some(s=>{
    const t=clamp(((p.x-s.a.x)*(s.b.x-s.a.x)+(p.z-s.a.z)*(s.b.z-s.a.z))/s.len**2);return Math.hypot(p.x-s.a.x-t*(s.b.x-s.a.x),p.z-s.a.z-t*(s.b.z-s.a.z))<s.width/2+r+3})
  for(const farm of world.farms||[]){
    const {house,barn}=farm,r=random('yard'+Math.round(barn.x)+','+Math.round(barn.z)),mid=house?{x:(house.x+barn.x)/2,z:(house.z+barn.z)/2}:forward(barn,barn.yaw,barn.long/2+7)
    for(let k=0;k<8;k++){const p=forward(mid,k*.8,k*2.2);if(free(p,.6)){out.push({...p,type:'yardlight',yaw:r()*6.28});break}}
    if(barn.kind==='barn'&&r()<.62)for(let n=r()<.35?2:1,k=0;k<6&&n;k++){
      const p=forward(barn,barn.yaw,(k%2?-1:1)*(barn.long/2-2-3*(k>>1)),(k&2?-1:1)*(barn.wide/2+4.6))
      if(free(p,3.6)){out.push({...p,type:'silo',size:.8+r()*.35,yaw:barn.yaw});n--}
    }
    if(house)for(let k=-4;k<=4;k++)for(const [dx,dz] of [[-24-r()*3,k*7],[k*7,-24-r()*3]]){
      const p={x:house.x+dx,z:house.z+dz}
      if(r()<.72&&free(p,1.6))out.push({...p,type:'tree',size:r.range(7,12),yaw:r()*6})
    }
  }
  return out
}

// ---- plants near the player
const near=26,far=96,most=[3600,2600]
export const plants={
  corn:(b,c)=>{for(let k=0;k<2;k++){const f=b.at(k*.5-.25,0,.17-k*.35,k*2.1);f.tube([0,0,0],[0,.8,0],.016,surface(c,K.crop),3,.007,false);for(let i=0;i<6;i++)f.at(0,.17+i*.1,0,i*2.4).face([[0,0,0],[.22,.13,.1],[.52,.06,0],[.22,.16,-.1]],surface(c,K.crop))}},
  // Cut stalks are short and stiff, so they get a material the wind does not move.
  stub:(b,c)=>{for(let k=0;k<5;k++)b.at(k*.19-.38,0,0,k).tube([0,0,0],[.03*(k%3-1),1,.02],.018,surface(c,K.bark),3,.016,false)},
  low:(b,c)=>{for(let i=0;i<7;i++)b.at((i%3-1)*.24,0,(i%2-.5)*.3,i*1.3).face([[-.2,.1,0],[0,.45,.12],[.2,1,0],[-.12,.8,-.1]],surface(c,K.crop))},
  blade:(b,c)=>{for(let i=0;i<9;i++)b.at((i%3-1)*.3,0,(Math.floor(i/3)-1)*.3,i*2).face([[-.05,0,0],[.05,0,0],[.09,1,.06]],surface(c,K.crop))}
}
// From afar a crop is a hedge of its own height, darker below.
const hedge=(b,c)=>{for(let i=0;i<3;i++)b.at(0,0,0,i*Math.PI/3).face([[-1.7,0,0],[1.7,0,0],[1.6,1,0],[-1.5,.92,0]],surface(c,K.crop))}
export class Crops{
  constructor(view){this.view=view;this.sets=[];this.key=''}
  // Fields in the same state share one shape; there are never many around one spot.
  update(game,p){
    const {world}=this.view,day=yearday(game.ms,game.zoneOffset)
    if(world.yearday!==day){world.yearday=day;if(world.farmland&&this.view.land)this.view.land.userData.centered=false}
    const key=!world.farmland||game.drone?.y>160?'':[Math.round(p.x/4),Math.round(p.z/4),day,world.center?.x,world.center?.z].join()
    if(key===this.key)return
    this.key=key;this.dispose()
    if(!key)return
    const lots=new Map(),add=(f,ring,x,z,n)=>{
      const g=growth(f.crop,day,f.late,world.lat)
      if(!g.shape||ring&&g.high<.5)return
      const k=g.shape+g.color+ring,lot=lots.get(k)||lots.set(k,{g,ring,at:[]}).get(k)
      if(lot.at.length<most[ring])lot.at.push([x,z,g.high*(.88+.22*(hash(n+'c')%97)/97)])
    }
    const X=Math.round(p.x/4)*4,Z=Math.round(p.z/4)*4
    for(let i=-near;i<near;i++)for(let j=-near;j<near;j++)if(i*i+j*j<near*near){const x=X+i+.5,z=Z+j+.5,f=fieldAt(world,x,z);if(f)add(f,0,x,z,x+','+z)}
    for(let x=Math.ceil((X-far)/3)*3;x<X+far;x+=3)for(let z=Math.ceil((Z-far)/3)*3;z<Z+far;z+=3){
      const d=Math.hypot(x-X,z-Z);if(d<near-1||d>far)continue
      const f=fieldAt(world,x,z);if(f)add(f,1,x,z,x+'/'+z)
    }
    const m=new Matrix4()
    for(const {g,ring,at} of lots.values()){
      const b=new Batch();if(ring)hedge(b,g.color);else plants[g.shape](b,g.color)
      const mesh=new InstancedMesh(b.geometry(),this.view.mat,at.length);mesh.frustumCulled=false
      at.forEach(([x,z,s],n)=>{m.makeRotationY((hash(x+':'+z)%63)/10);m.scale({x:1,y:s*(g.shape==='corn'&&!ring?1.05:1),z:1});m.setPosition(x,groundY(world,{x,z}),z);mesh.setMatrixAt(n,m)})
      this.view.scene.add(mesh);this.sets.push(mesh)
    }
  }
  dispose(){for(const m of this.sets){this.view.scene.remove(m);m.geometry.dispose();m.dispose()}this.sets=[]}
}
