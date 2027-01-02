import {goldenHour} from './falls.js'
import {baseSpot,nameNear,wallRoute} from './wall.js'
import {conversation,impacts} from './encounters.js'
import {herds} from './herd.js'
import {clamp,random,forward,direction,distance,lerp,mod,project} from './math.js'
import {prepare,blocked,clearSpot,closestRoad,route} from './world.js'
import {deck,groundY,levelOf,roadAtHeight} from './elevation.js'
import {ride,population,moveNPCs,trafficLevel,walkingMode} from './traffic.js'
import {backToRoad,touchesVehicle,updateMovement} from './driving.js'
import {settle,within} from './drone.js'
import {aloft} from './jetpack.js'
import {frontDoor,jumpSeat} from './ramp.js'
import {allowed,boatFor} from './boat-rules.js'
import {launchSpot,lookout,freeWater,moveBoats,open,sail} from './boats.js'
import {reach} from './rails.js'
import {pass} from './tunnels.js'
import {models} from './vehicles.js'
import {crashes} from './collisions.js'
import {twilight,atHour,utcOffset,lowSun,sunAt} from './sky.js'
import {checkJob,cancelJob,jobLabel} from './jobs.js'
import {defaultAppearance} from './people.js'
import {enterStairs,metroAction,metroPrompt,tickMetro} from './metro.js'
import {Streets,clockStep} from './new-year.js'
import {deckDesigns} from './workshop.js'
import {circuit} from './circuit.js'

import {severe} from './season.js'
import {weather,manual} from './climate.js'
export {weather}
export const clockRates=[0,1,12,60,600,6000]
export const styles=['Normal','Pixel','ASCII','Cyber','Cinema','16-Bit']
export const sayings=[
  'The county put in a stoplight. Now our rush hour lasts a full minute.',
  'They’re showing a western at the Rialto. Stay through the credits.',
  'If you’re looking for Marv, try the hardware store. He knows everyone’s order by heart.',
  'Old Pete used to give us sweet corn in July. He never could count change.',
  'See that water tower? Folks used to climb it to hear the ball game on the radio.',
  'I hear the old combine still runs. Head south past the lights, then hang a right by the barn.',
  'June makes the pie. Her dog handles quality control.',
  'Keep an eye on the clouds. Cows don’t usually travel by air.',
  'You can still see the dent in that pickup where somebody met a mailbox.'
]
export const rentalPrice=v=>(v.type==='van'||v.type==='pickup')?49:29
export function newProfile(){
  return {harvest:0,metres:0,surveys:0,unlocked:[],appearance:defaultAppearance(),color:'#16716f',seed:'Anytown',flags:{}}
}

