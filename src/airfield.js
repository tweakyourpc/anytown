import {K,lit,surface} from './mesh.js'

// Runways and taxiways on the ground, as terrain-following strips like roads.
// The map gives centre lines only, so widths are the usual built ones (45 m and 23 m);
// lengths, angles and the designations (04/22) are the map's own.
// Runways are pale concrete so they stand out from roads and read from the air; taxiways a shade darker.
const runwayTop=surface('#9f9c95',K.road),taxiTop=surface('#a3a098',K.road),concrete=surface('#aeaba3',K.road)
// Runway paint carries glass beads that send light back, so it reads brighter than the concrete by day and glows softly at night.
const white=lit('#ffffff',1.15),yellow=surface('#e8b13c',K.line)
const iron=surface('#3a3f42',K.metal),outline=surface('#1d1e20',K.line)
const warm=surface('#ffd9a0',K.bulb),blue=surface('#5b8cff',K.bulb)
// 3 by 5 cells, rows top to bottom, for runway designations painted on the pavement.
const DIGITS={
  '0':['111','101','101','101','111'],'1':['010','110','010','010','111'],
  '2':['111','001','111','100','111'],'3':['111','001','011','001','111'],
  '4':['101','101','111','001','001'],'5':['111','100','111','001','111'],
  '6':['111','100','111','101','111'],'7':['111','001','001','010','010'],
  '8':['111','101','111','101','111'],'9':['111','101','111','001','111'],
  'L':['100','100','100','100','111'],'C':['111','100','100','100','111'],'R':['110','101','110','101','101']}

// White paint on light concrete gets a black border, as on real concrete runways.
// The border is four strips around the paint, never under it, so nothing can show through from afar.
function mark(f,x,y,z,w,d,edge=.25){
  f.flat(x,y,z,w,d,white)
  f.flat(x-(w+edge)/2,y,z,edge,d+2*edge,outline)
  f.flat(x+(w+edge)/2,y,z,edge,d+2*edge,outline)
  f.flat(x,y,z-(d+edge)/2,w,edge,outline)
  f.flat(x,y,z+(d+edge)/2,w,edge,outline)
}
function frameAt(batch,p,q){
  return batch.at(p.x,0,p.z,Math.atan2(q.x-p.x,q.z-p.z))
}
// Figures are 60 ft tall and 20 ft wide, as painted on real runways.
const tall=18.3,wide=6.1
function figures(f,text,from){
  const chars=[...text],gap=4.6,cw=wide/3,ch=tall/5
  chars.forEach((c,di)=>{
    const glyph=DIGITS[c]
    if(!glyph)return
    const cx=((chars.length-1)/2-di)*(wide+gap)
    for(let row=0;row<5;row++)for(let col=0;col<3;col++)
      if(glyph[row][col]==='1'){
        const x=cx+(1-col)*cw,z=from+(4.5-row)*ch,e=.25,on=(r,c)=>glyph[r]?.[c]==='1'
        f.flat(x,.082,z,cw,ch,white)
        // Border only where the figure meets bare concrete. Columns run right to left in the frame.
        const R=!on(row,col-1),L=!on(row,col+1),T=!on(row-1,col),B=!on(row+1,col)
        if(R)f.flat(x+(cw+e)/2,.082,z,e,ch,outline)
        if(L)f.flat(x-(cw+e)/2,.082,z,e,ch,outline)
        if(T)f.flat(x,.082,z+(ch+e)/2,cw,e,outline)
        if(B)f.flat(x,.082,z-(ch+e)/2,cw,e,outline)
        // Outer corners close the border; inner corners stay white.
        for(const [h,v,sx,sz] of [[R,T,1,1],[L,T,-1,1],[R,B,1,-1],[L,B,-1,-1]])if(h&&v)f.flat(x+sx*(cw+e)/2,.082,z+sz*(ch+e)/2,e,e,outline)
      }
  })
}
// One designation (say 14L) painted to be read on the approach to its threshold: the letter
// first, just past the threshold bars, the number beyond it, top of the figures away from the pilot.
function numbers(batch,end,other,text){
  const f=frameAt(batch,end,other),[,digits,letter]=/^(\d{1,2})([LCR])?/.exec(text)||[]
  if(!digits)return
  const start=62
  if(letter){figures(f,letter,start);figures(f,digits.padStart(2,'0'),start+tall+6)}
  else figures(f,digits.padStart(2,'0'),start)
}
// Threshold stripes: eight longitudinal bars just inside the threshold.
function threshold(batch,end,other,width){
  const f=frameAt(batch,end,other),n=8
  for(let i=0;i<n;i++)mark(f,(i-(n-1)/2)*(width/(n+.5)),.078,26,1.8,45)
}
function light(batch,x,z,runway){
  const f=batch.at(x,0,z)
  f.box(0,.32,0,.16,.64,.16,iron)
  f.box(0,.72,0,.3,.22,.3,runway?warm:blue)
  if(runway)f.glow(0,.78,0,'#ffd9a0',8,.6)
}

export function drawAirfield(batch,item,world,lod){
  if(item.apron){
    batch.at().prism(item.apron,.045,0,concrete)
    return
  }
  const {points,width,ref}=item,runway=width>30
  const runways=runway?[]:(world.airfield||[]).filter(f=>f.width>30)
  const onRunway=(x,z)=>runways.some(f=>f.points.some((p,i)=>{
    if(!i)return false
    const a=f.points[i-1],dx=p.x-a.x,dz=p.z-a.z,l=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l))
    return Math.hypot(a.x+dx*t-x,a.z+dz*t-z)<f.width/2+3
  }))
  let along=0
  const total=points.reduce((s,p,i)=>i?s+Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z):0,0)
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],len=Math.hypot(b.x-a.x,b.z-a.z)
    if(!len)continue
    const f=frameAt(batch,a,b)
    f.flat(0,runway?.058:.052,len/2,width,len+2,runway?runwayTop:taxiTop)
    if(runway){
      for(const s of[-1,1])f.flat(s*(width/2-1.7),.072,len/2,.9,len,white)
      // The centre line runs between the numbers at each end.
      const clear=ref&&/[LCR]/.test(ref)?122:98
      for(let d=along+clear;d<along+len-14&&d<total-clear;d+=36)mark(f,0,.075,d-along+9,.9,18)
    }
    if(!runway){
      // The yellow centre line stops at the runway edge.
      const n=Math.max(1,Math.ceil(len/8))
      for(let k=0;k<n;k++){const t=(k+.5)/n;if(!onRunway(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))f.flat(0,.072,len*t,.3,len/n,yellow)}
    }
    if(lod<2){
      const ux=(b.x-a.x)/len,uz=(b.z-a.z)/len,off=width/2+(runway?2.5:1.6)
      for(let d=Math.ceil((30-along)/60)*60+along;d<along+len;d+=60){
        if(d<30)continue
        const t=(d-along)/len,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
        for(const [lx,lz] of [[x-uz*off,z+ux*off],[x+uz*off,z-ux*off]])if(runway||!onRunway(lx,lz))light(batch,lx,lz,runway)
      }
    }
    along+=len
  }
  if(!runway||total<450||!/^\d{1,2}/.test(ref||''))return
  const a=points[0],b=points.at(-1),[n1,n2]=ref.split('/')
  threshold(batch,a,b,width)
  threshold(batch,b,a,width)
  numbers(batch,a,b,n1)
  numbers(batch,b,a,n2||n1)
}
