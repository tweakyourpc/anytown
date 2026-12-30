import {direction,distance,forward,Grid,hash,polygonDistance,project} from './math.js'
import {entryPath,frontage,sidesOf} from './frontage.js'
import {sidewalkWidth} from './lanes.js'

// Cover a long footprint with overlapping circles so angled curbs and corners count too.
function fits(world,p,half,depth,walk=0,owner){
  const count=Math.ceil(half/.12),radius=Math.hypot(half/count,depth)
  // Along a wall the shop next door stands in the same line and is not in the way.
  const solid=owner?depth*.85:radius
  for(let i=0;i<count;i++){
    const q=forward(p,p.yaw,0,half*((2*i+1)/count-1))
    for(const s of world.streets.near(q,16)){
      const gap=project(q,s.a,s.b).d-s.width/2-radius
      if(gap<0||gap<sidewalkWidth(world,s)&&gap<walk)return false
    }
    for(const b of world.solids.near(q,solid)){
      if(b===owner)continue
      if(b.radius){
        if(distance(q,b)<solid+b.radius)return false
      }else if(b.points){
        const hit=polygonDistance(q,b.points)
        if(hit.inside||hit.d<solid)return false
      }
    }
  }
  return true
}

export function wallSpace(world,b,wall,x,half,reach){
  // Check the whole projection, even on a corner shop with an angled curb.
  const p={...forward(wall,wall.yaw,reach/2,x),yaw:wall.yaw}
  return fits(world,p,half,reach/2,1.5,b)
}

export function shopObject(world,out,b,{x,w,dx,kind}){
  const id=kind.key==='restaurant'?'cafetable':kind.part
  if(!['barberpole','pubsign','cafetable'].includes(id))return
  const wall=sidesOf(b.points)[b.look.face],yaw=wall.yaw
  const road=b.front?.road||frontage(world,b)?.road
  if(!road||!road.sidewalk)return
  const table=id==='cafetable',pub=id==='pubsign'
  const half=table?.96:pub?.1:.16
  const depth=table?.44:pub?.49:.18
  const reach=table?.64:pub?.54:.065
  for(const side of dx>x?[-1,1]:[1,-1]){
    const u=dx+side*(.88+half)
    if(Math.abs(u-x)+half>w/2-.12)continue
    const base=forward(wall,yaw,0,u),hit=project(base,road.a,road.b)
    const room=hit.d-road.width/2
    // The map gives most sidewalks one usual width. What counts is the real way from the wall to the curb.
    if(room>7||room<(table?3:1.5)||project(forward(base,yaw,1),road.a,road.b).d>hit.d-.85)continue
    const p=forward(base,yaw,reach)
    const center=table||pub?p:forward(p,yaw,depth)
    if(!fits(world,{...center,yaw},half,depth,1.5))continue
    const warm=/^(florida|socal|southwest|south|texas|hawaii|gulf)$/.test(b.look.region)
    out.push({...p,id,yaw:pub?yaw-Math.PI/2:yaw,y:table?0:pub?2.16:1.17,base:table?undefined:b,seasonal:table&&!warm})
    return
  }
}

export function streetClock(world){
  const ends=new Grid(4),shops=[]
  for(const b of world.buildings){
    if(b.look?.type!=='shop'||b.look.era>1||b.height<=3.7)continue
    const wall=sidesOf(b.points)[b.look.face]
    if(wall.w<4.2||b.look.party?.includes(b.look.face))continue
    const road=b.front?.road||frontage(world,b)?.road
    if(!road)continue
    const hit=project(wall,road.a,road.b)
    if(hit.d>road.width/2+7||Math.cos(direction(wall,hit)-wall.yaw)<.9)continue
    const shop={wall,road,links:[]}
    for(const side of [-1,1]){
      const end=forward(wall,wall.yaw,0,side*wall.w/2)
      for(const q of ends.near(end,.55)){
        if(side===q.side||distance(end,q)>.55||Math.cos(q.shop.wall.yaw-wall.yaw)<.96)continue
        shop.links.push(q.shop)
        q.shop.links.push(shop)
      }
      ends.add({...end,shop,side})
    }
    shops.push(shop)
  }
  const seen=new Set(),options=[]
  for(const shop of shops){
    if(seen.has(shop))continue
    const row=new Set([shop])
    for(const next of row){
      seen.add(next)
      for(const link of next.links)row.add(link)
    }
    if(row.size<5)continue
    const {wall}=shop,along=p=>p.x*Math.cos(wall.yaw)-p.z*Math.sin(wall.yaw)
    const run=[...row].sort((a,b)=>along(a.wall)-along(b.wall))
    options.push(run[0],run[Math.floor(run.length/2)],run.at(-1))
  }
  const seed=hash('clock'+world.seed)
  if(seed%4===0)return
  for(let i=0;i<options.length;i++){
    const {wall,road}=options[(seed+i)%options.length]
    if(wall.w<4.2)continue
    for(const side of [-1,1]){
      const from=forward(wall,wall.yaw,0,side*Math.max(0,wall.w/2-.92)),hit=project(from,road.a,road.b)
      const yaw=direction(from,hit),room=hit.d-road.width/2
      if(room<2.9||Math.cos(yaw-wall.yaw)<.97)continue
      const p={...forward(hit,yaw,-road.width/2-.72),yaw}
      // Keep the through route behind the clock, including at a cross street.
      if(!fits(world,p,.46,.46))continue
      const passage=forward(p,yaw,-1.29)
      if(fits(world,{...passage,yaw},.46,.75))return {...p,id:'streetclock'}
    }
  }
}

