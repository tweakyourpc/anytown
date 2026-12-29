import {clearSpot} from './world.js'
import {ride} from './traffic.js'
import {models} from './vehicles.js'
import {utcOffset} from './sky.js'

// Where the player is, kept for this tab, so that a refresh does not lead back to Main Street.
const key='anytown-here'
const spot=p=>({x:p.x,z:p.z,yaw:p.yaw||0,deck:p.deck||0})

// How this world can be opened again, or null for a map file, a test track or a sample.
function door(world,trip,packs){
  if(trip)return {how:'map',place:trip.meta,half:trip.half,center:{x:world.center.x,z:world.center.z}}
  if(world.falls)return {how:'falls',id:world.id}
  if(world.id==='country')return {how:'home',seed:world.seed}
  return packs.includes(world.id)?{how:'pack',id:world.id}:null
}
export function note(game,cam,trip,packs){
  const {world,vehicle:v,drone,transit}=game,to=!game.returnToDeck&&!game.exhibit&&door(world,trip,packs)
  if(!to)return null
  const here={...to,name:world.name,body:spot(transit?.stop?.entry||game.body),view:{mode:cam.mode,heading:cam.heading,alt:cam.alt}}
  if(drone)Object.assign(here,{drone:{...spot(drone),y:drone.y},view:{...here.view,mode:cam.ground?.mode||'block'}})
  else if(transit)here.view={}
  const own=game.cars[0]
  if(own?.id==='mazda'&&own!==v)here.car=spot(own)
  if(v&&v!==game.riding&&!v.animal)here.vehicle={id:v.id,type:v.type,color:v.color,owned:!!v.owned,rented:!!v.rented,boat:!!v.boat}
  if(game.target&&!game.job)here.target={x:game.target.x,z:game.target.z,name:game.target.name,town:game.target.town}
  if(!game.liveClock)here.clock={ms:game.ms,rate:game.rate}
  if(!game.profile.liveWeather)here.weather=game.weather
  return here
}
export function keep(here,store){
  try{if(here)store().setItem(key,JSON.stringify(here));else store().removeItem(key)}catch{ /* Without storage a refresh starts at home. */ }
}
export function recall(store){
  try{
    const here=JSON.parse(store().getItem(key)),{body}=here
    return ['map','falls','home','pack'].includes(here.how)&&[body.x,body.z,body.yaw].every(Number.isFinite)?here:null
  }catch{return null}
}
// Puts the player back into the world that was opened again.
export function settle(game,here){
  const {world,player,walking}=game,{body,vehicle:was,car}=here
  // A new version of the map can have a house where one stood.
  const at=here.drone?body:{...body,...clearSpot(world,body,.4,14)||world.spawn}
  if(game.vehicle)game.vehicle=null
  Object.assign(player,at,{wantedYaw:at.yaw,speed:0})
  const own=game.cars.find(c=>c.id==='mazda')
  if(own&&car)Object.assign(own,car,{heading:car.yaw})
  if(was?.boat&&models[was.type])game.boardAt({...body,type:was.type})
  else if(was&&models[was.type]&&!walking){
    let v=was.id==='mazda'&&own
    if(!v){
      game.cars=game.cars.filter(c=>c.id!==was.id&&Math.hypot(c.x-body.x,c.z-body.z)>5)
      game.cars.push(v=Object.assign(ride(was.type,body,was.id,was.color,was.owned),was.rented?{rental:true,rented:true}:{}))
    }
    Object.assign(v,body,{heading:body.yaw})
    game.enter(v)
  }
  if(here.clock){
    Object.assign(game,{liveClock:false},here.clock)
    game.zoneOffset=utcOffset(game.ms,world)
  }
  if(here.weather)game.changeWeather(here.weather)
  if(here.target)game.setTarget(here.target)
}
