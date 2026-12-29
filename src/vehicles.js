import {plateUV,rearOnly} from './plates.js'
import {Group} from 'three'
import {Batch,K,lit,surface,pane,metal,tint} from './mesh.js'
import {TAU} from './math.js'
import {aboard,boatBody,strokes} from './hulls.js'
import {personMesh} from './people.js'
import {larkspur,larkspurBody,knockOffWheel} from './larkspur.js'

const silver=metal('#d0d0c8'),rubber='#17191c',black=metal('#27282a'),chrome=metal('#9ba3a6')
const glass=pane('#172437'),headlight=surface('#fff0c6',K.headlight),tail=surface('#fc2519',K.tail)
const amber=lit('#f48c26',.79),half=Math.PI/2

// Half-track, axle offsets and radius are in metres. Positive Z is forward.
// top is the top speed in metres per second.
export const models={
  compact:{name:'Mazda',top:52.75,size:[1.754,4.172,1.424],wheels:[.812,1.286,-1.281,.337]},
  sedan:{name:'Executive',top:58.12,size:[1.862,4.804,1.47],wheels:[.853,1.447,-1.413,.355]},
  pickup:{name:'Red pickup',top:46.94,size:[1.994,5.101,1.748],wheels:[.92,1.614,-1.592,.416]},
  wagon:{name:'County wagon',top:51.41,size:[1.928,4.787,1.68],wheels:[.886,1.432,-1.391,.392]},
  van:{name:'Panel van',top:42.47,size:[2.065,5.422,2.327],wheels:[.951,1.71,-1.657,.41]},
  taxi:{name:'Yellow cab',top:49.17,size:[1.892,4.813,1.53],wheels:[.882,1.441,-1.425,.364]},
  roadster:{name:'Marigold',size:[1.794,4.377,1.237],wheels:[.815,1.328,-1.332,.33]},
  larkspur,
  tractor:{name:'Tractor',size:[2.23,3.94,2.76],wheels:[.966,1.344,-1.023,.521,.826]},
  combine:{name:'Combine',size:[3.04,6.4,3.87],wheels:[1.341,1.364,-1.771,.89,.546]},
  trolley:{name:'Mall Trolley',size:[2.2,6.8,2.7],wheels:[.95,2.25,-2.25,.42]},
  train:{name:'Local train',size:[2.9,38,3.9],wheels:[0,0,0,.5]},
  runabout:{name:'Runabout',boat:true,size:[2.3,6.4,2],top:29,push:5.2},
  pontoon:{name:'Pontoon boat',boat:true,size:[2.7,7.6,3],top:13,push:2.6},
  cruiser:{name:'Motor yacht',boat:true,size:[4.1,13.4,5.6],top:14,push:1.8},
  sailboat:{name:'Sailboat',boat:true,size:[3.1,9.8,13.2],top:5,push:.8},
  trawler:{name:'Shrimp boat',boat:true,size:[4.8,16,10],top:5.6,push:.8},
  kayak:{name:'Kayak',boat:true,paddle:true,size:[.7,4.3,1.2],top:2.9,push:1.4},
  canoe:{name:'Canoe',boat:true,paddle:true,size:[.94,5,1.3],top:2.5,push:1.1},
  raft:{name:'Raft',boat:true,paddle:true,size:[2.1,4.3,1.4],top:2,push:.8},
  inflatable:{name:'Inflatable boat',boat:true,paddle:true,size:[1.5,2.9,1.2],top:1.9,push:.9},
  horse:{name:'Horse',animal:true,size:[.72,2.26,1.9]},
  cow:{name:'Cow',animal:true,size:[.83,2.29,1.61]},
  sheep:{name:'Sheep',animal:true,wild:true,size:[.62,1.4,1]},
  pig:{name:'Pig',animal:true,wild:true,size:[.6,1.6,.95]},
  goat:{name:'Goat',animal:true,wild:true,size:[.5,1.3,1.1]},
  deer:{name:'Deer',animal:true,wild:true,size:[.55,1.8,1.7]},
  bison:{name:'Bison',animal:true,wild:true,size:[1.1,3,1.9]}
}

