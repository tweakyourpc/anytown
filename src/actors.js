import {nozzles,wears} from './jetpack.js'
import {groundY,levelOf,roadAtHeight} from './elevation.js'
import {plateFor} from './plates.js'
import {distance,forward} from './math.js'
import {vehicleMesh,models} from './vehicles.js'
import {personMesh} from './people.js'
import {beastMesh} from './beasts.js'
import {species} from './species.js'
import {walkHeight} from './roads.js'
import {Batch} from './mesh.js'
import {dressFor,warmth} from './climate.js'
import {rotor} from './props.js'

export function disposeObject(obj){
  obj.parent?.remove(obj)
  obj.traverse(child=>{
    child.geometry?.dispose()
    child.skeleton?.dispose()
  })
}

// On foot, on a horse and in a boat the player is drawn. In a car nobody is, or the head comes
// through the roof. Always true or false: figure() draws anyone it gets no answer for.
export const showsPlayer=vehicle=>!vehicle||!!(vehicle.animal||vehicle.boat)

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
  // `stage` is for the opening: extra people, a car with its lights on, and who has to keep out of the picture.
  update(firstPerson=false,focus=this.game.focus,stage=null){
    const {view,game,items}=this
    const {time,world,player,vehicle}=game
    const effects=game.effects={glows:[],pools:[],shades:[]}
    if(this.rotor)this.rotor.rotation.z=time*.961
    // Clothes follow the weather, in steps, so that nobody changes back and forth.
    const degrees=Math.round(warmth(game)/3)*3
    const seen=new Set()
    const figure=(p,car,visible=true)=>{
      if(!visible)return
      const d=distance(focus,p)
      if(d>(p.boat?330:car?110:64))return
      const item=items.get(p)
      const high=d<(p.boat?70:car?33:20)+(item?.high?4:0)
      if(car&&!p.animal&&!p.boat&&!p.plate)p.plate=plateFor(world,p)
      if(!car||p.boat&&p.ai)p.dress=dressFor(degrees,p.id||'traveler')
      const type=(p.type||'person')+(p.dress||'')+(p.boat&&p.ai?' with crew':'')+(p.phones?' listening':'')+(p.flying?' flying':'')+(p.jet?' jetpack':'')
      let obj=item?.obj
      if(!obj || item.high!==high||item.color!==p.color||item.type!==type){
        if(obj)disposeObject(obj)
        obj=car?(p.animal?beastMesh(p,species[p.type]||species.horse,view.mat,high):vehicleMesh(p,view.mat,view.book,high)):personMesh(p,view.mat,high)
        view.scene.add(obj)
        items.set(p,{obj,high,color:p.color,type})
      }
      seen.add(p)
      const floor=p.boat?0:p.riding?p.riding.type==='horse'?.67:.55:car?.036:walkHeight(world,p)
      const y=levelOf(world,p)
      const next=car?forward(p,p.yaw,1.8):null
      const pitch=car&&!p.boat&&(world.relief||world.bridges)?Math.atan2(y-groundY(world,next)-(roadAtHeight(world,{...next,yaw:p.yaw,deck:p.deck})?.y||0),1.8):0
      obj.position.set(p.x,y+floor+(p.lift||0)+(!car&&floor>.1?Math.min(.95,game.conditions.depth)*.89:0),p.z)
      obj.scale.setScalar(p.scale||1)
      obj.rotation.set((p.flip||0)+pitch,p.yaw,p.stun?Math.min(1,p.stun)*(p.health?.39:1.36):(p.bank||0),'YXZ')
      obj.userData.pose(time)
      const [w,l]=car?models[p.type].size:[.8,.9]
      if(p.boat){
        if(models[p.type].paddle)return
        // Red to port, green to starboard.
        for(const s of [-1,1]){const q=forward(p,p.yaw,l*.38,.3*w*s);effects.glows.push({pos:[q.x,y+1.1+l*.05,q.z],color:s<0?'#37ff7a':'#ff2f22',size:1.1,intensity:.55})}
        return
      }
      effects.shades.push({pos:[p.x,0,p.z],yaw:p.yaw,w:w*(car?1.48:1.1),d:l*1.31,amount:p.lift?.24:.95})
      if(car && !p.animal && (p.ai || p===vehicle || p===stage?.lit)){
        const beams=forward(p,p.yaw,l*.47)
        if(p===vehicle||p===stage?.lit)effects.beams={...beams,y,yaw:p.yaw}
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
      }
    }
    for(const p of stage?.cast||[])figure(p,false)
    for(const p of game.people)figure(p,false,!stage?.off(p))
    for(const v of game.cars)figure(v,true,(v!==vehicle||!firstPerson)&&!stage?.off(v))
    for(const v of game.boats||[])figure(v,true,v!==vehicle||!firstPerson||v.boat)
    player.riding=vehicle?.animal?vehicle:null
    // An animal with a rider does not graze.
    if(this.rode&&this.rode!==player.riding)this.rode.ridden=false
    if(this.rode=player.riding)this.rode.ridden=true
    player.paddles=vehicle&&models[vehicle.type]?.paddle?vehicle:null
    player.flying=game.drone&&!vehicle&&!game.transit?game.drone:null
    player.jet=wears(game)?game.jet||{fire:0}:null
    figure(player,false,!firstPerson&&showsPlayer(vehicle))
    if(player.jet?.fire>.05)for(const q of nozzles(player))effects.glows.push({pos:[q.x,levelOf(world,player)+(player.lift||0)+.62,q.z],color:'#ffb347',size:1.1+player.jet.fire,intensity:.5+player.jet.fire*.5})
    for(const [p,{obj}] of items)if(!seen.has(p)){disposeObject(obj);items.delete(p)}
  }
  dispose(){
    if(this.rotor)disposeObject(this.rotor)
    for(const {obj} of this.items.values())disposeObject(obj)
    this.items.clear()
  }
}
