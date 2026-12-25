import {BufferAttribute,BufferGeometry,IcosahedronGeometry,Mesh,ShaderMaterial} from 'three'
import {advertSheet,Ribbon} from './adverts.js'
import {clamp,distance,forward,hash,mod} from './math.js'

// Draws the screens of Times Square: one mesh, its own shader, moving
// pictures. Also the ball, and the colored light all of it throws below.
export function screenMesh(screens){
  const pos=[],st=[],dim=[],ad=[],index=[]
  const quad=(p,uv,d,a)=>{
    const n=pos.length/3
    for(let i=0;i<4;i++){pos.push(...p[i]);st.push(...uv[i]);dim.push(...d);ad.push(...a)}
    index.push(n,n+1,n+2,n,n+2,n+3)
  }
  for(const s of screens){
    const {path,y,h}=s,run=[0]
    for(let i=1;i<path.length;i++)run.push(run[i-1]+distance(path[i-1],path[i]))
    const long=run.at(-1),d=[long,h],a=[s.kind,(s.order||0)+s.seed*.9,9],shell=[-1,0,1]
    for(let i=1;i<path.length;i++){
      const p=path[i-1],q=path[i],l=distance(p,q)||1,n={x:-(q.z-p.z)/l,z:(q.x-p.x)/l},u=run[i-1]/long,v=run[i]/long,deep=.38
      const at=(o,yy,k)=>[o.x-n.x*k,yy,o.z-n.z*k]
      quad([at(p,y,0),at(q,y,0),at(q,y+h,0),at(p,y+h,0)],[[u,0],[v,0],[v,1],[u,1]],d,a)
      const flat=[[0,0],[1,0],[1,1],[0,1]]
      quad([at(p,y+h,0),at(q,y+h,0),at(q,y+h,deep),at(p,y+h,deep)],flat,d,shell)
      quad([at(p,y,deep),at(q,y,deep),at(q,y,0),at(p,y,0)],flat,d,shell)
      if(i===1)quad([at(p,y,deep),at(p,y,0),at(p,y+h,0),at(p,y+h,deep)],flat,d,shell)
      if(i===path.length-1)quad([at(q,y,0),at(q,y,deep),at(q,y+h,deep),at(q,y+h,0)],flat,d,shell)
    }
  }
  const g=new BufferGeometry()
  for(const [k,v,n] of [['position',pos,3],['st',st,2],['dim',dim,2],['ad',ad,3]])g.setAttribute(k,new BufferAttribute(new Float32Array(v),n))
  g.setIndex(index);g.computeBoundingSphere()
  return g
}
const vertex=`attribute vec2 st,dim;attribute vec3 ad;
varying vec2 uvs;varying vec3 pos;flat varying vec2 size;flat varying vec3 show;
void main(){uvs=st;pos=position;size=dim;show=ad;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`
const fragment=`uniform sampler2D art,ribbon;uniform float clock,daylight,fog,mist;uniform vec3 horizon;
varying vec2 uvs;varying vec3 pos;flat varying vec2 size;flat varying vec3 show;
float chance(float n){return fract(sin(n*12.9898+4.1)*43758.5453);}
vec3 hue(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
vec2 cell(float kind,float n,vec2 p){
  p=clamp(p,vec2(.006),vec2(.994));
  vec4 r=kind<.5?vec4(mod(n,2.)*.5,.75-floor(n*.5)*.25,.5,.25):kind<1.5?vec4(n*.25,.25,.25,.25):
    kind<2.5?vec4(n*.125,0.,.125,.25):vec4(.5+n*.0625,0.,.0625,.25);
  return r.xy+p*r.zw;
}
// Full-motion pictures without a word in them.
vec3 film(vec2 m,float seed){
  float t=clock*.55+seed;
  vec3 a=hue(chance(seed)),b=hue(chance(seed)+.38);
  float pick=chance(seed+7.);
  if(pick<.34){
    float w=sin(m.x*.42+t*1.7+sin(m.y*.5+t))+sin(m.y*.61-t*1.3+sin(m.x*.33-t*.7));
    return mix(a,b,.5+.5*sin(w*1.6))*(.55+.6*pow(.5+.5*sin(w*3.1+t),3.));
  }
  if(pick<.67){
    float s=fract((m.x+m.y)*.16-t*.42);
    return mix(a,mix(b,vec3(1.),step(.86,s)),smoothstep(.48,.5,s));
  }
  float r=length(m-size*.5);
  return mix(a*.35,b*1.2,smoothstep(.0,.9,.5+.5*cos(r*1.25-t*5.)))+vec3(1.)*exp(-r*.6)*.5;
}
vec3 frame(float n,vec2 p,float f){
  float key=show.y+n*3.7;
  if(chance(key)<.2)return film(p*size,key);
  float count=show.x>2.5?8.:4.,id=mod(floor(show.y)+n,count);
  // A slow push in keeps still pictures alive.
  vec2 q=(p-.5)/(1.+.07*f)+.5;
  vec3 c=texture2D(art,cell(show.x,id,q)).rgb;
  float sheen=exp(-pow((p.x+p.y*.3-fract(clock*.13+show.y)*2.6+.5)*7.,2.));
  return pow(c,vec3(1.55))*1.12+c*.1+sheen*.22;
}
void main(){
  float d=distance(pos,cameraPosition);
  vec3 color;
  if(show.x<0.)color=mix(vec3(.028,.031,.04),vec3(.13,.14,.155),daylight);
  else{
    vec2 p=uvs;
    if(show.x>4.5)color=texture2D(ribbon,vec2(p.x*.0625,p.y*.5)).rgb*mix(hue(clock*.07+p.x*.3),vec3(1.),.35)*1.3;
    else if(show.x>3.5){
      float u=p.x*size.x/(size.y*32.)*1.6+clock*.02;
      color=texture2D(ribbon,vec2(fract(u),.5+p.y*.5),-1.).rgb*1.25;
    }else{
      float t=clock/show.z+chance(show.y),n=floor(t),f=fract(t),cut=smoothstep(0.,.075,f),how=chance(show.y+n);
      color=frame(n,p,f);
      if(cut<1.){
        vec3 old=frame(n-1.,p,1.);
        float edge=how<.35?step(p.x,cut):how<.7?step(1.-p.y,cut):step(chance(dot(floor(p*size*1.4),vec2(1.,57.))),cut);
        color=mix(old,color,edge);
      }
    }
    // Up close a screen is rows of tiny lamps.
    vec2 g=uvs*size/.055,w=fwidth(g);
    float lamp=1.-smoothstep(.27,.5,length(fract(g)-.5));
    color*=mix(.42+1.05*lamp,1.,smoothstep(.22,.6,max(w.x,w.y)));
    vec2 rim=min(uvs,1.-uvs)*size;
    color*=smoothstep(.0,.09,min(rim.x,rim.y));
    color=color*mix(1.3,.98,daylight)+.035*daylight;
  }
  float haze=max(1.-exp(-fog*.6*max(0.,d-12.)),smoothstep(mist*.62,mist,d));
  gl_FragColor=vec4(mix(color,horizon,haze),1.);
}`

