import {lit,metal,surface} from './mesh.js'
import {carHalf,doors,cars} from './metro.js'

const silver=surface('#bcc4ca',38),dark=surface('#151e28',46)
const rubber=surface('#192229',45),brushed=metal('#a9b3b8')
const shell=surface('#e4e7e3',46),interior=surface('#e7dfc8',46)
const steel=metal('#b9c8c7')
const yellow=metal('#edb541'),lamp=lit('#fff9dc',1.24),glass=surface('#adcbcf',41)
const pi=Math.PI
// Stripe and seat colours: DC blue, or New York's plain steel and blue-grey.
const liveries={dc:[surface('#29526c',38),surface('#327f92',45),surface('#55b1bc',45)],nyc:[surface('#8b9297',38),surface('#58789a',45),surface('#7f9fbe',45)]}
let [blue,cushion,headrest]=liveries.dc
export function setLivery(style){[blue,cushion,headrest]=liveries[style]||liveries.dc}
const sidePanel=(f,k,z)=>f.at(0,0,z*k,k===1?0:pi)
function rail(f,x){
  f.cyl(x,1.132,-.705,.023,2.218,steel,8)
  f.cyl(x,.042,-.705,.057,.066,brushed)
  f.cyl(x,2.206,-.705,.071,.076,brushed)
  f.tube([x,1.043,-.705],[x,1.043,-.162],.024,yellow,8)
  f.tube([x,1.043,-.162],[x,.424,-.162],.024,brushed,7)
}
function seat(f,x,width){
  const n=Math.round(width/.552),w=width/n
  f.box(x,.281,-.335,width,.345,.476,dark)
  f.box(x,.414,-.377,width,.069,.585,brushed)
  for(let j=0;j<n;j++){
    const p=f.at(x-width/2+w*(j+.5),0,0)
    p.box(0,.484,-.376,w-.022,.119,.488,cushion)
    p.box(0,.764,-.175,w-.024,.528,.125,cushion)
    p.box(0,1.009,-.177,w-.031,.083,.135,headrest)
    p.box(0,.453,-.618,w-.034,.05,.014,headrest)
  }
  for(const k of [-1,1])rail(f,x+k*(width/2+.015))
}

function cabinSide(f,clear,atlas,s){
  // All the openings are holes in the shell, including the exterior windows.
  f.box(0,2.269,0,19.34,.394,.124,silver)
  f.box(0,2.101,0,19.34,.068,.142,dark)
  f.box(0,-.184,0,19.34,.32,.134,silver)
  f.box(0,-.051,.084,19.34,.064,.038,brushed)
  f.box(0,2.319,.073,19.34,.106,.032,blue)
  for(const k of [-1,1]){
    const x=k*8.246
    f.box(x,1.038,0,2.855,2.08,.124,silver)
    f.box(x,1.242,.074,2.84,1.384,.028,dark)
    f.box(x,1.41,.094,2.27,.895,.035,surface('#20333e',38))
    atlas.panel(f,'m',x,.303,.073,.444,.441)
    atlas.panel(f,'number',x,2.224,.087,.695,.164)
    f.box(x,1.087,-.093,2.8,2.165,.107,interior)
    const wall=f.at(x,0,-.153,pi)
    atlas.panel(wall,'map'+s,0,1.5,.001,2.376,.468)
    seat(f,x,2.17)
  }
  for(const x of [-3,3]){
    f.box(x,.393,0,4.365,.796,.137,silver)
    f.box(x,1.947,0,4.365,.258,.137,dark)
    f.box(x,1.327,0,.15,1.075,.134,dark)
    f.box(x,.871,0,4.365,.181,.141,dark)
    f.box(x,1.812,0,4.365,.062,.133,brushed)
    f.box(x,.936,0,4.37,.055,.146,brushed)
    f.box(x,.712,.081,4.365,.138,.038,blue)
    f.box(x,.438,-.09,4.364,.859,.109,shell)
    f.box(x,.922,-.09,4.36,.087,.107,brushed)
    f.box(x,1.966,-.09,4.366,.287,.106,shell)
    for(let i=0;i<6;i++)f.box(x,.114+.082*i,.085,4.347,.023,.019,brushed)
    for(const k of [-1,1]){
      f.box(x+k*2.034,1.324,0,.29,1.45,.138,dark)
      f.box(x+k*1.9,1.382,-.072,.06,.893,.045,brushed)
      clear.panel(x+k*.99,1.383,0,1.821,.87,glass)
    }
    seat(f,x,3.625)
    atlas.panel(f,'head'+s,x,1.953,.072,2.139,.258,.098)
  }
  for(const x of doors){
    for(const k of [-1,1]){
      f.box(x+k*.842,1.036,0,.067,2.08,.148,rubber)
      f.box(x+k*.903,1.065,-.105,.065,2.116,.082,shell)
    }
    f.box(x,2.212,.091,1.58,.067,.046,lit('#fbba68',.96))
    f.box(x,2.091,-.136,1.84,.187,.14,interior)
    const inward=f.at(x,0,-.211,pi)
    atlas.panel(inward,'inside'+s,0,2.094,0,1.78,.2,.077)
    f.box(x,.019,0,1.62,.026,.28,brushed)
    f.box(x,.034,-.147,1.59,.008,.052,surface('#fccc52',46))
  }
  f.tube([-9.4,1.982,-.736],[9.4,1.982,-.736],.024,steel,7)
  for(let i=-8;i<=8;i+=1){
    f.tube([i,1.994,-.736],[i,2.238,-.736],.014,steel,6)
    const q=i+.37
    f.tube([q,1.987,-.736],[q-.059,1.802,-.736],.011,yellow,6)
    f.tube([q,1.987,-.736],[q+.059,1.802,-.736],.011,yellow,6)
    f.tube([q-.058,1.8,-.736],[q+.058,1.8,-.736],.018,yellow,7)
  }
}

