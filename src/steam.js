import {InstancedBufferAttribute,InstancedBufferGeometry,Mesh,PlaneGeometry,ShaderMaterial} from 'three'
import {Grid,clamp,direction,distance,forward,hash,project,random} from './math.js'
import {levelOf} from './elevation.js'
import {seasonDay} from './season.js'
import {playing} from './sights.js'

// Steam over the subway. The map knows where trains run underground; wherever
// a tunnel follows a street, sidewalk gratings and manholes are set above it.
// The lines are real. The exact spots are not: no map records those.
const quiet=/^(motorway|ramp|trunk|service|track)$/
export function vents(world,blocked){
  const out=[],placed=new Grid(40)
  for(const [a,b] of world.subways||[]){
    const len=distance(a,b),yaw=direction(a,b)
    for(let t=Math.min(2,len/2);t<len&&out.length<1200;t+=5){
      const p=forward(a,yaw,t)
      let foot=null
      for(const s of world.streets.near(p,15)){
        if(s.width<5||s.gravel||s.bridge||s.graded||quiet.test(s.kind||'')||Math.abs(Math.sin(s.yaw-yaw))>.4)continue
        const hit=project(p,s.a,s.b)
        if(hit.d<s.width/2+5&&(!foot||hit.d<foot.d))foot={...hit,road:s}
      }
      if(!foot)continue
      const s=foot.road,along=foot.t*s.len
      // Corners belong to crosswalks and stop lines.
      if(along<(s.a.links.length>2?s.a.radius+4:1)||s.len-along<(s.b.links.length>2?s.b.radius+4:1))continue
      const r=random('vent'+Math.round(foot.x/4)+','+Math.round(foot.z/4)),gap=13+r()*13
      if([...placed.near(foot,40)].some(v=>distance(v,foot)<gap))continue
      const grate=s.sidewalk&&r()<.6,side=r()<.5?-1:1
      const at=forward(s.a,s.yaw,along,side*(grate?s.width/2+1.02:s.width*.243))
      if(blocked(world,at,grate?.55:.4))continue
      if(world.props.some(o=>Math.abs(o.x-at.x)<1.7&&Math.abs(o.z-at.z)<1.7))continue
      const vent={type:'vent',...at,yaw:s.yaw,grate,power:r.range(.62,1)}
      placed.add(foot);out.push(vent)
    }
  }
  return out
}

// How thick the steam looks. A faint wisp in warm weather, plain to see near
// freezing, and never enough to hide the street.
export function steamAmount(conditions,day=null){
  const {temp,depth=0,flakes=0}=conditions
  const cold=Number.isFinite(temp)?clamp((20-temp)/20):depth>0||flakes>0?1:day===null?.5:.5+.4*Math.cos((day-45)/365*2*Math.PI)
  return .3+.4*cold
}

