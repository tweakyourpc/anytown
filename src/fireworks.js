import {AdditiveBlending,DoubleSide,InstancedBufferAttribute,InstancedBufferGeometry,Mesh,PlaneGeometry,ShaderMaterial,Vector4} from 'three'
import {clamp,distance,random} from './math.js'
import {levelOf} from './elevation.js'
import {encore,newYear} from './new-year.js'

// Midnight over Times Square: five minutes of shells above One Times Square,
// and a storm of confetti. Every spark is worked out on the graphics card from
// the time since midnight, so the show is the same each year and can be paused.
const slots=30,sparks=320,life=4.6,rise=1.05
export const colors=[[1,.06,.1],[.1,.3,1],[1,.62,.14],[.5,.1,1],[.06,1,.4],[1,.25,.03],[.9,.95,1],[1,.1,.5]]
// Kinds: 0 a round burst, 1 a ring, 2 a gold willow, 3 a crackling burst.
export function program(calm=false){
  const r=random('new year'),list=[]
  for(let t=.1;t<encore;){
    const open=t<24,finale=t>encore-42,volley=calm?1:open?r.int(2,3):finale?r.int(3,5):r()<.3?2:1
    for(let i=0;i<volley;i++){
      const plaza=r()<.24,roll=r(),kind=roll<.5?0:roll<.64?1:roll<.8?2:3,c=kind===2?colors[2]:r.pick(colors)
      list.push({at:t+i*.16,x:r.range(-46,46),z:r.range(-34,34),y:plaza?r.range(150,205):r.range(172,248),plaza,kind,color:c,power:r.range(.8,1.25),seed:r()*50})
    }
    t+=calm?3.4:open?r.range(.5,.8):finale?r.range(.5,.75):r.range(.9,1.6)
  }
  return list
}
export const aloft=(list,t)=>list.filter(s=>t>=s.at&&t<s.at+rise+life).slice(-slots)

