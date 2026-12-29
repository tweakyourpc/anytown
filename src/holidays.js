import {Batch,K,surface} from './mesh.js'
import {clamp,distance,random,TAU} from './math.js'
import {facade,lawn,legend} from './lawns.js'
import {inflatable} from './inflatables.js'
import {groundY} from './elevation.js'
import {american} from './nation.js'
import {shapes} from './engine/shapes/index.js'
import {build} from './engine/shapes/kit.js'

import {displayFor,lightsDay} from './season.js'
export {seasonDay,displayFor} from './season.js'
const colors=['#ff2839','#ffce42','#34ea85','#559aff','#ff7933']
function decorate(f,world,b,w,state,show,far){
  const {spooky,level,multicolor,off}=state
  const r=random(b.seed+'/lights'),x=b.plan?.entry||0
  const roof=b.height-b.rise-.18,porch=b.role==='house'
  const palette=spooky?['#ff7d0d','#bb40ff']:multicolor?colors:[r.pick(['#ffde94','#ffedc6','#d5f2ff'])]
  const dancing=state.sync||show&&level>=3
  const bulb=(u,y,z,i)=>f.panel(u,y,z,.184,.204,surface(palette[i%palette.length],K.festoon,dancing?-off:off))
  const cord='#203b2e'
  const line=(u,y,z,len,drop=0)=>{
    const n=Math.ceil(len/(far?.51:state.legend?.224:.274))
    for(let i=0;i<=n;i++)bulb(u+len*i/n,y-Math.sin(i*Math.PI/n)*drop,z,i)
    if(far)return
    const knot=(t,h)=>[u+len*t,y-drop*Math.sin(t*Math.PI)+h,z-.023]
    for(let i=0;i<5;i++){
      const a=i/5,b=(i+1)/5
      f.face([knot(a,.01),knot(b,.01),knot(b,.028),knot(a,.028)],cord)
    }
  }
  if(spooky){
    for(let i=0;i<level;i++){
      const p=f.at(x+(i%2?1:-1)*(1.23+i*.42),porch?.39:0,porch?2.63:1.61+i*.22)
      // Without a porch they lie on the lawn, which is lower than the floor of the house.
      if(!porch)p.y=groundY(world,p)
      pumpkin(p,i%2?.8:1.1,i%2===0||level>1,off)
    }
    if(level>=3)line(-w/2,roof,.47,w,.1)
    return
  }
  const canopy=porch?2.04:b.plan?1.34:.3
  const height=porch?2.76:2.31
  if(!far)for(let i=0;i<14;i++){
    const a=TAU*i/14
    f.ball(x+.246*Math.cos(a),1.63+.246*Math.sin(a),.182,.096,.092,.084,i%2?'#175733':'#287144',5,3,false)
  }
  if(!far)for(const s of [-1,1])f.box(x+s*.082,1.42,.272,.157,.105,.05,'#cb2333')
  if(!porch||level===1)line(x-1.06,height,canopy,2.12,.11)
  if(level<2)return
  const width=porch?Math.min(w-.4,9):w
  if(porch)line(-width/2,2.83,2.087,width,.094)
  if(!porch||b.height-b.rise>4.2)line(-w/2+.06,roof,.5,w-.12,.085)
  if(!far){
    // Icicle lights along the front eave: short drops with a bulb at the tip.
    const n=Math.floor((w-.2)/.45)
    for(let i=0;i<=n;i++){
      const x=-w/2+.15+i*.45,len=.28+((i*7)%3)*.13
      f.panel(x,roof-.05-len/2,.53,.02,len,'#203b2e')
      bulb(x,roof-.08-len,.53,i)
      if(i%3===0)bulb(x,roof-.08-len*.55,.53,i+2)
    }
  }
  if(porch&&(show||level===4)){
    const n=Math.ceil((w/2+.39)/(far?.48:.256))
    for(const side of [-1,1])for(let i=0;i<n;i++){
      const t=i/n
      bulb(side*(w/2+.39)*(1-t),roof+(b.rise+.16)*t,.584,i)
    }
  }
  if(level<3||far)return
  // Full-roof coverage at high decoration levels: both gable slopes and the ridge.
  if(b.rise>.3)for(const side of [-1,1]){
    const n=Math.ceil((w/2+.39)/.256)
    for(let i=0;i<n;i++){
      const t=i/n
      bulb(side*(w/2+.39)*(1-t),roof+(b.rise+.16)*t,.584,i)
    }
  }
  line(-w*.32,b.height-.08,0,w*.64,.05)
  for(const side of [-1,1]){
    const post=porch?side*(width-.25)/6:x+side*.97
    f.panel(post,1.575,porch?1.824:canopy-.023,.018,2.17,cord)
    for(let i=0;i<10;i++)bulb(post,.55+i*.222,porch?1.852:canopy,i)
    line(side*w*.307-.86,2.5,.23,1.72,.084)
    if(show&&porch){
      f.panel(side*(width-.25)/2,1.624,1.827,.019,2.34,cord)
      for(let i=0;i<=10;i++)bulb(side*(width-.25)/2,.49+i*.228,1.85,i)
      line(side*width*.32-width*.148,1.27,1.86,width*.296,.131)
      if(state.legend)for(let j=0;j<9;j++){
        const x=side*(1.86+j*.286),n=1+j%3
        f.panel(x,2.723-.086*n,2.064,.016,.18*n+.14,cord)
        for(let i=0;i<n;i++)bulb(x,2.608-.174*i,2.088,j+i)
      }
    }
  }
  if(state.legend){
    const y=b.height-b.rise+b.rise*.49
    for(let k=0;k<8;k++){
      const a=k*TAU/8
      for(let j=0;j<5;j++){
        const l=.092+j*.159
        bulb(Math.sin(a)*l,y+Math.cos(a)*l,.136,j)
        if(j===3)for(const side of [-1,1])bulb(Math.sin(a+side*.265)*l,y+Math.cos(a+side*.265)*l,.136,1)
      }
    }
  }
}