function wheel(g,side,r,farm,detail){
  const w=(farm?.59:.64)*r,n=detail?20:9
  const disc=(start,end,radius,m,r2=radius,caps=true)=>g.tube([side*start,0,0],[side*end,0,0],radius,m,n,r2,caps)
  disc(-w*.51,w*.36,r*.997,rubber)
  disc(w*.36,w*.493,r,'#242528',r*.905)
  disc(w*.493,w*.514,r*.897,rubber,r*.728)
  disc(w*.514,w*.539,r*.68,farm?metal('#d4b058'):chrome,r*.644)
  disc(w*.54,w*.56,r*.57,black)
  if(!detail){
    disc(w*.56,w*.62,r*.423,silver)
    return
  }
  if(farm){
    for(let i=0;i<17;i++){
      const pos=a=>[0,Math.sin(a)*r,Math.cos(a)*r]
      const [x,y,z]=pos(TAU*i/17)
      g.tube([x-w*.46,y,z],[x+w*.46,y+.05,z-.02],r*.065,'#24282b',4)
    }
  }else{
    disc(w*.56,w*.569,r*.436,chrome)
    disc(w*.569,w*.57,r*.365,black)
  }
  for(let i=0;i<(farm?6:5);i++){
    const a=TAU*i/(farm?6:5)
    for(const dx of [-.135,.135]){
      const point=(t,rad,depth)=>[side*w*depth,Math.sin(t)*rad*r,Math.cos(t)*rad*r]
      g.tube(point(a,.081,.62),point(a+dx,.65,.584),r*.071,silver,4,r*.039)
    }
  }
  disc(w*.591,w*.693,r*.183,farm?metal('#cd5a2b'):silver)
  disc(w*.693,w*.704,r*.103,black)
}

function arches(f,x,y,z,r,side,paint,steps){
  const point=(i,radius,xx)=>[side*xx,y+Math.sin(i)*radius,z+Math.cos(i)*radius]
  const start=-.32,end=Math.PI+.32
  const p=(k,rr=.0,w=.0)=>point(start+(end-start)*k/steps,r+rr,x+w)
  for(let k=0;k<steps;k++){
    f.face([p(k,.01,.013),p(k+1,.01,.013),p(k+1,.081,.027),p(k,.081,.027)],paint)
    f.face([p(k,.079,.025),p(k+1,.079,.025),p(k+1,.069,-.06),p(k,.069,-.06)],paint)
  }
}

