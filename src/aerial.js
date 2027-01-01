import {BufferAttribute,BufferGeometry,CanvasTexture,DoubleSide,Group,LinearFilter,LinearMipmapLinearFilter,Mesh,ShaderMaterial,ShapeUtils,Texture,Vector2,Vector4} from 'three'
import {groundColor} from './vegetation.js'
import {within} from './drone.js'
import {clamp} from './math.js'
import {url} from './travel.js'
import hazeFrag from './haze.frag'
import vertexShader from './aerial.vert'
import aerialFrag from './aerial.frag'

// Squares of country around the drone, each about four times as wide as the one
// inside it. They are wanted between two heights and follow the drone.
const levels=[
  {half:12800,zoom:11,heights:11,n:257,from:70,to:4500,under:9},
  {half:50000,zoom:9,heights:9,n:201,from:450,to:Infinity,under:60},
  {half:200000,zoom:7,heights:7,n:161,from:1200,to:Infinity,under:240}
]
const texture=(image,mips=true)=>{
  const t=image instanceof globalThis.HTMLCanvasElement?new CanvasTexture(image):new Texture(image)
  t.flipY=false;t.generateMipmaps=mips;t.minFilter=mips?LinearMipmapLinearFilter:LinearFilter;t.anisotropy=8;t.needsUpdate=true
  return t
}
function sheet({x0,z0,side},n,height){
  const pos=new Float32Array(n*n*3),index=new Uint32Array((n-1)*(n-1)*6)
  let k=0
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const a=j*n+i,x=side*i/(n-1),z=side*j/(n-1)
    pos[a*3]=x-side/2;pos[a*3+1]=height(i,j,x0+x,z0+z);pos[a*3+2]=z-side/2
    if(i&&j)for(const v of [a,a-n,a-1,a-1,a-n,a-n-1])index[k++]=v
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(pos,3));g.setIndex(new BufferAttribute(index,1));g.computeVertexNormals()
  return g
}
// The loaded streets seen from above: too far down for real geometry, but still there.
const roofs=['#8d8478','#7c7670','#9a9084','#6f6a66','#a39a8d','#84796f'],greens={pasture:'#74844f',corn:'#6b7d42',wheat:'#a3955a',tilled:'#8a7657'}
function plan(world){
  const {x0,z0,x1,z1}=world.limit,n=2048,c=Object.assign(document.createElement('canvas'),{width:n,height:n}),q=c.getContext('2d'),k=n/(x1-x0)
  q.scale(k,k);q.translate(-x0,-z0);q.lineCap=q.lineJoin='round'
  q.fillStyle=groundColor(world);q.fillRect(x0,z0,x1-x0,z1-z0)
  for(const f of world.fields||[]){q.fillStyle=greens[f.crop]||'#74844f';q.fillRect(f.x-f.w/2,f.z-f.d/2,f.w,f.d)}
  const area=(rings,color)=>{q.beginPath();for(const r of rings){r.forEach((p,i)=>i?q.lineTo(p.x,p.z):q.moveTo(p.x,p.z));q.closePath()}q.fillStyle=color;q.fill('evenodd')}
  for(const l of world.lots||[])area([l.points],'#77756f')
  for(const r of world.aprons||[])area([r],'#8b8b86')
  for(const f of [...(world.airfield||[])].sort((a,b)=>a.width-b.width)){q.beginPath();f.points.forEach((p,i)=>i?q.lineTo(p.x,p.z):q.moveTo(p.x,p.z));q.strokeStyle=f.width>30?'#a9a69f':'#a3a098';q.lineWidth=f.width;q.stroke()}
  // Runway numbers at both thresholds, from the map ref (04/22): first number at one
  // end, second at the other, each turned to be read on the approach to that end.
  q.fillStyle='rgba(245,245,240,.92)';q.font='700 19px Arial';q.textAlign='center';q.textBaseline='middle'
  for(const f of world.airfield||[]){
    if(f.width<=30||!/^\d{2}/.test(f.ref||''))continue
    const a=f.points[0],b=f.points.at(-1),L=Math.hypot(b.x-a.x,b.z-a.z)
    if(L<700)continue
    const [n1,n2]=f.ref.split('/')
    for(const [end,other,num] of [[a,b,n1],[b,a,n2||n1]]){
      const ux=(other.x-end.x)/L,uz=(other.z-end.z)/L
      q.save();q.translate(end.x+ux*170,end.z+uz*170);q.rotate(Math.atan2(ux,-uz));q.fillText(num,0,0);q.restore()
    }
  }
  for(const a of world.water?.areas||[])area([a.ring,...a.holes],'#1f4d63')
  for(const l of world.water?.lines||[]){q.beginPath();l.st.forEach((p,i)=>i?q.lineTo(p.x,p.z):q.moveTo(p.x,p.z));q.strokeStyle='#1f4d63';q.lineWidth=l.width;q.stroke()}
  for(const p of world.props)if(p.type==='tree'){q.beginPath();q.arc(p.x,p.z,2.6,0,7);q.fillStyle='#41582f';q.fill()}
  for(const [grow,color] of [[3.4,'#a39f92'],[0,'#55565a']])for(const r of world.roads)if(!r.famous||r.famous==='kit'){q.beginPath();r.points.forEach((p,i)=>i?q.lineTo(p.x,p.z):q.moveTo(p.x,p.z));q.strokeStyle=color;q.lineWidth=(r.width||6)+grow;q.stroke()}
  for(const [i,b] of world.buildings.entries()){
    const h=Math.min(18,b.height*.45)
    area([b.points.map(p=>({x:p.x+h*.7,z:p.z+h*.5}))],'rgba(22,26,30,.33)')
    area([b.points],roofs[(i*7+Math.round(b.height))%roofs.length])
  }
  return c
}
// Its streets at night.
function streetlights(world){
  const {x0,z0,x1}=world.limit,n=1024,c=Object.assign(document.createElement('canvas'),{width:n,height:n}),q=c.getContext('2d'),k=n/(x1-x0)
  q.fillRect(0,0,n,n);q.scale(k,k);q.translate(-x0,-z0);q.lineCap='round'
  for(const [wide,color] of [[26,'rgba(255,178,100,.07)'],[5,'rgba(255,200,130,.42)']])for(const r of world.roads){
    q.beginPath();r.points.forEach((p,i)=>i?q.lineTo(p.x,p.z):q.moveTo(p.x,p.z));q.strokeStyle=color;q.lineWidth=wide+(r.width||6)*.5;q.stroke()
  }
  // Airfield edge lights every 60 m: warm white on runways, blue on taxiways.
  for(const f of world.airfield||[]){
    q.fillStyle=f.width>30?'rgba(255,214,150,.9)':'rgba(120,165,255,.85)'
    for(let i=1;i<f.points.length;i++){
      const a=f.points[i-1],b=f.points[i],L=Math.hypot(b.x-a.x,b.z-a.z)
      if(!L)continue
      const ux=(b.x-a.x)/L,uz=(b.z-a.z)/L
      for(let d=30;d<L;d+=60)for(const side of[-1,1]){q.beginPath();q.arc(a.x+ux*d-uz*f.width/2*side,a.z+uz*d+ux*f.width/2*side,3.2,0,7);q.fill()}
    }
  }
  return c
}
// Every building as a plain block in the colours of the plan, so a skyline stands from afar.
function skyline(world,geometry,{x,z}){
  const pos=[...geometry.attributes.position.array],normal=[...geometry.attributes.normal.array],index=[...geometry.index.array]
  for(const b of world.buildings){
    const ring=b.points,n=ring.length,h=b.height+2.5
    if(n<3||!(b.height>0))continue
    const cx=ring.reduce((s,p)=>s+p.x,0)/n,cz=ring.reduce((s,p)=>s+p.z,0)/n,ground=world.relief?.(cx,cz)||0,turned=ShapeUtils.area(ring.map(p=>({x:p.x,y:p.z})))>0?1:-1
    let at=pos.length/3
    for(const p of ring){pos.push(p.x-x,ground+h,p.z-z);normal.push(0,1,0)}
    for(const f of ShapeUtils.triangulateShape(ring.map(p=>new Vector2(p.x,p.z)),[]))index.push(at+f[0],at+f[1],at+f[2])
    at+=n
    for(let i=0;i<n;i++){
      const p=ring[i],q=ring[(i+1)%n],l=Math.hypot(q.x-p.x,q.z-p.z)
      if(l<.4)continue
      const u=turned*(q.z-p.z)/l,v=-turned*(q.x-p.x)/l
      for(const [c,y] of [[p,h],[q,h],[p,-3],[q,-3]]){pos.push(c.x-x,ground+y,c.z-z);normal.push(u,0,v)}
      index.push(at,at+1,at+2,at+2,at+1,at+3);at+=4
    }
  }
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(pos),3));geometry.setAttribute('normal',new BufferAttribute(new Float32Array(normal),3))
  geometry.setIndex(new BufferAttribute(new Uint32Array(index),1))
  return geometry
}

