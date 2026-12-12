import {levelOf} from './elevation.js'
import {clamp,forward,lerp,turn,inside} from './math.js'
import {rearView} from './instruments.js'
const modes=['block','street','first']

function obstruction(game,origin,goal){
  const dx=goal.x-origin.x,dy=goal.y-origin.y,dz=goal.z-origin.z
  const span=Math.hypot(dx,dz)
  if(span<.89)return 1
  const step=.39/span
  const near=game.world.solids.near(origin,span+1)
  let stop=1
  for(const b of near){
    if(b.radius){
      if(b.radius<=.25)continue
      const t=clamp(((b.x-origin.x)*dx+(b.z-origin.z)*dz)/(span*span))
      if(origin.y+dy*t<12 && Math.hypot(b.x-origin.x-dx*t,b.z-origin.z-dz*t)<b.radius+.2)
        stop=Math.min(stop,Math.max(.05,t-(b.radius+.35)/span))
      continue
    }
    if(Math.min(origin.y,goal.y)>b.height+.17)continue
    for(let t=step;t<=stop;t+=step){
      const x=origin.x+t*dx,z=origin.z+t*dz
      if(x<b.x0||x>b.x1||z<b.z0||z>b.z1||origin.y+dy*t>b.height+.18)continue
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
        this.alt=.59;this.mode=mode;this.phone=true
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
  cycle(game){
    if(game.drone){this.phone=!this.phone;return}
    this.switch(game,modes[(modes.indexOf(this.mode)+1)%modes.length])
  }
  orbit(dx,dy,game){
    const fly=game.drone||this.mode==='first'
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
    const p=game.focus,car=game.vehicle,fly=!!game.drone
    const ground=levelOf(game.world,p)
    const block=this.mode==='block',first=this.mode==='first',riding=!!car?.animal
    if(rearView(game)){
      const pos={...forward(p,p.yaw,-2.04),y:.96+ground}
      this.previous=null;this.cut=true
      return {pos,target:{...forward(pos,p.yaw,-5),y:ground-.43},focus:{x:p.x,z:p.z},fov:74,hide:true}
    }
    const aspect=window.innerWidth/window.innerHeight
    if(car && !fly && game.time>=this.lookUntil && (Math.abs(car.speed)>.45||first)){
      this.heading+=turn(this.heading,p.yaw)*(1-Math.exp(-dt*(first?10:game.profile.driving==='Classic'?2.99:6.1)))
    }
    const h=this.heading+(game.buzz>0?.017*game.buzz*Math.sin(game.time*1.11):0)
    const up=p.lift||0
    let fov, pos, target,hide=first
    if(fly || first){
      const baseY=fly?p.y:up+(car?(riding?2.22:car.type==='combine'?2.89:car.type==='tractor'?2.06:1.22):game.player.crouch?1.19:1.71)
      pos={...forward(p,p.yaw,car && !fly?.37:0),y:baseY}
      target={...forward(pos,h,Math.cos(this.alt)*4),y:pos.y-4*Math.sin(this.alt)}
      fov=(fly?61:68)*this.zoom
    }else{
      const narrow=clamp(1/aspect-.86,0,1)
      const dist=(block?29.36:car?10.62:8.39)*this.zoom*(1-.21*narrow)
      const y=(block?lerp(1.273,2.59,clamp(this.zoom)):car?1.369:1.22)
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
