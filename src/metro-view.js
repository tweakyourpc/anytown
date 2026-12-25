import {
  Color,DoubleSide,Group,Mesh,PerspectiveCamera,Quaternion,Scene,ShaderMaterial,Vector2,Vector3
} from 'three'
import {Batch} from './mesh.js'

import {personMesh} from './people.js'
import {MetroSigns} from './metro-signs.js'
import {drawEntrance,drawStation,drawTunnel,tunnelLength} from './metro-station.js'
import {drawCar,drawDoors,setLivery} from './metro-train.js'
import {drawSubwayHall,drawSubwayWell} from './subway-station.js'
import {cars,platformY,platformHalf,railCenter,stationCoords,tracks,waiting,nearEdge,farEdge} from './metro.js'
import vertexShader from './metro.vert'
import fragmentShader from './metro.frag'

const up=new Vector3(0,1,0)
function assembly(view,draw){
  const batch=new Batch(),clear=new Batch()
  draw(batch.at(),clear.at(),view.atlas)
  const group=new Group()
  group.add(batch.mesh(view.solid))
  if(clear.indices.length)group.add(clear.mesh(view.glass))
  return group
}
function passenger(view,parent,x,z,yaw,id,seated=false){
  const p={id:'commuter'+id,phase:id*3.68,seated}
  const mesh=personMesh(p,view.solid,false)
  mesh.rotation.y=yaw
  mesh.position.set(x,platformY+.018,z)
  parent.add(mesh)
  view.people.push(mesh)
}

function trainGroup(view,s){
  const group=new Group()
  // Bound the three cars separately. In the aisle both end walls are solid.
  const coaches=cars.map(x=>{
    const coach=assembly(view,(a,b,c)=>drawCar(a,b,c,s,x))
    coach.position.y=platformY
    group.add(coach)
    return coach
  })
  const leaves=[]
  for(const k of [-1,1])for(const hand of [-1,1]){
    const leaf=assembly(view,(a,b,c)=>drawDoors(a,b,c,k,hand))
    leaf.position.y=platformY
    group.add(leaf)
    if(k===s)leaves.push({leaf,hand})
  }
  for(const [i,x] of cars.entries()){
    for(const [j,dx] of [-3.68,2.34,7.94].entries()){
      const side=(i+j)%2?-1:1
      passenger(view,group,x+dx,side*1.035,side>0?Math.PI:0,19+i*4+j+s*17,true)
    }
  }
  group.position.z=-railCenter(s)
  view.scene.add(group)
  return {group,leaves,coaches}
}

