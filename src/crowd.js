import {Euler,InstancedMesh,Matrix4,Quaternion,Vector3} from 'three'
import {Batch,K,surface} from './mesh.js'
import {TAU,clamp,distance,forward,lerp,mod,turn} from './math.js'
import {levelOf} from './elevation.js'
import {walkHeight} from './roads.js'
import {blocked,onRoad} from './world.js'
import {gathering} from './new-year.js'

// The people who fill Times Square: visitors looking up, taking pictures, and
// everyone else trying to get past them. Drawn together, so a full plaza
// costs little. They step aside for the player.
const most=190,reach=92
export class Walkers{
  constructor(rand=Math.random){this.rand=rand;this.people=[];this.next=0;this.t=0}
  spot(world,near,far,focus){
    const {lines,street}=world.timesSquare
    for(let i=0;i<14;i++){
      const line=lines[this.rand()<.5?0:1],k=1+Math.floor(this.rand()*(line.length-1)),t=this.rand()
      const p={x:lerp(line[k-1].x,line[k].x,t)+(this.rand()-.5)*50,z:lerp(line[k-1].z,line[k].z,t)+(this.rand()-.5)*50}
      const d=distance(p,focus)
      if(d<near||d>far||street(p)>27||onRoad(world,p,.35)||blocked(world,p,.35))continue
      return p
    }
    return null
  }
  update(game,dt){
    const {world,focus}=game,square=world.timesSquare
    // On New Year's Eve everyone is in the big crowd instead.
    if(!square||square.street(focus)>reach+30||gathering(game)>.12){this.people=[];this.square=null;return}
    this.t+=dt
    const fresh=this.square!==square||distance(this.last,focus)>60
    if(fresh&&this.square!==square)this.people=this.people.filter(p=>!blocked(world,p,.3))
    this.square=square;this.last={x:focus.x,z:focus.z}
    const hour=mod((game.ms+(game.zoneOffset||0))/3600000,24),want=Math.round(most*(hour<2?.6:hour<7?.2:hour<10?.55:1)*(game.rain>.3?.6:1))
    if(this.t>=this.next||fresh){
      this.next=this.t+.4
      this.people=this.people.filter(p=>distance(p,focus)<reach+22)
      for(let i=fresh?want*2:14;i>0&&this.people.length<want;i--){
        const p=this.spot(world,fresh?2.5:46,reach,focus)
        if(!p)continue
        const look=Math.floor(this.rand()*looks.length)
        this.people.push({...p,y:0,floor:null,tick:Math.floor(this.rand()*9),yaw:this.rand()*TAU,face:this.rand()*TAU,look,speed:0,pace:.85+this.rand()*.65,walk:this.rand()*9,size:.92+this.rand()*.14,mode:'stand',timer:this.rand()*12})
      }
    }
    for(const p of this.people)this.step(world,focus,p,dt)
  }
  step(world,focus,p,dt){
    p.timer-=dt
    if(p.timer<=0){
      const strolls=looks[p.look].photo?.35:.8
      if(p.mode==='stand'&&this.rand()<strolls+.15){
        const a=p.yaw+(this.rand()-.5)*2.6,to=forward(p,a,7+this.rand()*20)
        if(this.square.street(to)<27&&!onRoad(world,to,.35)&&!blocked(world,to,.35))Object.assign(p,{mode:'walk',to,timer:30})
        else{p.yaw+=1.3;p.timer=.4}
      }else Object.assign(p,{mode:'stand',timer:4+this.rand()*(looks[p.look].photo?22:9),face:p.yaw+(this.rand()-.5)*2.4})
    }
    let want=0
    if(p.mode==='walk'){
      const d=distance(p,p.to)
      if(d<.5)p.timer=0
      p.face=Math.atan2(p.to.x-p.x,p.to.z-p.z);want=p.pace
    }
    const near=distance(p,focus)
    p.yaw+=clamp(turn(p.yaw,p.face),-3.2*dt,3.2*dt)
    p.speed+=(want-p.speed)*Math.min(1,dt*5)
    let next=forward(p,p.yaw,p.speed*dt)
    if(near<1&&near>.01){const push=(1-near)*3.4*dt;next={x:next.x+(p.x-focus.x)/near*push,z:next.z+(p.z-focus.z)/near*push}}
    if(p.speed>.02||near<1){
      if(blocked(world,next,.28)||onRoad(world,next,.1)){p.speed=0;p.timer=Math.min(p.timer,.1)}
      else{p.x=next.x;p.z=next.z;p.walk+=p.speed*dt/.74}
    }
    if(p.floor===null||++p.tick%9===0)p.floor=levelOf(world,p)+Math.max(.034,walkHeight(world,p))
    p.y=p.y?p.y+clamp(p.floor-p.y,-2*dt,2*dt):p.floor
  }
}
// Coat, trousers, hair, hat, skin. Some hold up a phone, some carry bags.
export const looks=[
  {coat:'#23262e',legs:0,hair:'#27201b',skin:'#d39767'},{coat:'#b23a2f',legs:1,hair:'#725137',skin:'#f0bc92',photo:true},
  {coat:'#3a5a78',legs:0,hair:'#1b1511',skin:'#78432b',bag:'#e9e4d8'},{coat:'#c9b48a',legs:2,hair:'#bd8b56',skin:'#fac694',scarf:'#a8333a'},
  {coat:'#5a6a4a',legs:1,hat:'#2b2d33',hair:'#38231a',skin:'#ae6d49'},{coat:'#e4e2da',legs:0,hair:'#9f552e',skin:'#f0bc92',photo:true,hat:'#c2404a'},
  {coat:'#4a3558',legs:2,hair:'#1b1511',skin:'#924e31',bag:'#d8433b'},{coat:'#d98a2b',legs:0,hat:'#355c7d',hair:'#27201b',skin:'#d49b7a'},
  {coat:'#6b7078',legs:2,hair:'#aba08d',skin:'#d9a074',scarf:'#e0b13c'},{coat:'#1f4d48',legs:1,hair:'#38231a',skin:'#ae6d49',photo:true},
]
export const trousers=['#23272f','#34455f','#4d453d'],hip=.86
export function figure(o){
  const b=new Batch(),f=b.at(),coat=surface(o.coat,K.cloth),skin=surface(o.skin,0),hair=surface(o.hair,K.cloth)
  f.tube([0,.8,0],[0,1.12,0],.165,coat,9,.15);f.tube([0,1.1,0],[0,1.4,-.01],.155,coat,9,.18)
  f.ball(0,1.4,-.01,.205,.085,.12,coat,10,6);f.tube([0,1.42,0],[0,1.53,.01],.052,skin,7)
  f.ball(0,1.62,.015,.088,.118,.102,skin,10,8);f.ball(0,1.655,-.018,.097,.1,.1,hair,10,7);f.ball(0,1.61,.115,.016,.022,.018,skin,5,4)
  if(o.hat){const hat=surface(o.hat,K.cloth);f.ball(0,1.69,0,.104,.082,.112,hat,10,6);f.ball(0,1.785,0,.03,.03,.03,hat,6,5)}
  if(o.scarf)f.ball(0,1.47,.01,.1,.05,.1,surface(o.scarf,K.cloth),9,5)
  for(const s of [-1,1]){
    const shoulder=[s*.2,1.38,-.01]
    if(o.up){f.tube(shoulder,[s*.3,1.66,.03],.05,coat,7);f.tube([s*.3,1.66,.03],[s*.27,1.92,.06],.043,coat,7);f.ball(s*.27,1.97,.06,.036,.05,.034,skin,6,5)}
    else if(o.photo){f.tube(shoulder,[s*.21,1.16,.2],.05,coat,7);f.tube([s*.21,1.16,.2],[s*.07,1.44,.4],.042,coat,7);f.ball(s*.06,1.47,.42,.034,.04,.03,skin,6,5)}
    else{f.tube(shoulder,[s*.25,1.1,-.02],.05,coat,7);f.tube([s*.25,1.1,-.02],[s*.245,.86,.05],.043,coat,7);f.ball(s*.245,.81,.06,.034,.045,.036,skin,6,5)}
  }
  o.extra?.(f)
  if(o.photo){f.box(0,1.5,.44,.15,.085,.012,'#111317');f.panel(0,1.5,.433,.135,.07,surface('#bfe0ff',K.light,1))}
  if(o.bag){f.box(.27,.55,.06,.12,.34,.3,surface(o.bag,0));f.tube([.27,.72,.12],[.25,.8,.07],.008,'#333',4)}
  return b.geometry()
}
export function leg(color){
  const b=new Batch(),f=b.at(),m=surface(color,K.cloth)
  f.tube([0,.02,0],[0,-.42,.008],.082,m,8,.062);f.tube([0,-.4,.008],[0,-.79,0],.062,m,8,.05)
  f.ball(0,-.81,.045,.05,.045,.125,surface('#1d1a19',0),8,5)
  return b.geometry()
}
export class Crowd{
  constructor(scene,mat){this.scene=scene;this.mat=mat;this.sim=new Walkers()}
  update(game,reduced=false){
    const dt=clamp(game.time-(this.time??game.time),0,.1)
    this.time=game.time
    this.sim.update(game,dt)
    const list=this.sim.people
    if(!list.length&&!this.meshes)return
    if(!this.meshes){
      const mesh=(g,n)=>{const m=new InstancedMesh(g,this.mat,n);m.frustumCulled=false;this.scene.add(m);return m}
      this.bodies=looks.map(o=>mesh(figure(o),most));this.legs=trousers.map(c=>mesh(leg(c),most*2))
      this.meshes=[...this.bodies,...this.legs]
      Object.assign(this,{root:new Matrix4(),part:new Matrix4(),out:new Matrix4(),at:new Vector3(),one:new Vector3(1,1,1),size:new Vector3(),spin:new Quaternion(),turn:new Euler(0,0,0,'YXZ')})
    }
    for(const m of this.meshes)m.count=0
    const {root,part,out,at,one,size,spin,turn:e}=this,shades=game.effects?.shades
    const put=(m,x,y,z,rx,ry)=>{part.compose(at.set(x,y,z),spin.setFromEuler(e.set(rx,ry,0)),one);m.setMatrixAt(m.count++,out.multiplyMatrices(root,part))}
    for(const p of list){
      const o=looks[p.look],go=clamp(p.speed/.9),cycle=p.walk*Math.PI
      root.compose(at.set(p.x,p.y,p.z),spin.setFromEuler(e.set(0,p.yaw,0)),size.setScalar(p.size))
      const sway=reduced?0:Math.sin(this.time*.8+p.pace*40)*.05*(1-go)
      put(this.bodies[p.look],0,Math.abs(Math.sin(cycle))*.022*go,0,.03*go,sway+Math.sin(cycle)*.07*go)
      for(const s of [-1,1])put(this.legs[o.legs],s*.088,hip,0,Math.sin(cycle)*s*.46*go,0)
      if(shades&&distance(p,game.focus)<34)shades.push({pos:[p.x,0,p.z],yaw:p.yaw,w:.88,d:1.1,amount:.85})
    }
    for(const m of this.meshes){m.visible=m.count>0;if(m.count)m.instanceMatrix.needsUpdate=true}
  }
}
