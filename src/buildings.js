import {home} from './homes.js'
import {drawLook} from './styles.js'
import {drawOculus} from './oculus.js'
import {K,lit,metal,pane,surface,tint} from './mesh.js'
import {distance,direction,inside,random} from './math.js'
import {closestRoad} from './world.js'
import {brandOf,fuelBrands,bankBrands} from './brands.js'
import {kindOf} from './kinds.js'
import {pumpPrices} from './gasprices.js'
import {clockSign} from './clocksign.js'

const half=Math.PI/2, stone='#c9ad83',porcelain='#f9d9a3', iron=metal('#2d3034')
const palettes={
  diner:['#91231e','#fae7b3','#c03527'],shop:['#174137','#f6d999','#28614d'],
  cinema:['#741829','#ffecc2','#9f2930'],books:['#603123','#fce0aa','#7e4333'],
  cafe:['#782e19','#edcf91','#ca7b33'],inn:['#243749','#ddbf8b','#40526b'],
  drugstore:['#163e3b','#fff4d8','#337372'],laundry:['#264b62','#c2e8ee','#2e6875'],
  bank:['#464037','#e2c886','#675139'],market:['#7e3827','#f5d18b','#aa3f23']
}

function upper(f,book,x,y,w,h,rand,detail,residential=false){
  const litRoom=rand()<.54,id=4*rand.int(0,2)+(litRoom?rand.int(1,3):0)
  f.panel(x,y,.022,w,h,surface(0xffffff,K.window,litRoom?rand.range(.64,1.3):.08),book.window(id))
  if(!detail)return
  const edge=residential?'#e6dac1':'#3d3027'
  f.box(x,y-h/2-.061,.079,w+.32,.125,.25,residential?'#efe2c6':stone)
  f.box(x,y+h/2+.086,.061,w+.26,.177,.19,residential?edge:'#b79672')
  for(const sign of [-1,1]){
    f.box(x+sign*(w/2+.025),y,.055,.063,h+.05,.114,edge)
    if(residential)f.box(x+sign*(w/2+.198),y,.048,.245,h+.08,.08,surface('#234442',K.wood))
  }
  f.box(x,y+.15,.06,w,.045,.071,edge)
  f.box(x,y,.06,.033,h,.057,edge)
  if(!residential && rand()<.22){
    const y1=y-h/2+.15
    f.box(x+.05,y1,.193,w*.71,.31,.38,'#96938b')
    for(let k=0;k<5;k++)f.box(x,y1-.074+k*.035,.392,w*.49,.019,.025,iron)
    f.box(x+w*.34,y1,.403,.037,.06,.019,'#693727')
  }
}
function cornice(f,w,h,r,detail){
  const cap=r.pick(['#ba9e7a','#a0896b','#797066','#bf926c'])
  f.box(0,h,.055,w+.03,.18,.37,cap)
  f.box(0,h-.28,.04,w,.095,.26,cap)
  f.box(0,h-.51,.03,w,.073,.17,cap)
  if(!detail)return
  const count=Math.max(1,Math.floor(w/.42))
  for(let j=0;j<count;j++) f.box(w*((j+.5)/count-.5),h-.159,.115,.155,.18,.195,cap,true)
}
function fireEscape(f,w,floors){
  for(let j=0;j<floors;j++){
    const y=j*3.28
    f.box(0,y,.55,w,.109,1.12,iron)
    f.box(0,y+.81,1.08,w,.056,.054,iron)
    f.box(0,y+.32,1.08,w,.035,.042,iron)
    for(let k=0;k<=w/.23;k++)f.box(-w/2+k*.23,y+.4,1.08,.026,.86,.03,iron)
    for(const side of [-1,1]){
      const x=side*w/2
      f.box(x,y+.82,.54,.04,.05,1.1,iron)
      f.tube([x,y-.6,0],[x,y,1.06],.04,iron,5)
    }
    if(j+1===floors)break
    const a=(j%2?1:-1)*(w/2-.3)
    for(const z of [.165,.78]){
      f.tube([a,y,z],[-a,y+3.28,z],.054,iron,5)
      f.tube([a,y+.79,z],[-a,y+4.06,z],.029,iron,5)
    }
    for(let n=0;n<15;n++)f.box(a*(1-n/7.5),y+n*3.28/15,.48,.26,.046,.72,iron)
  }
  for(const s of [-1,1])f.box(s*.24,-.96,1,.04,1.91,.04,iron)
  for(let i=0;i<7;i++)f.box(0,-.27*i,1,.53,.033,.038,iron)
}

