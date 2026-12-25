import {direction,distance,forward,project} from './math.js'

// Align the entry, garage, driveway, mailbox and navigation stop to the same street.
const suffix={STREET:'ST',ROAD:'RD',DRIVE:'DR',COURT:'CT',AVENUE:'AVE',LANE:'LN',BOULEVARD:'BLVD',
  CIRCLE:'CIR',TERRACE:'TER',PLACE:'PL',PARKWAY:'PKWY',TRAIL:'TRL',NORTH:'N',SOUTH:'S',EAST:'E',WEST:'W'}
const normalize=name=>(name||'').toUpperCase().replace(/[.']/g,'').replace(/[A-Z]+/g,w=>suffix[w]||w)
export function frontage(world,b,store=false){
  let best,score=Infinity
  const radius=store?215:b.street?85:55
  const name=normalize(b.street)
  for(const road of world.streets.near(b,radius)){
    if(/^(motorway|ramp|trunk|service)$/.test(road.kind))continue
    const hit=project(b,road.a,road.b)
    if(hit.d>radius)continue
    const cost=hit.d+(name&&normalize(road.name)!==name?48:0)+(store?(road.name?0:42)+(road.width<7?55:0)-(road.aadt?53:0):0)
    if(cost<score){score=cost;best={...hit,road}}
  }
  return best
}

export function sidesOf(points){
  const cw=points.reduce((s,a,i)=>{const b=points[(i+1)%points.length];return s+a.x*b.z-b.x*a.z},0)>0
  return points.map((a,i)=>{
    const p=points[(i+1)%points.length]
    return {x:(a.x+p.x)/2,z:(a.z+p.z)/2,yaw:direction(a,p)+(cw?1:-1)*Math.PI/2,w:distance(a,p)}
  })
}

// The street a building faces and the walls that could hold its front door.
export function facing(world,b){
  const front=b.front=frontage(world,b),walls=sidesOf(b.points)
  if(!front)return {walls}
  const facing=direction(b,front)
  const score=s=>Math.min(s.w,15)+11*Math.cos(s.yaw-facing)-distance(s,front)*.65
  const facade=walls.filter(s=>s.w>2.8&&Math.cos(s.yaw-facing)>.54).sort((a,b)=>score(b)-score(a))
  return {front,walls,facade,door:facade[0]}
}
export function layout(world,b){
  const {front,walls,facade,door}=facing(world,b),look=b.look
  if(!door)return
  const design=b.design=look?'regional':houseDesign(b,door.w)
  const webber=b.street==='WEBBER ST'
  const side=design==='carport'?1:design==='arch'||design==='ranch'||design==='patio'?-1:b.seed%2?1:-1
  const parking=webber&&b.address==='4444'?0:webber&&b.address==='4504'?1:look?look.garage:Number(b.style[3])
  const garage=parking&&facade.find(s=>s!==door&&s.w>3.6&&distance(s,front)<distance(door,front)+1.5)||door
  const room=garage.w-(garage===door?4.5:.55)
  const width=parking&&room>=2.8?Math.min(parking===2?5.15:3.08,room):0
  const offset=width&&garage===door?side*(garage.w/2-width/2-.45):design==='patio'?-door.w*.265:0
  const entry=look&&!(width&&garage===door)?doorway(look,door.w,b.seed):width&&garage===door&&design==='carport'?offset-width/2-1.35:
    width&&garage===door?-side*Math.min(1.75,width*.35):design==='siding'?door.w*.32:0
  const start=forward(garage,garage.yaw,0,width||!look?offset:entry),end=project(start,front.road.a,front.road.b)
  const driveWidth=width?width+.42:look?1.25:Math.min(3.15,door.w*.66)
  const yaw=direction(start,end),length=end.d-front.road.width/2
  b.plan={door:walls.indexOf(door),garage:walls.indexOf(garage),entry,offset,width,
    open:!!width&&design==='carport'}
  if(length>2.4&&length<43&&Math.cos(yaw-garage.yaw)>.76){
    const curb=forward(start,yaw,length)
    b.plan.drive={...forward(start,yaw,length/2),length,yaw,width:driveWidth,curb}
  }
}

// Row houses and shotguns put the door to one side, in mirrored pairs.
const sideDoor=/philly|dcrow|brownstone|greystone|painted|townhome|shotgun|victorian|brickbungalow|cottage|marina/
export function doorway(look,w,seed){
  if(!sideDoor.test(look.style)||w<4)return 0
  return (seed%2?1:-1)*(w/2-Math.min(1.25,w*.24))
}

// Six Webber Street elevations. A local photo takes precedence. Other lots use
// the same design vocabulary, constrained by roof type, parking and frontage.
const designs={4060:'court',4328:'carport',4343:'ranch',4444:'siding',4504:'arch',4550:'patio'}
export function houseDesign(b,w){
  const match=b.street==='WEBBER ST'&&designs[b.address]
  if(match)return match
  const [roof,,wall,parking]=b.style
  if(wall==='w')return 'siding'
  if(parking==='0')return w>=14?'court':'patio'
  if(roof==='g'&&w>7&&b.seed%3)return 'arch'
  if(parking==='1'&&w>8&&b.seed%2)return 'carport'
  return 'ranch'
}

export function plantings(b,r,tree){
  const plan=b.plan,garden=b.design,len=plan.drive.length,half=plan.drive.width/2
  const side=plan.offset>0?-1:1
  if(garden==='regional'){
    // One yard tree beside the walk. Row houses meet the sidewalk without one.
    const away=plan.entry>0||plan.offset>0?-1:1
    if(!b.look.row&&len>5.5&&r()<b.look.shade)tree(away*(half+r.range(2.6,4.4)),len*r.range(-.05,.18),0)
    return
  }
  if(garden==='court'){
    for(const s of [-1,1])tree(s*(half+1.93),len*.14,3.46)
    tree(-5.2,-len*.26,6)
  }else if(garden==='ranch'){
    tree(half+3.9,len*.21,7.7)
    tree(half+6.5,len*.11,8.9)
  }else if(garden==='arch'){
    tree(side*(half+3.8),-len*.13,6.3)
    tree(side*(half+5.87),len*.17,5.5)
  }else if(garden==='siding')tree(-half-2.91,.13*len,9.3,true)
  else if(garden==='patio')tree(half+3.43,.18*len,7.8)
  else if(r()<.53)tree(side*(half+2.46),.12*len,5.9)
}

export function entryPath(wall,x,d){
  const len=d.length
  const from=forward(wall,wall.yaw,1.4,x),to=forward(d,d.yaw,-len/2+Math.min(4,len*.37))
  const dist=Math.hypot(to.x-from.x,to.z-from.z)
  if(dist>.6&&dist<12)return {x:(from.x+to.x)/2,z:(from.z+to.z)/2,yaw:Math.atan2(to.x-from.x,to.z-from.z),width:1.19,length:dist+.9}
}
