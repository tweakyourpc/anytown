import {planting} from './planting.js'
import {installWall} from './wall.js'
import {dress,dry,localeOf,grow} from './locale.js'
import {vents} from './steam.js'
import {hasSubway,installSubway} from './subway.js'
import {installOculus} from './oculus.js'
import {claimPools,installHandmade} from './handmade.js'
import {installTimesSquare} from './times-square.js'
import {waterModel,lookouts as waterLookouts} from './waterworks.js'
import {crossed,tileWater} from './tile-water.js'
import {deck,deck as heightOf} from './elevation.js'
import {grades,relief,groundY} from './elevation.js'
import {frontage,layout} from './frontage.js'
import {corridor,surveyed} from './sarasota.js'
import {leaveTown} from './country.js'
import {farmsteads,plantFields,yards} from './farm.js'
import {installEnergy} from './energy.js'
import {civicPoles} from './streetscape.js'
import {flagOf} from './nation.js'
import {aisleLots,animalSigns,exitSigns,flagpoles,mailboxes,parkedCars,speedSigns} from './roadside.js'
import {mileSigns} from './mileposts.js'
import {underBridge} from './clearance.js'
import {bore} from './tunnels.js'
import {clearSite,onGoldenGate,solids} from './golden-gate.js'
import {causewayParks,sarasotaBridges} from './sarasota-bridges.js'
import {onSkyway,skywaySolids} from './skyway.js'
import {clearKitSites,kitSigns,onKit} from './bridge-kits.js'
import {clearOfPavement,crossSection,sidewalkWidth} from './lanes.js'
import {brandOf,rentalBrands,rentalType} from './brands.js'
import {isOutdoors,kindOf,rank} from './kinds.js'
import {bounds,distance,direction,forward,Grid,hash,inside,polygonDistance,project,random,rect} from './math.js'

export function closestRoad(world,p,radius=80) {
  let best
  for(const road of world.streets.near(p,radius)){
    const foot=project(p,road.a,road.b)
    if(foot.d<=radius && (!best || foot.d<best.d)) best={...foot,road,yaw:road.yaw}
  }
  return best
}

function network(world){
  const crossings=sarasotaBridges(world)
  const nodes=new Map(), segments=[], streets=new Grid(40)
  function nodeFor(p){
    const id=Math.round(p.x*10)+','+Math.round(p.z*10)+(p.level==null?'':'@'+p.level)
    if(!nodes.has(id))nodes.set(id,{id,...p,exits:[],links:[],radius:0})
    return nodes.get(id)
  }
  let total=0
  for(const road of world.roads){
    for(let i=1;i<road.points.length;i++){
      const a=nodeFor(road.points[i-1]),b=nodeFor(road.points[i])
      if(a===b)continue
      const len=distance(a,b),yaw=direction(a,b)
      total+=len
      if(total>1000000 || segments.length>=75000) throw Error('Choose a smaller road network.')
      const seg={...bounds([a,b]),a,b,len,yaw,gravel:road.gravel,width:road.width,name:road.name,oneway:road.oneway,kind:road.kind,ref:road.ref,network:road.network,famous:road.famous,
        layer:road.layer??(road.bridge?1:0),bridge:!!road.bridge, // decks only for known bridges (bridge tags), never from layer alone
        sidewalk:world.osm?!world.wild&&!road.bridge&&road.width>=5.8&&!['motorway','trunk','ramp'].includes(road.kind):road.sidewalk&&Math.abs((a.x+b.x)/2)<155&&Math.abs((a.z+b.z)/2)<145}
      if(seg.bridge&&crossings.length){
        const bay=crossings.find(c=>c.matches(a)&&c.matches(b))
        if(bay)Object.assign(seg,{bay,width:bay.width})
      }
      corridor(world,seg)
      seg.laneOffset=crossSection(seg).offset
      segments.push(seg)
      streets.add(seg,seg,seg.width/2)
      for(const [from,to,side] of [[a,b,1],[b,a,-1]]){
        const edge={from,to,seg,len,yaw:direction(from,to)}
        from.radius=Math.max(from.radius,seg.width/2)
        from.links.push(edge)
        if(!road.oneway || road.oneway===side)from.exits.push(edge)
      }
    }
  }
  if(!segments.length&&!(world.center?.x||world.center?.z))throw Error('No connected streets in this map.')
  const junctions=[...nodes.values()].filter(n=>n.links.length>=3)
  for(const s of world.signals){
    let node,dist=21
    for(const r of streets.near(s,20)){
      for(const p of [r.a,r.b]){
        const score=distance(s,p)+(p.links.length<3?5:0)
        if(score<dist){dist=score;node=p}
      }
    }
    if(node)node.signal=s.phase||0
  }
  return {junctions,segments,streets,nodes}
}