// A ribbed pumpkin, carved and lit from inside or plain.
function pumpkin(f,size=1,carved=false,off=0,far=false){
  f=f.at(0,-.03*size,0)
  const n=far?6:10,p=(u,y,z)=>[u*size,y*size,z*size]
  f.ball(0,.26*size,0,.27*size,.245*size,.25*size,'#c9580f',9,5,false)
  for(let i=0;i<n;i++){
    const a=(i+.5)*TAU/n
    f.ball(Math.sin(a)*.165*size,.26*size,Math.cos(a)*.155*size,.145*size,.262*size,.14*size,i%2?'#ef731b':'#e5680f',7,5,false)
  }
  f.tube(p(0,.48,0),p(.03,.58,.01),.036*size,'#51703b',5,.028*size)
  f.tube(p(.03,.58,.01),p(.085,.625,.02),.028*size,'#51703b',5,.022*size)
  if(!carved||far)return
  // Dark cut edges first, the light inside a little in front of them.
  const cut=(points,mat,z,grow)=>{
    const mx=points.reduce((n,q)=>n+q[0],0)/points.length,my=points.reduce((n,q)=>n+q[1],0)/points.length
    f.face(points.map(([a,b])=>p(mx+(a-mx)*grow,my+(b-my)*grow,z-Math.abs(a)*.16)),mat)
  }
  const mouth=[[-.17,.225],[-.1,.15],[-.05,.17],[0,.12],[.05,.17],[.1,.15],[.17,.225]],parts=[[[-.17,.3],[-.05,.3],[-.1,.41]],[[.05,.3],[.17,.3],[.1,.41]],[[-.028,.235],[.028,.235],[0,.285]]]
  for(let i=0;i<6;i++)parts.push([mouth[i],mouth[i+1],[mouth[i+1][0],.222],[mouth[i][0],.222]].filter((q,k,all)=>k<2||Math.abs(q[1]-all[3-k][1])>.004))
  for(const q of parts){cut(q,'#5a2407',.338,1.32);cut(q,surface('#ffd23f',K.bulb,off),.343,1)}
}
// Halloween things for front yards. Finished shapes of the group Halloween join them on the lawns in October.
export const spooks={
  lantern:{title:'Jack-o\'-lantern',draw:(f,far,off=0)=>pumpkin(f,1.25,true,off,far)},
  patch:{title:'Pumpkin patch',draw:(f,far,off=0)=>{
    for(const [x,z,size,turn] of [[-.42,.05,1.1,.3],[.33,.22,.8,-.4],[.12,-.42,1.3,.1],[-.2,.55,.52,.9],[.66,-.15,.6,-.8]])pumpkin(f.at(x,0,z,turn),size,size>1,off,far)
  }},
}
const eerie=[...Object.values(spooks).map(o=>o.draw),...shapes.filter(o=>o.group==='Halloween').map(o=>(f,far)=>build(o.recipe,f,far?2:1))]
function haunt(batch,world,b,s,state,range){
  if(state.level<2||range>74)return
  const {slots}=lawn(world,b,s),r=random(b.seed+'/haunt'),list=[...eerie],far=range>43
  for(const p of slots.slice(0,state.level-1)){
    if(!list.length)break
    list.splice(r.int(0,list.length-1),1)[0](batch.at(p.x,groundY(world,p),p.z,s.yaw+r.range(-.3,.3)),far,state.off)
  }
}