export class Simulation{
  constructor(world,profile=newProfile(),emit=()=>{},now=Date.now()){
    this.world=world
    this.profile=profile
    this.emit=emit
    this.time=0;this.ms=twilight(now,world);this.rate=12
    this.flowTime=0;this.flowPaused=false;this.fallsPitch=.012
    if(world.falls){
      this.ms=world.opening||goldenHour
      this.rate=0
      this.flowTime=0
      this.flowPaused=false
      this.fallsPitch=.012
    }
    this.zoneOffset=utcOffset(this.ms,world)
    this.liveClock=false
    this.weather=world.falls?world.weather||'Clear':'After rain'
    this.conditions=manual(this.weather)
    this.report=null
    ;[this.cloud,this.rain,this.fog,this.wet]=weather[this.weather]
    this.tornado=null
    this.accidentUntil=0
    this.styleIndex=0
    this.rng=random(world.seed+'-anytown')
    Object.assign(this,population(world,profile))
    this.vehicle=null;this.drone=null;this.boats=[]
    this.onRoad=true;this.street=''
    this.target=null;this.path=[];this.autopilot=false;this.next=0
    this.job=null;this.holdUntil=0;this.itinerary=[];this.portal=null
    this.radarTime=0
    this.cruiseHeight=Math.min(455,world.buildings.reduce((h,b)=>Math.max(h,b.height+9),39))
  }
  get body(){return this.vehicle||this.player}
  get focus(){return this.drone||this.body}
  get walking(){return !!this.world.falls||this.profile.mode===walkingMode}
  configurePlay(mode,traffic=this.profile.traffic||'Light'){
    const previous=trafficLevel(this.profile),wasWalking=this.walking
    this.profile.mode=mode
    this.profile.traffic=traffic
    if(previous!==trafficLevel(this.profile)||wasWalking!==this.walking){
      if(this.walking){
        if(!this.drone)this.endTrip(false)
        if(this.job?.vehicle)this.cancelJob()
        const v=this.vehicle
        if(v){
          Object.assign(this.player,{x:v.x,z:v.z,yaw:v.yaw,wantedYaw:v.yaw,speed:0,deck:v.deck||0})
          v.speed=0
          this.vehicle=null
        }
        this.garage=this.cars.filter(c=>c.owned)
      }
      const fresh=population(this.world,this.profile,this.body).cars
      const keep=wasWalking?this.garage||[]:this.cars.filter(c=>c===this.vehicle||c.owned||c.id===this.job?.vehicle)
      const cars=fresh.map(c=>keep.find(v=>v.id===c.id)||c)
      for(const v of keep)if(!cars.includes(v))cars.push(v)
      this.cars=this.walking?[]:cars.filter(c=>keep.includes(c)||!keep.some(v=>distance(v,c)<5))
      if(!this.walking&&!this.vehicle){
        const spot=clearSpot(this.world,this.player,.36,10,this.cars.find(c=>touchesVehicle(this.player,c)))
        if(spot)Object.assign(this.player,spot)
      }
      this.emit('scenery')
      if(this.walking&&!this.drone)this.emit('camera','first')
    }
    this.emit('save')
  }
  // The drone opens a ring on the nearest road below, and the player steps out of
  // it with the car. Streets it has flown past are loaded first (travel.js).
  summon(){
    if(!this.drone||this.transit||this.crossing)return
    if(this.riding){this.message('Get off first. Then open a portal.');return}
    this.crossing={x:this.drone.x,z:this.drone.z}
    this.message('Opening a portal below…',30)
    this.arrive()
  }
  arrive(){
    const c=this.crossing
    if(!c||!within(this.world,c,this.roams?300:0))return
    this.crossing=null
    // Over open water, with no road close by, the way down leads onto a boat.
    if(open(this.world,c,6)&&![...this.world.streets.near(c,130)].length){
      const type=boatFor(this.world,c),at=type&&freeWater(this,{type,...c,yaw:this.drone.yaw||0},30)
      if(!type)this.message(allowed(this.world,c).why||'No boats here.',8)
      if(at){
        this.emit('camera','return')
        this.boardAt({...at,type})
        this.showRing(this.vehicle)
        this.message('Your '+(type==='runabout'?'boat':models[type].name.toLowerCase())+' is waiting for you. Steer with WASD. The car meets you when you go ashore.',8)
        return
      }
    }
    const {body,player,vehicle:was}=this,vehicle=was?.boat?null:was,from={...body}
    if(was?.boat){this.vehicle=null;Object.assign(player,{x:was.x,z:was.z})}
    const car=!vehicle&&!this.walking&&(was?.carries||this.cars.find(v=>v.owned&&distance(v,player)<60))
    const mover=vehicle||player
    Object.assign(mover,{x:c.x,z:c.z,deck:0,speed:0})
    // From the air the nearest road is the one seen from there: the bridge, not what is under it.
    if(!backToRoad(this,mover,null,1500,car)){
      Object.assign(body,from);this.vehicle=was
      this.message('No road near enough down there. Fly closer to land and try again.',6)
      return
    }
    if(vehicle)Object.assign(player,{x:vehicle.x,z:vehicle.z,deck:vehicle.deck||0})
    if(car)Object.assign(car,{...forward(player,player.yaw,6.5),yaw:player.yaw,deck:player.deck||0,speed:0,edge:null,previous:null})
    this.emit('camera','return')
    this.showRing(mover,vehicle||car?1.5:1)
    this.message('You stepped out of the portal'+(vehicle&&!vehicle.animal||car?', car and all.':'.'),6)
  }
  showRing(from,size=1.5){
    this.closeRing()
    const prop={type:'portal',...forward(from,from.yaw,-6),yaw:from.yaw,size}
    this.world.props.push(prop)
    this.ring={prop,world:this.world,until:this.time+7}
    this.setTarget(null)
    this.emit('portal',{kind:'local',name:'',arrived:true})
    this.emit('scenery')
  }
  // ---- on the water
  boardAt(at,from=null){
    const car=this.vehicle&&!this.vehicle.boat&&!this.vehicle.animal?this.vehicle:this.vehicle?.carries||this.cars.find(v=>v.owned&&distance(v,this.player)<90)
    let boat=from||this.boats.find(b=>b.yours)
    if(!boat){boat={id:'my-boat',type:'runabout',yours:true,boat:true,color:this.profile.color||'#348a88',shade:.3,speed:0};this.boats.push(boat)}
    if(at)Object.assign(boat,at,{speed:0,vx:0,vz:0})
    this.endTrip(false)
    if(this.vehicle)this.vehicle.speed=0
    Object.assign(boat,{ai:false,boat:true,wheel:0,carries:car||boat.carries||null})
    this.vehicle=boat
    Object.assign(this.player,{x:boat.x,z:boat.z,yaw:boat.yaw,speed:0,crouch:false})
    sail(this,{},1/60)
    this.emit('sound','door')
  }
  goAshore(){
    const v=this.vehicle
    if(Math.abs(v.speed)>5){this.message('Slow down to go ashore.');return}
    const spot=clearSpot(this.world,v,.4,Math.max(12,models[v.type].size[1]*.6+9))
    if(!spot){this.message('Steer closer to the shore to get out.');return}
    v.speed=0;this.vehicle=null
    Object.assign(this.player,spot,{speed:0,deck:0,yaw:direction(v,spot),wantedYaw:direction(v,spot)})
    this.emit('sound','step');this.emit('save')
    const car=v.carries
    v.carries=null
    if(car&&!this.walking&&distance(car,this.player)>220){
      const from={...car}
      this.vehicle=car;Object.assign(car,{x:spot.x,z:spot.z,deck:0,speed:0})
      const found=backToRoad(this,car,0,1500)
      this.vehicle=null
      if(found){
        if(!this.cars.includes(car))this.cars.push(car)
        this.setTarget({x:car.x,z:car.z,name:'Your car'});this.message('Ashore. Your car is waiting on the nearest road. It is marked on the map.',6)
      }else Object.assign(car,from)
    }else this.message('Ashore.',2)
  }
  // A low sun over open water, from a boat turned towards it.
  watchSun(dawn){
    if(this.transit||this.riding||this.drone)return false
    this.liveClock=false
    const time=lowSun(this.ms,this.world,dawn),{dir}=sunAt(time,this.world.lat,this.world.lon)
    const at=lookout(this,Math.atan2(dir[0],dir[2]))
    if(!at)return false
    this.ms=time;this.rate=12;this.zoneOffset=utcOffset(this.ms,this.world)
    this.changeWeather('Clear')
    this.boardAt({...at})
    this.message((dawn?'Sunrise':'Sunset')+' on the water. Stay a while, or take the boat out with WASD.',7)
    return true
  }
  closeRing(){
    const at=this.ring&&this.ring.world===this.world?this.world.props.indexOf(this.ring.prop):-1
    if(at>=0){this.world.props.splice(at,1);this.emit('scenery')}
    this.ring=null
  }
  // A physical ring you walk, drive or fly through. kind:'local' teleports to
  // another point in this world; kind:'district' loads a new district on exit.
  openPortal(dest){
    if(this.transit)return
    if(this.portal){
      const i=this.world.props.indexOf(this.portal.prop)
      if(i>=0)this.world.props.splice(i,1)
      this.portal=null
    }
    const focus=this.focus
    // The ring always opens near the player on reachable ground, whatever the
    // destination: same-city exits resolve to a walkable point near the pin
    // (pins often sit inside the destination building's footprint).
    let at=null
    for(const d of [7,5,10,13,4,16]){
      const p=forward(focus,focus.yaw,d)
      if(!blocked(this.world,p,1.1)){at={...p,yaw:focus.yaw};break}
    }
    if(!at)at={...clearSpot(this.world,forward(focus,focus.yaw,7),1.1,14)||forward(focus,focus.yaw,7),yaw:focus.yaw}
    if(dest.kind==='local'){
      dest=this.upon(dest)
      // Keep the pin as chosen, and resolve a walkable exit near it. Pins sit
      // at the middle of a building's footprint as often as beside it. The
      // clearance is re-checked at travel time for the body that crosses.
      at.destPin={x:dest.x,z:dest.z,deck:dest.deck}
      const spot=clearSpot(this.world,{x:dest.x,z:dest.z},.55,40)
      at.destX=spot?spot.x:dest.x;at.destZ=spot?spot.z:dest.z
    }
    const prop={type:'portal',x:at.x,z:at.z,yaw:at.yaw,size:1}
    this.world.props.push(prop)
    this.portal={...at,prop,kind:dest.kind,meta:dest.meta,name:dest.name||'Portal',level:levelOf(this.world,at)}
    this.message('Portal open — through the ring to '+this.portal.name+'.',5)
    this.emit('scenery')
  }
  // A pin named after a bridge means the road on top of it, not the shore below.
  upon(dest){
    let best=null
    for(const s of dest.name?this.world.streets.near(dest,250):[]){
      if(!s.bridge||s.name!==dest.name||s.width<6)continue
      const foot=project(dest,s.a,s.b)
      if(!best||foot.d<best.d)best={d:foot.d,x:foot.x,z:foot.z,deck:deck(s,foot.t,foot)}
    }
    return best?{...dest,...best}:dest
  }
  checkPortal(){
    const p=this.portal
    if(!p)return
    const focus=this.focus
    const dx=focus.x-p.x,dz=focus.z-p.z
    const along=dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw),lat=dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw)
    // Ground-bound travelers are always at ring height by construction; only
    // the drone has a real altitude to gate on (its y is height above ground).
    const heightOk=!this.drone||Math.abs((focus.base??groundY(this.world,focus))+focus.y-p.level-2)<2.2
    const crossed=this._portalAlong!==undefined&&this._portalAlong*along<=0
    this._portalAlong=along
    if(heightOk&&Math.abs(lat)<1.9&&(crossed||Math.abs(along)<1.2))this.usePortal()
  }
  usePortal(){
    const p=this.portal
    if(!p)return
    if(p.kind==='local'){
      const pin=p.destPin||{x:p.destX,z:p.destZ}
      // Fit the exit to the body that actually crosses: a pedestrian needs a
      // shoulder's width, a car needs its half-length clear of every wall or
      // the front and rear collision probes wedge it inside the building.
      const clearance=this.vehicle?Math.max(.8,models[this.vehicle.type].size[1]/2):.5
      let spot=clearSpot(this.world,pin,clearance,120)
      if(!spot)spot=clearSpot(this.world,pin,.5,120)
      if(!spot){
        this.message('The far side of the portal is blocked — open it somewhere else.',5)
        return
      }
      p.destX=spot.x;p.destZ=spot.z
      const focus=this.focus
      // Land the crossing body exactly on the exit: deriving the shift from the
      // ring centre offset the arrival by however far past the ring you were,
      // which is what pushed cars through a wall next to the pin.
      const dx=spot.x-focus.x,dz=spot.z-focus.z
      this.portal=null;this._portalAlong=undefined
      const i=this.world.props.indexOf(p.prop)
      if(i>=0)this.world.props.splice(i,1)
      for(const o of [this.player,this.vehicle,this.drone])if(o){o.x+=dx;o.z+=dz}
      if(pin.deck!=null&&!this.drone)for(const o of [this.player,this.vehicle])if(o)o.deck=pin.deck
      // Safety net for a parked car or a wall edge: step the whole party out.
      const free=clearSpot(this.world,{x:focus.x,z:focus.z},clearance*.8,12)
      if(free&&(free.x!==focus.x||free.z!==focus.z)){
        const ex=free.x-focus.x,ez=free.z-focus.z
        for(const o of [this.player,this.vehicle,this.drone])if(o){o.x+=ex;o.z+=ez}
      }
      this.setTarget(null)
      this.message('Through the portal · '+p.name,5)
      this.emit('portal',p)
      this.emit('scenery')
      return
    }
    this.portal=null;this._portalAlong=undefined
    const i=this.world.props.indexOf(p.prop)
    if(i>=0)this.world.props.splice(i,1)
    this.emit('portal',p)
    this.emit('scenery')
  }
  previewDesign(sku){
    const room=this.world.foundry
    if(!room||room.exhibit?.stage===3||this.scan||this.vehicle||this.drone||this.transit)return false
    const item=deckDesigns.find(d=>d.sku===sku)
    if(sku&&!item)return false
    if(!item)delete room.exhibit
    else room.exhibit={...item,stage:0,angle:item.vehicle?-.91:item.species?-.7:-.38}
    return true
  }
  rotateDesign(delta){
    const ex=this.world.foundry?.exhibit
    if(!ex)return
    ex.angle=(ex.angle+delta)%(Math.PI*2)
    if(this.foundryCar)this.foundryCar.yaw=ex.angle
  }
  materialize(){
    const ex=this.world.foundry?.exhibit
    if(!ex||ex.stage!==0||this.scan||this.vehicle||this.drone||this.transit)return false
    this.scan={elapsed:0,reverse:false}
    this.say('Computer','Materializing '+ex.label+'.')
    return true
  }
  clearFoundry(){
    const ex=this.world.foundry?.exhibit
    if(ex?.stage!==3||this.vehicle||this.drone||this.transit||this.scan)return false
    this.foundryCar=null
    this.scan={elapsed:0,reverse:true}
    return true
  }
  get projection(){
    const h=this.scan,ex=this.world.foundry?.exhibit
    if(!h)return ex?ex.stage===3?3:.76:-1
    return h.reverse?Math.max(-1,3-h.elapsed*2.8):Math.min(3,.76+h.elapsed*1.32)
  }
  advanceFoundry(dt){
    if(!this.scan)return
    this.scan.elapsed+=dt
    const room=this.world.foundry,ex=room.exhibit,t=this.projection
    ex.stage=Math.max(0,Math.floor(t))
    if(this.scan.reverse&&t<=-1){
      delete room.exhibit
      this.scan=null
      this.say('Computer','Design returned to memory.')
    }else if(!this.scan.reverse&&t>=3){
      this.scan=null
      if(ex.figure!=null)ex.demo={sku:ex.sku,mode:2,elapsed:0,night:false}
      if(ex.vehicle)this.foundryCar=ride(ex.vehicle,{...room,yaw:ex.angle},'warehouse-'+ex.sku,ex.color)
      this.say('Computer',ex.label+' ready.'+(ex.vehicle?' Select Test drive or walk up and press F.':''))
    }
  }
  startTestDrive(){
    const v=this.foundryCar
    if(!v||this.vehicle||this.drone||this.transit||this.scan)return
    const track=prepare(circuit())
    const trial=new Simulation(track,{...this.profile,mode:'Explore',traffic:'Off'},this.emit)
    trial.returnToDeck=this
    trial.setHour(16)
    trial.rate=0
    trial.changeWeather('Clear')
    trial.cloud=trial.rain=trial.fog=trial.wet=0
    const car=ride(v.type,track.spawn,v.id,v.color)
    trial.cars=[car]
    trial.vehicle=car
    trial.message('WASD to drive · Space to brake · F to return to the Foundry',7)
    this.emit('sound','door')
    this.emit('driveScene',trial)
  }
  walkHere(yaw){
    if(!this.walking||!this.drone)return
    const spot=clearSpot(this.world,this.drone,.45,20)
    if(!spot){this.message('Fly over open ground to start walking.');return}
    Object.assign(this.player,spot,{yaw,wantedYaw:yaw,deck:roadAtHeight(this.world,{...spot,deck:this.drone.y})?.y||0,speed:0})
    this.emit('camera','return')
  }
  get style(){return this.styleIndex}
  get clockText(){return new Date(this.ms+this.zoneOffset).toISOString().slice(11,19)}
  get timeText(){
    const t=new Date(this.ms+this.zoneOffset),h=t.getUTCHours()
    return (h%12||12)+':'+String(t.getUTCMinutes()).padStart(2,'0')+(h<12?' AM':' PM')
  }
  get objective(){
    if(this.autopilot)return this.drone?'Flying to '+this.target.name:'Driving to '+this.target.name
    if(this.job)return jobLabel(this)
    if(this.target)return this.target.name
    return ''
  }
  say(name,line){
    this.subtitle={name,line,until:this.time+Math.max(5.4,line.length*.061)}
    this.emit('say',this.subtitle)
  }
  message(text,duration=3.3){
    this.notice={text,until:this.time+duration}
    this.emit('message',text)
  }
  destinations(){
    if(this.stops)return this.stops
    // Animals are exhibits, not destinations: every zoo sign collapses to
    // the zoo itself (centroid of its signs). The signs stay in world.places
    // and clickable; they just never clutter the destination list.
    const list=[];let zoo=null
    for(const {name,x,z,role,extra} of this.world.places){
      if(extra)continue
      if(role==='zoo'){
        zoo??={name:'Anytown Zoo',x:0,z:0,role,n:0}
        zoo.n++;zoo.x+=x;zoo.z+=z
        continue
      }
      list.push({name,x,z,role})
    }
    if(zoo){zoo.x/=zoo.n;zoo.z/=zoo.n;delete zoo.n;list.push(zoo)}
    const streets=new Set()
    for(const s of [...this.world.segments].sort((a,b)=>b.len-a.len)){
      if(!s.name || streets.has(s.name)||s.len<7)continue
      streets.add(s.name);list.push({name:s.name,x:s.x,z:s.z,role:'street'})
    }
    this.stops=list
    return list
  }
  guideTo(p){return this.guide&&p&&distance(this.guide.to,p)<1?this.guide.left:null}
  // The same destination by a better way, without letting go of the wheel.
  reroute(){
    if(this.drone||this.wallPath||!this.target)return
    const path=route(this.world,this.focus,this.target,this.guideTo(this.target))
    if(path.length>1){this.path=path;this.next=0;this.lanes=null}
  }
  setTarget(p){
    this.endTrip(false)
    this.target=p?{x:p.x,z:p.z,name:p.name||'Map pin',town:p.town}:null
    this.wallPath=p&&!this.vehicle&&wallRoute(this.world,this.focus,p)
    this.path=this.wallPath||(p?route(this.world,this.focus,p,this.guideTo(p)):[])
    this.reading=p?.entry?.panel?p:null
    this.next=0
  }
  roadTrip(stops){
    this.itinerary=stops
    this.setTarget(stops[0])
  }
  checkTown(){
    if(!this.target?.town||this.drone||this.job||distance(this.body,this.target)>(this.itinerary[0]?.landmark?40:250))return
    const town=this.itinerary.shift()
    if(!town)return
    if(!town.landmark)this.world.name=town.name
    if(town.zone){this.world.zone=town.zone;this.zoneOffset=utcOffset(this.ms,this.world)}
    if(town.region)this.world.region=town.region
    if(town.country){this.world.country=town.country;this.world.nation=town.nation}
    this.setTarget(this.itinerary[0])
    this.emit('sound','success')
    this.message((town.landmark?'Arrived at ':'Welcome to ')+town.name+(this.target?' · Next stop, '+this.target.name:' · Trip complete'),6)
  }
  startTrip(){
    if(this.transit)return 'Return to street level first.'
    if(!this.target)return 'Choose a destination first.'
    if(this.walking&&!this.drone)return 'Launch the drone to fly this route.'
    if(!this.drone && (!this.vehicle ||this.vehicle.animal||this.vehicle.boat))return 'Get in a car or switch to the drone first.'
    if(this.target.town&&this.drone)return 'Return to your car to follow a road trip.'
    this.setTarget(this.target)
    if(this.drone&&!this.target.town)this.path=[{x:this.focus.x,z:this.focus.z},this.target]
    if(this.path.length<2){
      if(!this.drone)return 'No connected road to that stop.'
      this.path=[{x:this.focus.x,z:this.focus.z},this.target]
    }
    this.autopilot=true;this.next=0;this.lanes=null
    if(this.vehicle){this.vehicle.cleared=null;this.vehicle.waited=0}
    return ''
  }
  endTrip(arrived){
    if(!this.autopilot)return
    this.autopilot=false
    this.focus.speed=0
    if(arrived&&this.target?.town){
      this.message('Take the wheel to continue to '+this.target.name)
      return
    }
    if(arrived){
      this.message('Arrived · '+this.target.name)
      if(!this.job)this.setTarget(null)
    }
  }
  fly(enabled){
    if(this.transit||this.jumpseat)return
    this.endTrip(false)
    this.crossing=null
    // It takes off from where you stand, up on a bridge as well.
    this.drone=enabled?{x:this.body.x,z:this.body.z,y:29+Math.max(0,this.body.deck||0),deck:0,yaw:this.body.yaw,speed:0}:null
    if(this.vehicle)this.vehicle.speed=0
    if(this.target)this.setTarget(this.target)
  }
  get dateText(){return new Date(this.ms+this.zoneOffset).toISOString().slice(0,10)}
  setDate(value){
    const date=Date.parse(value+'T00:00:00Z')
    if(!Number.isFinite(date)||new Date(date).toISOString().slice(0,10)!==value)return false
    const time=mod(this.ms+this.zoneOffset,86400000)
    this.ms=date+time-utcOffset(date+time-this.zoneOffset,this.world)
    this.zoneOffset=utcOffset(this.ms,this.world)
    this.liveClock=false
    return true
  }
  restoreSunset(){
    this.ms=goldenHour
    this.liveClock=false
    this.rate=0
    this.zoneOffset=utcOffset(this.ms,this.world)
  }
  // Any moment in any year, by the clock of this place.
  setMoment(ms){
    this.ms=ms;this.liveClock=false;this.zoneOffset=utcOffset(ms,this.world)
    if(this.rate>12||!this.rate)this.rate=1
  }
  setHour(hour){
    this.liveClock=hour==='live'
    this.ms=this.liveClock?Date.now():hour==='dusk'||hour==='dawn'?twilight(this.ms,this.world,hour==='dawn'):atHour(this.ms,this.world,Number(hour))
    if(this.liveClock)this.rate=1
    this.zoneOffset=utcOffset(this.ms,this.world)
  }
  shiftHour(n){
    this.liveClock=false;this.ms+=3600000*n;this.zoneOffset=utcOffset(this.ms,this.world)
    this.message(this.timeText)
  }
  changeWeather(kind,report=null){
    this.report=report
    const prior=severe(this.conditions)
    this.conditions=report||manual(kind,this.profile.snowDepth)
    if(prior!==severe(this.conditions))this.windChange=this.time
    if(!report)this.profile.liveWeather=false
    this.weather=Object.hasOwn(weather,kind)?kind:'Clear'
    if(kind==='Tornado'){
      const p=clearSpot(this.world,forward(this.body,Math.PI+.26,76),3,160)||this.body
      this.tornado={x:p.x,z:p.z,age:0}
      this.say('County alert','Funnel on the ground. Take cover and keep clear of windows.')
    }else this.tornado=null
    this.message(report?.label||this.weather)
  }
  nextWeather(){
    const list=Object.keys(weather)
    this.changeWeather(list[(list.indexOf(this.weather)+1)%list.length])
  }
  changeSpeed(){
    this.liveClock=false
    this.rate=clockRates[(clockRates.indexOf(this.rate)+1)%clockRates.length]
    this.message(this.rate?'Clock · '+this.rate+'×':'Clock paused')
  }
  prompt(){
    if(this.jumpseat)return {kind:'stepDown',label:'Leave the jump seat'}
    if(this.climbing)return {label:'Step off the ladder',kind:'climbExit'}
    if(this.transit)return metroPrompt(this.transit)
    if(this.drone)return {label:'Return to you',kind:'return'}
    if(this.returnToDeck)return {label:'Exit test drive',kind:'exit'}
    if(this.vehicle?.boat)return {label:'Go ashore',kind:'ashore'}
    if(this.vehicle)return {label:this.vehicle.animal?'Dismount':'Exit '+models[this.vehicle.type].name,kind:'exit'}
    const p=this.player
    if(aloft(this))return null
    const plane=this.ramp?.nearby(p)
    if(plane)return {kind:'jumpseat',label:'Sit in the jump seat',object:plane}
    if(this.world.wall){
      if(this.reading&&distance(p,this.reading)<1.3)return {label:"Read "+this.reading.name,kind:"inscription",object:this.reading.entry}
      if(this.world.wall.arms.some(a=>distance(p,a.stand)<4))return {label:"Find a Name",kind:"directory"}
      const name=this.rubbing()
      if(name)return {label:'Make a rubbing · '+name.entry.name,kind:'rubbing',object:name.entry}
      const base=baseSpot(this.world.wall,p)
      if(base)return {label:'Leave a memento',kind:'memento',object:base}
    }
    let best,score=Infinity
    const consider=(object,range,kind,label,bias=0)=>{
      const d=distance(p,object)
      if(d>range || d+bias>=score)return
      score=d+bias
      best={object,kind,label}
    }
    if(this.foundryCar)consider(this.foundryCar,3.7,'ride','Test drive '+this.world.foundry.exhibit.label,-.5)
    for(const v of this.cars){
      if(v.lift || v.ai&&Math.abs(v.speed)>1.59 || models[v.type].wild)continue
      const verb=v.animal?'Ride ':v.owned?'Enter ':'Take '
      const range=v.type==='combine'?4.7:v.animal?2.3:3.38
      if(v.type==='train')consider(v,30,'trainInfo','Look at the train',-.5)
      else if(v.type==='trolley')consider(v,4.4,'trolleyRide','Board the Mall Trolley',-.4)
      else if(v.rental&&!v.rented)consider(v,range,'rent',`Rent the ${models[v.type].name} — $${rentalPrice(v)}/day`,-.5)
      else consider(v,range,'ride',verb+models[v.type].name,v===this.cars[0]?-.76:-.327)
    }
    for(const lad of this.world.ladders||[])consider(lad,1.8,'climb','Climb the silo ladder',-.3)
    for(const spot of this.world.places){
      if(spot.role==='station'){
        consider(spot,4.8,'place','Face stairs · '+spot.metro.name,-2)
        continue
      }
      if(spot.role==='plaque'){consider(spot,2.4,'place','Read about '+spot.name,-.6);continue}
      const aisle=spot.role==='counter'&&Math.abs(p.x-spot.x)<4&&p.z>=spot.z
      consider(spot,spot.role==='foundry'?3.5:aisle?6:2.78,'place',spot.role==='house'?'Enter '+spot.name:spot.name,-.239)
    }
    for(const c of this.world.plateCams||[])consider(c,2.6,'place','Look at the plate reader',.2)
    for(const item of this.world.products||[]){
      if(!item.drive)consider(item,2.54,'place','Inspect '+item.name)
    }
    for(const b of this.boats)consider(b,models[b.type].size[1]/2+4,'board',(b.yours?'Board your boat':'Take the '+models[b.type].name.toLowerCase()),1)
    if(this.world.water?.tiles&&!best&&!((p.deck||0)>2.5)){
      if(!this.shore||this.time>this.shore.time+.5||distance(p,this.shore.from)>3)this.shore={time:this.time,from:{x:p.x,z:p.z},at:launchSpot(this,p)}
      if(this.shore.at)best={object:this.shore.at,kind:'launch',label:this.shore.at.closed?'No boats here':this.shore.at.type==='runabout'?'Launch your boat':'Launch '+(this.shore.at.type==='inflatable'?'an ':'a ')+models[this.shore.at.type].name.toLowerCase()}
    }
    for(const npc of this.people)consider(npc,1.85,'talk','Talk to '+npc.name,npc.health<1?-1.1:npc.vendor?-1.21:.15)

    return best||null
  }
  // Recorded names within reach on foot. main.js supplies the parsed roster.
  rubbing(){
    if(this.transit||this.drone||this.vehicle||!this.world.wall)return null
    return nameNear(this.world.wall,this.names,this.player,this.reading?.entry)
  }
  interact(action=this.prompt()){
    if(this.transit)return metroAction(this)
    if(!action){
      this.message(this.walking?'Step closer to a neighbor or storefront.':'Step closer to a car, a neighbor or a storefront.')
      return
    }
    const o=action.object
    switch(action.kind){
      case 'jumpseat':{
        const eye=jumpSeat(o)
        this.jumpseat={spot:o,eye}
        Object.assign(this.player,{x:eye.x,z:eye.z,yaw:eye.yaw,wantedYaw:eye.yaw,speed:0,deck:0,lift:0,crouch:false})
        break
      }
      case 'stepDown':{
        const at=frontDoor(this.jumpseat.spot,p=>!blocked(this.world,p,.4)&&!this.cars.some(c=>touchesVehicle(p,c,.4)))
        if(!at){
          this.message('The doors are blocked. Try again in a moment.')
          break
        }
        const yaw=direction(this.player,at)
        Object.assign(this.player,at,{yaw,wantedYaw:yaw,deck:0,speed:0})
        this.jumpseat=null
        break
      }
      case 'inscription':case 'directory':case 'rubbing':case 'memento':this.emit(action.kind,o);break
      case 'climb':{
        const lad=o,gy=groundY(this.world,this.player)
        this.climbing={ladder:lad,y:Math.max(gy,lad.topY-14)}
        Object.assign(this.player,{x:lad.x,z:lad.z,yaw:lad.yaw,wantedYaw:lad.yaw,speed:0})
        this.message('Climbing the silo ladder — W/S up and down, F to step off')
        break}
      case 'climbExit':this.climbing=null;this.player.deck=0;this.message('You step off the ladder');break
      case 'trolleyRide':this.emit('trolleyChoice');break
      case 'return':this.emit('camera','return');break
      case 'exit':this.leave();break
      case 'ashore':this.goAshore();break
      case 'board':this.boardAt(null,o);this.message(models[o.type].name+'   ·   Steer with WASD');break
      case 'launch':{
        if(o.closed){this.message(o.closed,6);break}
        const {why}=allowed(this.world,o)
        this.boardAt({...o});this.message(o.type==='runabout'?'Your boat   ·   Steer with WASD, Shift for full speed':(why?why+' ':'')+'Paddle with WASD, Shift to go faster.',why?8:5);break}
      case 'rent':this.emit('rent',o);break
      case 'trainInfo':this.emit('trainInfo',o);break
      case 'ride':this.enter(o);break
      case 'place':this.emit('place',o);break
      case 'talk':
        o.talk=4.67
        {
          const greeting=this.world.osm?'Welcome to '+this.world.name+'.':
            sayings[mod(Number(o.id.slice(4))+(o.spoken||0),sayings.length)]
          const chat=conversation(this,o,greeting)
          this.say(o.name,chat.line)
          this.emit('talk',chat)
          o.spoken=(o.spoken||0)+1
        }
        break
    }
  }
  // The Mall Trolley drives its own loop (src/main.js builds the route from
  // the tour packs); a rider is carried along and the Guide narrates by
  // proximity. Empty, it returns to the Smithsonian stop and waits.
  // The local train: arrives from the west, stops at the platform, dwells,
  // then departs back west and is gone until the next run. Motion is purely
  // along the track (z=112 in Anytown); the gates/bell react in main.js.
  updateTrain(dt){
    const v=this.cars.find(c=>c.type==='train');if(!v)return
    v.state??='dwell';v.timer??=20;v.speed=v.speed||0;v.odo=v.odo||0
    const STOP_X=47
    if(v.state==='dwell'){
      v.speed=0;v.timer-=dt
      if(v.timer<=0){v.state='depart';this.emit('trainHorn')}
    }else if(v.state==='depart'){
      v.speed=Math.max(v.speed-6*dt,-13)
      v.x+=v.speed*dt;v.odo+=v.speed*dt
      if(v.x<=-555){v.state='away';v.timer=50+Math.random()*50;v.speed=0}
    }else if(v.state==='away'){
      v.timer-=dt
      if(v.timer<=0){v.state='arrive';v.x=-555;v.speed=0;v.horned=false}
    }else if(v.state==='arrive'){
      const d=STOP_X-v.x
      const desired=clamp(d*.32,1.2,13)
      v.speed+=(desired-v.speed)*Math.min(1,dt*.8)
      v.x+=v.speed*dt;v.odo+=v.speed*dt
      if(!v.horned&&v.x>-260){v.horned=true;this.emit('trainHorn')}
      if(d<=.6){v.x=STOP_X;v.speed=0;v.state='dwell';v.timer=25}
    }
    v.z=112;v.yaw=Math.PI/2;v.heading=v.yaw;v.steer=0
  }
  updateTrolley(dt){
    const v=this.trolley;if(!v)return
    const tour=v.tour
    if(tour&&(tour.state==='drive'||tour.state==='return')&&tour.path.length){
      const target=tour.path[tour.seg],dx=target.x-v.x,dz=target.z-v.z,dist=Math.hypot(dx,dz)
      // Distance-timed narration: fire each scheduled cue when the route
      // progress reaches its cue point, so lines finish as stops arrive.
      tour.s=tour.cum?.[tour.seg]??tour.s??0
      if(this.riding===v&&tour.schedule)for(const e of tour.schedule){
        if(!e.played&&tour.s>=e.cueS){e.played=true;this.emit('trolleyCue',e)}
      }
      if(dist<4.5){
        const stop=tour.stopsByIdx?.get(tour.seg)
        if(stop){
          tour.dwell=stop.dwell||0
          // Fallback: a cue the schedule missed (detour, tow) fires on arrival.
          if(!stop.played){stop.played=true;if(this.riding===v)this.emit('trolleyCue',stop)}
          if(this.riding===v&&stop.id==='lincoln-memorial')this.message('Lincoln Memorial · we stop here a while — F to get off and climb the steps',8)
          if(this.riding===v&&stop.id==='vietnam-wall')this.message('Vietnam Veterans Memorial · get off here and walk the Wall — pickup at the west end',8)
          if(this.riding===v&&stop.id==='vietnam-west')this.message('West end of the Wall · back aboard',8)
        }
        if(tour.state==='return'&&tour.seg===tour.home){
          tour.state='wait';tour.dwell=0
          for(const e of tour.schedule||[])e.played=false
          tour.curb={x:v.x-Math.cos(v.yaw)*2.4,z:v.z+Math.sin(v.yaw)*2.4,yaw:v.yaw}
        }else{
          tour.seg++
          if(tour.seg>=tour.path.length){
            tour.seg=0
            for(const e of tour.schedule||[])e.played=false
          }
          tour.s=tour.cum?.[tour.seg]??tour.s
        }
      }
      if(tour.dwell>0){
        // Dwelling at a stop: roll straight to a halt, never steer — turning
        // while stopped is what swung the trolley sideways across the road.
        tour.dwell-=dt
        v.speed=Math.max(0,v.speed-9*dt)
        v.steer=0
      }else{
        // Pursue a lookahead point on the CURRENT segment only (never across
        // the corner), plus brake-ahead obstacle checks: the trolley keeps
        // its lane through junctions instead of slewing sideways across the
        // road, and stops for traffic, people and blocked road.
        const ofx=Math.sin(v.yaw),ofz=Math.cos(v.yaw)
        const ocOf=o=>{const rx=o.x-v.x,rz=o.z-v.z;return {fwd:rx*ofx+rz*ofz,lat:rx*ofz-rz*ofx}}
        const stoppedAhead=this.cars.find(o=>{
          if(o===v)return false
          const {fwd,lat}=ocOf(o)
          return fwd>2&&fwd<v.speed*1.4+9&&Math.abs(lat)<1.9&&Math.abs(o.speed||0)<1
        })
        const overtake=!!stoppedAhead&&!this.cars.some(o=>{
          if(o===v)return false
          const {fwd,lat}=ocOf(o)
          return fwd>-2&&fwd<20&&lat>1.6&&lat<5.6
        })
        const la=Math.min(Math.max(dist,.01),clamp(v.speed*.9,4,9))
        let tx=v.x+dx/Math.max(dist,.01)*la,tz=v.z+dz/Math.max(dist,.01)*la
        if(overtake){tx+=ofz*3.4;tz+=-ofx*3.4}
        const desired=Math.atan2(tx-v.x,tz-v.z)
        let diff=((desired-v.yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
        const maxTurn=clamp(3.2/Math.max(v.speed,1),.35,.9)
        v.yaw+=clamp(diff,-maxTurn*dt,maxTurn*dt);v.heading=v.yaw
        v.steer=clamp(diff*1.4,-.55,.55)
        const fx=Math.sin(v.yaw),fz=Math.cos(v.yaw)
        const corridor=o=>{
          const rx=o.x-v.x,rz=o.z-v.z
          return {fwd:rx*fx+rz*fz,lat:Math.abs(rx*fz-rz*fx)}
        }
        // Brake only for obstacles actually in the lane: moving cars dead
        // ahead, people in the path, or a blocked probe. Parked cars at the
        // curb (stopped, offset to the side) are squeezed past, and anything
        // still blocking after 6 s gets a slow creep instead of a standstill.
        const carAhead=this.cars.some(o=>{
          if(o===v)return false
          const {fwd,lat}=corridor(o)
          if(fwd<=2||fwd>=v.speed*1.4+9)return false
          return Math.abs(o.speed||0)<.5?lat<1.2:lat<1.9
        })
        const blockedAhead=blocked(this.world,{x:v.x+fx*(v.speed*1.1+4),z:v.z+fz*(v.speed*1.1+4)},.9)||
          carAhead||this.people.some(o=>{const {fwd,lat}=corridor(o);return fwd>1.5&&fwd<v.speed*1.4+8&&lat<1.3})
        tour.stuckT=blockedAhead&&v.speed<.3?(tour.stuckT||0)+dt:0
        // A stopped car that won't move: yours gets parked at the curb,
        // anyone else's gets towed (and fined, on paper at least).
        if(stoppedAhead&&tour.stuckT>3){
          if(stoppedAhead===this.cars[0]||stoppedAhead.owned){
            const spot=clearSpot(this.world,{x:stoppedAhead.x+10,z:stoppedAhead.z+10},1.4,30)
            if(spot){
              stoppedAhead.x=spot.x;stoppedAhead.z=spot.z;stoppedAhead.yaw=v.yaw;stoppedAhead.speed=0
              this.message(`You moved your ${models[stoppedAhead.type].name} to the curb`)
              tour.stuckT=0
            }
          }else if(tour.stuckT>6){
            this.cars.splice(this.cars.indexOf(stoppedAhead),1)
            this.profile.flags.tows=(this.profile.flags.tows||0)+1
            this.message(`Towed a ${models[stoppedAhead.type].name} blocking the trolley — $1,000 fine`)
            this.emit('save')
            tour.stuckT=0
          }
        }
        const targetSpeed=overtake?3.5:blockedAhead&&tour.stuckT<=3?0:Math.abs(diff)>.28?2.2:(tour.boostUntil>this.time?10.5:7)
        v.speed+=clamp(targetSpeed-v.speed,-9*dt,4*dt)
      }
      v.x+=Math.sin(v.yaw)*v.speed*dt;v.z+=Math.cos(v.yaw)*v.speed*dt;v.odo+=v.speed*dt
    }else{
      v.speed=0
      if(tour?.curb){
        const dx=tour.curb.x-v.x,dz=tour.curb.z-v.z,d=Math.hypot(dx,dz)
        const norm=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
        if(d>.4){
          v.yaw+=clamp(norm(Math.atan2(dx,dz)-v.yaw),-.4*dt,.4*dt);v.heading=v.yaw
          v.speed=Math.min(1.6,d*1.2)
          v.x+=Math.sin(v.yaw)*v.speed*dt;v.z+=Math.cos(v.yaw)*v.speed*dt;v.odo+=v.speed*dt
        }else{
          v.yaw+=clamp(norm(tour.curb.yaw-v.yaw),-.4*dt,.4*dt);v.heading=v.yaw;v.speed=0
        }
      }
    }
    if(this.riding===v)Object.assign(this.player,{x:v.x,z:v.z,yaw:v.yaw,wantedYaw:v.yaw,speed:0})
  }
  boardTrolley(id){
    const o=this.trolley
    if(!o||this.vehicle||this.transit||this.drone)return
    const tour=o.tours?.[id];if(!tour)return
    o.tour=tour;tour.dwell=0
    if(tour.state==='wait'){tour.state='drive';tour.seg=0;tour.s=0;for(const e of tour.schedule||[])e.played=false}
    else for(const e of tour.schedule||[])if(e.cueS<(tour.s||0)-5)e.played=true
    this.vehicle=o;this.riding=o
    Object.assign(this.player,{x:o.x,z:o.z,yaw:o.yaw,wantedYaw:o.yaw,speed:0})
    this.emit('trolleyBoard')
    this.message(`Mall Trolley · ${tour.label} — sit back and enjoy the tour — F to get off`,5)
    this.emit('sound','door')
  }
  rentVehicle(v){
    if(!v||this.vehicle||this.transit||this.drone)return
    v.rented=true
    this.enter(v)
    this.message(`Rented the ${models[v.type].name} from Dale's Rentals — $${rentalPrice(v)}/day. Leaving it ends the rental.`,6)
    this.emit('save')
  }
  enter(v){
    if(v&&v===this.foundryCar)return this.startTestDrive()
    if(this.transit || this.walking || this.vehicle || !v || this.drone)return
    this.vehicle=v
    if(!v.owned)v.borrowed=true
    v.ai=false;v.tamed=true;v.speed=0;v.heading=v.yaw
    this.player.speed=0;this.player.crouch=false
    Object.assign(this.player,{x:v.x,z:v.z,yaw:v.yaw})
    this.emit('sound',v.animal?'step':'door')
    if(this.target)this.setTarget(this.target)
    this.message(models[v.type].name+'   ·   '+(v.animal?'Ride':'Drive')+' with WASD')
    this.emit('save')
  }
  leave(){
    if(this.returnToDeck){
      this.emit('sound','door')
      this.emit('driveScene',this.returnToDeck)
      return
    }
    const v=this.vehicle
    if(!v)return
    if(v.boat)return this.goAshore()
    if(this.riding===v){
      const [w,l]=models[v.type].size
      let loc
      for(const [a,b] of [[0,w/2+.726],[0,-w/2-.726],[-l/2-.936,0],[l/2+.944,0]]){
        const p=forward(v,v.yaw,a,b)
        if(!blocked(this.world,p,.28)&&!this.cars.some(q=>touchesVehicle(p,q,.244))){loc=p;break}
      }
      if(!loc){this.message('Wait until the trolley has room beside it.');return}
      Object.assign(this.player,loc,{speed:0,yaw:v.yaw,wantedYaw:v.yaw})
      this.vehicle=null;this.riding=null
      this.emit('trolleyOff')
      if(v.tour)v.tour.state='return'
      this.message('Mall Trolley · back on its loop')
      this.emit('sound','step')
      this.emit('save')
      return
    }
    if(Math.abs(v.speed)>4 && !this.autopilot){this.message('Slow down to get out.');return}
    if(v.lift){this.message('Wait for the wheels to touch down.');return}
    if(v.rented){v.rented=false;this.message('Rental returned — thanks for renting local',5);this.emit('save')}
    this.endTrip(false)
    const [w,l]=models[v.type].size
    const exits=[[0,w/2+.726],[0,-w/2-.726],[-l/2-.936,0],[l/2+.944,0]]
    let loc
    for(const [a,b] of exits){
      const p=forward(v,v.yaw,a,b)
      if(!blocked(this.world,p,.28) && reach(this.world,v,p,.2) && !this.cars.some(q=>touchesVehicle(p,q,.244))){loc=p;break}
    }
    if(!loc){this.message('Move to a spot with room to get out.');return}
    Object.assign(this.player,loc,{speed:0,yaw:v.yaw,deck:v.deck||0})
    v.speed=0;v.roll=0;v.pitch=0;v.steer=0
    this.vehicle=null
    this.emit('sound',v.animal?'step':'door')
    this.emit('save')
  }
  cancelJob(){cancelJob(this)}


  recover(reason='Back on Main Street'){
    this.release(null)
    this.message(reason,4)
  }
  release(place,hours=0){
    this.jumpseat=null
    if(this.transit)this.player.deck=0
    this.transit=null
    const wasFlying=!!this.drone
    this.endTrip(false)
    this.vehicle=null;this.drone=null
    if(this.job)this.cancelJob()
    const car=this.cars[0],fresh={speed:0,lift:0,roll:0,pitch:0,slide:null,spin:0,knock:null}
    const road=place&&closestRoad(this.world,place,60)
    const kerb=road&&clearSpot(this.world,forward(road,road.yaw,0,road.road.width/2+.9),1.3,14)
    const foot=place&&clearSpot(this.world,place,.4,14)
    if(car&&kerb&&foot){
      Object.assign(car,fresh,kerb,{yaw:road.yaw,heading:road.yaw})
      Object.assign(this.player,foot,{speed:0,crouch:false,yaw:direction(foot,kerb),wantedYaw:direction(foot,kerb),lift:0})
    }else{
      if(car)Object.assign(car,this.world.startCar,fresh,{heading:this.world.startCar.yaw})
      const spawn=this.walking&&this.world.walkSpawn||this.world.spawn
      Object.assign(this.player,spawn,{speed:0,crouch:false,wantedYaw:spawn.yaw,lift:0})
    }
    if(hours){
      this.liveClock=false
      this.ms+=hours*3600000
      this.zoneOffset=utcOffset(this.ms,this.world)
    }
    this.setTarget(null)
    this.emit('camera',this.walking?'first':wasFlying?'reset':'block')
    this.emit('save')
  }
  collision(mine,other,hit){
    this.emit('sound','bump')
    if(hit.closing<3.2||this.time<this.accidentUntil)return
    this.accidentUntil=this.time+6
    if(hit.fault>=.8 && hit.closing>=4.5)this.message(other.ai?'The other driver leans on the horn.':'Fenders met. No harm done.',3)
  }
  cut(p,reach,paid){
    const near=this.world.terrain.near(p,reach+2)
    let count=0
    for(const field of near){
      if(field.crop!=='corn')continue
      const cx=p.x-field.x+field.w/2,cz=p.z-field.z+field.d/2
      for(let i=Math.max(0,Math.floor(cx-reach));i<=Math.min(Math.floor(field.w-1),cx+reach);i++){
        for(let j=Math.max(0,Math.floor(cz-reach));j<=Math.min(Math.floor(field.d-1),cz+reach);j++){
          if((cx-i-.5)**2+(cz-j-.5)**2>reach*reach)continue
          const index=i+j*256
          if(!field.cut.has(index)){
            field.cut.add(index);count++
          }
        }
      }
    }
    if(paid && count){
      this.profile.harvest+=count
      if(this.time>this.radarTime){
        this.radarTime=this.time+.8
        this.message('Corn cut · '+this.profile.harvest+' patches',1.44)
        this.emit('sound','cut')
      }
    }
  }
  storm(dt){
    const t=this.tornado
    if(t){
      t.age+=dt
      t.x+=dt*(1.3+4.5*Math.sin(t.age*.137))
      t.z+=dt*4.181*Math.cos(t.age*.051)
      this.cut(t,8.5,false)
    }
    for(const v of [...this.cars,this.player]){
      if(v===this.player&&(this.vehicle||aloft(this)))continue
      const d=t?distance(t,v):Infinity
      if(d<14){
        v.ai=false
        const a=direction(t,v)
        const step=forward(v,a,dt*(6.3-d)*.7,dt*11)
        if(!blocked(this.world,step,1))Object.assign(v,step)
        v.lift=clamp((v.lift||0)+dt*11,0,14);v.fall=0
        v.flip=(v.flip||0)+dt*2.67;v.yaw+=dt*2.54
      }else if(v.lift>0){
        v.fall=(v.fall||0)+dt*16
        v.lift=Math.max(0,v.lift-dt*v.fall)
        v.flip=v.lift>1?(v.flip||0)+dt*2.78:0
      }
    }
  }
  tick(dt,input={}){
    this.time+=dt
    if(this.returnToDeck){
      updateMovement(this,input,dt)
      if(this.notice?.until<this.time)this.notice=null
      return
    }
    if((this.world.falls||this.world.water)&&!this.flowPaused)this.flowTime+=dt
    if(this.liveClock)this.ms=Date.now()
    else this.ms+=clockStep(this,this.rate*dt)*1000
    if(this.world.timesSquare||this.streets?.shut)(this.streets??=new Streets()).update(this)
    if(Math.floor(this.time/4)!==Math.floor((this.time-dt)/4))this.zoneOffset=utcOffset(this.ms,this.world)
    const values=this.conditions.values
    for(const [i,key] of ['cloud','rain','fog','wet'].entries())this[key]=lerp(this[key],values[i],dt*(i===3?.166:.879))
    if(this.vehicle&&!this.vehicle.animal&&!this.vehicle.boat&&Math.abs(this.vehicle.speed)<.05&&!this.autopilot){
      this.stoppedFor=(this.stoppedFor||0)+dt
      if(this.stoppedFor>20&&!this.vehicle.hazards){
        this.vehicle.hazards=true
        this.message('Hazards on — traffic can pass around you.',3)
      }
    }else{
      this.stoppedFor=0
      if(this.vehicle)this.vehicle.hazards=false
    }
    if(this.transit)tickMetro(this,input,dt)
    else{
      this.updateTrolley(dt)
      this.updateTrain(dt)
      // Back from a long flight, wait here until the streets are.
      const lost=this.roams&&!this.drone&&!within(this.world,this.body,-60)
      if(!this.jumpseat&&!this.riding&&!lost&&!pass(this,dt))updateMovement(this,input,dt)
      if(this.drone)settle(this,dt)
      if(this.ring?.until<this.time)this.closeRing()
      this.checkPortal()
      this.advanceFoundry(dt)
      impacts(this,dt)
      moveNPCs(this,dt)
      herds(this,dt)
      moveBoats(this,dt)
      this.storm(dt)
      if(this.vehicle&&!this.vehicle.animal&&!this.vehicle.boat && Math.abs(this.vehicle.speed)>.43){
        const combine=this.vehicle.type==='combine'
        this.cut(this.vehicle,combine?2.953:1.38,combine)
      }
      crashes(this)
      checkJob(this)
      this.checkTown()
      if(this.world.metro)enterStairs(this)
    }
    if(this.target&&!this.target.town&&!this.job&&!this.autopilot&&distance(this.focus,this.target)<(this.reading ? .85 : 3.4)){
      const reading=this.reading
      this.message('Arrived · '+this.target.name);this.setTarget(null)
      this.reading=reading
    }
    if(this.notice?.until<this.time)this.notice=null
    if(this.subtitle?.until<this.time)this.subtitle=null
  }
}