function awning(f,w,colors,striped){
  const n=Math.floor(w/.43)
  for(let i=0;i<n;i++){
    const x=-w/2+i*w/n,z=x+w/n,cloth=surface(striped&&i%2?colors[1]:tint(colors[2],i%2?.91:1),K.cloth)
    f.face([[x,2.94,1.2],[z,2.94,1.2],[z,3.62,0],[x,3.62,0]],cloth)
    f.panel((x+z)/2,2.827,1.2,w/n,.228,cloth)
    f.face([[x,2.714,1.2],[(x+z)/2,2.623,1.2],[z,2.714,1.2]],cloth)
  }
  for(const side of [-1,1]){
    const x=w/2*side
    f.face([[x,2.94,1.2],[x,3.62,0],[x,2.94,0]],colors[2])
    f.tube([x,2.27,0],[x,2.95,1.18],.028,iron,5)
  }
}

function marquee(f,book,w,detail){
  f.box(0,3.39,1.19,w,1.37,2.44,'#751827')
  for(const y of [2.72,2.88,3.94,4.1]){
    f.box(0,y,1.25,w+.22,.064,2.51,lit(y<3?'#ff983e':'#ff493e',1.62))
  }
  const face=f.at(0,0,2.427)
  book.write(face,0,3.42,.01,w-.25,.91,'L A S T   T R A I N   W E S T','#ffd591','#4a211c','bold','M A T I N E E    •    2   &   7   P M',1.14)
  for(const s of [-1,1]){
    const end=f.at(s*(w/2+.022),0,1.18,s*half)
    book.write(end,0,3.42,0,2.3,.91,'RIALTO','#ffc57d','#671628','bold','',1.13)
  }
  if(detail)for(let i=0;i<w/.26;i++){
    f.ball(.14-w/2+i*.26,2.807,2.5,.046,.054,.056,lit('#ffe1a8',2.2),5,3)
  }
  const column=f.at(w*.31,4.1,1.1,-.35)
  column.box(0,3.72,0,1.51,7.64,.47,'#612131')
  for(const s of [-1,1]){
    column.box(s*.727,3.76,0,.06,7.72,.54,lit('#ff372d',1.63))
    column.box(s*.632,3.76,.24,.026,7.52,.04,lit('#ffb932',1.42))
  }
  for(let i=0;i<6;i++){
    const char='RIALTO'[i],y=6.82-1.2*i
    const uv=book.tile('neon-'+char,128,128,(c,w,h)=>{
      c.fillStyle='#61142a';c.fillRect(0,0,w,h)
      c.textAlign='center';c.textBaseline='middle'
      c.font='bold 115px Arial';c.shadowBlur=14;c.shadowColor='#ff7b2a'
      c.fillStyle='#ffda81';c.fillText(char,64,70)
    })
    column.panel(0,y,.244,1.22,1.23,surface(0xffffff,K.sign,1.43),uv)
    column.glow(0,y,.34,'#ff5126',2.2,.19)
  }
  f.pool(0,2.6,7,'#ff762e',1.2)
}
function storefront(f,book,w,role,name,r,detail){
  const colors=palettes[role]||palettes.shop
  const trim=colors[0],ink=colors[1],entry=role==='cinema'?2:1.38
  const bay=(w-entry-1)/2
  f.box(0,.315,.18,w-.18,.49,.36,trim,true)
  f.box(0,2.97,.135,w-.27,.29,.27,trim)
  f.box(0,3.87,.17,w-.17,.65,.34,trim)
  f.box(0,4.248,.12,w+.04,.112,.53,stone)
  for(const side of [-1,1]){
    const x=side*(bay/2+entry/2+.115)
    f.panel(x,1.7,.082,bay,2.3,surface(0xffffff,K.window,1.14),book.shop(role))
    f.box(side*(w/2-.231),1.88,.151,.39,3.58,.303,trim)
    f.box(side*(entry/2+.045),1.63,.153,.122,2.79,.33,trim)
    f.box(x,.572,.234,bay+.15,.07,.19,stone)
    f.box(x,2.465,.182,bay,.059,.19,trim)
    const mullions=Math.ceil(bay/1.6)
    for(let j=1;j<mullions;j++)f.box(x+bay*(j/mullions-.5),1.73,.164,.058,2.49,.167,trim)
    if(!detail)continue
    for(let k=0;k<3;k++){
      const xp=x+bay*(k-1)/3
      f.box(xp,.334,.385,bay/3-.11,.32,.06,tint(trim,1.4))
      f.box(xp,.334,.426,bay/3-.165,.257,.022,trim)
      if(k===1){
        f.glow(xp,2.356,.36,'#ffc678',3,.28)
        f.pool(xp,1,5,'#ffbf66',1)
      }
    }
    f.box(side*(w/2-.23),.54,.24,.44,.75,.36,stone)
  }
  f.box(0,.155,.5,entry+.24,.12,.94,stone)
  f.box(0,1.55,.21,entry,2.74,.13,trim)
  f.panel(0,1.76,.283,entry-.23,1.98,surface(0xffffff,K.window,.89),book.shop(role))
  f.box(0,2.38,.306,entry,.06,.1,trim)
  if(entry>1.5)f.box(0,1.47,.33,.054,2.6,.078,trim)
  if(detail){
    f.box(entry*.34,1.24,.364,.044,.35,.109,metal('#cab888'))
    book.write(f,0,1.84,.34,.582,.235,'OPEN','#351e1a','#ff754c','bold','',1.62,true)
    f.box(0,2.865,.232,entry,.043,.31,lit('#ffe2a7',1.5))
    f.glow(0,2.768,.5,'#ffa73b',2.87,.32)
  }
  if(role==='cinema'){marquee(f,book,w-.6,detail);return}
  const hasCanopy=role!=='bank' && role!=='inn'
  if(hasCanopy)awning(f,w-.6,colors,['diner','cafe','market','laundry'].includes(role))
  const primary=role==='diner'?'June’s Diner':name.toUpperCase()
  book.write(f,0,3.865,.37,w-.45,.681,primary,trim,ink,role==='diner'?'italic bold':'bold','',.87)
  if(hasCanopy && detail){
    const txt=({diner:'BREAKFAST  •  LUNCH',shop:'HARDWARE   &   FEED',drugstore:'PRESCRIPTIONS',books:'USED   &   RARE'})[role]
    if(txt)book.write(f,0,2.835,1.22,Math.min(w*.56,4.33),.232,txt,colors[0],ink,'bold','',.6)
  }
  if(role==='diner' || role==='inn' || role==='drugstore'){
    const neon=role==='drugstore'?'#66ffc0':role==='diner'?'#ff4232':'#ffc55d'
    const t=f.at(w/2-.4,4,1.07,half-.089)
    t.box(0,.55,0,1.73,1.16,.184,'#28352f')
    const text=role==='diner'?'EAT':role==='inn'?'ROOMS':'Rx'
    for(const dir of [-1,1]){
      const v=t.at(0,0,0,dir>0?0:Math.PI)
      v.box(0,.55,.09,1.86,1.19,.032,lit(neon))
      book.write(v,0,.55,.114,1.79,1.117,text,'#211e1a',neon,'bold','',1.55)
      v.glow(0,.55,.2,neon,2.6,.27)
    }
    f.tube([w/2-.43,5.5,.06],[w/2-.43,5.13,1.77],.031,iron,6)
    f.pool(w/2,1.25,4,neon,.7)
  }
}

