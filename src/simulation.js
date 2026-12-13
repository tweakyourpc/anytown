import {conversation,impacts} from './encounters.js'
import {clamp,random,forward,turn,direction,distance,lerp,mod} from './math.js'
import {blocked,clearSpot,closestRoad,route} from './world.js'
import {population,moveNPCs,ride,trafficLevel,walkingMode} from './traffic.js'
import {touchesVehicle,updateMovement} from './driving.js'
import {models} from './vehicles.js'
import {crashes} from './collisions.js'
import {twilight,atHour,utcOffset,sunAt} from './sky.js'
import {beginJob,checkJob,cancelJob,jobLabel} from './jobs.js'

import {weather,manual} from './climate.js'
export {weather}
export const clockRates=[0,1,12,60,600,6000]
export const styles=['Auto','Normal','Pixel','ASCII','Cyber','Cinema']
export const sayings=[
  'The county put in a stoplight. Now our rush hour lasts a full minute.',
  'They’re showing a western at the Rialto. Stay through the credits.',
  'If you’re looking for Walt, try the hardware store. If he’s looking for me, you never saw me.',
  'Your uncle used to give us sweet corn in July. He never could count change.',
  'See that water tower? Folks used to climb it to hear the ball game on the radio.',
  'I hear the old combine still runs. Head south past the lights, then hang a right by the barn.',
  'The sheriff finally got a new car. Somebody ought to tell him he left his lights on.',
  'June makes the pie. Her dog handles quality control.',
  'Keep an eye on the clouds. Cows don’t usually travel by air.',
  'You can still see the dent in that pickup where your uncle met a mailbox.'
]
export function newProfile(){
  return {money:85,jobs:0,harvest:0,metres:0,fares:0,arrests:0,unlocked:[],color:'#16716f',seed:'Calloway',flags:{}}
}

