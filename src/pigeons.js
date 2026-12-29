import {InstancedMesh,Matrix4,Quaternion,Euler,Vector3} from 'three'
import {Batch,surface} from './mesh.js'
import {TAU,clamp,distance,forward,lerp,mod,polygonDistance,random,turn} from './math.js'
import {levelOf} from './elevation.js'
import {walkHeight} from './roads.js'
import {hasSubway} from './subway.js'
import {blocked,onRoad} from './world.js'

// New York's pigeons. They live here all year. Flocks peck and strut on the
// sidewalks, edge away from anyone walking up, then burst into the air and
// settle again down the block. Stand still and they lose interest in you.
const reach=105,drop=135,mostFlocks=13,most=150
const pick=(list,r)=>list[Math.min(list.length-1,Math.floor(r*list.length))]

// Places along one street where a flock can land, the same on every visit.
// About half have birds to begin with; the others have size 0.
function spots(world,s){
  const out=[]
  if(!s.sidewalk||s.bridge||s.graded||s.len<16)return out
  for(const side of [-1,1])for(let t=9;t<s.len-8;t+=15){
    const at=forward(s.a,s.yaw,t,side*(s.width/2+1.08)),r=random('pigeons'+Math.round(at.x/3)+','+Math.round(at.z/3))
    const home=r()<.4,size=r()<.13?1+Math.floor(r()*2):4+Math.floor(r()**1.5*11)
    if(!blocked(world,at,.45))out.push({x:at.x,z:at.z,yaw:s.yaw,key:Math.round(at.x)+','+Math.round(at.z),size:home?size:0})
  }
  return out
}
const walls=(world,p)=>{
  for(const b of world.solids.near(p,.7))if(!b.radius&&b.points&&p.x>b.x0-.7&&p.x<b.x1+.7&&p.z>b.z0-.7&&p.z<b.z1+.7){
    const hit=polygonDistance(p,b.points)
    if(hit.inside||hit.d<.7)return true
  }
  return false
}
// How far a bird can fly from `a` towards `yaw` before meeting a building.
function clearRun(world,a,yaw,far){
  for(let d=3;d<far;d+=3)if(walls(world,forward(a,yaw,d)))return d-3
  return far
}