function parapet(f,w,d,h,r,detail){
  const roof=surface('#574e49',K.roof)
  f.flat(0,h+.018,0,w,d,roof)
  for(const s of [-1,1]){
    f.box(0,h+.181,s*(d/2-.087),w,.37,.175,'#6b4c3d',true)
    f.box(0,h+.398,s*(d/2-.087),w,.063,.239,'#ac9886',true)
    f.box(s*(w/2-.117),h+.185,0,.21,.37,d,'#745141',true)
    f.box(s*(w/2-.117),h+.398,0,.235,.063,d,'#97877a',true)
  }
  if(!detail)return
  const n=Math.ceil(w/4)
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*w/n,z=r.range(-d*.29,d*.22)
    f.box(x,h+.287,z,1.152,.55,1.23,metal('#807e72'),true)
    f.cyl(x,h+.579,z,.435,.07,iron)
    f.cyl(x,h+.635,z,.092,.1,'#958f84')
    for(let k=0;k<6;k++)f.at(x,h+.625,z,k*Math.PI/6).box(0,0,0,.023,.026,.86,metal('#8c857c'))
    f.tube([x,h+.115,z],[x,h+.115,-d*.45],.05,iron,6)
  }
  f.box(w*.32,h+.67,-d*.35,.86,1.34,.75,surface('#944e36',K.brick),true)
  f.box(w*.32,h+1.32,-d*.35,1.04,.155,.9,stone)
  for(const s of [-1,1])f.cyl(w*.32+s*.21,h+1.55,-d*.35,.12,.33,'#463734',8)
  f.box(-w*.245,h+.107,d*.29,2,.19,1.4,iron)
  for(let i=0;i<3;i++)f.box(-w*.245-.62+i*.62,h+.263,d*.29,.54,.162,1.17,pane('#797f7f'))
}

