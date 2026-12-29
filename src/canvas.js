// Small drawing helpers for the pictures the game paints at start-up.
import {CanvasTexture,RepeatWrapping} from 'three'

export function context(width,height=width,options){
  const el=document.createElement('canvas')
  el.width=width;el.height=height
  return el.getContext('2d',options)
}
export function wrap(ctx){
  const t=new CanvasTexture(ctx.canvas)
  t.wrapS=t.wrapT=RepeatWrapping
  t.anisotropy=4
  return t
}
export function fade(c,x,y,r,col){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,col)
  g.addColorStop(1,'transparent')
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
export function box(c,x,y,w,h,col){
  c.fillStyle=col;c.fillRect(x,y,w,h)
}
