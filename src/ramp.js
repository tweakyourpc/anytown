import {CanvasTexture,Raycaster} from 'three'
import {airlineFor,airlineTitles,flightPrefix,hubs,kinds,lookOf,plane,schemes} from './airliner.js'
import {airportLabel,airportName} from './flights.js'
import {flagOf} from './nation.js'
import {position} from './geography.js'
import {Grid,bounds,clamp,direction,distance,forward,hash,polygonDistance,project,random} from './math.js'

// A circle round the nose, tail and upturned wing tips, in metres.
const radius={regional:17,narrow:21,wide:34}
const aircraft={regional:'E175',narrow:'737-800',wide:'787-9'}
const letters='ABCDEFGHJKLMNPQRSTUVWXYZ'
export function registration(seed,nation){
  const rng=random(seed)
  if(nation==='us')return 'N'+rng.int(100,999)+rng.pick(letters)+rng.pick(letters)
  const prefix={ca:'C-F',gb:'G-',mx:'XA-'}[nation]||nation.toUpperCase()+'-'
  return prefix+Array.from({length:nation==='gb'?4:3},()=>rng.pick(letters)).join('')
}

// The board rolls over on the hour, in local game time.
export function departure(p,localMs){
  const hour=Math.floor(localMs/3600000),rng=random(p.seed+':'+hour)
  const routes=Object.keys(hubs).filter(to=>to!==p.from)
  const home=routes.filter(to=>hubs[to].split(' ').includes(p.paint))
  const to=rng.pick(home.length?home:routes)
  const minute=rng.int(0,9),left=60+minute-new Date(localMs).getUTCMinutes()
  const h=new Date((hour+1)*3600000).getUTCHours()
  const status=p.waiting?'Waiting for takeoff':left>20?'Departs in '+left+' min':'Boarding'
  const prefix=flightPrefix(p.paint)
  const airline=prefix===p.paint.toUpperCase()?prefix:p.paint[0].toUpperCase()+p.paint.slice(1)
  return {airline,flight:prefix+rng.int(100,9999),
    aircraft:aircraft[p.kind],registration:p.registration,from:airportLabel(p.from),to:airportLabel(to),status,
    time:(h%12||12)+':'+String(minute).padStart(2,'0')+(h<12?' AM':' PM')}
}

export function jumpSeat(p){
  const k=kinds[p.kind]
  return {...forward(p,p.yaw,k.wide*.5-k.long/2),y:p.mesh.position.y+k.wide*.18,yaw:p.yaw+Math.PI}
}

export function frontDoor(p,free){
  const k=kinds[p.kind]
  for(const side of [-1,1])for(let step=0;step<7;step++){
    const at=forward(p,p.yaw,k.wide*1.35-k.long/2,side*(k.wide/2+1.4+step*.6))
    if(free(at))return at
  }
}

// One small texture for both sides, sampled directly on the curved skin.
function mark(p,near){
  const m=p.mesh.material
  if(near===!!m.defines.LETTERS||typeof document==='undefined')return
  if(near){
    const canvas=document.createElement('canvas'),title=airlineTitles?schemes[p.paint].title:''
    canvas.width=512
    canvas.height=192
    const ctx=canvas.getContext('2d')
    ctx.font='bold 88px sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.lineWidth=5
    ctx.strokeStyle='#eef1f2'
    ctx.fillStyle='#101622'
    function write(text,y){
      ctx.strokeText(text,256,y,500)
      ctx.fillText(text,256,y,500)
    }
    write(p.registration,49)
    if(title)write(title,145)
    m.uniforms.lettering={value:new CanvasTexture(canvas)}
    m.uniforms.titleWidth={value:title?Math.min(10,kinds[p.kind].long*.28):0}
    m.defines.LETTERS=1
  }else{
    m.uniforms.lettering.value.dispose()
    delete m.uniforms.lettering
    delete m.defines.LETTERS
  }
  m.needsUpdate=true
}
const ends=f=>[f.points[0],f.points.at(-1)]
const length=f=>distance(...ends(f))
const gap=(p,f)=>project(p,...ends(f)).d-f.width/2

