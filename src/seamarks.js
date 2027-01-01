import {mapPoint} from './geography.js'
import {K,surface} from './mesh.js'
import {bounds,distance,Grid,lerp,project} from './math.js'
import {shoreOf} from './marsh.js'
import {oceanBanks} from './sea.js'

const paint={red:'#ec3026',green:'#00ad61',yellow:'#ffcf17',black:'#191c20',white:'#fffdf2',orange:'#ff7619',blue:'#186ac7'}

export function livery(mark,world){
  const {type,category,colour,shape}=mark
  const starboard=category==='starboard'||category==='preferred_channel_port'
  const lateral=type.endsWith('_lateral')&&(starboard||category==='port'||category==='preferred_channel_starboard')
  const regionB=['us','ca','jp','kr','ph','br','mx','ar','cl','co','pe','uy','ec','ve','pa','pr'].includes(world.nation?.toLowerCase())||world.country==='United States'
  const fallback=lateral?(starboard===regionB?'red':'green'):type.endsWith('_special_purpose')?'yellow':'white'
  const bands=typeof colour==='string'?colour.split(';').slice(0,6).filter(c=>Object.hasOwn(paint,c)):[]
  return {bands:bands.length?bands:[fallback],cone:shape?shape==='conical':lateral&&starboard}
}

const charts=new WeakMap()
const strip=40
export const approach=35
const protectedWater=/(^|_)(swim|swimming|bathing|recreation_zone|keep_out|no_entry|entry_prohibited|exclusion|prohibited|restricted_area|no_boats)(_|$)/