function pitched(f,w,d,h,rise,wall,color,barn=false){
  const roof=surface(color,barn?K.roof:K.shingle)
  for(const side of [-1,1]){
    const p=f.at(0,0,0,side>0?0:Math.PI)
    p.face([[-w/2,h,d/2],[w/2,h,d/2],[0,h+rise,d/2]],wall)
    const x=w/2+.39,z=d/2+.48
    p.face([[x,h-.16,z],[x,h-.16,-z],[0,h+rise,-z],[0,h+rise,z]],roof)
    p.tube([x,h-.16,z],[0,h+rise,z],.083,porcelain,6)
    p.tube([-x,h-.16,z],[0,h+rise,z],.083,porcelain,6)
    p.box(x,h-.174,0,.121,.16,z*2,porcelain)
  }
  f.box(0,h+rise,0,.2,.14,d+1,metal('#584b41'))
}

function porch(f,w){
  const white='#eee2c9'
  f.box(0,.28,.92,w,.38,1.87,surface('#93806a',K.wood),true)
  f.box(0,.157,2.143,1.94,.2,.78,stone,true)
  f.box(0,.29,1.94,1.95,.18,.48,stone,true)
  f.box(0,2.9,.94,w+.2,.24,2.12,surface('#475458',K.roof))
  f.box(0,2.82,1.97,w+.2,.156,.12,white)
  for(let i=0;i<4;i++){
    const x=(i/3-.5)*(w-.25)
    f.box(x,1.57,1.69,.127,2.71,.13,white)
    f.box(x,.75,1.69,.24,.75,.22,white)
  }
  for(const side of [-1,1]){
    f.box(side*w*.32,1.21,1.69,w*.303,.09,.115,white)
    for(let i=0;i<10;i++)f.box(side*w*(.18+.031*i),.85,1.69,.06,.8,.06,white)
  }
}

