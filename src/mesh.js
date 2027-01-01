import {BufferAttribute, BufferGeometry, Mesh, Vector2, ShapeUtils} from 'three'
import {TAU, clamp} from './math.js'

// Material tags fit in one byte. Buildings, people and vehicles use the same shader.
export const K = Object.freeze({plain:0,brick:1,road:2,stone:3,grass:4,roof:5,wood:6,metal:7,
  paint:8,glass:9,window:10,sign:11,light:12,leaf:13,grain:14,water:15,cloth:16,
  red:17,green:18,headlight:19,tail:20,neon:21,beacon:22,dirt:23,line:24,inside:25,
  bark:26,display:27,shingle:28,crop:29,brake:30,bulb:33,fabric:34,festoon:35,hero:38,amber:39,facade:53,ashlar:54,tiles:55,fur:56,feather:57,hair:58,wash:59,copper:60,litstone:61,turbine:62,panel:63,quartz:64})
export const surface = (color,k=0,p=0)=>({color,k,p})
export const lit = (color,p=1)=>surface(color,K.light,p)
export const metal = color=>surface(color,K.metal)
export const pane = (color='#263844')=>surface(color,K.glass)
const cache=new Map()
function rgb(value){
  if(cache.has(value))return cache.get(value)
  const n=typeof value==='number'?value:parseInt(value.slice(1),16)
  const c=[n>>16&255,n>>8&255,n&255]
  if(cache.size<1024)cache.set(value,c)
  return c
}
export function tint(col,f){
  const [r,g,b]=rgb(col)
  return (Math.min(255,r*f)<<16)|(Math.min(255,g*f)<<8)|Math.min(255,b*f)
}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t]
const norm=a=>mul(a,1/(Math.hypot(...a)||1))
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const quadUV=[[0,0],[1,0],[1,1],[0,1]]

export class Batch {
  constructor(){
    this.pos=[];this.norm=[];this.data=[];this.uv=[];this.style=[];this.indices=[]
    this.glows=[];this.pools=[];this.shades=[]
    this.step=6
  }
  at(x=0,y=0,z=0,yaw=0){ return new Frame(this,x,y,z,yaw) }
  geometry(){
    const g=new BufferGeometry()
    g.setAttribute('position',new BufferAttribute(new Float32Array(this.pos),3))
    g.setAttribute('normal',new BufferAttribute(new Int8Array(this.norm),3,true))
    g.setAttribute('pigment',new BufferAttribute(new Uint8Array(this.data),4,true))
    g.setAttribute('uv',new BufferAttribute(new Float32Array(this.uv),2))
    g.setAttribute('parameter',new BufferAttribute(new Float32Array(this.style),1))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    return g
  }
  mesh(mat){
    const obj=new Mesh(this.geometry(),mat)
    obj.userData={glows:this.glows,pools:this.pools,shades:this.shades}
    return obj
  }
}

class Frame {
  constructor(batch,x,y,z,a){
    this.b=batch;this.x=x;this.y=y;this.z=z;this.a=a
    this.c=Math.cos(a);this.s=Math.sin(a)
  }
  at(x=0,y=0,z=0,a=0){return new Frame(this.b,...this.point(x,y,z),this.a+a)}
  point(x,y,z){return [this.x+this.c*x+this.s*z,this.y+y,this.z+this.c*z-this.s*x]}
  glow(x,y,z,color,size,intensity=.65){
    this.b.glows.push({pos:this.point(x,y,z),color,size,intensity})
  }
  pool(x,z,r,color,f=1){
    const pool={pos:this.point(x,0,z),r,color,f}
    this.b.pools.push(pool)
    return pool
  }
  shade(x,z,w,d,amount=.7){this.b.shades.push({pos:this.point(x,0,z),w,d,yaw:this.a,amount})}

