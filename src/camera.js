import {groundY,levelOf} from './elevation.js'
import {beside} from './golden-gate.js'
import {besideSkyway} from './skyway.js'
import {models} from './vehicles.js'
import {clamp,forward,lerp,turn,inside} from './math.js'
const modes=['block','street','first']

function obstruction(game,origin,goal){
  const dx=goal.x-origin.x,dy=goal.y-origin.y,dz=goal.z-origin.z
  const span=Math.hypot(dx,dz)
  if(span<.89)return 1
  const step=.39/span
  const near=game.world.solids.near(origin,span+1)
  let stop=1
  // On real hills a neighbour's roof is as high as the ground it stands on.
  const hill=game.world.field&&game.world.relief,here=hill?groundY(game.world,origin):0
  for(const b of near){
    if(b.radius){
      if(b.radius<=.25)continue
      const t=clamp(((b.x-origin.x)*dx+(b.z-origin.z)*dz)/(span*span))
      if(origin.y+dy*t<12 && Math.hypot(b.x-origin.x-dx*t,b.z-origin.z-dz*t)<b.radius+.2)
        stop=Math.min(stop,Math.max(.05,t-(b.radius+.35)/span))
      continue
    }
    const roof=b.height+.17+(hill&&b.x0!=null?groundY(game.world,{x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2})-here:0)
    if(Math.min(origin.y,goal.y)>roof)continue
    for(let t=step;t<=stop;t+=step){
      const x=origin.x+t*dx,z=origin.z+t*dz
      if(x<b.x0||x>b.x1||z<b.z0||z>b.z1||origin.y+dy*t>roof+.01)continue
      if(inside({x,z},b.points)){
        stop=Math.max(.035,t-1.6*step)
        break
      }
    }
  }
  return stop
}