function ruralBuilding(f,b,book,r,lod){
  const {w,d,rise,role,name,color}=b,h=b.height-rise, close=!lod,barn=role==='barn'||role==='mill'
  const side=surface(color,K.wood,barn?1:0)
  f.box(0,h/2,0,w,h,d,side,true)
  pitched(f,w,d,h,rise,side,r.pick(['#434144','#465159','#55423b','#5a5d5a']),barn)
  const front=f.at(0,0,d/2)
  f.box(0,.26,0,w+.12,.51,d+.12,surface('#726b60',K.stone),true)
  if(barn){
    for(const s of [-1,1]){
      const p=front.at(s*1.93,0,.05)
      p.box(0,2.08,0,3.82,4.15,.17,surface(tint(color,.76),K.wood,1))
      for(const dir of [-1,1]){
        p.box(1.85*dir,2.1,.13,.124,4.17,.11,porcelain)
        p.tube([-1.85*dir,.2,.15],[1.85*dir,4.1,.15],.086,porcelain,5)
      }
      front.box(s*4.1,2.11,.23,.177,4.26,.15,porcelain)
      front.box(s*(w/2-.08),h*.5,.1,.26,h,.21,porcelain)
      for(let j=0;j<3;j++)upper(f.at(s*w/2,0,(j-1)*d*.29,s*half),book,0,h*.57,1.4,1.14,r,close)
    }
    front.box(0,4.32,.21,8.7,.212,.12,porcelain)
    book.write(front,0,h-.52,.1,Math.min(8,w*.78),1.04,name.toUpperCase(),'#722b20','#efe4c6','bold','',.41)
    f.box(0,b.height+.4,0,1.94,1.1,1.94,side)
    f.cyl(0,b.height+1.5,0,1.83,1.1,metal('#4c403b'),4,.07)
    for(let i=0;i<4;i++)f.at(0,b.height+.62,0,i*half).panel(0,0,.975,1,.5,lit('#ffa03e',.83))
  }else{
    for(let k=0;k<4;k++){
      const wall=f.at(0,0,0,k*half).at(0,0,(k%2?w:d)/2)
      const width=k%2?d:w
      for(let j=0;j<(h>4.25?2:1);j++){
        const y=j===0?1.65:h-1.38
        for(const s of [-1,1])upper(wall,book,s*width*.307,y,1.08,1.53,r,close,true)
        if(j===1)upper(wall,book,0,y,.99,1.44,r,close,true)
      }
    }
    front.box(0,1.38,.026,1.25,2.41,.12,'#ede7d4')
    front.panel(0,1.4,.093,1.04,2.19,'#813932')
    front.panel(0,1.93,.1,.71,.72,surface(0xffffff,K.window,.9),book.window(5))
    front.ball(.367,1.31,.139,.057,.06,.06,metal('#fdc365'))
    porch(front,Math.min(w-.4,9))
    front.box(0,2.62,.53,.19,.337,.19,lit('#ffcf85',1.57))
    front.glow(0,2.63,.63,'#ffb64b',2.8,.54)
    front.pool(0,1,5,'#ffbd5f',1)
    f.box(-w*.26,b.height-.6,-d*.23,.83,2.1,.79,surface('#925038',K.brick))
    if(role==='church'){
      f.box(0,b.height+.4,d*.33,3.4,4.9,3.4,side)
      f.cyl(0,b.height+5.25,d*.33,2.64,5.4,metal('#374447'),4,.08)
    }
  }
}


function mainStreet(f,b,book,r,lod){
  const {w,d,height:h,color,name,role,floors=1}=b
  const brick=surface(color,K.brick)
  f.box(0,h/2,0,w,h,d,brick,true)
  const front=f.at(0,0,d/2), detail=!lod
  if(role==='garage'){
    front.box(0,4.78,.214,w+.28,1.56,.521,'#ece2ca')
    book.write(front,0,4.77,.494,w-.38,1.41,name.toUpperCase(),'#224453','#f4e4cb','bold','TIRES   •   SERVICE   •   TOWING',.88)
    for(const x of [-w*.319,0,w*.319]){
      front.box(x,2.05,.088,w*.29,3.98,.185,surface('#465255',K.wood))
      front.panel(x,2.57,.188,w*.264,.71,surface(0xffffff,K.window,1.04),book.shop('garage'))
      for(let k=-2;k<=2;k++)front.box(x+k*w*.054,2.57,.208,.058,.74,.059,iron)
      front.box(x,3.97,.33,2.5,.075,.5,lit('#ffffdf'))
      front.glow(x,3.919,.4,'#fdf2c8',4,.37)
      front.pool(x,2,6,'#ffdaa0',1)
    }
  }else storefront(front,book,w,role,name,r,detail)
  for(let k=0;k<4;k++){
    const width=k%2?d:w
    const p=f.at(0,0,0,k*half).at(0,0,(k%2?w:d)/2)
    const n=Math.max(2,Math.floor(width/2.38))
    cornice(p,width,h,r,detail)
    for(let level=0;level<floors;level++){
      if(level===0 && k===0)continue
      const y=2.04+level*3.28+.51
      for(let i=0;i<n;i++){
        if(k===1 && role==='diner' && level===0 && (i===1||i===2||i===3||i===4))continue
        const x=width*((i+.5)/n-.5)
        upper(p,book,x,y,Math.min(1.48,width/n*.607),level?1.963:1.61,r,detail)
      }
      if(!level)continue
      p.box(0,y-1.54,.054,width,.09,.18,'#b09677')
    }
    if(k===1 && role==='diner'){
      book.write(p,0,2.67,.078,Math.min(width-4,8.6),2.62,'June’s','#81342b','#ffdaa2','bold italic','COFFEE    •    HOT PIE    •    SINCE 1954',.25)
      p.box(0,4.231,.219,2.35,.116,.451,lit('#ffbb7b',.87))
      p.glow(0,4.087,.34,'#ffc379',3,.37)
      p.pool(0,1,5,'#ef9542',.68)
    }
    if(!detail)continue
    for(const s of [-1,1]){
      p.box(s*(width/2-.133),h/2,.033,.224,h,.155,tint(color,1.18))
      if(s>0)p.cyl(s*(width/2-.324),h/2,.139,.054,h,iron,6)
    }
    if((k===0 && (role==='shop'||role==='inn') || k===2) && floors>2)fireEscape(p.at(-.65,4.86,.04),4.46,floors-1)
  }
  parapet(f,w,d,h,r,detail)
}