  face(points,mat,uv=quadUV,normals=null){
    const b=this.b, base=b.pos.length/3
    const [r,g,blue]=rgb(mat.color??mat), kind=mat.k||0, p=mat.p||0
    const [a,c,d]=points
    const n=normals?null:norm(cross(sub(c,a),sub(d,a)))
    for(let i=0;i<points.length;i++){
      const [x,y,z]=points[i], [nx,ny,nz]=n||normals[i]
      b.pos.push(this.x+this.c*x+this.s*z,this.y+y,this.z+this.c*z-this.s*x)
      b.norm.push(Math.round(127*(this.c*nx+this.s*nz)),Math.round(127*ny),Math.round(127*(this.c*nz-this.s*nx)))
      b.data.push(r,g,blue,kind)
      b.uv.push(uv[i][0],uv[i][1]);b.style.push(p)
    }
    b.indices.push(base,base+1,base+2)
    if(points.length===4)b.indices.push(base,base+2,base+3)
  }
  panel(x,y,z,w,h,m,uv=quadUV){
    this.face([[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],m,uv)
  }
  flat(x,y,z,w,d,m,uv=quadUV){
    // Real ground also bends across a road where another one joins it.
    if(this.b.step<6&&this.b.conform&&w>this.b.step){
      const n=Math.ceil(w/this.b.step)
      for(let i=0;i<n;i++)this.flat(x+w*((i+.5)/n-.5),y,z,w/n,d,m,uv)
      return
    }
    if(this.b.conform&&d>this.b.step){
      const n=Math.ceil(d/this.b.step)
      for(let i=0;i<n;i++)this.flat(x,y,z+d*((i+.5)/n-.5),w,d/n,m,uv)
      return
    }
    this.face([[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]],m,uv)
  }
  box(x,y,z,w,h,d,m,topOnly=false){
    if(this.b.conform&&d>this.b.step){
      const n=Math.ceil(d/this.b.step)
      for(let i=0;i<n;i++)this.box(x,y,z+d*((i+.5)/n-.5),w,h,d/n,m,topOnly)
      return
    }
    if(w<=0 || d<=0 || h<=0)return
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,n=z-d/2,f=z+d/2
    this.face([[l,b,f],[r,b,f],[r,t,f],[l,t,f]],m)
    this.face([[r,b,n],[l,b,n],[l,t,n],[r,t,n]],m)
    this.face([[l,b,n],[l,b,f],[l,t,f],[l,t,n]],m)
    this.face([[r,b,f],[r,b,n],[r,t,n],[r,t,f]],m)
    this.face([[l,t,f],[r,t,f],[r,t,n],[l,t,n]],m)
    if(!topOnly)this.face([[l,b,n],[r,b,n],[r,b,f],[l,b,f]],m)
  }
  model(m){
    if(!m.mesh){
      const raw=Uint8Array.from(atob(m.data),c=>c.charCodeAt(0)).buffer,n=m.vertices
      m.mesh={pos:new Int16Array(raw,0,n*3),norm:new Int8Array(raw,n*6,n*3),pal:new Uint8Array(raw,n*9,n),
        idx:m.wide?new Uint32Array(raw.slice(n*10)):new Uint16Array(raw.slice(n*10)),colors:m.palette.map(([c,k,p])=>[rgb(c),k,p])}
    }
    const {pos,norm:nv,pal,idx,colors}=m.mesh,b=this.b,base=b.pos.length/3,div=m.cm?100:1000
    for(let i=0;i<pal.length;i++){
      const x=pos[i*3]/div,y=pos[i*3+1]/div,z=pos[i*3+2]/div,nx=nv[i*3],nz=nv[i*3+2],[[r,g,bl],k,p]=colors[pal[i]]
      b.pos.push(this.x+this.c*x+this.s*z,this.y+y,this.z+this.c*z-this.s*x)
      b.norm.push(Math.round(this.c*nx+this.s*nz),nv[i*3+1],Math.round(this.c*nz-this.s*nx))
      b.data.push(r,g,bl,k);b.uv.push(0,0);b.style.push(p)
    }
    for(const i of idx)b.indices.push(base+i)
  }
  prism(points,y,h,m,roof=m){
    for(let i=0;i<points.length && h>0;i++){
      const a=points[i],b=points[(i+1)%points.length]
      this.face([[a.x,y,a.z],[b.x,y,b.z],[b.x,y+h,b.z],[a.x,y+h,a.z]],m)
    }
    if(!roof)return
    const poly=points.map(p=>new Vector2(p.x,p.z))
    for(const [i,j,k] of ShapeUtils.triangulateShape(poly,[])){
      this.cover([k,j,i].map(a=>[points[a].x,y+h,points[a].z]),roof)
    }
  }
  // A flat triangle, cut small enough to lie on hilly ground.
  cover(t,m){
    if(!this.b.conform)return this.face(t,m)
    const side=i=>Math.hypot(t[i][0]-t[(i+1)%3][0],t[i][2]-t[(i+1)%3][2]),i=[0,1,2].sort((a,b)=>side(b)-side(a))[0]
    if(side(i)<4.5)return this.face(t,m)
    const a=t[i],b=t[(i+1)%3],c=t[(i+2)%3],mid=[(a[0]+b[0])/2,a[1],(a[2]+b[2])/2]
    this.cover([a,mid,c],m);this.cover([mid,b,c],m)
  }
  tube(a,b,r,m,steps=8,r2=r,caps=true,smooth=true){
    const up=norm(sub(b,a)),x=norm(cross(up,Math.abs(up[1])>.96?[0,0,1]:[0,1,0])),z=cross(x,up)
    const radial=t=>add(mul(x,Math.cos(t)),mul(z,Math.sin(t)))
    let u=radial(0),v=add(a,mul(u,r)),w=add(b,mul(u,r2))
    for(let i=1;i<=steps;i++){
      const q=radial(TAU*i/steps),s=add(a,mul(q,r)),t=add(b,mul(q,r2))
      this.face([s,v,w,t],m,quadUV,smooth?[q,u,u,q]:null)
      if(caps){
        this.face([v,s,a],m)
        if(r2>0)this.face([t,w,b],m)
      }
      u=q;v=s;w=t
    }
  }
  cyl(x,y,z,r,h,m,steps=12,top=r,caps=true){
    this.tube([x,y-h/2,z],[x,y+h/2,z],r,m,steps,top,caps)
  }
  ball(x,y,z,rx,ry,rz,m,steps=9,rings=6,smooth=true){
    const row=j=>{
      const t=Math.PI*(j/rings-.5),u=Math.cos(t),v=Math.sin(t)
      const vs=[],ns=[]
      for(let i=0;i<=steps;i++){
        const a=TAU*i/steps,p=Math.cos(a)*u,q=Math.sin(a)*u
        vs.push([x+rx*p,y+ry*v,z+rz*q])
        ns.push(norm([p/rx,v/ry,q/rz]))
      }
      return {vs,ns}
    }
    let {vs,ns}=row(0)
    for(let j=1;j<=rings;j++){
      const top=row(j)
      for(let i=0;i<steps;i++)this.face([vs[i+1],vs[i],top.vs[i],top.vs[i+1]],m,quadUV,
        smooth?[ns[i+1],ns[i],top.ns[i],top.ns[i+1]]:null)
      vs=top.vs;ns=top.ns
    }
  }
  // Round-corner horizontal sections give coachwork and fabric a continuous silhouette.
  loft(rows,material,steps=3){
    const ring=([y,w,d,z=0,r=.1,x=0])=>{
      const v=[],n=[]
      r=clamp(r,.001,Math.min(w,d)/2)
      for(let k=0;k<4;k++){
        const cx=(w/2-r)*(k===0||k===3?1:-1)+x,cz=(d/2-r)*(k<2?1:-1)+z
        for(let i=0;i<=steps;i++){
          const a=(k+i/steps)*Math.PI/2,c=Math.cos(a),s=Math.sin(a)
          v.push([cx+c*r,y,cz+s*r]);n.push([c,0,s])
        }
      }
      return {v,n,center:[x,y,z]}
    }
    let bot=ring(rows[0])
    for(let q=1;q<rows.length;q++){
      const top=ring(rows[q]),m=Array.isArray(material)?material[q-1]:material
      const N=bot.v.length
      for(let i=0;i<N;i++){
        const j=(i+1)%N
        const nn=k=>{
          const dir=bot.n[k],diff=sub(top.v[k],bot.v[k])
          const slope=-(diff[0]*dir[0]+diff[2]*dir[2])/Math.max(.001,diff[1])
          return norm([dir[0],slope,dir[2]])
        }
        const a=nn(i),b=nn(j)
        this.face([bot.v[j],bot.v[i],top.v[i],top.v[j]],m,quadUV,[b,a,a,b])
        if(q===1)this.face([bot.v[i],bot.v[j],bot.center],m)
        if(q===rows.length-1)this.face([top.v[j],top.v[i],top.center],m)
      }
      bot=top
    }
  }
}
