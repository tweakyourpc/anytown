import {politeFetch} from './polite.js'
// Based on Vertex City's observed aircraft fields (Christopher Davis, MIT).
import {BufferGeometry,Float32BufferAttribute,Mesh,MeshBasicMaterial,DoubleSide,Group,BoxGeometry} from 'three'
import {km,mapPoint,position} from './geography.js'
import {DEG,clamp,hash} from './math.js'
import {simulated} from './flights.js'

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
// In dry air a trail is gone after a moment. In damp air, the kind that brings clouds, it
// stays and reaches across the sky. In plane lengths, and it changes from day to day.
export const trailLength=(cloud=0,now=Date.now())=>5+38*clamp(.1+(cloud||0)*.9+(hash('air'+Math.floor(now/216e5))%100)/160)

export class Airspace{
  // mode: 'simulated' (made-up flights, anywhere, the default) | 'off' | 'live' (relay, 45 s refresh) | 'projected' (typical-day pack replay)
  async loadPack(){
    if(this.pack)return this.pack
    const embedded=typeof __FLIGHTPACK__==='string'&&__FLIGHTPACK__?__FLIGHTPACK__:''
    if(embedded){this.pack=JSON.parse(embedded);return this.pack}
    const res=await fetch(new URL('maps/flights-pack.json',location.href).href,{signal:AbortSignal.timeout(10000)})
    if(!res.ok)throw Error('No projected pack available.')
    this.pack=await res.json()
    return this.pack
  }
  setProjected(on){
    this.mode=on?'projected':(this.active?'live':'off')
    this._cache=null
  }
  projectedRows(game){
    if(!this.pack?.tracks)return[]
    const sec=(((game.ms+game.zoneOffset)/1000)%86400+86400)%86400
    if(this._cache?.sec===Math.floor(sec))return this._cache.rows
    const here=position(game.world,game.body),now=Date.now(),rows=[]
    for(const t of this.pack.tracks){
      const pts=t.points
      if(sec<pts[0][0]||sec>pts.at(-1)[0])continue
      let lo=0,hi=pts.length-1
      while(lo<hi){const mid=(lo+hi)>>1;if(pts[mid][0]<=sec)lo=mid+1;else hi=mid}
      const i=Math.max(1,lo),[t0,la0,lo0,al0]=pts[i-1],[t1,la1,lo1,al1]=pts[i]
      if(t1<=t0)continue
      const f=(sec-t0)/(t1-t0)
      const lat=la0+(la1-la0)*f,lon=lo0+(lo1-lo0)*f,alt=al0+(al1-al0)*f
      const segEast=(lo1-lo0)*111320*Math.cos(lat*Math.PI/180),segNorth=(la1-la0)*111132
      rows.push({name:t.name||'Aircraft',type:t.type,lat,lon,d:km(here,{lat,lon}),time:now,
        track:Math.atan2(segEast,segNorth),speed:Math.hypot(segEast,segNorth)/Math.max(1,t1-t0),alt:alt*.3048})
    }
    rows.sort((a,b)=>a.d-b.d)
    const capped=rows.filter(r=>r.d<=47).slice(0,24)
    this._cache={sec:Math.floor(sec),rows:capped}
    return capped
  }
  constructor(scene){
    this.root=new Group()
    this.base=model()
    this.light=new Mesh(new BoxGeometry(.09,.09,.09),new MeshBasicMaterial({color:0xfff7cb}))
    this.light.position.z=-.39
    // High flights draw a trail across the sky.
    // One streak behind each wing. They grow wider, run into each other and fade.
    const trail=new BufferGeometry(),at=[],tone=[]
    const steps=[[0,.17,.012,0],[.03,.17,.03,.8],[.25,.15,.06,.7],[.6,.1,.11,.4],[1,.08,.17,0]]
    for(const side of [-1,1])for(let i=1;i<steps.length;i++){
      const [a,b]=[steps[i-1],steps[i]],corner=([z,x,w,o],e)=>{at.push(side*x+e*w,0,z);tone.push(1,1,1,o)}
      corner(a,-1);corner(a,1);corner(b,-1);corner(a,1);corner(b,1);corner(b,-1)
    }
    trail.setAttribute('position',new Float32BufferAttribute(at,3))
    trail.setAttribute('color',new Float32BufferAttribute(tone,4))
    this.trail=new Mesh(trail,new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide}))
    this.trail.position.z=.45
    scene.add(this.root)
    this.stop()
    this.mode='simulated'
  }
  stop(){
    this.controller?.abort()
    this.active=false;this.simulated=null;this.mode='off';this.rows=[];this.root.visible=false
    this.message='Live flyovers are off.'
  }
  async refresh(game){
    this.active=true;this.mode='live'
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
  simulate(){this.stop();this.mode='simulated'}
  simulatedRows(game,now=Date.now()){
    if(!(now-this.simulated?.now<1000))this.simulated={now,rows:simulated(position(game.world,game.focus),now)}
    return this.simulated.rows
  }
  // The flights to show now, wherever they come from.
  current(game){return this.mode==='simulated'?this.simulatedRows(game):this.mode==='projected'?this.projectedRows(game):this.rows}
  draw(game,camera,day=1){
    const projected=this.mode!=='live'
    if(this.mode==='off'||!projected&&!this.active){this.root.visible=false;return}
    const now=Date.now()
    if(!projected&&now>=this.next)this.refresh(game)
    const rows=this.current(game)
    const long=trailLength(game.cloud,now)
    this.trail.material.opacity=day*(1-clamp(((game.cloud||0)-.6)/.3))
    this.root.visible=rows.length>0
    while(this.root.children.length<rows.length){
      const mesh=this.base.clone()
      mesh.add(this.light.clone(),this.trail.clone());this.root.add(mesh)
    }
    this.root.children.forEach((mesh,i)=>{
      const a=rows[i]
      mesh.visible=!!a&&(projected||now-a.time<95000)
      if(!mesh.visible)return
      const {x,y,z}=offset(game,a,now),distance=Math.hypot(x,y,z)
      const scale=450/Math.max(distance,1)
      mesh.position.set(camera.pos.x+x*scale,camera.pos.y+y*scale,camera.pos.z+z*scale)
      mesh.rotation.y=-(a.track||0)
      mesh.scale.setScalar(clamp(58*scale,13,44))
      mesh.children[0].visible=(now+i*127)%1430<235
      mesh.children[1].visible=a.alt>8000
      mesh.children[1].scale.z=long
    })
  }
}