export class Flocks {
  constructor(rand=Math.random){
    this.rand=rand;this.flocks=[];this.seen=new WeakMap();this.used=new Set();this.next=0;this.t=0
    this.onBurst=null
  }
  sites(world,focus){
    const out=[]
    for(const s of new Set(world.streets.near(focus,reach))){
      if(!this.seen.has(s))this.seen.set(s,spots(world,s))
      out.push(...this.seen.get(s))
    }
    return out.map(p=>({p,d:distance(p,focus)})).filter(x=>x.d<reach).sort((a,b)=>a.d-b.d)
  }
  birds(){return this.flocks.flatMap(f=>f.birds)}
  floor(world,p){return levelOf(world,p)+Math.max(0,walkHeight(world,p))}
  // A free patch of sidewalk within the flock's few metres.
  patch(world,site){
    for(let i=0;i<7;i++){
      const p=forward(site,site.yaw,(this.rand()-.5)*6.6,(this.rand()-.5)*1.35)
      if(!blocked(world,p,.17)&&!onRoad(world,p,.05))return p
    }
    return {x:site.x,z:site.z}
  }
  add(world,site,night){
    const n=Math.max(1,Math.round(site.size*(night?.3:1))),flock={site,home:site.key,birds:[],calm:50+this.rand()*110}
    for(let i=0;i<n;i++){
      const p=this.patch(world,site),r=this.rand()
      flock.birds.push({...p,y:this.floor(world,p),heading:this.rand()*TAU,pitch:0,roll:0,mode:'stand',timer:this.rand()*2.5,
        tx:p.x,tz:p.z,walk:this.rand()*9,pace:0,peck:0,look:0,flap:0,phase:this.rand()*TAU,size:1.18+this.rand()*.16,
        coat:r<.42?0:r<.7?1:r<.84?2:r<.93?3:4})
    }
    this.flocks.push(flock);this.used.add(site.key)
  }
  // Choose where a scared flock goes: a free sidewalk down the block with open
  // air on the way, or, failing that, along the street and out of sight.
  scatter(game,flock,from,quiet=false){
    const {world,focus}=game,start=flock.site,taken=new Set(this.flocks.map(f=>f.site.key))
    const away=Math.atan2(start.x-from.x,start.z-from.z),good=[]
    for(const {p} of this.sites(world,start)){
      const d=distance(start,p),yaw=Math.atan2(p.x-start.x,p.z-start.z)
      if(d<24||d>85||taken.has(p.key)||this.flocks.some(f=>f!==flock&&distance(f.site,p)<8)||distance(p,from)<22||Math.cos(yaw-away)<(quiet?-1:.05))continue
      if(clearRun(world,start,yaw,d)<d)continue
      good.push(p)
      if(good.length>8)break
    }
    let to=pick(good,this.rand()),gone=false
    if(!to){
      let best=-1
      for(let i=0;i<16;i++){
        const yaw=away+i*TAU/16,run=clearRun(world,start,yaw,130),score=run*(1.15+Math.cos(yaw-away))
        if(score>best){best=score;to={...forward(start,yaw,run),yaw,key:'gone',size:0}}
      }
      gone=true
    }
    this.used.add(to.key)
    flock.site=to;flock.gone=gone;flock.calm=60+this.rand()*120
    for(const b of flock.birds){
      const p=gone?{x:to.x+(this.rand()-.5)*4,z:to.z+(this.rand()-.5)*4}:this.patch(world,to)
      const d=distance(b,p),lift=gone?20+this.rand()*9:3.6+Math.min(6,d*.08)+this.rand()*2.4,side=(this.rand()-.5)*2.4
      const yaw=Math.atan2(p.x-b.x,p.z-b.z),end=gone?levelOf(world,b)+lift+4:this.floor(world,p)
      b.mode='wait';b.timer=(quiet?this.rand()*1.6:distance(b,from)*.045+this.rand()*.22)
      b.path=[{x:b.x,y:b.y,z:b.z},{...forward(b,yaw,d*.13,side),y:b.y+lift},{...forward(b,yaw,d*.74,-side),y:end+(gone?0:lift*.85)},{...p,y:end}]
      b.time=d/9.4+1.5+this.rand()*.4;b.u=0
    }
    if(!quiet)this.onBurst?.(flock.birds.length,distance(start,focus))
  }
  // Loud noises send up every flock in earshot.
  startle(game,p,r){
    for(const f of [...this.flocks])if(!this.airborne(f)&&distance(f.site,p)<r)this.scatter(game,f,p)
  }
  airborne(f){return f.birds.some(b=>b.mode==='wait'||b.mode==='fly')}
  update(game,dt){
    const {world,focus}=game
    if(!hasSubway(world)||world.falls){this.flocks=[];return}
    const jumped=this.id!==world.id||distance(this.last||focus,focus)>70
    if(jumped){this.flocks=[];this.used.clear();this.next=0}
    this.id=world.id;this.last={x:focus.x,z:focus.z}
    this.t+=dt
    if(this.t>=this.next){
      this.next=this.t+1.1
      const hour=mod((game.ms+(game.zoneOffset||0))/3600000,24),night=hour<5.5||hour>21
      this.flocks=this.flocks.filter(f=>f.birds.length&&distance(f.birds[0],focus)<drop)
      const near=this.sites(world,focus),live=new Set(near.map(x=>x.p.key))
      for(const key of this.used)if(!live.has(key))this.used.delete(key)
      let total=this.flocks.reduce((n,f)=>n+f.birds.length,0)
      for(const {p,d} of near){
        if(this.flocks.length>=mostFlocks||total>=most-15)break
        // Later arrivals start far off, where nobody sees them appear.
        if(!p.size||!jumped&&d<72||jumped&&d<5||this.used.has(p.key)||this.flocks.some(f=>distance(f.site,p)<17))continue
        this.add(world,p,night);total+=this.flocks.at(-1).birds.length
      }
    }
    const speed=Math.abs(focus.speed||0),low=!game.drone||(focus.alt??focus.y??9)<5
    const scare=low?speed<.3?1.05:Math.min(12,2.3+speed*.62):0
    const people=(game.people||[]).filter(p=>distance(p,focus)<60)
    for(const f of this.flocks){
      if(!this.airborne(f)){
        if(speed>=.3&&f.birds.some(b=>distance(b,focus)<scare))this.scatter(game,f,focus)
        else if((f.calm-=dt)<0)this.scatter(game,f,forward(f.site,this.rand()*TAU,3),true)
      }
      const by=people.filter(p=>distance(p,f.site)<7)
      for(const b of f.birds)b.mode==='wait'||b.mode==='fly'?this.fly(f,b,dt):this.ground(game,f,b,dt,scare,by)
      if(f.gone&&!f.birds.some(b=>b.mode!=='gone'))f.birds=[]
    }
  }
  fly(f,b,dt){
    if(b.mode==='wait'){
      b.timer-=dt;b.pace=0;b.peck=0
      if(b.timer>0)return
      b.mode='fly'
    }
    b.u=Math.min(1,b.u+dt/b.time)
    // Quick off the ground, slow to touch down.
    const u=b.u,s=u-Math.sin(u*TAU)*.055,k=1-s,[p,q,r,e]=b.path
    const at=c=>k*k*k*p[c]+3*k*k*s*q[c]+3*k*s*s*r[c]+s*s*s*e[c]
    const by=c=>k*k*(q[c]-p[c])+2*k*s*(r[c]-q[c])+s*s*(e[c]-r[c])
    b.x=at('x');b.y=at('y');b.z=at('z')
    const vx=by('x'),vy=by('y'),vz=by('z'),flat=Math.hypot(vx,vz)
    if(flat>.05)b.heading+=clamp(turn(b.heading,Math.atan2(vx,vz)),-9*dt,9*dt)
    const flare=clamp((u-.86)/.12)
    b.pitch=lerp(clamp(-Math.atan2(vy,flat)*.6,-.85,.3),-.7,flare)
    b.roll=Math.sin(this.t*3+b.phase)*.16*(1-flare)
    // Hard beats going up and landing, wings held in a V on the way down.
    const glide=clamp((u-.52)/.08)*(1-clamp((u-.8)/.06))
    b.flap=lerp(.25+Math.sin(this.t*TAU*8.4+b.phase)*1.15,.42+Math.sin(this.t*5+b.phase)*.06,glide)
    if(b.u>=1){
      if(f.gone){b.mode='gone';return}
      Object.assign(b,{mode:'stand',timer:.4+this.rand()*1.6,pitch:0,roll:0,tx:b.x,tz:b.z,pace:0})
    }
  }
  ground(game,f,b,dt,scare,people){
    const {world,focus}=game,d=distance(b,focus)
    b.timer-=dt
    let threat=d<(scare>1.1?scare+2.4:scare)?focus:null
    for(const p of people)if(distance(p,b)<.95)threat=p
    if(threat&&b.mode!=='shy'){
      // Walk off sideways or straight away, whichever is open.
      const away=Math.atan2(b.x-threat.x,b.z-threat.z)
      for(const a of [0,.7,-.7,1.4,-1.4]){
        const p=forward(b,away+a+(this.rand()-.5)*.4,1+this.rand()*.9)
        if(blocked(world,p,.17)||onRoad(world,p,-.1))continue
        Object.assign(b,{mode:'shy',tx:p.x,tz:p.z,timer:.8+this.rand()*.5});break
      }
    }
    if(b.timer<=0){
      const r=this.rand()
      if(b.mode!=='strut'&&r<.52){
        const p=this.patch(world,f.site)
        Object.assign(b,{mode:'strut',tx:p.x,tz:p.z,timer:5,speed:.34+this.rand()*.26})
      }else if(r<.86)Object.assign(b,{mode:'peck',timer:1.4+this.rand()*3.2})
      else if(r<.95)Object.assign(b,{mode:'stand',timer:.8+this.rand()*2.2})
      else Object.assign(b,{mode:'court',timer:2.2+this.rand()*2,spin:this.rand()<.5?-1:1})
    }
    let want=0
    if(b.mode==='strut'||b.mode==='shy'){
      const gap=Math.hypot(b.tx-b.x,b.tz-b.z)
      if(gap<.07)b.timer=Math.min(b.timer,b.mode==='shy'?0:.05)
      else{
        const off=turn(b.heading,Math.atan2(b.tx-b.x,b.tz-b.z))
        b.heading+=clamp(off,-6*dt,6*dt)
        want=(b.mode==='shy'?.95:b.speed)*clamp(1.2-Math.abs(off))*clamp(gap/.12,.3,1)
      }
    }else if(b.mode==='court'){b.heading+=b.spin*3.1*dt;want=.2}
    b.pace+=(want-b.pace)*Math.min(1,dt*9)
    if(b.pace>.02){
      const p=forward(b,b.heading,b.pace*dt)
      if(blocked(world,p,.12))b.timer=0
      else{b.x=p.x;b.z=p.z;b.walk+=b.pace*dt/.115}
      // Leave each other a little room.
      for(const o of f.birds){
        if(o===b||o.mode==='fly')continue
        const gap=distance(o,b)
        if(gap<.24&&gap>.001){b.x+=(b.x-o.x)/gap*dt*.35;b.z+=(b.z-o.z)/gap*dt*.35}
      }
      b.y+=clamp(this.floor(world,b)-b.y,-1.6*dt,1.6*dt)
    }
    const dip=b.mode==='peck'?Math.max(0,Math.sin(this.t*7.3+b.phase))**.6*clamp(b.timer*3):0
    b.peck+=(dip-b.peck)*Math.min(1,dt*18)
    b.look=b.mode==='stand'?Math.sin(Math.floor(this.t*1.6+b.phase)*2.4)*.8:b.look*.9
  }
}

