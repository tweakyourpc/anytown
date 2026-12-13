import {groundY,levelOf,roadAtHeight} from './elevation.js'
import {plateFor} from './plates.js'
import {distance,forward} from './math.js'
import {vehicleMesh,models} from './vehicles.js'
import {stockMesh,personMesh} from './people.js'
import {walkHeight} from './roads.js'
import {Batch} from './mesh.js'
import {rotor} from './props.js'

export function disposeObject(obj){
  obj.parent?.remove(obj)
  obj.traverse(child=>{
    child.geometry?.dispose()
    child.skeleton?.dispose()
  })
}

export class Actors {
  constructor(view,game){
    this.view=view;this.game=game
    this.items=new Map()
    const mill=game.world.props.find(p=>p.type==='windmill')
    if(mill){
      const b=new Batch()
      rotor(b.at())
      this.rotor=b.mesh(view.mat)
      this.rotor.position.set(mill.x,11.731,mill.z+.81)
      view.scene.add(this.rotor)
    }
  }
  update(firstPerson=false){
    const {view,game,items}=this
    const {focus,time,world,player,vehicle}=game
    const effects=game.effects={glows:[],pools:[],shades:[]}
    if(this.rotor)this.rotor.rotation.z=time*.961
    const seen=new Set()
    const figure=(p,car,visible=true)=>{
      if(!visible)return
      const d=distance(focus,p)
      if(d>(car?110:64))return
      const item=items.get(p)
      const high=d<(car?33:20)+(item?.high?4:0)
      if(car&&!p.animal&&!p.plate)p.plate=plateFor(world,p)
      const type=p.type||'person'
      let obj=item?.obj
      if(!obj || item.high!==high||item.color!==p.color||item.type!==type){
        if(obj)disposeObject(obj)
        obj=car?(p.animal?stockMesh(p,view.mat,high):vehicleMesh(p,view.mat,view.book,high)):personMesh(p,view.mat,high)
        view.scene.add(obj)
        items.set(p,{obj,high,color:p.color,type})
      }
      seen.add(p)
      const floor=p.riding?p.riding.type==='horse'?.734:.653:car?.036:walkHeight(world,p)
      const y=levelOf(world,p)
      const next=car?forward(p,p.yaw,1.8):null
      const pitch=car&&(world.relief||world.bridges)?Math.atan2(y-groundY(world,next)-(roadAtHeight(world,{...next,yaw:p.yaw,deck:p.deck})?.y||0),1.8):0
      obj.position.set(p.x,y+floor+(p.lift||0)+(!car&&floor>.1?Math.min(.95,game.conditions.depth)*.89:0),p.z)
      obj.scale.setScalar(p.scale||1)
      obj.rotation.set((p.flip||0)+pitch,p.yaw,p.stun?Math.min(1,p.stun)*(p.health?.39:1.36):(p.bank||0),'YXZ')
      obj.userData.pose(time)
      const [w,l]=car?models[p.type].size:[.8,.9]
      effects.shades.push({pos:[p.x,0,p.z],yaw:p.yaw,w:w*(car?1.48:1.1),d:l*1.31,amount:p.lift?.24:.95})
      if(car&&p.condition<.7){
        const rear=forward(p,p.yaw,-l*.44)
        effects.glows.push({pos:[rear.x,1+y,rear.z],color:'#ff6633',size:2.8,intensity:.55+.36*Math.sin(time*9)})
        obj.rotation.z+=.07*(1-p.condition)
      }
      if(car && !p.animal && (p.ai || p===vehicle || p.police)){
        const beams=forward(p,p.yaw,l*.47)
        if(p===vehicle)effects.beams={...beams,y,yaw:p.yaw}
        const front=forward(p,p.yaw,l*.5+1.47)
        effects.pools.push({...front,color:'#ffedb8',r:3.64,amount:.48})
        for(const s of [-1,1]){
          const light=forward(p,p.yaw,l*.5+.058,.31*w*s)
          effects.glows.push({pos:[light.x,y+.769+(p.lift||0),light.z],color:'#ffedc6',size:2.142,intensity:.69})
          const back=forward(p,p.yaw,-l*.5-.052,.321*w*s)
          effects.glows.push({pos:[back.x,y+.762+(p.lift||0),back.z],color:'#ff1c0c',size:1.53,intensity:.51})
          if(p.hazards&&(time*1.4)%1<.5){
            effects.glows.push({pos:[light.x,y+.769+(p.lift||0),light.z],color:'#ff9a1f',size:2.5,intensity:1.6})
            effects.glows.push({pos:[back.x,y+.762+(p.lift||0),back.z],color:'#ff9a1f',size:2.5,intensity:1.6})
          }
        }
        if(p.police){
          const color=Math.sin(time*15)>0?'#186aff':'#ff2414'
          effects.glows.push({pos:[p.x,y+1.737,p.z],color,size:5,intensity:1.51})
          effects.pools.push({x:p.x,z:p.z,color,r:6,amount:.95})
        }
      }
    }
    for(const p of game.people)figure(p,false)
    for(const v of game.cars)figure(v,true,v!==vehicle||!firstPerson)
    player.riding=vehicle?.animal?vehicle:null
    figure(player,false,(!vehicle||vehicle.animal) && !firstPerson)
    for(const [p,{obj}] of items)if(!seen.has(p)){disposeObject(obj);items.delete(p)}
  }
  dispose(){
    if(this.rotor)disposeObject(this.rotor)
    for(const {obj} of this.items.values())disposeObject(obj)
    this.items.clear()
  }
}