export function stopSign(world,node,seg){
  if(node.links.length<3||node.signal!==undefined||seg.width<4.9||seg.len<node.radius+3.2)return false
  if(!world.osm&&Math.max(Math.abs(node.x),Math.abs(node.z))>=160)return false
  if(seg.kind==='ramp'||seg.kind==='motorway')return false
  return seg.width<Math.max(...node.links.map(e=>e.seg.width))-1.5
}

export function green(node,yaw,time) {
  return greenLeft(node,yaw,time)>0
}
// Seconds of green left for traffic heading this way (Infinity without a signal). The last three are yellow.
export function greenLeft(node,yaw,time){
  if(node.signal===undefined) return Infinity
  const axis=Math.abs(Math.sin(yaw))>.707 ? 0:1
  return 9.3-((time+node.signal+axis*10)%20)
}

// Routes start and finish mid-block. Only legal directions get edges on one-way streets.
function startRoad(world,start){
  const near=closestRoad(world,start,240)
  if(!near||!Number.isFinite(start.yaw)||start.speed===undefined)return near
  let best=near,score=Infinity
  for(const road of world.streets.near(start,near.d+8)){
    const foot=project(start,road.a,road.b)
    if(foot.d>near.d+8)continue
    const s=foot.d+Math.abs(Math.sin(start.yaw-road.yaw))*9
    if(s<score){score=s;best={...foot,road,yaw:road.yaw}}
  }
  return best
}

// Pull up on a proper street near the destination rather than in an alley behind it.
function endRoad(world,dest){
  const near=closestRoad(world,dest,240)
  if(!near||near.road.width>=5)return near
  let best=near,score=Infinity
  for(const road of world.streets.near(dest,near.d+25)){
    if(road.width<5)continue
    const foot=project(dest,road.a,road.b)
    if(foot.d<score&&foot.d<near.d+25){score=foot.d;best={...foot,road,yaw:road.yaw}}
  }
  return best
}

// `guide` tells how far it still is from a point to a destination beyond these streets.
export function route(world,start,dest,guide=null){
  const first=startRoad(world,start),last=endRoad(world,dest)
  if(!first||(!last&&!dest.town))return []
  const beyond=world.projection&&dest.town&&(dest.x<world.limit.x0||dest.x>world.limit.x1||dest.z<world.limit.z0||dest.z>world.limit.z1)
  const compact=p=>({x:p.x,z:p.z})
  const points=[compact(first)]
  const facing=Number.isFinite(start.yaw)&&start.speed!==undefined?start.yaw:null
  const behind=p=>facing!==null&&Math.sin(facing)*(p.x-first.x)+Math.cos(facing)*(p.z-first.z)<-1
  if(last&&first.road===last.road && (!first.road.oneway || (last.t-first.t)*first.road.oneway>=0) && !behind(last))
    return points.concat(compact(last))
  const queue=[],cost=new Map(),parent=new Map()
  let best,score=Infinity
  function finish(node,final){
    const tail=[]
    for(let p=node;p;p=parent.get(p))tail.push(compact(p))
    const path=points.concat(tail.reverse())
    if(final)path.push(compact(final))
    return path.filter((p,i)=>!i||distance(path[i-1],p)>.08)
  }
  function offer(node,amount,via){
    if((cost.get(node)??Infinity)<=amount)return
    cost.set(node,amount);parent.set(node,via)
    const rank=amount+distance(node,last||dest)
    let index=queue.length
    queue.push(null)
    while(index>0){
      const k=(index-1)>>1
      if(queue[k].rank<=rank)break
      queue[index]=queue[k];index=k
    }
    queue[index]={node,rank,amount}
  }
  const turnaround=p=>behind(p)?220:0
  const back=new Map([[first.road.a,first.road.b],[first.road.b,first.road.a]])
  if(first.road.oneway<=0)offer(first.road.a,first.t*first.road.len+turnaround(first.road.a),null)
  if(first.road.oneway>=0)offer(first.road.b,(1-first.t)*first.road.len+turnaround(first.road.b),null)
  while(queue.length){
    const {node,amount}=queue[0],end=queue.pop()
    if(queue.length){
      let i=0
      while(i*2+1<queue.length){
        let k=2*i+1
        if(k+1<queue.length && queue[k+1].rank<queue[k].rank)k++
        if(queue[k].rank>=end.rank)break
        queue[i]=queue[k];i=k
      }
      queue[i]=end
    }
    if(amount!==cost.get(node))continue
    if(last&&((node===last.road.a&&last.road.oneway>=0)||(node===last.road.b&&last.road.oneway<=0)))return finish(node,last)
    if(world.projection){
      // Guide longer journeys toward a connected exit from this window.
      const {x0,x1,z0,z1}=world.limit
      const exit=Math.min(node.x-x0,x1-node.x,node.z-z0,z1-node.z)<2
      const d=distance(node,dest)
      // Streets that end within sight, at the water or in a valley, lead nowhere.
      const left=beyond&&exit&&guide?guide(node):Infinity
      const rank=beyond?left<Infinity?left+amount:(exit?1e7:1e8)+d+amount*.12:d+(dest.town&& !last?(exit?0:600)+amount*.12:0)
      if(rank<score&&(dest.town||d<240)){best=node;score=rank}
    }
    // No turning around in the middle of a junction: never straight back down the street just driven.
    const came=parent.get(node)||back.get(node)
    for(const e of node.exits)if(e.to!==came||node.exits.length===1&&!node.under)offer(e.to,amount+e.len*(e.seg.width<5?3:1),node)
    for(const e of node.under||[])if(e.to!==came)offer(e.to,amount+e.len,node)
  }
  return best?finish(best):[]
}

