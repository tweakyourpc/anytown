import {clamp,mod,random} from './math.js'
import {sunriseSunset} from './sky.js'

const day=86400000
// Cumulative setup and removal dates around Dec 1. One draw per household,
// independent of the world RNG, current camera and the order tiles are loaded.
function quantile(p,table){
  let prev=0,start=table[0][1]
  for(const [end,date] of table){
    if(p<end)return Math.ceil(start+(date-start)*(p-prev)/(end-prev))
    start=date;prev=end
  }
  return start
}
const up=[[0,-46],[.07,-31],[.51,-4],[.70,-1],[.88,0],[1,22]]
const down=[[0,25],[.12,30],[.26,31],[.47,34],[.57,35],[.92,61],[1,68]]
const autumn=[[0,-69],[.24,-62],[.65,-55],[1,-32]]
export function seasonDay(ms,offset){
  const d=new Date(ms+offset)
  const year=d.getUTCFullYear()-(d.getUTCMonth()<2?1:0)
  return Math.floor((ms+offset-Date.UTC(year,11,1))/day)
}
export const lightsDay=t=>t===23||t===24

// The first six draws are the original winter schedule. Extra traits have
// their own stream so even the households that never participate stay put.
export function household(seed){
  const r=random(seed+'/winter')
  if(r()>=.64)return {personality:'Nonparticipant',level:0}
  const installed=Math.max(-30,quantile(r(),up)),removed=quantile(r(),down),size=r()
  const level=size<.42?1:size<.74?2:size<.95?3:4
  const multicolor=r()<.46,off=r()<.12?30:r.range(21.65,25.1)
  const fan=random(seed+'/blower'),early=installed< -12,late=removed>50
  const collector=level>=2&&fan()<.17
  const sync=level>=3&&fan()<.36
  const personality=collector?'Inflatable collector':sync?'Synchronized lighting enthusiast':
    level===4?'Enthusiast':early?'Early installer':late?'Late remover':level===1?'Minimalist':'Traditionalist'
  return {spooky:false,level,installed,removed,multicolor,off,early,late,collector,sync,personality,
    count:collector?3:fan()<[0,.025,.24,.72,.95][level]?1:0,
    delay:fan.int(-25,45)*60,always:fan()<.047,leans:fan()<.073,protected:fan()<.83,
    fill:fan.range(6,12),drain:fan.range(8,18)}
}

export function displayFor(seed,t){
  if(t< -69||t>68)return null
  if(t> -31){
    const state=household(seed)
    return state.level&&t>=state.installed&&t<state.removed?state:null
  }
  const r=random(seed+'/october')
  if(r()>=.68||t<quantile(r(),autumn))return null
  const size=r()
  return {spooky:true,level:size<.42?1:size<.74?2:size<.95?3:4,
    multicolor:r()<.46,off:r()<.12?30:r.range(21.65,25.1)}
}

// Cache solar crossings per local day, including the offset after a DST change.
const days=new WeakMap()
export function lawnClock(game){
  const {world,ms,zoneOffset,conditions,time}=game
  const date=Math.floor((ms+zoneOffset)/day)
  let cycle=days.get(world)
  if(!cycle||cycle.date!==date||cycle.offset!==zoneOffset){
    cycle={date,offset:zoneOffset,...sunriseSunset(ms,world,zoneOffset)}
    days.set(world,cycle)
  }
  return {...cycle,seconds:mod(ms+zoneOffset,day)/1000,pace:game.liveClock?1:clamp(game.rate||1,1,60),
    severe:severe(conditions),change:game.windChange==null?Infinity:time-game.windChange}
}
export const severe=c=>!!c&&(c.kind==='Tornado'||c.storm||c.wind>=21)

// Noon to noon makes a 12:45 AM shutoff part of the previous evening.
// Sample the running clock, never the age of the mesh.
export function blower(state,clock){
  const {seconds,rise,set,pace=1,change=Infinity}=clock
  const {delay,off,fill,drain}=state
  const hour=seconds<43200?seconds+86400:seconds
  const start=set+delay,stop=off>=29?86400+rise:off*3600
  const elapsed=(hour-start)/pace,ending=(hour-stop)/pace
  let factor=state.always?1:Math.min(clamp(elapsed/fill),clamp(1-ending/drain))
  let mode=factor===0?'OFF':factor===1?'ACTIVE':ending>=0?'DEFLATING':'INFLATING'
  if(state.protected){
    if(clock.severe){
      factor*=clamp(1-change/drain)
      mode='STORM_DISABLED'
    }else if(factor&&change<fill){
      factor*=clamp(change/fill)
      mode='INFLATING'
    }
  }
  return {mode,factor}
}

export function lawnWind({wind,angle},reduced=false){
  const lean=reduced?0:Math.min(.158,wind*.006)
  return [-Math.sin(angle)*lean,Math.cos(angle)*lean]
}