export function yardObjects(world,out,b){
  const plan=b.plan,d=plan?.drive,look=b.look
  if(!d||plan.door!==plan.garage||look?.row)return
  const wall=sidesOf(b.points)[plan.door],road=b.front?.road
  if(!road||Math.cos(d.yaw-wall.yaw)<.96)return
  const old=look?.era<2,region=look?.region||world.locale?.region
  const yard=d.length-sidewalkWidth(world,road)
  const path=entryPath(wall,plan.entry,d)
  const at=(u,v)=>({...forward(d.curb,d.yaw,v-d.length,u),yaw:d.yaw})
  const lateral=p=>Math.abs((p.x-wall.x)*Math.cos(wall.yaw)-(p.z-wall.z)*Math.sin(wall.yaw)-plan.entry)
  function clear(p,r){
    if(lateral(p)<r+.85)return false
    if(!path)return true
    const from=forward(path,path.yaw,-path.length/2),to=forward(path,path.yaw,path.length/2)
    return project(p,from,to).d>path.width/2+r
  }
  if(plan.width&&yard>5&&hash('hoop'+b.seed)%100<(old?7:/midwest|plains|south/.test(region)?24:15)){
    for(const side of plan.offset>0?[1,-1]:[-1,1]){
      const p=at(side*(d.width/2+.85),yard*.55)
      if(!clear(p,1)||!fits(world,p,.67,.72,Infinity))continue
      out.push({...p,id:'hoop',yaw:d.yaw-side*Math.PI/2})
      break
    }
  }
  if(!old||yard<4||hash('fence'+b.seed)%100>=(/newengland|midatlantic|south/.test(region)?34:14))return
  // The map has no parcels. Stop at the projected ends of the house.
  const edge=yard-.46,center=at(0,edge)
  const extent=p=>(p.x-center.x)*Math.cos(d.yaw)-(p.z-center.z)*Math.sin(d.yaw)
  const span=[-1,1].map(side=>extent(forward(wall,wall.yaw,0,side*wall.w/2)))
  for(const side of [-1,1]){
    const limit=side<0?-span[0]:span[1]
    for(let u=limit-1.21;u>d.width/2+1.45;u-=2.4){
      const p=at(side*u,edge)
      if(!clear(p,1.24)||!fits(world,p,1.21,.07,Infinity))continue
      out.push({...p,id:'fence'})
    }
  }
}

export function civicPoles(world,existing){
  const poles=[...existing],out=[]
  for(const b of world.buildings){
    if(!['school','post','cityhall','fire'].includes(b.look?.place))continue
    // One flag for a whole campus.
    if(poles.some(p=>p.building===b||polygonDistance(p,b.points).d<12||p.place===b.look.place&&distance(p,b)<250))continue
    const wall=sidesOf(b.points)[b.look.face],yaw=wall.yaw
    if(wall.w<7)continue
    const road=b.front?.road||frontage(world,b)?.road
    if(!road||Math.cos(direction(wall,project(wall,road.a,road.b))-yaw)<.85)continue
    for(const side of [-1,1]){
      const p={...forward(wall,yaw,4,side*(wall.w/2-1)),yaw}
      if(!fits(world,p,.33,.33,Infinity))continue
      out.push({...p,type:'flag',size:.83,detailed:true,place:b.look.place})
      poles.push(out.at(-1))
      break
    }
  }
  return out
}