function mapped(f,world,b,book,r,lod){
  const house=b.kind===1||b.kind===6,h=b.height-b.rise,brand=house?null:brandOf(b.name)
  const goods=brand&&kindOf(b.name,b.trade)?.window||'market'
  const color=brand?brand.wall:r.pick(house?['#ced5cb','#cba979','#a2adaa','#d6cabc']:
    ['#a17a64','#844c3c','#b89779','#b9a186','#bcae98','#80786a','#944f3f'])
  const wall=surface(color,house?K.wood:brand?K.stone:K.brick)
  f.prism(b.points,0,h,wall,surface('#625d56',K.roof))
  const pts=b.points
  const cw=pts.reduce((sum,a,i)=>{const next=pts[(i+1)%pts.length];return sum+a.x*next.z-next.x*a.z},0)>0
  const front=b.front||closestRoad(world,b,95)
  let door=null,best=-Infinity
  const sides=[]
  for(let i=0;i<pts.length;i++){
    const a=pts[i],p=pts[(i+1)%pts.length]
    const x=(a.x+p.x)/2,z=(a.z+p.z)/2,w=distance(a,p)
    const yaw=direction(a,p)+(cw?1:-1)*half
    const q=f.at(x,0,z,yaw)
    if(b.rise>.1){
      const top=[b.x,h+b.rise,b.z]
      f.face([[a.x,h,a.z],[p.x,h,p.z],top],surface('#56433a',K.shingle))
    }
    if(w<2 || lod>1&&!brand)continue
    const side={q,w,x,z}
    sides.push(side)
    const towards=front?direction(side,front):0
    const score=Math.cos(towards-yaw)*7+Math.min(14,w)-(front?distance(side,front)*.58:0)
    if(score>best && w>3.3){door=side;best=score}
  }
  if(lod>1&&!brand)return
  for(const s of sides){
    const {q,w}=s
    const shop=s===door && (b.kind===3|| (b.kind===0&&b.height>=7)) && w>5.2 && h>=3.78
    if(brand){
      q.box(0,h-.15,.095,w,.27,.22,tint(brand.wall,.77))
      if(brand.band)q.box(0,h-.43,.069,w,.32,.16,brand.band)
      if(s===door){marketFront(q,book,w,h,brand,lod,goods);if(fuelBrands.has(brand.key))drawPumps(q,book);if(bankBrands.has(brand.key))drawBankSign(q,book,w)}
      else if(lod<2&&w>6&&w<30){
        const span=Math.min(12,w*.76)
        q.panel(0,1.68,.028,span,1.86,surface(0xffffff,K.window,.8),book.shop(goods))
        for(let j=1;j<span/1.65;j++)q.box(j*1.65-span/2,1.68,.067,.08,1.86,.08,iron)
      }
      continue
    }
    if(shop)storefront(q,book,Math.min(18,w-.1),'mapped',b.name,r,!lod)
    else if(s===door){
      q.box(0,1.15,.051,1.3,2.35,.129,'#4b3e2f')
      q.panel(0,1.36,.122,1,1.53,surface(0xffffff,K.window,.67),book.window(7))
      if(house&&b.address)book.digits(q,0,2.53,.14,.186,b.address,'#f1ead7','#1d2a31')
      if(b.name)book.write(q,0,2.661,.14,Math.min(8,w-.21),.56,b.name,'#204040','#edd5ac','bold','',.76,true)
    }
    const floors=Math.max(1,Math.floor(h/3.04)), columns=Math.min(18,Math.floor(w/2.64))
    const baseH=shop?4.15:h/floors
    for(let j=0;j<Math.min(24,floors);j++){
      const y=j===0?baseH*.54:baseH+(h-baseH)*(j-.5)/(floors-1)
      for(let k=0;k<columns;k++){
        const x=w*((k+.5)/columns-.5)
        if(!j && s===door && Math.abs(x)<(shop?9.7:1.46))continue
        upper(q,book,x,y,Math.min(1.57,w/columns*.52),Math.min(1.77,h/floors*.51),r,
          !lod && j<4 && w<55,house)
      }
    }
    q.box(0,h-.117,.048,w,.162,.217,stone,true)
  }
}

