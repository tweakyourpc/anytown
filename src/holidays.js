import {Batch,K,surface} from './mesh.js'
import {clamp,distance,forward,random,TAU} from './math.js'
import {sidesOf,frontage} from './frontage.js'
import {groundY} from './elevation.js'

const day=86400000
// Cumulative setup and removal dates around Dec 1. One draw per household,
// independent of the world RNG, current camera and the order tiles are loaded.
function quantile(p,table){
  let prev=0,start=table[0][1]
  for(const [end,date] of table){
    if(p<end)return Math.ceil(start+(date-start)*(p-prev)/(end-prev))
    start=date;prev=end
  }
  return start
}
const up=[[0,-46],[.07,-31],[.51,-4],[.70,-1],[.88,0],[1,22]]
const down=[[0,25],[.12,30],[.26,31],[.47,34],[.57,35],[.92,61],[1,68]]
const autumn=[[0,-69],[.24,-62],[.65,-55],[1,-32]]
export function seasonDay(ms,offset){
  const d=new Date(ms+offset)
  const year=d.getUTCFullYear()-(d.getUTCMonth()<2?1:0)
  return Math.floor((ms+offset-Date.UTC(year,11,1))/day)
}
export function displayFor(seed,t){
  if(t< -69||t>68)return null
  const spooky=t<=-31
  const r=random(seed+(spooky?'/october':'/winter'))
  if(r()>=(spooky?.68:.64))return null
  if(t<quantile(r(),spooky?autumn:up)||!spooky&&t>=quantile(r(),down))return null
  const size=r()
  return {spooky,level:size<.42?1:size<.74?2:size<.95?3:4,
    multicolor:r()<.46,off:r()<.12?30:r.range(21.65,25.1)}
}

const colors=['#fc302c','#ffe37e','#51ef72','#4f9aff','#ff7845']
function decorate(f,b,w,state){
  const {spooky,level,multicolor,off}=state
  const r=random(b.seed+'/lights'),x=b.plan?.entry||0
  const roof=b.height-b.rise-.18,porch=b.role==='house'
  const palette=spooky?['#ff7d0d','#bb40ff']:multicolor?colors:[r.pick(['#ffde94','#ffedc6','#d5f2ff'])]
  const bulb=(u,y,z,i)=>f.panel(u,y,z,.106,.13,surface(palette[i%palette.length],K.bulb,off))
  const line=(u,y,z,len,drop=0)=>{
    const n=Math.ceil(len/.274)
    for(let i=0;i<=n;i++)bulb(u+len*i/n,y-Math.sin(i*Math.PI/n)*drop,z,i)
  }
  if(spooky){
    for(let i=0;i<level;i++){
      const p=f.at(x+(i%2?1:-1)*(1.23+i*.25),porch?.39:0,porch?2.63:1.61+i*.22)
      p.ball(0,.26,0,.31,.267,.29,'#ef731b',9,5,false)
      p.cyl(0,.55,0,.045,.135,'#51703b',5)
      if(level>1){
        for(const s of [-1,1])p.face([[s*.16,.3,.265],[s*.055,.3,.296],[s*.087,.39,.261]],surface('#ffbe25',K.bulb,off))
        p.panel(0,.18,.288,.19,.044,surface('#ffa623',K.bulb,off))
      }
    }
    if(level>=3)line(-w/2,roof,.47,w,.1)
    return
  }
  const canopy=porch?2.04:b.plan?1.34:.3
  const height=porch?2.76:2.31
  for(let i=0;i<14;i++){
    const a=TAU*i/14
    f.ball(x+.246*Math.cos(a),1.63+.246*Math.sin(a),.182,.096,.092,.084,i%2?'#175733':'#287144',5,3,false)
  }
  for(const s of [-1,1])f.box(x+s*.082,1.42,.272,.157,.105,.05,'#cb2333')
  line(x-1.06,height,canopy,2.12,.11)
  if(level<2)return
  line(-w/2+.06,roof,.48,w-.12,.085)
  if(level<3)return
  for(const s of [-1,1]){
    const post=x+s*.97
    for(let i=0;i<10;i++)bulb(post,.31+i*.194,canopy,i)
    line(s*w*.36-.89,1.99,.23,1.78,.095)
  }
  if(level<4)return
  // A spiral of bulbs on a lawn tree, beside the entry and clear of the drive.
  const side=(b.plan?.offset||0)<0?1:-1
  const tree=f.at(side*w*.32,0,3.64)
  tree.cyl(0,1.11,0,.89,2.14,'#0e533d',9,.04)
  for(let k=0;k<7;k++){
    const width=.85-k*.11
    for(let i=0;i<=10;i++){
      const a=(i/10-.5)*Math.PI
      tree.panel(Math.sin(a)*width,.23+k*.27,Math.cos(a)*width+.05,.121,.133,surface(colors[(i+k)%5],K.bulb,off))
    }
  }
  for(let i=0;i<5;i++){
    const a=i*TAU/5
    tree.face([[0,2.18,.02],[Math.sin(a)*.268,2.29+Math.cos(a)*.268,.02],
      [Math.sin(a+.62)*.132,2.29+Math.cos(a+.62)*.132,.02]],surface('#ffe785',K.bulb,off))
  }
}

// Rebuild one small local batch on date or neighbourhood changes. Daylight
// and household timers run in the shader without flushing the district cache.
export function seasonalMesh(game,t,material){
  const {world,focus}=game
  if(t< -69||t>68||world.country&&!/United States/.test(world.country))return
  const batch=new Batch()
  for(const b of world.solids.near(focus,96)){
    if((b.kind!==1&&b.role!=='house')||distance(focus,b)>96)continue
    const state=displayFor(b.seed,t)
    if(!state)continue
    let s
    if(b.role==='house')s={...forward(b,b.yaw,b.d/2),yaw:b.yaw,w:b.w}
    else{
      const walls=sidesOf(b.points)
      s=walls[b.plan?.door]
      if(!s){
        const road=frontage(world,b)
        if(!road)continue
        s=walls.filter(p=>p.w>3).sort((a,b)=>distance(a,road)-distance(b,road))[0]
      }
    }
    if(!s||s.w<3)continue
    decorate(batch.at(s.x,groundY(world,b),s.z,s.yaw),b,clamp(s.w,3,28),state)
  }
  if(batch.indices.length)return batch.mesh(material)
}
