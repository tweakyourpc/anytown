import {politeFetch} from './polite.js'
// Based on Vertex City's observed aircraft fields (Christopher Davis, MIT).
import {BufferGeometry,Float32BufferAttribute,Mesh,MeshBasicMaterial,DoubleSide,Group,BoxGeometry} from 'three'
import {km,mapPoint,position} from './geography.js'
import {DEG,clamp} from './math.js'

export function observations(data,here,now=Date.now()){
  const rows=[]
  for(const a of data.ac||[]){
    const feet=Number.isFinite(a.alt_geom)?a.alt_geom:a.alt_baro
    if(a.alt_baro==='ground'||!Number.isFinite(feet)||feet<350||feet>70000||
      !Number.isFinite(a.lat)||!Number.isFinite(a.lon)||Math.abs(a.lat)>85||Math.abs(a.lon)>180)continue
    const d=km(a,here),time=data.time-(a.seen_pos||0)*1000
    if(d>47||!Number.isFinite(time)||now-time>95000||time-now>10000)continue
    const moving=Number.isFinite(a.track)&&Number.isFinite(a.gs)
    rows.push({name:a.flight?.trim()||a.t||'Aircraft',type:a.t,lat:a.lat,lon:a.lon,d,time,
      track:Number.isFinite(a.track)?a.track*DEG:null,speed:moving?a.gs*.514444:0,alt:feet*.3048})
  }
  return rows.sort((a,b)=>a.d-b.d).slice(0,18)
}

export function offset(game,flight,now=Date.now()){
  const p=mapPoint(game.world,flight),eye=game.focus
  const delta=flight.speed*clamp((now-flight.time)/1000,0,65)
  return {x:p.x-eye.x+Math.sin(flight.track)*delta,z:p.z-eye.z-Math.cos(flight.track)*delta,y:flight.alt-(eye.y||0)}
}
function model(){
  const body=new BufferGeometry()
  // Swept wings, fuselage and stabilizers. Nose along local negative Z.
  const points=[]
  for(const s of [-1,1]){
    for(const [x,y,z] of [[0,0,-.62],[.064,0,-.34],[.04,0,.47],[0,0,-.62],[0,.056,.41],[.04,0,.47],
      [0,0,-.21],[.582,0,.16],[.55,0,.211],[0,0,-.21],[.55,0,.211],[0,0,.07],
      [0,0,.28],[.233,0,.475],[0,0,.43],[0,0,.3],[0,.175,.47],[0,0,.48]])points.push(x*s,y,z)
  }
  body.setAttribute('position',new Float32BufferAttribute(points,3))
  return new Mesh(body,new MeshBasicMaterial({color:0xeef2f8,side:DoubleSide}))
}
export class Airspace{
  constructor(scene){
    this.root=new Group()
    this.base=model()
    this.light=new Mesh(new BoxGeometry(.09,.09,.09),new MeshBasicMaterial({color:0xfff7cb}))
    this.light.position.z=-.39
    scene.add(this.root)
    this.stop()
  }
  stop(){
    this.controller?.abort()
    this.active=false;this.rows=[];this.root.visible=false
    this.message='Live flyovers are off.'
  }
  async refresh(game){
    this.active=true
    this.next=Date.now()+45000
    this.controller?.abort()
    const {signal}=this.controller=new AbortController()
    const here=position(game.world,game.body)
    const server=location.protocol==='file:'?__RELAY__:''
    this.message='Checking the sky…'
    try{
      if(!server&&location.protocol==='file:')throw Error()
      const response=await politeFetch(new URL(server+'/api/aircraft?lat='+here.lat.toFixed(1)+'&lon='+here.lon.toFixed(1),location.href).href,
        {signal:AbortSignal.any([signal,AbortSignal.timeout(12000)])})
      if(!response.ok)throw Error()
      const data=await response.json()
      if(signal.aborted)return
      this.rows=observations(data,here)
      this.message=this.rows.length?this.rows.length+' nearby · Choose a flight to look up.':'No recent airborne positions within 47 km.'
    }catch{
      if(signal.aborted)return
      this.message='Flight feed unavailable. Check that the game server is running.'
    }
  }
  draw(game,camera){
    if(!this.active)return
    const now=Date.now()
    if(now>=this.next)this.refresh(game)
    this.root.visible=true
    while(this.root.children.length<this.rows.length){
      const mesh=this.base.clone()
      mesh.add(this.light.clone());this.root.add(mesh)
    }
    this.root.children.forEach((mesh,i)=>{
      const a=this.rows[i]
      mesh.visible=!!a&&now-a.time<95000
      if(!mesh.visible)return
      const {x,y,z}=offset(game,a,now),distance=Math.hypot(x,y,z)
      const scale=450/Math.max(distance,1)
      mesh.position.set(camera.pos.x+x*scale,camera.pos.y+y*scale,camera.pos.z+z*scale)
      mesh.rotation.y=-(a.track||0)
      mesh.scale.setScalar(clamp(36*scale,8,28))
      mesh.children[0].visible=(now+i*127)%1430<235
    })
  }
}