// Where a road lies over or under a building, or null: points along its middle and both edges,
// and the building's own corners where they reach into the road.
function overlap(s,b,box,edge=.5){
  if(project(box,s.a,s.b).d>Math.hypot(box.x1-box.x0,box.z1-box.z0)/2+s.width*edge)return null
  const out=[],steps=Math.max(1,Math.ceil(s.len/3))
  for(let i=0;i<=steps;i++)for(const side of [-edge,0,edge]){
    const p=forward(s.a,s.yaw,s.len*i/steps,side*s.width)
    if(p.x>box.x0&&p.x<box.x1&&p.z>box.z0&&p.z<box.z1&&inside(p,b.points))out.push({...p,t:i/steps})
  }
  for(const q of b.points){const foot=project(q,s.a,s.b);if(foot.d<s.width*edge)out.push({x:q.x,z:q.z,t:foot.t})}
  return out.length?out:null
}
const reachOf=box=>Math.max(box.x1-box.x0,box.z1-box.z0)/2+9
// Heights of buildings are rounded, guessed or missing. One that would reach into the road above
// it is really lower, unless it rises well past the road: then the road runs through it. A nameless
// shed in the middle of a street is a mistake in the map. Returns whether a building may stay.
function headroom(world){
  const raised=new Grid(40),streets=new Grid(40)
  for(const s of world.segments)(s.graded&&Math.max(...s.rise)>3.6?raised:streets).add(s,bounds([s.a,s.b]))
  return (b,box)=>{
    if(!b.points||b.kind===2)return true
    const reach=reachOf(box)
    if(!b.name&&(box.x1-box.x0)*(box.z1-box.z0)<60)for(const s of streets.near(box,reach)){
      if(s.width<7||s.graded||s.bridge)continue
      if(project(box,s.a,s.b).d<s.width/2-1)return false
    }
    let room=Infinity
    for(const s of raised.near(box,reach))for(const p of overlap(s,b,box)||[])room=Math.min(room,heightOf(s,p.t,p)+groundY(world,p)-groundY(world,box)-1.5)
    if(room>=2.2&&b.height>room&&b.height<room+6){
      // Too low for the house that was planned here: a plain one instead.
      for(const k of ['style','look','plan','design'])delete b[k]
      b.rise=Math.min(b.rise||0,room*.25);b.height=room
    }
    return true
  }
}
// Airport canopies, arcades and gatehouses stand across a mapped street. Remember those
// streets, so the building is solid everywhere but there.
function passages(world){
  for(const s of world.segments){
    const mid={x:(s.a.x+s.b.x)/2,z:(s.a.z+s.b.z)/2}
    for(const b of world.solids.near(mid,s.len/2+8))
      if(b.points&&!b.parked&&!b.through?.includes(s)&&overlap(s,b,b,s.graded?.5:0))(b.through??=[]).push(s)
  }
}
// On a raised road, whatever stays below the deck is out of the way.
export function blocked(world,p,r=.32,deck=p.deck||0){
  if(p.x<world.limit.x0+r || p.x>world.limit.x1-r || p.z<world.limit.z0+r || p.z>world.limit.z1-r) return true
  if(world.water?.stops?.(p))return true
  for(const b of world.solids.near(p,r)){
    if(deck>1&&deck>(b.height??3)-.3)continue
    if(b.radius){if(distance(p,b)<b.radius+r) return true}
    else if(p.x>b.x0-r && p.x<b.x1+r && p.z>b.z0-r && p.z<b.z1+r){
      const hit=polygonDistance(p,b.points)
      if((hit.inside || hit.d<r)&&!b.through?.some(s=>{
        const foot=project(p,s.a,s.b)
        return foot.d<s.width/2+.6&&(!s.graded||Math.abs(deck-heightOf(s,foot.t,p))<1.6)
      }))return true
    }
  }
  return false
}

