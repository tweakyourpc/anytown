import {BufferGeometry,Float32BufferAttribute,CanvasTexture,Points,ShaderMaterial,Vector2,LinearFilter} from 'three'
import {random,forward,distance} from './math.js'
import {models} from './vehicles.js'

// Maintain a bounded, world-anchored texture around the car. Recenter in
// 24 m increments so tracks stay under the wheels as the camera moves.
export class WeatherFX{
  constructor(scene,u){
    this.canvas=document.createElement('canvas')
    this.canvas.width=this.canvas.height=1024
    this.context=this.canvas.getContext('2d')
    const tyre=new CanvasTexture(this.canvas)
    tyre.flipY=false;tyre.generateMipmaps=false;tyre.minFilter=LinearFilter
    Object.assign(u,{tyre:{value:tyre},tyreOrigin:{value:new Vector2()},snow:{value:0},ice:{value:0},
      gust:{value:new Vector2()},flakes:{value:0},drops:{value:0}})
    this.u=u
    const rng=random('Ditchlight sky'),geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(Array.from({length:45000},()=>rng()),3))
    this.points=new Points(geo,new ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
      vertexShader:`uniform float time,flakes,drops;uniform vec2 gust;
      varying float alpha;varying float snowy;
      void main(){
        snowy=step(.0001,flakes);
        float windScale=mix(.41,.69,snowy);
        float speed=mix(17.,1.53,snowy)*(.8+.4*position.x);
        vec3 shift=vec3(gust.x*windScale,-speed,gust.y*windScale)*time;
        shift.x+=snowy*sin(time*1.64+position.y*67.)*.69;
        vec3 box=vec3(38.,26.,38.);
        vec3 r=mod(position*box+shift-cameraPosition,box)-box*.5;
        vec4 v=viewMatrix*vec4(cameraPosition+r,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(mix(69.,22.,snowy)/max(.8,-v.z),1.5,mix(26.,9.,snowy));
        alpha=(1.-smoothstep(11.,19.,length(r)))*smoothstep(.55,2.,-v.z)*mix(.36,.91,snowy);
      }`,
      fragmentShader:`varying float alpha;varying float snowy;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float mask=mix(1.-smoothstep(.03,.13,abs(p.x-.12*p.y)),1.-smoothstep(.21,.5,length(p)),snowy);
        gl_FragColor=vec4(.84,.91,1.,mask*alpha);
      }`}))
    this.points.frustumCulled=false
    scene.add(this.points)
    const dust=new BufferGeometry()
    this.spray=new Float32BufferAttribute(new Float32Array(240*3),3)
    dust.setAttribute('position',this.spray)
    this.plume=new Points(dust,new ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader:`varying float rock;void main(){
        vec4 view=viewMatrix*vec4(position,1.);
        rock=mod(float(gl_VertexID),4.)==0.?1.:0.;
        gl_PointSize=clamp(mix(338.,20.,rock)/max(.2,-view.z),1.,85.);
        gl_Position=projectionMatrix*view;
      }`,fragmentShader:`varying float rock;void main(){
        float a=1.-smoothstep(.02,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(mix(vec3(.81,.68,.51),vec3(.25,.18,.13),rock),a*mix(.094,.98,rock));
      }`}))
    this.plume.frustumCulled=false
    scene.add(this.plume)
    this.bits=[];this.rng=rng
  }
  update(g){
    const u=this.u,c=g.conditions
    const dt=Math.min(.12,g.time-(this.previous||0)),v=g.vehicle,r=this.rng
    this.previous=g.time
    if(dt<0||c.depth>.02)this.bits=[]
    if(v&&!v.animal&&g.gravel&&Math.abs(v.speed)>2&&c.depth<=.02&&dt>0){
      for(let n=0;n<Math.min(20,Math.abs(v.speed)*dt*12);n++){
        const p=forward(v,v.yaw,-1.6,r()<.5?-.73:.73)
        const impulse=forward({x:0,z:0},v.yaw,-v.speed*.25,r.range(-1.8,1.8))
        this.bits.push({...p,impulse,born:g.time,rise:r.range(1.2,3.4)})
      }
    }
    if(this.bits.length){
      this.bits=this.bits.filter(b=>g.time-b.born<1.08).slice(-240)
      this.bits.forEach((b,i)=>{
        const age=g.time-b.born,rock=i%4===0
        const y=rock?b.rise*age-4.9*age*age:g.wet>.55?-2:.24+age*.92
        this.spray.setXYZ(i,b.x+b.impulse.x*age,y,b.z+b.impulse.z*age)
      })
      this.spray.needsUpdate=true
      this.plume.geometry.setDrawRange(0,this.bits.length)
    }
    this.plume.visible=this.bits.length>0
    u.snow.value=Math.min(.95,c.depth)
    u.ice.value=c.ice
    u.flakes.value=c.flakes
    u.drops.value=g.rain
    u.gust.value.set(-Math.sin(c.angle)*c.wind,Math.cos(c.angle)*c.wind)
    const amount=Math.max(c.flakes,g.rain)
    this.points.visible=amount>.01
    this.points.geometry.setDrawRange(0,Math.floor(15000*amount))
    if(!c.depth){this.last=null;return}
    const ctx=this.context,o=u.tyreOrigin.value
    const x=Math.round(g.body.x/24)*24,z=Math.round(g.body.z/24)*24
    let dirty=false
    if(!this.last||g!==this.game){
      ctx.clearRect(0,0,1024,1024);this.last=new WeakMap();this.game=g;dirty=true
    }else if(x!==o.x||z!==o.y){
      ctx.globalCompositeOperation='copy'
      ctx.drawImage(this.canvas,(o.x-x)*8,(o.y-z)*8)
      ctx.globalCompositeOperation='source-over';dirty=true
    }
    o.set(x,z)
    ctx.lineCap='round'
    for(const v of g.cars){
      if(v.animal||v.lift||distance(v,g.body)>82)continue
      const old=this.last.get(v)
      if(old&&distance(old,v)<.11)continue
      const track=models[v.type].wheels?.[0]||.77
      if(old&&distance(old,v)<6){
        for(const s of [-track,track]){
          const a=forward(old,old.yaw,-1,s),b=forward(v,v.yaw,-1,s)
          ctx.beginPath();ctx.moveTo(512+(a.x-x)*8,512+(a.z-z)*8)
          ctx.lineTo(512+(b.x-x)*8,512+(b.z-z)*8)
          ctx.strokeStyle='rgba(255,255,255,.15)';ctx.lineWidth=5.4;ctx.stroke()
          ctx.strokeStyle='rgba(255,255,255,.57)';ctx.lineWidth=2.6;ctx.stroke()
        }
        dirty=true
      }
      this.last.set(v,{x:v.x,z:v.z,yaw:v.yaw})
    }
    if(dirty)u.tyre.value.needsUpdate=true
  }
}
