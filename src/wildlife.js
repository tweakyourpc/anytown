import {Group,Mesh} from 'three'
import {Batch,surface} from './mesh.js'
import {groundY} from './elevation.js'
import {clamp,distance} from './math.js'
import {ANIMALS} from './animals.js'

// Ambient wildlife, kept deliberately slight: a small pool of birds lives
// near the player (ground, shore and perch spots plus a few crossing
// overhead). Species follow region and season. Anything that comes within
// a species' flush radius bursts away; anything beyond ~340 m of the focus
// is culled and simply stops being tracked.
const TAU=Math.PI*2
// Species data lives in the animal registry (src/animals.js); the live
// subset drives the simulation, prototypes are zoo displays only.
export const SPECIES=ANIMALS.filter(a=>a.status==='live'&&a.wm)
export function speciesFor(world,month){
  const lat=world.lat??40,gulf=!!world.gulf
  return SPECIES.filter(s=>s.wm(lat,gulf)&&s.months.includes(month))
}

function wingGeometry(spec,side,mat){
  const b=new Batch(),f=b.at(0,0,0,side>0?0:Math.PI),s=spec.size,span=spec.wing*s
  const wm=surface(spec.wingCol||spec.body,34)
  const lead=.17*s,trail=-.15*s
  const P=(x,y,z)=>[x,y,side>0?z:-z]
  const rootL=P(0,0,lead),rootT=P(0,0,trail),midL=P(span*.55,.02*s,lead*.5),midT=P(span*.55,.02*s,trail*.8),tip=P(span,0,-trail*.15)
  for(const tri of [[rootL,midL,midT],[rootL,midT,rootT],[midL,tip,midT]]){
    f.face(tri,wm)
    f.face([tri[0],tri[2],tri[1]],wm)
  }
  const mesh=new Mesh(b.geometry(),mat)
  mesh.userData.side=side
  return mesh
}
// Draws a bird body (no separate wings) into a Batch frame. With folded=true
// the bird is posed perched on a stand post with wings tucked — used for zoo
// display models via the 'birdmodel' prop in src/props.js.
export function drawBird(f,spec,folded=false){
  const s=spec.size||1
  const bodyM=surface(spec.body,34),dark=surface('#24221e',34)
  const leg=spec.leg*s,neck=(spec.neck||0)*s,lift=folded?.5*s:0,hy=leg+.1*s+neck+lift
  if(spec.lizard){
    f.ball(0,.045*s,0,.05*s,.032*s,.13*s,bodyM,7,4)
    f.ball(0,.05*s,.13*s,.042*s,.032*s,.05*s,bodyM,6,4)
    f.tube([0,.045*s,-.11*s],[0,.03*s,-.34*s],.02*s,surface(spec.wingCol,34),6,.004)
    return
  }
  f.ball(0,leg+lift,0,.145*s,.125*s,.3*s,bodyM,9,6)
  if(spec.breast)f.ball(0,leg-.01*s+lift,.16*s,.11*s,.1*s,.17*s,surface(spec.breast,34),8,5)
  if(neck>.08*s)f.tube([0,leg+.04*s+lift,.17*s],[0,hy-.04*s,.26*s],.04*s,bodyM,7,.032*s)
  f.ball(0,hy,.28*s,.082*s,.08*s,.095*s,surface(spec.head||spec.body,34),8,5)
  if(spec.crest)f.box(0,hy+.09*s,.22*s,.02,.09*s,.08*s,bodyM)
  const hz=.36*s
  if(spec.spoon)f.box(0,hy-.015*s,hz+spec.beakLen*s*.4,.075*s,.012*s,spec.beakLen*s,surface(spec.beak,34))
  else if(spec.beakLen)f.tube([0,hy-.01*s,hz],[0,hy-.035*s,hz+spec.beakLen*s],.02*s,surface(spec.beak,34),6,.002)
  f.box(0,leg+.045*s+lift,-.32*s,.17*s,.014*s,.24*s,surface(spec.wingCol||spec.body,34))
  if(folded){
    const wm=surface(spec.wingCol||spec.body,34)
    for(const k of [-1,1]){
      const wf=f.at(k*.1*s,leg+lift+.03*s,-.02*s,k>0?.5:Math.PI-.5)
      wf.box(.16*s,0,0,.34*s,.014*s,.2*s,wm)
    }
    f.cyl(0,lift/2,0,.03*s,lift+leg,surface('#6e5136',6),7)
    f.box(0,lift+leg*.4,0,.5*s,.04*s,.07*s,surface('#6e5136',6))
  }
  for(const k of [-1,1]){
    f.cyl(k*.05*s,(leg+lift)/2,.02*s,.008*s,leg+lift,dark,5)
    f.box(k*.05*s,lift+.008*s,.05*s,.05*s,.012*s,.09*s,dark)
    f.ball(k*.062*s,hy+.02*s,.325*s,.013*s,.013*s,.013*s,dark,5,3)
  }
}
function birdGeometries(spec,mat){
  const b=new Batch()
  drawBird(b.at(),spec)
  return {
    body:new Mesh(b.geometry(),mat),
    wingR:wingGeometry(spec,1,mat),
    wingL:wingGeometry(spec,-1,mat),
  }
}

