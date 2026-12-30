import {draw,landsAround,weights} from './fauna-life.js'
import {Group,Mesh} from 'three'
import {Batch,lit,surface} from './mesh.js'
import {groundY} from './elevation.js'
import {clamp,distance,hash} from './math.js'
import {standingBird} from './standing-bird.js'
import {BirdCrowd,FlyingBird,flyingGeometry,formation,lookOf} from './flying-bird.js'
import {ANIMALS} from './animals.js'
import {FlyingEagle,PerchedEagle} from './eagle.js'
import {hasSubway} from './subway.js'

// Ambient wildlife, kept deliberately slight: a small pool of birds lives
// near the player (ground, shore and perch spots plus a few crossing
// overhead). Species follow region and season. Anything that comes within
// a species' flush radius bursts away; anything beyond ~340 m of the focus
// is culled and simply stops being tracked.
const TAU=Math.PI*2
// Species data lives in the animal registry (src/animals.js); the live
// subset drives the simulation, prototypes are zoo displays only.
export const SPECIES=ANIMALS.filter(a=>a.status==='live'&&a.wm)
// Which bird comes next follows the numbers of src/fauna.js: many robins, few herons.
const placeOf=w=>({lat:w.lat??40,lon:w.lon??-91.5})
export function speciesFor(world,month){
  const lat=world.lat??40,gulf=!!world.gulf
  // New York's pigeons come in flocks of their own (src/pigeons.js).
  const flocks=hasSubway(world)
  return SPECIES.filter(s=>s.wm(lat,gulf)&&s.months.includes(month)&&!(flocks&&s.id==='pigeon'))
}

// A bird standing, or a lizard. src/flying-bird.js has them in the air.
export function drawBird(f,spec){
  if(!spec.lizard)return standingBird(f,spec)
  const s=spec.size||1,bodyM=surface(spec.body,34)
  f.ball(0,.045*s,0,.05*s,.032*s,.13*s,bodyM,7,4)
  f.ball(0,.05*s,.13*s,.042*s,.032*s,.05*s,bodyM,6,4)
  f.tube([0,.045*s,-.11*s],[0,.03*s,-.34*s],.02*s,surface(spec.wingCol,34),6,.004)
}
function birdGeometries(spec,mat){
  const b=new Batch()
  drawBird(b.at(),spec)
  return {stand:new Mesh(b.geometry(),mat),air:spec.fly>0?flyingGeometry(spec):null}
}

