import {Bone,BufferAttribute,Skeleton,SkinnedMesh,Sphere,Vector3} from 'three'
import {Batch,K,metal,surface,tint} from './mesh.js'
import {clamp,random} from './math.js'

// One draw per animated figure. Each generated part is local to one joint at bind time.
class Rig{
  constructor(){
    this.b=new Batch()
    this.joints=[]
    this.index=[]
  }
  part(parent,x,y,z,fn){
    const bone=new Bone()
    bone.position.set(x,y,z)
    if(parent)parent.add(bone)
    bone.updateWorldMatrix(true,false)
    const loc=bone.getWorldPosition(new Vector3())
    fn?.(this.b.at(loc.x,loc.y,loc.z))
    for(let i=this.index.length/4;i<this.b.pos.length/3;i++)this.index.push(this.joints.length,0,0,0)
    this.joints.push(bone)
    return bone
  }
  finish(material,pose){
    const g=this.b.geometry()
    g.setAttribute('skinIndex',new BufferAttribute(new Uint16Array(this.index),4))
    const weight=new Uint8Array(this.index.length)
    for(let k=0;k<weight.length;k+=4)weight[k]=255
    g.setAttribute('skinWeight',new BufferAttribute(weight,4,true))
    const mesh=new SkinnedMesh(g,material)
    mesh.add(this.joints[0])
    mesh.bind(new Skeleton(this.joints))
    mesh.boundingSphere=new Sphere(new Vector3(0,1,0),2.2)
    mesh.userData.pose=pose
    return mesh
  }
}

