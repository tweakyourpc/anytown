import {BufferAttribute,BufferGeometry,IcosahedronGeometry,Mesh,ShaderMaterial} from 'three'
import {CountdownBoard,advertSheet,heroSheet,Ribbon} from './adverts.js'
import {loadBroadway,nowPlaying,snapshot} from './broadway.js'
import {Headlines} from './news.js'
import {newYear} from './new-year.js'
/* global __HEROES__ */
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
    const long=run.at(-1),d=[long,h],a=[s.kind,(s.order||0)+s.seed*.9,s.clock?-9:9],shell=[-1,0,1]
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
const fragment=`uniform sampler2D art,ribbon,heroes,board;uniform float ready,counting,takeover,clock,daylight,fog,mist,reel,crawl;uniform vec3 horizon;
varying vec2 uvs;varying vec3 pos;flat varying vec2 size;flat varying vec3 show;
float chance(float n){return fract(sin(n*12.9898+4.1)*43758.5453);}
vec3 hue(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
vec2 cell(float kind,float n,vec2 p){
  p=clamp(p,vec2(.006),vec2(.994));
  vec4 r=kind<.5?vec4(mod(n,2.)*.5,.875-floor(n*.5)*.125,.5,.125):kind<1.5?vec4(mod(n,4.)*.25,.625-floor(n*.25)*.125,.25,.125):
    kind<2.5?vec4(n*.125,.375,.125,.125):vec4(mod(n,16.)*.0625,.25-floor(n*.0625)*.125,.0625,.125);
  return r.xy+p*r.zw;
}
// Eleven 2:1 pictures and, in the last place, four tall ones. A wide screen
// shows two side by side and a square one shows two stacked.
vec3 hero(float n,vec2 p,float f){
  vec4 r;float id=floor(show.y)+n*7.;vec2 gx=dFdx(p),gy=dFdy(p);
  if(show.x>2.5){id=mod(floor(show.y)*3.+n,4.);r=vec4(.75+id*.0625,0.,.0625,1./3.);}
  else{
    if(show.x<.5){float i=floor(p.x*2.);id+=i*5.;p.x=p.x*2.-i;gx.x*=2.;gy.x*=2.;}
    else if(show.x>1.5){float i=floor(p.y*2.);id+=i*5.;p.y=p.y*2.-i;gx.y*=2.;gy.y*=2.;}
    id=mod(id,11.);r=vec4(mod(id,4.)*.25,1.-(floor(id*.25)+1.)/3.,.25,1./3.);
  }
  p=clamp((p-.5)/(1.+.05*f)+.5,vec2(.006),vec2(.994));
  vec3 c=textureGrad(heroes,r.xy+p*r.zw,gx*r.zw,gy*r.zw).rgb;
  // Bright pages stay readable and dark ones keep their glow.
  float light=dot(c,vec3(.3,.6,.1));
  return pow(c,vec3(1.12))*mix(1.25,.7,smoothstep(.15,.8,light));
}
// Counting down the year, and the party after it.
vec3 eve(vec2 p){
  vec2 gx=dFdx(p),gy=dFdy(p);
  if(show.x<.5){p.x=p.x*2.-floor(p.x*2.);gx.x*=2.;gy.x*=2.;}
  vec4 r=show.x>2.5&&show.x<3.5?vec4(.5,0.,.25,.5):show.x>1.5&&show.x<2.5?vec4(0.,0.,.5,.5):vec4(0.,.5,1.,.5);
  vec3 c=textureGrad(board,r.xy+clamp(p,vec2(.004),vec2(.996))*r.zw,gx*r.zw,gy*r.zw).rgb;
  return pow(c,vec3(1.35))*1.15+c*.08;
}
vec3 frame(float n,vec2 p,float f){
  float key=show.y+n*3.7;
  if(chance(key)<ready*(show.x<.5?.35:show.x<1.5?.42:show.x<2.5?.35:.12))return hero(n,p,f);
  float count=show.x<.5?4.:show.x<1.5?7.:show.x<2.5?8.:48.,id=mod(floor(show.y)+n,count);
  // A slow push in keeps still pictures alive.
  vec2 q=(p-.5)/(1.+.07*f)+.5;
  vec3 c=texture2D(art,cell(show.x,id,q)).rgb;
  float sheen=exp(-pow((p.x+p.y*.3-fract(clock*.13+show.y)*2.6+.5)*7.,2.));
  return pow(c,vec3(1.55))*1.12+c*.1+sheen*.22;
}
void main(){
  float d=distance(pos,cameraPosition);
  vec3 color;
  // Moving type lies on seven rows of the ribbon, read end to end.
  float px=uvs.x*size.x/size.y*76.,dx=dFdx(px)/4096.,dy=dFdy(px)/4096.;
  vec2 across=vec2(dx,dFdx(uvs.y)*.125),up=vec2(dy,dFdy(uvs.y)*.125);
  if(show.x<0.)color=mix(vec3(.028,.031,.04),vec3(.13,.14,.155),daylight);
  else{
    vec2 p=uvs;
    bool poster=show.x<3.5||show.x>5.5;
    if(poster&&(show.z<0.&&counting>.5||chance(show.y+floor(clock/9.+chance(show.y))*5.3)<takeover))color=eve(p);
    else if(show.x>5.5){
      vec3 c=texture2D(art,cell(1.,7.,p)).rgb;
      color=pow(c,vec3(1.5))*1.12+c*.1+exp(-pow((p.x+p.y*.3-fract(clock*.11)*2.6+.5)*7.,2.))*.2;
    }else if(show.x>4.5)color=texture2D(ribbon,vec2(p.x*.03125,p.y*.125)).rgb*mix(hue(clock*.07+p.x*.3),vec3(1.),.35)*1.3;
    else if(show.x>3.5){
      float at=mod(px+crawl+floor(show.y)*1700.,reel),row=floor(at/4096.);
      color=textureGrad(ribbon,vec2(at/4096.-row,1.-(row+1.-p.y)*.125),across*.7,up*.7).rgb*1.25;
    }else{
      // A screen cuts from one picture to the next. Fades and wipes between
      // busy pictures look like two of them burned into the same panel.
      float t=clock/abs(show.z)+chance(show.y);
      color=frame(floor(t),uvs,fract(t));
    }
    // Up close a screen is rows of tiny lamps. They fade out well before they
    // get small enough to shimmer.
    vec2 g=uvs*size/.055,w=fwidth(g);
    float lamp=1.-smoothstep(.27,.5,length(fract(g)-.5));
    color*=mix(.42+1.05*lamp,1.,smoothstep(.1,.24,max(w.x,w.y)));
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
// The number under the ball turns over as the ball lands, not before.
export const signYear=game=>String(new Date(game.ms+(game.zoneOffset||0)).getUTCFullYear())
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
  constructor(scene,shared,{news=new Headlines(),shows=loadBroadway,scale=()=>1}={}){
    Object.assign(this,{scene,shared,news,loadShows:shows,scale,shows:nowPlaying(snapshot)})
  }
  build(square){
    if(!this.own){
      this.ribbon=new Ribbon()
      this.own={art:{value:advertSheet(this.shows,this.scale())},ribbon:{value:this.ribbon.texture},clock:{value:0},reel:{value:4096},crawl:{value:0},heroes:{value:null},ready:{value:0},board:{value:null},counting:{value:0},takeover:{value:0}}
      this.hang()
      this.loadShows().then(list=>this.bill(nowPlaying(list)))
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
  // The pictures of the other projects come packed in the page.
  async hang(){
    if(typeof __HEROES__==='undefined'||typeof Image==='undefined')return
    try{
      const image=new Image();image.src='data:image/webp;base64,'+__HEROES__;await image.decode()
      const t=this.own.heroes.value=heroSheet(image,this.scale());t.needsUpdate=true
      this.own.ready.value=1
    }catch{/* The screens show everything else. */}
  }
  // New posters go up only when the shows on Broadway have changed.
  bill(shows=this.shows,redraw=false){
    if(!redraw&&(shows.length<8||JSON.stringify(shows)===JSON.stringify(this.shows)))return
    this.shows=shows
    if(!this.own)return
    const old=this.own.art.value
    this.own.art.value=advertSheet(shows,this.scale());old.dispose()
  }
  // A few signs count down the last week. In the final minute every sign does,
  // and for an hour after midnight many of them wish you a happy new year.
  eve(game,d){
    const e=newYear(game),on=e.counting||e.party
    this.own.counting.value=Number(on)
    this.own.takeover.value=e.final||e.since<75?1:e.since<900?.5:e.party?.25:e.left<3600?.2:0
    if(!on||d>1500)return
    this.board??=new CountdownBoard(this.scale())
    this.board.draw(e);this.own.board.value=this.board.texture
  }
  update(game,still=false){
    const {world,focus}=game,square=world.timesSquare
    if(this.square!==square){
      this.square=square
      if(this.screens)this.scene.remove(this.screens,this.ball)
      if(square)this.build(square)
      else if(this.own)for(const k of ['art','heroes'])this.own[k].value?.dispose()
    }
    if(!square)return
    const clock=still?6:game.time%7200,d=distance(focus,square.centre)
    this.own.clock.value=clock
    const now=new Date(game.ms+(game.zoneOffset||0)),left=toMidnight(game),h=now.getUTCHours()
    const time=(h%12||12)+':'+String(now.getUTCMinutes()).padStart(2,'0')+(h<12?' AM':' PM'),days=Math.ceil(left/86400)
    const news=left<=60?'THE BALL IS DROPPING   '.repeat(3):left<3600?Math.ceil(left/60)+(left>60?' MINUTES':' MINUTE')+' TO THE BALL DROP':days<=31?days+(days===1?' DAY':' DAYS')+' TO THE BALL DROP':newYear(game).party?'HAPPY NEW YEAR '+now.getUTCFullYear():'WELCOME TO TIMES SQUARE'
    this.eve(game,d)
    const {list,source}=this.news,parts=[{text:'NEW YORK '+time,color:'#fff',width:500},{text:'★',color:'#ff4a4a'},{text:news}]
    if(d<700)this.news.refresh()
    if(list.length&&left>60)for(let i=0;i<list.length;i++){
      if(i%5===0)parts.push({text:'★',color:'#ff4a4a'},{text:source.name.toUpperCase()+':',color:'#fff'})
      else parts.push({text:'•',color:'#ff4a4a'})
      parts.push({text:list[i]})
    }
    parts.push({text:'★',color:'#ff4a4a'},{text:'ANYTOWN, USA'},{text:'★',color:'#ff4a4a'})
    this.ribbon.write(parts,signYear(game))
    this.own.reel.value=this.ribbon.long
    // With reduced motion the news changes a line at a time.
    this.crawl=((this.crawl||0)+clamp(game.time-(this.time??game.time),0,.25)*95)%this.ribbon.long
    this.time=game.time
    this.own.crawl.value=still?Math.floor(game.time/6)*420%this.ribbon.long:this.crawl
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
