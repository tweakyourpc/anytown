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
  return {name:'Chris',presentation:'male',buildG:1.42,skin:'#d9a074',hair:'#43301f',hairStyle:'swept',beard:true,beardStyle:'stubble',eye:'#3b2314',jacket:'#1d1f24',trousers:'#23252e'}
}
function blend(a,b,t){
  const n=c=>{const v=parseInt(c.slice(1),16);return [v>>16&255,v>>8&255,v&255]}
  const x=n(a),y=n(b)
  return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')
}
function head(f,s,hairColor,cap,hat,long,beard,detail,hero,look={}){
  f.loft([[-.104,.123,.14,.042,.044],[-.053,.168,.183,.015,.051],
    [.049,.191,.209,-.002,.074],[.121,.161,.185,-.006,.054],[.144,.107,.137,0,.044]],s,detail?3:1)
  if(!look.bald){
    f.ball(0,.093,-.022,.105,.078,.115,hairColor,detail?10:6,5)
    f.ball(0,.03,-.075,.089,.105,.067,hairColor,7,5)
    if(look.bun)f.ball(0,.2,-.07,.065,.065,.065,hairColor,7,5)
    if(look.swept){
      // Swept-back mass: higher and further back than the short crop, with
      // length over the ears and grey showing at the temples.
      f.ball(0,.125,-.05,.107,.08,.115,hairColor,detail?10:7,5)
      const grey=blend(hairColor,'#aba08d',.38)
      for(const k of [-1,1]){
        f.ball(k*.096,.04,-.015,.034,.088,.095,hairColor,7,5)
        f.ball(k*.098,.07,.045,.02,.032,.04,grey,7,4)
      }
    }
  }
  if(long)f.loft([[-.215,.237,.117,-.089,.041],[-.066,.241,.187,-.072,.073],[.076,.203,.165,-.04,.058]],hairColor,2)
  if(beard&&look.stubble){
    // Short grizzled stubble: a thinner jaw shell, grey-mixed.
    const grizzle=blend(hairColor,'#aba08d',.42)
    f.loft([[-.112,.112,.115,.05,.04],[-.088,.155,.168,.028,.019],[-.044,.18,.176,.019,.037]],grizzle,2)
    f.ball(0,-.062,.088,.052,.038,.042,grizzle,7,4)
  }else if(beard)f.loft([[-.119,.106,.124,.052,.043],[-.093,.153,.177,.031,.021],[-.046,.178,.183,.021,.041]],tint(hairColor,1.34),2)
  if(look.full>0)for(const k of [-1,1])f.ball(k*.052,-.042,.048,.05,.056,.062,s,7,5)
  if(detail){
    for(const k of [-1,1]){
      f.ball(k*.093,-.009,.005,.017,.034,.021,s,7,5)
      f.ball(k*.041,.014,.098,.016,.0065,.0065,'#e2d8c6',7,4)
      f.ball(k*.041,.014,.104,.006,.006,.003,look.eye||'#301e15',6,4)
      f.ball(k*.053,-.016,.081,.026,.019,.013,tint(s,.97),7,4)
      f.box(k*.041,.036,.101,.041,.009,.012,hairColor)
      f.box(k*.088,.038,-.023,.021,.081,.075,hairColor)
    }
    f.ball(0,-.008,.101,.015,.026,.022,tint(s,.927),6,5)
    f.box(0,-.055,.11,.057,.006,.012,'#724537')
    if(hero){
      for(const k of [-1,1])f.ball(.046*k,.018,.109,.043,.024,.012,metal('#1b1f24'),8,4)
      f.box(0,.021,.11,.022,.006,.008,buckle)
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
  const coat=!!p.coat||shady||(!player&&rand()<.23), shorts=!player&&!shady&&rand()<.14
  const fitted=feminine?.926:1
  const hip=rig.part(null,0,.921,0,f=>{
    f.loft([R([-.114,.29,.194,0,.061],.8,.9),R([-.026,.322,.222,-.011,.068],.85,1,.01),R([.091,.287,.196,0,.061],.9,1.2,.02)],trousers,2)
    f.loft([[.018,.326,.23,-.005,.06],[.066,.321,.222,-.004,.071]],shoe,2)
    f.box(0,.044,.114,.079,.044,.014,buckle)
  })
  const torso=rig.part(hip,0,.069,0,f=>{
    const w=fitted*.405
    f.loft([R([-.038,.323,.227,0,.064],.9,1.3,.03),R([.082,.309*fitted,.214,0,.055],1.05,1.9,.07),R([.302,w,.254,.012,.088],.75,1.1,.04),
      R([.402,w+.015,.221,.003,.069],.45,.55,.01),R([.455,.272,.188,0,.052],.25,.3),R([.487,.151,.152,0,.049],.3,.3)],jacketMat,detail?3:2)
    f.cyl(0,.512,0,.067*(1+.45*fat),.145,flesh,8)
    f.face([[-.096,.443,.111],[0,.262,.146],[.096,.443,.111]],player?cream:cloth(tint(jacket,.77)))
    if(coat)f.loft([[-.237,.439,.307,0,.087],[.061,.322,.222,0,.069]],jacketMat,2)
    if(detail){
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
    if(bag){
      f.loft([[.047,.241,.116,-.164,.05],[.36,.279,.135,-.174,.054],[.417,.21,.124,-.166,.045]],cloth('#684030'),2)
      for(const k of [-1,1])f.tube([k*.131,.42,-.119],[k*.14,.169,.106],.028,shoe,5)
    }
  })
  const neck=rig.part(torso,0,.618,.009,f=>head(f,flesh,hairColor,cap,hat,long,beard,detail,player,{bald:A?.hairStyle==='bald',bun:A?.hairStyle==='bun',eye:A?.eye,swept:A?.hairStyle==='swept',stubble:A?.beardStyle==='stubble',full:fat}))
  const joints=[]
  for(const side of [-1,1]){
    const width=.074*fitted*thin*(1+.6*fat)
    const arm=rig.part(torso,side*.207*fitted*thin*(1+.55*fat),.369,.003,f=>{
      f.ball(0,0,0,width,.079,.089,jacketMat,detail?8:6,4)
      f.tube([0,0,0],[0,-.311,0],width,jacketMat,detail?9:6,.056)
    })
    const elbow=rig.part(arm,0,-.294,0,f=>{
      f.tube([0,.021,0],[0,-.226,0],.059*thin*(1+.5*fat),jacketMat,detail?9:6,.043)
      f.tube([0,-.211,0],[0,-.251,0],.047,cloth(tint(jacket,.744)),8,.046)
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