export class Simulation{
  constructor(world,profile=newProfile(),emit=()=>{},now=Date.now()){
    this.world=world
    this.profile=profile
    this.emit=emit
    this.time=0;this.ms=twilight(now,world);this.rate=12
    this.zoneOffset=utcOffset(this.ms,world)
    this.liveClock=false
    this.weather='After rain'
    this.conditions=manual(this.weather)
    this.report=null
    ;[this.cloud,this.rain,this.fog,this.wet]=weather[this.weather]
    this.tornado=null
    this.heat=0;this.arrest=0;this.health=1;this.boost=1;this.buzz=0;this.shield=0;this.felony=0
    this.lastCrime=-100;this.accidentUntil=0
    this.styleIndex=0
    this.rng=random(world.seed+'-cash')
    Object.assign(this,population(world,profile))
    this.vehicle=null;this.drone=null
    this.onRoad=true;this.street=''
    this.target=null;this.path=[];this.autopilot=false;this.next=0
    this.job=null;this.holdUntil=0;this.itinerary=[]
    this.radarTime=0
    this.cruiseHeight=Math.min(455,world.buildings.reduce((h,b)=>Math.max(h,b.height+9),39))
  }
  get body(){return this.vehicle||this.player}
  get focus(){return this.drone||this.body}
  get walking(){return this.profile.mode===walkingMode}
  configurePlay(mode,traffic=this.profile.traffic||'Light'){
    const previous=trafficLevel(this.profile),wasWalking=this.walking
    this.profile.mode=mode
    this.profile.traffic=traffic
    if(!this.action){
      this.heat=this.arrest=this.felony=0
      this.dispatchAt=this.scene=null
      this.cars=this.cars.filter(v=>!v.police)
    }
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
        this.garage=this.cars.filter(c=>c.owned&&!c.police)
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
  walkHere(yaw){
    if(!this.walking||!this.drone)return
    const spot=clearSpot(this.world,this.drone,.45,20)
    if(!spot){this.message('Fly over open ground to start walking.');return}
    Object.assign(this.player,spot,{yaw,wantedYaw:yaw,deck:0,speed:0})
    this.emit('camera','return')
  }
  get style(){return this.styleIndex?this.styleIndex-1:Math.min(3,Math.ceil(this.buzz))}
  get timeText(){
    const t=new Date(this.ms+this.zoneOffset),h=t.getUTCHours()
    return (h%12||12)+':'+String(t.getUTCMinutes()).padStart(2,'0')+(h<12?' AM':' PM')
  }
  get objective(){
    if(this.autopilot)return this.drone?'Flying to '+this.target.name:'Driving to '+this.target.name
    if(this.job)return jobLabel(this)
    if(this.heat)return 'Lose the sheriff'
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
    const list=this.world.places.map(({name,x,z,role})=>({name,x,z,role}))
    const streets=new Set()
    for(const s of [...this.world.segments].sort((a,b)=>b.len-a.len)){
      if(!s.name || streets.has(s.name)||s.len<7)continue
      streets.add(s.name);list.push({name:s.name,x:s.x,z:s.z,role:'street'})
    }
    this.stops=list
    return list
  }
  setTarget(p){
    this.endTrip(false)
    this.target=p?{x:p.x,z:p.z,name:p.name||'Map pin',town:p.town}:null
    this.path=p?route(this.world,this.focus,p):[]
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
    if(town.zone)this.world.zone=town.zone
    if(town.region)this.world.region=town.region
    if(town.country)this.world.country=town.country
    this.setTarget(this.itinerary[0])
    this.emit('sound','success')
    this.message((town.landmark?'Arrived at ':'Welcome to ')+town.name+(this.target?' · Next stop, '+this.target.name:' · Trip complete'),6)
  }
  startTrip(){
    if(!this.target)return 'Choose a destination first.'
    if(this.walking&&!this.drone)return 'Launch the drone to fly this route.'
    if(!this.drone && (!this.vehicle ||this.vehicle.animal))return 'Get in a car or switch to the drone first.'
    if(this.target.town&&this.drone)return 'Return to your car to follow a road trip.'
    if(this.heat && !this.drone)return 'The driverless system is off during a chase.'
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
    this.endTrip(false)
    this.drone=enabled?{x:this.body.x,z:this.body.z,y:29,deck:0,yaw:this.body.yaw,speed:0}:null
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
    this.conditions=report||manual(kind,this.profile.snowDepth)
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
    if(this.drone)return {label:'Return to Cash',kind:'return'}
    if(this.vehicle)return {label:this.vehicle.animal?'Dismount':'Exit '+models[this.vehicle.type].name,kind:'exit'}
    const p=this.player
    let best,score=Infinity
    const consider=(object,range,kind,label,bias=0)=>{
      const d=distance(p,object)
      if(d>range || d+bias>=score)return
      score=d+bias
      best={object,kind,label}
    }
    for(const v of this.cars){
      if(v.police || v.lift || v.ai&&Math.abs(v.speed)>1.59)continue
      const verb=v.animal?'Ride ':v.owned?'Enter ':'Take '
      const range=v.type==='combine'?4.7:v.animal?2.3:3.38
      consider(v,range,'ride',verb+models[v.type].name,v===this.cars[0]?-.76:-.327)
    }
    for(const spot of this.world.places)consider(spot,2.78,'place',spot.role==='house'?'Enter '+spot.name:spot.name,-.239)
    for(const npc of this.people)consider(npc,1.85,'talk','Talk to '+npc.name,npc.health<1?-1.1:npc.vendor?-1.21:.15)
    return best||null
  }
  interact(action=this.prompt()){
    if(!action){
      this.message(this.walking?'Step closer to a neighbor or storefront.':'Step closer to a car, a neighbor or a storefront.')
      return
    }
    const o=action.object
    switch(action.kind){
      case 'return':this.emit('camera','return');break
      case 'exit':this.leave();break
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
  enter(v){
    if(this.walking || this.vehicle || !v || this.drone)return
    this.vehicle=v
    if(!v.owned && !v.borrowed){
      v.borrowed=true
      this.crime('Vehicle theft')
    }
    v.ai=false;v.tamed=true;v.speed=0;v.heading=v.yaw
    this.player.speed=0;this.player.crouch=false
    Object.assign(this.player,{x:v.x,z:v.z,yaw:v.yaw})
    this.emit('sound',v.animal?'step':'door')
    if(this.target)this.setTarget(this.target)
    this.message(models[v.type].name+'   ·   '+(v.animal?'Ride':'Drive')+' with WASD')
    this.emit('save')
  }
  leave(){
    const v=this.vehicle
    if(!v)return
    if(Math.abs(v.speed)>4 && !this.autopilot){this.message('Slow down to get out.');return}
    if(v.lift){this.message('Wait for the wheels to touch down.');return}
    this.endTrip(false)
    const [w,l]=models[v.type].size
    const exits=[[0,w/2+.726],[0,-w/2-.726],[-l/2-.936,0],[l/2+.944,0]]
    let loc
    for(const [a,b] of exits){
      const p=forward(v,v.yaw,a,b)
      if(!blocked(this.world,p,.28) && !this.cars.some(q=>touchesVehicle(p,q,.244))){loc=p;break}
    }
    if(!loc){this.message('Move to a spot with room to get out.');return}
    Object.assign(this.player,loc,{speed:0,yaw:v.yaw})
    v.speed=0;v.roll=0;v.pitch=0;v.steer=0
    this.vehicle=null
    this.emit('sound',v.animal?'step':'door')
    this.emit('save')
  }
  spend(cost){
    if(this.profile.money<cost){this.message('You need $'+(cost-this.profile.money)+' more.');return false}
    this.profile.money-=cost
    return true
  }
  repair(){
    if(this.walking)return
    const v=this.vehicle||this.cars[0]
    if(v.animal || v.condition>.994){this.message('No repairs needed.');return}
    const bill=Math.min(this.profile.money,Math.ceil((1-v.condition)*110))
    if(!bill){
      v.condition=Math.max(v.condition,.45)
      this.say('Dale','I patched it up. Pay me when you can.')
    }else{
      this.profile.money-=bill;v.condition=1
      this.message('Back on the road   −$'+bill)
    }
    this.emit('save')
  }
  drink(kind){
    if(!this.spend(4))return
    this.buzz=clamp(this.buzz+(kind==='smoke'?1.32:.93),0,kind==='smoke'?3:Math.max(this.buzz,2))
    this.message(this.buzz>2?'Super stoned':this.buzz>1?'Drunk or high':'Buzzed')
  }
  secret(){
    if(this.walking)return
    if(!this.cars.some(v=>v.type==='interceptor')){
      const road=closestRoad(this.world,this.body,120)
      if(!road){this.message('Try that closer to a road.');return}
      let p
      for(const d of [7,-7,12,-12,17,-17]){
        const q=forward(road,road.yaw,d,-1.54)
        if(!blocked(this.world,q,1.5) && this.cars.every(v=>distance(v,q)>5.1)){p=q;break}
      }
      if(!p){this.message('The Interceptor needs a clear stretch of road.');return}
      this.cars.push(ride('interceptor',{...p,yaw:road.yaw},'secret','#141923',true))
    }
    this.shield=86400
    this.message('Midnight Interceptor · Protected for 24 game hours',5)
  }
  takeTill(spot){
    if(this.time<this.holdUntil){this.message('The till is empty.');return}
    this.profile.money+=95;this.holdUntil=this.time+70
    this.crime('Reported at '+spot.name,2)
    this.message('Took $95 · Lose the sheriff')
  }
  startJob(kind){beginJob(this,kind)}
  cancelJob(){cancelJob(this)}


  // Explore is consequence-free: the law, injuries and fines only exist in Action.
  get action(){return this.profile.mode==='Action'}
  crime(reason,amount=1){
    if(!this.action)return
    const fresh=!this.heat
    this.heat=clamp(this.heat+amount,1,5)
    this.endTrip(false)
    this.lastCrime=this.time
    this.scene={x:this.body.x,z:this.body.z}
    this.lastSeen={...this.scene}
    const units=this.cars.some(v=>v.police)
    if(fresh||!units){
      const busy=[...this.world.streets.near(this.body,180)].length
      const base=busy>40?30:busy>12?42:62
      const delay=this.time+Math.max(9,base-this.heat*6+this.rng.range(-5,6))
      this.dispatchAt=fresh?delay:Math.min(this.dispatchAt??Infinity,delay)
    }
    this.say('Dispatch',reason+' near '+(this.street||'the last known location')+'. Nearest unit responding.')
    this.message('Wanted · '+this.heat+(units?'':' · Deputies on the way'))
    this.emit('save')
  }
  summon(){
    if(this.walking)return
    const count=this.cars.filter(v=>v.police).length
    if(count>=Math.min(3,this.heat))return
    const from=this.lastSeen||this.body
    const ranked=this.world.segments.map(seg=>({seg,d:distance(seg,from)}))
      .filter(r=>r.d>150 && r.d<340 && r.seg.width>=5 && distance(r.seg,this.body)>120)
    const picked=this.rng.pick(ranked)||this.rng.pick(this.world.segments.filter(r=>distance(r,this.body)>90))
    const a=picked || closestRoad(this.world,this.body)?.road
    if(!a)return
    const car=ride('police',{...a,yaw:a.yaw},'sheriff'+count+'-'+Math.round(this.time),'#202637',true)
    car.police=true;car.refresh=0;car.route=[]
    this.cars.push(car)
    this.dispatchAt=this.time+Math.max(12,24-this.heat*3)
  }
  police(dt){
    if(!this.heat)return
    const p=this.body
    const night=Number.isFinite(this.world.lat)&&sunAt(this.ms,this.world.lat,this.world.lon).alt<0
    const sight=(night?42:68)*(1-.45*this.fog)
    if(this.time>=(this.dispatchAt??Infinity))this.summon()
    let gap=Infinity,seen=false
    for(const v of this.cars){
      if(!v.police)continue
      const d=distance(p,v)
      gap=Math.min(d,gap)
      if(d<sight){seen=true;this.lastSeen={x:p.x,z:p.z}}
      if(v.knock)continue
      const target=d<sight?p:(this.lastSeen||p)
      const far=distance(v,target)
      if(far>12 && v.refresh<=this.time){
        v.refresh=this.time+2.34
        v.route=route(this.world,v,target).slice(1)
      }
      if(v.route.length && distance(v,v.route[0])<4.13)v.route.shift()
      const goal=far>16&&v.route.length?v.route[0]:target
      const heading=direction(v,goal)
      v.yaw+=turn(v.yaw,heading)*Math.min(1,dt*4.864)
      const wanted=target===p?(d-2.88)*1.47:far<6?0:far*1.2
      v.speed=lerp(v.speed,clamp(wanted,0,15.7+this.heat*1.51),dt*2)
      const point=forward(v,v.yaw,dt*v.speed)
      if(!blocked(this.world,point,1.031)){
        Object.assign(v,point);v.odo+=v.speed*dt
      }else{
        v.speed=0;v.route=[];v.refresh=this.time+.53
      }
    }
    if(seen)this.seenAt=this.time
    const safe=this.time-this.lastCrime
    const caught=safe>4 && gap<5.08 && Math.abs(p.speed)<2.85
    this.arrest=clamp(this.arrest+(caught?dt*.324:-dt*.713))
    if(this.arrest>=1){
      this.recover('Busted')
      return
    }
    const hidden=this.time-Math.max(this.seenAt??-Infinity,this.lastCrime)
    const away=this.scene?distance(p,this.scene):0
    const arrived=this.cars.some(v=>v.police)
    let cool=false
    if(!arrived&&away>240&&safe>12){
      this.heat=0
      this.message('You slipped away before the deputies arrived.',4)
    }else if(arrived&&!seen&&hidden>(14+this.heat*3)){cool=true}
    else if(!arrived&&safe>70)cool=true
    if(cool){
      this.heat--
      this.lastCrime=this.seenAt=this.time
    }
    if(!this.heat){
      this.dispatchAt=null;this.scene=null
      if(arrived){
        this.cars=this.cars.filter(v=>!v.police)
        this.message('The heat is off.')
      }
    }
  }
  recover(reason='Back on Main Street',charge=true){
    if(this.heat&&this.felony)return this.jail()
    if(this.heat){reason='Busted';charge=true}
    if(reason==='Busted')this.profile.arrests++
    const bill=charge?Math.min(45,this.profile.money):0
    this.profile.money-=bill
    this.release(reason==='Busted'?this.facility('jail'):null)
    this.message(reason+(bill?'   −$'+bill:''),4)
  }
  release(place,hours=0){
    const wasFlying=!!this.drone
    this.endTrip(false)
    this.vehicle=null;this.drone=null
    if(this.job)this.cancelJob()
    this.heat=this.arrest=this.buzz=0;this.health=1;this.felony=0;this.dispatchAt=null;this.scene=null
    this.cars=this.cars.filter(c=>!c.police)
    const car=this.cars[0],fresh={speed:0,condition:1,lift:0,roll:0,pitch:0,slide:null,spin:0,knock:null}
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
  facility(kind){
    const wanted=kind==='hospital'?/hospital|medical cent|health cent|clinic|urgent care|infirmary/i:
      /sheriff|police|jail|detention|justice cent|public safety|correction/i
    const fallback=kind==='hospital'?/pharmacy/i:/county hall|courthouse|city hall|town hall/i
    const nearest=re=>this.world.places.filter(p=>re.test(p.name))
      .sort((a,b)=>distance(a,this.body)-distance(b,this.body))[0]
    return nearest(wanted)||nearest(fallback)||null
  }
  injure(amount,cause='crash'){
    if(this.shield||amount<=0||!this.action)return
    this.health=clamp(this.health-amount)
    if(amount>.12)this.message(this.health>0?'Hurt · Health '+Math.ceil(this.health*100)+'%':'Badly hurt',2.4)
    this.lastInjury=cause
  }
  collision(mine,other,hit){
    other.condition=clamp(other.condition-hit.closing*.016)
    mine.condition=clamp(mine.condition-hit.change*.011)
    if(!other.condition){other.ai=false}
    this.injure(Math.max(0,hit.change-4.5)*.034,'crash')
    this.emit('sound','bump')
    if(hit.closing<3.2||this.time<this.accidentUntil)return
    this.accidentUntil=this.time+6
    if(other.police){
      if(hit.closing>7&&hit.fault>=.8)this.crime('Rammed a sheriff’s cruiser',2)
      return
    }
    if(hit.fault<.8)return
    if(this.heat){this.lastCrime=this.time;return}
    const deputy=this.cars.some(v=>v.police&&distance(v,this.body)<140)
    if(!deputy){
      if(hit.closing>=4.5)this.message(other.ai?'The other driver leans on the horn. No deputy saw it.':'No deputy around to see that.',3)
      return
    }
    const reckless=hit.closing>13
    this.ticket(reckless?'Reckless driving':other.ai?'Failure to yield':'Careless driving',
      Math.min(160,Math.round((reckless?70:35)+hit.closing*3.5)))
  }
  ticket(reason,fine){
    if(!this.action)return
    const paid=Math.min(fine,this.profile.money)
    this.profile.money-=paid
    const count=this.profile.tickets=(this.profile.tickets||0)+1
    this.message('Ticket · '+reason+' · −$'+paid+(paid<fine?' (all you had)':''),5)
    const lines=[
      'Saw that one myself, Cash. Ticket’s written. So is a note to your parole officer.',
      'Fender-bender on '+(this.street||'the county road')+'. Citation issued. Drive like your parole depends on it.',
      'Another one, Cash? The county’s going to name a pothole after you.',
      'Insurance adjuster’s on the way. Try not to hit him too.'
    ]
    this.say('Deputy Rhodes',lines[(count-1)%lines.length])
    this.emit('save')
  }
  jail(){
    const counts=this.felony||1
    const days=Math.min(4,counts)
    const bail=Math.min(this.profile.money,90*counts)
    this.profile.money-=bail
    this.profile.arrests++
    this.profile.jailed=(this.profile.jailed||0)+1
    const place=this.facility('jail')
    this.release(place,days*24)
    this.say('Parole office','Hitting a pedestrian is a violation, Cash. '+days+(days>1?' nights':' night')+' inside. Next time it’s the full sentence.')
    this.emit('card',{title:'County lockup',lines:[days+(days>1?' nights':' night')+' · Bail $'+bail,'Released at '+(place?.name||'the county line')]})
    this.message('Released · −$'+bail,5)
  }
  hospital(){
    const pending=this.heat&&this.felony
    const bill=Math.min(this.profile.money,pending?60:120)
    this.profile.money-=bill
    this.profile.hospital=(this.profile.hospital||0)+1
    const place=this.facility('hospital')
    const name=place?.name||'the county clinic'
    if(pending){
      const counts=this.felony
      this.release(place,10)
      this.felony=counts;this.heat=1
      this.say('Deputy Rhodes','Doc says you’ll live. Good. You’re coming with me.')
      this.jail()
      return
    }
    this.release(place,8)
    this.say(/pharmacy/i.test(name)?'Doc Hale':'Nurse','You came in hot, Cash. Stitches, a sling and a lecture. The bill’s on the counter.')
    this.emit('card',{title:'Patched up',lines:['Eight hours at '+name,'Hospital bill $'+bill]})
    this.message('Discharged · −$'+bill,5)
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
      const old=this.profile.harvest
      this.profile.harvest+=count
      const reward=Math.floor(this.profile.harvest/12)-Math.floor(old/12)
      if(reward)this.profile.money+=reward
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
      if(v===this.player&&this.vehicle)continue
      const d=t?distance(t,v):Infinity
      if(d<14 && (!this.shield||v!==this.body)){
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
        if(!v.lift && v===this.body && !this.shield){
          this.health-=.38
          if(this.vehicle)this.vehicle.condition=clamp(this.vehicle.condition-.22)
        }
      }
    }
  }
  tick(dt,input={}){
    this.time+=dt
    if(this.liveClock)this.ms=Date.now()
    else this.ms+=this.rate*dt*1000
    if(Math.floor(this.time/4)!==Math.floor((this.time-dt)/4))this.zoneOffset=utcOffset(this.ms,this.world)
    this.shield=Math.max(0,this.shield-this.rate*dt)
    this.buzz=Math.max(0,this.buzz-dt/71)
    const values=this.conditions.values
    for(const [i,key] of ['cloud','rain','fog','wet'].entries())this[key]=lerp(this[key],values[i],dt*(i===3?.166:.879))
    updateMovement(this,input,dt)
    impacts(this,dt)
    moveNPCs(this,dt)
    this.storm(dt)
    if(this.vehicle&&!this.vehicle.animal && Math.abs(this.vehicle.speed)>.43){
      const combine=this.vehicle.type==='combine'
      this.cut(this.vehicle,combine?2.953:1.38,combine)
    }
    this.police(dt)
    crashes(this)
    if(this.health<=0)this.hospital()
    checkJob(this)
    this.checkTown()
    if(this.target&&!this.target.town&&!this.job&&!this.autopilot&&distance(this.focus,this.target)<3.4){
      this.message('Arrived · '+this.target.name);this.setTarget(null)
    }
    if(this.notice?.until<this.time)this.notice=null
    if(this.subtitle?.until<this.time)this.subtitle=null
  }
}
