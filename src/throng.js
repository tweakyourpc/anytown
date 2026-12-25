import {Euler,InstancedMesh,Matrix4,Quaternion,Vector3} from 'three'
import {Batch,K,lit,surface} from './mesh.js'
import {Grid,clamp,distance,hash,mod,project} from './math.js'
import {levelOf} from './elevation.js'
import {walkHeight} from './roads.js'
import {blocked} from './world.js'
import {figure,leg,looks,trousers} from './crowd.js'
import {gathering,newYear} from './new-year.js'

// The New Year's Eve crowd: everyone in Times Square facing the ball. Nearby
// people are drawn in full and move; the rest are simple and stand still.
const gap=1.32,close=11,middle=44,far=185
const caps={full:340,busy:3200,back:9000}
const party=[
  {...looks[0],tall:'#7a2cff',glasses:true},{...looks[1],photo:true},{...looks[2],bag:null,tall:'#1f6bff',wand:'#ffd23a'},{...looks[3],cone:'#ffcf3a'},
  {...looks[4],hat:null,cone:'#ff3f8e',wand:'#ff5fd0'},{...looks[5],photo:true},{...looks[6],bag:null,tall:'#7a2cff',wand:'#5fe0ff'},{...looks[8],glasses:true,cone:'#36d6c0'},
]
export class Seats{
  // Every place somebody could stand, worked out a few rows at a time.
  constructor(world){
    this.world=world;this.list=[];this.row=-Math.ceil(262/gap)
    this.tables=new Grid(6)
    for(const p of world.props)if(p.type==='plaza')for(const c of p.cells)if(c.cafe)this.tables.add(c,{x0:c.x-1.2,x1:c.x+1.2,z0:c.z-1.2,z1:c.z+1.2})
  }
  get done(){return this.row>262/gap}
  grow(rows=5){
    const {world}=this,{centre:o,street,mast}=world.timesSquare,s=Math.sin(-.49),c=Math.cos(-.49)
    for(let n=0;n<rows&&!this.done;n++,this.row++){
      const v=this.row*gap
      // Aisles across the avenue, as between the pens on the night.
      if(mod(v,23)<2.4)continue
      for(let i=-Math.ceil(76/gap);i<=76/gap;i++){
        const u=i*gap;if(mod(u+1,19)<1.9)continue
        const key=hash(i+','+this.row),x=u+((key%97)/97-.5)*.6,z=v+((key%89)/89-.5)*.6
        const p={x:o.x+c*x+s*z,z:o.z-s*x+c*z}
        if(street(p)>31||blocked(world,p,.34)||[...this.tables.near(p,1.2)].some(t=>distance(t,p)<1.5))continue
        const seat={...p,y:levelOf(world,p)+Math.max(.034,walkHeight(world,p)),yaw:Math.atan2(mast.x-p.x,mast.z-p.z)+((key%31)/31-.5)*.7,
          rank:(key%1009)/1009,look:key%party.length,size:.91+(key%13)/13*.15,beat:(key%61)/61*6.28}
        this.list.push(seat)
      }
    }
  }
}
// How excited everyone is: calm all evening, then louder as the ball drops.
export function cheer(game){
  const {left,since}=newYear(game)
  if(left<=60)return .35+.65*clamp(1-(left-10)/50)
  if(since<3600)return since<120?1:clamp(1-(since-120)/600)*.7+.2
  return .12
}
function simple(o,up,rough=false){
  const b=new Batch(),f=b.at(),coat=surface(o.coat,K.cloth),dark=surface(trousers[o.legs],K.cloth),n=rough?4:6
  f.tube([0,.02,0],[0,.84,0],.12,dark,n,.16,false);f.tube([0,.8,0],[0,1.44,-.01],.2,coat,n,.17)
  f.ball(0,1.63,.01,.1,.13,.11,surface(o.skin,0),n,rough?3:4);f.ball(0,1.68,-.02,.105,.1,.11,surface(o.hair,K.cloth),n,3)
  dress(f,o,rough,up)
  if(!rough||up)for(const s of [-1,1])up?f.tube([s*.19,1.36,0],[s*.27,1.92,.06],.055,coat,4,.045):f.tube([s*.2,1.36,0],[s*.24,.84,.03],.055,coat,4,.045)
  return b.geometry()
}
function dress(f,o,rough,up){
  const n=rough?5:9
  if(o.tall){const m=surface(o.tall,K.cloth);f.cyl(0,1.725,0,.155,.02,m,n);f.cyl(0,1.81,0,.106,.17,m,n,.114)}
  if(o.cone)f.cyl(0,1.82,0,.068,.18,surface(o.cone,K.paint),n,.008)
  if(o.glasses&&!rough)for(const s of [-1,1])f.box(s*.045,1.635,.118,.07,.05,.012,lit('#ffe05a',.9))
  if(o.wand&&up)f.tube([.27,1.9,.06],[.32,2.32,.03],.02,lit(o.wand,.95),rough?4:7)
}
const full=(o,up)=>figure({...o,photo:o.photo&&!up,up,extra:f=>dress(f,o,false,up)})
// Only the people actually drawn are sent to the graphics card.
function send(m){if(!m.count)return;m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true}
export class Throng{
  constructor(scene,mat){this.scene=scene;this.mat=mat;this.near=[];this.count=0}
  build(){
    const mesh=(g,n)=>{const m=new InstancedMesh(g,this.mat,n);m.frustumCulled=false;m.count=0;this.scene.add(m);return m}
    const kinds=(make,n)=>party.map(o=>[false,true].map(up=>mesh(make(o,up),n)))
    this.full=kinds(full,caps.full);this.busy=kinds((o,up)=>simple(o,up),caps.busy/4);this.back=kinds((o,up)=>simple(o,up,true),caps.back/4)
    this.legs=trousers.map(c=>mesh(leg(c),caps.full*2))
    this.moving=[...this.full.flat(),...this.busy.flat(),...this.legs];this.all=[...this.moving,...this.back.flat()]
    Object.assign(this,{root:new Matrix4(),part:new Matrix4(),out:new Matrix4(),at:new Vector3(),one:new Vector3(1,1,1),size:new Vector3(),spin:new Quaternion(),turn:new Euler(0,0,0,'YXZ')})
  }
  update(game,camera=null,reduced=false){
    const {world,focus}=game,square=world.timesSquare,amount=square?gathering(game):0
    if(!amount||square.street(focus)>far+60){if(this.all?.[0].parent)for(const m of this.all)m.visible=false;if(!square)this.seats=null;this.count=0;return}
    if(this.seats?.world!==world){this.seats=new Seats(world);this.seen=null}
    // Arriving late, the square is already full.
    if(!this.seats.done){this.seats.grow(9);this.seen=null}
    if(!this.all)this.build()
    const excited=cheer(game),wild=excited>.3,time=reduced?0:game.time
    const moved=!this.seen||distance(this.seen,focus)>6||Math.abs(this.seen.amount-amount)>.02||this.seen.wild!==wild
    if(moved){
      this.seen={x:focus.x,z:focus.z,amount,wild}
      const here=this.seats.list.filter(p=>p.rank<amount).map(p=>({p,d:distance(p,focus)}))
      this.count=here.length
      this.near=here.filter(o=>o.d<middle+6).map(o=>o.p)
      for(const m of this.back.flat())m.count=0
      for(const {p,d} of here)if(d>=middle+6&&d<far)this.put(this.back[p.look][wild&&p.beat>2.6?1:0],p,p.x,p.z,0,0)
      for(const m of this.back.flat())send(m)
    }
    for(const m of this.moving)m.count=0
    // They make room for you, and for whoever is looking over your shoulder.
    const eye=camera?.pos&&distance(camera.pos,focus)<9?camera.pos:focus,room=game.vehicle?2.7:1.15,shades=game.effects?.shades
    for(const p of this.near){
      let {x,z}=p
      const d=distance(p,focus)
      if(d<room+9){
        const t=project(p,focus,eye),c={x:focus.x+(eye.x-focus.x)*t.t,z:focus.z+(eye.z-focus.z)*t.t},w=distance(p,c)
        if(w<room*1.7){const push=(room*1.7-w)*.59,k=w>.02?1/w:0;x+=(k?(p.x-c.x)*k:1)*push;z+=(k?(p.z-c.z)*k:0)*push}
      }
      const swing=Math.sin(time*(1.6+p.rank)+p.beat),up=wild&&swing+excited*1.1>.45,hop=wild?Math.abs(Math.sin(time*4.2+p.beat))*.1*excited:0,sway=reduced?0:swing*.04
      if(d<close){
        this.put(this.full[p.look][up?1:0],p,x,z,hop,sway)
        for(const s of [-1,1])this.put(this.legs[party[p.look].legs],p,x,z,hop,sway*.3,s*.088)
        shades?.push({pos:[x,0,z],yaw:p.yaw,w:.88,d:1.1,amount:.8})
      }else this.put(this.busy[p.look][up?1:0],p,x,z,hop,sway)
    }
    for(const m of this.moving)send(m)
    for(const m of this.all)m.visible=m.count>0
  }
  put(m,p,x,z,hop,sway,side=null){
    if(m.count>=m.instanceMatrix.count)return
    const {root,part,out,at,one,size,spin,turn}=this
    root.compose(at.set(x,p.y+hop,z),spin.setFromEuler(turn.set(0,p.yaw+sway,sway)),size.setScalar(p.size))
    if(side!==null)root.multiplyMatrices(root,part.compose(at.set(side,.86,0),spin.identity(),one))
    m.setMatrixAt(m.count++,out.copy(root))
  }
}