// Most vents are quiet at any time: about one in eight steams in summer, one in three in a freeze.
export const steaming=(v,amount,time)=>v.jet?playing(v.jet,time):v.power>=.6&&v.always||hash(v.x+','+v.z)%997/997<amount*.5-.03
const most=14,puffs=16,range=150
export class Steam{
  constructor(scene,shared){
    const quad=new PlaneGeometry(1,1),geo=this.geo=new InstancedBufferGeometry()
    geo.index=quad.index
    geo.setAttribute('position',quad.attributes.position)
    const n=most*puffs
    this.vent=new InstancedBufferAttribute(new Float32Array(n*4),4)
    this.puff=new InstancedBufferAttribute(new Float32Array(n*4),4)
    geo.setAttribute('vent',this.vent);geo.setAttribute('puff',this.puff)
    this.own={clock:{value:0},amount:{value:1},reach:{value:range}}
    this.mesh=new Mesh(geo,new ShaderMaterial({uniforms:{...shared,...this.own},transparent:true,depthWrite:false,
      vertexShader:`attribute vec4 vent,puff;
      uniform float clock,reach;uniform vec2 gust;uniform mat4 shadeMatrix;
      varying vec2 st;varying vec3 pos,sunAt;varying float fade,seed,floorY;
      float chance(float n){return fract(sin(n*12.9898)*43758.5453);}
      void main(){
        // Springs and geysers are seen from far away, and a geyser is quick.
        bool wide=puff.w<0.;float spread=abs(puff.w);
        float life=(4.4+puff.y*2.6)*(spread>5.?.55:1.),turn=clock/life+puff.x,age=fract(turn);
        seed=chance(floor(turn)*.37+puff.y*91.7);
        vec3 c=vent.xyz;
        // A grating breathes along its length, a manhole from its middle.
        c.xz+=vec2(sin(vent.w),cos(vent.w))*spread*(seed-.5)*(spread>5.?.1:1.);
        float power=puff.z;
        c.y+=power*(.15+3.7*pow(age,.8));
        vec2 blow=gust*min(1.,4.5/max(.01,length(gust)));
        c.xz+=blow*.27*life*age*age;
        c.xz+=vec2(sin(clock*.71+seed*40.+age*4.),cos(clock*.57+seed*27.+age*5.))*.34*age;
        float size=mix(.45,2.1+seed,pow(age,.7))*(.6+.4*power);
        float a=seed*6.283+age*(seed-.5)*2.4;
        vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*size;
        vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
        pos=c+right*q.x+up*q.y;
        st=position.xy;floorY=vent.y;
        vec4 view=viewMatrix*vec4(pos,1.);
        float d=distance(cameraPosition.xz,vent.xz);
        fade=smoothstep(0.,.07,age)*pow(1.-age,1.15)*power*(1.-smoothstep(wide?1200.:reach*.72,wide?1600.:reach,d))*smoothstep(.35,2.6,-view.z);
        sunAt=(shadeMatrix*vec4(c,1.)).xyz*.5+.5;
        gl_Position=projectionMatrix*view;
      }`,
      // The shadow map is read here and not above: a vertex shader that reads one does not
      // compile in Direct3D, and Chrome on Windows then loses the whole picture.
      fragmentShader:`uniform sampler2D grain,lights;uniform vec2 center;uniform float shadowStep;uniform highp sampler2DShadow shadowTex;
      uniform float amount,daylight,dusk,cloud,fog,mist,golden,sunGate,sunlit;uniform vec3 horizon,lightDir;
      varying vec2 st;varying vec3 pos,sunAt;varying float fade,seed,floorY;
      void main(){
        // One value for the whole puff, from its middle.
        float shade=1.;
        if(shadowStep>0.&&max(abs(sunAt.x-.5),abs(sunAt.y-.5))<.49)shade=textureLod(shadowTex,sunAt,0.);
        float body=1.-smoothstep(.08,.5,length(st));
        vec2 at=st*.19+vec2(seed*7.3,seed*3.1);
        float n=texture2D(grain,at).a*.62+texture2D(grain,at*2.7+.31).g*.38;
        float a=body*smoothstep(.1,.72,n+body*.42)*min(.78,fade*amount*.8)*smoothstep(-.02,.42,pos.y-floorY);
        if(a<.004)discard;
        vec3 ambient=mix(vec3(.2,.225,.29),vec3(.6,.635,.69),daylight)+dusk*vec3(.067,.043,.053);
        vec3 key=mix(vec3(.12,.135,.18),vec3(.46,.42,.34),daylight)*(1.-cloud*.66)*mix(1.,sunGate,sunlit);
        key*=mix(vec3(1.),vec3(1.32,.96,.56),golden);
        // Steam glows when the sun is behind it.
        vec3 ray=normalize(pos-cameraPosition);
        key*=.72+1.1*pow(max(0.,dot(ray,lightDir)),4.);
        vec2 uv=(pos.xz-center)/128.+.5;
        float area=1.-smoothstep(.39,.49,max(abs(uv.x-.5),abs(uv.y-.5)));
        vec3 lamps=texture2D(lights,uv).rgb*area*(.05+.85*(1.-daylight))*(1.-smoothstep(3.,9.,pos.y-floorY));
        vec3 color=ambient+key*shade+min(lamps,vec3(.34));
        color*=.86+.2*n;
        float d=distance(pos,cameraPosition);
        color=mix(color,horizon,max(1.-exp(-fog*max(0.,d-12.)),smoothstep(mist*.62,mist,d)));
        gl_FragColor=vec4(color,a);
      }`}))
    this.mesh.frustumCulled=false
    this.mesh.visible=false
    scene.add(this.mesh)
  }
  update(game,focus,full,still){
    const {world}=game,list=world.vents
    this.mesh.visible=!!list?.length
    if(!list?.length)return
    const amount=this.own.amount.value=steamAmount(game.conditions,seasonDay(game.ms,game.zoneOffset))
    const jets=list.filter(v=>v.jet&&playing(v.jet,game.time)).length
    if(this.jets!==jets||this.world!==world||this.full!==full||distance(this.last,focus)>7){
      this.jets=jets;this.world=world;this.full=full;this.last={x:focus.x,z:focus.z}
      const near=list.filter(v=>steaming(v,amount,game.time)).map(v=>[distance(v,focus),v]).filter(x=>x[0]<(x[1].always?1600:range+8)).sort((a,b)=>a[0]-b[0])
      // With more vents than the limit, the last ones fade out instead of popping.
      this.own.reach.value=Math.min(range,near.filter(x=>!x[1].always)[most]?.[0]-7||range)
      const each=full?puffs:puffs/2
      let i=0
      for(const [,v] of near.slice(0,most)){
        const y=levelOf(world,v)+(v.grate?.13:.04),key=hash(v.x+','+v.z)%997/997
        for(let k=0;k<each;k++){
          this.vent.setXYZW(i,v.x,y,v.z,v.yaw)
          this.puff.setXYZW(i,(k+key)/each,((k*.618+key)%1),v.power,v.jet?-6:v.always?-2.5:v.grate?2.5:.35);i++
        }
      }
      this.geo.instanceCount=i
      this.vent.needsUpdate=this.puff.needsUpdate=true
    }
    this.mesh.visible=this.geo.instanceCount>0
    this.own.clock.value=still?0:game.time%3600
  }
}