function roadCar(f,vehicle,spec,book,detail){
  const {type,color}=vehicle
  const [w,l,h]=spec.size,[axle,front,back,r]=spec.wheels
  const d=l/2,x=w/2,paint=surface(color,K.paint),tinted=surface(tint(color,.71),K.paint)
  const van=type==='van',pickup=type==='pickup',wagon=type==='wagon'
  const low=type==='roadster'
  const classic=type==='roadster'
  const hatch=type==='compact',square=van||pickup||wagon
  const base=r*.625,waist=van?1.29:pickup?1.172:wagon?1.067:low?.818:.935
  const nose=van?.171:pickup?.162:low?.368:.325
  const sill=waist-.133
  // The shoulder line, bumpers and rocker are independent curved sections.
  f.loft([[base,w*.87,l-.338,0,.183],[base+.07,w*.976,l-.052,0,.25],
    [base+.263,w,l,0,.271],[sill,w*.998,l-.084,-.022,nose],
    [waist-.043,w*.961,l-.283,-.04,nose],[waist,w*.881,l-.453,-.05,nose]],
    [tinted,paint,paint,paint,paint],detail?5:2)
  f.box(0,base+.063,0,w*.811,.227,l*.79,rubber,true)
  const glFront=van?d-.58:low?d-1.51:d-1.198
  const glRear=pickup?-.638:van||wagon||hatch?-d+.111:-d+.772
  const topFront=glFront-(van?.422:low?.795:.54)
  const topRear=glRear+(pickup?.074:van?.05:wagon?.182:hatch?.34:.584)
  const roofWidth=w*(square?.858:.794),glassWidth=w*.937
  const bot=waist-.019,roof=h-.076
  const rim=van?.078:.165
  const frontGlass=classic?glFront-.265:glRear
  const rearTop=classic?topFront-.147:topRear
  f.loft([[bot,glassWidth,glFront-frontGlass,(glFront+frontGlass)/2,rim],
    [roof,roofWidth,topFront-rearTop,(topFront+rearTop)/2,classic?.043:.132]],glass,detail?4:2)
  if(!classic){
    const len=topFront-topRear
    f.loft([[roof-.009,roofWidth+.039,len+.085,(topRear+topFront)/2,.16],
      [h-.016,roofWidth*.95,len-.089,(topRear+topFront)/2,.178],
      [h,roofWidth*.754,len*.784,(topRear+topFront)/2,.18]],paint,detail?4:2)
  }else{
    f.box(0,waist,-.294,1.445,.066,1.633,'#34291e')
    for(const side of [-1,1]){
      f.ball(side*.386,waist+.092,-.677,.271,.257,.123,'#cca375')
      f.ball(side*.386,waist+.243,-.7,.153,.132,.077,'#c89968')
    }
    f.box(0,roof-.026,topFront-.04,roofWidth,.053,.106,silver)
  }
  if(pickup){
    const bed=d+.02+glRear
    f.box(0,waist+.024,-d+bed/2+.149,w*.84,.077,bed-.19,'#493930')
    for(let i=0;i<10;i++)f.box((i-4.5)*w*.077,waist+.068,-d+bed/2+.17,.067,.06,bed-.28,metal('#625b50'))
    for(const s of [-1,1])f.box(s*x*.89,waist+.041,-d+bed/2+.16,.109,.117,bed-.16,chrome)
  }
  for(const side of [-1,1]){
    const x0=glassWidth/2*side,x1=roofWidth/2*side
    f.tube([x0-side*.101,bot,glFront-.035],[x1-side*.067,roof,topFront-.017],.041,classic?silver:paint,6,.052)
    if(!classic){
      f.tube([x0-side*.083,bot,glRear+.027],[x1-side*.061,roof,topRear+.035],.075,paint,6,.091)
      const post=pickup?-.38:glFront-1.282
      f.tube([x0,bot,post],[x1,roof,Math.max(post,topRear+.19)],.063,black,5)
      if(van){
        f.face([[x0,bot,glRear+.11],[x0,bot,post],[x1,roof,post],[x1,roof,topRear+.093]],paint)
      }
    }
    f.box(side*x*.972,waist-.044,(glFront+glRear)/2,.04,.047,glFront-glRear,classic?silver:black)
    f.box(side*x*.992,base+.13,0,.051,.086,front-back-r*2,classic?silver:tinted)
    if(detail){
      const mirror=f.at(x*side,waist+.056,glFront-.32,side*half)
      mirror.box(0,0,.024,.092,.046,.215,black)
      mirror.ball(.016,.048,.128,.114,.071,.116,paint,8,5)
      mirror.panel(0,.048,.235,.121,.073,glass)
      f.tube([side*x*.943,waist-.016,glRear+.039],[side*x*.943,waist-.016,glFront-.068],.012,chrome,5)
      for(let i=0;i<(classic||pickup?1:2);i++){
        const mz=glFront-.952-i*1.044
        f.box(side*(x+.006),waist-.168,mz,.031,.039,.194,silver)
        const seam=glFront-.065-i*1.128
        f.tube([side*(x+.003),base+.182,seam],[side*(x+.003),waist-.143,seam-.053],.007,black,4)
      }
      for(const z of [front,back]){
        const xx=Math.max(x,axle+r*.211)
        f.tube([side*x*.91,r,z],[side*(xx+.014),r,z],r*1.14,rubber,16)
        arches(f,xx,r,z,r*1.065,side,paint,13)
      }
      f.box(side*(x*.96),.586,d*.692,.061,.061,.16,amber)
      if(wagon)f.box(side*x*.682,h+.019,-.493,.059,.074,1.886,black)
    }
  }
  const big=square?.954:.789,lamps=big-.081
  const noseZ=d-.056
  for(const side of [-1,1]){
    const lightX=side*w*.317
    const a=f.at(lightX,lamps,noseZ,side*.222)
    const b=f.at(lightX,lamps,-d+.033,Math.PI)
    if(classic){
      a.tube([0,0,-.14],[0,0,.059],.155,silver,14)
      a.tube([0,0,.047],[0,0,.071],.121,headlight,14)
    }else{
      a.loft([[-.104,.476,.153,-.041,.036],[.031,.485,.179,-.041,.049],[.082,.416,.162,-.044,.046]],silver,2)
      a.box(0,0,.064,.392,.112,.022,headlight)
      if(detail){
        for(const u of [-1,1])a.ball(u*.096,0,.079,.068,.056,.036,headlight,8,4)
        a.box(side*.207,-.012,.049,.044,.118,.061,amber)
      }
    }
    b.box(0,.011,0,.451,.161,.106,tail)
    b.box(0,-.02,.063,.36,.03,.023,surface('#ff7741',K.tail))
    if(detail){
      f.tube([side*w*.295,waist+.007,glFront+.113],[side*w*.238,waist-.042,d-.187],.009,tinted,4)
      f.tube([side*w*.289,base+.015,-d+.346],[side*w*.289,base+.015,-d-.037],.051,chrome,8)
    }
  }
  f.box(0,lamps-.027,d-.022,w*.373,.234,.116,black)
  if(detail)for(let k=0;k<4;k++)f.box(0,lamps-.111+k*.054,d+.041,w*.363,.013,.022,chrome)
  f.ball(0,lamps,d+.059,.062,.037,.014,silver,8,4)
  f.box(0,base+.219,d-.014,w*.732,.107,.067,black)
  if(detail){
    for(const s of [-1,1]){
      if(s>0&&vehicle.plate&&rearOnly.has(vehicle.plate.state))continue
      const p=f.at(0,0,d*s,s>0?0:Math.PI)
      p.box(0,base+.256,.055,.412,.175,.053,silver)
      if(vehicle.plate)p.panel(0,base+.263,.088,.384,.151,surface(0xffffff,K.sign,.56),plateUV(book,vehicle.plate))
    }
  }
  if(type==='taxi'){
    f.box(0,h+.108,-.32,.673,.203,.324,lit('#ffe198',.78))
    for(const side of [-1,1])book.write(f.at(0,h+.111,-.32,side>0?0:Math.PI),0,0,.169,.65,.2,'TAXI','#ffd85d','#171717','bold','',.89,true)
  }
}


