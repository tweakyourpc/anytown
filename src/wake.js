import {BufferAttribute,BufferGeometry,CanvasTexture,DoubleSide,Mesh,MeshBasicMaterial,RepeatWrapping} from 'three'
import {distance,random} from './math.js'
import {models} from './vehicles.js'
import {surfaceAt} from './boats.js'

// White water behind every moving boat: a churned strip and the two arms of its wave.
const most=12,points=26,strips=3
// Foam: torn white patches that thin out towards both edges.
function foam(){
  const w=64,h=256,c=Object.assign(document.createElement('canvas'),{width:w,height:h}),q=c.getContext('2d'),rng=random('foam'),d=q.createImageData(w,h)
  const sum=new Float32Array(w*h)
  for(let i=0;i<1500;i++){
    const x=rng()*w,y=rng()*h,r=1+rng()**3*8,a=.25+rng()*.5
    for(let j=-9;j<=9;j++)for(let k=-9;k<=9;k++){
      const e=Math.hypot(k,j*.55)/r,u=Math.floor(x+k)
      if(e<1&&u>=0&&u<w)sum[((Math.floor(y+j)+h)%h)*w+u]+=a*(1-e)
    }
  }
  for(let i=0;i<w*h;i++){
    const u=(i%w+.5)/w,edge=Math.min(1,Math.min(u,1-u)*3.4)
    d.data.set([255,255,255,255*Math.min(1,Math.max(0,sum[i]*edge-.24)*1.35)],i*4)
  }
  q.putImageData(d,0,0)
  const t=new CanvasTexture(c);t.wrapT=RepeatWrapping;t.anisotropy=4
  return t
}
export class Wake{
  constructor(scene){
    const n=most*points*strips*2,index=[]
    this.pos=new Float32Array(n*3);this.color=new Float32Array(n*4).fill(1);this.uv=new Float32Array(n*2)
    for(let b=0;b<most*strips;b++)for(let i=0;i<points-1;i++){const a=(b*points+i)*2;index.push(a,a+1,a+2,a+2,a+1,a+3)}
    const g=new BufferGeometry()
    g.setAttribute('position',new BufferAttribute(this.pos,3));g.setAttribute('color',new BufferAttribute(this.color,4));g.setAttribute('uv',new BufferAttribute(this.uv,2));g.setIndex(index)
    this.mesh=new Mesh(g,new MeshBasicMaterial({map:foam(),vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide}))
    this.mesh.frustumCulled=false;this.mesh.visible=false
    scene.add(this.mesh)
    this.trails=new Map()
  }
  update(game,day){
    const boats=game.boats.filter(b=>!models[b.type].paddle&&distance(b,game.focus)<340).slice(0,most)
    for(const b of this.trails.keys())if(!boats.includes(b))this.trails.delete(b)
    this.mesh.visible=boats.some(b=>Math.abs(b.speed||0)>.6||this.trails.get(b)?.length)
    if(!this.mesh.visible)return
    this.color.fill(0);const {pos,color,uv}=this
    boats.forEach((b,n)=>{
      let trail=this.trails.get(b)
      if(!trail)this.trails.set(b,trail=[])
      const [w,l]=models[b.type].size,sin=Math.sin(b.yaw),cos=Math.cos(b.yaw),stern={x:b.x-sin*l*.44,z:b.z-cos*l*.44,sin,cos,t:game.time,way:(trail[0]?.way||0)+(trail[0]?Math.hypot(b.x-sin*l*.44-trail[0].x,b.z-cos*l*.44-trail[0].z):0),v:Math.max(0,b.speed||0)}
      const last=trail[0]
      if(last&&distance(last,stern)>30)trail.length=0
      if(!trail.length||distance(trail[0],stern)>1.2+stern.v*.16)trail.unshift(stern)
      while(trail.length>points-1||trail.length&&game.time-trail.at(-1).t>7)trail.pop()
      const y=(surfaceAt(game.world,b)??0)+.045,list=[stern,...trail]
      for(let s=0;s<strips;s++)for(let i=0;i<points;i++){
        const p=list[Math.min(i,list.length-1)],age=game.time-p.t,k=((n*strips+s)*points+i)*2,fast=Math.min(1,p.v/9)
        const mid=s?(s===1?-1:1)*(w*.42+age*(.5+fast*1.9)):0,half=s?.3+age*.34:w*.3+age*(.18+fast*.2)
        const a=i>=list.length?0:Math.max(0,1-age/(s?5.5:7))*(s?.62:.95)*Math.min(1,p.v/3)*(s&&i<1?.4:1)
        for(const [e,side] of [[0,-1],[1,1]]){
          const u=mid+side*half
          pos.set([p.x+p.cos*u,y,p.z-p.sin*u],(k+e)*3);color[(k+e)*4+3]=a;uv[(k+e)*2]=e;uv[(k+e)*2+1]=p.way/9+s*.37
          const c=.2+.8*day;color[(k+e)*4]=c;color[(k+e)*4+1]=c;color[(k+e)*4+2]=Math.min(1,c*1.03)
        }
      }
    })
    this.mesh.geometry.attributes.uv.needsUpdate=this.mesh.geometry.attributes.position.needsUpdate=this.mesh.geometry.attributes.color.needsUpdate=true
  }
}
