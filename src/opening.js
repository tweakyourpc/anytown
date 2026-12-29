import {clamp,distance,lerp,random} from './math.js'
import {starAt,twilight} from './sky.js'
import {manual} from './climate.js'
import {colors} from './fireworks.js'
import {borders} from './plates.js'
import {places} from './places.js'
import {barTime,parts} from './score.js'

// The opening: eight chapters, all drawn live by the game on the town's own Main Street.
// score.js plays to the same bars, so every chapter starts on a beat.
export const ease=t=>clamp(t)**2*(3-2*clamp(t))
const point=(x,y,z)=>({x,y,z}),west=-Math.PI/2,hour=3600000
const mix=(a,b,t)=>point(lerp(a.x,b.x,t),lerp(a.y,b.y,t),lerp(a.z,b.z,t))
const shot=(pos,target,fov=47,more={})=>({pos,target,fov,focus:pos,hide:true,...more})
const beat=barTime/4
const parks=places.filter(p=>p.kind==='park').length
const number=n=>Math.round(n).toLocaleString('en-US')

// What each chapter says: a sentence for everybody, and one for those who want to know how.
const words={
  build:['Town',
    [0,'This town does not exist.','Not one house was downloaded. Code works out every wall, window and brick from a single word: “Anytown”.'],
    [6.6,'You just watched it being built.','Another word would give you another town.']],
  people:['People',
    [0,'Nobody here is a copy.',s=>'Person no. '+number(s.person)+' · face, build, clothes and walk all grow from that number']],
  sky:['Sky',
    [0,'The sky is the real one.','Sun, moon and stars are worked out for this spot on Earth, for tonight.'],
    [6.9,'So is the weather, if you like.','Every place opens on its own local time and live weather. Or pick your own: snow in July, midnight at noon.']],
  country:['Country',
    [0,'Then leave town.','Anytown shares its spot on the map with Mount Pleasant, Iowa. From there the real country begins.'],
    [6.2,'Go anywhere in America.','Type the name of a town and its real streets load around you, from OpenStreetMap, with real hills under them.'],
    [12,parks+' national parks. New York’s subway. Your own street.','Drive it, walk it or fly over it. Nobody checks your passport.']],
  inside:['Inside',
    [0,'Curious? Look under the hood.',s=>number(s.triangles)+' triangles in '+number(s.draws)+' draws, right now, in a browser tab'],
    [9.6,'One web page. Nothing to install.','Three.js · WebGL 2 · GLSL shaders · OpenStreetMap · Overture Maps · Mapterhorn · Wikipedia']],
  learn:['Learn',
    [0,'Come back knowing something new.','Landmarks, plaques, birds and stars tell their stories, with links to Wikipedia.'],
    [8.4,'Made for the whole family.','Explore together, at your own pace.']],
  radio:['Radio',
    [0,'And there is a radio.','Press R for real stations nearby, or Anytown’s own country, rock, jazz, folk and ragtime.']],
  arrive:['Arrive',
    [0,'Your ride is here.',''],
    [6.9,'',s=>s.clock]]
}
let from=0
export const chapters=parts.map(p=>{
  const [name,...lines]=words[p.id],c={id:p.id,name,lines,from,length:p.bars*barTime}
  from+=c.length
  return c
})
export const end=from
export const chapterAt=t=>chapters.find(c=>t<c.from+c.length)||chapters.at(-1)
export const lineAt=(c,t)=>c.lines.findLast(([at])=>t>=at)