export function clearSpot(world,p,r=.4,max=16,avoid=null){
  if(!blocked(world,p,r) && (!avoid || distance(p,avoid)>r+1.7)) return {x:p.x,z:p.z}
  for(let step=1;step<=max*2;step++) for(let k=0;k<16;k++){
    const point=forward(p,k*Math.PI/8,step/2)
    if(!blocked(world,point,r) && (!avoid || distance(point,avoid)>r+1.7)) return point
  }
  return null
}

export function onRoad(world,p,margin,except){
  for(const s of world.streets.near(p,20)){
    if(s===except||except&&s.name&&s.name===except.name&&s.width===except.width)continue
    if(project(p,s.a,s.b).d<s.width/2+margin)return true
  }
  return false
}

function osmDetails(world){
  const rng=random(world.id)
  const candidates=world.segments.filter(r=>r.len>8 && r.width>=(world.wild?4:5)).sort((a,b)=>{
    const score=r=>world.freeway?project(world.center,r.a,r.b).d:Math.hypot(r.x-(world.center?.x||0),r.z-(world.center?.z||0)) + (r.name?0:65) + (r.width<5?90:0) - Math.min(r.width,12)*2
    return score(a)-score(b)
  })
  const reserved=new Grid(20)
  for(const seg of candidates.length?candidates:world.segments){
    if(world.freeway&&seg.kind!=='motorway'&&candidates[0]?.kind==='motorway')continue
    const yaw=seg.oneway===-1?seg.yaw+Math.PI:seg.yaw
    const anchor=world.freeway?project(world.center,seg.a,seg.b):seg
    const car=forward(anchor,yaw,0,-seg.laneOffset)
    const foot=forward(car,yaw,0,-1.55)
    if(blocked(world,car,1.3)||blocked(world,foot,.4))continue
    world.spawn={...foot,yaw,deck:deck(seg,anchor.t??.5)}
    const walk=forward(anchor,yaw,0,-seg.width/2-.9)
    if(seg.sidewalk&&!blocked(world,walk,.4))world.walkSpawn={...walk,yaw,deck:world.spawn.deck}
    world.startCar={...car,yaw,deck:world.spawn.deck}
    break
  }
  if(!world.spawn){
    if(!(world.center?.x||world.center?.z))throw Error('No safe place to start. Choose another district.')
    world.spawn={...world.center,yaw:0,deck:0};world.startCar={...world.spawn}
  }
  for(const b of world.buildings){
    if(!b.name)continue
    const brand=brandOf(b.name)
    const road=brand?(b.front=frontage(world,b,true)):closestRoad(world,b,150)
    if(!road)continue
    const edge=polygonDistance(road,b.points)
    const p=clearSpot(world,forward(edge,direction(edge,road),1))
    if(p)world.places.push({name:b.name,role:'mapped',...p,building:b,wikipedia:b.wikipedia,wikidata:b.wikidata})
    if(brand&&world.survey&&edge.d>19){
      const yaw=direction(edge,road)
      for(const side of [-1,1])for(let offset=10;offset<Math.min(edge.d-9,56);offset+=18){
        const c=forward(edge,yaw,offset,side*11)
        const points=rect(c.x,c.z,15,16,yaw)
        if([c,...points].some(q=>blocked(world,q,1)||onRoad(world,q,.5)))continue
        if(world.lots.some(l=>inside(c,l.points)))continue
        world.lots.push({points,aisle:true,estimated:true})
      }
    }
    if(brand?.pylon&&road.d<215){
      const out=direction(road,edge)
      for(const k of [12,-12,17,-17,8,-8,5,-5]){
        const spot=forward(road,out,road.road.width/2+3.25,k)
        if(blocked(world,spot,.8)||onRoad(world,spot,2.1)||world.props.some(q=>q.type==='pylon'&&distance(q,spot)<12))continue
        world.props.push({...spot,type:'pylon',brand:brand.key,yaw:road.road.yaw,size:1});break
      }
    }
    if(brand&&rentalBrands.has(brand.key)&&road.d<215){
      const out=direction(road,edge),yaw=direction(edge,road)
      for(let i=0;i<2;i++){
        const spot=forward(road,out,road.road.width/2+4.5,10-i*7)
        if(blocked(world,spot,1.1))continue
        world.rides.push({type:rentalType(brand.key),x:spot.x,z:spot.z,yaw,color:brand.key==='uhaul'?'#e8e4da':'#b9c0c8',owned:false,rental:true})
      }
    }
  }
  for(const r of candidates){
    const near=distance(r,world.spawn)
    // Curbside parking only where it's legal in practice: local streets, never arterials or highways.
    if(world.rides.length<100 && r.len>19 && near>10 && (!world.osm||/^(minor|residential|living_street|unclassified)$/.test(r.kind||'')&&r.width<=10) && rng()<.36){
      const yaw=r.oneway<0?r.yaw+Math.PI:r.yaw
      const p=forward(r,yaw,0,-r.width/2-1.67)
      const arterial=world.osm&&[...world.streets.near(p,22)].some(s=>!/^(minor|residential|living_street|unclassified|service)$/.test(s.kind||'')&&project(p,s.a,s.b).d<s.width/2+18)
      if(!arterial&&!blocked(world,p,1.35)&&!onRoad(world,p,1.35))world.rides.push({...p,yaw,type:rng.pick(['pickup','compact','sedan','wagon']),color:rng.pick(['#943027','#235656','#a3a79e','#363b49'])})
    }
    if(world.gulf&&r.kind==='motorway'){
      const trees=random('verge'+r.a.id)
      for(let t=5;t<r.len;t+=trees.range(6,11)){
        const p=forward(r.a,r.yaw,t,(r.oneway<0?1:-1)*trees.range(20,34))
        if(blocked(world,p,3)||onRoad(world,p,6))continue
        world.props.push({...p,type:'tree',verge:true,gulf:true,size:trees.range(5,10)})
      }
    }
    if(r.graded||r.kind==='motorway'||r.kind==='ramp'||r.len<16 || world.wild || world.props.length>=2600) continue
    for(let n=9;n<r.len-7;n+=17){
      const side=rng()<.5?1:-1
      const feature=rng()<.5?'lamp':'tree'
      const pad=feature==='tree'?sidewalkWidth(world,r)+.92:.32
      const p=forward(r.a,r.yaw,n,(r.width/2+pad)*side)
      if(blocked(world,p,.6) || onRoad(world,p,.6,r) || distance(world.spawn,p)<4 || [...reserved.near(p,4)].some(q=>distance(p,q)<4))continue
      if(world.open?.(p)||surveyed(world,p)&&rng()<.7)continue
      if(feature==='tree'&&!clearOfPavement(world,p))continue
      const obj={...p,gulf:world.gulf,type:feature,verge:feature==='tree',yaw:r.yaw+Math.PI/2,size:feature==='lamp'?1:rng.range(4,7)}
      reserved.add(obj);world.props.push(obj)
    }
  }
}