function implementBody(f,vehicle,detail){
  const paint=surface(vehicle.color,K.paint), combine=vehicle.type==='combine'
  const y=combine?1.87:1.287,z=combine?1.192:-.691,w=combine?2.427:1.429,h=combine?1.556:1.265
  f.box(0,y*.536,0,w*.716,y*.496,combine?5.123:3.145,black)
  f.loft([[y-.38,w,1.747,z],[y,w,1.685,z]],paint,2)
  f.loft([[y,w,1.581,z],[y+h,w*.938,1.534,z-.149]],glass,2)
  for(const s of [-1,1]){
    for(const t of [-1,1])f.tube([s*w*.468,y,z+t*.741],[s*w*.443,y+h,z+t*.713-.141],.049,black,5)
    f.box(s*w*.361,y+h+.02,z+.728,.247,.157,.12,headlight)
    if(!combine){
      f.box(s*1.008,1.631,-1.047,.614,.141,1.507,paint)
      f.box(s*.437,1.113,1.842,.254,.194,.187,headlight)
    }
  }
  f.loft([[y+h,w+.291,2.067,z],[y+h+.164,w+.132,1.932,z-.051]],paint,3)
  f.cyl(w*.37,y+h+.257,z-.421,.093,.186,amber,9)
  if(combine){
    f.box(0,2.221,-1.039,2.975,1.738,3.341,paint)
    f.loft([[3.078,2.573,2.22,-.856],[3.768,3.334,2.705,-1]],paint,2)
    f.box(0,3.769,-.992,3.261,.086,2.641,'#403524')
    f.box(0,.934,2.096,1.41,.471,1.55,paint)
    f.box(0,.599,3.015,5.901,.875,.671,paint)
    f.tube([-2.935,.879,3.689],[2.935,.879,3.689],.232,black,12)
    for(let j=-9;j<=9;j++){
      const a=j*.312
      f.tube([a,.571,3.096],[a,.293,4.279],.147,paint,5,.016)
      if(detail)f.tube([a,.511,3.79],[a,1.47,3.581],.039,black,4)
    }
    for(const y of [.513,1.47])f.tube([-2.86,y,3.67],[2.86,y,3.67],.049,black)
    f.tube([1.39,3,-2.4],[3.35,3.98,-2.714],.19,paint)
  }else{
    f.loft([[.693,1.003,2.29,.821],[1.414,1.077,2.222,.837],[1.543,.932,2.097,.837]],paint)
    f.box(0,1.086,1.953,.786,.57,.107,black)
    if(detail)for(let k=0;k<10;k++)f.box((k-4.5)*.074,1.079,2.013,.031,.507,.026,chrome)
    f.cyl(.383,1.937,.579,.082,1.57,black,8)
    f.cyl(.383,2.664,.579,.106,.103,chrome)
  }
}

