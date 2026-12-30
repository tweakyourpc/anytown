import {InstancedMesh,Matrix4} from 'three'
import {Batch} from './mesh.js'
import {drawProp} from './props.js'
import {groundY} from './elevation.js'
import {distance} from './math.js'
import {build} from './engine/shapes/kit.js'
import {streetClock} from './streetscape.js'
import {shapes} from './engine/shapes/index.js'

// The same joinery in the color of its shop: every green of the model becomes a shade of that color.
function painted(k,color){
  const want=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),own=Object.create(k)
  own.paint=(c,...rest)=>{
    const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
    if(g<=r||g<=b)return k.paint(c,...rest)
    return k.paint('#'+want.map(v=>Math.min(255,Math.round((v+8)*g/95)).toString(16).padStart(2,'0')).join(''),...rest)
  }
  return own
}

function geometry(code,minute){
  const [id,color]=code.split(':')
  const batch=new Batch()
  if(id==='simplePole'){
    drawProp(batch,{type:'flag',size:.83,x:0,z:0,yaw:0},null,1)
    return batch.geometry()
  }
  const recipe=shapes.find(s=>s.id===id).recipe
  build(k=>recipe(color?painted(k,color):k,minute),batch.at())
  return batch.geometry()
}

export class StreetObjects{
  constructor(scene,material,world){
    this.scene=scene
    this.material=material
    this.world=world
    this.meshes=new Map()
    this.fixed=[streetClock(world)].filter(Boolean)
    for(const p of world.props)if(p.type==='flag'&&p.detailed)this.fixed.push({...p,id:'flagpole'})
  }
  update(point,details){
    const groups=new Map(),matrix=new Matrix4()
    for(const p of this.fixed.concat(details)){
      const d=distance(p,point),pole=p.id==='flagpole'
      if(d>(pole?320:40)||p.seasonal&&(this.month<2||this.month>10))continue
      const id=pole&&d>40?'simplePole':p.id
      if(!groups.has(id))groups.set(id,[])
      groups.get(id).push(p)
    }
    for(const m of this.meshes.values())m.visible=false
    for(const [id,items] of groups){
      let mesh=this.meshes.get(id)
      if(!mesh){
        mesh=new InstancedMesh(geometry(id,this.minute),this.material,64)
        this.meshes.set(id,mesh)
        this.scene.add(mesh)
      }
      if(id==='streetclock'&&mesh.userData.minute!==this.minute){
        if(mesh.userData.minute!==undefined){
          mesh.geometry.dispose()
          mesh.geometry=geometry(id,this.minute)
        }
        mesh.userData.minute=this.minute
      }
      mesh.visible=true
      mesh.count=Math.min(items.length,64)
      for(let i=0;i<mesh.count;i++){
        const p=items[i]
        matrix.makeRotationY(p.yaw)
        if(p.scale)matrix.scale({x:p.scale,y:p.sy,z:1})
        matrix.setPosition(p.x,groundY(this.world,p.base||p)+(p.y||0),p.z)
        mesh.setMatrixAt(i,matrix)
      }
      mesh.instanceMatrix.needsUpdate=true
      mesh.computeBoundingSphere()
    }
  }
  dispose(){
    for(const m of this.meshes.values()){
      this.scene.remove(m)
      m.geometry.dispose()
      m.dispose()
    }
  }
}
