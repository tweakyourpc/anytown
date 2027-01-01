import {K,surface} from './mesh.js'

// Runways and taxiways on the ground, as terrain-following strips like roads.
// The map gives centre lines only, so widths are the usual built ones (45 m and 23 m);
// lengths, angles and the designations (04/22) are the map's own.
const asphalt=surface('#3d3d3f',K.road),concrete=surface('#8f8c85',K.road)
const white=surface('#e9e7df',K.line),yellow=surface('#e8b13c',K.line)
const iron=surface('#3a3f42',K.metal)
const warm=surface('#ffd9a0',K.bulb),blue=surface('#5b8cff',K.bulb)
// 3 by 5 digits, rows top to bottom, for runway designations painted on the pavement.
const DIGITS={
  '0':['111','101','101','101','111'],'1':['010','110','010','010','111'],
  '2':['111','001','111','100','111'],'3':['111','001','011','001','111'],
  '4':['101','101','111','001','001'],'5':['111','100','111','001','111'],
  '6':['111','100','111','101','111'],'7':['111','001','001','010','010'],
  '8':['111','101','111','101','111'],'9':['111','101','111','001','111']}

function frameAt(batch,p,q){
  return batch.at(p.x,0,p.z,Math.atan2(q.x-p.x,q.z-p.z))
}
// One designation (say 04) painted to be read on the approach to its threshold:
// first digit on the pilot's left, top of the figures away from the pilot.
function numbers(batch,end,other,text){
  const f=frameAt(batch,end,other),cell=2.3,gap=2.3,wide=3*cell,chars=[...text]
  chars.forEach((ch,di)=>{
    const glyph=DIGITS[ch]
    if(!glyph)return
    const cx=((text.length-1)/2-di)*(wide+gap)
    for(let row=0;row<5;row++)for(let col=0;col<3;col++)
      if(glyph[row][col]==='1')f.flat(cx+(1-col)*cell,.082,150+(4-row)*cell,cell*.92,cell*.92,white)
  })
}
// Threshold stripes: eight longitudinal bars just inside the threshold.
function threshold(batch,end,other,width){
  const f=frameAt(batch,end,other),n=8
  for(let i=0;i<n;i++)f.flat((i-(n-1)/2)*(width/(n+.5)),.078,26,1.8,45,white)
}
function light(batch,x,z,runway){
  const f=batch.at(x,0,z)
  f.box(0,.32,0,.16,.64,.16,iron)
  f.box(0,.72,0,.3,.22,.3,runway?warm:blue)
  if(runway)f.glow(0,.78,0,'#ffd9a0',5,.5)
}

export function drawAirfield(batch,item,world,lod){
  if(item.apron){
    batch.at().prism(item.apron,.045,0,concrete)
    return
  }
  const {points,width,ref}=item,runway=width>30
  let along=0
  const total=points.reduce((s,p,i)=>i?s+Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z):0,0)
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],len=Math.hypot(b.x-a.x,b.z-a.z)
    if(!len)continue
    const f=frameAt(batch,a,b)
    f.flat(0,.055,len/2,width,len+2,asphalt)
    if(!lod&&runway){
      for(const s of[-1,1])f.flat(s*(width/2-1.7),.072,len/2,.9,len,white)
      for(let d=along+20;d<along+len-14;d+=36)f.flat(0,.075,d-along+9,.9,18,white)
    }
    if(!lod&&!runway)f.flat(0,.072,len/2,.3,len,yellow)
    if(lod<2){
      const ux=(b.x-a.x)/len,uz=(b.z-a.z)/len,off=width/2+(runway?2.5:1.6)
      for(let d=Math.ceil((30-along)/60)*60+along;d<along+len;d+=60){
        if(d<30)continue
        const t=(d-along)/len,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
        light(batch,x-uz*off,z+ux*off,runway)
        light(batch,x+uz*off,z-ux*off,runway)
      }
    }
    along+=len
  }
  if(lod||!runway||total<700||!/^\d{2}/.test(ref||''))return
  const a=points[0],b=points.at(-1),[n1,n2]=ref.split('/')
  threshold(batch,a,b,width)
  threshold(batch,b,a,width)
  numbers(batch,a,b,n1)
  numbers(batch,b,a,n2||n1)
}
