import {units} from './climate.js'
import {position,formatLatLon} from './geography.js'
import {groundY} from './elevation.js'
import {closestRoad} from './world.js'
import {distance,direction,turn,project,inside} from './math.js'
import {streetBetween,placeLine} from './gps.js'

// Where the route goes next: a turn with its side, distance and street, or straight on.
export function nextTurn(g){
  if(!g.target)return null
  const path=g.path
  let best=Infinity,index=0,remaining=0
  for(let i=1;i<path.length;i++){
    const foot=project(g.body,path[i-1],path[i])
    if(foot.d<best){best=foot.d;index=i;remaining=distance(foot,path[i])}
  }
  if(best>26)return {lost:true}
  for(let i=index;i<path.length-1;i++){
    const angle=turn(direction(path[i-1],path[i]),direction(path[i],path[i+1]))
    if(Math.abs(angle)>.56&&remaining>3)return {side:angle>0?'left':'right',away:remaining,x:path[i].x,z:path[i].z,name:g.world.streets?streetBetween(g.world,path[i],path[i+1]):''}
    remaining+=distance(path[i],path[i+1])
  }
  return {away:remaining}
}
export function guidance(g,next=nextTurn(g)){
  if(!next)return 'NAV  ·  Set destination'
  if(next.lost)return '↗  Recalculate route'
  const away=units(g.profile.units).length(next.away)
  return next.side?(next.side==='left'?'↰ Left':'↱ Right')+(next.name?' on '+next.name:'')+' in '+away:'↑ Continue · '+away
}
export function rearView(g){
  return !!(!g.drone&&g.vehicle?.id==='mazda'&&(g.vehicle.rear||g.vehicle.speed<-.27))
}
export const backup={height:1.02,behind:2.13,tilt:25*Math.PI/180,fov:74}

// Project the swept rear corners of the car into the mirrored 16:9 monitor.
// Right steering has a negative angle in the driving model.
export function parkingGuides(steer){
  const {tilt,fov,behind,height}=backup
  const f=225/Math.tan(fov*Math.PI/360),k=Math.tan(steer)/2.675
  const sin=Math.sin(tilt),cos=Math.cos(tilt)
  function point(d,side){
    const angle=-d*k,s=Math.sin(angle),c=Math.cos(angle)
    const x=(Math.abs(k)<1e-6?0:(1-c)/k)-behind*s-side*c
    const z=(Math.abs(k)<1e-6?d:-s/k)+behind*(c-1)-side*s
    const depth=Math.max(.1,z*cos+height*sin)
    return [400-f*x/depth,225+f*(height*cos-z*sin)/depth]
  }
  return [-1,1].map(side=>Array.from({length:24},(_,i)=>point(.85+i*.17,side)))
}
export function startSurvey(g){
  if(g.job){g.message('Finish or cancel your current job first.');return}
  const pool=g.destinations().filter(p=>distance(p,g.body)>45&&distance(p,g.body)<580)
  const points=[]
  for(const p of pool.sort((a,b)=>distance(a,g.body)-distance(b,g.body))){
    if(points.every(q=>distance(p,q)>67))points.push(p)
    if(points.length===3)break
  }
  if(!points.length){g.message('Try a district with more named landmarks.');return}
  g.job={kind:'survey',name:'County survey',points,step:0}
  if(!g.drone)g.emit('camera','drone')
  g.setTarget(points[0])
  g.say('Guide','Get aerial views of the marked spots. Fly over each one and record the site.')
}
export function capture(g){
  const job=g.job
  if(!g.drone||job?.kind!=='survey')return
  const spot=job.points[job.step]
  if(distance(g.drone,spot)>32){g.message('Fly within '+units(g.profile.units).altitude(32)+' of '+spot.name);return}
  if(g.drone.y<20||g.drone.y>170){g.message('Fly between '+units(g.profile.units).altitude(20)+' and '+units(g.profile.units).altitude(170)+' high.');return}
  g.emit('sound','shutter')
  job.step++
  if(job.step<job.points.length){
    g.setTarget(job.points[job.step])
    g.message('Survey recorded · '+spot.name)
  }else{
    g.profile.surveys=(g.profile.surveys||0)+1
    g.job=null
    g.setTarget(g.itinerary[0])
    g.message('Survey complete',5)
    g.emit('save')
  }
}

