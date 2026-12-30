// Forests and desert plants around the player, sown patch by patch from the map's own
// ground cover (wild.js) and drawn as copies of a few small shapes.
import {InstancedBufferAttribute,InstancedMesh,Matrix4} from 'three'
import {Batch,K,surface} from './mesh.js'
import {flora,patch,sow} from './wild.js'
import {planting} from './planting.js'
import {plantShape} from './plant-shapes.js'
import {random} from './math.js'

const tones={fir:['#37503a','#43593c'],bush:['#6b7455','#7a7c5c'],juniper:['#424f35','#4c583c'],giant:['#40583a','#4a6240'],
  palm:['#66803f','#758a48'],saguaro:['#5f7a4c','#6b8353'],joshua:['#6f7d4e','#7d8757']}
const leaf=(c,p=.95)=>surface(c,K.leaf,p)
// Every shape is one metre tall; `near` is the copy for close by.
const shapes={
  fir(f,c,near,r){
    f.cyl(0,.1,0,.017,.24,surface('#5a4636',K.bark),near?6:4,.012,false)
    const n=near?6:3
    for(let i=0;i<n;i++){const t=i/n;f.at(0,0,0,i*1.3).cyl(0,.14+.84*t+.42/n,0,.2*(1-t)**.85+.022,near?.27:.42,leaf(c),near?8:5,.006,false)}
    if(near)for(let i=0;i<10;i++){const t=i/10;f.at(0,.15+.72*t,0,i*2.4+r()).face([[-.05,.03,0],[.05,.03,0],[.055,-.05,.24*(1-t)+.04],[-.055,-.05,.24*(1-t)+.04]],leaf(c))}
  },
  bush(f,c,near,r){
    for(let i=0;i<(near?6:2);i++){const w=r.range(.9,1.3);f.at(0,.42,0,i*Math.PI/(near?6:2)).face([[-w/2,-.45,.14],[w/2,-.45,.14],[w/2,.5,-.14],[-w/2,.5,-.14]],leaf(c))}
  },
  juniper(f,c,near,r){
    f.cyl(0,.14,0,.05,.3,surface('#6d5a49',K.bark),near?5:3,.03,false)
    const n=near?13:4
    for(let i=0;i<n;i++){const a=i*2.4,v=(i+.5)/n*2-1,w=near?r.range(.36,.52):.8,d=(near?i%3?.26:.08:.06)*Math.sqrt(1-v*v);f.at(Math.sin(a)*d,.5+.3*v,Math.cos(a)*d,a).face([[-w/2,-w*.42,.1],[w/2,-w*.42,.1],[w/2,w*.42,-.1],[-w/2,w*.42,-.1]],leaf(c))}
  },
  giant(f,c,near){
    f.cyl(0,.36,0,.034,.74,surface('#8a5138',K.bark),near?12:6,.018,false)
    f.cyl(0,.02,0,.048,.05,surface('#7d4a34',K.bark),near?12:6,.034,false)
    const n=near?8:3
    for(let i=0;i<n;i++){const t=i/n;f.at(0,0,0,i*1.7).cyl(0,.46+.54*t+.25/n,0,.095*(1-t)**.6+.014,near?.16:.3,leaf(c),near?8:5,.012,false)}
  },
  palm(f,c,near){
    f.cyl(0,.42,0,.022,.86,surface('#8b7a63',K.bark),near?7:4,.015,false)
    const n=near?11:5
    for(let i=0;i<n;i++){const p=f.at(0,.85,0,i*2.4),d=i%2*.08;p.face([[-.05,0,0],[.05,0,0],[.075,.06-d,.2],[-.075,.06-d,.2]],leaf(c));p.face([[-.075,.06-d,.2],[.075,.06-d,.2],[.03,-.12-d,.36],[-.03,-.12-d,.36]],leaf(c))}
  },
  saguaro(f,c,near){
    const m=surface(c,K.wood,1),s=near?9:5
    f.cyl(0,.47,0,.045,.94,m,s,.043,false);f.cyl(0,.97,0,.043,.06,m,s,.012)
    for(const [a,y,h] of [[.4,.42,.3],[2.9,.55,.24]]){
      const g=f.at(0,0,0,a);g.tube([0,y,.03],[0,y+.03,.14],.028,m,s,.028,false)
      g.cyl(0,y+.02+h/2,.14,.029,h,m,s,.026)
    }
  },
  joshua(f,c,near,r){
    const bark=surface('#7a6650',K.bark),s=near?6:4
    f.cyl(0,.22,0,.045,.46,bark,s,.034,false)
    for(let i=0;i<(near?6:4);i++){
      const g=f.at(0,0,0,i*2.4),d=.13+.07*(i%3),y=.7+.08*(i%4)
      g.tube([0,.36+.02*i,0],[0,y,d],.026,bark,s,.02,false)
      for(let k=0;k<(near?6:3);k++)g.at(0,y+.05,d,k*1.05).face([[-.1,-.09,0],[.1,-.09,0],[.1,.11,.02+r()*.02],[-.1,.11,0]],leaf(c))
    }
  }
}