function carEnd(f,atlas,s,outer,front){
  f.box(0,1.199,0,3.08,2.4,.146,silver)
  f.box(0,1.205,-.101,3.037,2.39,.096,interior)
  const inward=f.at(0,0,-.165,pi)
  inward.box(0,1.014,0,.914,2.016,.048,brushed)
  inward.box(0,1.45,.026,.687,.852,.048,dark)
  for(const k of [-1,1]){
    inward.box(k*.982,1.404,0,.78,.974,.07,dark)
    atlas.panel(inward,k===1?'night':'poster',k*.982,1.405,.037,.538,.878)
    inward.box(k*.627,1.036,.091,.039,2.057,.062,steel)
  }
  atlas.panel(inward,'inside'+s,0,2.138,.033,2.13,.265,.06)
  if(!outer){
    for(let i=0;i<3;i++)f.box(0,1.09,.087+i*.057,1.449,2.211,.04,rubber)
    return
  }
  f.box(0,1.474,.1,3.015,1.86,.134,dark)
  f.box(0,1.476,.184,2.674,1.12,.081,surface('#283e4e',38))
  f.box(0,.44,.147,2.86,.16,.131,blue)
  f.box(0,.007,.168,2.83,.23,.121,rubber)
  f.box(0,-.16,.188,.31,.244,.361,metal('#3c4141'))
  f.box(0,1.449,.249,.077,1.19,.053,rubber)
  for(const k of [-1,1]){
    f.box(k*1.216,.727,.195,.322,.176,.119,front?lamp:lit('#ff5343',1.1))
    f.tube([k*.09,1,.262],[k*.772,1.5,.263],.023,rubber,6)
    f.tube([k*.604,1.36,.256],[k*1.092,1.648,.256],.035,rubber,6)
  }
  atlas.panel(f,'head'+s,0,2.209,.184,2.067,.291,.149)
  atlas.panel(f,'number',0,.745,.176,.588,.175)
}

export function drawCar(f,clear,atlas,s,car){
  const q=f.at(car,0,0)
  q.box(0,-.171,0,19.292,.332,3.088,rubber)
  q.box(0,-.566,0,17.43,.41,2.633,surface('#42474a',38))
  q.flat(0,.011,0,19.32,3.064,surface('#707f86',45))
  q.box(0,2.378,0,19.355,.176,3.05,silver)
  q.box(0,2.493,0,18.21,.159,2.556,metal('#828e93'))
  q.box(0,2.274,0,19.19,.116,3.034,shell)
  for(const k of [-1,1]){
    q.box(0,2.198,k*1.115,19.12,.054,.304,bevel)
    q.box(0,2.153,k*1.115,19.074,.063,.212,lamp)
    q.box(0,2.201,k*.527,19.18,.058,.181,brushed)
    q.box(0,2.167,k*.527,19.16,.022,.137,rubber)
    q.box(0,.016,k*.778,19.052,.009,.032,shell)
    for(const x of [-7.676,-6.3,6.3,7.676]){
      q.tube([x,-.453,1.34*k],[x,-.453,1.49*k],.414,rubber,12)
      q.tube([x,-.453,1.46*k],[x,-.453,1.507*k],.221,brushed,10)
    }
    cabinSide(sidePanel(q,k,carHalf-.115),sidePanel(clear.at(car,0,0),k,carHalf-.115),atlas,s)
    carEnd(q.at(9.561*k,0,0,k*pi/2),atlas,s,car*k>0,k===-s)
  }
}

const bevel=metal('#b3aa95')
// Sliding leaves are a separate batch from the carriage. The opposite side
// remains closed, including while this platform's doors are fully retracted.
export function drawDoors(f,clear,atlas,side,leaf){
  for(const car of cars)for(const center of doors){
    const x=car+center+leaf*.404
    const q=f.at(x,0,side*(carHalf-.014))
    q.box(0,.461,0,.807,.883,.033,silver)
    q.box(0,1.944,0,.807,.247,.033,silver)
    for(const k of [-1,1]){
      q.box(.355*k,1.332,0,.103,1.024,.034,silver)
      q.box(.303*k,1.346,0,.054,.981,.04,rubber)
    }
    q.box(0,.898,0,.612,.075,.041,rubber)
    q.box(0,1.812,0,.612,.075,.041,rubber)
    q.box(0,.713,side*.018,.805,.132,.02,blue)
    q.box(-leaf*.388,1.049,0,.032,2.054,.064,rubber)
    q.box(0,.063,-side*.022,.766,.059,.017,surface('#f7bd46',46))
    q.box(0,.437,-side*.025,.706,.689,.028,interior)
    atlas.panel(q.at(0,0,-side*.031,side>0?pi:0),'stand',0,1.961,.001,.571,.133)
    clear.panel(x,1.365,side*(carHalf-.014),.584,.89,glass)
  }
}
