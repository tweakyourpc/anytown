import {CanvasTexture,LinearMipmapLinearFilter} from 'three'
import {K,surface} from './mesh.js'

// One atlas for the current pair of trains and the station visible through
// the windows. Repaint on a service or station change, never on a clock tick.
const white='#fff8e6',brown='#302924',ink='#10171e',amber='#ffc460'
const size=2048
function fill(c,x,y,w,h,color){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
function text(c,s,x,y,px,width,color=white,align='left',weight=700){
  c.textAlign=align;c.textBaseline='middle'
  c.fillStyle=color;c.font=weight+' '+px+'px Arial, sans-serif'
  c.fillText(s,x,y,width)
}
function disk(c,x,y,r,route){
  c.fillStyle=route.colour;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  text(c,route.name[0],x,y+2,r*1.27,r*1.6,['S','Y'].includes(route.name[0])?ink:'#fff','center',900)
}
function poster(c,w,h,night){
  fill(c,0,0,w,h,night?'#203549':'#f6cc82')
  c.fillStyle=night?'#ffe7a4':'#e96944'
  c.beginPath();c.arc(w*.68,h*.37,78,0,Math.PI*2);c.fill()
  text(c,night?'NIGHT OWL':'THE MALL',w/2,63,60,w-44,night?white:'#492a2b','center',900)
  text(c,night?'SEE THE CITY AFTER DARK':'A WALK THROUGH HISTORY',w/2,117,20,w-44,night?white:'#50282b','center')
  for(const [k,col] of (night?['#466e88','#2c526c','#0e202e']:['#db9054','#b4442e','#392b34']).entries()){
    c.fillStyle=col
    c.beginPath();c.moveTo(0,h)
    for(let j=0;j<=16;j++){
      c.lineTo(w*j/16,h*(.52+.11*k+.066*Math.sin(j*.32+2*k)))
    }
    c.lineTo(w,h);c.fill()
  }
  const col=night?'#0d1721':'#35272a'
  fill(c,64,h*.54,37,h*.3,col)
  c.fillStyle=col;c.beginPath();c.moveTo(64,h*.54);c.lineTo(82,h*.29);c.lineTo(101,h*.54);c.fill()
  for(let i=0;i<10;i++)fill(c,136+i*23,h*.64,13,h*.18,col)
  fill(c,121,h*.61,w-140,27,col)
  fill(c,0,h*.79,w,h*.22,col)
  text(c,'WASHINGTON  •  DC',w/2,h*.89,28,w-44,white,'center')
}
const templates={
  entrance:[0,0,1024,176],wall:[1024,0,1024,176],
  m:[0,176,256,256],exit:[256,176,768,180],steps:[1024,176,1024,180],
  hall1:[0,432,1024,208],'hall-1':[1024,432,1024,208],
  head1:[0,640,1024,140],'head-1':[1024,640,1024,140],
  inside1:[0,780,1024,140],'inside-1':[1024,780,1024,140],
  map1:[0,920,1024,204],'map-1':[1024,920,1024,204],
  poster:[0,1124,420,640],night:[420,1124,420,640],
  city:[0,1764,840,201],network:[840,1124,568,530],number:[840,1654,480,128],
  stand:[1320,1654,544,128],exitSmall:[840,1782,1024,140],up:[1410,1124,180,440]
}
export class MetroSigns{
  constructor(){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    this.c=canvas.getContext('2d')
    this.texture=new CanvasTexture(canvas)
    this.texture.minFilter=LinearMipmapLinearFilter
    this.texture.anisotropy=4
    this.stamps=new Map()
    this.paint('poster','day',(c,w,h)=>poster(c,w,h,false))
    this.paint('night','night',(c,w,h)=>poster(c,w,h,true))
    this.paint('m','M',(c,w,h)=>{
      fill(c,0,0,w,h,brown)
      text(c,'M',128,101,194,222,white,'center',900)
      text(c,'metro',128,216,47,214,white,'center')
    })
    this.label('exit','↑  Exit to street',brown,white)
    this.label('up','↑',brown,white)
    this.label('exitSmall','↑  STREET  EXIT',brown,white)
    this.label('number','7128',ink,white)
    this.label('stand','Stand clear','#842b21',white)
  }
  paint(id,stamp,draw){
    if(this.stamps.get(id)===stamp)return
    this.stamps.set(id,stamp)
    const c=this.c,[x,y,w,h]=templates[id]
    c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip()
    fill(c,0,0,w,h,brown)
    draw(c,w,h)
    c.restore()
    this.texture.needsUpdate=true
  }
  label(id,str,bg,fg){
    this.paint(id,str,(c,w,h)=>{
      fill(c,0,0,w,h,bg)
      text(c,str,w*.5,h*.53,h*.64,w*.92,fg,'center')
    })
  }
  panel(f,id,x,y,z,width,height,boost=0){
    const [u,v,w,h]=templates[id]
    const a=(u+3)/size,b=(u+w-3)/size,l=1-(v+h-3)/size,r=1-(v+3)/size
    f.panel(x,y,z,width,height,surface(0xffffff,K.sign,boost),[[a,l],[b,l],[b,r],[a,r]])
  }
  update(stop,trains,riding,metro){
    const lines=stop.lines
    this.paint('network',stop.name,(c,w,h)=>{
      fill(c,0,0,w,h,'#e7e2d3')
      fill(c,0,0,w,72,brown)
      text(c,'Washington   /   Metrorail',22,38,36,w-42)
      c.save()
      c.translate(w*.55,307)
      c.scale(.102,.102)
      for(const [i,paths] of metro.segments.entries()){
        c.lineWidth=96;c.lineJoin='round'
        c.strokeStyle=metro.lines.find(l=>l.track===i).colour
        for(const {points} of paths){
          c.beginPath()
          for(const p of points)c.lineTo(p.x,p.z)
          c.stroke()
        }
      }
      for(const station of metro.stations){
        c.beginPath()
        c.arc(station.point.x,station.point.z,station===stop?133:62,0,Math.PI*2)
        c.fillStyle=station===stop?amber:white;c.fill()
        c.strokeStyle=ink;c.lineWidth=28;c.stroke()
      }
      c.restore()
      text(c,stop.name,17,504,26,500,ink)
      metro.lines.forEach((l,i)=>disk(c,39,115+52*i,22,l))
    })
    for(const id of ['entrance','wall']){
      this.paint(id,stop.name,(c,w,h)=>{
        fill(c,0,0,w,h,brown)
        fill(c,0,h-13,w,13,'#bea98d')
        const span=lines.length*91
        text(c,stop.name,34,h*.49,99,w-88-span)
        lines.forEach((l,i)=>disk(c,w-span+i*91+20,h*.48,39,l))
      })
    }
    this.label('city',stop.name,brown,white)
    this.paint('steps',stop.name,(c,w,h)=>{
      text(c,'↓  Trains',35,h*.52,110,415)
      lines.forEach((l,i)=>disk(c,w-66-96*(lines.length-i-1),h/2,43,l))
    })
    for(const train of trains){
      const {line,next,end,dir,side}=train
      const code=line.name+end+next
      this.paint('hall'+side,code,(c,w,h)=>{
        fill(c,0,0,w,h,ink)
        fill(c,0,0,15,h,line.colour)
        disk(c,91,102,55,line)
        text(c,end,185,74,83,w-210)
        text(c,'Next   '+next,186,161,48,w-222,amber)
      })
      this.paint('head'+side,code,(c,w,h)=>{
        fill(c,0,0,w,h,'#100f0d')
        disk(c,82,70,54,line)
        text(c,end.toUpperCase(),165,74,94,w-198,amber,'left',900)
      })
      const label=train===riding?'Next stop   '+next:line.name+'   /   '+end
      this.label('inside'+side,label,'#101612',amber)
      this.paint('map'+side,code,(c,w,h)=>{
        fill(c,0,0,w,h,'#efeadd')
        const stations=dir===1?line.stations:[...line.stations].reverse()
        const space=(w-144)/(stations.length-1)
        fill(c,62,99,w-124,10,line.colour)
        for(const [i,name] of stations.entries()){
          const x=72+space*i
          disk(c,x,104,13,{colour:name===next?ink:line.colour,name:' '})
          text(c,name,x,i%2?154:52,28,space*1.72,ink,'center')
        }
      })
    }
  }
}
