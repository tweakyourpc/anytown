import {Aerial} from './aerial.js'
import {CountyLines} from './county-lines.js'
import {fallsGeometry,poolLevel} from './falls.js'
import riverFrag from './river.frag'
import hazeFrag from './haze.frag'
import {Air,beam,lowerSun,snapShadow,sunCharacter} from './air.js'
import {chillOf,waterGeometry} from './waterworks.js'
import {beachField,seaState} from './sea.js'
import {drawMarks} from './seamarks.js'
import {Looks,lookMotion} from './looks.js'
import {Projection} from './projection.js'
import {WallView} from './wall-view.js'
import {bank,length as wallLength} from './wall.js'
import {seasonalMesh} from './holidays.js'
import {lawnClock,lawnWind,seasonDay} from './season.js'
import {animateFans} from './inflatables.js'
import {updateBoards} from './workshop.js'
import {groundY,levelOf,roadAtHeight} from './elevation.js'
import {closestStation} from './metro.js'
import {MetroView} from './metro-view.js'
import {
  Group,WebGLRenderer, WebGLRenderTarget, DepthTexture, UnsignedShortType, LessEqualCompare, LinearFilter,
  LinearMipmapLinearFilter, Scene, ShaderMaterial, PerspectiveCamera, OrthographicCamera, Color, Vector2,
  Vector3, Vector4, Matrix4, BoxGeometry, PlaneGeometry, Mesh, MeshDepthMaterial, DoubleSide, BackSide, CanvasTexture,
  RedFormat, Points, BufferGeometry, Float32BufferAttribute, AdditiveBlending, NoBlending
} from 'three'
import {stormy} from './lightning.js'
import {clamp, distance, DEG,forward} from './math.js'
import {backup} from './instruments.js'
import {WeatherFX} from './precipitation.js'
import {Steam} from './steam.js'
import {District, ground} from './tiles.js'
import {horizon} from './land.js'
import {Woods} from './woods.js'
import {gulfBeach,landOf} from './wild.js'
import {growingSeason} from './vegetation.js'
import {handmadeMeshes} from './handmade.js'
import {kitMeshes} from './bridge-kits.js'
import {EnergyView} from './energy-view.js'
import {PlacedView} from './placed-view.js'
import {plaqueMesh} from './plaques.js'
import {beside,goldenGateMesh} from './golden-gate.js'
import {besideSkyway,skywayMesh} from './skyway.js'
import {glowParts,glowUniforms,setGlow} from './bridge-lights.js'
import {FacadeBook, noise, masonry, foliage} from './surfaces.js'
import {moonAt,skyAt} from './sky.js'
import {lunarEclipse} from './heavens.js'
import {Meteors} from './meteors.js'
import worldVert from './world.vert'
import worldFrag from './world.frag'
import skyFrag from './sky.frag'
import postFrag from './post.frag'

const fullVertex='varying vec2 uvp; void main(){uvp=uv;gl_Position=vec4(position.xy,0.,1.);}'
const pick=(a,b,t)=>new Vector3(...a).lerp(new Vector3(...b),t)
function uniforms(spec){
  return Object.fromEntries(Object.entries(spec).map(([key,value])=>[key,{value}]))
}
function quad(shader,uniforms){
  const m=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({uniforms,vertexShader:fullVertex,
    fragmentShader:shader,depthWrite:false,depthTest:false,blending:NoBlending}))
  m.frustumCulled=false
  return m
}
function starfield(){
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(new Float32Array(96*3),3))
  g.setAttribute('mag',new Float32BufferAttribute(new Float32Array(96),1))
  const s=new Points(g,new ShaderMaterial({
    vertexShader:'attribute float mag; varying float power; void main(){power=mag;gl_PointSize=1.7+mag*2.3;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position*480.,1.);}',
    fragmentShader:'varying float power; void main(){float a=1.-smoothstep(.05,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(.85,.88,1.,min(1.,a*power*1.3));}',
    blending:AdditiveBlending,transparent:true,depthWrite:false}))
  s.frustumCulled=false
  return s
}

function halos(){
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(new Float32Array(3*256),3))
  g.setAttribute('tint',new Float32BufferAttribute(new Float32Array(3*256),3))
  g.setAttribute('scale',new Float32BufferAttribute(new Float32Array(256),1))
  g.setDrawRange(0,0)
  const mat=new ShaderMaterial({
    vertexShader:`attribute vec3 tint; attribute float scale; uniform float focal; varying vec3 shade;
      void main(){
        vec4 mv=viewMatrix*vec4(position,1.);
        shade=tint;
        gl_PointSize=clamp(focal*scale/max(1.,-mv.z),1.,420.);
        mv.z+=.11;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying vec3 shade;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float light=exp(-13.*d)+.26*exp(-4.9*d)+.094*(1.-smoothstep(0.,1.,d));
        gl_FragColor=vec4(shade*light,1.);
      }`,
    uniforms:uniforms({focal:0}),transparent:true,depthWrite:false,blending:AdditiveBlending})
  const p=new Points(g,mat);p.frustumCulled=false
  return p
}

