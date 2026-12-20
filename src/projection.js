import {DataTexture,DoubleSide,OrthographicCamera,Scene,ShaderMaterial,WebGLRenderTarget} from 'three'
import {millCreek,paintCreek,width,height} from './mill-creek.js'
import {disposeObject} from './actors.js'
import {BAY,designMesh} from './holodeck.js'
import {clamp,direction,distance} from './math.js'
import vertexShader from './world.vert'
import fragmentShader from './design.frag'

export class Projection{
  constructor(view,atlas){
    this.view=view
    this.uniforms={...view.uniforms,glyphs:{value:atlas.tex},glyphCount:{value:atlas.count},
      projection:{value:3},objectHeight:{value:1}}
    this.mat=new ShaderMaterial({uniforms:this.uniforms,vertexShader,fragmentShader,side:DoubleSide})
  }
  reset(){
    if(this.object)disposeObject(this.object)
    this.object=this.exhibit=null
  }
  display(ex){
    if(ex!==this.exhibit){
      this.reset()
      if(!ex)return
      const obj=designMesh(ex,this.mat,this.view.book)
      obj.position.x+=BAY.x
      obj.position.y+=.036
      obj.position.z+=BAY.z
      this.exhibit=ex
      this.object=obj
      this.view.scene.add(obj)
      this.uniforms.objectHeight.value=obj.userData.dimensions.y
    }
    return this.object
  }
  screen(time){
    const tick=this.view.reduced?0:Math.floor(time*12)
    if(tick===this.tick)return
    const art=this.view.uniforms.screenArt
    if(!art.value){
      this.pixels=millCreek()
      art.value=new DataTexture(new Uint8Array(width*height*4),width,height)
    }
    paintCreek(art.value.image,this.pixels,tick)
    art.value.needsUpdate=true
    this.tick=tick
  }
  update(game,focus){
    const {warehouse,bayLift}=this.view.uniforms
    const post=this.view.output.material.uniforms
    const room=game.world.holodeck
    if(!room){
      warehouse.value.set(0,0,0,0)
      post.blockSize.value=0
      return false
    }
    if(distance(room,focus)<32)this.screen(game.time)
    const t=game.projection,ex=room.exhibit
    const obj=this.display(ex?.drivable?null:ex)
    if(obj){
      obj.visible=t>=0
      const material=t>=3?this.view.mat:this.mat
      if(obj.userData.lastMaterial!==material){
        obj.traverse(c=>{if(c.isMesh)c.material=material})
        obj.userData.lastMaterial=material
      }
      this.uniforms.projection.value=t
    }
    const x=Math.abs(focus.x-room.x),z=focus.z-room.z
    const vehicle=game.holoVehicle
    const shadow=vehicle&&ex?.drivable?clamp(1-distance(room,vehicle)/3):clamp(t)
    warehouse.value.set(room.x,room.z,clamp(-t*3.2),shadow)
    const gate=Math.max(Math.abs(z-BAY.d/2),x-BAY.door/2)
    bayLift.value=BAY.clearance*clamp((10-gate)/5)
    post.blockSize.value=t>=1.8&&t<3?Math.round(4+8*clamp((2.85-t)*1.9)):0
    return x<BAY.w/2&&Math.abs(z)<BAY.d/2
  }
  vantage(ex,aspect){
    const size=ex?this.display(ex).userData.dimensions:{x:2,y:1.7,z:4}
    const span=Math.max(1.3,size.y,(size.x*.72+size.z*.72)/Math.min(1.3,aspect))
    const range=clamp(span*1.15+.46*Math.hypot(size.x,size.z),3.1,16)
    const at={x:BAY.x+range*.7071,z:BAY.z+range*.7071}
    return {...at,yaw:direction(at,BAY),alt:Math.atan2(1.67-size.y*.5,range)}
  }
  preview(canvas,ex,angle){
    const {r,book}=this.view
    const obj=designMesh(ex,this.mat,book)
    const {x,y,z}=obj.userData.dimensions
    const w=canvas.width,h=canvas.height
    this.target??=new WebGLRenderTarget(w,h)
    const half=Math.max(y*.65+Math.hypot(x,z)*.15,Math.hypot(x,z)*.63*h/w)
    const eye=new OrthographicCamera(-half*w/h,half*w/h,half,-half,.01,100)
    eye.position.set(20*Math.sin(angle),y/2+5,20*Math.cos(angle))
    eye.lookAt(0,y/2,0)
    const scene=new Scene(),target=r.getRenderTarget(),prior=this.uniforms.projection.value
    const alpha=r.getClearAlpha()
    scene.add(obj)
    try{
      this.uniforms.projection.value=4
      book.flush(r)
      r.setClearAlpha(0)
      r.setRenderTarget(this.target)
      r.render(scene,eye)
      const data=new Uint8Array(w*h*4)
      r.readRenderTargetPixels(this.target,0,0,w,h,data)
      const ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h)
      for(let i=0;i<h;i++)image.data.set(data.subarray(i*w*4,(i+1)*w*4),(h-i-1)*w*4)
      ctx.putImageData(image,0,0)
    }finally{
      r.setClearAlpha(alpha)
      r.setRenderTarget(target)
      this.uniforms.projection.value=prior
      disposeObject(obj)
    }
  }
}