// Inside an airport's boundary nobody lives: no made-up homes, and small mapped buildings are sheds and booths with flat roofs.
const airfield=(world,p)=>!!world.aerodromes?.some(r=>inside(p,r))
function airfieldBuildings(world){
  if(!world.aerodromes?.length)return
  for(const b of world.buildings)if(b.kind===1&&!b.estimated&&airfield(world,bounds(b.points)))Object.assign(b,{kind:0,rise:0})
}
function infill(world,locale){
  const rng=random(world.id+'-infill'),L=world.limit
  const taken=new Grid(30)
  for(const shape of [...world.buildings.map(b=>b.points),...(world.lots||[]).map(l=>l.points)]){
    const box=bounds(shape);taken.add(box,box)
  }
  const clear=pts=>{
    const box=bounds(pts)
    if(surveyed(world,box)||world.water?.wetAt&&[...pts,box].some(p=>world.water.wetAt(p.x,p.z)))return false
    if(world.aerodromes&&[...pts,box].some(p=>airfield(world,p)))return false
    for(const s of world.streets.near(box,31))
      if((s.kind==='motorway'||s.kind==='ramp')&&project(box,s.a,s.b).d<s.width/2+23)return false
    if(box.x0<L.x0+2||box.x1>L.x1-2||box.z0<L.z0+2||box.z1>L.z1-2)return false
    for(const o of taken.near(box,12))
      if(box.x0<o.x1+2.4&&box.x1>o.x0-2.4&&box.z0<o.z1+2.4&&box.z1>o.z0-2.4)return false
    for(const p of [...pts,box])for(const s of world.streets.near(p,16))
      if(project(p,s.a,s.b).d<s.width/2+2.4)return false
    return true
  }
  let added=0
  const houses=new Grid(30)
  for(const b of world.buildings)houses.add(b,bounds(b.points))
  for(const a of world.addresses||[]){
    if(added>=9000)break
    if([...houses.near(a,2)].some(b=>inside(a,b.points)))continue
    const foot=closestRoad(world,a,60)
    if(!foot||foot.d<3||foot.road.width>10.5||/^(motorway|ramp|trunk|service)$/.test(foot.road.kind||''))continue
    const w=rng.range(10,14),d=rng.range(9,13),back=Math.max(foot.d,foot.road.width/2+rng.range(5.5,8)+d/2)
    const c=forward(foot,direction(foot,a),back)
    const pts=rect(c.x,c.z,d,w,foot.road.yaw)
    if(!clear(pts))continue
    const box=bounds(pts),rise=rng.range(1.3,2.3),walls=rng()<.17?rng.range(5.6,6.4):rng.range(3,3.8)
    taken.add(box,box)
    world.buildings.push({points:pts,height:walls+rise,kind:1,rise,name:'',estimated:true,address:a.number})
    added++
  }
  for(const s of world.segments){
    if(added>=9000)break
    if(s.graded||s.kind==='ramp'||s.width<5||s.width>8.5||s.len<26)continue
    for(const side of [-1,1]){
      let t=rng.range(5,13)
      const mix=locale?.known&&locale.at(s).type
      if(mix&&mix[1]>=3&&!world.gulf){
        // Attached streets: runs of narrow homes close to the sidewalk.
        while(t<s.len-20&&added<9000){
          const n=Math.min(rng.int(5,9),Math.floor((s.len-7-t)/5.1)),w=rng.range(4.7,5.5),d=rng.range(10.5,13.5)
          if(n<2)break
          const at=k=>forward(s.a,s.yaw,t+w*k,side*(s.width/2+3.4+d/2)),middle=at(n/2)
          if(clear(rect(middle.x,middle.z,d,w*n,s.yaw))){
            for(let k=0;k<n;k++){const c=at(k+.5);world.buildings.push({points:rect(c.x,c.z,d,w,s.yaw),height:7,kind:1,rise:0,name:'',estimated:true});added++}
            const box=bounds(rect(middle.x,middle.z,d,w*n,s.yaw));taken.add(box,box)
          }
          t+=w*n+rng.range(3,6)
        }
        continue
      }
      while(t<s.len-7&&added<9000){
        const w=world.gulf?rng.range(13,20):rng.range(10,15),d=world.gulf?rng.range(11,17):rng.range(9,13.5)
        const set=world.gulf?rng.range(10.7,18):rng.range(5.5,9)
        const c=forward(s.a,s.yaw,t+w/2,side*(s.width/2+set+d/2))
        const pts=rect(c.x,c.z,d,w,s.yaw)
        if(clear(pts)){
          const box=bounds(pts),rise=rng.range(1.3,2.3),walls=rng()<.17?rng.range(5.6,6.4):rng.range(3,3.8)
          taken.add(box,box)
          world.buildings.push({points:pts,height:walls+rise,kind:1,rise,name:'',estimated:true})
          added++
        }
        t+=w+rng.range(4,9)
      }
    }
  }
  world.estimatedHomes=added
}