// Where the ride ends: a free stretch of curb in front of the shops.
export function curb(game,own){
  const free=x=>!game.cars.some(c=>c!==own&&!c.ai&&Math.abs(c.z+4.1)<3&&Math.abs(c.x-x)<6.2)
  const x=[-9,-12,-6,-3,0,3,-15,-18,-21,-24,-27,-30,6].find(free)??-9
  return {car:{x,z:-4.1,yaw:west},player:{x:x+.4,z:-6.2,yaw:west-.3},heading:west-.3}
}
const mainStreet=u=>shot(point(13-12*u,5.6-3*u,4),point(-10-10*u,3,-5),49)
// Behind the title: three slow views of the town, one after the other.
export function backdrop(t){
  const i=Math.floor(t/12)%3,u=(t%12)/12
  if(i===0)return mainStreet(ease(u))
  if(i===1)return shot(point(46-26*u,13+3*u,22-6*u),point(-14,4,-10),46)
  return shot(point(-46+15*u,2.1,2.6),point(-14+8*u,5.2,-9),52)
}
// A blueprint wave draws the first view, and every new one.
export function wave(t,out){
  const at=t<12?t:t%12
  if(at>5)return out.set(0,0,0,0)
  return out.set(-6,-4,3+at*at*13,2)
}

