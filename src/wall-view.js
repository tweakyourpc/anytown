import {CanvasTexture,DoubleSide,MeshBasicMaterial} from 'three'
import {Batch,K,lit,metal,surface} from './mesh.js'
import {bank,baseLocation,floor,joint,length,width} from './wall.js'
import {visitors} from './mementos.js'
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
function lettering(a,index,entries,glow){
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
    if(glow&&e.panel===glow.panel&&e.row===glow.row&&e.slot===glow.slot){
      // A brief, soft light over the name a search arrived at.
      c.fillStyle='#ffd99a80';c.fillRect(x-w/2+2,y-15,w-4,22)
      c.fillStyle='#fff4dc'
    }
    c.fillText(e.name,x-5,y,w-15)
    c.fillStyle='#bfbeb4'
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
// Small things visitors leave at the foot of the face, in the batch style.
function memento(f,kind){
  if(kind==='flowers'){
    f.cyl(0,.1,0,.03,.2,'#ebe5d4',8,.075)
    for(const [x,z,c] of [[-.035,0,'#b3283a'],[.035,.012,'#f2efe6'],[0,-.035,'#d8a43a'],[.012,.04,'#b3283a'],[-.01,.01,'#f2efe6']])
      f.ball(x,.225,z,.034,.03,.034,c,7,4)
  }else if(kind==='flag'){
    f.cyl(0,.22,0,.005,.44,metal('#c9c8c2'),6)
    for(let i=0;i<5;i++)f.box(.095,.405-i*.026,0,.17,.026,.004,i%2?'#f3f1ea':'#b22234')
    f.box(.045,.392,.004,.072,.065,.004,'#3c3b6e')
  }else if(kind==='note'){
    const paper=surface('#f4efe1',K.plain)
    f.face([[-.07,0,.05],[.07,0,.05],[.07,.055,0],[-.07,.055,0]],paper)
    f.face([[-.07,.055,0],[.07,.055,0],[.07,0,-.05],[-.07,0,-.05]],paper)
  }else if(kind==='candle'){
    f.cyl(0,.04,0,.042,.08,'#5b5f63',10)
    f.cyl(0,.1,0,.028,.06,'#efe6cf',10)
    f.ball(0,.145,0,.011,.024,.011,lit('#ffc35a',1.6),6,4)
  }
}
function mementoMesh(wall,list,mat){
  const batch=new Batch()
  for(const [i,m] of list.entries()){
    const p=baseLocation(wall,m)
    // Neighbouring items step slightly forward so they never overlap.
    memento(batch.at(p.x,p.y,p.z,p.yaw).at((i%3-1)*.02,0,(i%2)*.08),m.kind)
  }
  return batch.mesh(mat)
}
function ladderMesh(ladder,mat){
  const {x,z,steps,arm}=ladder,y=floor(ladder.s,.5),top=steps*.3
  const f=new Batch(),frame=f.at(x,y,z,Math.atan2(arm.nx,arm.nz)),rail=metal('#b8bcbf')
  for(const side of [-1,1]){
    frame.tube([side*.24,0,.34],[side*.2,top+.04,.04],.016,rail,6)
    frame.tube([side*.24,0,-.26],[side*.2,top+.04,-.04],.016,rail,6)
  }
  for(let k=1;k<=steps;k++){
    const u=k/steps
    frame.box(0,k*.3-.015,.34-.3*u,.44,.03,.13,'#9aa0a3')
  }
  frame.box(0,top+.05,0,.44,.03,.16,'#6f7579')
  return f.mesh(mat)
}
// Batches on the shared world material free only their geometry.
function unhook(obj){
  obj.removeFromParent()
  obj.geometry.dispose()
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
    this.mat=mat
    this.mementos(visitors)
  }
  // The visitors' items plus the player's own, rebuilt only when they change.
  mementos(list){
    if(this.left)unhook(this.left)
    this.left=mementoMesh(this.wall,list,this.mat)
    this.mesh.add(this.left)
  }
  ladder(ladder){
    if(this.shown===ladder)return
    if(this.steps){unhook(this.steps);this.steps=null}
    this.shown=ladder
    if(ladder){this.steps=ladderMesh({...ladder,arm:this.wall.arms.find(a=>a.side===ladder.side)},this.mat);this.mesh.add(this.steps)}
  }
  highlight(entry,ms=4000){
    this.glow={entry,until:performance.now()+ms}
    this.drop(entry.panel)
  }
  drop(id){
    const obj=this.cache.get(id)
    if(obj){release(obj);this.cache.delete(id)}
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
    if(this.glow&&performance.now()>this.glow.until){
      const id=this.glow.entry.panel
      this.glow=null;this.drop(id)
    }
    const wanted=nearby.sort((a,b)=>a.range-b.range).slice(0,6)
    for(const [id,obj] of this.cache)if(!wanted.some(w=>w.id===id)){
      release(obj);this.cache.delete(id)
    }
    for(const {a,i,id} of wanted)if(!this.cache.has(id)){
      this.entries??=roster()
      const obj=lettering(a,i,this.entries,this.glow?.entry)
      this.mesh.add(obj);this.cache.set(id,obj)
    }
  }
  dispose(){
    if(this.steps)unhook(this.steps)
    unhook(this.left)
    for(const obj of this.cache.values())release(obj)
    this.cache.clear()
    release(this.signs)
    release(this.mesh)
  }
}
