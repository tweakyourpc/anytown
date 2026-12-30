import {AdditiveBlending,DoubleSide,DynamicDrawUsage,InstancedBufferAttribute,InstancedBufferGeometry,Mesh,PlaneGeometry,ShaderMaterial} from 'three'
import {clamp,distance,random} from './math.js'
import {levelOf} from './elevation.js'
import {warmth} from './climate.js'

// Lightning as it is seen: a faint leader grows down in steps, then the channel lights up from end to end and flickers
// once or twice. Thunder comes later, from the nearest piece of the channel first: five seconds for every mile.
//   forked   from the cloud to the ground, with branches and up to three strokes
//   bolt     from the top of the storm: one thick, straight stroke that glows on, the loudest of all
//   sheet    inside the cloud, only its light shows
//   crawler  along the underside of the cloud, the longest
//   heat     a storm beyond the horizon on a warm night: low, reddish and silent
const room=460,speed=343,TAU=Math.PI*2
export const lead=.11   // seconds the leader takes to come down
// Nobody sees more than three flashes in a second, the limit for people who are sensitive to flicker.
const least=1.7,most=3

export const stormy=game=>game.weather==='Tornado'?1.5:game.conditions?.storm?1:0

// The far storm of a warm, dry night: which way it stands, or null. The same for everybody there on that evening.
export function heatStorm(game,sun){
  const {world,conditions:c}=game
  if(stormy(game)||sun>-5||game.rain>.1||game.cloud>.6||game.fog>.3||!Number.isFinite(world.lat)||warmth(game)<20)return null
  // Dry western air and cool coasts seldom have it.
  const night=Math.floor((game.ms+(game.zoneOffset||0))/864e5-.5),r=random('heat'+night+','+Math.round(world.lat)+','+Math.round(world.lon/1.3)),often=world.lon>-104?.5:.12
  return r()<often*(c?.wind>14?.4:1)?{way:r()*TAU}:null
}
export function farFlash(r,focus,{way}){
  const a=way+r.range(-.22,.22),d=r.range(38000,90000),strokes=[{t:0,power:r.range(.5,1)}]
  if(r()<.6)strokes.push({t:r.range(.1,.24),power:r.range(.3,.8)})
  return {kind:'heat',wait:least+1.2-Math.log(1-r()*.97)*6,x:focus.x+Math.sin(a)*d,z:focus.z+Math.cos(a)*d,d,base:d*r.range(.035,.1),top:0,strokes,seed:0}
}
// The next flash of a storm around a spot: when, where, how strong.
export function flash(r,world,focus,strength=1){
  const wait=least-Math.log(1-r()*.98)*7/strength,ground=r()<.3,crawl=!ground&&r()<.3,single=ground&&r()<.12
  let d=380+6400*r()**1.35,a=r()*TAU
  let at={x:focus.x+Math.sin(a)*d,z:focus.z+Math.cos(a)*d},top=null
  if(ground&&world.solids){
    // The tallest thing around draws the stroke.
    for(const b of world.solids.near(at,170)){
      if(!b.points||!(b.height>(top?.height||24)))continue
      const p={x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2}
      if(distance(p,focus)>330)top={...p,height:b.height}
    }
    if(top){at={x:top.x,z:top.z};d=distance(at,focus)}
  }
  const base=r.range(780,1250),strokes=[{t:0,power:single?1.35:r.range(.8,1.15)}]
  for(let i=single?0:r.int(0,most-1);i>0;i--)strokes.push({t:strokes.at(-1).t+r.range(.075,.16),power:r.range(.35,.85)})
  return {kind:single?'bolt':ground?'forked':crawl?'crawler':'sheet',wait,x:at.x,z:at.z,d,base,top:top?.height||0,strokes,seed:r()*1e6}
}