const skin=['#d39767','#d49b7a','#ae6d49','#f0bc92','#78432b','#924e31','#d9a074','#fac694']
const fabric=['#3f6167','#b74a2e','#cc9b46','#ced3bd','#4a5561','#70465a','#31594b','#823536','#252833','#9e6544','#2c536e','#7d8264']
const hair=['#38231a','#27201b','#aba08d','#1b1511','#9f552e','#725137','#bd8b56']
const cloth=c=>surface(c,K.cloth)
const buckle=metal('#bd9d5c')
const shoe='#30231d'
const cream='#eee0c3'
// Two-link leg solve. During stance the planted sole travels backward at
// walking speed. Only the returning foot rises above the contact plane.
export function gait(stride,speed,crouch=0){
  const s=clamp(speed/1.1),run=clamp((speed-1.7)/3.3)
  const t=(stride/Math.PI)%1
  const half=(.282+.122*run)*s
  const hip=Math.sqrt(.802**2-((1-2*t)*half)**2)+.104-crouch
  return {hip,leg(side){
    const stance=(Math.floor(stride/Math.PI)%2===0)===(side===1)
    const reach=half*(stance?1-2*t:2*t-1)
    const rise=stance?0:Math.sin(Math.PI*t)**2*(.071+.082*run)*s
    const down=hip-.104-rise
    const knee=Math.acos(clamp((down*down+reach*reach-.385**2-.421**2)/(2*.385*.421),-1,1))
    const thigh=-Math.atan2(reach,down)-Math.atan2(.421*Math.sin(knee),.385+.421*Math.cos(knee))
    return {thigh,knee,foot:-thigh-knee,reach}
  }}
}
export function defaultAppearance(){
  return {name:'Chris',top:'tee',glasses:'none',presentation:'male',buildG:1,skin:'#d9a074',hair:'#725137',hairStyle:'short',beard:true,beardStyle:'stubble',eye:'#2c4f7c',jacket:'#1d1f24',trousers:'#23252e'}
}
function blend(a,b,t){
  const n=c=>{const v=parseInt(c.slice(1),16);return [v>>16&255,v>>8&255,v&255]}
  const x=n(a),y=n(b)
  return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')
}
// The skull as one smooth surface: height, half width, front, back.
const skull=[[-.114,.03,.076,.02],[-.104,.053,.095,-.012],[-.074,.075,.104,-.05],[-.03,.087,.106,-.078],[.04,.0955,.1045,-.099],[.092,.0925,.096,-.099],[.124,.075,.073,-.081],[.142,.047,.044,-.052],[.151,.006,.008,-.012]]
function skin3(y,angle,full){
  let i=1
  while(i<skull.length-1&&skull[i][0]<y)i++
  const a=skull[i-1],b=skull[i],t=clamp((y-a[0])/(b[0]-a[0])),of=k=>a[k]+(b[k]-a[k])*t
  // A heavier face is wider at the cheeks and the jaw.
  const jowl=1+.17*full*Math.exp(-(((y+.06)/.045)**2))
  const mid=.012,s=Math.sin(angle),c=Math.cos(angle),bend=v=>Math.sign(v)*Math.abs(v)**.84
  return [bend(s)*of(1)*jowl,y,mid+bend(c)*(c>0?of(2)-mid:mid-of(3))*(1+(jowl-1)*.35)]
}
// A patch of that surface, lifted off it by `lift`. Hair and beards are patches, so their edges are lines and not lumps.
function patch(f,m,{from=-Math.PI,to=Math.PI,low,high,lift,cols,rows,full=0}){
  const at=(u,v)=>{
    const angle=from+(to-from)*u,lo=low(angle),hi=high(angle),y=lo+(hi-lo)*v,p=skin3(y,angle,full),h=lift(angle,v)
    if(!h)return p
    const e=.004,q=skin3(y+e,angle,full),r=skin3(y-e,angle,full),out=Math.hypot(p[0],p[2]-.012)||1
    const slope=(Math.hypot(r[0],r[2]-.012)-Math.hypot(q[0],q[2]-.012))/(2*e),n=Math.hypot(1,slope)
    return [p[0]+p[0]/out*h/n,p[1]+slope*h/n,p[2]+(p[2]-.012)/out*h/n]
  }
  const grid=[],normal=[]
  for(let j=0;j<=rows;j++){
    const P=[],N=[]
    for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,d=.012,a=at(u+d,v),b=at(u-d,v),c=at(u,Math.min(1,v+d)),e=at(u,Math.max(0,v-d))
      const x=a.map((k,n)=>k-b[n]),y=c.map((k,n)=>k-e[n])
      const n=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],l=Math.hypot(...n)
      P.push(at(u,v));N.push(l>1e-9?n.map(k=>k/l):[0,1,0])
    }
    grid.push(P);normal.push(N)
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)f.face([grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]],typeof m==='function'?m((i+.5)/cols*(to-from)+from,(j+.5)/rows):m,undefined,
    [normal[j][i],normal[j][i+1],normal[j+1][i+1],normal[j+1][i]])
}
// A line round the head: height by angle from the nose, the same on both sides.
const line=points=>angle=>{
  const a=Math.abs(angle)*180/Math.PI
  let i=1
  while(i<points.length-1&&points[i][0]<a)i++
  const [x,y]=points[i-1],[X,Y]=points[i],t=clamp((a-x)/(X-x))
  return y+(Y-y)*t*t*(3-2*t)
}
const hairline=line([[0,.094],[30,.096],[54,.08],[70,.046],[80,.004],[92,.014],[110,.006],[130,-.046],[180,-.078]])
const beardTop=line([[0,-.071],[13,-.071],[25,-.043],[42,-.05],[64,-.034],[84,.014],[180,.014]])
const jawline=line([[0,-.113],[40,-.11],[70,-.094],[92,-.062],[180,-.062]])
function head(f,s,hairColor,cap,hat,long,beard,detail,hero,look={}){
  const full=Math.min(.6,look.full||0),grey=blend(hairColor,'#aba08d',.42),round=detail?20:12
  patch(f,s,{low:()=>-.114,high:()=>.151,lift:()=>0,cols:round,rows:detail?14:7,full})
  if(!look.bald){
    const tall=look.swept?.03:.017,worn=!!cap
    patch(f,(a,v)=>look.swept?blend(hairColor,'#aba08d',.5*clamp(1.15-v*2.1)*clamp(1-Math.abs(Math.abs(a)-1.5)/.95)):hairColor,{low:hairline,high:()=>.151,cols:round+4,rows:detail?7:4,full,
      // Close at the edge, fuller toward the top. Swept hair rises off the forehead and lies back.
      lift:(a,v)=>worn?.005*Math.min(1,v*4):-.002+Math.min(1,v*3.2)*(.011+(tall-.011)*Math.min(1,v*1.5)*(look.swept?.72+.28*Math.cos(a):1))})
    if(look.bun)f.ball(0,.13,-.105,.052,.052,.052,hairColor,9,6)
  }
  if(long)f.loft([[-.215,.237,.117,-.089,.041],[-.066,.241,.187,-.072,.073],[.076,.203,.165,-.04,.058]],hairColor,2)
  if(beard){
    // Stubble is a shade on the skin. A full beard stands off it, most of all at the chin.
    const stubble=look.stubble,tone=stubble?blend(s,grey,.62):tint(hairColor,1.12),deep=stubble?.0035:.013
    const edge=v=>Math.min(1,Math.min(v,1-v)*5)
    patch(f,tone,{from:-1.66,to:1.66,low:jawline,high:beardTop,cols:detail?26:10,rows:detail?6:3,full,
      lift:(a,v)=>-.0015+edge(v)*(deep+(stubble?0:.012*Math.max(0,Math.cos(a))**3*(1-v)))})
    if(detail)for(const k of [-1,1]){
      const r=stubble?.0068:.0098,z=.1025
      f.tube([-k*.001,-.0405,z+.002],[k*.027,-.0435,z-.003],r,tone,7,r)
      f.tube([k*.027,-.0435,z-.003],[k*.0445,-.064,z-.015],r,tone,7,r*.7)
    }
  }
  if(detail){
    for(const k of [-1,1]){
      f.ball(k*(.095+.01*full),-.009,-.002,.015,.032,.02,s,8,6)
      f.ball(k*.041,.014,.098,.016,.0075,.0075,'#e2d8c6',8,5)
      f.ball(k*.041,.014,.1035,.0065,.0065,.004,look.eye||'#301e15',7,5)
      f.tube([k*.022,.034,.105],[k*.058,.036,.094],.0048,hairColor,5,.0035)
    }
    f.tube([0,.02,.103],[0,-.018,.113],.0085,tint(s,.965),7,.0125)
    f.ball(0,-.019,.111,.0165,.0115,.0135,tint(s,.94),8,5)
    for(const k of [-1,1])f.tube([0,-.0565,.1055],[k*.027,-.0555,.1005],.0042,'#8c5546',6,.0025)
    if(hero&&look.glasses!=='none'){
      for(const k of [-1,1]){
        f.ball(.043*k,.013,.112,.033,.023,.009,metal('#1b1f24'),12,6)
        f.tube([.073*k,.018,.1],[.098*k,.012,-.004],.004,metal('#1b1f24'),4)
      }
      f.tube([-.014,.018,.117],[.014,.018,.117],.0035,buckle,5)
    }
  }
  if(hat){
    f.cyl(0,.078,0,.189,.021,cap,13,.206)
    f.cyl(0,.141,-.013,.112,.119,cap,10,.09)
    f.cyl(0,.11,-.013,.115,.029,'#432414',10,.113)
  }else if(cap){
    f.ball(0,.102,-.004,.113,.081,.129,cap,detail?10:6,5)
    f.ball(0,.075,.106,.101,.014,.105,cap,detail?10:7,4)
    f.box(0,.124,.116,.049,.041,.014,cream)
    f.ball(0,.183,0,.011,.011,.011,cap,5,4)
  }
}
// Listening on foot: light headphones with foam pads, and a cassette player on the belt.
function headphones(f){
  const shell='#25282c',foam='#f0802c',steel=metal('#aeb6bd')
  for(const k of [-1,1]){
    f.ball(k*.1,.002,.004,.014,.035,.035,foam,12,8)
    f.ball(k*.111,.002,.004,.009,.026,.026,shell,12,8)
  }
  const arc=Array.from({length:13},(_,i)=>{const a=Math.PI*(i/12);return [Math.cos(a)*.112,.03+Math.sin(a)*.137,.004]})
  for(let i=1;i<arc.length;i++)f.tube(arc[i-1],arc[i],.0055,steel,6)
}
// What a drone pilot holds: a controller with two sticks, and a phone on it that shows the picture.
function controller(f){
  const body='#e9ebec',dark='#1c2024'
  f.box(0,0,0,.205,.036,.098,body)
  for(const k of [-1,1]){
    f.ball(k*.098,-.006,-.012,.026,.026,.058,body,10,6)
    f.cyl(k*.055,.022,-.012,.017,.008,dark,12)
    f.cyl(k*.055,.036,-.012,.005,.024,metal('#aeb6bd'),6)
    f.ball(k*.055,.05,-.012,.009,.005,.009,dark,8,4)
    f.tube([k*.07,.004,.045],[k*.082,.02,.125],.006,dark,6)
  }
  f.box(0,.024,.028,.03,.01,.012,'#ff8a2b')
}
function phone(f){
  f.box(0,.052,0,.176,.09,.011,'#15181b')
  f.box(0,.052,-.007,.164,.079,.002,surface('#7fc4e8',K.light,.85))
  f.box(0,.034,-.0085,.164,.04,.001,surface('#7f9a62',K.light,.7))
  f.box(0,.004,0,.05,.03,.02,'#1c2024')
}
// Two tanks on the back, with a nozzle under each and a bar for the hands on either side.
function pack(f){
  const tank=metal('#c9ced3'),dark='#22272c',red='#c8372d'
  f.box(0,.24,-.165,.2,.34,.05,dark)
  for(const k of [-1,1]){
    f.cyl(k*.092,.25,-.235,.078,.36,tank,14)
    f.ball(k*.092,.43,-.235,.078,.062,.078,red,14,6)
    f.cyl(k*.092,.13,-.235,.08,.03,red,14)
    f.tube([k*.092,.075,-.235],[k*.092,-.03,-.235],.034,dark,12,.062)
    f.tube([k*.15,.4,-.13],[k*.13,.475,.03],.018,dark,6);f.tube([k*.13,.475,.03],[k*.13,.2,.165],.018,dark,6);f.tube([k*.13,.2,.165],[k*.17,.1,-.13],.018,dark,6)
    f.tube([k*.2,.12,-.17],[k*.265,.09,.23],.013,dark,7);f.tube([k*.265,.09,.23],[k*.265,.155,.25],.018,'#111417',8)
  }
}
function flame(f){
  for(const k of [-1,1]){
    f.tube([k*.092,0,0],[k*.092,-.62,0],.055,surface('#ff8a1e',K.light,2.2),10,.004)
    f.tube([k*.092,0,.0],[k*.092,-.34,0],.034,surface('#fff1c0',K.light,3.4),8,.003)
  }
}
function walkman(f){
  f.box(.14,-.035,.128,.112,.158,.05,'#2f64b8')
  f.box(.14,-.07,.155,.112,.085,.008,metal('#c9ced3'))
  f.box(.14,-.02,.157,.07,.04,.008,'#1a1d22')
  for(const k of [-1,1])f.ball(.14+k*.018,-.02,.162,.01,.01,.005,'#f3efe4',8,4)
  for(const k of [-1,0,1])f.box(.14+k*.03,.05,.13,.021,.016,.03,k?metal('#c9ced3'):'#ff8a2b')
}
export function personMesh(p,mat,detail=true){
  const player=!!p.player,rand=random(p.id),rig=new Rig()
  const A=player?(p.appearance||{}):null
  const feminine=A?A.presentation==='female':(!player&&rand()<.49)
  const flesh=A?.skin||(player?'#c58b61':rand.pick(skin))
  const hairColor=A?.hair||(player?'#342421':rand.pick(hair))
  const shady=p.kind==='shady'
  const g=A?A.buildG||1:p.build||1,fat=Math.max(0,g-1),thin=Math.min(1,g)
  const R=(row,kw,kd,kz=0)=>[row[0],row[1]*thin*(1+kw*fat),row[2]*thin*(1+kd*fat),(row[3]||0)+kz*fat,row[4]]
  const jacket=A?.jacket||(player?'#c47834':shady?rand.pick(['#1d1f24','#2a2b30','#33291f','#262f2a','#3a2228']):rand.pick(fabric))
  const jacketMat=cloth(jacket)
  const trousers=cloth(A?.trousers||(player?'#22354b':rand.pick(['#394455','#394f68','#23252e','#62574b','#a38b69'])))
  const cap=A?(A.hairStyle==='cap'?A.jacket:null):player?'#b94123':shady?rand.pick(['#141518','#23252b','#3b3530']):rand()<.34?rand.pick(fabric):null
  const hat=A?false:!!cap && !player&&rand()<.25
  const beard=A?A.presentation==='male'&&A.beard:(player||(!feminine&&rand()<.33))
  const long=A?['long','bun'].includes(A.hairStyle):feminine&&rand()<.72,bag=!player&&rand()<.21
  // `dress` comes from the weather: light when it is warm, heavy when it freezes.
  const tee=player?A?.top==='tee'||A?.top!=='jacket'&&p.dress==='light':!shady&&p.dress==='light'
  const coat=!tee&&(!!p.coat||shady||(!player&&rand()<(p.dress==='heavy'?.72:.23))), shorts=!player&&!shady&&p.dress!=='heavy'&&rand()<(tee?.5:.14)
  const fitted=feminine?.926:1
  const hip=rig.part(null,0,.921,0,f=>{
    f.loft([R([-.114,.29,.194,0,.061],.8,.9),R([-.026,.322,.222,-.011,.068],.85,1,.01),R([.091,.287,.196,0,.061],.9,1.2,.02)],trousers,2)
    f.loft([[.018,.326,.23,-.005,.06],[.066,.321,.222,-.004,.071]],shoe,2)
    f.box(0,.044,.114,.079,.044,.014,buckle)
    if(p.phones)walkman(f)
  })
  const torso=rig.part(hip,0,.069,0,f=>{
    const w=fitted*.405
    f.loft([R([-.038,.323,.227,0,.064],.9,1.3,.03),R([.082,.309*fitted,.214,0,.055],1.05,1.9,.07),R([.302,w,.254,.012,.088],.75,1.1,.04),
      R([.402,w+.015,.221,.003,.069],.45,.55,.01),R([.455,.272,.188,0,.052],.25,.3),R([.487,.151,.152,0,.049],.3,.3)],jacketMat,detail?3:2)
    f.cyl(0,.512,0,.067*(1+.45*fat),.145,flesh,8)
    if(tee)f.cyl(0,.478,.004,.088*(1+.35*fat),.022,cloth(tint(jacket,.8)),10)
    else f.face([[-.096,.443,.111],[0,.262,.146],[.096,.443,.111]],player?cream:cloth(tint(jacket,.77)))
    if(coat)f.loft([[-.237,.439,.307,0,.087],[.061,.322,.222,0,.069]],jacketMat,2)
    if(detail&&!tee){
      const edge=cloth(tint(jacket,.711))
      for(const k of [-1,1]){
        f.face([[k*.086,.476,.082],[k*.034,.346,.147],[k*.148,.381,.132]],edge)
        f.box(k*.108,.284,.135,.078,.076,.014,tint(jacket,.883))
        f.box(k*.108,.326,.145,.087,.016,.021,tint(jacket,1.105))
        if(player){
          f.tube([k*.187,.263,-.099],[k*.124,.374,-.102],.012,edge,4)
          f.box(k*.117,.101,-.103,.014,.201,.035,edge)
        }
      }
      f.tube([0,-.018,.123],[0,.286,.149],.009,edge,4)
      for(let i=0;i<4;i++)f.ball(0,.028+i*.078,.136+i*.007,.009,.01,.009,buckle,5,3)
    }
    // The wire, from the belt up to the left ear.
    if(p.phones)for(const [a,b] of [[[.14,-.05,.15],[.115,.2,.175]],[[.115,.2,.175],[.13,.43,.13]],[[.13,.43,.13],[.155,.585,.035]]])f.tube(a,b,.008,'#17191d',4)
    if(bag){
      f.loft([[.047,.241,.116,-.164,.05],[.36,.279,.135,-.174,.054],[.417,.21,.124,-.166,.045]],cloth('#684030'),2)
      for(const k of [-1,1])f.tube([k*.131,.42,-.119],[k*.14,.169,.106],.028,shoe,5)
    }
  })
  const neck=rig.part(torso,0,.618,.009,f=>{
    head(f,flesh,hairColor,cap,hat,long,beard,detail,player,{bald:A?.hairStyle==='bald',bun:A?.hairStyle==='bun',eye:A?.eye,swept:A?.hairStyle==='swept',stubble:A?.beardStyle==='stubble',glasses:A?.glasses,full:fat})
    if(p.phones)headphones(f)
  })
  if(p.jet)rig.part(torso,0,0,-.04*fat,pack)
  const fire=p.jet?rig.part(torso,0,-.03,-.235-.04*fat,flame):null
  const joints=[],shoulder=.207*fitted*thin*(1+.55*fat)
  if(p.flying){
    const held=rig.part(torso,0,.105,.4+.1*fat,controller),screen=rig.part(held,0,.02,.052,phone)
    held.rotation.x=-.12;screen.rotation.x=.98
  }
  for(const side of [-1,1]){
    const width=.074*fitted*thin*(1+.6*fat)
    const arm=rig.part(torso,side*.207*fitted*thin*(1+.55*fat),.369,.003,f=>{
      f.ball(0,0,0,width,.079,.089,jacketMat,detail?8:6,4)
      if(tee){
        // A short sleeve, a little wider than the arm in it.
        f.tube([0,0,0],[0,-.172,0],width*1.04,jacketMat,detail?9:6,width*1.02)
        f.tube([0,-.15,0],[0,-.311,0],width*.78,flesh,detail?9:6,.049)
      }else f.tube([0,0,0],[0,-.311,0],width,jacketMat,detail?9:6,.056)
    })
    const elbow=rig.part(arm,0,-.294,0,f=>{
      f.tube([0,.021,0],[0,-.226,0],(tee?.052:.059)*thin*(1+.5*fat),tee?flesh:jacketMat,detail?9:6,tee?.036:.043)
      f.tube([0,-.211,0],[0,-.251,0],tee?.036:.047,tee?flesh:cloth(tint(jacket,.744)),8,tee?.035:.046)
      f.ball(0,-.294,0,.038,.079,.048,flesh,detail?8:5,5)
      if(detail)f.ball(-side*.026,-.271,.038,.019,.041,.02,flesh,6,4)
    })
    const thigh=rig.part(hip,side*.088*(1+.7*fat),0,0,f=>{
      f.tube([0,-.01,0],[0,-.393,0],.093*fitted*thin*(1+.75*fat),trousers,detail?9:6,.069*(1+.4*fat))
      f.ball(0,-.374,0,.074,.084,.079,shorts?flesh:trousers,7,4)
    })
    const knee=rig.part(thigh,0,-.385,0,f=>{
      f.tube([0,.012,0],[0,-.408,0],.072,shorts?flesh:trousers,detail?9:6,.054)
      f.tube([0,-.355,0],[0,-.44,0],.067,shorts?cream:trousers,7,.068)
    })
    const foot=rig.part(knee,0,-.421,0,f=>{
      const boot=player?'#623b24':shorts?cream:shoe
      f.loft([[-.104,.134,.248,.049,.046],[-.072,.141,.26,.052,.051],
        [-.027,.131,.241,.049,.041],[.038,.116,.141,-.004,.042]],[player?shoe:'#b4ab99',boot,boot],2)
    })
    joints.push({side,arm,elbow,thigh,knee,foot})
  }
  hip.name='hip';torso.name='torso';neck.name='neck'
  for(const {side,arm,elbow,thigh,knee,foot} of joints){
    const s=side<0?'L':'R'
    arm.name='arm'+s;elbow.name='elbow'+s;thigh.name='leg'+s;knee.name='knee'+s;foot.name='foot'+s
  }
  return rig.finish(mat,(time)=>{
    const a=p.stride||0,s=clamp(Math.abs(p.speed||0)/1.1),run=clamp((Math.abs(p.speed||0)-1.7)/3.3)
    const crouch=p.crouch?.24:0
    const pose=gait(a,Math.abs(p.speed||0),crouch)
    const riding=p.riding
    const idle=Math.sin(time*2+(p.phase||0))
    hip.position.y=p.paddles?.13:p.seated?.604:riding?.901:pose.hip
    hip.rotation.y=0
    hip.rotation.z=p.lean||0
    torso.rotation.x=.032+run*.209+crouch*.97+idle*.011
    torso.rotation.y=.287*s*Math.sin(a)
    neck.rotation.y=p.look||Math.sin(time*.72+(p.phase||0))*.16*(1-s)
    neck.rotation.x=-torso.rotation.x*.68+.027*idle
    for(const {side,arm,elbow,thigh,knee,foot} of joints){
      const leg=pose.leg(side),walk=leg.reach/.32
      arm.rotation.z=side*(.107+.054*idle+.3*fat)
      arm.rotation.x=riding?-.728:walk*(.451+run*.377)*(1-.35*fat)+.112
      elbow.rotation.x=riding?-.674:-.237-run*.762-.101*walk
      if(shady&&!s){arm.rotation.x=.3;elbow.rotation.x=-.62;arm.rotation.z=side*(.05+.3*fat)}
      if(side===1&&p.wave){
        arm.rotation.z=1.33
        arm.rotation.x=-.68
        elbow.rotation.z=1.19+Math.sin(time*8.4)*.39
      }else elbow.rotation.z=0
      thigh.rotation.x=riding?-1.23:leg.thigh
      thigh.rotation.z=riding?side*.49:0
      knee.rotation.x=riding?1.1:leg.knee
      foot.rotation.x=riding?.1:leg.foot
      if(p.seated){
        thigh.rotation.x=-1.43
        knee.rotation.x=1.35
        foot.rotation.x=.08
        arm.rotation.x=-.24
        elbow.rotation.x=-.97
      }
      // Low in a small boat, legs ahead, hands on the paddle.
      if(p.paddles){
        const {pull=0,stroke=0,type}=p.paddles,swing=Math.sin(stroke)*pull*(type==='kayak'?side:1)
        thigh.rotation.x=-1.36;thigh.rotation.z=side*.12;knee.rotation.x=.32;foot.rotation.x=-.1
        arm.rotation.x=-.82-swing*.28;elbow.rotation.x=-.62+swing*.2
      }
      // Off the ground the legs hang and both hands hold the bars of the jetpack.
      if(p.jet&&p.lift>0&&!p.jet.stands){
        thigh.rotation.x=-.16-side*.09+Math.sin(time*2.3+side)*.04;knee.rotation.x=.42+side*.1;foot.rotation.x=.35
        arm.rotation.x=.12;arm.rotation.z=side*.1;elbow.rotation.x=-1.02;elbow.rotation.z=0
      }
      // Both hands on the controller in front of the chest.
      if(p.flying&&!p.wave){
        arm.rotation.x=-.33-.25*fat;arm.rotation.z=side*.05
        elbow.rotation.x=-1.24+.25*fat;elbow.rotation.z=-side*Math.asin(clamp((shoulder-.108)/.3,0,.8))
      }
    }
    if(fire){
      const size=p.jet.fire||0
      fire.scale.set(size>.03?1:.001,size>.03?size*(1+.16*Math.sin(time*61)+.1*Math.sin(time*37)):.001,size>.03?1:.001)
    }
    // The eyes are on the phone, and every few seconds on the drone itself.
    if(p.flying){
      const {x,z,y=20}=p.flying,dx=x-p.x,dz=z-p.z,up=clamp((Math.sin(time*.6)-.62)*6)
      const turn=Math.atan2(Math.sin(Math.atan2(dx,dz)-p.yaw),Math.cos(Math.atan2(dx,dz)-p.yaw)),near=Math.hypot(dx,dz)
      neck.rotation.y=up*Math.max(-1.1,Math.min(1.1,near<2?0:turn))
      neck.rotation.x=.4*(1-up)-up*Math.min(.75,Math.atan2(y,near+1))
      torso.rotation.y=0
    }
  })
}