// Parallel and crossing strips share their gates. Give each apron to the nearest field.
function airports(world){
  const fields=[]
  for(const f of (world.airfield||[]).filter(f=>f.width>30&&f.ref).sort((a,b)=>length(b)-length(a))){
    const center=bounds(f.points)
    let field=fields.find(a=>distance(center,a.center)<2600)
    if(!field){
      field={center,strips:[],rings:[]}
      fields.push(field)
    }
    field.strips.push(f)
  }
  for(const ring of world.aprons||[]){
    const p=bounds(ring)
    let best=2000,home
    for(const field of fields)for(const f of field.strips){
      const d=gap(p,f)
      if(d<best){best=d;home=field}
    }
    home?.rings.push(ring)
  }
  return fields.filter(a=>a.rings.length)
}

// Walk the walls, including concourses surrounded by apron. The two normals
// are tried in turn since the map may wind a building either way.
function* gates(rings,buildings){
  for(const ring of rings){
    const box=bounds(ring),reach=Math.hypot(box.x1-box.x0,box.z1-box.z0)/2
    for(const {points} of buildings.near(box,reach+2)){
      for(let i=0;i<points.length;i++){
        const a=points[i],b=points[(i+1)%points.length],len=distance(a,b),wall=direction(a,b)
        for(let s=Math.min(5,len/2);s<len;s+=10){
          const gate=forward(a,wall,s),edge=polygonDistance(gate,ring)
          if(edge.inside||edge.d<=2)yield {gate,wall,ring}
        }
      }
    }
  }
}

// Measure the hold point across the strip, then space the rest along the taxiway.
// A line can cross the strip, so try the approach from either side.
function queue(runways,taxi,count,clear){
  let best=[]
  for(const f of runways){
    const [a,b]=ends(f),yaw=direction(a,b)
    const side=p=>(p.x-a.x)*Math.cos(yaw)-(p.z-a.z)*Math.sin(yaw)
    for(const [u,v] of taxi)for(const [near,far] of [[u,v],[v,u]]){
      const span=distance(near,far)
      const across=(side(far)-side(near))*Math.sign(side(far))
      if(!span||across<span*.7)continue
      const hold=span*(Math.abs(side(far))-f.width/2-60)/across
      if(hold< -8||hold>span+8)continue
      const angle=direction(near,far),row=[]
      for(let d=clamp(hold,0,span);d<=span&&row.length<count;d+=80){
        const p=forward(far,angle,-d)
        if(Math.abs(gap(p,f)-60)>8&&!row.length)break
        if(Math.min(distance(a,p),distance(b,p))>500||!clear(p,radius.narrow))break
        row.push({...p,yaw:angle})
      }
      if(row.length>best.length)best=row
      if(best.length===count)return best
    }
  }
  return best
}

// Busy airports get more planes: 24 with one runway, 12 more for each further runway, at most 64 (O'Hare has eight).
export const capacity=runways=>Math.min(64,24+12*Math.max(0,runways.length-1))

