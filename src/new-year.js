import {clamp,distance} from './math.js'

// New Year's Eve in Times Square, by the local clock and for any year.
const day=86400
export function newYear(game){
  const now=game.ms+(game.zoneOffset||0),d=new Date(now),y=d.getUTCFullYear()
  const left=(Date.UTC(y+1,0,1)-now)/1000,since=(now-Date.UTC(y,0,1))/1000
  return {left,since,year:d.getUTCMonth()>5?y+1:y,counting:left<=8*day,final:left<=60,party:since<3600}
}
// How full the square is, from 0 to 1. People start arriving at noon, it is
// packed by six, and it empties in the two hours after midnight.
export function gathering(game){
  const {left,since}=newYear(game)
  if(left<=day/2)return clamp((day/2-left)/(day/4))
  return clamp((2*3600-since)/(1.6*3600))
}
// The big moment always runs at its real speed, however fast the clock goes.
export const showtime=90,encore=300
export function clockStep(game,seconds){
  const o=game.world.timesSquare
  if(!o||seconds<=0||distance(game.focus,o.centre)>700)return seconds
  const {left,since}=newYear(game),real=seconds/Math.max(1,game.rate)
  if(left<=showtime||since<encore)return Math.min(seconds,real)
  return Math.min(seconds,left-showtime+.001)
}
export function countdown(left){
  const s=Math.max(0,Math.ceil(left)),two=n=>String(n).padStart(2,'0')
  return [String(Math.floor(s/day)),two(Math.floor(s%day/3600)),two(Math.floor(s%3600/60)),two(s%60)]
}

// Broadway and Seventh Avenue close to cars, and so does any street that
// would lead a car into a dead end there.
export function closures(world){
  const {street}=world.timesSquare,near=world.segments.filter(s=>street(s.a)<420||street(s.b)<420)
  const shut=new Set(near.filter(s=>Math.min(street(s.a),street(s.b))<14))
  for(let more=true;more;){
    more=false
    for(const s of near){
      if(shut.has(s))continue
      const stuck=[s.a,s.b].some(node=>node.exits.length&&[s.a,s.b].some(from=>from.exits.some(e=>e.seg===s&&e.to===node))&&
        node.exits.some(e=>shut.has(e.seg))&&!node.exits.some(e=>e.seg!==s&&!shut.has(e.seg)))
      if(stuck){shut.add(s);more=true}
    }
  }
  return shut
}
export class Streets{
  update(game){
    const {world}=game,busy=!!world.timesSquare&&gathering(game)>.12
    if(this.shut&&(!busy||this.world!==world)){
      for(const s of this.shut)s.closed=false
      if(this.world===world)game.cars.push(...this.away.filter(c=>!game.cars.some(o=>o.id===c.id)))
      this.shut=null
    }
    if(!busy)return
    if(!this.shut){
      this.world=world;this.shut=closures(world);this.away=[];this.next=0
      for(const s of this.shut)s.closed=true
    }
    if(game.time<this.next)return
    this.next=game.time+.5
    const {street}=world.timesSquare
    const tow=c=>c!==game.vehicle&&!c.owned&&!c.animal&&!c.rental&&c.id!==game.job?.vehicle&&(c.ai?c.edge?.seg.closed:street(c)<26)
    if(!game.cars.some(tow))return
    this.away.push(...game.cars.filter(tow));game.cars=game.cars.filter(c=>!tow(c))
  }
}