export function lightTree(f,scale,off,far=false){
  for(let k=0;k<3;k++)f.cyl(0,(.72+k*.64)*scale,0,(.919-k*.224)*scale,1.26*scale,k===1?'#1b664a':'#0e533d',far?6:12,.036)
  for(let k=0;k<8;k++){
    const width=(.93-k*.09)*scale,n=far?5:Math.ceil(6+width*8)
    for(let i=0;i<=n;i++){
      const a=(i/n-.5)*Math.PI
      f.panel(Math.sin(a)*width,(.22+k*.281+i/n*.12)*scale,Math.cos(a)*width+.07,.185,.193,surface(colors[(i+k)%5],K.festoon,off))
    }
  }
  for(let i=0;i<10;i++){
    const tip=k=>[Math.sin(k*TAU/10)*(k%2?.13:.267)*scale,(2.617+Math.cos(k*TAU/10)*(k%2?.13:.267))*scale,.04]
    f.face([[0,2.617*scale,.04],tip(i),tip(i+1)],surface('#ffdb59',K.bulb,Math.abs(off)))
  }
}
export function candyCane(f,off){
  const at=i=>i<6?[0,i*.129,0]:[.129*(Math.cos((i-6)*Math.PI/6)-1),.774+.129*Math.sin((i-6)*Math.PI/6),0]
  for(let i=0;i<12;i++)f.tube(at(i),at(i+1),.049,surface(i%2?'#fc2d38':'#fff2dc',K.bulb,off),5,.049,false)
}

function garden(batch,world,b,s,state,show,range){
  const {slots,canes}=lawn(world,b,s)
  const rng=random(b.seed+'/yard-toys'),types=[0,1,2,3,4,5,6,7]
  const far=range>43,tree=state.level===4&&slots.length
  const count=Math.min(slots.length-(tree?1:0),state.legend?4:state.count+Number(show&&state.level>=2))
  if(tree){
    const p=slots[0]
    lightTree(batch.at(p.x,groundY(world,p),p.z,s.yaw),p.r,state.legend?-state.off:state.off,far)
  }
  if(show&&!far)for(const p of canes)candyCane(batch.at(p.x,groundY(world,p),p.z,s.yaw),state.off)
  if(range>74)return
  for(let i=0;i<count;i++){
    const p=slots[i+Number(!!tree)],kind=types.splice(rng.int(0,types.length-1),1)[0]
    const scale=p.r*(kind===7?.91:1.018)
    const spec={...state,delay:state.delay+i*3,leans:state.leans&&i===0}
    const fan=inflatable(batch,{...p,y:groundY(world,p),yaw:s.yaw,scale},kind,spec,b.seed+'/'+i,far)
    if(!far){
      batch.at(p.x,0,p.z).shade(0,0,scale*2.1,scale*1.69,.61)
      if(show)fan.pool=batch.at(p.x,0,p.z).pool(0,0,2.39,colors[(i+1)%5],0)
    }
  }
}

// One local mesh for the whole street. A pressure or weather change updates
// attributes on the existing geometry, independently of the district tiles.
export function seasonalMesh(game,t,material,focus=game.focus){
  const {world}=game,show=lightsDay(t)
  const batch=new Batch()
  if(t>= -69&&t<=68&&american(world)){
    for(const b of world.solids.near(focus,96)){
      if(b.kind!==1&&b.role!=='house')continue
      const range=distance(focus,b)
      if(range>96)continue
      const state=displayFor(b.seed,t)
      if(!state)continue
      const s=facade(world,b)
      if(!s||s.w<3)continue
      if(!state.spooky){
        if(legend(world,b))Object.assign(state,{legend:true,personality:'Neighborhood Legend',level:4,off:30,multicolor:true,sync:true,always:false})
        if(state.count||state.level===4||show&&state.level>=2)garden(batch,world,b,s,state,show,range)
      }
      else haunt(batch,world,b,s,state,range)
      decorate(batch.at(s.x,groundY(world,b),s.z,s.yaw),world,b,clamp(s.w,3,28),state,show,range>62)
    }
  }
  for(const item of world.exhibits||[]){
    const range=distance(focus,item)
    if(range<43)inflatable(batch,item,item.kind,null,item.sku,range>24)
  }
  if(!batch.indices.length)return
  const mesh=batch.mesh(material)
  mesh.userData.fans=batch.fans
  mesh.geometry.boundingSphere.radius+=1
  return mesh
}