// Plumage: body, breast, wing, bars, head.
const coats=[
  ['#8c94a0','#777d8c','#a7aeb7','#2b2e35','#4c5462'],
  ['#747b87','#636978','#6a717d','#33373f','#434a57'],
  ['#454a54','#3d404b','#3e434c','#24262b','#33373f'],
  ['#dedcd6','#c9c6c3','#d4d2cd','#8a8f98','#e4e2dc'],
  ['#9a6a55','#83574a','#b08a76','#74432f','#7c4f42'],
]
const neck=.18,neckZ=.082,hip=.088
function parts([body,breast,wing,bar,head]){
  const pale='#b9bfc6',make=draw=>{const b=new Batch();draw(b.at());return b.geometry()},m=c=>surface(c,0)
  const trunk=f=>{
    f.ball(0,.152,.04,.058,.064,.078,m(breast),10,7)
    f.ball(0,.15,-.045,.052,.05,.105,m(body),10,7)
    f.box(0,.146,-.165,.056,.012,.1,m(body));f.box(0,.146,-.225,.06,.012,.026,m(bar))
  }
  return {
    stand:make(f=>{
      trunk(f)
      for(const s of [-1,1]){
        f.ball(s*.045,.16,-.035,.022,.043,.108,m(wing),9,6)
        f.tube([s*.038,.158,-.1],[s*.018,.152,-.21],.017,m(bar),6,.004)
        for(const [z,h] of [[-.05,.034],[-.088,.031]])f.ball(s*.058,.151,z,.0135,h,.0085,m(bar),6,5)
      }
    }),
    air:make(trunk),
    // Origin at the base of the neck.
    head:make(f=>{
      f.ball(0,.004,.004,.043,.046,.044,m('#4f7a63'),9,6)
      f.ball(0,.036,.016,.032,.036,.032,m('#75587f'),9,6)
      f.ball(0,.073,.03,.0265,.028,.033,m(head),9,7)
      f.tube([0,.07,.058],[0,.06,.089],.0088,m('#35343a'),6,.003)
      f.ball(0,.076,.061,.0095,.0065,.0085,m('#e8e4de'),6,4)
      for(const s of [-1,1]){
        f.ball(s*.0235,.079,.039,.0065,.0075,.0075,m('#e2752a'),6,4)
        f.ball(s*.0275,.079,.04,.0038,.004,.004,m('#0d0d0f'),5,3)
      }
    }),
    ...Object.fromEntries([-1,1].map(s=>[s>0?'right':'left',make(f=>{
      const quad=(pts,up,down)=>{
        // The underside lies a little lower: both sides of a face are drawn, and they would flicker.
        const p=pts.map(([x,y,z])=>[s*x,y,z]),q=pts.map(([x,y,z])=>[s*x,y-.004,z])
        f.face(s>0?p.reverse():p,m(up));f.face(s>0?q:q.reverse(),m(down))
      }
      quad([[0,0,-.075],[.125,.006,-.085],[.13,.008,.062],[0,0,.055]],wing,pale)
      quad([[.125,.006,-.085],[.31,.012,-.075],[.27,.012,.02],[.13,.008,.062]],body,pale)
      quad([[0,-.001,-.1],[.125,.005,-.112],[.125,.006,-.085],[0,0,-.075]],bar,bar)
      quad([[.125,.005,-.112],[.32,.011,-.098],[.31,.012,-.075],[.125,.006,-.085]],bar,bar)
    })])),
  }
}
export class Pigeons {
  constructor(scene,mat,audio){
    this.scene=scene;this.mat=mat;this.sim=new Flocks();this.audio=audio;this.nextCoo=3
    this.sim.onBurst=(n,d)=>audio?.wings(Math.min(1,n/7),clamp(1.15-d/38))
  }
  build(){
    const mesh=(geo,n)=>{
      const m=new InstancedMesh(geo,this.mat,n)
      m.frustumCulled=false;m.count=0;m.visible=false
      this.scene.add(m)
      return m
    }
    this.coats=coats.map(c=>Object.fromEntries(Object.entries(parts(c)).map(([k,g])=>[k,mesh(g,most)])))
    const b=new Batch(),f=b.at(),pink=surface('#b4524c',0)
    f.tube([0,0,0],[0,-.078,.006],.0062,pink,5);f.box(0,-.083,.014,.03,.007,.05,pink)
    this.legs=mesh(b.geometry(),most*2)
    this.meshes=[this.legs,...this.coats.flatMap(c=>Object.values(c))]
  }
  startle(game,p,r=24){this.sim.startle(game,p,r)}
  update(game,reduced=false){
    const dt=clamp(game.time-(this.time??game.time),0,.1)
    this.time=game.time
    this.sim.update(game,dt)
    const birds=this.sim.birds()
    if(!birds.length&&!this.meshes)return
    if(!this.meshes)this.build()
    for(const m of this.meshes)m.count=0
    const root=this.m1??=new Matrix4(),part=this.m2??=new Matrix4(),out=this.m3??=new Matrix4()
    const at=this.v??=new Vector3(),size=this.s??=new Vector3(),spin=this.q??=new Quaternion(),e=this.e??=new Euler(0,0,0,'YXZ'),one=this.one??=new Vector3(1,1,1)
    const put=(m,x,y,z,rx,ry,rz)=>{
      part.compose(at.set(x,y,z),spin.setFromEuler(e.set(rx,ry,rz)),one)
      m.setMatrixAt(m.count++,out.multiplyMatrices(root,part))
    }
    for(const b of birds.slice(0,most)){
      if(b.mode==='gone')continue
      const c=this.coats[b.coat],air=b.mode==='fly',peck=b.peck
      root.compose(at.set(b.x,b.y,b.z),spin.setFromEuler(e.set(0,b.heading,0)),size.setScalar(b.size))
      const pitch=air?b.pitch:peck*.62
      // The head stays put while the body walks under it, then jerks forward.
      const f=mod(b.walk,1),bob=reduced||air?0:(f<.27?lerp(-1,1,f/.27):lerp(1,-1,(f-.27)/.73))*.021*clamp(b.pace/.25)
      const cy=Math.cos(pitch),sy=Math.sin(pitch),dy=neck-hip
      put(air?c.air:c.stand,0,hip-hip*cy,-hip*sy,pitch,0,b.roll)
      put(c.head,0,hip+dy*cy-neckZ*sy-peck*.012,dy*sy+neckZ*cy+bob,air?pitch*.3:peck*1.75,b.look,0)
      if(air){
        const wy=.172-hip,x=.03
        put(c.right,x,hip+wy*cy,wy*sy,pitch,0,b.flap+b.roll);put(c.left,-x,hip+wy*cy,wy*sy,pitch,0,-b.flap+b.roll)
      }
      const swing=Math.sin(b.walk*Math.PI)*.62*clamp(b.pace/.2)
      for(const s of [-1,1])put(this.legs,s*.026,hip+(air?.02:0),air?-.03:0,air?1.25:swing*s,0,0)
    }
    for(const m of this.meshes){m.visible=m.count>0;if(m.count)m.instanceMatrix.needsUpdate=true}
    if(game.time>this.nextCoo){
      this.nextCoo=game.time+5+Math.random()*9
      const near=Math.min(...birds.filter(b=>b.mode!=='fly').map(b=>distance(b,game.focus)))
      if(near<13&&!game.vehicle&&!game.transit)this.audio?.coo(clamp(1.1-near/14))
    }
  }
}