export class Fireworks{
  constructor(scene,shared,sound=null){Object.assign(this,{scene,shared,sound})}
  build(){
    const quad=new PlaneGeometry(1,1),r=random('sparks'),dirs=[],tags=[]
    const instanced=(n,attrs)=>{const g=new InstancedBufferGeometry();g.index=quad.index;g.setAttribute('position',quad.attributes.position);for(const k in attrs)g.setAttribute(k,new InstancedBufferAttribute(new Float32Array(attrs[k]),4));g.instanceCount=n;return g}
    for(let s=0;s<slots;s++)for(let i=0;i<sparks;i++){
      const y=1-2*(i+.5)/sparks,a=i*2.39996,k=Math.sqrt(1-y*y)
      dirs.push(Math.cos(a)*k,y,Math.sin(a)*k,s);tags.push(r(),r(),r(),i/sparks)
    }
    this.own={shell:{value:Array.from({length:slots},()=>new Vector4(0,0,0,-1))},tone:{value:Array.from({length:slots},()=>new Vector4())},more:{value:Array.from({length:slots},()=>new Vector4())}}
    this.mesh=new Mesh(instanced(slots*sparks,{dir:dirs,tag:tags}),new ShaderMaterial({uniforms:{...this.shared,...this.own},transparent:true,depthWrite:false,blending:AdditiveBlending,side:DoubleSide,
      vertexShader:`attribute vec4 dir,tag;uniform vec4 shell[${slots}],tone[${slots}],more[${slots}];
      varying vec2 st;varying vec3 tint;
      vec3 way(float kind,float seed){
        vec3 d=dir.xyz;
        if(kind>.5&&kind<1.5){float a=tag.w*6.2832;d=vec3(cos(a),sin(a)*sin(seed),sin(a)*cos(seed));}
        return d*(.86+.14*tag.x);
      }
      vec3 place(vec3 o,vec3 d,float b,float kind,float power){
        float drag=kind>1.5&&kind<2.5?1.15:1.75,speed=(kind>1.5&&kind<2.5?48.:78.)*power;
        vec3 p=o+d*speed*(1.-exp(-drag*b))/drag;
        p.y-=(kind>1.5&&kind<2.5?4.2:2.3)*b*b;
        return p;
      }
      void main(){
        int s=int(dir.w+.5);vec4 at=shell[s];float age=at.w,kind=tone[s].w,power=more[s].x,seed=more[s].y,b=age-${rise.toFixed(2)};
        st=position.xy*2.;tint=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);
        if(age<0.)return;
        vec3 p,q;float glow;
        if(b<0.){
          // The shell climbing, with a short tail.
          if(tag.w>.05)return;
          float k=age/${rise.toFixed(2)},t=k-tag.w*2.2;
          if(t<0.)return;
          float up=1.-(1.-t)*(1.-t),back=1.-(1.-t+.03)*(1.-t+.03);
          p=at.xyz-vec3(0.,(1.-up)*95.,0.);q=at.xyz-vec3(0.,(1.-back)*95.,0.);
          tint=vec3(1.,.72,.4);glow=.55*(1.-tag.w*20.);
        }else{
          float span=kind>1.5&&kind<2.5?4.2:2.5+tag.y*.8;
          if(b>span)return;
          if(kind>.5&&kind<1.5&&tag.x>.35)return;
          vec3 d=way(kind,seed);
          p=place(at.xyz,d,b,kind,power);q=place(at.xyz,d,max(0.,b-(kind>1.5&&kind<2.5?.22:.085)),kind,power);
          float k=b/span;glow=pow(1.-k,1.1)*(1.+2.*exp(-b*6.));
          vec3 c=tone[s].rgb;
          // Bursts open white and settle into their color.
          tint=mix(c,vec3(1.,.96,.88),exp(-b*6.)*.7);
          if(kind>2.5)glow*=k<.42?1.:step(.55,fract(sin(tag.x*91.7+floor(b*17.)*tag.z*13.)*437.5))*2.2;
          else if(kind<.5&&tag.z>.72)tint=mix(tint,c.gbr,smoothstep(.15,.4,k));
        }
        vec4 a=projectionMatrix*viewMatrix*vec4(p,1.),z=projectionMatrix*viewMatrix*vec4(q,1.);
        if(a.w<1.||z.w<1.)return;
        // A streak from where the spark was to where it is, never thinner than a pixel or two.
        float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
        vec2 m=a.xy/a.w,n=z.xy/z.w,l=(m-n)*vec2(aspect,1.);float len=length(l);vec2 u=len>1e-5?l/len:vec2(0.,1.),v=vec2(-u.y,u.x);
        float wide=max(.0085,1.05/a.w*projectionMatrix[1][1])*(b<0.?1.5:1.);
        vec2 o=mix(n,m,position.y+.5)*vec2(aspect,1.)+u*position.y*wide+v*position.x*wide;
        gl_Position=vec4(o/vec2(aspect,1.)*a.w,a.z,a.w);
        tint*=glow*3.4;
      }`,
      fragmentShader:`varying vec2 st;varying vec3 tint;
      void main(){float a=exp(-st.x*st.x*4.)*(1.-smoothstep(.55,1.,abs(st.y)))*(.35+.65*(st.y*.5+.5));gl_FragColor=vec4(tint*a,a);}`}))
    // Paper: some in the air around you, some already on the ground.
    const pieces=5200,seat=[],spin=[],c=random('confetti')
    for(let i=0;i<pieces;i++){seat.push(c(),c(),c(),c());spin.push(c(),c(),c(),c())}
    this.paper={amount:{value:0},litter:{value:0},fall:{value:0},eye:{value:new Vector4()}}
    this.confetti=new Mesh(instanced(pieces,{seat,spin}),new ShaderMaterial({uniforms:{...this.shared,...this.paper},side:DoubleSide,
      vertexShader:`attribute vec4 seat,spin;uniform float amount,litter,fall;uniform vec4 eye;varying vec3 tint;
      void main(){
        gl_Position=vec4(2.,2.,2.,1.);tint=vec3(0.);
        bool down=spin.w<.3;
        if((down?litter:amount)<=seat.w)return;
        const float box=58.;const float tall=42.;
        float t=fall*(.75+spin.x*.6);
        vec3 c=vec3(seat.x*box,down?.135+seat.y*.012:tall-mod(seat.y*tall+t*1.5,tall),seat.z*box);
        if(!down)c.xz+=vec2(sin(t*.9+seat.w*40.),cos(t*.7+seat.x*40.))*1.3+t*.35;
        c.xz=eye.xz+mod(c.xz-eye.xz,vec2(box))-box*.5;c.y+=eye.w;
        float a=down?spin.y*6.28:t*(2.+spin.y*3.)+spin.z*6.28,b=down?1.5708:t*(1.3+spin.x*2.)+spin.y*6.28;
        vec2 size=spin.z<.12?vec2(.05,.42):vec2(.075,.11);
        vec3 p=vec3(position.xy*size,0.);
        p=vec3(p.x,p.y*cos(b),p.y*sin(b));p=vec3(p.x*cos(a)+p.z*sin(a),p.y,p.z*cos(a)-p.x*sin(a));
        float n=fract(seat.w*7.7+spin.x);
        tint=n<.18?vec3(1.,.25,.35):n<.34?vec3(.25,.5,1.):n<.5?vec3(1.,.82,.25):n<.64?vec3(.75,.3,1.):n<.78?vec3(.2,.88,.7):vec3(.95);
        tint*=down?.42:.5+.5*abs(sin(b+a));
        gl_Position=projectionMatrix*viewMatrix*vec4(c+p,1.);
      }`,
      fragmentShader:'uniform float daylight;varying vec3 tint;void main(){gl_FragColor=vec4(tint*mix(.8,1.05,daylight),1.);}'}))
    for(const m of [this.mesh,this.confetti]){m.frustumCulled=false;m.renderOrder=6;m.visible=false;this.scene.add(m)}
  }
  // Shells over any place, for the opening. Each one has its own spot in the world.
  salute(list,t){
    if(!this.mesh)this.build()
    const up=aloft(list,t),{shell,tone,more}=this.own
    this.confetti.visible=false
    this.mesh.visible=up.length>0
    for(let i=0;i<slots;i++){
      const s=up[i]
      if(!s){shell.value[i].w=-1;continue}
      shell.value[i].set(s.x,s.y,s.z,t-s.at);tone.value[i].set(...s.color,s.kind);more.value[i].set(s.power,s.seed,0,0)
      if(!s.heard&&t-s.at>=rise){s.heard=true;this.sound?.boom(.42,.2,s.kind===3)}
    }
  }
  update(game,camera=null,reduced=false){
    const {world,focus}=game,square=world.timesSquare,{since}=newYear(game),near=square&&distance(focus,square.centre)<1500
    if(!near||since>=6*3600){if(this.mesh)this.mesh.visible=this.confetti.visible=false;return}
    if(!this.mesh)this.build()
    this.list??=program(reduced)
    const up=aloft(this.list,since),{shell,tone,more}=this.own
    this.mesh.visible=up.length>0
    const seat=s=>s.plaza?{x:square.centre.x+s.x*.7-10,z:square.centre.z+s.z*2.4}:{x:square.mast.x+s.x,z:square.mast.z+s.z}
    for(let i=0;i<slots;i++){
      const s=up[i]
      if(!s){shell.value[i].w=-1;continue}
      const p=seat(s);shell.value[i].set(p.x,s.y,p.z,since-s.at);tone.value[i].set(...s.color,s.kind);more.value[i].set(s.power,s.seed,0,0)
    }
    // Each burst lights the street and is heard a moment after it is seen.
    const pools=game.effects?.pools
    for(const s of up){
      const b=since-s.at-rise
      if(b<0)continue
      if(pools&&!reduced&&b<1.1&&square.street(focus)<90)pools.push({x:focus.x+s.x*.35,z:focus.z+s.z*.35,r:46,color:'#'+s.color.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join(''),amount:Math.exp(-b*3.2)*.42})
      if(!s.heard&&b<.6){s.heard=true;const p=seat(s),d=Math.hypot(p.x-focus.x,p.z-focus.z,s.y);this.sound?.boom(clamp(1.15-d/900),d/343,s.kind===3)}
    }
    if(!up.length&&since>encore)for(const s of this.list)s.heard=false
    const {amount,litter,fall,eye}=this.paper,plaza=clamp((52-square.street(focus))/18)
    amount.value=plaza*clamp(since/2.5)*(1-clamp((since-300)/240))
    litter.value=plaza*clamp(since/50)*(1-clamp((since-4*3600)/7200))
    fall.value=reduced?since*.35:since
    const c=camera?.pos||focus;eye.value.set(c.x,0,c.z,levelOf(world,focus))
    this.confetti.visible=amount.value>0||litter.value>0
  }
}