export function drawBuilding(batch,b,book,world,lod){
  // Nobody lives inside an airport's boundary: a small building there is a shed or booth with a flat roof.
  // Checked here because map pieces (and more of the boundary) keep arriving after the town is set up.
  if(b.kind===1&&world.aerodromes?.length&&!b.airfieldChecked){
    b.airfieldChecked=true
    const c={x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2}
    if(Number.isFinite(c.x)&&world.aerodromes.some(ring=>inside(c,ring)))Object.assign(b,{kind:0,rise:0,plan:null})
  }
  const r=random(b.seed)
  if(b.pavilion){
    // Entrances, vents and kiosks that stand on the city's plazas.
    const f=batch.at(),h=Math.min(b.height,3.8)
    f.prism(b.points,0,h-.5,surface('#27343b',K.glass),null);f.prism(b.points,h-.5,.5,surface('#5c6468',K.paint));f.prism(b.points,h-.72,.2,lit('#ffe2b0',.9),null)
    for(let i=0;i<b.points.length;i++){const p=b.points[i],q=b.points[(i+1)%b.points.length],n=Math.max(1,Math.round(Math.hypot(q.x-p.x,q.z-p.z)/2.2));for(let k=0;k<n;k++)f.box(p.x+(q.x-p.x)*k/n,h/2,p.z+(q.z-p.z)*k/n,.12,h,.12,surface('#7d878b',K.metal))}
    return
  }
  if(b.oculus){drawOculus(batch,b,book,lod);return}
  if(b.style){home(batch.at(),b,book,lod,world);return}
  if(b.look){drawLook(batch.at(),b,book,lod,world);return}
  if(world.osm){ mapped(batch.at(),world,b,book,r,lod);return }
  const f=batch.at(b.x,0,b.z,b.yaw)
  if(lod===2){
    f.box(0,(b.height-b.rise)/2,0,b.w,b.height-b.rise,b.d,surface(b.color,K.brick),true)
    if(b.rise)pitched(f,b.w,b.d,b.height-b.rise,b.rise,b.color,'#515054')
    return
  }
  f.shade(0,0,b.w*1.44,b.d*1.36,.79)
  if(b.rise)ruralBuilding(f,b,book,r,lod)
  else mainStreet(f,b,book,r,lod)
}