// Pieces of the channel: [from, to, how far along 0 to 1, how bright]. A crooked line, bent again at every halving.
export function channel(plan,floor=0){
  const r=random('bolt'+plan.seed),out=[]
  const crooked=(a,b,levels,bend)=>{
    let list=[a,b]
    for(let n=0;n<levels;n++){
      const next=[list[0]]
      for(let i=1;i<list.length;i++){
        const p=list[i-1],q=list[i],k=bend*Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]),m=r.range(.38,.62)
        next.push(p.map((v,j)=>v+(q[j]-v)*m+(r()-.5)*k*(j===1?.45:1)),q)
      }
      list=next
    }
    return list
  }
  const draw=(line,s0,s1,power)=>{
    for(let i=1;i<line.length&&out.length<room;i++)out.push([line[i-1],line[i],s0+(s1-s0)*i/line.length,power*(1-.55*(power<1?i/line.length:0))])
  }
  const crawl=plan.kind==='crawler',single=plan.kind==='bolt',start=crawl?[plan.x,plan.base*.97,plan.z]:[plan.x+r.range(-320,320),plan.base,plan.z+r.range(-320,320)]
  const turn=r()*TAU,end=crawl?[plan.x+Math.sin(turn)*r.range(1200,2600),plan.base*r.range(.86,1),plan.z+Math.cos(turn)*1900]:[plan.x,floor+plan.top,plan.z]
  const main=crooked(start,end,6,single?.2:.36)
  draw(main,0,1,1)
  // Branches point the way the leader went. They light up with the first stroke only.
  const total=Math.hypot(...end.map((v,i)=>v-start[i]))
  for(let i=4;i<main.length*.86;i++){
    if(r()>(single?.06:.27))continue
    const p=main[i],s=i/main.length,long=total*(1-s)*r.range(.14,.46),a=r()*TAU,down=crawl?r.range(-.12,.05):-r.range(.45,1)
    const tip=[p[0]+Math.sin(a)*long*.75,Math.max(floor+plan.top+25,p[1]+down*long),p[2]+Math.cos(a)*long*.75]
    const limb=crooked(p,tip,4,.42),s1=Math.min(1,s+.3)
    draw(limb,s,s1,.42)
    for(const j of [5,9,12])if(r()<.5){
      const q=limb[j],l=long*.3,b=a+r.range(-1.1,1.1)
      draw(crooked(q,[q[0]+Math.sin(b)*l,q[1]+down*l*.7,q[2]+Math.cos(b)*l],3,.45),s+(s1-s)*j/16,s1,.2)
    }
  }
  return out
}
// How bright the channel is: every stroke jumps up and fades within a tenth of a second.
export function glow(plan,age,calm=false,fade=.06){
  if(age<0)return 0
  if(calm)return .3*clamp(age/.12)*Math.exp(-Math.max(0,age-.12)/.45)
  const slow=plan.kind==='bolt'?3.2:1
  return plan.strokes.reduce((s,{t,power})=>s+(age>=t?power*Math.exp(-(age-t)/fade/slow):0),0)
}
// Thunder: when each part of the channel is heard, how loud and how sharp. Far away only the low notes arrive.
export function thunder(parts,ear){
  const main=parts.filter(p=>p[3]>=.99),n=Math.min(11,main.length),list=[]
  for(let i=0;i<n;i++){
    const [x,y,z]=main[Math.floor((i+.5)*main.length/n)][0],d=Math.hypot(x-ear.x,y-(ear.y||0),z-ear.z)
    list.push({delay:d/speed,vol:clamp((700/(d+160))**.85,0,1)*.62,high:150+5200*Math.exp(-d/620),long:1.2+d/1500})
  }
  return list.sort((a,b)=>a.delay-b.delay)
}

