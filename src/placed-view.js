import {InstancedMesh,Matrix4} from 'three'
import {Batch,surface} from './mesh.js'
import {build} from './engine/shapes/kit.js'
import {shapes} from './engine/shapes/index.js'
import {surfaceAt} from './boats.js'
import {chart} from './seamarks.js'
import {rows,note,onTrack,place,reasons,waits} from './placing.js'
import {mapPoint,position} from './geography.js'
import {distance,forward} from './math.js'

// Draws what placing-table.js puts into the world. Nothing here knows about boats in particular.
const geometries=new Map(),metres=new Map()
function geometryOf(id,level=0){
  const key=id+level
  if(!geometries.has(key)){
    const batch=new Batch()
    if(id==='line')batch.at().box(0,0,.5,.02,.02,1,surface('#e8e6dc'))
    else build(shapes.find(s=>s.id===id).recipe,batch.at(),level)
    const g=batch.geometry()
    g.computeBoundingBox()
    const {min,max}=g.boundingBox
    if(!level)metres.set(id,{wide:max.x-min.x,tall:max.y,deep:max.z-min.z})
    geometries.set(key,g)
  }
  return geometries.get(key)
}

// What the last map showed. A new map around the same place starts with these.
let shown=[]

export class PlacedView{
  constructor(scene,world,material){
    Object.assign(this,{scene,world,material,meshes:new Map(),items:[],left:[],why:{}})
    world.afloat=[]
  }
  // Why this model is not to be seen here now: the conditions of the spot, or the one of the moment.
  reason(id){
    const here=this.items.filter(o=>o.id===id)
    if(here.some(o=>o.out))return []
    if(!here.length)return reasons(this.why[id]||{})
    const why={}
    for(const o of here)if(o.waits)note(why,o.waits,o.waits.got)
    return reasons(why)
  }
  // One kind per frame, so that arriving somewhere does not stutter.
  scan(game){
    const month=new Date(game.ms+(game.zoneOffset||0)).getUTCMonth()+1
    const navigation=this.world.water?.tiles?chart(this.world):null
    if(this.navigation!==navigation||this.month!==month){
      Object.assign(this,{navigation,month,items:[],left:navigation?[...rows]:[]})
      this.why={}
    }
    const row=this.left.shift()
    if(!row)return
    // A model that is not in the game yet waits quietly for its turn.
    if(!shapes.some(s=>s.id===row.id)){note(this.why[row.id]={},{rule:row.id+'.model',text:'a model in the game'});return}
    const why=this.why[row.id]={}
    // Only what belongs here is worth building.
    if(!place(this.world,{...row,most:1},month,this.items,undefined,why).length)return
    geometryOf(row.id)
    const l=this.world.limit,first=shown.filter(s=>s.id===row.id).map(s=>({...mapPoint(this.world,s),luck:s.luck}))
      .filter(p=>p.x>l.x0+30&&p.x<l.x1-30&&p.z>l.z0+30&&p.z<l.z1-30)
    this.items.push(...place(this.world,row,month,this.items,metres.get(row.id),why,first))
  }
  update(game,eye){
    this.scan(game)
    const time=game.time,n=new Map(),m=new Matrix4(),afloat=[]
    const c=game.conditions||{},angle=c.angle||0,bow=Math.atan2(-Math.sin(angle),Math.cos(angle))+Math.PI
    const put=(id,x,y,z,yaw,size,stretch,pitch=0,level=0)=>{
      const key=id+level
      let mesh=this.meshes.get(key)
      if(!mesh){
        mesh=new InstancedMesh(geometryOf(id,level),this.material,16)
        mesh.frustumCulled=false
        this.scene.add(mesh)
        this.meshes.set(key,mesh)
      }
      const i=n.get(key)||0
      if(i>=16)return
      n.set(key,i+1)
      m.makeRotationX(-pitch)
      m.premultiply(new Matrix4().makeRotationY(yaw))
      if(stretch)m.scale({x:1,y:1,z:stretch})
      else m.scale({x:size,y:size,z:size})
      m.setPosition(x,y,z)
      mesh.setMatrixAt(i,m)
    }
    for(const o of this.items){
      o.waits=waits(o.row,game)
      o.out=!o.waits
      if(!o.out)continue
      const p=o.row.style==='loop'?onTrack(o,time*o.row.pace+o.start):{x:o.x,z:o.z,yaw:o.row.style==='anchor'?bow+Math.sin(time*.05+o.start)*.12:o.yaw}
      o.at=p
      const y=surfaceAt(this.world,p)
      if(y===null)continue
      afloat.push({x:p.x,z:p.z,yaw:p.yaw,half:o.r,wide:(metres.get(o.id)?.wide||4)*o.row.size/2})
      const d=distance(p,eye)
      if(d>Math.max(700,o.r*30))continue
      const bob=o.r<25?Math.sin(time*1.3+o.start)*.05:0
      // All details up close, a lighter model from farther away.
      put(o.id,p.x,y+bob,p.z,p.yaw,o.row.size,0,0,d<o.r*4+25?0:2)
      if(o.row.tow){
        const {id,behind,up}=o.row.tow,q=forward(p,p.yaw,-behind),rise=up+Math.sin(time*.4+o.start)*2
        put(id,q.x,y+rise,q.z,p.yaw,1,0,0,d<150?0:2)
        put('line',p.x,y+2.6,p.z,p.yaw+Math.PI,1,Math.hypot(behind,rise-2.6),Math.atan2(rise-2.6,behind))
      }
    }
    this.world.afloat=afloat
    for(const [id,mesh] of this.meshes){
      mesh.count=n.get(id)||0
      mesh.visible=mesh.count>0
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  dispose(){
    shown=this.items.map(o=>({id:o.id,luck:o.luck,...position(this.world,o)}))
    for(const m of this.meshes.values()){this.scene.remove(m);m.dispose()}
    this.world.afloat=[]
  }
}