export function stockMesh(v,mat,detail){
  const rig=new Rig(),cow=v.type==='cow',main=cow?'#ede5d0':v.color,spots=cow?'#392a20':'#3d281f'
  const r=random(v.id)
  const torso=rig.part(null,0,1.081,0,f=>{
    f.ball(0,0,0,cow?.427:.372,cow?.436:.393,.872,main,13,9)
    for(const s of [-1,1]){
      f.ball(0,.084,s*.573,.369,.407,.424,main,9,7)
      if(cow){
        for(let j=0;j<5;j++)f.ball(.31*s,.062+r.range(-.11,.13),r.range(-.66,.66),.118,r.range(.11,.269),r.range(.132,.258),spots,8,5)
      }
    }
    if(!cow){
      f.loft([[.29,.642,.874,-.073,.135],[.466,.528,.686,-.086,.185]],'#663a23')
      f.box(0,.463,-.298,.526,.137,.173,spots)
    }
  })
  const neck=rig.part(torso,0,.16,.552,f=>{
    const y=cow?.134:.589,z=cow?.39:.337
    f.tube([0,0,0],[0,y,z],.284,main,10,.156)
    f.ball(0,y,z,.221,.229,.226,main)
    f.tube([0,y,z+.08],[0,y-.214,z+.41],.18,main,10,.124)
    f.ball(0,y-.21,z+.4,.157,.112,.125,cow?'#ce967c':'#47302a')
    if(!cow)f.tube([0,.211,-.093],[0,.739,z-.082],.115,spots,7,.086)
    for(const s of [-1,1]){
      f.ball(s*.169,y+.051,z+.143,.044,.039,.041,'#1e1814',6,4)
      f.tube([s*.112,y+.118,z],[s*(cow?.419:.201),y+(cow?.184:.353),z-.071],.098,main,6,.011)
      if(detail)f.ball(s*.067,y-.197,z+.507,.036,.021,.018,spots,6,4)
    }
  })
  const tail=rig.part(torso,0,.18,-.948,f=>{
    f.tube([0,0,0],[0,-.81,-.168],cow?.039:.117,spots,7,.055)
    f.ball(0,-.855,-.18,.069,.176,.074,spots)
  })
  const legs=[]
  for(const s of [-1,1])for(const t of [-1,1]){
    const leg=rig.part(torso,.216*s,-.093,.583*t,f=>{
      f.tube([0,0,0],[0,-.511,0],.149,main,8,.068)
      f.ball(0,-.453,0,.089,.106,.086,main,7,4)
    })
    const knee=rig.part(leg,0,-.481,0,f=>{
      f.tube([0,0,0],[0,-.436,0],.061,cow?main:spots,7,.049)
      f.cyl(0,-.444,.018,.081,.116,spots,8,.06)
    })
    legs.push({leg,knee,s,t})
  }
  return rig.finish(mat,time=>{
    const phase=v.odo*2.4||0,motion=clamp(Math.abs(v.speed||0)/2.4)
    torso.position.y=1.081+motion*.051*Math.sin(2*phase)
    neck.rotation.x=(1-motion)*(.474+.343*Math.sin(.683*time+v.phase))+(motion*.074*Math.cos(2*phase))
    neck.rotation.y=.19*Math.sin(.792*time+v.phase)
    tail.rotation.z=.213*Math.sin(time*3.38+v.phase)
    for(const {leg,knee,s,t} of legs){
      leg.rotation.x=.536*Math.sin(phase+t*.41)*motion*s*t
      knee.rotation.x=-t*.417*motion*Math.max(0,Math.cos(phase)*s*t)
    }
  })
}