function wheelPair(parent,mat,spec,z,radius,farm,detail){
  const group=new Group()
  const batch=new Batch()
  for(const s of [-1,1]){
    const hub=batch.at(s*spec.wheels[0],0,0)
    if(spec.knockOff)knockOffWheel(hub,s,radius,detail)
    else wheel(hub,s,radius,farm,detail)
  }
  const axle=batch.mesh(mat)
  group.add(axle)
  group.position.set(0,radius,z);parent.add(group)
  return {group,axle,radius}
}

// Open-sided Mall trolley: bench rows under a canopy roof, MALL TOUR board
// on the front. Driven by its own tour loop (src/simulation.js updateTrolley);
// passengers ride seated while the Guide narrates (src/tours.js).
function trolleyBody(f,v,spec,book,detail){
  const [w,l]=spec.size
  const paint=surface(v.color,K.paint),cream=surface('#f2e7c9',K.paint),dark=metal('#3c3a36')
  const bench=surface('#274435',K.wood),floor=surface('#5a4632',K.wood)
  f.box(0,.6,0,w,.48,l,rubber)
  f.box(0,.9,0,w*.96,.1,l*.97,floor)
  for(const s of [-1,1]){
    f.box(s*(w/2-.04),1.18,-.25,.07,.52,l-1.1,paint)
    f.box(s*(w/2-.04),1.5,-.25,.07,.13,l-1.1,cream)
    f.box(s*(w/2-.04),.82,l/2-.5,.07,.3,1.1,paint)
    f.box(s*(w/2-.04),.82,-l/2+.4,.07,.3,.9,paint)
  }
  f.box(0,1.22,l/2-.62,w*.94,.8,1.15,paint)
  f.box(0,1.98,l/2-.78,w*.88,.78,.06,glass)
  f.box(0,1.02,-l/2+.3,w*.94,.42,.55,paint)
  f.box(0,1.45,-l/2+.28,w*.9,.3,.06,'#f7ecd2')
  for(let i=0;i<4;i++){
    const z=l/2-1.65-i*1.35
    f.box(0,1.12,z,w-.55,.13,.48,bench)
    f.box(0,1.44,z-.27,w-.55,.52,.08,bench)
  }
  f.box(-.52,1.12,l/2-1.15,.62,.13,.5,bench)
  f.box(-.52,1.44,l/2-1.42,.62,.52,.08,bench)
  // Seated driver and tourists (static figures ride along with the body).
  const figure=(x,z,shirt,skin,s=1,hat=null)=>{
    const m=surface(shirt,K.cloth),sk=surface(skin,K.cloth),y0=(1-s)*1.12
    f.box(x,1.52*s+y0,z,.4*s,.54*s,.24*s,m)
    f.box(x,1.08*s+y0,z+.3*s,.34*s,.12*s,.5*s,surface('#3a3f4a',K.cloth))
    f.box(x,.82*s+y0,z+.5*s,.3*s,.42*s,.11*s,surface('#3a3f4a',K.cloth))
    f.ball(x,1.99*s+y0,z,.125*s,.145*s,.125*s,sk,7,5)
    if(hat==='cap'){f.cyl(x,2.11*s+y0,z,.13*s,.07*s,surface('#7a1f1f',K.cloth),9);f.box(x,2.07*s+y0,z+.14*s,.18*s,.03*s,.14*s,surface('#7a1f1f',K.cloth))}
    if(hat==='sun'){f.cyl(x,2.09*s+y0,z,.21*s,.025*s,surface('#e8d9a0',K.cloth),11)}
  }
  figure(-.52,l/2-1.15,'#7a1f1f','#caa07a',1,'cap')
  figure(-.42,l/2-1.65,'#2a9d8f','#8a5a3b',1,'cap')
  figure(.42,l/2-1.65,'#e76f51','#e8c39a',1,'sun')
  figure(-.42,l/2-3.0,'#e9c46a','#5d3a22',1)
  figure(.42,l/2-3.0,'#4a7fb5','#caa07a',.72)
  figure(.42,l/2-4.35,'#6a4a9e','#8a5a3b',1,'sun')
  figure(-.42,l/2-5.7,'#59835a','#e8c39a',1)
  if(detail)for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    f.tube([-0.55+Math.cos(a)*.19,1.52,l/2-1.05+Math.sin(a)*.19*.4],[-0.55+Math.cos(a+.78)*.19,1.52,l/2-1.05+Math.sin(a+.78)*.19*.4],.022,black,3)
  }
  for(const s of [-1,1])for(const z of [-l/2+.38,-l/6,l/6,l/2-.38])
    f.box(s*(w/2-.1),2.08,z,.09,1.55,.09,dark)
  f.box(0,2.86,0,w+.18,.08,l+.12,cream)
  f.box(0,2.74,0,w+.04,.14,l,paint)
  for(const s of [-1,1]){
    f.tube([s*(w/2-.3),1.2,l/2],[s*(w/2-.3),1.2,l/2+.07],.11,headlight,10)
    f.box(s*(w/2-.3),1.18,-l/2-.02,.2,.14,.05,surface('#d42a20',K.tail))
    f.box(s*(w/2-.06),1.9,l/2-.62,.05,.22,.32,black)
  }
  f.box(0,.78,l/2+.04,w*.72,.17,.09,chrome)
  f.box(0,.78,-l/2-.04,w*.72,.17,.09,chrome)
  book.write(f,0,2.5,l/2+.06,w-.35,.44,'MALL TOUR','#7a1f1f','#f7ecd2','bold','',.9,true)
}