// Remove parked cars from both the scenery and the collision index. Keep the
// original placements so changing modes doesn't move buildings or mailboxes.
export function setParking(world,level){
  if(!world.parkingSpots||world.parkingLevel===level)return
  world.parkingLevel=level
  world.props=world.props.filter(p=>p.type!=='parked')
  for(const [key,items] of world.solids.cells){
    if(items.some(p=>p.parked))world.solids.cells.set(key,items.filter(p=>!p.parked))
  }
  if(level==='Off')return
  for(const car of world.parkingSpots){
    if(level==='Light'&&hash(car.x+','+car.z)%100>=40)continue
    world.props.push(car)
    const box=bounds(car.shape)
    world.solids.add({points:car.shape,...box,parked:true,height:1.5},box)
  }
}

// Water from an OSM snapshot reshapes the ground: surveyed heights where they
// exist, a riverbed under every surface, banks eased down to the water.
export function addWater(world){
  const {field}=world
  if(!world.waters){
    const level=!world.relief&&!field
    world.water=tileWater(world)
    if(level)return world.water
  }else{
    const water=world.water=waterModel(world,world.waters)
    if(!world.falls)water.stops=p=>!Number.isNaN(water.maskAt(p.x,p.z))&&!crossed(world,p)
  }
  const wet=world.water.relief
  // A street over a stream keeps its own level; the bed is cut on either side.
  world.terrainHeight=world.relief=field?(x,z)=>field.street(x,z)>.6?field(x,z):wet(x,z):wet
  if(world.falls)world.lookouts=waterLookouts(world,world.water)
  return world.water
}
function nameShops(world){
  if(!world.pois?.length)return
  const blocks=new Grid(32)
  for(const b of world.buildings)blocks.add(b,bounds(b.points))
  // A name sits on a map point inside its building. Courthouses, police and fire stations come before
  // the café on their corner, then chains, then the rest. The others become tenants with their own shop window.
  const ranked=world.pois.filter(p=>!isOutdoors(p.trade)).map(p=>({p,kind:kindOf(p.name,p.trade),n:rank(p)})).sort((a,b)=>b.n-a.n)
  for(const {p,kind} of ranked){
    let best=null,score=20,home=null
    for(const b of blocks.near(p,20)){
      if(!b.points||b.estimated||b.parked)continue
      const hit=polygonDistance(p,b.points),d=hit.inside?0:hit.d
      // Small buildings count as homes until a shop turns out to be in one. An office may well be in a house.
      if(b.kind===1||b.kind===2){if(!d&&b.kind===1&&b.plain&&kind&&kind.window!=='office'&&!b.name)home=b;continue}
      if(d<score){score=d;best=b}
    }
    if(home&&score){best=home;score=0;Object.assign(home,{kind:0,rise:0})}
    if(!best)continue
    const tall=best.height>40&&/police|fire|library|post|school|community|museum|church|worship|station/.test(kind?.key)
    if(!best.name&&!tall){best.name=p.name;best.trade=p.trade;p.building=best}
    if(score<4&&kind&&/shop|bank|garage/.test(kind.look)){const list=best.shops??=[];if(list.length<24&&!list.some(o=>o.name===p.name))list.push({name:p.name,kind:kind.key,x:p.x,z:p.z})}
  }
  world.pois=world.pois.filter(p=>!p.building)
}
export function prepare(data){
  if(data.land&&data.roads)for(const r of data.roads)if(!r.famous&&onGoldenGate(data,r))Object.assign(r,{famous:true,width:9});else if(!r.famous&&onSkyway(data,r))Object.assign(r,{famous:'skyway',width:12.2});else if(!r.famous&&onKit(data,r))Object.assign(r,{famous:'kit'})
  if(data.land&&data.osm){clearSite(data);clearKitSites(data)}
  const world={places:[],props:[],rides:[],fields:[],seed:data.id,...data,...network(data),
    solids:new Grid(), terrain:new Grid(55)}
  if(world.osm){
    world.gulf=world.lat>=25.1&&world.lat<28.8&&world.lon> -82.85&&world.lon< -81.7
    // Rolling hills are invented where no heights are known. Leave them out over
    // the subway, whose stairs meet the street at one level.
    world.terrainHeight=world.relief=hasSubway(world)?undefined:relief(world)
    if(world.land&&world.relief)world.field=world.relief
    claimPools(world)
    if(world.waters||world.wet?.areas.length||world.wet?.lines.length)addWater(world)
    grades(world)
    bore(world)
  }
  // Climbable silo ladders (prototype: silo props). Stand point sits just
  // outside the top-platform floor rect so climbing does not snap to it.
  world.ladders=[]
  for(const pr of world.props)if(pr.type==='silo'){
    const yaw=pr.yaw||0,sx=Math.sin(yaw),cz=Math.cos(yaw),top=groundY(world,pr)+13.24
    world.ladders.push({x:pr.x+sx*4.3,z:pr.z+cz*4.3,px:pr.x+sx*3.25,pz:pr.z+cz*3.25,
      yaw:Math.atan2(-sx,-cz),topY:top,silo:pr})
    ;(world.floors??=[]).push({x0:pr.x+sx*3.25-.95,x1:pr.x+sx*3.25+.95,z0:pr.z+cz*3.25-.8,z1:pr.z+cz*3.25+.8,y:top})
  }
  if(world.osm&&!world.parkingPaved){aisleLots(world);world.parkingPaved=true}
  const locale=world.osm?localeOf(world):null
  // Where every real building is known, an empty lot is really empty.
  if(world.osm)airfieldBuildings(world)
  if(world.osm&&!world.estimatedHomes&&!world.surveyedAll&&!world.park)infill(world,locale)
  if(world.osm){installEnergy(world);leaveTown(world);farmsteads(world)}
  if(locale){
    nameShops(world)
    dress(world,locale)
  }
  installWall(world)
  installOculus(world)
  installTimesSquare(world)
  installHandmade(world)
  const fits=world.osm?headroom(world):()=>true
  world.buildings=world.buildings.filter(b=>{
    const box=bounds(b.points)
    Object.assign(b,box,{seed:b.site??hash(world.seed+':'+box.x+','+box.z)})
    if(world.gulf&&b.kind===1&&!b.style&&Math.min(box.x1-box.x0,box.z1-box.z0)>6){
      const r=random(b.seed)
      b.style=r.pick(['g--11','h--11','h--21','g--01','g-w01','g--21'])
      b.floors=b.height>=6.65?2:1
      b.height=b.floors*2.84+b.rise
    }
    if(b.kind===1&&b.style&&!b.look)layout(world,b)
    if(!fits(b,box))return false
    world.solids.add(b,box)
    world.terrain.add(b,box)
    return true
  })
  if(world.land&&world.osm)for(const s of [...solids(world),...skywaySolids(world)])world.solids.add(s,s)
  if(!locale)nameShops(world)
  if(world.osm){
    passages(world)
    osmDetails(world)
    world.parkingSpots=parkedCars(world,blocked)
    setParking(world,'Busy')
    world.props.push(...exitSigns(world,blocked),...speedSigns(world,blocked),...animalSigns(world,blocked))
    if(world.land)world.props.push(...kitSigns(world))
    world.props.push(...mileSigns(world,blocked),...yards(world,blocked))
    world.props.push(...mailboxes(world,blocked,closestRoad),...flagpoles(world,blocked))
    world.vents=[...vents(world,blocked),...(world.plumes||[])]
    world.props.push(...world.vents.filter(v=>!v.always))
  }
  if(flagOf(world))world.props.push(...civicPoles(world,world.props.filter(p=>p.type==='flag')))
  if(world.bridges)world.props=world.props.filter(p=>/^(exit|gore|limit|crossing)$/.test(p.type)||!underBridge(world,p))
  if(!world.osm)world.props=world.props.filter(p=>p.type!=='tree'||clearOfPavement(world,p,Math.max(.6,p.size*.063)))
  if(world.pois)world.places.push(...world.pois)
  if(world.wall)world.places.unshift(world.wall.destination)
  installSubway(world)
  if(locale)grow(world)
  if(world.osm)plantFields(world)
  // Street trees would hide the screens; the real square has hardly any.
  const square=world.timesSquare
  // Roadside chain signs on poles belong to highways, not to New York corners.
  if(hasSubway(world))world.props=world.props.filter(p=>p.type!=='pylon')
  if(square)world.props=world.props.filter(p=>!/^(tree|mailbox)$/.test(p.type)||square.street(p)>30)
  dry(world)
  for(const item of world.props){
    const radius=({tree:.15,silo:3.3,tower:2.2,lamp:.13,windmill:1.25,pole:.13,hydrant:.2,mail:.32,mailbox:.17,flag:.12,pylon:.7})[item.type]
    if(radius&&radius>.32)world.solids.add({...item,radius},item,radius)
  }
  for(const w of world.walls||[]){const box=bounds(w.points);Object.assign(w,box);world.solids.add(w,box)}
  for(const [i,f] of world.fields.entries()){
    f.id=i
    f.cut=new Set()
    world.terrain.add(f,{x0:f.x-f.w/2,x1:f.x+f.w/2,z0:f.z-f.d/2,z1:f.z+f.d/2})
  }
  const causeway=world.segments.some(s=>s.bay?.high||s.bay?.low)
  if(causeway||world.props.some(p=>p.verge)){
    const {verge,free}=planting(world)
    if(causeway)causewayParks(world,free)
    // A driveway or parking bay can claim a verge after the street was laid out.
    world.props=world.props.filter(p=>!p.verge||verge(p))
    for(const p of world.props)if(p.verge&&/^(elm|cherry|dogwood|redbud)$/.test(p.species))p.verge=false
  }
  if(inside(world.spawn,world.buildings[0]?.points||[]))throw Error('The starting point is inside a building.')
  return world
}