// Pump island in front of fuel-brand stores: regular in cream, diesel in
// green, priced from the live state averages (src/gasprices.js).
function drawPumps(q,book){
  const prices=pumpPrices(),fmt=v=>'$'+Number(v).toFixed(2)
  q.box(0,3.02,3.1,5.6,.14,2.7,surface('#e8e2d2',K.paint))
  for(const s of [-1,1])q.box(s*2.45,1.6,2.4,.12,3,.12,metal('#2d3034'))
  for(const p of [
    {x:-1.5,price:fmt(prices.diesel),fg:'#3ddc68',bg:'#0d2b16',sub:'DIESEL',body:'#1f6b3a'},
    {x:1.5,price:fmt(prices.regular),fg:'#fff4cc',bg:'#2e3a36',sub:'REGULAR',body:'#b33324'},
  ]){
    q.box(p.x,.48,3.1,1.5,.16,1.1,'#8f8a80')
    q.box(p.x,1.15,3.1,.62,1.35,.42,surface(p.body,K.paint))
    q.box(p.x,1.15,3.32,.5,.62,.03,'#ded7c1')
    book.write(q,p.x,1.32,3.345,.46,.5,p.price,p.bg,p.fg,'bold',p.sub,.92,true)
  }
}
// Freestanding LED time/temperature monument sign beside the entrance,
// like the classic bank signs. Values come from src/clocksign.js (game
// clock + live temperature), refreshed whenever tiles rebuild.
function drawBankSign(q,book,w){
  const x=w/2+2.4
  q.box(x,.5,3.6,3.3,1,.55,surface('#9a958a',K.stone))
  q.box(x,1.85,3.6,3.4,1.7,.3,'#14161a')
  for(const dir of [0,Math.PI]){
    const p=q.at(x,0,3.6,dir)
    if(clockSign.time)book.write(p,0,2.18,.17,2.6,.58,clockSign.time,'#14161a','#ff4b3a','bold','',.95,true)
    if(clockSign.temp)book.write(p,0,1.48,.17,2.6,.5,clockSign.temp,'#14161a','#ffb020','bold','',.95,true)
  }
}
function marketFront(q,book,w,h,b,lod,goods){
  const anchor=/^(publix|walmart|target|winndixie|homedepot|lowes)$/.test(b.key)
  const arcade=/^(publix|walgreens|cvs)$/.test(b.key)
  const sign=Math.min(w*.88,anchor?14:10.4),height=sign/4
  const width=Math.min(w,sign+2.3)
  const roof=Math.max(4.1+height,Math.min(h,8)+(anchor?2:.56))
  const band=b.band||b.plate||b.ink
  const deep=arcade?2.75:1.36
  q.box(0,roof-1.8,deep/2,width,3.6,deep,b.wall)
  q.box(0,roof+.04,deep/2,width+.43,.32,deep+.32,tint(b.wall,.87))
  q.box(0,roof-3.52,deep/2,width+.27,.2,deep+.23,band)
  if(arcade){
    const m=b.key==='publix'?surface('#7b7768',K.shingle):surface('#985139',K.shingle)
    q.face([[-width*.55,roof+.2,deep+.4],[width*.55,roof+.2,deep+.4],[width*.32,roof+1.41,-1],[-width*.32,roof+1.41,-1]],m)
    for(const side of [-1,1])q.face([[side*width*.55,roof+.2,deep+.4],[side*width*.32,roof+1.41,-1],[side*width*.55,roof+.2,-1]],m)
  }
  const y=roof-1.74
  q.box(0,y,deep+.045,sign+.16,height+.16,.138,tint(b.wall,.7))
  book.brand(q,0,y,deep+.135,sign,height,b)
  if(lod>1)return
  const glass=Math.min(w-.5,anchor?24:15)
  q.box(0,1.54,.13,glass,3.08,.25,'#364241')
  const bays=Math.max(2,Math.round(glass/3.2))
  for(let k=0;k<bays;k++){
    const x=glass*((k+.5)/bays-.5)
    q.panel(x,1.6,.265,glass/bays-.12,2.61,surface(0xffffff,K.window,.95),book.shop(goods))
  }
  q.box(0,2.57,.31,glass,.105,.137,iron)
  q.box(0,.12,.31,glass,.24,.42,iron)
  q.box(0,1.38,.42,2.85,2.76,.37,'#35525a')
  for(const side of [-1,1]){
    q.panel(side*.67,1.36,.613,1.23,2.51,surface(0xffffff,K.window,.67),book.shop(goods))
    q.box(side*(width/2-.28),(roof-3.5)/2,deep-.28,.53,roof-3.5,.57,b.wall)
    q.box(side*(width/2-.28),.47,deep-.28,.77,.94,.82,tint(b.wall,.74))
    if(arcade&&width>10)q.box(side*width*.18,(roof-3.5)/2,deep-.28,.41,roof-3.5,.47,b.wall)
  }
  q.box(0,.069,deep/2,Math.min(w,glass+2),.13,deep+1.47,surface('#b5ae9c',K.stone))
  if(!lod)for(const x of [-2.2,2.2]){
    q.cyl(x,.54,deep+.61,.098,1.08,anchor?band:'#ebaf35',7)
    q.pool(x,deep,6,'#ffe3ac',.89)
  }
}
