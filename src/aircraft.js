import {politeFetch} from './polite.js'
// Based on Vertex City's observed aircraft fields (Christopher Davis, MIT).
import {BufferGeometry,Float32BufferAttribute,Mesh,MeshBasicMaterial,DoubleSide,Group,SphereGeometry} from 'three'
import {km,mapPoint,position} from './geography.js'
import {DEG,clamp,hash} from './math.js'
import {simulated} from './flights.js'
import {kinds,lookOf,plane} from './airliner.js'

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
  // Observed heights count from the sea, the ground of the map lies at height 0.
  const ground=flight.simulated?0:game.world.land?.datum||0
  return {x:p.x-eye.x+Math.sin(flight.track)*delta,z:p.z-eye.z-Math.cos(flight.track)*delta,y:Math.max(60,flight.alt-ground)-(eye.y||0)}
}
// Where to draw a plane that is `distance` away: at its place as long as the scene reaches that far, else nearer and
// smaller by the same measure. So it covers what it should, hides behind the rest and shrinks with distance.
// Beyond about 35 km it stays a dot instead of vanishing.
export function placed(distance,reach,span,fov=39){
  const near=Math.min(1,reach*.93/Math.max(1,distance))
  return {near,scale:near*Math.max(1,distance*.00105*fov/39/span)}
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
  constructor(scene,uniforms){
    this.root=new Group();this.uniforms=uniforms
    const ball=new SphereGeometry(1,8,6)
    this.lights=[[0xff2a1c,-1],[0x2cff6a,1],[0xffffff,0]].map(([color,side])=>{const m=new Mesh(ball,new MeshBasicMaterial({color}));m.userData.side=side;return m})
    this.trail=new Mesh(new BufferGeometry(),new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide}))
    scene.add(this.root)
    this.stop()
    this.mode='simulated'
  }
  // One streak behind each engine. They grow wider, run into each other and fade. All in metres.
  drawTrail(long){
    if(Math.abs((this.drawn||0)-long)<1)return
    this.drawn=long
    const at=[],tone=[],wide=1+long*.55,steps=[[0,5,.5,0],[.02,5,1,.85],[.2,5+wide*.2,wide*.55,.7],[.55,4+wide*.35,wide,.42],[1,wide*.4,wide*1.6,0]]
    for(const side of [-1,1])for(let i=1;i<steps.length;i++){
      const [a,b]=[steps[i-1],steps[i]],corner=([z,x,w,o],e)=>{at.push(side*x+e*w,0,24+z*long*190);tone.push(1,1,1,o)}
      corner(a,-1);corner(a,1);corner(b,-1);corner(a,1);corner(b,1);corner(b,-1)
    }
    const g=this.trail.geometry;g.setAttribute('position',new Float32BufferAttribute(at,3));g.setAttribute('color',new Float32BufferAttribute(tone,4));g.computeBoundingSphere()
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
  draw(game,camera,day=1,reach=1600){
    const projected=this.mode!=='live'
    if(this.mode==='off'||!projected&&!this.active){this.root.visible=false;return}
    const now=Date.now()
    if(!projected&&now>=this.next)this.refresh(game)
    const rows=this.current(game),focus=game.focus,night=1-day
    this.drawTrail(trailLength(game.cloud,now))
    this.trail.material.opacity=(.12+.88*day)*(1-clamp(((game.cloud||0)-.6)/.3))
    this.root.visible=rows.length>0
    while(this.root.children.length<rows.length){const g=new Group();g.rotation.order='YXZ';this.root.add(g)}
    this.root.children.forEach((group,i)=>{
      const a=rows[i]
      group.visible=!!a&&(projected||now-a.time<95000)
      if(!group.visible)return
      const look=lookOf(a,hash),name=look.kind+look.paint
      if(group.userData.look!==name){
        group.children[0]?.material.dispose();group.clear()
        const k=kinds[look.kind],body=plane(look,this.uniforms),tipZ=k.long*(k.high?-.2:-.1)-k.root*.35+k.sweep+k.tip*.5
        group.add(body,this.trail.clone(),...this.lights.map(l=>{const m=l.clone(),side=l.userData.side;m.position.set(side*k.span*.5,side?(k.high?k.wide*.6:k.span*.045-k.wide*.27):k.wide*.56,side?tipZ:0);return m}))
        group.userData.look=name;group.userData.span=k.span
      }
      const o=offset(game,a,now),x=focus.x+o.x-camera.pos.x,y=(focus.y||0)+o.y-camera.pos.y,z=focus.z+o.z-camera.pos.z,distance=Math.hypot(x,y,z)
      const {near,scale}=placed(distance,reach,group.userData.span,camera.fov)
      group.position.set(camera.pos.x+x*near,camera.pos.y+y*near,camera.pos.z+z*near)
      group.rotation.set(a.pitch||0,-(a.track||0),a.bank||0);group.scale.setScalar(scale)
      const [body,trail,...lights]=group.children,u=body.material.uniforms
      u.far.value=distance*(1/52000+(game.fog||0)*.0006);u.above.value=clamp((a.alt-1200)/2300)
      trail.visible=a.alt>8000;trail.scale.setScalar(near/scale)
      // Lights are seen for miles by night, and hardly by day.
      const dot=Math.max(.16,distance*near/scale*(.0006+.0007*night)*(camera.fov||39)/39)
      lights.forEach((l,n)=>{l.visible=n<2?night>.25:(now+i*127)%1300<90;l.scale.setScalar(n<2?dot:dot*1.5)})
    })
  }
}