export class CameraRig{
  constructor(heading=Math.PI+.525){
    this.mode='block'
    this.heading=heading
    this.alt=.283
    this.zoom=1
    this.lookUntil=0
    this.previous=null
    this.cut=true
  }
  switch(game,mode){
    if(mode==='drone'){
      if(!game.drone){
        game.fly(true)
        this.ground={mode:this.mode,heading:this.heading,alt:this.alt,zoom:this.zoom}
        // At a famous bridge the first look is up at its towers.
        this.alt=beside(game.world,game.body)||besideSkyway(game.world,game.body)?.06:.59;this.mode=mode;this.phone=!game.walking
        this.cut=true
      }
      return
    }
    if(game.drone){
      game.fly(false)
      Object.assign(this,this.ground)
      this.cut=true
      if(!mode || mode===this.mode)return
    }
    this.mode=mode||'block'
    if(mode==='first')this.heading=game.body.yaw
    this.alt=mode==='first'?.036:mode==='street'?.178:.283
    this.zoom=1
  }
  godsEye(game){
    if(!game.drone)this.switch(game,'drone')
    // Again and again, it goes higher: over the town, over the county, over the state.
    if(game.drone)game.drone.y=game.roams?[315,1500,6000].find(y=>y>game.drone.y+60)||315:315
    this.mode='drone';this.alt=1.42;this.cut=true
  }
  cycle(game){
    if(game.drone){this.phone=!this.phone;return}
    if(game.transit?.train){
      const t=game.transit
      const facingDoor=Math.cos(this.heading-t.stop.yaw)*t.train.side<-.7
      this.trainView(t,facingDoor?'aisle':'doors')
      return
    }
    this.switch(game,modes[(modes.indexOf(this.mode)+1)%modes.length])
  }
  trainView(t,view){
    const side=t.train.side
    // The longer half of the car gives a good view even when using an end door.
    const along=Math.abs(t.x-t.car)<1?t.train.dir:Math.sign(t.car-t.x)
    const angle=view==='doors'?(side===1?Math.PI:0):-along*(Math.PI/2+side*.25)
    this.aim=t.stop.yaw+angle
    this.lookUntil=0
    t.showAisle=false
  }
  orbit(dx,dy,game){
    this.aim=null
    if(game.transit)game.transit.showAisle=false
    const fly=game.jumpseat||game.drone||this.mode==='first'
    this.heading+=dx*(fly?.0041:.0052)
    this.alt=clamp(this.alt+dy*.004,fly?-1.44:.041,1.464)
    this.lookUntil=game.time+(game.vehicle?.85:2.7)
  }
  wheel(amount){
    if(this.mode==='drone'||this.mode==='first'){
      this.zoom=clamp(this.zoom*Math.exp(amount*.001),.37,1.15)
    }else this.zoom=clamp(this.zoom*Math.exp(amount*.001),.216,3.38)
  }
  frame(game,dt,reduced=false){
    const eye=game.jumpseat?.eye
    if(this.seated!==eye){
      this.seated=eye
      this.heading=game.player.yaw
      this.alt=eye ? .12 : .04
      this.cut=true
    }
    if(eye){
      this.heading=eye.yaw+clamp(turn(eye.yaw,this.heading),-1.2,1.2)
      this.alt=clamp(this.alt,-.54,.72)
      const target={...forward(eye,this.heading,Math.cos(this.alt)),y:eye.y-Math.sin(this.alt)}
      return {pos:eye,target,fov:76,focus:eye,hide:true}
    }
    const p=game.focus,car=game.vehicle,fly=!!game.drone
    const ground=game.drone?.base??levelOf(game.world,p)
    const block=this.mode==='block',first=this.mode==='first',riding=!!car?.animal
    const aspect=window.innerWidth/window.innerHeight
    if(game.transit?.train&&this.aim!=null){
      const angle=turn(this.heading,this.aim)
      this.heading+=angle*(reduced?1:1-Math.exp(-dt*4.5))
      if(reduced||Math.abs(angle)<.005)this.aim=null
    }else this.aim=null
    if(game.transit&&game.time>=this.lookUntil){
      const t=game.transit
      const slope=t.stairs&&(t.d<8||t.d>13&&t.d<25)
      const angle=Math.cos(this.heading-t.stop.yaw)
      const target=slope?(angle>0?.314:.239)*angle:t.train&&!t.seated?.116:.033
      this.alt=lerp(this.alt,target,1-Math.exp(-dt*4))
    }
    if(car && !fly && game.time>=this.lookUntil && (Math.abs(car.speed)>.45||first)){
      this.heading+=turn(this.heading,p.yaw)*(1-Math.exp(-dt*(first?10:game.profile.driving==='Classic'?2.99:6.1)))
    }
    const h=this.heading
    const up=p.lift||0
    let fov, pos, target,hide=first
    if(fly || first){
      const baseY=fly?p.y:up+(car?(riding?2.22:car.boat?models[car.type].size[2]>5?3.4:models[car.type].paddle?1.12:2.05:car.type==='combine'?2.89:car.type==='tractor'?2.06:1.22):game.player.crouch?1.19:1.71)
      pos={...forward(p,p.yaw,car && !fly?.37:0),y:baseY}
      target={...forward(pos,h,Math.cos(this.alt)*4),y:pos.y-4*Math.sin(this.alt)}
      fov=(fly?61:game.transit?.train?78:68)*this.zoom
    }else{
      const narrow=clamp(1/aspect-.86,0,1)
      const dist=(block?29.36:car?.boat?models[car.type].size[1]*1.15+4.5:car?10.62:8.39)*this.zoom*(1-.21*narrow)
      const y=(block?lerp(1.273,2.59,clamp(this.zoom)):car?.boat?models[car.type].paddle?1:1.9:car?1.369:1.22)
      target={x:p.x,z:p.z,y:y+up}
      pos={...forward(p,h,-dist*Math.cos(this.alt)),y:y+up+dist*Math.sin(this.alt)}
      fov=block?36+14*narrow:44+8*narrow
      const origin={x:p.x,y:(car?1.57:1.45)+up,z:p.z}
      const t=obstruction(game,origin,pos)
      if(t<1){
        pos={x:lerp(origin.x,pos.x,t),y:lerp(origin.y,pos.y,t),z:lerp(origin.z,pos.z,t)}
        target={...forward(origin,h,1.25),y:origin.y-.21}
        fov=clamp(43+(1-t)*24,43,67)
        hide=t*dist<1.4
      }
    }
    pos.y+=ground;target.y+=ground
    // On a hillside the ground behind or between can be higher than the view.
    if(game.world.field&&game.world.relief&&!fly&&!first&&!game.transit)for(let i=1;i<=6;i++){
      const t=i/6,x=lerp(target.x,pos.x,t),z=lerp(target.z,pos.z,t),y=groundY(game.world,{x,z})+.5*t+.2
      if(lerp(target.y,pos.y,t)<y)pos.y=target.y+(y-target.y)/t
    }
    const cam={pos,target,fov,focus:{x:p.x,z:p.z},hide}
    if(this.previous && !this.cut && !reduced && !first && !fly && !hide){
      const damp=1-Math.exp(-dt*(car?16:15))
      for(const k of ['pos','target'])for(const axis of ['x','y','z'])cam[k][axis]=lerp(this.previous[k][axis],cam[k][axis],damp)
      cam.fov=lerp(this.previous.fov,fov,damp)
    }
    this.previous=cam;this.cut=false
    return cam
  }
}