// Marks can arrive after the water tiles. Drawing and navigation share the same chart.
export function chart(world){
  const marks=world.waters?.marks?.length?world.waters.marks:world.marks
  const prior=charts.get(world)
  if(prior&&prior.water===world.water&&prior.areas===world.water?.areas&&prior.marks===marks&&prior.count===marks?.length)return prior
  const points=[],zones=new Grid(80),swims=new Grid(80),sides=new Grid(150)
  const paired=new Map()
  const {water,limit}=world
  function zone(a,b,r,slow=false){
    zones.add({a,b,r,slow},bounds([a,b]),r+approach)
  }
  for(const mark of marks||[]){
    const {x,z}=Number.isFinite(mark.x+mark.z)?mark:mapPoint(world,mark)
    if(!Number.isFinite(x+z)||limit&&(x<limit.x0||x>limit.x1||z<limit.z0||z>limit.z1))continue
    const p={...mark,x,z}
    points.push(p)
    const category=String(mark.category||mark.name||'').toLowerCase().replace(/[^a-z]+/g,'_')
    if(mark.type.endsWith('_special_purpose')){
      if(protectedWater.test(category)){
        zone(p,p,24)
        for(const q of swims.near(p,100))if(distance(p,q)<=100)zone(p,q,12)
        swims.add(p)
      }else if(/(^|_)(no_wake|speed_limit|speed_restriction)(_|$)/.test(category))zone(p,p,approach,true)
    }
    if(mark.type.endsWith('_lateral')){
      const colour=livery(mark,world).bands[0]
      if(colour==='red'||colour==='green'){
        p.side=colour
        sides.add(p)
      }
    }
  }

  // Only mutual neighbours define a crossing. A diagonal to the next pair
  // would close part of the fairway.
  for(const p of points)if(p.side){
    let other,width=300
    for(const q of sides.near(p,width)){
      if(q.side===p.side)continue
      const d=distance(p,q)
      if(d>5&&d<width){
        other=q
        width=d
      }
    }
    if(other)paired.set(p,other)
  }
  for(const p of points)if(p.side){
    const other=paired.get(p)
    if(!other||paired.get(other)!==p){
      zone(p,p,6)
      continue
    }
    if(p.side==='green')continue
    const width=distance(p,other),dx=(other.x-p.x)/width,dz=(other.z-p.z)/width
    // Meet the next pair halfway along each straight reach.
    let low=-60,high=60
    for(const q of sides.near(p,300)){
      if(q.side!==p.side||paired.get(paired.get(q))!==q)continue
      const along=(q.x-p.x)*dz-(q.z-p.z)*dx
      const across=(q.x-p.x)*dx+(q.z-p.z)*dz
      if(Math.abs(along)>300||Math.abs(across)>width*.25)continue
      low=Math.min(low,along/2)
      high=Math.max(high,along/2)
    }
    zones.add({gate:true,a:p,dx,dz,width,low,high},bounds([p,other]),Math.max(high,-low)+approach)
  }

  if(water?.areas?.some(a=>a.kind==='ocean')){
    const shore=shoreOf(world),placed=new Grid(40)
    oceanBanks(world,(a,b,nx,nz,length)=>{
      const steps=Math.ceil(length/40)
      const along=t=>({x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t)})
      let start=a,i=0
      while(i<steps){
        const end=along((i+1)/steps),mid=along((i+.5)/steps)
        if(shore.open(mid.x,mid.z)){
          const at=sign=>({x:mid.x+sign*nx*strip,z:mid.z+sign*nz*strip})
          const p=[at(1),at(-1)].find(q=>Number.isFinite(water.maskAt(q.x,q.z)))
          // When a mapped line is farther out, protect the water behind it too.
          let width=strip,mapped=false
          for(const q of swims.near(mid,120)){
            const off=(q.x-mid.x)*nx+(q.z-mid.z)*nz
            const along=Math.abs((q.x-mid.x)*nz-(q.z-mid.z)*nx)
            if(along>50||Math.abs(off)>120)continue
            mapped=true
            width=Math.max(width,Math.abs(off))
          }
          zone(start,end,width)
          if(p&&!mapped&&![...placed.near(p,28)].some(q=>distance(p,q)<28)){
            points.push({...p,type:'buoy_special_purpose',simple:true})
            placed.add(p)
          }
        }
        start=end
        i++
      }
    })
  }
  // Signed metres of room for a motor hull. Paddlers may use the beach strip.
  function clearance(p,paddle=false){
    let room=Infinity
    if(!zones.cells.size)return room
    for(const zone of zones.near(p,0)){
      const {a,b,r,slow}=zone
      if(zone.gate){
        const {dx,dz,width,low,high}=zone
        const along=(p.x-a.x)*dz-(p.z-a.z)*dx
        const across=(p.x-a.x)*dx+(p.z-a.z)*dz
        // Keep the ends open, with room to slow down before reaching either side.
        const side=Math.min(across,width-across)
        room=Math.min(room,Math.max(along-high,low-along,-50-side,side-2))
      }else if(!paddle){
        const d=a===b?distance(p,a):project(p,a,b).d
        if(slow){
          if(d<=r)room=Math.min(room,approach-1)
        }else room=Math.min(room,d-r)
      }
    }
    return room
  }
  const result={water,areas:water?.areas,marks,count:marks?.length,points,clearance}
  charts.set(world,result)
  return result
}

export function drawMarks(solid,world){
  const {points}=chart(world)
  if(!points.length)return
  const batch=solid.at()
  const water=world.water.now?.()||world.water
  for(const mark of points){
    const {x,z}=mark
    const y=water.levelNear({x,z})??water.sea
    if(!Number.isFinite(y))continue
    if(mark.simple){
      batch.cyl(x,y+.26,z,.42,.82,surface(paint.yellow,K.paint),8,.27)
      continue
    }
    const {bands,cone}=livery(mark,world)
    const pole=mark.type.startsWith('beacon_')||['spar','pole'].includes(mark.shape)
    const post=surface('#44484a',K.paint)
    const body=surface(paint[bands.at(-1)],K.paint)
    const h=pole?2.4:.72
    batch.cyl(x,y+h/2-.2,z,pole?.1:.52,h+.4,pole?post:body,8)
    for(const [i,c] of bands.entries()){
      const height=1.2/bands.length
      batch.cyl(x,y+h+1.2-(i+.5)*height,z,.37,height,surface(paint[c],K.paint),8)
    }
    batch.cyl(x,y+h+1.55,z,.44,.7,surface(paint[bands[0]],K.paint),8,cone?.015:.44)
  }
}