// Surface train along local +z (front at +z), like every other vehicle:
// boiler, cab, tender, coaches.
function trainBody(f){
  const paint=surface('#274435',8),darkM=metal('#2b2e33'),roofM=surface('#4a4d52',5)
  const car=(cz,len,bodyM,windows=true)=>{
    f.box(0,1.85,cz,2.7,2.3,len,bodyM)
    f.box(0,3.12,cz,2.85,.28,len+.3,roofM)
    if(windows)for(const sd of [-1,1])for(let i=0;i<Math.floor(len/1.4);i++)
      f.box(sd*1.37,2.25,cz-len/2+.9+i*1.4,.06,.85,.85,lit('#ffd9a0',1.1))
    f.box(0,.55,cz,2.2,.7,len-.6,darkM)
    for(const dz of [-len/2+1.1,len/2-1.1])for(const sd of [-1,1])f.tube([sd*.95,.42,cz+dz],[sd*1.15,.42,cz+dz],.42,darkM,10)
  }
  f.tube([0,2.1,2.2],[0,2.1,7.2],.85,paint,14)
  f.box(0,1.85,7.45,2.5,2.2,.5,paint)
  f.box(0,3.15,4.4,2.6,.5,3.4,paint)
  f.cyl(0,3.35,6.6,.22,.9,darkM,8)
  f.ball(0,3.05,5.2,.4,.35,.4,metal('#8a6f3c'),9,6)
  f.box(0,2.5,1.4,2.6,2.9,2.2,paint)
  f.box(0,3.9,1.4,2.8,.3,2.5,roofM)
  for(const sd of [-1,1])f.box(sd*1.32,3.1,1.4,.06,.9,.9,lit('#ffe2b0',1.2))
  f.box(0,1.5,7.8,2.3,1.1,.35,darkM)
  f.box(0,2.6,7.85,.5,.5,.18,lit('#fff2cc',1.5))
  for(const [lz,r] of [[6.4,.5],[4.6,.62],[2.2,.62],[.4,.5]])for(const sd of [-1,1])f.tube([sd*.95,.42,lz],[sd*1.15,.42,lz],r,darkM,10)
  car(-2.4,5.2,surface('#333a36',8),false)
  f.ball(0,3.05,-2.4,1.05,.55,2.1,surface('#17181a',5),10,6)
  const coachM=surface('#5d2f28',8)
  car(-9.6,7.4,coachM);car(-17.8,7.4,coachM);car(-26,7.4,surface('#274435',8))
}
export function vehicleMesh(v,mat,book,detail){
  if(models[v.type].boat){
    const batch=new Batch(),g=new Group()
    boatBody(batch.at(),v,detail)
    const body=batch.mesh(mat);g.add(body)
    // Paddles and oars swing on their own; what they are fixed to rocks with the water.
    const arms=models[v.type].paddle?strokes(v).map(s=>{const b=new Batch();s.draw(b.at());const m=b.mesh(mat);m.position.set(...s.at);body.add(m);return [s,m]}):[]
    // Everybody aboard is a person of their own, and sits, stands, steers or paddles.
    const crew=detail?aboard(v).map((s,i)=>{
      const p={id:v.id+' crew '+i,dress:v.dress,speed:0,phase:i*2.1+(v.shade||0)*6,vest:s.paddles||v.type==='inflatable'?i:null,drives:s.hands,sits:s.hip&&!s.paddles?s.hip-s.floor:0,paddles:s.paddles&&{type:v.type}}
      const m=personMesh(p,mat,true);m.position.set(s.x,s.hip&&!s.paddles?s.floor:s.paddles?s.hip-.13:s.floor,s.z);m.rotation.y=s.yaw||0;body.add(m)
      return [p,m]
    }):[]
    g.userData.pose=time=>{
      body.rotation.z=v.roll||0;body.rotation.x=v.pitch||0
      for(const [s,m] of arms)s.move(m,v.stroke||0,v.pull||0)
      for(const [p,m] of crew){if(p.paddles){p.paddles.pull=v.pull||0;p.paddles.stroke=v.stroke||0}m.userData.pose(time||0)}
    }
    return g
  }
  if(v.type==='train'){
    const batch=new Batch(),g=new Group()
    trainBody(batch.at(0,0,11))
    const body=batch.mesh(mat);g.add(body)
    g.userData.pose=()=>{body.rotation.z=-(v.roll||0);body.rotation.x=v.pitch||0}
    return g
  }
  const batch=new Batch(),g=new Group(),spec=models[v.type]
  const farm=['tractor','combine'].includes(v.type)
  if(farm)implementBody(batch.at(),v,detail)
  else if(v.type==='trolley')trolleyBody(batch.at(),v,spec,book,detail)
  else if(v.type==='larkspur')larkspurBody(batch.at(),v,book,detail)
  else roadCar(batch.at(),v,spec,book,detail)
  const body=batch.mesh(mat)
  g.add(body)
  const [,front,rear,r,r2]=spec.wheels
  const axes=[wheelPair(g,mat,spec,front,r,farm,detail),wheelPair(g,mat,spec,rear,r2||r,farm,detail)]
  g.userData.pose=()=>{
    body.rotation.z=-(v.roll||0)
    body.rotation.x=v.pitch||0
    axes[0].group.rotation.y=v.steer||0
    for(const a of axes)a.axle.rotation.x=(v.odo||0)/a.radius
  }
  return g
}
