import {project} from './math.js'

// Road paint, spawn points and both kinds of automatic driving use the same
// cross-section. Positive offset is measured to the driver's right.
export function crossSection(s){
  if(s.bay){
    const lane=s.bay.low?3.6:3.66,shift=s.bay.high?.55:0
    return {paved:2*lane,parking:0,lanes:2,lane,shift,offset:lane/2-shift}
  }
  // Six narrow lanes cross the Golden Gate Bridge, and a wall on wheels between them.
  if(s.famous==='skyway')return {paved:7.32,parking:0,lanes:2,lane:3.66,shift:.6,offset:1.23}
  if(s.famous&&s.famous!=='kit')return {paved:8.4,parking:0,lanes:3,lane:2.8,shift:.1,offset:2.7}
  const w=s.width,ramp=s.kind==='ramp',freeway=s.kind==='motorway'
  const local=!s.kind||['minor','residential','living_street','unclassified'].includes(s.kind)
  const parking=!ramp&&!freeway&&!s.bridge&&w>8.8&&w<=11.5&&s.sidewalk&&!s.aadt&&local
  const paved=w-(ramp?2:freeway?3.2:parking?3.68:0)
  const lanes=ramp?1:freeway?Math.max(2,Math.round(paved/3.6)):
    s.oneway&&paved<5.8?1:s.aadt&&w>12&&!s.oneway?4:2
  const lane=paved/lanes,shift=freeway&&s.oneway?.55:0
  return {paved,parking,lanes,lane,shift,offset:(paved-lane)/2-shift}
}

export const bridgeWalk=(s,side)=>s.bay&&(s.bay.single||side*s.oneway===-1)?s.bay.walk:0
export const sidewalkWidth=(world,s)=>s.sidewalk?(world.osm?1.95:4.07):0

export function clearOfPavement(world,p,margin=.6){
  for(const s of world.streets.near(p,18)){
    if(project(p,s.a,s.b).d<s.width/2+sidewalkWidth(world,s)+margin)return false
  }
  return true
}
