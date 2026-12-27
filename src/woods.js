// Forests and desert plants around the player, sown patch by patch from the map's own
// ground cover (wild.js) and drawn as copies of a few small shapes.
import {InstancedMesh,Matrix4} from 'three'
import {Batch,K,surface} from './mesh.js'
import {flora,patch,sow} from './wild.js'
import {blocked} from './world.js'
import {inside,project,random} from './math.js'

const tones={fir:['#37503a','#43593c'],broad:['#4d6638','#5a703c'],bush:['#6b7455','#7a7c5c'],juniper:['#424f35','#4c583c'],giant:['#40583a','#4a6240'],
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
  broad(f,c,near,r){
    f.cyl(0,.19,0,.02,.4,surface('#6a5442',K.bark),near?6:4,.012,false)
    const n=near?20:6
    for(let i=0;i<n;i++){
      // Leafy cards spread evenly over a crown wider than it is high.
      const a=i*2.4,v=(i+.5)/n*2-1,d=(near?i%3?.24:.09:.1)*Math.sqrt(1-v*v),w=near?r.range(.24,.36):.5,t=r.range(-.4,.4)*w
      f.at(Math.sin(a)*d,.64+.24*v,Math.cos(a)*d,a+r.range(-.5,.5)).face([[-w/2,-w*.42,t],[w/2,-w*.42,t],[w/2,w*.42,-t],[-w/2,w*.42,-t]],leaf(c,i%3?.95:.8))
    }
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
const close=95,most={near:2600,far:16000}
export class Woods{
  constructor(view,world,material){
    this.view=view;this.world=world;this.material=material;this.grow=flora(world);this.patches=new Map();this.meshes=new Map();this.count=0
  }
  stops(p,plant){
    const {world}=this,wide=plant.kind==='bush'?.5:plant.kind==='giant'?2.6:1.2
    if(blocked(world,p,wide))return true
    for(const s of world.streets.near(p,18))if(project(p,s.a,s.b).d<s.width/2+(plant.kind==='bush'?1.4:2.2+Math.min(3,plant.size*.12)))return true
    for(const r of world.rails||[])if(Math.abs(r.a.x-p.x)<200&&project(p,r.a,r.b).d<5)return true
    return world.lots?.some(l=>inside(p,l.points))||world.clearings?.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<c.r)
  }
  mesh(kind,tone,near){
    const id=kind+tone+(near?'n':'f')
    if(!this.meshes.has(id)){
      const b=new Batch();shapes[kind](b.at(),tones[kind][tone],near,random(id))
      const m=new InstancedMesh(b.geometry(),this.material,near?most.near:most.far)
      m.frustumCulled=false;m.count=0;m.userData.near=near
      this.meshes.set(id,m);this.view.scene.add(m)
    }
    return this.meshes.get(id)
  }
  patch(i,j){
    const id=i+','+j
    if(!this.patches.has(id)){
      const t=new Matrix4()
      this.patches.set(id,sow(this.world,i,j,this.grow,(p,plant)=>this.stops(p,plant)).map(p=>{
        const w=p.size*(.85+.3*((p.yaw*7)%1))
        t.makeRotationY(p.yaw).scale({x:w,y:p.size,z:w}).setPosition(p.x,p.y-.05,p.z)
        return {...p,matrix:Float32Array.from(t.elements)}
      }))
    }
    return this.patches.get(id)
  }
  // Sows a few patches a frame, the nearest first, and lays out the copies again after some steps.
  update(p,reach,flush=false){
    const from=this.from
    if(from&&Math.hypot(p.x-from.x,p.z-from.z)<9&&this.reach===reach&&!this.missing)return
    const n=Math.ceil(reach/patch),ci=Math.round(p.x/patch-.5),cj=Math.round(p.z/patch-.5),list=[]
    for(let i=ci-n;i<=ci+n;i++)for(let j=cj-n;j<=cj+n;j++){
      const d=Math.hypot((i+.5)*patch-p.x,(j+.5)*patch-p.z)
      if(d<reach)list.push([d,i,j])
    }
    list.sort((a,b)=>a[0]-b[0])
    const end=globalThis.performance.now()+(flush?400:5)
    let missing=0
    for(const m of this.meshes.values())m.count=0
    this.count=0
    for(const [d,i,j] of list){
      if(!this.patches.has(i+','+j)&&globalThis.performance.now()>end){missing++;continue}
      for(const plant of this.patch(i,j)){
        if(plant.kind==='bush'&&d>190)continue
        const m=this.mesh(plant.kind,plant.tone,Math.hypot(plant.x-p.x,plant.z-p.z)<(plant.kind==='giant'?160:close))
        if(m.count<m.instanceMatrix.count){m.instanceMatrix.array.set(plant.matrix,m.count*16);m.count++;this.count++}
      }
    }
    for(const m of this.meshes.values()){m.visible=m.count>0;if(m.count){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true}}
    this.missing=missing;this.from={x:p.x,z:p.z};this.reach=reach
    if(this.patches.size>2600)for(const id of this.patches.keys()){
      const [i,j]=id.split(',')
      if(Math.hypot((+i+.5)*patch-p.x,(+j+.5)*patch-p.z)>reach*1.6)this.patches.delete(id)
    }
  }
  // New clearings: sow the ground around them once more.
  again(){
    for(const id of this.patches.keys()){const [i,j]=id.split(',').map(v=>(+v+.5)*patch);if(this.world.clearings?.some(c=>Math.hypot(c.x-i,c.z-j)<c.r+patch))this.patches.delete(id)}
    this.from=null
  }
  // Only what stands close can throw a shadow on the ground near the player.
  shade(on){for(const m of this.meshes.values())m.visible=m.count>0&&(!on||m.userData.near)}
  show(on){for(const m of this.meshes.values())m.visible=on&&m.count>0}
  dispose(){for(const m of this.meshes.values()){m.parent.remove(m);m.geometry.dispose();m.dispose()}this.meshes.clear()}
}
