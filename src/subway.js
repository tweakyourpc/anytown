import {bounds,distance,forward,project,rect,turn} from './math.js'
import {mapPoint} from './geography.js'
import {blocked} from './world.js'
import {activate} from './metro.js'
import {wellEnd,wellHalf} from './subway-entry.js'

// The New York City subway, from the MTA's open data: every underground station,
// its street stairs and the tracks between them. One network serves a whole
// visit, so a ride can cross from one loaded part of the city into the next.
let data=null
const networks=new Map()
export function readSubway(text){data=text?JSON.parse(text):null;networks.clear()}
if(typeof __SUBWAY__!=='undefined')readSubway(__SUBWAY__)
export const hasSubway=world=>!!data&&world.osm&&!!world.projection&&world.lat>40.55&&world.lat<40.93&&world.lon> -74.05&&world.lon< -73.7

const accents=['#1f5c4a','#254f8a','#7a2f2c','#5b3a7a','#8a5a1f','#2b6d78','#3f5f2c','#7d3558']
function network(world){
  const point=(lat,lon)=>mapPoint(world,{lat:lat/1e5,lon:lon/1e5})
  const paths=data.paths.map(flat=>{
    const points=[];let lat=0,lon=0,length=0
    for(let i=0;i<flat.length;i+=2){
      lat+=flat[i];lon+=flat[i+1]
      const p=point(lat,lon)
      if(points.length)length+=distance(p,points.at(-1))
      points.push({...p,at:length})
    }
    return {points,length}
  })
  const names=new Map(data.stations.map(s=>[s.id,s.name]))
  const lines=data.lines.map((l,track)=>({...l,track,names:l.stations.map(id=>names.get(id)),segments:l.segments.map(i=>paths[i])}))
  const stations=data.stations.map((s,i)=>{
    const spots=[]
    for(let k=0;k<s.entrances.length;k+=2)spots.push(point(s.entrances[k],s.entrances[k+1]))
    const mine=lines.filter(l=>l.stations.includes(s.id)),routes=[]
    for(const l of mine)if(!routes.some(r=>r.name===l.name))routes.push(l)
    const station={id:s.id,name:s.name,point:point(...s.at),half:wellHalf,accent:accents[i*5%accents.length],lines:mine,routes,spots,tried:[],entries:[]}
    // Until its streets are loaded, a station only has the mapped position.
    activate(station,{...(spots[0]||station.point),yaw:0})
    return station
  })
  return {style:'nyc',name:'Subway',title:'New York City Subway',stations,lines,segments:lines.map(l=>l.segments),byName:new Map(stations.map(s=>[s.id,s]))}
}

const quiet=/^(motorway|ramp|trunk|service|track)$/
// Stairs run along the curb. Slide the mapped position to the nearest stretch
// of sidewalk with room for them.
function settle(world,spot,placed){
  const roads=[...new Set(world.streets.near(spot,48))].filter(s=>s.width>=5&&s.len>11&&!s.graded&&!s.bridge&&!quiet.test(s.kind||''))
    .map(s=>({s,foot:project(spot,s.a,s.b)})).filter(r=>r.foot.d<48).sort((a,b)=>a.foot.d-b.foot.d).slice(0,6)
  const near=[...new Set(world.streets.near(spot,75))]
  let best=null
  for(const {s,foot} of roads){
    const own=Math.sign((spot.x-foot.x)*Math.cos(s.yaw)-(spot.z-foot.z)*Math.sin(s.yaw))||1
    for(const back of [.35,1.5,3])for(const side of [own,-own])for(let k=0;k<17;k++){
      const slide=(k%2?1:-1)*Math.ceil(k/2)*3,at=foot.t*s.len+slide
      if(at<1||at>s.len-1)continue
      const middle=forward(s.a,s.yaw,at,side*(s.width/2+back+wellHalf+.24)),score=distance(middle,spot)+back*2
      if(score>60||best&&score>=best.score)continue
      for(const yaw of [s.yaw,s.yaw+Math.PI]){
        const entry=forward(middle,yaw,-wellEnd/2)
        if(placed.some(e=>distance(e,entry)<11))continue
        if([world.spawn,world.walkSpawn,world.startCar].some(q=>q&&distance(q,middle)<7))continue
        let ok=true
        for(let d=-2.7;ok&&d<wellEnd+.8;d+=1.2)for(const x of [-1.45,0,1.45]){
          const p=forward(entry,yaw,d,x)
          if(blocked(world,p,.2)||near.some(r=>r.width>4&&project(p,r.a,r.b).d<r.width/2+.12)){ok=false;break}
        }
        if(ok){best={score,entry:{...entry,yaw}};break}
      }
    }
    if(best&&best.score<14)break
  }
  return best?.entry||null
}

export function installSubway(world){
  if(!hasSubway(world))return
  if(!networks.has(world.id)){
    if(networks.size>3)networks.delete(networks.keys().next().value)
    networks.set(world.id,network(world))
  }
  const metro=world.metro=networks.get(world.id),{x0,x1,z0,z1}=world.limit,edge=60
  const within=p=>p.x>x0+edge&&p.x<x1-edge&&p.z>z0+edge&&p.z<z1-edge
  const wells=[],taken=metro.stations.flatMap(s=>s.entries)
  for(const s of metro.stations){
    const fresh=!s.entries.length
    for(const [i,spot] of [...s.spots,s.point].entries()){
      // The station's own position is the last resort.
      if(s.tried[i]||!within(spot)||s.entries.length>=8||i===s.spots.length&&s.entries.length)continue
      s.tried[i]=true
      const entry=settle(world,spot,taken)
      if(entry){s.entries.push(entry);taken.push(entry)}
    }
    if(fresh&&s.entries.length)activate(s,s.entries.reduce((a,b)=>distance(a,s.entry)<=distance(b,s.entry)?a:b))
    for(const e of s.entries){
      if(e.x<x0||e.x>x1||e.z<z0||e.z>z1)continue
      const mid=forward(e,e.yaw,(wellEnd+.55)/2),points=rect(mid.x,mid.z,wellHalf*2+.46,wellEnd-.35,e.yaw),box=bounds(points)
      world.solids.add({points,...box,height:1.2},box)
      world.props.push({x:e.x,z:e.z,type:'subwayEntry',yaw:e.yaw+Math.PI,station:s,reach:5})
      const front=forward(e,e.yaw,-2.55)
      world.places.push({name:'Subway · '+s.name,role:'station',x:front.x,z:front.z,metro:s,extra:e!==s.entries[0]})
      wells.push(e)
    }
  }
  // Clear the sidewalk around each stairway.
  const covered=p=>wells.some(e=>{
    const dx=p.x-e.x,dz=p.z-e.z,d=dx*Math.sin(e.yaw)+dz*Math.cos(e.yaw)
    return d>-3&&d<wellEnd+.9&&Math.abs(dx*Math.cos(e.yaw)-dz*Math.sin(e.yaw))<2.1
  })
  world.props=world.props.filter(p=>p.type==='subwayEntry'||p.type==='parked'||!covered(p))
  if(world.vents)world.vents=world.vents.filter(v=>!covered(v))
}
// New streets can move the stairs of the station the player is standing in.
export function keepFacing(game,build){
  const stop=game.transit?.stop,yaw=stop?.yaw,world=build()
  if(stop&&stop.yaw!==yaw){
    const rotation=turn(yaw,stop.yaw)
    game.player.yaw+=rotation
    game.emit('metroTurn',rotation)
  }
  return world
}