export function stands(world){
  const fields=airports(world),out=[]
  if(!fields.length)return out
  const buildings=new Grid(100),taxi=[],strips=world.airfield.filter(f=>f.width>30)
  for(const b of world.buildings||[])buildings.add(b,bounds(b.points))
  for(const f of world.airfield)if(f.width<=30){
    for(let i=1;i<f.points.length;i++)taxi.push([f.points[i-1],f.points[i]])
  }
  function clear(p,r){
    if(out.some(q=>distance(p,q)<r+radius[q.kind]+5)||strips.some(f=>gap(p,f)<r))return false
    for(const b of buildings.near(p,r)){
      const hit=polygonDistance(p,b.points)
      if(hit.inside||hit.d<r)return false
    }
    return true
  }
  for(const {center,strips:runways,rings} of fields){
    const main=runways[0],here=position(world,center),name=airportName(here)
    const nation={London:'gb',Toronto:'ca','Mexico City':'mx'}[name]||world.nation?.toLowerCase()||flagOf(world)||'xx'
    const rng=random(name+main.ref),start=out.length
    function park(p,type,waiting){
      const airline=airlineFor(name,rng.int(0,1e6),type)
      const place=position(world,p)
      const seed=Number.isFinite(place.lat)&&Number.isFinite(place.lon)
        ? [place.lat.toFixed(5),place.lon.toFixed(5)].join(':')
        : [main.ref,p.x,p.z].join(':')
      out.push({...p,waiting,seed,registration:registration(seed,nation),
        from:name||world.name||'Local airport',...lookOf({airline,type},hash)})
    }
    for(const p of queue(runways,taxi,rng.int(1,3),clear))park(p,'Airliner',true)
    for(const {gate,wall,ring} of gates(rings,buildings)){
      if(out.length-start>=capacity(runways))break
      const roll=rng(),type=length(main)>2800&&roll<.1?'Wide-body jet':roll<.45?'Regional jet':'Airliner'
      const r=radius[lookOf({type},hash).kind]
      for(const yaw of [wall+Math.PI/2,wall-Math.PI/2]){
        const p=forward(gate,yaw,r+5),paving=polygonDistance(p,ring)
        if(!paving.inside||paving.d<r||!clear(p,r))continue
        if(taxi.some(([u,v])=>project(p,u,v).d<r+1))continue
        park({...p,yaw},type,false)
        break
      }
    }
  }
  return out
}

export class Ramp {
  constructor(world,scene,uniforms){
    this.spots=stands(world)
    this.world=world
    this.scene=scene
    this.uniforms=uniforms
    this.near=[]
  }
  identify(eye,x,y){
    const ray=new Raycaster()
    ray.setFromCamera({x,y},eye)
    const hit=ray.intersectObjects(this.spots.filter(p=>p.mesh?.visible).map(p=>p.mesh),false)[0]
    if(hit)return {spot:this.spots.find(p=>p.mesh===hit.object),t:hit.distance}
  }
  nearby(point){
    let best,nearest=15
    for(const p of this.near){
      const {long,span}=kinds[p.kind]
      const dx=point.x-p.x,dz=point.z-p.z,s=Math.sin(p.yaw),c=Math.cos(p.yaw)
      const x=Math.abs(dx*c-dz*s),z=Math.abs(dx*s+dz*c)
      // Nearest point on the length of the fuselage or along the wings.
      const d=Math.min(Math.hypot(x,Math.max(0,z-long/2)),Math.hypot(z,Math.max(0,x-span/2)))
      if(d<=nearest){
        nearest=d
        best=p
      }
    }
    return best
  }
  update(point,range){
    this.near.length=0
    for(const p of this.spots){
      const d=distance(point,p)
      if(d>range+35){
        this.remove(p)
        continue
      }
      if(!p.mesh){
        const mesh=p.mesh=plane({...p,parked:true},this.uniforms)
        mesh.position.set(p.x,(this.world.relief?.(p.x,p.z)||0)+kinds[p.kind].wide+.05,p.z)
        mesh.rotation.y=p.yaw
        mesh.frustumCulled=true
        this.scene.add(mesh)
      }
      const height=point.y==null?0:point.y-p.mesh.position.y
      mark(p,d*d+height*height<=150*150)
      if(d<55)this.near.push(p)
    }
  }
  remove(p){
    if(!p.mesh)return
    mark(p,false)
    this.scene.remove(p.mesh)
    p.mesh.material.dispose()
    p.mesh=null
  }
  dispose(){
    for(const p of this.spots)this.remove(p)
  }
}
