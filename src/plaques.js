// Reading panels beside the roads of a national park. Every one belongs to a Wikipedia
// article about something near by, and stands where the nearest road passes it.
import {deck,groundY} from './elevation.js'
import {Batch,K,surface} from './mesh.js'
import {blocked,closestRoad} from './world.js'
import {direction,distance,forward,project,random} from './math.js'

const dull=/^(list|timeline|geology|history) of|landslide|murder|crash|accident|earthquake|census|high school|elementary/i,most=22,apart=16
const quiet=/^(motorway|ramp)$/
export function wayside(world,rows,units=d=>Math.round(d)+' m'){
  const out=[]
  for(const a of rows){
    if(out.length>=most)break
    if(!a.name||dull.test(a.name)||out.some(p=>p.title===a.name))continue
    const road=closestRoad(world,a,a.park?400:2600)
    if(!road||quiet.test(road.road.kind||''))continue
    const s=road.road,yaw=s.yaw,away=distance(road,a)
    let best=null
    for(const along of [0,7,-7,14,-14,24,-24,38,-38,55,-55]){
      for(const side of [1,-1]){
        const mid=forward(road,yaw,along),near=closestRoad(world,mid,3)
        if(!near||deck(near.road,near.t)>1.2)continue
        const across=forward(near,near.road.yaw,0,side*(near.road.width/2+(near.road.sidewalk?3.2:2))),out2=direction(near,across)
        if(best||blocked(world,across,1)||[...world.streets.near(across,14)].some(q=>project(across,q.a,q.b).d<q.width/2+1.2))continue
        // The panel stands on the side of the road the subject is on.
        if(away>14&&Math.cos(direction(near,a)-out2)<-.1)continue
        if(out.some(p=>distance(p,across)<apart)||Math.abs(groundY(world,across)-groundY(world,near))>1.1)continue
        best={x:across.x,z:across.z,yaw:direction(across,near)}
      }
      if(best)break
    }
    if(!best)continue
    // The reader stands on the road's side of it and looks past it at the subject.
    const reader=forward(best,best.yaw,1.25),far=Math.round(away)
    out.push({...best,title:a.name,sub:a.note||(far>45?units(far)+' from here':'You are standing by it'),wikipedia:a.wikipedia,seed:a.name,reader})
  }
  return out
}
// Text cut into lines that fit.
function lines(c,text,width,limit){
  const out=[];let line=''
  for(const word of text.split(' ')){
    const next=line?line+' '+word:word
    if(line&&c.measureText(next).width>width){out.push(line);line=word}else line=next
  }
  out.push(line)
  if(out.length>limit){out.length=limit;out[limit-1]=out[limit-1].slice(0,-1)+'…'}
  return out
}
function panel(c,w,h,p,park){
  const r=random(p.seed)
  c.fillStyle='#e9e2cd';c.fillRect(0,0,w,h)
  c.fillStyle='#1f1b17';c.fillRect(0,0,w,h*.36)
  c.fillStyle='#f6f1e2';c.textBaseline='top'
  c.font='bold 27px Georgia, serif'
  lines(c,p.title,w-24,2).forEach((t,i)=>c.fillText(t,12,9+i*28,w-24))
  // A small landscape in the park's own flat colours.
  const y=h*.36,g=h*.44
  c.fillStyle='#c9dcdf';c.fillRect(0,y,w,g)
  c.fillStyle='#f0c987';c.beginPath();c.arc(w*r.range(.2,.8),y+g*.34,15,0,7);c.fill()
  for(const [color,base,rough] of [['#8fa6a4',.42,.3],['#6d8676',.6,.22],['#46614c',.8,.12]]){
    c.fillStyle=color;c.beginPath();c.moveTo(0,y+g)
    for(let x=0;x<=w;x+=16)c.lineTo(x,y+g*(base-rough*r()))
    c.lineTo(w,y+g);c.fill()
  }
  c.fillStyle='#2b2621';c.font='19px Georgia, serif';c.fillText(p.sub,12,h*.83,w*.52)
  c.textAlign='right';c.font='italic 17px Georgia, serif';c.fillText(park,w-12,h*.835,w*.42);c.textAlign='left'
}
export function plaqueMesh(world,book,material){
  const b=new Batch(),post=surface('#3b2f27',K.metal),frame=surface('#2c2520',K.metal)
  for(const p of world.plaques){
    const f=b.at(p.x,groundY(world,p),p.z,p.yaw),uv=book.tile('plaque|'+p.title,320,208,(c,w,h)=>panel(c,w,h,p,world.park))
    for(const s of [-1,1])f.box(s*.42,.4,-.08,.07,.86,.07,post)
    // Tilted towards the reader, low enough to look over.
    const lo=[.72,.3],hi=[1.12,-.36],w=.62
    f.face([[-w,lo[0],lo[1]],[w,lo[0],lo[1]],[w,hi[0],hi[1]],[-w,hi[0],hi[1]]],surface(0xffffff,K.sign,.1),uv)
    f.face([[w,lo[0]-.04,lo[1]],[-w,lo[0]-.04,lo[1]],[-w,hi[0]-.04,hi[1]],[w,hi[0]-.04,hi[1]]],frame)
    f.face([[-w,lo[0]-.04,lo[1]],[w,lo[0]-.04,lo[1]],[w,lo[0],lo[1]],[-w,lo[0],lo[1]]],frame)
    for(const s of [-1,1])f.face([[s*w,lo[0]-.04,lo[1]],[s*w,hi[0]-.04,hi[1]],[s*w,hi[0],hi[1]],[s*w,lo[0],lo[1]]],frame)
  }
  const mesh=b.mesh(material);mesh.frustumCulled=false
  return mesh
}
// Puts the panels into the world: to read, to bump into, and with the view kept open.
export function installPlaques(world,rows,units){
  world.plaques=wayside(world,rows,units)
  world.clearings=[...(world.clearings||[]),...world.plaques.flatMap(p=>[{x:p.x,z:p.z,r:8},...[14,26].map((d,i)=>({...forward(p,p.yaw+Math.PI,d),r:9+i*3}))])]
  for(const p of world.plaques)world.places.push({role:'plaque',name:p.title,x:p.reader.x,z:p.reader.z,yaw:p.yaw+Math.PI,wikipedia:p.wikipedia})
  return world.plaques
}
