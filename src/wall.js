import {mapPoint} from './geography.js'
import {bounds,clamp,distance} from './math.js'

export const site={lat:38.89130,lon:-77.04771}
export const length=246.75*.3048,width=length/74,height=3.09,bank=16
const angle=125.2*Math.PI/180
export const joint=1/Math.tan(angle/2)
export const title='Vietnam Veterans Memorial Wall'
export const floor=(s,d)=>-height*(1-s/length)*clamp((bank-d)/(bank-3.6))

function arm(origin,side,a,sign){
  const x=Math.cos(a),z=Math.sin(a),nx=-sign*z,nz=sign*x
  const point=(s,d)=>({x:origin.x+x*s+nx*d,z:origin.z+z*s+nz*d})
  function local(p){
    const u=p.x-origin.x,v=p.z-origin.z
    return {s:u*x+v*z,d:u*nx+v*nz}
  }
  return {side,x,z,nx,nz,point,local,stand:point(length+1,3.5)}
}
export function installWall(world){
  if(!world.osm)return
  const origin=mapPoint(world,site),b=world.limit
  if(!(origin.x>b.x0+90&&origin.x<b.x1-90&&origin.z>b.z0+90&&origin.z<b.z1-90))return
  // East sightline from the mapped apex to the Washington Monument.
  const bearing=.187
  const arms=[arm(origin,'E',bearing,1),arm(origin,'W',bearing+angle,-1)]
  const approach=arms[0].point(length+1,1.7)
  world.wall={origin,arms,approach}
  // Level synthetic rolling relief locally, including the coarse ground grid.
  if(world.relief){
    const old=world.relief
    world.relief=world.terrainHeight=(x,z)=>old(x,z)*clamp((Math.hypot(x-origin.x,z-origin.z)-98)/42)
  }
  const overlaps=p=>arms.some(a=>{
    const {s,d}=a.local(p)
    return s>=-2&&s<=length+3&&d>=-2&&d<=bank
  })
  world.buildings=world.buildings.filter(b=>{
    const center=bounds(b.points)
    return !overlaps(center)&&!(b.estimated&&distance(center,origin)<90)
  })
  world.props=world.props.filter(p=>!overlaps(p))
  if(world.walls)world.walls=world.walls.filter(w=>!w.points.some(overlaps))
  world.places=world.places.filter(p=>!(/vietnam veterans memorial/i.test(p.name)&&distance(p,origin)<100))
  world.wall.destination={...approach,name:title,role:'memorial'}
  if(world.pois)world.pois=world.pois.filter(p=>!(/^Vietnam Veterans Memorial( Wall)?$/i.test(p.name)&&distance(p,origin)<100))
  for(const a of arms){
    const points=[a.point(0,0),a.point(length,0),a.point(length,-.28),a.point(0,-.28)]
    const box=bounds(points)
    world.solids.add({...box,points,height:0},box)
    world.solids.add({...a.stand,radius:.64},a.stand,.64)
    for(const s of [8,22,39,54,68,83]){
      const tree=a.point(s,-5-s%8)
      world.props.push({...tree,type:'tree',size:10+s%5,yaw:s})
    }
    world.props.push({...a.point(70,18),type:'bench',yaw:Math.atan2(-a.nx,-a.nz)})
  }
}
export function descent(wall,p){
  if(!wall||Math.abs(p.x-wall.origin.x)>85||Math.abs(p.z-wall.origin.z)>85)return 0
  for(const a of wall.arms){
    const {s,d}=a.local(p)
    if(d>=0&&d<bank&&s>=joint*d-1e-6&&s<length)return floor(s,d)
  }
  return 0
}
export function locationOf(wall,entry){
  const arm=wall.arms.find(a=>entry.panel.endsWith(a.side))
  const s=(parseInt(entry.panel)-.5)*width
  return {...arm.point(s,Math.min(1.45,s)),name:entry.panel+' · Row '+entry.row}
}

export function wallRoute(world,p,target){
  const wall=world.wall
  if(!wall)return
  if(distance(target,wall.approach)<.1){
    const station=world.metro?.byName.get('Smithsonian')
    // Stay on the open Mall until clear of the monument grounds.
    if(station&&distance(p,station.entry)<32)return [p,{x:station.entry.x+9,z:0},{x:-640,z:0},target]
    return [p,target]
  }
  if(target.entry?.panel){
    const [east,west]=wall.arms
    const fromEast=east.local(p).s>west.local(p).s
    if(fromEast!==target.entry.panel.endsWith('E'))return [p,east.point(joint*1.45,1.45),target]
    return [p,target]
  }
}
// Centre of an inscription on the polished face, matching the lettering
// layout: east panels read along the arm, west panels against it. y is the
// height below the coping.
export function nameSpot(wall,entry){
  const arm=wall.arms.find(a=>entry.panel.endsWith(a.side)),i=parseInt(entry.panel)
  const across=(7+(entry.slot-.5)*744/entry.slots)/768*width
  const s=arm.side==='E'?(i-1)*width+across:i*width-across
  const y=-(.065+(entry.row-1)*.0204+(i===1&&arm.side==='E'?.16:0))
  return {...arm.point(s,0),y,s,arm,entry}
}
// The recorded name within reach of p, preferring the one being visited.
export function nameNear(wall,names,p,preferred){
  if(!wall||!names?.length)return null
  if(wall.spots?.names!==names)wall.spots=Object.assign(names.map(e=>nameSpot(wall,e)),{names})
  let best=null,score=.95
  for(const spot of wall.spots){
    const {s,d}=spot.arm.local(p)
    if(d<0||d>1.9)continue
    const off=Math.abs(s-spot.s)-(spot.entry===preferred?.5:0)
    if(off<score){score=off;best=spot}
  }
  return best
}
// Comfortable reach for holding a sheet flat, measured from the walk.
export const reach=1.9,stepRise=.3
// Height of a name above the walk in front of it, and the steps it needs.
export function nameHeight(wall,entry){
  const spot=nameSpot(wall,entry)
  return spot.y-floor(spot.s,.5)
}
export function ladderFor(wall,entry){
  const h=nameHeight(wall,entry)
  if(h<=reach)return null
  const spot=nameSpot(wall,entry),steps=Math.min(3,Math.ceil((h-reach)/stepRise))
  return {...spot.arm.point(spot.s,.5),s:spot.s,side:spot.arm.side,steps,rise:steps*stepRise,entry}
}
// Where a memento would rest at the foot of the face in front of p.
export function baseSpot(wall,p){
  if(!wall)return null
  let best=null
  for(const a of wall.arms){
    const {s,d}=a.local(p)
    if(d<0||d>1.9||s<joint*d+.3||s>length-.3)continue
    if(!best||d<best.d)best={side:a.side,s:Math.round(s*100)/100,d}
  }
  return best&&{side:best.side,s:best.s}
}
export function baseLocation(wall,{side,s}){
  const a=wall.arms.find(a=>a.side===side)
  return {...a.point(s,.2),y:floor(s,.2),yaw:Math.atan2(a.nx,a.nz)}
}
