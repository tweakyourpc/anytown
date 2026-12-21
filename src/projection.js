import {DataTexture,DoubleSide,OrthographicCamera,Scene,ShaderMaterial,WebGLRenderTarget} from 'three'
import {millCreek,paintCreek,width,height} from './mill-creek.js'
import {animateFans} from './inflatables.js'
import {disposeObject} from './actors.js'
import {BAY,designMesh,monitor} from './foundry.js'
import {clamp,distance} from './math.js'
import vertexShader from './world.vert'
import fragmentShader from './design.frag'

export class Projection{
  constructor(view,atlas){
    this.view=view
    this.uniforms={...view.uniforms,glyphs:{value:atlas.tex},glyphCount:{value:atlas.count},
      projection:{value:3},objectHeight:{value:1}}
    this.mat=new ShaderMaterial({defines:{DESIGN:1},uniforms:this.uniforms,vertexShader,fragmentShader,side:DoubleSide})
  }
  reset(){
    if(this.object)disposeObject(this.object)
    this.object=this.exhibit=null
  }
  display(ex){
    // Wireframe corners need unique vertices. Fan poses address the original indexed mesh.
    const fan=ex?.figure!=null&&ex.stage===3
    if(ex!==this.exhibit||fan!==this.fan){
      this.fan=fan
      this.reset()
      if(!ex)return
      const obj=designMesh(ex,this.mat,this.view.book)
      if(!fan)obj.traverse(c=>{
        if(!c.isMesh||!c.geometry.index)return
        const indexed=c.geometry
        c.geometry=indexed.toNonIndexed()
        indexed.dispose()
      })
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
  screen(time,ex){
    const art=this.view.uniforms.screenArt
    if(ex&&this.previewSku===ex.sku){
      art.value=this.target.texture
      return
    }
    if(!this.creek){
      this.pixels=millCreek()
      this.creek=new DataTexture(new Uint8Array(width*height*4),width,height)
      this.creek.flipY=true
    }
    art.value=this.creek
    const tick=this.view.reduced?0:Math.floor(time*12)
    if(tick===this.tick)return
    paintCreek(this.creek.image,this.pixels,tick)
    this.creek.needsUpdate=true
    this.tick=tick
  }
  update(game,focus){
    const {warehouse,bayLift}=this.view.uniforms
    const post=this.view.output.material.uniforms
    const room=game.world.foundry
    if(!room){
      warehouse.value.set(0,0,0,0)
      post.blockSize.value=0
      return false
    }
    if(distance(room,focus)<32)this.screen(game.time,room.exhibit)
    const t=game.projection,ex=room.exhibit
    const obj=this.display(ex)
    if(obj){
      if(this.fan)animateFans(obj.children[0],0,ex.demo,this.view.reduced)
      obj.rotation.y=ex.angle
      obj.visible=t>=0
      const material=t>=3?this.view.mat:this.mat
      if(obj.userData.lastMaterial!==material){
        obj.traverse(c=>{if(c.isMesh)c.material=material})
        obj.userData.lastMaterial=material
      }
      this.uniforms.projection.value=t
    }
    const x=Math.abs(focus.x-room.x),z=focus.z-room.z
    warehouse.value.set(room.x,room.z,1,clamp(t))
    const gate=Math.max(Math.abs(z-BAY.d/2),x-BAY.door/2)
    bayLift.value=game.atComputer?0:BAY.clearance*clamp((5-gate)/3)
    post.blockSize.value=t>=1.8&&t<3?Math.round(4+8*clamp((2.85-t)*1.9)):0
    return x<BAY.w/2&&Math.abs(z)<BAY.d/2
  }
  // Solve for a single eye and an off-axis lens. Both the screen and the
  // exhibit have fixed world coordinates and known projected centres.
  vantage(ex,w,h){
    const size=ex?this.display(ex).userData.dimensions:{x:2,y:1.7,z:4}
    const narrow=w/h<1.14
    const screenWidth=Math.min(narrow?w*.87:w*.42,narrow?h*.56:h*.81,730)
    const sx=narrow?w/2:w-screenWidth*.575,sy=narrow?h*.708:h*.49
    const spaceX=narrow?w:sx-screenWidth*.57,spaceY=narrow?sy-screenWidth*.46:h
    const tx=spaceX*.5,ty=spaceY*(narrow?.52:.53)
    const a=screenWidth/monitor.w
    const b=Math.min(.39*a,.72*spaceX/Math.hypot(size.x,size.z),.61*spaceY/(size.y+.55))
    const depth=monitor.z*b/(a-b),focal=a*depth
    const x=(a*monitor.x-(sx-tx))/(a-b)
    const y=(a*monitor.y+sy-ty-b*(size.y*.5+.036))/(a-b)
    const pos={x:BAY.x+x,y,z:BAY.z+monitor.z+depth}
    return {pos,target:{...pos,z:pos.z-1},focus:BAY,hide:true,
      fov:2*Math.atan2(h*.5,focal)*180/Math.PI,deck:{x:w/2-tx-b*x,y:h/2-sy+a*(y-monitor.y)}}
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
      this.previewSku=ex.sku
    }finally{
      r.setClearAlpha(alpha)
      r.setRenderTarget(target)
      this.uniforms.projection.value=prior
      disposeObject(obj)
    }
  }
}