export class Opening{
  constructor({game,view,actors,own,place,fireworks}){
    Object.assign(this,{game,view,actors,own,place,fireworks})
    this.dusk=twilight(game.ms,game.world)
    this.sky=Object.create(game)
    this.dice=random('cast')
    this.cast=[]
    this.facts={person:0,triangles:0,draws:0,clock:''}
    const r=random('welcome')
    this.shells=Array.from({length:26},(_,i)=>({at:i<3?i*.18:.7+i*.27+r()*.2,x:place.car.x-r.range(46,120),z:r.range(-70,6),y:r.range(46,82),kind:r.pick([0,0,1,2,3]),
      color:r.pick(colors),power:r.range(.34,.56),seed:r()*50}))
  }
  // Someone new for a place in the row.
  roll(i){
    const r=this.dice,n=r.int(1000,99999),row=Math.floor(i/3)
    const old=this.cast[i]
    this.cast[i]={id:'cast-'+n,number:n,x:old?.x??-16-row*2.1-(i%3)*.5,z:old?.z??(i%3-1)*1.75+(row%2?.5:0),yaw:-west,speed:1.25,stride:old?.stride??r()*3,
      scale:r.range(.92,1.09),build:r.pick([.88,1,1,1.14,1.32,1.5]),kind:'easy'}
    if(i===1)this.facts.person=n
  }
  // The car drives itself through the last two chapters and stops at the curb.
  drive(id,t){
    const {own,place:{car}}=this,run=13,stop=5.2,d=id==='radio'?run*(9.6-t)+run*stop/2:run*Math.max(0,stop-t)**2/(2*stop)
    const x=car.x+d,z=lerp(-1.9,car.z,ease(1-d/20)),bend=d>.05&&d<20?.16*Math.sin(Math.PI*(1-d/20)):0
    own.odo=(own.odo||0)+Math.max(0,own.x-x)*Number(own.x-x<3)
    Object.assign(own,{x,z,yaw:car.yaw+bend,heading:car.yaw,speed:0})
    own.braking=d>0&&id==='arrive'
  }
  settle(){
    const {own,place,game}=this
    if(own)Object.assign(own,place.car,{heading:place.car.yaw,speed:0,braking:false})
    Object.assign(game.player,place.player,{wantedYaw:place.player.yaw,speed:0,deck:0})
    // Nobody is left standing in the parking spot.
    game.cars=game.cars.filter(c=>c===own||!c.ai||distance(c,place.car)>9)
  }
  // Light and weather belong to the picture. The real clock keeps running.
  light(id,t){
    const {sky,game,dusk}=this,s=(hours,cloud=.13,wet=.5)=>{
      Object.assign(sky,{ms:dusk+hours*hour,cloud,wet,rain:0,fog:0,styleIndex:0,conditions:manual('Clear')})
    }
    if(id==='sky'){
      const keys=[[0,0],[1.5,2.3],[5,3],[6.8,18.6],[9.2,20.4],[12,23.4]],i=keys.findIndex(k=>t<k[0]),[a,b]=i<0?[keys[4],keys[5]]:[keys[i-1],keys[i]]
      s(lerp(a[1],b[1],clamp((t-a[0])/(b[0]-a[0]))),.08)
      const rain=ease((t-6.6)/.9)*(1-ease((t-8.9)/.5)),snow=ease((t-9)/.8)
      if(t>6.6)Object.assign(sky,{cloud:.1+.85*Math.max(rain,snow),rain:rain*.92,wet:Math.max(rain,.2),fog:.12*Math.max(rain,snow)})
      if(snow>0)sky.conditions={...manual('Snow'),depth:.26*snow,flakes:.94*snow}
      else if(rain>0)sky.conditions=manual('Rain')
    }else if(id==='country')s(.75,.05)
    else if(id==='people')s(17.2,.12,.1)
    else if(id==='inside')s(.15)
    else if(id==='learn')s(17.4,.16,0)
    else if(id==='radio')s(-.3,.3,.35)
    else if(id==='arrive'){
      const now=ease((t-7)/2.4)
      s(.12)
      if(now>0)Object.assign(sky,{ms:lerp(sky.ms,game.ms,now),cloud:lerp(.13,game.cloud,now),wet:lerp(.5,game.wet,now),rain:game.rain*now,fog:game.fog*now})
      if(now>.5)sky.conditions=game.conditions
    }else s(0)
  }
  camera(id,t,player){
    const {own,place:{car}}=this
    if(id==='build'){
      const u=ease(t/14.4),turn=-.35+1.5*u,far=lerp(104,30,u)
      return shot(point(-6+Math.sin(turn)*far,lerp(84,3.4,u**.8),-2+Math.cos(turn)*far*lerp(1,.16,u)),point(lerp(-6,-22,u),lerp(0,4,u),-6),47,{high:u<.6})
    }
    if(id==='people'){
      const x=this.cast[1]?.x??-16
      return shot(point(x+lerp(3.5,5.2,t/12),lerp(1.62,1.9,t/12),lerp(-1.3,1.9,ease(t/12))),point(x-1.5,1.05,.1),46)
    }
    if(id==='sky'){
      const up=ease(t/1.9)*(1-ease((t-5)/1.7)),at=point(34-t*.8,9+t*.25,9),far=60,d=(this.aim??=chart(this.dusk+2.7*hour,this.game.world).aim)
      return shot(at,mix(point(-20,8,-9),point(at.x+d[0]*far,at.y+d[1]*far,at.z+d[2]*far),up),lerp(50,57,up))
    }
    if(id==='country'){
      const u=ease(t/16.8)
      return shot(point(-8,lerp(24,330,u),lerp(60,150,u)),point(-8,0,-10),46,{high:true})
    }
    if(id==='inside'){
      const u=t/14.4
      return t<9.6?shot(point(56-118*u,lerp(9,2.6,ease(u*1.5)),lerp(5,1.4,u)),point(18-120*u,4,-6),56):
        shot(point(-46+34*(u-.66)*3,3.2,3),point(-12+30*(u-.66),5,-9),50)
    }
    if(id==='learn'){
      if(t<8.4)return shot(point(231.5+t*.52,1.7,75.5-t*.2),point(239,1.1,66),44)
      const u=(t-8.4)/6
      return shot(point(147+7*u,2.6-u*.5,56-3*u),point(168,1.5,36),48)
    }
    if(id==='radio'){
      const u=ease(t/9.6),a=lerp(-1.05,.95,u)
      return shot(point(own.x-Math.cos(a)*6.4*(a<0?1:-1)*(a<0?1:-1),lerp(1.05,1.9,u),own.z+3.2+Math.abs(Math.sin(a))*1.1),point(own.x+.2,.82,own.z),44,{focus:{x:own.x,y:0,z:own.z}})
    }
    // Arrive: the car pulls in, the sky goes off over the Rialto, and then it is your turn.
    const wide=mix(point(car.x+26,8,8),point(car.x+9.5,1.7,2.4),ease(t/4.4)),look=mix(point(car.x+4,1,-3),point(car.x-16,11.5,-10),ease((t-1.2)/3.6))
    if(t<6.4)return shot(wide,look,50,{hide:t<5.3})
    const u=ease((t-6.4)/3.1)
    return {pos:mix(wide,player.pos,u),target:mix(look,player.target,u),fov:lerp(50,player.fov,u),focus:u>.5?player.focus:wide,hide:false}
  }
  // One picture. `still` is for people who asked for less motion: every chapter becomes a single view.
  draw(id,t,player,{still=false,dt=0}={}){
    const {view,game,actors,own,sky,cast,facts}=this,draft=view.uniforms.draft.value
    draft.set(0,0,0,0)
    if(id==='build'&&!still){
      const at=Math.max(0,t-1.1)
      draft.set(-8,-6,t<1.1?0:.6+at*3.2+at**2.6*.5,1)
      if(draft.z>640)draft.w=0
    }
    if(id==='inside'&&!still&&t<9.6)draft.set(view.eye.position.x-14,-4,t<3?lerp(150,7,ease(t/3)):t<7.6?7:7+(t-7.6)**2*70,2)
    if(id==='people'){
      if(!cast.length)for(let i=0;i<9;i++)this.roll(i)
      const step=Math.floor(t/beat)
      if(step!==this.step&&!still){this.step=step;this.roll([1,3,8,0,5,2,7,4,6][step%9]);if(step%2)this.roll(1)}
      if(!still)for(const p of cast){p.x+=p.speed*dt;p.stride+=p.speed*dt*Math.PI/.564}
    }
    if(own&&(id==='radio'||id==='arrive'))this.drive(id,still?id==='radio'?6:9:t)
    this.light(id,still?id==='sky'?3.4:2:t)
    if(id==='inside'&&!still&&t>=9.6){
      const n=Math.floor((t-9.6)/(beat*2))
      sky.styleIndex=[1,2,3,0][n]||0
    }
    const camera=still&&id==='arrive'?player:this.camera(id,still?{build:12,people:3,sky:3.4,country:15,inside:8,learn:2,radio:5}[id]:t,player)
    const lane=id==='people'||id==='inside'||id==='build',eye=camera.pos
    const stage={cast:id==='people'?cast:[],lit:id==='radio'||id==='arrive'&&t<5.2?own:null,
      off:p=>p!==own&&(distance(p,eye)<(p.type?7:2.2)&&eye.y<8||(lane||id==='radio'||id==='arrive')&&Math.abs(p.z)<(id==='radio'?3.1:5.6)&&p.type&&(p.ai||lane)&&distance(p,id==='people'?cast[1]:eye)<(id==='people'?26:60))}
    actors.update(camera.hide,camera.focus,stage)
    if(id==='arrive'&&!still)this.fireworks.salute(this.shells,t-1.6)
    else if(this.fireworks.mesh)this.fireworks.mesh.visible=false
    view.render(sky,camera)
    if((this.tick=(this.tick||0)+1)%20===1)Object.assign(facts,{triangles:view.stats.triangles,draws:view.stats.draws})
    facts.clock=game.liveClock?'It is '+game.timeText+' here, the real local time.':'It is '+game.timeText+' in town.'
    return camera
  }
  // Leaves nothing of the show behind.
  strike(){
    this.view.uniforms.draft.value.set(0,0,0,0)
    if(this.fireworks.mesh)this.fireworks.mesh.visible=false
    this.view.dirty=true
  }
}