// The highest roof or hilltop between a and b, in metres above the ground at a.
function skyline(world,a,b,wide=5){
  const long=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(long/14)),base=groundY(world,a)
  let top=0
  for(let i=0;i<=n;i++){
    const p={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n},hill=groundY(world,p)-base
    top=Math.max(top,hill)
    for(const q of world.solids?.near(p,wide+7)||[])top=Math.max(top,hill+(q.height||0))
  }
  return top
}
function mothGeometries(mat){
  const bodyM=surface('#cfc4a8',34),wingM=lit('#efe6c8',.55)
  const bb=new Batch(),bf=bb.at()
  bf.tube([0,0,-.09],[0,.012,.1],.022,bodyM,5)
  bf.ball(0,.015,.115,.03,.028,.03,bodyM,6,4)
  const body=new Mesh(bb.geometry(),mat)
  const wing=side=>{
    const b=new Batch(),f=b.at(0,0,0,side>0?0:Math.PI)
    const P=(x,y,z)=>[x,y,side>0?z:-z]
    const rootF=P(0,0,.07),rootB=P(0,0,-.08),tip=P(.26,.01,-.03),mid=P(.15,.015,-.01)
    for(const tri of [[rootF,tip,mid],[rootF,mid,rootB]]){
      f.face(tri,wingM)
      f.face([tri[0],tri[2],tri[1]],wingM)
    }
    return new Mesh(b.geometry(),mat)
  }
  return {body,wl:wing(-1),wr:wing(1)}
}
export class Wildlife{
  constructor(scene,mat){
    this.scene=scene;this.mat=mat;this.agents=[];this.geos=new Map();this.t=0;this.next=0
    this.moths=[];this.mothGeo=null
    this.crossing=null;this.nextCrossing=6;this.crowds=new Map()
  }
  // Moths around lit streetlights on warm nights: lamps within cull range,
  // a deterministic minority of them, nearest first. Nowhere near every lamp.
  lampHead(world,p){
    const yaw=p.yaw||0
    return {x:p.x+Math.sin(yaw)*1.38,y:groundY(world,p)+5.55,z:p.z+Math.cos(yaw)*1.38}
  }
  makeMoth(game,lamp,head){
    if(!this.mothGeo)this.mothGeo=mothGeometries(this.mat)
    const group=new Group()
    group.add(this.mothGeo.body.clone())
    const wl=this.mothGeo.wl.clone(),wr=this.mothGeo.wr.clone()
    wl.position.set(-.02,0,.02);wr.position.set(.02,0,.02)
    group.add(wl,wr)
    group.position.set(head.x,head.y,head.z)
    group.scale.setScalar(1.5)
    this.scene.add(group)
    return {group,wl,wr,head,lamp,world:game.world,seed:Math.random()*100,
      speed:2.2+Math.random()*2.6,r:.35+Math.random()*1.05,phase:Math.random()*TAU}
  }
  stepMoths(){
    for(const m of this.moths){
      const t=this.t*m.speed+m.seed
      m.group.position.set(
        m.head.x+Math.sin(t*1.7+m.phase)*m.r+Math.sin(t*4.3)*.13,
        Math.max(.4,m.head.y+Math.sin(t*2.3+m.seed)*.45+Math.sin(t*7.1)*.08),
        m.head.z+Math.cos(t*1.3+m.phase)*m.r+Math.cos(t*3.7)*.13)
      m.group.rotation.y=t*1.7
      const flap=Math.sin(this.t*46+m.seed*7)*.95
      m.wl.rotation.z=flap;m.wr.rotation.z=-flap
    }
  }
  geometry(spec){
    if(!this.geos.has(spec.id))this.geos.set(spec.id,birdGeometries(spec,this.mat))
    return this.geos.get(spec.id)
  }
  // Trees from the map, and the woods that grow around the player.
  trees(game){return [...(game.world.props||[]),...this.view?.woods?.survey(game.focus,240)||[]].filter(p=>p.type==='tree')}
  // The eagle of the zoo lives on its dead tree.
  residents(game){
    for(const p of game.world.props||[]){
      if(p.type!=='birdmodel'||p.species!=='eagle'||distance(p,game.focus)>200||this.agents.some(a=>a.home===p))continue
      const spec=SPECIES.find(s=>s.id==='eagle'),group=new Group(),stand=new PerchedEagle(this.mat),y=groundY(game.world,p)+1.6
      group.add(stand);group.position.set(p.x,y,p.z);group.rotation.y=p.yaw||0;this.scene.add(group)
      this.agents.push({spec,group,stand,bird:null,mode:'perch',home:p,x:p.x,y,z:p.z,heading:p.yaw||0,seed:3.7,phase:0,timer:1e9})
    }
  }
  landingSpot(game,spec){
    const focus=game.focus
    if(spec.soars){
      // An eagle takes the tallest tree around and sits on top of it.
      const tall=this.trees(game).filter(p=>distance(p,focus)>28&&distance(p,focus)<230&&p.size>7).sort((a,b)=>b.size-a.size).slice(0,6)
      const t=tall[(Math.random()*tall.length)|0]
      return t?{x:t.x,z:t.z,y:(t.y??groundY(game.world,t))+t.size*.955,mode:'perch'}:null
    }
    if(spec.habitat==='perch'){
      const trees=(game.world.props||[]).filter(p=>p.type==='tree'&&distance(p,focus)>25&&distance(p,focus)<260)
      if(trees.length){
        const t=trees[(Math.random()*trees.length)|0]
        return {x:t.x+(Math.random()-.5)*2,z:t.z+(Math.random()-.5)*2,y:groundY(game.world,t)+(t.size||6)*.55,mode:'perch'}
      }
    }
    if(spec.habitat==='water'){
      const pool=(game.world.props||[]).find(p=>p.type==='pool')
      if(pool){
        const x0=pool.legs[0][0],x1=pool.legs.at(-1)[0]
        const x=pool.x+x0+Math.random()*(x1-x0),z=pool.z+(Math.random()<.5?-1:1)*(pool.width/2+.4+Math.random()*1.4)
        return {x,z,y:groundY(game.world,{x,z}),mode:'wade'}
      }
    }
    for(let tries=0;tries<8;tries++){
      const a=Math.random()*TAU,ring=45+Math.random()*165
      const x=focus.x+Math.sin(a)*ring,z=focus.z+Math.cos(a)*ring
      let onRoad=false
      if(game.world.streets)for(const seg of game.world.streets.near({x,z},14)){
        const dx=seg.b.x-seg.a.x,dz=seg.b.z-seg.a.z,l2=dx*dx+dz*dz||1
        const t=clamp(((x-seg.a.x)*dx+(z-seg.a.z)*dz)/l2,0,1)
        if(Math.hypot(x-(seg.a.x+dx*t),z-(seg.a.z+dz*t))<seg.width/2+1.4){onRoad=true;break}
      }
      if(!onRoad)return {x,z,y:groundY(game.world,{x,z}),mode:'ground'}
    }
    return null
  }
  makeAgent(game,spec){
    const focus=game.focus
    const spot=this.landingSpot(game,spec)
    if(!spot)return null
    if(spec.soars)return this.makeEagle(game,spec,spot)
    let {x,z,y,mode}=spot,tx=x,tz=z,ty=y,heading=Math.random()*TAU
    if(spec.fly>0&&Math.random()<.45){
      // Arrive from out of view: start beyond the cull ring, fly to the spot.
      const back=Math.atan2(spot.x-focus.x,spot.z-focus.z)
      x=focus.x+Math.sin(back)*300;z=focus.z+Math.cos(back)*300
      y=ty=this.cruise(game.world,spec,{x,z},spot);tx=spot.x;tz=spot.z;mode='fly'
      heading=Math.atan2(tx-x,tz-z)
    }
    const geo=this.geometry(spec),group=new Group(),stand=geo.stand.clone()
    group.add(stand);group.rotation.order='YXZ'
    let bird=null
    if(geo.air){
      bird=new FlyingBird(spec,geo.air,this.mat)
      bird.position.y=(spec.leg+.112)*spec.size;bird.visible=false
      group.add(bird)
    }
    group.position.set(x,y,z)
    this.scene.add(group)
    return {spec,group,stand,bird,mode,x,y,z,heading,pitch:0,roll:0,timer:2+Math.random()*5,seed:Math.random()*100,
      tx,tz,ty,spot,depart:false,phase:Math.random()*TAU}
  }
  makeEagle(game,spec,spot){
    const focus=game.focus,group=new Group(),stand=new PerchedEagle(this.mat),bird=new FlyingEagle(this.mat),flying=Math.random()<.7,way=Math.random()*TAU
    bird.position.y=.4;group.add(stand,bird);group.rotation.order='YXZ';this.scene.add(group)
    const a={spec,group,stand,bird,mode:'perch',...spot,heading:way,pitch:0,roll:0,timer:12+Math.random()*25,seed:Math.random()*100,tx:spot.x,tz:spot.z,ty:spot.y,spot,depart:false,phase:Math.random()*TAU}
    if(flying){
      a.x=focus.x+Math.sin(way)*200;a.z=focus.z+Math.cos(way)*200;a.mode='fly';this.circle(game,a);a.y=a.ty;a.heading=way+Math.PI
    }
    group.position.set(a.x,a.y,a.z);group.rotation.y=a.heading;this.show(a,flying)
    return a
  }
  // Wide turns on still wings, close enough to be watched.
  circle(game,a){
    const f=game.focus,way=Math.random()*TAU
    a.soar=35+Math.random()*45;a.ring={x:f.x+Math.sin(way)*45,z:f.z+Math.cos(way)*45,r:32+Math.random()*22}
    a.ty=Math.max(groundY(game.world,f)+30+Math.random()*24,skyline(game.world,a.ring,{x:a.ring.x+1,z:a.ring.z},a.ring.r)+groundY(game.world,a.ring)+10)
  }
  remove(a){
    this.scene.remove(a.group)
  }
  update(game,dt){
    this.t+=dt
    const focus=game.focus,{x:fx,z:fz}=focus
    const localMs=(game.ms||Date.now())+(game.zoneOffset||0)
    const month=new Date(localMs).getUTCMonth()
    const hour=((localMs/3600000)%24+24)%24
    const night=hour<6||hour>20
    if(this.t>=this.next){
      this.next=this.t+1
      this.residents(game)
      this.agents=this.agents.filter(a=>{
        const keep=Math.hypot(a.x-fx,a.z-fz)<340
        if(!keep)this.remove(a)
        return keep
      })
      if(!night){
        let grounded=this.agents.filter(a=>a.mode!=='fly').length
        let flyers=this.agents.filter(a=>a.mode==='fly'||a.mode==='takeoff'||a.mode==='land').length
        const pool=speciesFor(game.world,month)
        const shares=pool.length?weights(pool.map(s=>s.id),placeOf(game.world),landsAround(game.world,focus),{month,hour}):[]
        let tries=0
        while(grounded+flyers<12&&tries++<3&&pool.length){
          const spec=draw(pool,shares,Math.random())
          if(!spec)break
          if(spec.soars&&this.agents.some(a=>a.spec===spec&&!a.home))continue
          if(spec.habitat==='fly'&&flyers>=3)continue
          if(spec.habitat!=='fly'&&grounded>=9)continue
          const a=this.makeAgent(game,spec)
          if(a){this.agents.push(a);grounded+=a.mode==='fly'?0:1;flyers+=a.mode==='fly'?1:0}
        }
      }
      const warmNight=night&&month>=4&&month<=9&&(game.world.lat??40)<=42.5
      this.moths=this.moths.filter(m=>{
        const keep=warmNight&&m.world===game.world&&Math.hypot(m.head.x-fx,m.head.z-fz)<190
        if(!keep)this.scene.remove(m.group)
        return keep
      })
      if(warmNight&&this.moths.length<36){
        const lamps=(game.world.props||[])
          .filter(p=>p.type==='lamp'&&distance(p,focus)<140&&(hash(p.x+':'+p.z)%100)<35)
          .sort((a,b)=>distance(a,focus)-distance(b,focus))
        for(const lamp of lamps.slice(0,3)){
          if(this.moths.some(m=>m.lamp===lamp))continue
          const head=this.lampHead(game.world,lamp),count=5+hash(lamp.x+':'+lamp.z)%7
          for(let i=0;i<count;i++)this.moths.push(this.makeMoth(game,lamp,head))
        }
      }
    }
    const focusSpeed=Math.abs(focus.speed||0)
    for(const a of this.agents)this.step(game,a,dt,focusSpeed)
    this.cross(game,month,dt,night)
    this.stepMoths()
  }
  step(game,a,dt,focusSpeed){
    const focus=game.focus,spec=a.spec
    if(a.home){a.stand.watch(this.t,a.seed);return}
    const distF=Math.hypot(a.x-focus.x,a.z-focus.z)
    const flushR=spec.flush*(1+clamp(focusSpeed/8,0,1.2))
    if(a.mode!=='fly'&&a.mode!=='takeoff'&&a.mode!=='land'&&distF<flushR&&!spec.lizard){
      const away=Math.atan2(a.x-focus.x,a.z-focus.z)
      if(spec.soars){a.mode='takeoff';a.timer=0;a.depart=false;a.heading=away;this.circle(game,a);a.tx=a.ring.x;a.tz=a.ring.z;return}
      const spot=this.landingSpot(game,spec)
      a.spot=spot||{x:a.x+Math.sin(away)*150,z:a.z+Math.cos(away)*150,y:groundY(game.world,a),mode:'ground'}
      a.mode='takeoff';a.timer=0;a.depart=false
      a.tx=a.spot.x;a.tz=a.spot.z;a.ty=this.cruise(game.world,spec,a,a.spot);a.heading=away
    }
    if(spec.lizard){
      a.timer-=dt
      if(a.mode==='ground'){
        a.group.rotation.x=0
        if(a.timer<=0){
          a.mode='dash'
          const away=Math.atan2(a.x-focus.x,a.z-focus.z)+(Math.random()-.5)*1.6
          a.tx=a.x+Math.sin(away)*(1.5+Math.random()*2.5);a.tz=a.z+Math.cos(away)*(1.5+Math.random()*2.5)
          a.heading=away;a.timer=.5
        }
      }else if(a.mode==='dash'){
        const d=Math.hypot(a.tx-a.x,a.tz-a.z)
        if(d<.15||a.timer<=0){a.mode='ground';a.timer=1+Math.random()*4}
        else{
          const sp=Math.min(d/.4,3.2)
          a.x+=Math.sin(a.heading)*sp*dt;a.z+=Math.cos(a.heading)*sp*dt
        }
      }
      a.group.position.set(a.x,groundY(game.world,a)+.01,a.z)
      a.group.rotation.y=a.heading
      a.group.rotation.z=Math.sin(this.t*22+a.seed)*.06*(a.mode==='dash'?1:0)
      return
    }
    if(a.mode==='takeoff'||a.mode==='fly'||a.mode==='land'){
      a.timer+=dt
      let sp,climb,brake=0,bank=0
      const steerTo=(tx,tz,most)=>{
        const to=Math.atan2(tx-a.x,tz-a.z),off=((to-a.heading+Math.PI)%TAU+TAU)%TAU-Math.PI
        const turned=clamp(off*2.2,-most,most)
        a.heading+=clamp(turned*dt,-Math.abs(off),Math.abs(off));bank=-turned*.62
      }
      if(a.mode==='takeoff'){
        climb=5.5;sp=spec.fly*.75;brake=clamp(1-a.timer*1.6,0,1)*.6
        steerTo(a.tx,a.tz,1.6)
        if(a.y>=a.ty)a.mode='fly'
      }else if(a.mode==='fly'){
        if(a.soar>0){
          a.soar-=dt
          const on=Math.atan2(a.x-a.ring.x,a.z-a.ring.z)+.6
          a.tx=a.ring.x+Math.sin(on)*a.ring.r;a.tz=a.ring.z+Math.cos(on)*a.ring.r
          if(a.soar<=0){
            const spot=this.landingSpot(game,spec)
            a.depart=!spot;a.spot=spot;a.tx=spot?spot.x:a.x+Math.sin(a.heading)*430;a.tz=spot?spot.z:a.z+Math.cos(a.heading)*430
          }
        }
        const d=a.soar>0?1e3:Math.hypot(a.tx-a.x,a.tz-a.z)
        steerTo(a.tx,a.tz,spec.soars?.6:1.1)
        sp=spec.fly*(.9+.1*Math.sin(this.t*.9+a.phase))
        // Come down on a long slope instead of dropping onto the spot.
        const down=a.depart||!a.spot||a.soar>0?a.ty:Math.min(a.ty,a.spot.y+3+Math.max(0,d-12)*.34)
        climb=clamp((down-a.y)*.8,-4.5,3)
        if(!a.depart&&d<16)a.mode='land'
      }else{
        // Final approach: slow down, legs forward, body up, touch down.
        const spot=a.spot||{x:a.tx,z:a.tz,y:a.ty,mode:'ground'},d=Math.hypot(spot.x-a.x,spot.z-a.z)
        steerTo(spot.x,spot.z,2.6)
        sp=clamp(d*.75,1.1,spec.fly*.6)
        climb=clamp((spot.y+clamp(d*.32,0,9)-a.y)*3,-4.2,2.5);brake=clamp(1-d/9,0,1)
        if(d<1.2&&Math.abs(a.y-spot.y)<.7){
          a.mode=spot.mode;a.y=spot.y;a.timer=6+Math.random()*16;a.pitch=a.roll=0
          a.group.position.set(a.x,a.y,a.z);a.group.rotation.set(0,a.heading,0)
          this.show(a,false)
          return
        }
      }
      a.x+=Math.sin(a.heading)*sp*dt;a.z+=Math.cos(a.heading)*sp*dt;a.y+=climb*dt
      const soft=1-Math.exp(-dt*4)
      a.pitch+=(clamp(-Math.atan2(climb,sp)*.7,-.6,.4)-a.pitch)*soft;a.roll+=(bank-a.roll)*soft
      this.show(a,true)
      const pose=a.bird.fly(this.t,a.phase,{hard:a.mode==='takeoff'||brake>.3,brake,soar:a.soar>0})
      a.group.position.set(a.x,a.y+pose.lift,a.z);a.group.rotation.set(a.pitch+pose.pitch*.5,a.heading,a.roll)
      return
    }
    // Ground / wade / perch: folded wings, forage hops, occasional peck.
    // When the stay timer ends a flying bird relocates to a new spot nearby
    // or departs out of view entirely; grounded birds simply move on a bit.
    this.show(a,false)
    a.timer-=dt
    if(spec.soars){
      a.stand.watch(this.t,a.seed,clamp(1.6-distF/(spec.flush*1.5)))
      if(a.timer<=0){a.mode='takeoff';a.timer=0;a.depart=false;this.circle(game,a);a.tx=a.ring.x;a.tz=a.ring.z}
      return
    }
    if(a.timer<=0){
      if(spec.fly>0){
        const r=Math.random()
        if(r<.35){
          const away=Math.atan2(a.x-focus.x,a.z-focus.z)
          a.depart=true;a.mode='takeoff';a.timer=0
          a.tx=a.x+Math.sin(away)*430;a.tz=a.z+Math.cos(away)*430;a.ty=this.cruise(game.world,spec,a,{x:a.tx,z:a.tz});a.heading=away
          return
        }
        if(r<.8){
          const spot=this.landingSpot(game,spec)
          if(spot){
            a.spot=spot;a.depart=false;a.mode='takeoff';a.timer=0
            a.tx=spot.x;a.tz=spot.z;a.ty=this.cruise(game.world,spec,a,spot)
            a.heading=Math.atan2(spot.x-a.x,spot.z-a.z)
            return
          }
        }
      }
      a.timer=1.5+Math.random()*4
      if(a.mode!=='perch'){
        const ang=Math.random()*TAU,r=.8+Math.random()*3.4
        a.tx=a.x+Math.sin(ang)*r;a.tz=a.z+Math.cos(ang)*r
      }
    }
    const d=Math.hypot(a.tx-a.x,a.tz-a.z)
    if(a.mode!=='perch'&&d>.25&&a.timer>0){
      const to=Math.atan2(a.tx-a.x,a.tz-a.z)
      let turn=((to-a.heading+Math.PI)%TAU+TAU)%TAU-Math.PI
      a.heading+=clamp(turn,-4*dt,4*dt)
      const hop=Math.max(0,Math.sin(this.t*9+a.phase))
      a.x+=Math.sin(a.heading)*.85*dt;a.z+=Math.cos(a.heading)*.85*dt
      a.y=(a.mode==='perch'?a.y:groundY(game.world,a))+(spec.leg===0?0:hop*.02)
    }
    a.group.position.set(a.x,a.mode==='perch'?a.y:groundY(game.world,a)+ (a.mode==='wade'?-.06:0),a.z)
    a.group.rotation.y=a.heading
    a.group.rotation.x=a.mode==='perch'?0:.28*Math.max(0,Math.sin(this.t*1.7+a.phase))*(spec.leg>.2?0:1)
    a.group.rotation.z=Math.sin(this.t*7+a.phase)*.04
  }
  show(a,flying){
    if(a.bird)a.bird.visible=flying
    a.stand.visible=!flying
  }
  // How high this kind of bird crosses from a to b, and always over the roofs between them.
  cruise(world,spec,a,b){
    const low=spec.size<.75?11:spec.size<1?16:22
    return groundY(world,a)+Math.max(low+Math.random()*low*.6,skyline(world,a,b)+4)
  }
  // Every minute or so a flock of one kind crosses the sky.
  cross(game,month,dt,night){
    const focus=game.focus,world=game.world,c=this.crossing
    if(c){
      c.x+=Math.sin(c.heading)*c.speed*dt;c.z+=Math.cos(c.heading)*c.speed*dt;c.left-=c.speed*dt
      const k=Math.cos(c.heading),n=Math.sin(c.heading)
      for(const b of c.birds){
        // Each bird drifts a little in its place, so the flock breathes.
        const drift=c.wide*.22,x=b.at[0]+Math.sin(this.t*.5+b.phase*9)*drift,z=b.at[2]+Math.sin(this.t*.37+b.phase*5)*drift
        Object.assign(b,{x:c.x+k*x+n*z,y:c.y+b.at[1]+Math.sin(this.t*.6+b.phase*7)*drift*.6,z:c.z-n*x+k*z,heading:c.heading,roll:Math.cos(this.t*.5+b.phase*9)*-.1})
      }
      c.crowd.draw(c.birds,this.t)
      if(c.left<0||c.world!==world||Math.hypot(c.x-focus.x,c.z-focus.z)>420){
        for(const m of c.crowd.meshes)this.scene.remove(m)
        this.crossing=null;this.nextCrossing=this.t+25+Math.random()*50
      }
      return
    }
    if(night||this.t<this.nextCrossing)return
    this.nextCrossing=this.t+20
    const pool=speciesFor(world,month).filter(s=>lookOf(s).group),lands=[...landsAround(world,game.focus),'lake']
    const spec=draw(pool,weights(pool.map(s=>s.id),placeOf(world),lands,{month,hour:12}),Math.random())
    if(spec)this.startCrossing(game,spec,month)
  }
  startCrossing(game,spec,month){
    const [few,many,form,height]=lookOf(spec).group,{world,focus}=game,far=260
    // Geese and ducks go south in fall and north in spring. Others go anywhere.
    const way=form!=='V'?null:month>7?0:month>1&&month<5?Math.PI:null
    for(let tries=0;tries<5;tries++){
      const heading=way===null?Math.random()*TAU:way+(Math.random()-.5),side=(Math.random()-.5)*110
      const mid={x:focus.x+Math.cos(heading)*side,z:focus.z-Math.sin(heading)*side}
      const at=d=>({x:mid.x+Math.sin(heading)*d,z:mid.z+Math.cos(heading)*d}),a=at(-far),b=at(far)
      const roofs=skyline(world,a,b,18)
      if(roofs>70)continue
      const wide=spec.size*lookOf(spec).half*2,n=few+Math.floor(Math.random()*(many-few+1))
      if(!this.crowds.has(spec.id))this.crowds.set(spec.id,new BirdCrowd(spec,this.geometry(spec).air,this.mat,many))
      const crowd=this.crowds.get(spec.id)
      this.crossing={world,spec,crowd,heading,wide,...a,y:Math.max(groundY(world,a),groundY(world,mid),groundY(world,b))+Math.max(height*(.85+Math.random()*.3),roofs+8),
        speed:spec.fly*1.05,left:far*2,birds:Array.from({length:n},(_,i)=>({at:formation(form,i,wide,Math.random),phase:Math.random()}))}
      for(const m of crowd.meshes)this.scene.add(m)
      return this.crossing
    }
    return null
  }
}
