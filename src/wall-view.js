import {CanvasTexture,DoubleSide,MeshBasicMaterial} from 'three'
import {Batch,K,surface} from './mesh.js'
import {bank,floor,joint,length,width} from './wall.js'
import {roster} from './inscriptions.js'
import {distance} from './math.js'

function build(wall,mat){
  const batch=new Batch(),f=batch.at()
  for(const a of wall.arms){
    const vertex=(s,d,y)=>{
      const {x,z}=a.point(s,d)
      return [x,y,z]
    }
    const path=(i,d,dy=0)=>{
      const s=joint*d+(length-joint*d)*i/74
      return vertex(s,d,floor(s,d)+dy)
    }
    for(let i=0;i<74;i++){
      const s=i*width,t=s+width
      f.face([vertex(s,0,0),vertex(t,0,0),vertex(t,0,floor(t,0)-.03),vertex(s,0,floor(s,0)-.03)],surface('#0c1014',36))
      f.face([vertex(s,0,0),vertex(t,0,0),vertex(t,-.28,0),vertex(s,-.28,0)],surface('#232629',K.metal))
      for(const [d,e] of [[0,.32],[.32,1.8],[1.8,3.28],[3.28,3.6],[3.6,bank]]){
        const m=d===3.6?surface('#77934c',K.grass):surface(d===0||e===3.6?'#948d80':(i%3?'#c5bda9':'#bdb5a3'),37)
        f.face([path(i,d),path(i+1,d),path(i+1,e),path(i,e)],m)
      }
    }
    // Close the small height difference to the base terrain at lawn grade.
    const grass=surface('#77934c',K.grass)
    f.face([path(0,bank),path(74,bank),path(74,bank,-.1),path(0,bank,-.1)],grass)
    f.face([path(74,0),path(74,bank),path(74,bank,-.1),path(74,0,-.1)],grass)
    const stand=batch.at(a.stand.x,0,a.stand.z,Math.atan2(-a.x,-a.z))
    for(const x of [-.44,.44])stand.box(x,.56,0,.09,1.12,.12,'#433d30')
    stand.box(0,1.22,0,1.24,.58,.09,'#37392f')
    for(const x of [-.27,.27])stand.box(x,1.22,0,.52,.44,.105,'#ded8c4')
    stand.box(0,.91,.08,1.32,.055,.33,'#82684a')
    for(let i=0;i<8;i++){
      const p=a.point(length+i+.5,1.8)
      batch.at(p.x,0,p.z,Math.atan2(a.x,a.z)).flat(0,.012,0,3.6,.99,surface('#bcb49e',K.stone))
    }
  }
  return batch.mesh(mat)
}

// Transparent lettering lies just above the polished face. Only the nearest
// panels get a canvas. Keep physical row spacing independent of data coverage.
function lettering(a,index,entries){
  const id=index+a.side,s=(index-1)*width,h=-floor(s+width,0)
  const canvas=document.createElement('canvas')
  const pixels=entries.some(e=>e.panel===id)?768:256
  canvas.width=pixels;canvas.height=Math.ceil(pixels*h/width)
  const c=canvas.getContext('2d')
  c.scale(pixels/768,pixels/768)
  c.fillStyle='#bfbeb4';c.textAlign='center';c.font='32px serif'
  c.fillText(id,384,768*h/width-25)
  c.font='11px serif'
  for(const e of entries)if(e.panel===id){
    const w=744/e.slots
    const y=(.065+(e.row-1)*.0204+(index===1&&a.side==='E'?.16:0))*768/width
    const x=12+(e.slot-.5)*w
    c.fillText(e.name,x-5,y,w-15)
    for(const symbol of e.symbol)c.fillText(symbol,x+w/2-7,y)
  }
  const tex=new CanvasTexture(canvas)
  const mat=new MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:DoubleSide})
  const batch=new Batch(),left=a.side==='E'?s:s+width,right=2*s+width-left
  const v=(u,y)=>{const p=a.point(u,.003);return [p.x,y,p.z]}
  batch.at().face([v(left,-h),v(right,-h),v(right,0),v(left,0)],'#ffffff')
  return batch.mesh(mat)
}
function directorySigns(wall){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=256
  const c=canvas.getContext('2d')
  c.fillStyle='#303831';c.fillRect(0,0,768,256)
  c.textAlign='center';c.fillStyle='#efe8d8';c.font='56px serif'
  c.fillText('Directory of Names',384,104)
  c.font='32px sans-serif';c.fillText('Vietnam Veterans Memorial',384,174)
  const batch=new Batch()
  for(const a of wall.arms){
    for(const sign of [-1,1]){
      batch.at(a.stand.x,0,a.stand.z,Math.atan2(sign*a.x,sign*a.z)).panel(0,1.22,.055,1.16,.43,'#ffffff')
    }
  }
  return batch.mesh(new MeshBasicMaterial({map:new CanvasTexture(canvas)}))
}
function release(obj){
  obj.removeFromParent()
  obj.geometry.dispose()
  if(obj.material.map){obj.material.map.dispose();obj.material.dispose()}
}
export class WallView{
  constructor(scene,wall,mat){
    this.wall=wall
    this.mesh=build(wall,mat)
    this.signs=directorySigns(wall)
    this.mesh.add(this.signs)
    scene.add(this.mesh)
    this.cache=new Map()
  }
  update(p){
    const nearby=[]
    for(const a of this.wall.arms){
      const {s,d}=a.local(p)
      if(d<0||d>7)continue
      for(let i=Math.max(1,Math.floor(s/width)-7);i<=Math.min(70,s/width+8);i++){
        const range=distance(p,a.point((i-.5)*width,0))
        if(range<7)nearby.push({a,i,range,id:i+a.side})
      }
    }
    const wanted=nearby.sort((a,b)=>a.range-b.range).slice(0,6)
    for(const [id,obj] of this.cache)if(!wanted.some(w=>w.id===id)){
      release(obj);this.cache.delete(id)
    }
    for(const {a,i,id} of wanted)if(!this.cache.has(id)){
      this.entries??=roster()
      const obj=lettering(a,i,this.entries)
      this.mesh.add(obj);this.cache.set(id,obj)
    }
  }
  dispose(){
    for(const obj of this.cache.values())release(obj)
    this.cache.clear()
    release(this.signs)
    release(this.mesh)
  }
}
