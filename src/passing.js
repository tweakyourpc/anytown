import {clamp,turn} from './math.js'
import {crossSection} from './lanes.js'
import {sameLevel} from './elevation.js'

// How drivers use the road around others: the pace of the road, the gap to the car ahead,
// passing slower cars, and making room for the player. Lanes count from the right, 0 first.

// A freeway is driven fast by everybody, whatever street a car came from.
export function roadPace(seg,v){
  const zeal=v.zeal??.94
  if(seg.kind==='motorway')return 26*zeal
  if(seg.kind==='ramp')return 13*zeal
  return seg.aadt?(seg.mph||35)*.39*zeal:seg.brisk?seg.brisk*(zeal+.06):v.local??8.5
}
export const roadSpeed=seg=>seg.kind==='motorway'?26:seg.brisk||8.5
// Out of town the main roads are driven at the limit on their signs, in meters per second.
const limit={trunk:24.6,primary:20.1,secondary:17.9,tertiary:15.6}
export function briskRoads(world,segments){
  for(const s of segments)s.brisk=world.osm&&s.open&&!s.gravel&&limit[s.kind]?s.mph?Math.min(24.6,s.mph*.447):limit[s.kind]:0
}

export function lanesOf(seg){
  const s=crossSection(seg)
  return {count:seg.oneway||seg.famous&&seg.famous!=='kit'?s.lanes:Math.max(1,Math.floor(s.lanes/2)),width:s.lane}
}

// The speed that keeps a safe gap behind something going `along`, and never needs hard brakes.
export const keepGap=(along,gap)=>gap>0?Math.min(Math.sqrt(along*along+10*gap),along*.25+gap*1.25):Math.max(0,along*.25+gap)

// Where another car is for this driver: `side` to the left, `ahead`, and its speed the same way.
export function seen(v,o){
  const dx=o.x-v.x,dz=o.z-v.z,c=Math.cos(v.yaw),s=Math.sin(v.yaw),angle=turn(v.yaw,o.yaw||0)
  return {side:dx*c-dz*s,ahead:dx*s+dz*c,angle,along:(o.speed||0)*Math.cos(angle)}
}

function open(game,v,to,width,ahead){
  const over=to*width-(v.shift||0)
  for(const o of game.cars){
    if(o===v||o.animal||o.lift>1.5||Math.abs(o.x-v.x)>95||Math.abs(o.z-v.z)>95||!sameLevel(o,v))continue
    const p=seen(v,o)
    if(Math.abs(p.side-over)>2.2)continue
    if(p.ahead>0?p.ahead<Math.max(9+Math.max(0,v.speed-p.along)*2.5,p.along<v.pace-1.2?ahead:0):-p.ahead<7+Math.max(0,p.along-v.speed)*2.5)return false
  }
  return true
}

// Is the player driving close behind, or sounding the horn at this car?
function pressed(game,v,dt){
  const mine=game.vehicle
  if(!mine||mine.animal||mine.lift>1.5||!sameLevel(mine,v))return v.pressed=0
  const p=seen(v,mine),honk=game.time-(game.honked??-9)<1.5
  const behind=p.ahead<-3&&p.ahead>-(honk?40:12+Math.max(0,mine.speed)*.8)&&Math.abs(p.side)<2.2&&Math.abs(p.angle)<.6
  if(!behind||!honk&&mine.speed<Math.max(1.5,v.speed-1.5))return v.pressed=Math.max(0,(v.pressed||0)-dt)
  return v.pressed=honk?9:Math.min(9,(v.pressed||0)+dt)
}

// Chooses the lane, and returns the speed the driver may go. `lead` is the slowest car ahead in this lane.
export function pass(game,v,lead,desired,dt,free){
  const {count,width}=lanesOf(v.edge.seg),press=pressed(game,v,dt)
  v.lane=Math.min(v.lane||0,count-1)
  if(count>1){
    v.aside=0
    if(game.time<(v.settled||0))return desired
    const to=n=>{
      if(n<0||n>=count||!open(game,v,n,width,lead?lead.ahead+12:14+v.speed*1.4)||!free(n*width))return false
      v.lane=n;v.settled=game.time+2.5
      return true
    }
    const slow=lead&&v.speed>3&&lead.along<v.pace-1.2&&lead.ahead<14+v.speed*2
    if(press>.6)to(v.lane-1)||to(v.lane+1)
    else if(slow)to(v.lane+1)||to(v.lane-1)
    else if(v.lane&&!lead)to(v.lane-1)
    return desired
  }
  // One lane only: pull over to the right and let the player by.
  if(v.aside&&(press===0||game.time>v.aside))v.aside=0
  else if(!v.aside&&press>2.5&&desired>3&&open(game,v,-1,1.7,10)&&free(-1.7))v.aside=game.time+9
  return v.aside?Math.min(desired,3.5):desired
}

// Moves the car sideways toward its lane, smoothly. A car that stands still does not slide.
export function steerOver(v,dt){
  const goal=v.bypassSide?v.bypassFrom+v.bypassSide*2.15:v.aside?-1.7:(v.lane||0)*lanesOf(v.edge.seg).width
  const rate=v.bypassSide?3:Math.min(2,Math.abs(v.speed)*.35),was=v.shift||0
  v.shift=was+clamp(goal-was,-rate*dt,rate*dt)
  return Math.atan2(v.shift-was,Math.max(4,v.speed)*dt)
}