const autumn=[0xb26c32,0xd19c38,0x9a462c,0xc8813d]
const upload=(a,n)=>{
  a.clearUpdateRanges()
  a.addUpdateRange(0,n*a.itemSize)
  a.needsUpdate=true
}

export class Woods{
  constructor(view,world,material){
    this.view=view
    this.world=world
    this.material=material
    this.patches=new Map()
    this.meshes=new Map()
    this.reset()
  }
  reset(){
    const world=this.world
    this.water=world.water
    this.garden=planting(world)
    const grow=flora(world,this.garden.shore)
    this.grow=(c,...args)=>!world.wild&&(c===1||c===4)?null:grow(c,...args)
    this.patches.clear()
    this.from=null
  }
  mesh(plant,lod,bare){
    const {kind,tone,color}=plant
    const id=kind+':'+lod+(bare?'bare':'')+(color?'':tone)
    if(!this.meshes.has(id)){
      const b=new Batch(),r=random(id)
      if(!color||kind==='saguaro')shapes[kind](b.at(),color?0xffffff:tones[kind][tone],!lod,r)
      else plantShape(b.at(),kind,lod,r,bare)
      const limit=color?[kind==='vines'?900:320,1800,5500][lod]:lod?16000:2600
      const m=new InstancedMesh(b.geometry(),this.material,limit)
      if(color)m.instanceColor=new InstancedBufferAttribute(new Float32Array(limit*3),3)
      m.frustumCulled=false
      m.count=0
      m.userData.near=!lod
      this.meshes.set(id,m)
      this.view.scene.add(m)
    }
    return this.meshes.get(id)
  }
  sow(i,j){
    const out=this.garden.square(i,j)
    if(this.world.cover)for(const p of sow(this.world,i,j,this.grow,(p,plant)=>!this.garden.free(p,plant.kind==='giant'?2.6:plant.type==='reeds'?2.1:1.2))){
      if(p.kind==='broad')Object.assign(p,{kind:'round',width:.84,deciduous:true,color:0x57703a})
      p.type??=/bush|saguaro|joshua/.test(p.kind)?'bush':'tree'
      out.push(p)
    }
    return out
  }
  // Count the same plants outside the draw distance without loading more meshes.
  survey(c,r){
    const out=[]
    for(let i=Math.floor((c.x-r)/patch);i<=(c.x+r)/patch;i++)for(let j=Math.floor((c.z-r)/patch);j<=(c.z+r)/patch;j++){
      for(const p of this.sow(i,j))if(!p.street&&Math.abs(p.x-c.x)<r&&Math.abs(p.z-c.z)<r)out.push(p)
    }
    return out
  }
  patch(i,j){
    const id=i+','+j
    if(!this.patches.has(id)){
      const t=new Matrix4()
      this.patches.set(id,this.sow(i,j).map(p=>{
        const w=p.size*(p.width||1)*(.88+.24*((p.yaw*7)%1))
        t.makeRotationY(p.yaw).scale({x:w,y:p.size,z:w}).setPosition(p.x,p.y-.06,p.z)
        p.matrix=Float32Array.from(t.elements)
        return p
      }))
    }
    return this.patches.get(id)
  }
  draw(plant,d){
    const small=plant.type!=='tree'
    if(small&&d>(plant.type==='reeds'?222:155))return
    const lod=d<(small?32:plant.kind==='giant'?160:60)?0:d<(small?86:154)?1:2
    const m=this.mesh(plant,lod,plant.deciduous&&this.season==='bare')
    if(m.count>=m.instanceMatrix.count)return
    m.instanceMatrix.array.set(plant.matrix,m.count*16)
    if(m.instanceColor){
      const color=plant.vine&&this.season!=='green'?0x8a785c:plant.deciduous&&this.season==='fall'?autumn[Math.floor(plant.yaw*7)%4]:plant.color
      const gain=(.88+.22*((plant.yaw*13)%1))/255
      m.instanceColor.setXYZ(m.count,(color>>16)*gain,(color>>8&255)*gain,(color&255)*gain)
    }
    m.count++
    this.count++
  }
  // Only rewrite the buffers after moving, changing season or adding patches.
  update(p,reach,flush=false,season='green'){
    if(this.water!==this.world.water)this.reset()
    this.show(true)
    const from=this.from
    if(from&&Math.hypot(p.x-from.x,p.z-from.z)<9&&this.reach===reach&&this.season===season&&!this.missing)return
    this.season=season
    const n=Math.ceil(reach/patch),ci=Math.floor(p.x/patch),cj=Math.floor(p.z/patch),list=[]
    for(let i=ci-n;i<=ci+n;i++)for(let j=cj-n;j<=cj+n;j++){
      const d=Math.hypot((i+.5)*patch-p.x,(j+.5)*patch-p.z)
      if(d<reach)list.push([d,i,j])
    }
    list.sort((a,b)=>a[0]-b[0])
    const end=globalThis.performance.now()+(flush?400:.8)
    let missing=0
    for(const m of this.meshes.values())m.count=0
    this.count=0
    for(const [,i,j] of list){
      if(!this.patches.has(i+','+j)&&globalThis.performance.now()>end){
        missing++
        continue
      }
      for(const plant of this.patch(i,j))this.draw(plant,Math.hypot(plant.x-p.x,plant.z-p.z))
    }
    for(const m of this.meshes.values()){
      m.visible=m.count>0
      if(!m.count)continue
      upload(m.instanceMatrix,m.count)
      if(m.instanceColor)upload(m.instanceColor,m.count)
    }
    this.missing=missing
    this.from={x:p.x,z:p.z}
    this.reach=reach
    if(this.patches.size>1800)for(const id of this.patches.keys()){
      const [i,j]=id.split(',')
      if(Math.hypot((+i+.5)*patch-p.x,(+j+.5)*patch-p.z)>reach*1.6)this.patches.delete(id)
    }
  }
  again(){
    for(const id of this.patches.keys()){
      const [i,j]=id.split(',').map(v=>(+v+.5)*patch)
      if(this.world.clearings?.some(c=>Math.hypot(c.x-i,c.z-j)<c.r+patch))this.patches.delete(id)
    }
    this.from=null
  }
  shade(on){
    for(const m of this.meshes.values())m.visible=!this.hidden&&m.count>0&&(!on||m.userData.near)
  }
  show(on){
    if(this.hidden===!on)return
    this.hidden=!on
    this.shade(false)
  }
  dispose(){
    for(const m of this.meshes.values()){
      m.parent.remove(m)
      m.geometry.dispose()
      m.dispose()
    }
    this.meshes.clear()
  }
}