export class Lightning{
  constructor(scene,shared,sound=null){Object.assign(this,{scene,shared,sound,clock:0,next:null,now:null})}
  build(){
    const quad=new PlaneGeometry(1,1),g=new InstancedBufferGeometry()
    g.index=quad.index;g.setAttribute('position',quad.attributes.position)
    this.parts=['from','to'].map(k=>{const a=new InstancedBufferAttribute(new Float32Array(room*4),4);a.setUsage(DynamicDrawUsage);g.setAttribute(k,a);return a})
    this.own={lit:{value:0},first:{value:0},grown:{value:0},leader:{value:0},air:{value:0}}
    this.mesh=new Mesh(g,new ShaderMaterial({uniforms:{...this.shared,...this.own},transparent:true,depthWrite:false,blending:AdditiveBlending,side:DoubleSide,
      vertexShader:`attribute vec4 from,to;uniform float lit,first,grown,leader,air;varying vec2 st;varying vec3 tint;varying float thin;
      void main(){
        st=position.xy*2.;tint=vec3(0.);thin=.1;gl_Position=vec4(2.,2.,2.,1.);
        if(from.w>grown)return;
        vec4 a=projectionMatrix*viewMatrix*vec4(from.xyz,1.),b=projectionMatrix*viewMatrix*vec4(to.xyz,1.);
        if(a.w<1.||b.w<1.)return;
        float far=.5*(a.w+b.w),power=to.w;
        float bright=power>.99?lit:first*power;
        // While the leader comes down only its newest end shows.
        bright+=leader*power*(.05+.5*smoothstep(.16,0.,grown-from.w));
        bright*=exp(-far*air)*smoothstep(0.,.13,from.w+.02);
        if(bright<.004)return;
        float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
        vec2 m=a.xy/a.w*vec2(aspect,1.),n=b.xy/b.w*vec2(aspect,1.),l=n-m;
        float len=length(l);vec2 u=len>1e-6?l/len:vec2(0.,1.),v=vec2(-u.y,u.x);
        // Core and halo in shares of the screen height, wider when it is close.
        float core=(.00125+2.6/far)*(.45+.55*power),wide=core*9.+.006;
        thin=core/wide;
        vec2 o=mix(m,n,position.y+.5)+u*position.y*core*1.6+v*position.x*2.*wide;
        vec4 mid=mix(a,b,position.y+.5);
        gl_Position=vec4(o/vec2(aspect,1.)*mid.w,min(mid.z,mid.w*.999999),mid.w);
        tint=mix(vec3(.66,.72,1.),vec3(.9,.93,1.),power)*bright;
      }`,
      fragmentShader:`varying vec2 st;varying vec3 tint;varying float thin;
      void main(){float x=abs(st.x),k=x/thin,a=exp(-k*k*.9)*5.5+exp(-x*5.)*.16*(1.-x);gl_FragColor=vec4(tint*a,1.);}`}))
    this.mesh.frustumCulled=false;this.mesh.renderOrder=6;this.mesh.visible=false
    this.scene.add(this.mesh)
  }
  // Starts one flash now. The storm calls this, and a check can.
  strike(game,plan){
    if(!this.mesh)this.build()
    this.now={plan,at:this.clock+lead,height:plan.kind==='forked'||plan.kind==='bolt'?plan.base*.45:plan.base,from:[plan.x,plan.base,plan.z]}
    if(plan.kind==='heat')return
    const floor=levelOf(game.world,plan),parts=channel(plan,floor),[from,to]=this.parts
    for(const [i,[a,b,s,power]] of parts.entries()){from.setXYZW(i,...a,s);to.setXYZW(i,...b,power)}
    // The cloud glows where the channel leaves it, or along the middle of a crawler.
    if(plan.kind!=='sheet')this.now.from=parts[plan.kind==='crawler'?32:0][0]
    from.needsUpdate=to.needsUpdate=true
    this.mesh.geometry.instanceCount=parts.length
    const ear={...game.focus,y:levelOf(game.world,game.focus)}
    const heard=thunder(parts,ear)
    this.sound?.thunder(heard,lead,plan.kind==='bolt'?1.6:plan.kind==='forked'?1:.6)
    // Once in every storm, when the sound arrives: how to tell the distance.
    if(!this.told&&heard[0].delay>4&&heard[0].delay<20)this.told={at:this.clock+lead+heard[0].delay+.6,seconds:Math.round(heard[0].delay)}
  }
  quiet(){
    if(this.mesh)this.mesh.visible=false
    this.now=null;this.shared.boltLight.value.w=this.shared.boltGlow.value.w=0
  }
  // `sun` is its height in degrees.
  update(game,dt,reduced=false,paused=false,sun=90){
    const {world,focus}=game,storm=game.transit?0:stormy(game),away=storm||game.transit?null:heatStorm(game,sun),strength=storm||(away?1:0)
    const plan=()=>away?farFlash(this.r,focus,away):flash(this.r,world,focus,strength)
    this.clock+=Math.min(dt,.1)
    if(this.world!==world||this.next&&(!strength||(this.next.kind==='heat')!==!!away)){this.world=world;this.next=this.told=null;this.quiet()}
    if(this.told?.seconds&&this.clock>=this.told.at){game.message(`The thunder came ${this.told.seconds} seconds after the flash. Five seconds are a mile, three are a kilometer.`,7);this.told={}}
    if(strength&&!paused){
      this.r??=random('storm'+Math.floor(game.ms/6e4))
      if(!this.next){this.next=plan();this.due=this.clock+Math.min(5,this.next.wait)}
      if(this.clock>=this.due){
        // Whoever moved on since then still gets no stroke next to them.
        if(!this.next.top&&this.next.kind==='sheet'||distance(this.next,focus)>300)this.strike(game,this.next)
        this.next=plan();this.due=this.clock+this.next.wait
      }
    }
    const f=this.now
    if(!f)return
    const age=this.clock-f.at,{plan:p}=f,heat=p.kind==='heat',ground=p.kind==='forked'||p.kind==='bolt',{boltLight:light,boltGlow:cloud}=this.shared
    if(age>1.5){this.quiet();return}
    const lit=glow(p,age,reduced),{lit:all,first,grown,leader,air}=this.own
    this.mesh.visible=!heat&&p.kind!=='sheet'&&age>-lead
    all.value=lit;first.value=age<0?0:reduced?lit:p.strokes[0].power*Math.exp(-age/.085)
    grown.value=reduced?1:age<0?1+age/lead:1;leader.value=age<0&&!reduced?1:0
    air.value=.00008+(game.fog||0)*.0004
    const dx=p.x-focus.x,dz=p.z-focus.z,d=Math.hypot(dx,dz),l=Math.hypot(d,f.height)
    const spread=glow(p,age,reduced,heat?.17:.1),near=heat?0:clamp(1.25-d/5200,.1,1)
    light.value.set(dx/l,Math.max(.3,f.height/l),dz/l,spread*near*(ground?1:.55))
    this.shared.boltHeat.value=heat?1:0
    const cx=f.from[0]-focus.x,cz=f.from[2]-focus.z,cl=Math.hypot(cx,f.from[1],cz)
    cloud.value.set(cx/cl,f.from[1]/cl,cz/cl,spread*(heat?.62:clamp(1.3-d/8000,.25,1)*(ground?1:1.15)))
  }
}