// ---- the map of the country ----
const rad=Math.PI/180,cone=(lat1,lat2,lat0,lon0)=>{
  const n=(Math.sin(lat1*rad)+Math.sin(lat2*rad))/2,c=Math.cos(lat1*rad)**2+2*n*Math.sin(lat1*rad),r0=Math.sqrt(c-2*n*Math.sin(lat0*rad))/n
  return (lat,lon)=>{const r=Math.sqrt(Math.max(0,c-2*n*Math.sin(lat*rad)))/n,a=n*(((lon-lon0+540)%360)-180)*rad;return [r*Math.sin(a),r*Math.cos(a)-r0]}
}
const lower=cone(29.5,45.5,38,-96),north=cone(55,65,64,-152),south=cone(8,18,20.6,-157.3)
// Alaska and Hawaii in their usual corner, Alaska smaller than it is.
export function flat(lat,lon){
  if(lat>50&&(lon<-129||lon>170)){const [x,y]=north(lat,lon);return [x*.33-.315,y*.33+.215]}
  if(lat<24&&lon<-140){const [x,y]=south(lat,lon);return [x-.165,y+.235]}
  return lower(lat,lon)
}
const onMap=p=>p.lat>18.8&&(p.lat>24.3||p.lon<-140)&&p.lon>-179&&p.lon<-66
const heart={lat:40.978,lon:-91.551}
const famous=[['Golden Gate Bridge'],['Times Square'],['Grand Canyon National Park','Grand Canyon'],['Yellowstone National Park','Yellowstone'],['Niagara Falls','',43.0811,-79.0722],['Key West harbor','Key West'],['Denali National Park','Denali'],['Mount Rushmore']]