function lightCanvas(){
  const el=document.createElement('canvas')
  el.width=el.height=512
  const context=el.getContext('2d')
  const tex=new CanvasTexture(el)
  tex.premultiplyAlpha=true;tex.flipY=false;tex.generateMipmaps=false;tex.minFilter=LinearFilter
  return {context,tex}
}
const stampCache=new Map()
function stamp(color){
  if(!stampCache.has(color)){
    const el=document.createElement('canvas')
    el.width=el.height=96
    const c=el.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48)
    g.addColorStop(0,color);g.addColorStop(.27,color+'bd');g.addColorStop(.61,color+'46');g.addColorStop(1,color+'00')
    c.fillStyle=g;c.fillRect(0,0,96,96)
    stampCache.set(color,el)
  }
  return stampCache.get(color)
}

const qualities={
  low:{pixels:520000,samples:0,shadow:0,range:172,mirror:0,post:0},
  medium:{pixels:1330000,samples:0,shadow:1024,range:219,mirror:.48,post:1},
  high:{pixels:2660000,samples:4,shadow:2048,range:323,mirror:.67,post:1}
}

function glyphAtlas(){
  const w=16,h=24,probe=document.createElement('canvas')
  probe.width=w;probe.height=h
  const pc=probe.getContext('2d',{willReadFrequently:true})
  const font='bold 21px ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace'
  const chars=[]
  for(let k=32;k<127;k++){
    const ch=String.fromCharCode(k)
    pc.clearRect(0,0,w,h);pc.fillStyle='#fff';pc.font=font;pc.textAlign='center';pc.textBaseline='middle'
    pc.fillText(ch,w/2,h/2+1)
    const data=pc.getImageData(0,0,w,h).data
    let ink=0
    for(let j=3;j<data.length;j+=4)ink+=data[j]
    chars.push({ch,ink})
  }
  chars.sort((a,b)=>a.ink-b.ink)
  const el=document.createElement('canvas')
  el.width=w*chars.length;el.height=h
  const c=el.getContext('2d')
  c.fillStyle='#000';c.fillRect(0,0,el.width,h)
  c.fillStyle='#fff';c.font=font;c.textAlign='center';c.textBaseline='middle'
  chars.forEach(({ch},k)=>c.fillText(ch,k*w+w/2,h/2+1))
  const tex=new CanvasTexture(el)
  tex.generateMipmaps=false
  return {tex,count:chars.length}
}
export const lightings=['Sunlit','Classic']
export class Renderer {
  constructor(canvas,quality='auto',lighting='Sunlit'){
    const r=this.r=new WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance',stencil:false})
    const gl=r.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info')
    this.device=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):''
    this.software=/swiftshader|llvmpipe|softpipe/i.test(this.device)
    this.scene=new Scene()
    this.eye=new PerspectiveCamera(39,1,.16,1600)
    this.rearEye=new PerspectiveCamera(backup.fov,16/9,.08,155)
    this.reflected=new PerspectiveCamera()
    this.light=new OrthographicCamera(-46,46,46,-46,.1,260)
    this.depth=new MeshDepthMaterial({side:DoubleSide})
    this.blank=new OrthographicCamera()
    this.lamps=lightCanvas()
    this.aerial=new Aerial(this);this.counties=new CountyLines(this.scene)
    this.uniforms=uniforms({...glowUniforms(),
      gulf:0,swell:new Vector4(),waveLength:24,waterLine:0,spin:0,upwind:0,track:0,chill:0,rainfall:0,evening:0,cellSize:.012,flowClock:0,warehouse:new Vector4(),sampleNight:0,bayLift:0,screenArt:null,localHour:0,localFloor:0,time:0,wind:1,daylight:1,dusk:0,wet:0,cloud:0,mist:200,aloft:0,straw:0,wild:0,reach:300,strata:new Vector3(60,0,0),sight:20000,hills:0,fog:0,phase:0,
      cut:new Vector4(),axes:new Vector4(),draft:new Vector4(0,0,0,0),
      stairwell:new Vector4(0,0,0,0),wellHalf:1.89,
      lawnWind:new Vector2(),displayTime:0,
      horizon:new Vector3(),zenith:new Vector3(),lightDir:new Vector3(),sunDir:new Vector3(),moonDir:new Vector3(),moonSize:.018,hidden:0,glasses:0,umbra:new Vector4(),
      boltLight:new Vector4(),boltGlow:new Vector4(),boltHeat:0,gloom:0,center:new Vector2(),shadeMatrix:new Matrix4(),puddleMatrix:new Matrix4(),carLight:new Vector3(),carDir:new Vector3(),
      bricks:masonry(),leaves:foliage(),grain:noise(),atlas:null,lights:this.lamps.tex,mirrorTex:null,
      reflection:0,shadowTex:null,shadowStep:0,shadeBias:.00025,shadeLift:.044,sunlit:0,sunGate:1,golden:0,looks:null,motion:lookMotion({})
    })
    this.looks=new Looks()
    this.uniforms.looks.value=this.looks.texture
    this.weatherFX=new WeatherFX(this.scene,this.uniforms)
    this.steam=new Steam(this.scene,this.uniforms)
    this.mat=new ShaderMaterial({uniforms:this.uniforms,vertexShader:worldVert,fragmentShader:hazeFrag+worldFrag,side:DoubleSide})
    this.atmosphere=new Mesh(new BoxGeometry(2,2,2),new ShaderMaterial({uniforms:this.uniforms,side:BackSide,
      vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=(projectionMatrix*viewMatrix*vec4(position*200.+cameraPosition,1.)).xyww;}',
      fragmentShader:hazeFrag+skyFrag,depthWrite:false}))
    this.atmosphere.frustumCulled=false;this.atmosphere.renderOrder=100
    this.fx=halos();this.stars=starfield()
    this.scene.add(this.atmosphere,this.stars,this.fx);this.meteors=new Meteors(this.scene)
    const atlas=glyphAtlas()
    this.projection=new Projection(this,atlas)
    this.output=quad(postFrag,uniforms({image:null,depthImage:null,blur:null,px:new Vector2(),nearPlane:0,farPlane:0,
      rearImage:null,rearRect:new Float32Array(4),
      localAir:null,airPixel:new Vector2(),airOn:0,haze:0,beamTint:new Vector3(),night:0,quality:1,time:0,style:0,blockSize:0,glyphs:atlas.tex,glyphCount:atlas.count}))
    this.threshold=quad(`uniform sampler2D image;varying vec2 uvp;
      void main(){vec3 c=texture2D(image,uvp).rgb;gl_FragColor=vec4(c*smoothstep(.61,.98,max(c.r,max(c.g,c.b))),1.);}`,uniforms({image:null}))
    this.air=new Air(quad,this.uniforms)
    this.shadeDir=new Vector3()
    this.lightingMode=lighting
    this.sunShadow=2048
    this.frames=0
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    this.configure(quality)
  }
  configure(quality){
    this.quality=quality
    const fallback=this.software || window.innerWidth<730?'medium':'high'
    this.settings={...qualities[quality]||qualities[fallback]}
    if(this.software && quality==='auto')Object.assign(this.settings,{pixels:820000,range:161,mirror:.43})
    for(const rt of [this.frame,this.reflection,this.bloom,this.shadow])rt?.dispose()
    // Low sun needs the shadow map and the post pass. Software renderers keep
    // the lighter classic look unless a quality is chosen by hand.
    const lit=this.sunlit=this.lightingMode!=='Classic'&&this.settings.shadow>0&&this.settings.post===1&&!(this.software&&quality==='auto')
    if(lit&&this.settings.shadow===2048)this.settings.shadow=this.sunShadow
    const half=lit?58:46
    Object.assign(this.light,{left:-half,right:half,top:half,bottom:-half,far:lit?520:260})
    this.light.updateProjectionMatrix()
    this.uniforms.sunlit.value=lit?1:0
    this.uniforms.shadeBias.value=lit?.000125:.00025
    this.uniforms.shadeLift.value=lit?.03+58/this.settings.shadow*2:.044
    this.air.configure(this.settings.samples>0)
    const size=this.settings.shadow||2
    this.frame=new WebGLRenderTarget(1,1,{samples:this.settings.samples,depthTexture:new DepthTexture(1,1)})
    this.reflection=new WebGLRenderTarget(1,1)
    this.bloom=new WebGLRenderTarget(1,1,{generateMipmaps:true,minFilter:LinearMipmapLinearFilter,depthBuffer:false})
    const depthTexture=new DepthTexture(size,size,UnsignedShortType)
    depthTexture.compareFunction=LessEqualCompare
    depthTexture.minFilter=depthTexture.magFilter=LinearFilter
    // Only the depth is read. One byte of colour per texel is the least WebGL allows.
    this.shadow=new WebGLRenderTarget(size,size,{depthTexture,format:RedFormat})
    this.r.setRenderTarget(this.shadow);this.r.clear();this.r.setRenderTarget(null)
    this.uniforms.shadowTex.value=depthTexture
    this.uniforms.shadowStep.value=this.settings.shadow?1/size:0
    this.dirty=true
    this.resize()
  }
  setLighting(mode){
    this.lightingMode=mode
    this.configure(this.quality)
    this.lighting=null
  }
  resize(){
    const w=window.innerWidth,h=window.innerHeight
    const native=this.world?.falls&&this.quality==='high'
    const scale=Math.min(window.devicePixelRatio||1,Math.sqrt((native?3840*2160:this.settings.pixels)/(w*h)))
    const width=Math.max(2,Math.round(w*scale)),height=Math.max(2,Math.round(h*scale))
    this.r.setSize(width,height,false)
    this.eye.aspect=w/h
    this.eye.updateProjectionMatrix()
    this.frame.setSize(width,height)
    this.reflection.setSize(Math.max(2,Math.round(width*this.settings.mirror)),Math.max(2,Math.round(height*this.settings.mirror)))
    this.bloom.setSize(Math.max(1,width>>2),Math.max(1,height>>2))
    this.output.material.uniforms.px.value.set(1/width,1/height)
    this.air.resize(width,height)
    this.output.material.uniforms.airPixel.value.set(1/this.air.now.width,1/this.air.now.height)
  }
  setWorld(world){
    this.projection.reset()
    this.wallView?.dispose();this.wallView=null
    this.uniforms.cut.value.set(0,0,0,0)
    // The next streets of the same city keep the station the player is in.
    if(!world.metro||world.metro!==this.world?.metro){this.metro?.dispose();this.metro=null}
    if(this.district){
      this.district.dispose();this.book.dispose()
      this.scene.remove(this.land);this.land.geometry.dispose()
    }
    if(this.decor){this.scene.remove(this.decor);this.decor.geometry.dispose();this.decor=null}
    this.season=null
    if(this.park){
      for(const obj of this.park){this.scene.remove(obj);obj.geometry.dispose()}
      this.park=null
    }
    const resize=!!this.world?.falls!==!!world.falls
    this.world=world
    if(resize)this.resize()
    const park=world.falls&&!world.water
    this.uniforms.waterLine.value=park?poolLevel:0
    this.setWater(world)
    if(park){
      const {solid,water}=fallsGeometry()
      this.riverMat??=new ShaderMaterial({uniforms:this.uniforms,vertexShader:worldVert,fragmentShader:hazeFrag+riverFrag,side:DoubleSide})
      this.park=[solid.mesh(this.mat),water.mesh(this.riverMat)]
      this.scene.add(...this.park)
    }
    this.book=new FacadeBook()
    this.uniforms.atlas.value=this.book.texture
    this.district=new District(world,this.scene,this.book,this.mat)
    this.land=ground(world,this.mat)
    this.scene.add(this.land)
    if(this.hills){this.scene.remove(this.hills);this.hills.geometry.dispose();this.hills=null}
    if(world.field&&world.relief){
      this.hillMat??=new ShaderMaterial({uniforms:this.uniforms,vertexShader:worldVert,fragmentShader:hazeFrag+worldFrag,side:DoubleSide,defines:{HORIZON:''}})
      this.hills=horizon(world,this.hillMat)
      this.scene.add(this.hills)
    }
    this.uniforms.hills.value=this.hills?1:0
    this.uniforms.wild.value=this.hills&&world.wild?1:0
    if(world.land){const land=landOf(world);this.uniforms.strata.value.set(land.step,world.land.datum,land.layers)}
    this.woods?.dispose();this.woods=null
    if(world.cover||world.osm){
      this.woodMat??=new ShaderMaterial({uniforms:this.uniforms,vertexShader:worldVert,fragmentShader:hazeFrag+worldFrag,side:DoubleSide,defines:{FOREST:''}})
      this.woods=new Woods(this,world,this.woodMat)
    }
    if(this.gate)this.scene.remove(this.gate)
    this.gateMat??=new ShaderMaterial({uniforms:this.uniforms,vertexShader:worldVert,fragmentShader:hazeFrag+worldFrag.replace('void main(',glowParts+'void main('),side:DoubleSide,defines:{LANDMARK:''}})
    this.gate=goldenGateMesh(world,Mesh,Group,this.gateMat)||skywayMesh(world,Mesh,Group,this.gateMat)
    if(this.gate)this.scene.add(this.gate)
    for(const g of this.handmade||[]){this.scene.remove(g);for(const m of g.children)m.geometry.dispose()}
    if(!this.wireMat){this.wireMat=this.gateMat.clone();this.wireMat.uniforms=this.gateMat.uniforms;this.wireMat.wireframe=true}
    this.energy?.dispose();this.energy=world.turbines?.length||world.solar?.length?new EnergyView(this.scene,world,this.gateMat):null
    this.placed?.dispose();this.placed=world.osm?new PlacedView(this.scene,world,this.gateMat):null
    this.handmade=handmadeMeshes(world,Mesh,Group,this.gateMat,this.wireMat)
    if(this.handmade.length)this.scene.add(...this.handmade)
    for(const g of this.kits||[]){this.scene.remove(g);for(const m of g.children)m.geometry.dispose()}
    this.kits=kitMeshes(world,Mesh,Group,this.gateMat)
    if(this.kits.length)this.scene.add(...this.kits)
    this.roofs=world.buildings.reduce((h,b)=>Math.max(h,b.height),30)
    this.dirty=true;this.lighting=null
  }
  // Generated water can arrive after the district (fetched on the fly).
  setWater(world){
    for(const obj of this.waterMeshes||[]){this.scene.remove(obj);obj.geometry.dispose()}
    this.waterMeshes=null
    this.uniforms.gulf.value=gulfBeach(world)?1:0
    if(!world.water)return
    const beach=world.water.areas.some(a=>a.kind==='ocean')?beachField(world):null
    const {water,solid}=waterGeometry(world.water,world.seed||world.id,beach)
    this.riverMat??=new ShaderMaterial({uniforms:this.uniforms,vertexShader:worldVert,fragmentShader:hazeFrag+riverFrag,side:DoubleSide})
    drawMarks(solid,world)
    this.waterMeshes=[water.mesh(this.riverMat),solid.mesh(this.mat)]
    for(const obj of this.waterMeshes)obj.frustumCulled=false
    this.scene.add(...this.waterMeshes)
    this.dirty=true
  }
  sky(game){
    const u=this.uniforms
    const {world,ms,wet,time,cloud,fog}=game
    if(!this.lighting || Math.abs(ms-this.lighting.ms)>(this.lighting.eclipse.apart<.02?600:4000)){
      this.lighting={...skyAt(ms,world.lat,world.lon),ms}
      const stars=this.stars.geometry.attributes
      for(const [i,s] of this.lighting.stars.entries()){
        stars.position.setXYZ(i,...s)
        stars.mag.setX(i,s[1]>.01?Math.min(1,s[3]*1.5):0)
      }
      stars.position.needsUpdate=stars.mag.needsUpdate=true
    }
    const {sun,moon}=this.lighting
    // An eye hardly notices half a sun. The last sliver makes the difference.
    const {cover}=this.lighting.eclipse,left=cover>=1?0:(1-cover)**.21,total=this.hidden=sun.alt>-1?clamp((cover-.988)/.012)**3:0
    const day=clamp((sun.alt+6)/15)*(.085+.915*left),dusk=clamp(1-Math.abs(sun.alt+2)/12)
    const pale=clamp(fog*.96+cloud*.38)
    u.daylight.value=day;u.dusk.value=dusk
    u.time.value=time;u.wet.value=wet;u.cloud.value=cloud
    u.fog.value=.0009+fog*.028+cloud*.00135
    u.mist.value=this.settings.range*.98
    u.wind.value=.47+game.conditions.wind*.24
    u.zenith.value.copy(pick([.006,.014,.038],[.21,.49,.798],day)).addScaledVector(new Vector3(.038,.052,.121),dusk)
    u.horizon.value.copy(pick([.028,.05,.1],[.823,.87,.871],day)).addScaledVector(new Vector3(.086,.047,.088),dusk)
    const haze=pick([.045,.06,.1],[.688,.741,.784],day)
    u.horizon.value.lerp(haze,pale)
    u.zenith.value.lerp(haze,pale)
    u.sunDir.value.fromArray(sun.dir)
    u.phase.value=moon.phase
    this.moonlight(u,sun,moon,ms,world,total)
    this.stars.visible=day<.19&&cloud<.48
    this.meteors.update(game,world,day<.1&&!total&&cloud<.48)
    const key=day>.05||total?sun:moon
    u.lightDir.value.fromArray(key.dir)
    const {sun:direct,gate,golden}=sunCharacter(sun.alt)
    if(this.sunlit&&direct)lowerSun(u.lightDir.value)
    else{
      u.lightDir.value.y=Math.max(.46,u.lightDir.value.y)
      u.lightDir.value.normalize()
    }
    u.sunGate.value=this.sunlit?gate:1
    u.evening.value=world.falls?clamp(1-Math.abs(sun.alt-2)/17)*(1-pale):0
    u.chill.value=world.water||world.falls?Math.min(world.water?.vast?.1:1,chillOf(world,ms,game.conditions,game.weather)):0
    u.rainfall.value=game.rain||0
    if(world.water){
      u.flowClock.value=game.flowTime
      u.cellSize.value=game.fallsPitch
      const report=game.profile.liveWeather?world.water.waves:null
      if(!game.flowPaused||this.waveWorld!==world)this.waveTime=ms
      this.waveWorld=world
      seaState(u.swell.value,report,game.conditions,this.waveTime)
      u.waveLength.value=clamp(4*(report?.period??4),8,80)
    }
    if(world.water||world.falls){
      if(this.lookWorld!==world){this.lookWorld=world;u.motion.value=lookMotion(world)}
      this.looks.update({day,evening:u.evening.value,dusk,cloud:pale,chill:u.chill.value},world.look)
    }
    if(world.falls){
      const gold=u.evening.value
      if(sun.alt>0)u.lightDir.value.copy(u.sunDir.value)
      u.horizon.value.lerp(new Vector3(1.,.548,.29),gold*.96)
      u.zenith.value.lerp(new Vector3(.255,.218,.467),gold*.96)
      u.flowClock.value=game.flowTime
      u.cellSize.value=game.fallsPitch
    }
    u.golden.value=this.sunlit?golden*(1-u.evening.value):0
    u.horizon.value.multiply(new Vector3(1.02,.965,.875).lerp(new Vector3(1,1,1),1-u.golden.value*(1-pale)))
    this.haze=this.sunlit&&direct?beam(sun.alt,golden,day,gate,game,this.output.material.uniforms.beamTint.value):0
    // Lightning brightens the rain and the clouds, and at night it is the light that casts the shadows.
    // A thunderhead is miles thick. Under it the day turns slate gray.
    const under=stormy(game)?clamp((cloud-.5)/.4):0
    u.gloom.value+=(under-u.gloom.value)*(Math.abs(under-u.gloom.value)<.01?1:.03)
    const dim=u.gloom.value*day
    u.horizon.value.multiply(new Vector3(1-.47*dim,1-.42*dim,1-.37*dim));u.zenith.value.multiply(new Vector3(1-.68*dim,1-.63*dim,1-.56*dim))
    const bolt=u.boltLight.value,struck=bolt.w>.04&&day<.5
    if(bolt.w>0){
      const lift=bolt.w*(1-.75*day)
      u.horizon.value.addScaledVector(new Vector3(.2,.235,.32),lift);u.zenith.value.addScaledVector(new Vector3(.085,.1,.15),lift)
      if(struck)u.lightDir.value.set(bolt.x,Math.max(.42,bolt.y),bolt.z).normalize()
    }
    this.newShade=struck!==!!this.struck;this.struck=struck
    return day
  }
  // Sun and moon are drawn nearly four times as large as they are. Close together their distance grows with them, or they would touch too early.
  moonlight(u,sun,moon,ms,world,total){
    const d=u.moonDir.value.fromArray(moon.dir),{apart,ratio,cover}=this.lighting.eclipse,near=.0096,grow=.01844/sun.size
    u.hidden.value=total;u.glasses.value=cover>.004&&!total&&sun.alt>0?clamp((40-this.eye.fov)/8):0;u.moonSize.value=.018
    if(apart<.07&&sun.alt>-2){
      const s=new Vector3().fromArray(sun.dir),shown=apart<near?apart*grow:near*grow+(apart-near)*(.07-near*grow)/(.07-near)
      d.sub(s).addScaledVector(s,-d.dot(s)).normalize().multiplyScalar(Math.sin(shown)).addScaledVector(s,Math.cos(shown)).normalize()
      u.moonSize.value=.01844*ratio
    }
    u.umbra.value.set(0,0,0,0)
    if(moon.phase<.985)return
    const e=lunarEclipse(ms)
    u.phase.value*=1-.94*e.cover
    if(Math.hypot(...e.off)>e.shade+1.2)return
    // Which way the shadow lies: from the moon to the point opposite the sun, both seen from the middle of the Earth.
    const m=new Vector3().fromArray(moonAt(ms,world.lat,world.lon,false).dir),far=new Vector3().fromArray(sun.dir).negate()
    far.addScaledVector(m,-far.dot(m)).normalize().multiplyScalar(Math.hypot(...e.off))
    u.umbra.value.set(far.x,far.y,far.z,e.shade)
  }
  lightingPass(game,focus,day){
    const {tex,context:c}=this.lamps,u=this.uniforms
    const x=Math.round(focus.x),z=Math.round(focus.z)
    u.center.value.set(x,z)
    const layers=this.decor?this.district.active.concat(this.decor.userData):this.district.active
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,512,512)
    c.setTransform(4,0,0,4,256-x*4,256-z*4)
    c.globalCompositeOperation='lighter'
    for(const layer of layers)for(const {pos,r,color,f} of layer.pools){
      if(!f||layer===this.decor?.userData&&day>.48)continue
      if(Math.abs(pos[0]-x)>68 || Math.abs(pos[2]-z)>68)continue
      c.globalAlpha=Math.min(1,.46*f)
      c.drawImage(stamp(color),pos[0]-r,pos[2]-r,r*2,r*2)
    }
    const extra=game.effects||{}
    for(const {x,z,color,r,amount} of extra.pools||[]){
      c.globalAlpha=amount;c.drawImage(stamp(color),x-r,z-r,r*2,r*2)
    }
    // RGB is local illumination. Pack ambient contact shadows separately in alpha.
    c.globalCompositeOperation='source-over'
    for(const layer of layers)for(const s of layer.shades)this.contact(c,s)
    for(const s of extra.shades||[])this.contact(c,s)
    tex.needsUpdate=true
    const beams=extra.beams
    if(beams){
      u.carLight.value.set(beams.x,beams.y+.64,beams.z)
      u.carDir.value.set(Math.sin(beams.yaw),-.061,Math.cos(beams.yaw)).normalize()
    }else u.carLight.value.set(0,0,0)
    const a=this.fx.geometry.attributes
    this.fx.material.uniforms.focal.value=this.frame.height/2/Math.tan(this.eye.fov*DEG/2)
    let i=0
    const glow=g=>{
      if(i>=256)return
      const x=g.pos[0],z=g.pos[2]
      if(Math.hypot(x-focus.x,z-focus.z)>68)return
      const color=new Color(g.color).convertLinearToSRGB().multiplyScalar(g.intensity*(1-day*.79))
      a.position.setXYZ(i,...g.pos);a.tint.setXYZ(i,color.r,color.g,color.b);a.scale.setX(i,g.size);i++
    }
    for(const g of extra.glows||[])glow(g)
    for(const layer of layers)for(const g of layer.glows)glow(g)
    a.position.needsUpdate=a.tint.needsUpdate=a.scale.needsUpdate=true
    this.fx.geometry.setDrawRange(0,i)
  }
  contact(c,s){
    c.save()
    c.globalAlpha=s.amount
    c.translate(s.pos[0],s.pos[2]); c.rotate(-s.yaw)
    c.drawImage(stamp('#000000'),-s.w/2,-s.d/2,s.w,s.d)
    c.restore()
  }
  shadowPass(center){
    const {r,scene,uniforms:u,light,sunlit}=this
    // The game clock turns the sun all the time. Follow it in steps of about
    // a texel, or every edge on the street would crawl on every frame.
    if(!sunlit||this.dirty||this.shadeDir.distanceTo(u.lightDir.value)>.00105)this.shadeDir.copy(u.lightDir.value)
    const floor=this.world.field?u.localFloor.value:0
    light.position.set(center.x,floor,center.z).addScaledVector(this.shadeDir,sunlit?260:130)
    light.lookAt(center.x,floor,center.z)
    light.updateMatrixWorld()
    if(sunlit)snapShadow(light,this.settings.shadow)
    u.shadeMatrix.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
    this.atmosphere.visible=this.fx.visible=this.land.visible=false
    const stars=this.stars.visible
    this.stars.visible=false;const falling=this.meteors.mesh.visible;this.meteors.mesh.visible=false
    this.woods?.shade(true)
    if(this.hills)this.hills.visible=false
    this.aerial.root.visible=false
    scene.overrideMaterial=this.depth
    r.setRenderTarget(this.shadow)
    r.render(scene,light)
    scene.overrideMaterial=null
    this.atmosphere.visible=this.fx.visible=this.land.visible=true
    this.stars.visible=stars;this.meteors.mesh.visible=falling
    this.woods?.shade(false)
    if(this.hills)this.hills.visible=!this.aerial.wide
    this.aerial.root.visible=true
  }
  puddles(){
    const {r,scene,uniforms:u,eye,reflected:c}=this
    c.copy(eye)
    c.position.y=2*(u.waterLine.value||u.localFloor.value+.026)-eye.position.y
    const dir=eye.getWorldDirection(new Vector3());dir.y=-dir.y
    c.up.set(0,-1,0)
    c.lookAt(dir.add(c.position))
    c.updateMatrixWorld()
    u.puddleMatrix.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
    u.reflection.value=0;u.mirrorTex.value=null
    this.land.visible=false
    r.setRenderTarget(this.reflection)
    r.render(scene,c)
    this.land.visible=true
    u.reflection.value=1;u.mirrorTex.value=this.reflection.texture
  }
  rearPass(game,rect){
    const q=this.output.material.uniforms
    if(!rect){q.rearRect.value[2]=0;return}
    this.rearFrame??=new WebGLRenderTarget(384,216)
    const v=game.vehicle,c=this.rearEye,p=forward(v,v.yaw,-backup.behind)
    const target=forward(p,v.yaw,-1),y=levelOf(game.world,v)+backup.height
    c.position.set(p.x,y,p.z)
    c.lookAt(target.x,y-Math.tan(backup.tilt),target.z)
    const reflection=this.uniforms.reflection
    const previous=reflection.value
    reflection.value=.35
    this.r.setRenderTarget(this.rearFrame)
    this.r.render(this.scene,c)
    reflection.value=previous
    q.rearImage.value=this.rearFrame.texture
    const w=window.innerWidth,h=window.innerHeight
    q.rearRect.value.set([rect.left/w,1-rect.bottom/h,rect.width/w,rect.height/h])
  }
  render(game,camera,rearRect){
    const {eye,r,scene,settings:s}=this
    const {target,focus,pos,fov}=camera
    const indoors=this.projection.update(game,focus)
    const demo=indoors&&game.world.foundry?.exhibit?.stage===3?game.world.foundry.exhibit.demo:null
    this.uniforms.sampleNight.value=demo?.night?1:0
    const live=game
    // A showroom or free tour borrows the sky, never the simulation clock.
    if(game.exhibit||game.lightTour){
      const midnight=Math.floor((game.ms+game.zoneOffset)/86400000)*86400000
      const night=Date.UTC(new Date(midnight).getUTCFullYear(),11,24,20)
      const visual=Object.create(game)
      visual.ms=(game.exhibit&&!game.exhibit.night?midnight+43200000:night)-game.zoneOffset
      if(game.exhibit){
        visual.conditions={...game.conditions,flakes:0,depth:0,wind:0,storm:false,kind:'Clear'}
        visual.cloud=visual.rain=visual.fog=visual.wet=0
      }
      game=visual
    }
    if(camera.deck){
      const w=window.innerWidth,h=window.innerHeight
      eye.setViewOffset(w,h,camera.deck.x,camera.deck.y,w,h)
    }else if(camera.sample){
      const w=window.innerWidth,h=window.innerHeight
      eye.setViewOffset(w,h,w<750?0:Math.min(198,w*.21),w<750?h*.236:0,w,h)
    }else if(eye.view?.enabled)eye.clearViewOffset()
    eye.position.set(pos.x,pos.y,pos.z)
    const far=this.aerial.update(game);this.counties.update(game,game.profile.counties)
    if(this.gate){this.gate.userData.look(pos);setGlow(this.uniforms,game.ms,game.zoneOffset)}
    for(const g of this.handmade||[])g.userData.look(pos)
    for(const g of this.kits||[])g.userData.look(pos)
    this.energy?.update(game,pos,this.uniforms)
    this.placed?.update(game,pos)
    this.uniforms.aloft.value=far?1:0
    if(this.hills)this.hills.visible=!this.aerial.wide
    eye.far=Math.max(far,this.hills?16000:1600,this.energy?.far||0)
    const up=game.drone?game.drone.y:game.player.lift>0&&!game.vehicle&&!game.transit?Math.max(game.player.lift,pos.y-groundY(game.world,pos)):game.world.field&&!game.transit?pos.y-groundY(game.world,pos):pos.y
    eye.fov=fov; eye.near=up>7?.38:up>3?.17:.055
    // Seen from well above the roofs nothing is close, and a farther near
    // plane keeps road paint from shimmering against the road.
    // A bridge can stand taller than any roof.
    if(camera.high??game.drone){
      const deck=roadAtHeight(game.world,{x:pos.x,z:pos.z})?.y||0,near=beside(game.world,pos)||besideSkyway(game.world,pos)
      eye.near=Math.max(eye.near,Math.min(Math.max(12,up*.03),(up-Math.max(this.roofs,deck,near?250:0)-12)*.3),Math.min(2,(up-deck-12)*.1)*(near?1:0))
    }
    eye.lookAt(target.x,target.y,target.z)
    eye.updateProjectionMatrix();eye.updateMatrixWorld()
    const t=game.transit
    const station=t?.stop||(game.world.metro&&closestStation(game.world,focus,159))
    const underground=!!t&&(!t.stairs||t.d>12)
    const slot=this.uniforms.stairwell.value
    if(station){
      this.metro??=new MetroView(this.uniforms.grain.value,game.world.metro.style)
      this.uniforms.wellHalf.value=(station.half||1.85)+.04
      slot.set(station.entry.x,station.entry.z,Math.sin(station.yaw),Math.cos(station.yaw))
    }else slot.set(0,0,0,0)
    let day=this.uniforms.daylight.value
    if(!underground){
      const wall=game.world.wall
      if(wall&&distance(wall.origin,focus)<220){
        if(!this.wallView){
          const [a,b]=wall.arms
          this.uniforms.cut.value.set(wall.origin.x,wall.origin.z,wallLength,bank)
          this.uniforms.axes.value.set(a.x,a.z,b.x,b.z)
          this.wallView=new WallView(scene,wall,this.mat)
        }
        this.wallView.update(focus)
      }else if(this.wallView){
        this.wallView.dispose();this.wallView=null;this.uniforms.cut.value.z=0
      }
      this.uniforms.localFloor.value=levelOf(game.world,focus)
      this.land.userData.follow?.(focus)
      const local=new Date(game.ms+game.zoneOffset),objects=this.district.objects
      const minute=local.getUTCHours()*60+local.getUTCMinutes()
      if(objects.minute!==minute){
        objects.minute=minute
        objects.month=local.getUTCMonth()
        this.loaded=false
      }
      const date=game.lightTour?23:seasonDay(game.ms,game.zoneOffset)
      if(date!==this.season){
        const growth=growingSeason(game.world,date)
        this.leaves=growth.leaves
        this.uniforms.straw.value=growth.straw
      }
      this.uniforms.lawnWind.value.fromArray(lawnWind(game.conditions,this.reduced))
      this.uniforms.displayTime.value=this.reduced?0:game.time+(game.exhibit?.elapsed||demo?.elapsed||0)
      this.uniforms.localHour.value=((game.ms+game.zoneOffset)/3600000%24+24)%24
      if(date!==this.season||distance(this.lastDisplay,focus)>24){
        if(this.decor){scene.remove(this.decor);this.decor.geometry.dispose()}
        this.decor=seasonalMesh(game,date,this.mat,focus)
        if(this.decor)scene.add(this.decor)
        this.lastDisplay={x:focus.x,z:focus.z}
        this.season=date
      }
      if(this.decor?.userData.fans)animateFans(this.decor,lawnClock(game),game.exhibit,this.reduced)
      day=this.sky(game)
      // From high up every street is out of range.
      if(!(game.drone?.y>s.range*1.2)&&(!this.loaded || !this.prev || distance(this.prev,focus)>3 || this.dirty)){
        this.loaded=this.district.update(focus,s.range,s.post===1,this.dirty||!!station&&distance(this.prev||focus,focus)>s.range)
        this.prev={...focus}
      }
      if(this.woods){
        const reach=this.uniforms.reach.value=this.uniforms.wild.value?s.range*1.45:s.range
        if(far&&up>=s.range)this.woods.show(false)
        else this.woods.update(focus,reach,this.dirty,this.leaves)
      }
      const {plaques}=game.world
      if(this.plaques&&(this.plaques.userData.of!==plaques||this.plaques.userData.book!==this.book)){scene.remove(this.plaques);this.plaques.geometry.dispose();this.plaques=null}
      if(plaques?.length&&!this.plaques){
        this.plaques=plaqueMesh(game.world,this.book,this.mat);Object.assign(this.plaques.userData,{of:plaques,book:this.book});scene.add(this.plaques)
        this.woods?.again()
      }
      if(game.world.products)updateBoards(this.book,this.reduced?0:game.time)
      this.book.flush(r)
      this.lightingPass(game,focus,day)
      const {water}=game.world,shore=water?water.levelNear(focus):null
      if(water)this.uniforms.waterLine.value=shore||0
      if(s.shadow && (this.dirty||this.newShade||this.frames%2===0))this.shadowPass(game.world.falls&&!game.world.water?{x:-6,z:0}:focus)
      if(s.mirror&&(game.world.falls||water&&(!water.tiles||shore!==null)||game.wet>.015)&&eye.position.y<49+Math.max(0,this.uniforms.waterLine.value))this.puddles()
      else this.uniforms.reflection.value=.35
      if(indoors||camera.sample||t)this.weatherFX.points.visible=this.weatherFX.plume.visible=false
      else{
        this.weatherFX.update(live)
        this.steam.update(live,focus,s.post===1,this.reduced)
      }
      r.setRenderTarget(this.frame)
      r.render(scene,eye)
      this.weatherFX.points.visible=this.weatherFX.plume.visible=this.steam.mesh.visible=false
    }else{
      // Stream the destination in the background as the train brakes. The
      // street should already be visible when looking up the stairway.
      const exit=t.run?.to.entry||station.entry
      if((!t.run||t.run.profile.duration-t.train.t<7)&&(!this.loaded||!this.prev||distance(this.prev,exit)>3)){
        this.loaded=this.district.update(exit,s.range,s.post===1)
        this.prev=exit
      }
      r.setRenderTarget(this.frame)
    }
    let triangles=underground?0:r.info.render.triangles,draws=underground?0:r.info.render.calls
    if(station){
      this.metro.render(r,eye,station,game,underground,day,this.reduced)
      triangles+=r.info.render.triangles
      draws+=r.info.render.calls
    }
    this.stats={triangles,draws,geometries:r.info.memory.geometries,
      textures:r.info.memory.textures,vertices:this.district.resident}
    if(s.post){
      r.setRenderTarget(this.bloom)
      this.threshold.material.uniforms.image.value=this.frame.texture
      r.render(this.threshold,this.blank)
    }
    const q=this.output.material.uniforms
    q.airOn.value=this.sunlit?1:0
    q.haze.value=underground?0:this.haze
    if(this.sunlit)q.localAir.value=this.air.render(r,eye,this.frame.depthTexture,q.haze.value,this.blank)
    this.rearPass(game,rearRect)
    q.image.value=this.frame.texture;q.depthImage.value=this.frame.depthTexture;q.blur.value=this.bloom.texture
    q.nearPlane.value=eye.near;q.farPlane.value=eye.far
    q.quality.value=s.post;q.time.value=game.time;q.night.value=underground?.45:1-day
    q.style.value=indoors?0:game.style||0
    r.setRenderTarget(null)
    r.render(this.output,this.blank)
    this.frames++;this.dirty=false
  }
}