// Flying locator: where you are over the ground, and what is near.
export function locatorLines(game,heading=game.body.yaw){
  const fmt=units(game.profile.units),focus=game.focus,world=game.world
  const lines=[formatLatLon(position(world,focus))]
  if(game.place)lines.push(placeLine(game.place))
  const road=closestRoad(world,focus,60)
  if(road?.road?.name)lines.push('Over '+road.road.name)
  const near=(list,max,text)=>{
    let best=null,bd=max
    for(const p of list||[]){const d=distance(focus,p);if(d<bd){bd=d;best=p}}
    if(best)lines.push(text(best,bd))
  }
  near(world.towns,12000,(p,d)=>'Town center · '+p.name+' · '+fmt.length(d))
  near(world.places,3000,(p,d)=>(p.name||'Place')+' · '+fmt.length(d))
  near(world.landmarks,6000,(p,d)=>'★ '+p.name+' · '+fmt.length(d))
  near((world.props||[]).filter(p=>p.type==='tower'),8000,(p,d)=>'Tower · '+fmt.length(d))
  if(game.drone)lines.push(fmt.altitude(focus.y||0)+' up')
  const dirs=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW']
  const bearing=((180-heading*180/Math.PI)%360+360)%360
  lines.push('Heading '+dirs[Math.round(bearing/22.5)%16]+' '+Math.round(bearing)+'°')
  return lines
}

// Smallest building footprint containing a ground point (click-to-identify).
export function buildingAtPoint(world,x,z){
  for(const p of world.props||[]){
    if(p.type!=='hero'&&p.type!=='whitehouse')continue
    const local={x:x-p.x,z:z-p.z}
    if(inside(local,p.footprint.map(([px,pz])=>({x:px,z:pz}))))return {...p,height:p.segments?.at(-1)?.to||p.height}
  }
  let best=null,bd=Infinity
  for(const b of world.buildings){
    const x0=b.x0??Math.min(...b.points.map(p=>p.x)),x1=b.x1??Math.max(...b.points.map(p=>p.x))
    const z0=b.z0??Math.min(...b.points.map(p=>p.z)),z1=b.z1??Math.max(...b.points.map(p=>p.z))
    if(x<x0||x>x1||z<z0||z>z1)continue
    if(!inside({x,z},b.points))continue
    const area=(x1-x0)*(z1-z0)
    if(area<bd){bd=area;best=b}
  }
  return best
}

// Ray vs. building boxes: first building the view ray actually passes through.
// The first building a line of sight meets: walls and roof, standing on their own ground.
export function buildingAlongRay(world,pos,ray,maxDist=600){
  let best=null,bt=maxDist
  // Ground in front of a building hides it.
  if(world.relief)for(let t=6;t<bt;t+=4){
    if(pos.y+ray[1]*t<groundY(world,{x:pos.x+ray[0]*t,z:pos.z+ray[2]*t})-1.5){bt=t;break}
  }else if(ray[1]<0)bt=Math.min(bt,(pos.y+1.5)/-ray[1])
  const consider=(b,points,h)=>{
    const c={x:b.x??(b.x0+b.x1)/2,z:b.z??(b.z0+b.z1)/2},base=groundY(world,c),top=base+h
    const hit=t=>{if(t>=0&&t<bt){bt=t;best=b}}
    if(pos.y>top&&ray[1]<0){
      const t=(top-pos.y)/ray[1]
      if(inside({x:pos.x+ray[0]*t,z:pos.z+ray[2]*t},points))hit(t)
    }
    for(let i=0;i<points.length;i++){
      const a=points[i],e=points[(i+1)%points.length],ex=e.x-a.x,ez=e.z-a.z,det=ray[0]*ez-ray[2]*ex
      if(Math.abs(det)<1e-9)continue
      const t=((a.x-pos.x)*ez-(a.z-pos.z)*ex)/det,u=((a.x-pos.x)*ray[2]-(a.z-pos.z)*ray[0])/det,y=pos.y+ray[1]*t
      if(u>=0&&u<=1&&y<=top+.5&&y>=base-15)hit(t)
    }
  }
  for(const b of world.buildings)if(b.points)consider(b,b.points,b.height||10)
  for(const p of world.props||[]){
    if(p.type!=='hero'&&p.type!=='whitehouse')continue
    const e=Math.max(...p.footprint.map(([x,z])=>Math.max(Math.abs(x),Math.abs(z)))),h=p.segments?.at(-1)?.to||p.height||10
    consider({...p,height:h},[[-e,-e],[e,-e],[e,e],[-e,e]].map(([x,z])=>({x:p.x+x,z:p.z+z})),h)
  }
  return best
}
