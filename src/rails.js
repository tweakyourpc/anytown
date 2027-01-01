import {railed,railLine,railSpans} from './clearance.js'
import {deck,groundY,roadAtHeight} from './elevation.js'
import {clamp,distance,project} from './math.js'

// Guardrails hold cars and people, and nobody leaves a raised road sideways.
// Heights here are absolute: a deck's height above the ground jumps at every bank.
const rail=.2,tall=1.2,kept=new WeakMap()
export const standing=(world,p,level=p.deck||0)=>groundY(world,p)+level
const top=(world,s,foot)=>groundY(world,foot)+deck(s,foot.t)
// The same spans that are drawn (freeway in roads.js), kept until the ground changes.
function spans(world,s,side){
  let k=kept.get(s)
  if(!k||k.relief!==world.relief||k.graded!==s.graded)kept.set(s,k={relief:world.relief,graded:s.graded})
  return k[side]??=railed(s,side)?railSpans(world,s,side):[]
}
// Where something of radius r ends up when it moves between two points: pushed back
// from every rail it would touch or cross. `yaw` is the direction of the last rail hit.
export function hold(world,from,to,r,y){
  let {x,z}=to,yaw=null
  for(let pass=0;pass<2;pass++)for(const s of world.streets.near(to,r+2)){
    if(!s.bridge&&s.kind!=='motorway'&&!s.graded)continue
    const sin=Math.sin(s.yaw),cos=Math.cos(s.yaw),along=(x-s.a.x)*sin+(z-s.a.z)*cos
    if(along<-1.2||along>s.len+1.2)continue
    const u=(x-s.a.x)*cos-(z-s.a.z)*sin,was=(from.x-s.a.x)*cos-(from.z-s.a.z)*sin
    if(Math.abs(u)<railLine(world,s,0)-rail-r)continue
    const level=top(world,s,project({x,z},s.a,s.b))
    if(Math.abs(level-y)>tall)continue
    for(const side of [-1,1]){
      const wall=railLine(world,s,side)
      const joined=n=>n.links.some(e=>e.seg!==s&&(e.seg.bridge||e.seg.graded))?1.2:0
      if(!spans(world,s,side).some(([a,b])=>along>=a-(a<.01?joined(s.a):0)&&along<=b+(b>s.len-.01?joined(s.b):0)))continue
      const inside=was*side<wall,room=inside?Math.max(0,wall-rail-r):wall+rail+r,over=(u*side-room)*(inside?1:-1)
      if(over<=0||!inside&&(was*side>wall+6||u*side<-wall))continue
      const push=side*over*(inside?-1:1)
      x+=cos*push;z-=sin*push;yaw=s.yaw
      break
    }
  }
  return yaw===null?null:{x,z,yaw}
}
// Out on the water, or on it under a bridge: no road at this height is near.
export const afloat=(world,p,y)=>!!world.water?.stops&&!Number.isNaN(world.water.maskAt(p.x,p.z))&&
  ![...world.streets.near(p,14)].some(s=>{const foot=project(p,s.a,s.b);return foot.d<s.width/2+(s.bay?.walk||2.6)&&Math.abs(top(world,s,foot)-y)<1.6})
// Whether someone can step from one place to another beside it.
export const reach=(world,from,to,r)=>{
  const y=standing(world,from)
  return !hold(world,from,to,r,y)&&!afloat(world,to,y)&&!((from.deck||0)>tall&&y-standing(world,to,roadAtHeight(world,{...to,deck:from.deck})?.y||0)>tall)
}
// The last line of defence, for openings in a rail and shoves from traffic: whoever
// stood on a raised road and is suddenly far below goes back to where they stood.
export function perch(game,p,layer){
  const {world,ledge}=game,y=standing(world,p,layer?.y||0)
  if(ledge&&ledge.p===p&&ledge.world===world&&!p.lift&&ledge.deck>tall&&distance(p,ledge)<5&&y<ledge.y-tall){
    Object.assign(p,{x:ledge.x,z:ledge.z,deck:ledge.deck,speed:clamp((p.speed||0)*-.15,-1,1)})
    if(p===game.vehicle)Object.assign(p,{slide:null,knock:null,spin:0,yawRate:0,heading:p.yaw})
    return true
  }
  game.ledge={p,world,x:p.x,z:p.z,deck:layer?.y||0,y}
  return false
}