// Eleven figures anyone can learn: right ascension, declination, and which stars to join.
const figures=[
  ['Orion',[[5.92,7.41],[5.42,6.35],[5.53,-.3],[5.6,-1.2],[5.68,-1.94],[5.24,-8.2],[5.8,-9.67]],[[0,1],[1,2],[2,3],[3,4],[2,5],[4,6],[0,4],[5,6]]],
  ['Big Dipper',[[13.79,49.31],[13.4,54.93],[12.9,55.96],[12.26,57.03],[11.9,53.69],[11.03,56.38],[11.06,61.75]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,3]]],
  ['Cassiopeia',[[.15,59.15],[.68,56.54],[.95,60.72],[1.43,60.24],[1.91,63.67]],[[0,1],[1,2],[2,3],[3,4]]],
  ['Cygnus',[[20.69,45.28],[20.37,40.26],[19.51,27.96],[20.77,33.97],[19.75,45.13]],[[0,1],[1,2],[3,1],[1,4]]],
  ['Pegasus',[[.14,29.09],[23.06,28.08],[23.08,15.21],[.22,15.18],[22.69,10.83],[21.74,9.88]],[[0,1],[1,2],[2,3],[3,0],[2,4],[4,5]]],
  ['Gemini',[[7.58,31.89],[7.76,28.03],[6.63,16.4],[6.38,22.51],[6.73,25.13],[7.34,21.98]],[[0,4],[4,3],[1,5],[5,2],[0,1]]],
  ['Taurus',[[4.6,16.51],[4.33,15.63],[4.48,19.18],[5.44,28.61],[5.63,21.14],[3.79,24.11]],[[0,1],[1,2],[0,4],[2,3],[1,5]]],
  ['Leo',[[10.14,11.97],[10.12,16.76],[10.33,19.84],[10.28,23.42],[9.76,23.77],[11.24,20.52],[11.82,14.57],[11.24,15.43]],[[0,1],[1,2],[2,3],[3,4],[2,5],[5,6],[6,7],[7,0]]],
  ['Scorpius',[[16.49,-26.43],[16.09,-19.81],[16.01,-22.62],[15.98,-26.11],[16.6,-28.22],[16.84,-34.29],[17.62,-43],[17.56,-37.1]],[[1,2],[2,3],[2,0],[0,4],[4,5],[5,6],[6,7]]],
  ['Lyra',[[18.62,38.78],[18.75,37.6],[18.83,33.36],[18.98,32.69],[18.91,36.9]],[[0,1],[1,2],[2,3],[3,4],[4,1]]],
  ['Boötes',[[14.26,19.18],[14.75,27.07],[15.26,33.31],[15.03,40.39],[14.53,38.31],[14.53,30.37]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0]]]
]
// Which figures stand high enough at this moment, and the direction that shows the most of them.
export function chart(ms,world){
  const list=figures.map(([name,stars,lines])=>{
    const dirs=stars.map(([ra,dec])=>starAt(ms,world.lat,world.lon,ra,dec)),mid=[0,1,2].map(i=>dirs.reduce((n,d)=>n+d[i],0)/dirs.length)
    return {name,dirs,lines,mid,up:Math.min(...dirs.map(d=>d[1]))}
  })
  const seen=list.filter(f=>f.up>.24&&f.mid[1]<.88)
  const score=a=>seen.reduce((n,b)=>n+Math.max(0,(a.mid[0]*b.mid[0]+a.mid[1]*b.mid[1]+a.mid[2]*b.mid[2])-.78),0)+(a.name==='Orion'||a.name==='Big Dipper'?.12:0)
  const best=[...seen].sort((a,b)=>score(b)-score(a))[0]
  // A little below the figure, so that it stands above the words.
  return {list,aim:best?[best.mid[0],best.mid[1]-.13,best.mid[2]]:[-.8,.5,-.3]}
}
// Lines and names over the real stars, seen through the same camera.
export function drawStars(canvas,t,camera,ms,world){
  const c=canvas.getContext('2d',{willReadFrequently:true}),{w,h}=fit(canvas,c),k=clamp((t-1.5)/.5)*(1-clamp((t-4.9)/.4))
  c.clearRect(0,0,w,h)
  if(k<=0||!w)return
  const sub=(a,b)=>[a.x-b.x,a.y-b.y,a.z-b.z],unit=v=>{const n=Math.hypot(...v)||1;return v.map(a=>a/n)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const ahead=unit(sub(camera.target,camera.pos)),side=unit(cross(ahead,[0,1,0])),up=cross(side,ahead),f=h/2/Math.tan(camera.fov*Math.PI/360)
  const see=d=>{const z=dot(d,ahead);return z>.12?[w/2+dot(d,side)/z*f,h/2-dot(d,up)/z*f]:null}
  c.lineCap='round';c.textAlign='center'
  for(const {name,dirs,lines,up:low} of chart(ms,world).list){
    if(low<.05)continue
    const at=dirs.map(see)
    if(at.some(p=>!p||p[0]<-w*.1||p[0]>w*1.1||p[1]<-h*.1))continue
    c.globalAlpha=k*.75;c.strokeStyle='#8fd0ff';c.lineWidth=Math.max(1.2,w/900)
    const grow=clamp((t-1.5)/1.3)*lines.length
    for(const [i,[a,b]] of lines.entries()){
      const u=clamp(grow-i)
      if(u<=0)continue
      c.beginPath();c.moveTo(...at[a]);c.lineTo(lerp(at[a][0],at[b][0],u),lerp(at[a][1],at[b][1],u));c.stroke()
    }
    c.globalAlpha=k;c.fillStyle='#fff'
    for(const [x,y] of at)for(const [size,alpha] of [[5,.1],[2.6,.25],[1,1]]){
      c.globalAlpha=k*alpha;c.beginPath();c.arc(x,y,Math.max(2.2,w/520)*size,0,7);c.fill()
    }
    c.globalAlpha=k
    const top=Math.min(...at.map(p=>p[1])),x=at.reduce((n,p)=>n+p[0],0)/at.length
    c.font=`700 ${Math.max(13,w/85)}px system-ui,sans-serif`;c.fillStyle='#ffd9a0';c.fillText(name,x,Math.max(24,top-14))
  }
  c.globalAlpha=1
}
function fit(canvas,c){
  const dpr=Math.min(1.5,window.devicePixelRatio||1),w=canvas.clientWidth,h=canvas.clientHeight
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
  c.setTransform(dpr,0,0,dpr,0,0)
  return {w,h}
}
export class CountryMap{
  constructor(canvas){
    this.canvas=canvas
    // Drawn by the processor: some graphics drivers leave a large picture like this one blank.
    this.c=canvas.getContext('2d',{willReadFrequently:true})
    const [hx,hy]=this.heart=flat(heart.lat,heart.lon),near=([x,y])=>Math.hypot(x-hx,y-hy)
    this.states=borders.filter(s=>!/Puerto|Guam|Samoa|Virgin|Mariana/.test(s.name)).map(s=>{
      const rings=s.rings.map(r=>r.map(([lon,lat])=>flat(lat,lon)))
      return {rings,d:Math.min(...rings.map(r=>near(r[Math.floor(r.length/2)])))}
    })
    this.dots=places.filter(onMap).map(p=>{const at=flat(p.lat,p.lon);return {at,d:near(at),kind:p.kind}}).sort((a,b)=>a.d-b.d)
    this.stars=famous.map(([name,label,lat,lon])=>{
      const p=lat?{lat,lon}:places.find(p=>p.name===name)
      return p&&{name:label||name,at:flat(p.lat,p.lon)}
    }).filter(Boolean)
  }
  draw(t,still){
    const {canvas,c}=this,{w,h}=fit(canvas,c)
    if(!w)return
    const tall=h>w,size=Math.min(w*(tall?1.18:1.02),h*(tall?1.2:1.08))*(1+.04*t/17),ox=tall?w/2:w*.56,oy=h*(tall?.36:.31)
    const at=([x,y])=>[ox+x*size,oy+y*size]
    c.clearRect(0,0,w,h);c.lineJoin='round';c.globalCompositeOperation='lighter'
    for(const s of this.states){
      const k=still?1:ease((t-.5-s.d*4.2)/1.1)
      if(k<=0)continue
      c.beginPath()
      for(const r of s.rings){r.forEach((p,i)=>{const [x,y]=at(p);if(i)c.lineTo(x,y);else c.moveTo(x,y)});c.closePath()}
      const flash=still?0:Math.max(0,1-Math.abs(t-1.3-s.d*4.2)*1.3)
      c.fillStyle=`rgba(40,120,190,${.13*k+.25*flash})`;c.fill()
      c.strokeStyle=`rgba(120,205,255,${.42*k+.5*flash})`;c.lineWidth=1.1;c.stroke()
    }
    const [hx,hy]=at(this.heart)
    for(const [i,p] of this.stars.entries()){
      const k=still?1:clamp((t-5.6-i*.6)/1.1)
      if(k<=0)continue
      const [x,y]=at(p.at),mx=(hx+x)/2,my=Math.min(hy,y)-Math.abs(x-hx)*.22-24
      c.beginPath();c.moveTo(hx,hy)
      for(let j=1;j<=24;j++){const u=ease(k)*j/24,v=1-u;c.lineTo(v*v*hx+2*v*u*mx+u*u*x,v*v*hy+2*v*u*my+u*u*y)}
      c.strokeStyle='rgba(255,180,90,.85)';c.lineWidth=2;c.stroke()
    }
    for(const p of this.dots){
      const k=still?1:clamp((t-3.2-p.d*5.5)/.5)
      if(k<=0)continue
      const [x,y]=at(p.at),r=(p.kind==='park'?3.4:2.4)*(1+2.2*(1-k))
      c.fillStyle=p.kind==='park'?`rgba(125,240,150,${.9*k})`:`rgba(255,196,110,${.85*k})`
      c.beginPath();c.arc(x,y,r,0,7);c.fill()
    }
    const pulse=still?.4:t*.8%1
    c.strokeStyle=`rgba(255,196,110,${1-pulse})`;c.lineWidth=2;c.beginPath();c.arc(hx,hy,5+26*pulse,0,7);c.stroke()
    c.fillStyle='#fff';c.beginPath();c.arc(hx,hy,4.5,0,7);c.fill()
    c.globalCompositeOperation='source-over';c.textAlign='center'
    const text=(label,[x,y],k,big)=>{
      const px=big?Math.max(15,w/62):Math.max(12,w/92)
      c.font=`700 ${px}px system-ui,sans-serif`;c.globalAlpha=k;c.lineWidth=4;c.strokeStyle='#06131fdd'
      const half=c.measureText(label).width/2+8,cx=clamp(x,half,w-half)
      c.strokeText(label,cx,y);c.fillStyle=big?'#ffc77d':'#fff3d6';c.fillText(label,cx,y);c.globalAlpha=1
    }
    text('Anytown',[hx,hy-15],still?1:clamp(t-.2),true)
    for(const [i,p] of this.stars.entries()){
      const k=still?1:clamp((t-6.6-i*.6)/.4),[x,y]=at(p.at)
      if(k>0&&(w>600||i<4))text(p.name,[x,y-11],k)
    }
  }
}