export class MetroView{
  constructor(grain,style){
    this.style=style
    this.eye=new PerspectiveCamera()
    this.scene=new Scene()
    this.atlas=new MetroSigns(style)
    const uniforms=this.uniforms={
      signs:{value:this.atlas.texture},grain:{value:grain},
      accent:{value:new Color('#1f5c4a')},daylight:{value:1},clock:{value:0},blink:{value:0},
      curve:{value:0},stationX:{value:0},motion:{value:0},
      trainX:{value:new Vector2(100,100)}
    }
    const opts={vertexShader,fragmentShader,uniforms,side:DoubleSide}
    this.solid=new ShaderMaterial(opts)
    this.glass=new ShaderMaterial({...opts,transparent:true,depthWrite:false})
    this.hall=new Group()
    this.entrance=assembly(this,style==='nyc'?drawSubwayWell:drawEntrance)
    this.scene.add(this.entrance,this.hall)
    this.people=[]
    this.seatHeight=0
    this.lastTime=0
    this.rotation=new Quaternion()
  }
  buildTrains(){
    setLivery(this.style)
    this.hall.add(assembly(this,this.style==='nyc'?drawSubwayHall:drawStation))
    this.trains=tracks.map(s=>trainGroup(this,s))
    for(const [i,x] of waiting.entries()){
      passenger(this,this.hall,x,-(i%2?farEdge-2.25:nearEdge+2.14),i%2?Math.PI+.43:.27,i+1)
    }
    const b=new Batch()
    drawTunnel(b.at())
    const geometry=b.geometry()
    this.tubes=[]
    for(let i=0;i<24;i++){
      const part=new Mesh(geometry,this.solid)
      this.scene.add(part);this.tubes.push(part)
    }
  }
  tunnels(t,offset){
    // Only draw the modules in sight. Match the length of each bore to the
    // actual track segment, with a station at each end and no seam on arrival.
    let used=0
    const place=(x,side,width=12)=>{
      if(Math.abs(x)>104||used>=this.tubes.length)return
      const mesh=this.tubes[used++]
      mesh.position.set(x,platformY,-railCenter(side))
      mesh.scale.x=width/tunnelLength+.001
      mesh.visible=true
    }
    if(t?.run){
      const {segment,metres}=t.run
      const length=segment.length-2*platformHalf
      const count=Math.round(length/tunnelLength),width=length/count
      const start=Math.max(0,Math.floor((metres-platformHalf-104)/width))
      for(let k=start;k<Math.min(start+19,count);k++)
        place(t.train.dir*(platformHalf+(k+.5)*width-metres),t.train.side,width)
    }else if(t){
      for(const side of tracks)for(const end of tracks)for(let i=0;i<6;i++)
        place(offset+end*(platformHalf+(i+.5)*tunnelLength),side)
    }
    for(let i=used;i<this.tubes.length;i++)this.tubes[i].visible=false
  }
  render(r,eye,station,game,underground,daylight,reduced){
    const t=game.transit,cam=this.eye,u=this.uniforms
    const run=t?.run
    const approach=run&&run.metres>run.segment.length*.5
    const offset=run?t.train.dir*((approach?run.segment.length:0)-run.metres):0
    this.entrance.position.x=this.hall.position.x=offset
    this.entrance.visible=Math.abs(offset)<144
    this.hall.visible=!!t&&this.entrance.visible
    u.daylight.value=daylight
    u.clock.value=game.time
    u.stationX.value=offset
    u.motion.value=(t?.train?.speed||0)/26
    u.curve.value=run?.curve||0
    u.blink.value=!reduced&&t?.trains.some(a=>a.phase==='approach'||a.phase==='closing')?1:0
    const shown=approach?run.to:station
    // Paint colours are stored as they look, without conversion.
    if(shown.accent)u.accent.value.set(shown.accent).convertLinearToSRGB()
    this.atlas.update(shown,t?.trains||[],t?.train,game.world.metro)
    if(t&&t.d>3&&!this.trains)this.buildTrains()
    if(this.trains){
      for(const [i,{group,leaves,coaches}] of this.trains.entries()){
        const train=t?.trains[i]
        group.visible=!!train&&train.phase!=='waiting'&&(!run||train===t.train||!approach&&this.hall.visible)
        if(!group.visible){u.trainX.value.setComponent(i,150);continue}
        for(const [j,coach] of coaches.entries())coach.visible=train!==t.train||t.car===cars[j]
        group.position.x=train.x+(train===t.train?0:offset)
        const open=train.open
        for(const {leaf,hand} of leaves)leaf.position.x=hand*.83*open*open*(3-2*open)
        u.trainX.value.setComponent(i,group.position.x)
      }
      this.tunnels(t,offset)
      if(t)for(const p of this.people)if(p.parent.visible)p.userData.pose(game.time)
    }
    // Use the outdoor projection and depth buffer at the stair opening. The
    // indoor camera stays relative to the car, even as its map heading turns.
    cam.copy(eye)
    const local=t||stationCoords(station,eye.position)
    cam.position.set(local.x,eye.position.y,-local.d)
    cam.quaternion.premultiply(this.rotation.setFromAxisAngle(up,Math.PI-station.yaw))
    const elapsed=Math.max(0,game.time-this.lastTime)
    this.lastTime=game.time
    const seated=t?.seated?1:0
    this.seatHeight=t?.train?this.seatHeight+(seated-this.seatHeight)*(reduced?1:1-Math.exp(-elapsed*8)):0
    if(this.seatHeight){
      cam.position.y-=this.seatHeight*.437
      cam.position.z-=t.train.side*this.seatHeight*.455
    }
    const motion=reduced?0:u.motion.value
    if(motion){
      cam.position.y+=.009*motion*Math.sin(game.time*8)
      cam.rotateZ(.0038*motion*Math.sin(game.time*2.1)+run.curve*.035)
    }
    cam.updateMatrixWorld()
    const auto=r.autoClear
    r.autoClear=underground
    r.render(this.scene,cam)
    r.autoClear=auto
  }
  dispose(){
    const geometry=new Set()
    this.scene.traverse(o=>{
      if(o.geometry)geometry.add(o.geometry)
      o.skeleton?.dispose()
    })
    for(const g of geometry)g.dispose()
    this.solid.dispose()
    this.glass.dispose()
    this.atlas.texture.dispose()
  }
}