// Seconds until the new year, by the clock on the wall.
export function toMidnight(game){
  const now=game.ms+(game.zoneOffset||0),date=new Date(now)
  return (Date.UTC(date.getUTCFullYear()+1,0,1)-now)/1000
}
// The ball comes down its mast in the last sixty seconds of the year, then
// rests at the foot of it for the first hour.
export function ballHeight(game,mast){
  const left=toMidnight(game),low=mast.base+4.5,high=mast.top+1.4
  if(left<=60)return low+(high-low)*left/60
  const date=new Date(game.ms+(game.zoneOffset||0))
  return date.getUTCMonth()===0&&date.getUTCDate()===1&&date.getUTCHours()===0?low:high
}
const palette=['#ff3b5c','#3d8bff','#ffd05a','#b44dff','#2fe0c8','#ff7a2e','#f4f7ff','#ff4fc0']
export class Spectaculars{
  constructor(scene,shared){
    this.scene=scene;this.shared=shared
  }
  build(square){
    if(!this.own){
      this.ribbon=new Ribbon()
      this.own={art:{value:advertSheet()},ribbon:{value:this.ribbon.texture},clock:{value:0}}
      const uniforms={...this.shared,...this.own}
      this.screens=new Mesh(new BufferGeometry(),new ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment}))
      this.ball=new Mesh(new IcosahedronGeometry(2.7,3),new ShaderMaterial({uniforms,flatShading:true,
        vertexShader:'varying vec3 local,pos;void main(){local=position;vec4 p=modelMatrix*vec4(position,1.);pos=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
        fragmentShader:`uniform float clock,daylight;varying vec3 local,pos;
        void main(){
          vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
          float id=fract(sin(dot(floor(n*9.),vec3(12.9,78.2,37.7)))*43758.5);
          vec3 c=.5+.5*cos(6.2832*(id*.35+clock*.09+local.y*.12+vec3(0.,.33,.67)));
          float spark=pow(.5+.5*sin(clock*(2.+id*5.)+id*40.),9.);
          gl_FragColor=vec4(c*mix(1.15,.85,daylight)+spark*.9+.12,1.);
        }`}))
      this.screens.frustumCulled=false
    }
    this.screens.geometry.dispose()
    this.screens.geometry=screenMesh(square.screens)
    this.scene.add(this.screens,this.ball)
    // Where the light lands: both sides of the avenue, all the way along.
    this.spots=[]
    for(const line of square.lines)for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],l=distance(a,b),yaw=Math.atan2(b.x-a.x,b.z-a.z)
      for(let t=7;t<l;t+=15)for(const side of [-1,1]){const p=forward(a,yaw,t,side*10);if(!this.spots.some(o=>distance(o,p)<10))this.spots.push({...p,key:hash(p.x+','+p.z)%997})}
    }
  }
  update(game,still=false){
    const {world,focus}=game,square=world.timesSquare
    if(this.square!==square){
      this.square=square
      if(this.screens)this.scene.remove(this.screens,this.ball)
      if(square)this.build(square)
    }
    if(!square)return
    const clock=still?6:game.time%7200,d=distance(focus,square.centre)
    this.own.clock.value=clock
    const now=new Date(game.ms+(game.zoneOffset||0)),left=toMidnight(game),h=now.getUTCHours()
    const time=(h%12||12)+':'+String(now.getUTCMinutes()).padStart(2,'0')+(h<12?' AM':' PM'),days=Math.ceil(left/86400)
    const next=now.getUTCFullYear()+(now.getUTCMonth()>5?1:0)
    const news=left<=60?'HAPPY NEW YEAR   '.repeat(3):days<=31?days+(days===1?' DAY':' DAYS')+' TO NEW YEAR’S EVE MIDNIGHT':'WELCOME TO TIMES SQUARE'
    this.ribbon.write('NEW YORK '+time+'   ★   '+news+'   ★   THE CITY NEVER SLEEPS',String(next))
    this.ball.position.set(square.mast.x,ballHeight(game,square.mast),square.mast.z)
    this.ball.rotation.y=still?0:clock*.25
    this.screens.visible=this.ball.visible=d<1500
    if(d>420)return
    const pools=game.effects?.pools
    if(pools)for(const s of this.spots){
      if(Math.abs(s.x-focus.x)>74||Math.abs(s.z-focus.z)>74)continue
      // Two colors at a time, each fading out as the next comes up.
      const t=clock/4.6+s.key*.37,k=Math.floor(t),f=clamp((t-k)*2.4-.7)
      for(const [n,amount] of [[k,1-f],[k+1,f]])if(amount>.03)pools.push({x:s.x,z:s.z,r:19,color:palette[mod(hash(s.key+':'+n),palette.length)],amount:amount*.95})
    }
  }
}
