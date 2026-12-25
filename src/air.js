import {Matrix4,Vector2,Vector3,WebGLRenderTarget} from 'three'
import {clamp} from './math.js'
import airFrag from './air.frag'

const ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
// Smallest sun height used for shadows, about four degrees.
const lowest=.07

// How direct the sun is and how golden. Below the horizon the key light fades
// into soft sky light instead of casting shadows from under the ground; the
// moon takes over at the altitude where the renderer switches to it.
export function sunCharacter(alt){
  const sun=alt>-5.25
  const gate=sun?ramp(-2,4,alt):ramp(-5.25,-10,alt)
  return {sun,gate,golden:sun?ramp(24,5,alt)*gate:0}
}
export function lowerSun(dir){
  dir.y=Math.max(lowest,dir.y)
  return dir.normalize()
}
// Colour and strength of the haze a sunbeam lights up. Ground fog has cloud
// cover of its own, but it is what makes a beam visible.
export function beam(alt,golden,day,gate,{cloud,fog},tint){
  tint.set(1,.93,.8).lerp(new Vector3(1,.82,.562),golden).lerp(new Vector3(1,.56,.29),ramp(6,0,alt)*golden)
  return (.05+.38*golden+.22*clamp(fog*2))*(1-.93*clamp(cloud-.65*fog))*gate*day
}
// Move an orthographic light in whole texels, so shadow edges keep their
// raster while the player moves. From Strada's snapShadow.
export function snapShadow(camera,size){
  const step=(camera.right-camera.left)/size
  const m=camera.matrixWorldInverse.elements
  camera.translateX(m[12]-Math.round(m[12]/step)*step)
  camera.translateY(m[13]-Math.round(m[13]/step)*step)
  camera.updateMatrixWorld()
}

const target=()=>new WebGLRenderTarget(1,1,{depthBuffer:false})
export class Air{
  constructor(quad,shader){
    this.now=target();this.before=target()
    const value=value=>({value})
    this.uniforms={depthImage:value(null),previousAir:value(null),shadowTex:shader.shadowTex,
      viewToLight:value(new Matrix4()),worldFlow:value(new Matrix4()),lightView:value(new Vector3()),
      px:value(new Vector2()),viewExtent:value(new Vector2()),viewShift:value(new Vector2()),
      nearPlane:value(.1),farPlane:value(1600),phase:value(0),carry:value(0),shafts:value(0)}
    this.shader=shader
    this.oldVP=new Matrix4();this.vp=new Matrix4();this.inverse=new Matrix4();this.oldEye=new Vector3()
    this.pass=quad(airFrag,this.uniforms)
    this.tick=0
  }
  configure(high){
    this.scale=high?2:2.6
    this.pass.material.defines={PROBES:high?10:8,STEPS:high?18:14}
    this.pass.material.needsUpdate=true
  }
  resize(width,height){
    const w=Math.max(2,Math.ceil(width/this.scale)),h=Math.max(2,Math.ceil(height/this.scale))
    this.now.setSize(w,h);this.before.setSize(w,h)
    this.uniforms.px.value.set(1/width,1/height)
    this.valid=false
  }
  render(r,eye,depth,shafts,blank){
    const u=this.uniforms,p=eye.projectionMatrix.elements
    u.depthImage.value=depth
    u.nearPlane.value=eye.near;u.farPlane.value=eye.far
    u.viewExtent.value.set(1/p[0],1/p[5]);u.viewShift.value.set(p[8],p[9])
    u.lightView.value.copy(this.shader.lightDir.value).transformDirection(eye.matrixWorldInverse)
    u.viewToLight.value.multiplyMatrices(this.shader.shadeMatrix.value,eye.matrixWorld)
    u.shafts.value=shafts
    this.vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
    u.worldFlow.value.multiplyMatrices(this.oldVP,this.inverse.copy(this.vp).invert())
    // A cut or a portal has no useful history.
    u.carry.value=this.valid&&this.oldEye.distanceTo(eye.position)<4?.798:0
    u.phase.value=this.tick++%32
    u.previousAir.value=this.before.texture
    r.setRenderTarget(this.now)
    r.render(this.pass,blank)
    this.oldVP.copy(this.vp);this.oldEye.copy(eye.position);this.valid=true
    ;[this.now,this.before]=[this.before,this.now]
    return this.before.texture
  }
}
