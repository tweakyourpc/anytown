import {deck,groundY} from './elevation.js'
import {bridgeWalk,crossSection,sidewalkWidth} from './lanes.js'
import {forward,project} from './math.js'

// Upright parts of each roadside object: offset across it, half width, bottom, top.
const parts={
  exit:o=>[[0,.3,0,8.7],[(o.left?1:-1)*(o.reach+o.span*.24),4.2,6.05,10.3]],
  gore:()=>[[0,.95,0,2.4]],
  limit:()=>[[0,.35,0,2.6]],
  crossing:()=>[[0,.5,0,2.9]],
  lotteryboard:()=>[[-4.3,.2,0,5.2],[4.3,.2,0,5.2],[0,5.7,4.5,8.1]],
  distancesign:()=>[[-1.9,.1,0,4.4],[1.9,.1,0,4.4],[0,2.8,3.8,6]],
  pylon:()=>[[0,2.4,0,7.4]],lamp:()=>[[0,.2,0,6]],flag:o=>[[0,.1,0,9*o.size]],
  tree:o=>[[0,o.size*.2,o.size*.3,o.size],[0,.2,0,o.size*.3]]
}
// Whether an object stands clear of every road, on its own level and the others.
// Decks are 1.3 m thick with a 1 m wall on top, and trucks need 4.2 m.
export function clearOfRoads(world,o){
  const base=o.deck||0,roads=[...world.streets.near(o,24)]
  return parts[o.type](o).every(([across,half,low,high])=>{
    const n=Math.max(1,Math.ceil(half/1.2)),post=low===0
    for(let k=-n;k<=n;k++){
      const p=forward(o,o.yaw||0,0,across+half*k/n)
      for(const r of roads){
        const foot=project(p,r.a,r.b),room=r.width/2-foot.d
        if(room<(post?-.1:-.6))continue
        const y=deck(r,foot.t)
        // A post may stand on the edge of the road it belongs to.
        if(post&&room<1.25&&Math.abs(y-base)<.8)continue
        if(y-1.4<base+high&&y+(post?1:4.2)>base+low)return false
      }
    }
    return true
  })
}
// Trees, lamps and poles that would poke through a bridge are left out.
export const underBridge=(world,o)=>!!parts[o.type]&&
  [...world.streets.near(o,12)].some(r=>r.graded&&Math.max(...r.rise)>1)&&!clearOfRoads(world,o)

// A bridge has walls and a freeway a median rail. Any other road has a rail only where
// it is raised, outside its sidewalk.
const raised=1.5
const median=(r,side)=>r.kind==='motorway'&&r.oneway&&side===(r.oneway<0?-1:1)&&crossSection(r).lanes>1
export const railed=(r,side)=>r.bridge||median(r,side)||!!r.graded&&Math.max(...r.rise)>raised
export const railLine=(world,r,side)=>r.width/2+bridgeWalk(r,side)+(!r.bridge&&r.sidewalk?sidewalkWidth(world,r)+.12:-.22)
// Where the guardrail on one side of a road runs. It opens wherever another
// road joins at the same height, so nothing is drawn across a ramp.
const meets=(r,s)=>s.a===r.a||s.a===r.b||s.b===r.a||s.b===r.b
// Heights are true ones: on a slope two decks at one level stand differently high above their ground.
export function railSpans(world,r,side){
  const level=(s,t,p)=>deck(s,t)+groundY(world,p)
  const across=side*railLine(world,r,side),always=r.bridge||median(r,side),n=Math.max(1,Math.ceil(r.len)),spans=[]
  const others=[...world.streets.near({x:(r.a.x+r.b.x)/2,z:(r.a.z+r.b.z)/2},r.len/2+20)].filter(s=>s!==r&&
    !(s.oneway&&r.oneway&&s.kind===r.kind&&Math.cos(s.yaw-r.yaw)*s.oneway*r.oneway<-.985))
  let from=null
  for(let i=0;i<=n;i++){
    const t=(i+.5)/n,p=i<n&&forward(r.a,r.yaw,t*r.len,across)
    const here=p&&level(r,t,forward(r.a,r.yaw,t*r.len))
    const rail=p&&(always||deck(r,t)>raised)&&!others.some(s=>{
      const foot=project(p,s.a,s.b)
      return foot.d<s.width/2+(!r.bridge&&r.sidewalk&&s.sidewalk?1.6:-.4)&&(meets(r,s)||Math.abs(level(s,foot.t,foot)-here)<1.2)
    })
    if(rail&&from==null)from=i
    if(!rail&&from!=null){spans.push([from/n*r.len,i/n*r.len]);from=null}
  }
  return spans
}