export class Aerial{
  constructor(view){
    this.view=view;this.root=new Group();view.scene.add(this.root);this.shown=[];this.wait=0
  }
  material(){
    return new ShaderMaterial({uniforms:{...this.view.uniforms,paint:{value:null},lights:{value:null},middle:{value:new Vector2()},reach:{value:1},
      hole:{value:new Vector4()},clearing:{value:0}},side:DoubleSide,vertexShader,fragmentShader:hazeFrag+aerialFrag})
  }
  add(slot,geometry,paint,lights,{x,z},half,under,extra={}){
    this.drop(slot)
    const m=this.material(),u=m.uniforms
    u.paint.value=paint;u.lights.value=lights;u.middle.value.set(x,z);u.reach.value=half
    geometry.setAttribute('under',new BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(under),1))
    const mesh=new Mesh(geometry,m)
    mesh.position.set(x,0,z);mesh.frustumCulled=false;mesh.visible=false
    this.root.add(mesh)
    this.shown[slot]={mesh,x,z,half,...extra}
  }
  drop(slot){
    const s=this.shown[slot]
    if(!s)return
    const u=s.mesh.material.uniforms
    this.root.remove(s.mesh);s.mesh.geometry.dispose();u.paint.value.dispose();u.lights.value.dispose();s.mesh.material.dispose()
    this.shown[slot]=null
  }
  clear(){for(let i=0;i<4;i++)this.drop(i);this.world=this.trip=null}
  // Height of the country beyond the loaded streets.
  height(p){
    for(const s of this.shown){
      if(!s?.ground||Math.abs(p.x-s.x)>s.half||Math.abs(p.z-s.z)>s.half)continue
      const n=s.n,u=clamp((p.x-s.x+s.half)/(2*s.half)*(n-1),0,n-1.001),q=clamp((p.z-s.z+s.half)/(2*s.half)*(n-1),0,n-1.001),i=u|0,j=q|0,a=u-i,b=q-j,k=j*n+i,g=s.ground
      return (g[k]*(1-a)+g[k+1]*a)*(1-b)+(g[k+n]*(1-a)+g[k+n+1]*a)*b
    }
  }
  request(world,level,at){
    if(!this.worker){
      this.worker=new Worker(url)
      this.worker.onmessage=({data})=>{
        const asked=this.asked;this.asked=null
        if(data.error){this.failed=(this.failed||0)+1;this.wait=performance.now()+Math.min(120000,4000*2**this.failed);return}
        const a=data.aerial
        if(!a||asked?.trip!==this.trip){a?.paint.close();a?.lights.close();return}
        this.failed=0
        const L=levels[a.level],box={x0:a.center.x-a.half,z0:a.center.z-a.half,side:a.half*2},ground=a.ground
        if(ground)for(let k=0;k<ground.length;k++)ground[k]-=asked.datum
        this.add(a.level+1,sheet(box,a.n,(i,j)=>ground?ground[j*a.n+i]:0),texture(a.paint),texture(a.lights),a.center,a.half,L.under,{ground:ground||new Float32Array(a.n*a.n),n:a.n})
      }
    }
    const L=levels[level],snap=L.half/16
    this.asked={trip:this.trip,datum:world.land?.datum||0}
    this.worker.postMessage({aerial:{level,soil:groundColor(world),projection:world.projection,center:{x:Math.round(at.x/snap)*snap,z:Math.round(at.z/snap)*snap},half:L.half,zoom:L.zoom,heights:L.heights,n:L.n,template:world.template}})
  }
  // Returns how far the eye should see, or 0 while the country is not needed.
  update(game){
    const {world,drone}=game,at=game.focus,y=drone?drone.y:0,away=!within(world,at,-40)
    if(!world.osm||!world.projection||!game.roams||!drone&&!away||game.transit){
      for(const s of this.shown)if(s)s.mesh.visible=false
      this.wide=false
      return 0
    }
    if(this.trip!==world.id){this.clear();this.trip=world.id}
    const wanted=levels.map(L=>y>=L.from&&y<L.to||away&&L===levels[0]&&y<L.to)
    if(!this.asked&&performance.now()>this.wait&&globalThis.navigator.onLine!==false){
      const next=levels.findIndex((L,i)=>{const s=this.shown[i+1];return wanted[i]&&(!s||Math.max(Math.abs(at.x-s.x),Math.abs(at.z-s.z))>L.half*.3)})
      if(next>=0)this.request(world,next,at)
    }
    if(y>70&&y<2600&&this.world!==world&&!game.crossing){
      const {limit}=world,half=(limit.x1-limit.x0)/2,center={x:(limit.x0+limit.x1)/2,z:(limit.z0+limit.z1)/2}
      this.world=world
      this.add(0,skyline(world,sheet({x0:limit.x0,z0:limit.z0,side:half*2},193,(i,j,x,z)=>world.relief?.(x,z)||0),center),texture(plan(world)),texture(streetlights(world)),center,half,2.5)
    }
    let inner=null,far=0
    this.wide=false
    this.view.uniforms.sight.value=Math.min(5000+50*y,20000+15*y,110000)
    const mist=this.view.uniforms.mist.value
    this.shown.forEach((s,i)=>{
      if(!s)return
      const show=s.mesh.visible=i?wanted[i-1]:y>70&&y<2600&&!!this.world
      if(!show)return
      const u=s.mesh.material.uniforms
      if(inner)u.hole.value.set(inner.x,inner.z,inner.half*.985,0);else u.hole.value.set(0,0,0,0)
      u.clearing.value=drone&&y<mist?mist*.74:0
      if(i)this.wide=true
      inner=s;far=s.half*2.4+y
    })
    return far
  }
}