export class Wildlife{
  constructor(scene,mat){
    this.scene=scene;this.mat=mat;this.agents=[];this.geos=new Map();this.t=0;this.next=0
  }
  geometry(spec){
    if(!this.geos.has(spec.id))this.geos.set(spec.id,birdGeometries(spec,this.mat))
    return this.geos.get(spec.id)
  }
  landingSpot(game,spec){
    const focus=game.focus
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
    let {x,z,y,mode}=spot,tx=x,tz=z,ty=y,heading=Math.random()*TAU
    if(spec.fly>0&&Math.random()<.45){
      // Arrive from out of view: start beyond the cull ring, fly to the spot.
      const back=Math.atan2(spot.x-focus.x,spot.z-focus.z)
      x=focus.x+Math.sin(back)*300;z=focus.z+Math.cos(back)*300
      y=24+Math.random()*20;ty=y;tx=spot.x;tz=spot.z;mode='fly'
      heading=Math.atan2(tx-x,tz-z)
    }
    const geo=this.geometry(spec)
    const group=new Group()
    const body=geo.body.clone();group.add(body)
    let wl=null,wr=null
    if(geo.wingL){
      wl=geo.wingL.clone();wr=geo.wingR.clone()
      const sz=spec.size
      wl.position.set(-.05*sz,(spec.leg+spec.neck)*sz+.1*sz,.02*sz)
      wr.position.set(.05*sz,(spec.leg+spec.neck)*sz+.1*sz,.02*sz)
      group.add(wl,wr)
    }
    group.position.set(x,y,z)
    this.scene.add(group)
    return {spec,group,wl,wr,mode,x,y,z,heading,vy:0,timer:2+Math.random()*5,seed:Math.random()*100,
      tx,tz,ty,spot,depart:false,phase:Math.random()*TAU}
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
      this.agents=this.agents.filter(a=>{
        const keep=Math.hypot(a.x-fx,a.z-fz)<340
        if(!keep)this.remove(a)
        return keep
      })
      if(!night){
        let grounded=this.agents.filter(a=>a.mode!=='fly').length
        let flyers=this.agents.filter(a=>a.mode==='fly'||a.mode==='takeoff'||a.mode==='land').length
        const pool=speciesFor(game.world,month)
        let tries=0
        while(grounded+flyers<12&&tries++<3&&pool.length){
          const spec=pool[(Math.random()*pool.length)|0]
          if(spec.habitat==='fly'&&flyers>=3)continue
          if(spec.habitat!=='fly'&&grounded>=9)continue
          const a=this.makeAgent(game,spec)
          if(a){this.agents.push(a);grounded+=a.mode==='fly'?0:1;flyers+=a.mode==='fly'?1:0}
        }
      }
    }
    const focusSpeed=Math.abs(focus.speed||0)
    for(const a of this.agents)this.step(game,a,dt,focusSpeed)
  }
  step(game,a,dt,focusSpeed){
    const focus=game.focus,spec=a.spec
    const distF=Math.hypot(a.x-focus.x,a.z-focus.z)
    const flushR=spec.flush*(1+clamp(focusSpeed/8,0,1.2))
    if(a.mode!=='fly'&&a.mode!=='takeoff'&&a.mode!=='land'&&distF<flushR&&!spec.lizard){
      const away=Math.atan2(a.x-focus.x,a.z-focus.z)
      const spot=this.landingSpot(game,spec)
      a.spot=spot||{x:a.x+Math.sin(away)*150,z:a.z+Math.cos(away)*150,y:groundY(game.world,a),mode:'ground'}
      a.mode='takeoff';a.timer=0;a.depart=false
      a.tx=a.spot.x;a.tz=a.spot.z;a.ty=26+((a.seed*37)%18);a.heading=away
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
      const steerTo=(tx,tz,maxTurn)=>{
        const to=Math.atan2(tx-a.x,tz-a.z)
        let turn=((to-a.heading+Math.PI)%TAU+TAU)%TAU-Math.PI
        a.heading+=clamp(turn,-maxTurn*dt,maxTurn*dt)
      }
      if(a.mode==='takeoff'){
        a.y+=9*dt
        steerTo(a.tx,a.tz,1.6)
        const sp=spec.fly*.8
        a.x+=Math.sin(a.heading)*sp*dt;a.z+=Math.cos(a.heading)*sp*dt
        a.group.position.set(a.x,a.y,a.z)
        a.group.rotation.y=a.heading;a.group.rotation.x=-.18
        this.flap(a,true)
        if(a.y>=a.ty)a.mode='fly'
        return
      }
      if(a.mode==='fly'){
        const d=Math.hypot(a.tx-a.x,a.tz-a.z)
        if(!a.depart&&d<16){a.mode='land';return}
        steerTo(a.tx,a.tz,1.1)
        const sp=spec.fly*(.75+.25*Math.sin(this.t*.9+a.phase))
        a.x+=Math.sin(a.heading)*sp*dt;a.z+=Math.cos(a.heading)*sp*dt
        a.y+=clamp(a.ty-a.y,-2*dt,2*dt)+Math.sin(this.t*.7+a.phase)*.5*dt
        a.group.position.set(a.x,a.y,a.z)
        a.group.rotation.y=a.heading
        a.group.rotation.x=clamp((a.tx-a.x)*Math.sin(a.heading)+(a.tz-a.z)*Math.cos(a.heading),-.05,.12)
        this.flap(a,true)
        return
      }
      // land: final approach to the spot, flare, touch down.
      const spot=a.spot||{x:a.tx,z:a.tz,y:a.ty,mode:'ground'}
      const d=Math.hypot(spot.x-a.x,spot.z-a.z)
      steerTo(spot.x,spot.z,1.8)
      const sp=clamp(d*.75,1.1,spec.fly*.55)
      a.x+=Math.sin(a.heading)*sp*dt;a.z+=Math.cos(a.heading)*sp*dt
      const targetY=spot.y+clamp(d*.32,0,9)
      a.y+=clamp(targetY-a.y,-4.2*dt,2.5*dt)
      a.group.position.set(a.x,a.y,a.z)
      a.group.rotation.y=a.heading
      a.group.rotation.x=.4*clamp(1-d/14,0,1)
      this.flap(a,true,true)
      if(d<1.2&&Math.abs(a.y-spot.y)<.7){
        a.mode=spot.mode;a.y=spot.y;a.timer=6+Math.random()*16
        a.group.rotation.x=0
      }
      return
    }
    // Ground / wade / perch: folded wings, forage hops, occasional peck.
    // When the stay timer ends a flying bird relocates to a new spot nearby
    // or departs out of view entirely; grounded birds simply move on a bit.
    this.flap(a,false)
    a.timer-=dt
    if(a.timer<=0){
      if(spec.fly>0){
        const r=Math.random()
        if(r<.35){
          const away=Math.atan2(a.x-focus.x,a.z-focus.z)
          a.depart=true;a.mode='takeoff';a.timer=0
          a.tx=a.x+Math.sin(away)*430;a.tz=a.z+Math.cos(away)*430;a.ty=28+((a.seed*37)%18);a.heading=away
          return
        }
        if(r<.8){
          const spot=this.landingSpot(game,spec)
          if(spot){
            a.spot=spot;a.depart=false;a.mode='takeoff';a.timer=0
            a.tx=spot.x;a.tz=spot.z;a.ty=26+((a.seed*37)%18)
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
  flap(a,flying,force=false){
    if(!a.wl)return
    if(!flying){
      a.wr.rotation.z=-.12;a.wl.rotation.z=.12
      a.wr.rotation.y=.55;a.wl.rotation.y=-.55
      return
    }
    a.wr.rotation.y=0;a.wl.rotation.y=0
    let f
    if(a.spec.glide&&!force){
      const cyc=((this.t*.22+a.phase)%1+1)%1
      f=cyc<.45?Math.sin(this.t*a.spec.flap*TAU+a.phase)*.75:.34
    }else f=Math.sin(this.t*a.spec.flap*TAU+a.phase)*.85
    a.wr.rotation.z=f;a.wl.rotation.z=-f
  }
}
