import {Vector3} from 'three'
import {BAY} from './foundry.js'
import {ANIMALS} from './animals.js'
import {TAU,clamp} from './math.js'

// The lines of light around a design: rings on the floor, measures, a line to its name. Drawn over the picture in screen points.
export const glyphs={
  All:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',Vehicles:'M3 15v-3l3-1 2-4h8l2 4 3 1v3h-2m-10 0h6M9 15a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm10 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  Landmarks:'M4 20h16M5 20v-9m4 9v-9m6 9v-9m4 9v-9M3 11h18L12 4Z',Lighting:'M12 3v3M5 6l2 2m12-2-2 2M8 13a4 4 0 1 1 8 0c0 2-2 2-2 5h-4c0-3-2-3-2-5Zm2 8h4',
  Mailboxes:'M4 19v-8a4 4 0 0 1 8 0v8Zm4-12h8a4 4 0 0 1 4 4v8h-8M15 11h3V8',['National parks']:'m2 20 7-13 4 7 2-3 7 9ZM16 6a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z',
  ['Public building parts']:'M4 21V8l8-5 8 5v13M9 21v-7h6v7M9 10h6',Railroad:'M7 3h10v12H7zM7 9h10M9 21l2-6m4 6-2-6M6 18h12',
  ['Road Signs']:'M9 3h6l4 4v6l-4 4H9l-4-4V7Zm3 14v5M9 10h6',Seasonal:'m12 2 4 6h-2l4 5h-3l4 5H5l4-5H6l4-5H8Zm0 16v4',
  ['Street props']:'M3 12h18M5 12V8h14v4M6 12v7m12-7v7',Wildlife:'M8 13c-3 3-2 7 1 7 1.5 0 2-1 3-1s1.5 1 3 1c3 0 4-4 1-7-2-2-6-2-8 0ZM5 11a1.5 2 0 1 1 0-.1ZM10 7a1.5 2 0 1 1 0-.1ZM17 7a1.5 2 0 1 1 0-.1ZM22 11a1.5 2 0 1 1 0-.1Z',
  other:'m12 3 8 4.500v9L12 21l-8-4.500v-9Zm0 9 8-4.500M12 12v9m0-9L4 7.5'
}
export function feet(m){
  const inches=Math.round(m/.0254)
  return inches<36?inches+' in':inches<1200?Math.floor(inches/12)+' ft'+(inches%12?' '+inches%12+' in':''):Math.round(inches/12).toLocaleString('en-US')+' ft'
}
// What is worth knowing about a design, as [name, value].
export function factsOf(ex,{dimensions,scale=1,real:known},triangles){
  const real=v=>feet(v/scale),{x,y,z}=dimensions,animal=ANIMALS.find(a=>a.id===ex.species),bird=animal?.className==='Aves'
  const rows=known?Object.entries(known).map(([k,v])=>[k,feet(v)]):[['Height',real(y)],['Width',real(Math.min(x,z))],['Length',real(Math.max(x,z))]]
  if(scale<.98)rows.push(['Shown at','1 : '+(1/scale<10?(1/scale).toFixed(1):Math.round(1/scale))])
  else if(scale>1.02)rows.push(['Shown at',scale.toFixed(1)+' times its size'])
  if(animal)rows.push(['Lives',animal.where||animal.home],['Eats',animal.diet])
  rows.push(['Drawn from',Math.round(triangles).toLocaleString('en-US')+' triangles'])
  return {rows:rows.filter(r=>r[1]&&!(bird&&r[0]==='Width')),about:animal?.game||ex.note||'',latin:animal?.scientific||ex.latin||''}
}

const cyan=a=>'rgba(126,232,255,'+a+')',amber=a=>'rgba(255,190,92,'+a+')'
export function drawHud(c,{w,h,eye,size,scale,measure,angle,time,scan,solid,title,arc}){
  c.clearRect(0,0,w,h)
  // The rail on which the categories hang.
  if(arc){
    c.lineWidth=1.5;c.strokeStyle=cyan(.32);c.beginPath()
    for(let i=0;i<=40;i++){const k=(i/40-.5)*arc.span;c.lineTo(arc.x-k*k*arc.bend,arc.y+k*arc.step)}
    c.stroke();c.strokeStyle=amber(.9);c.lineWidth=3;c.beginPath();c.moveTo(arc.x,arc.y-13);c.lineTo(arc.x,arc.y+13);c.stroke()
  }
  if(!size)return
  const v=new Vector3(),at=(x,y,z)=>{v.set(BAY.x+x,y,BAY.z+z).project(eye);return [(v.x+1)*w/2,(1-v.y)*h/2]}
  const line=(pts,color,wide=1)=>{c.strokeStyle=color;c.lineWidth=wide;c.beginPath();for(const p of pts)c.lineTo(...p);c.stroke()}
  const R=Math.max(.55,Math.hypot(size.x,size.z)*.56),ring=(r,y,a0,a1,color,wide)=>line(Array.from({length:49},(_,i)=>{const a=a0+(a1-a0)*i/48;return at(r*Math.cos(a),y,r*Math.sin(a))}),color,wide)
  const calm=solid?.45:1
  ring(R,.045,0,TAU,cyan(.55*calm),1.2);ring(R*1.13,.045,0,TAU,cyan(.22*calm),1)
  for(let i=0;i<72;i++){const a=i*TAU/72-angle,b=i%9?1.03:1.085;line([at(R*Math.cos(a),.045,R*Math.sin(a)),at(R*b*Math.cos(a),.045,R*b*Math.sin(a))],cyan((i%9?.3:.8)*calm),i%9?1:1.6)}
  for(const [r,speed,long,color] of [[1.13,.5,.9,cyan(.9*calm)],[1.13,.5,.35,amber(.9*calm)],[1.21,-.33,1.7,cyan(.42*calm)]]){const a=time*speed+(long===.35?2.6:0);ring(R*r,.045,a,a+long,color,2.4)}
  const mid=at(0,size.y/2,0),reach=Math.abs(at(R,size.y/2,0)[0]-mid[0])*1.18
  if(!solid)for(const [k,a,n] of [[1,.13,3],[1.11,.08,60]]){
    c.strokeStyle=cyan(a);c.lineWidth=n===60?7:1.2;c.setLineDash(n===60?[2,reach*k*TAU/n-2]:[reach*1.3,reach*.550]);c.lineDashOffset=time*(n===60?9:-14)
    c.beginPath();c.arc(...mid,reach*k,0,TAU);c.stroke();c.setLineDash([])
  }
  // The plane of light in which it becomes solid.
  if(scan>=0){const y=size.y*clamp(scan)+.05;ring(R*.98,y,0,TAU,amber(.95),2.2);ring(R*.9,y,0,TAU,amber(.35),6)}
  c.font='600 13px '+'Arial,sans-serif';c.textBaseline='middle'
  const label=(text,x,y,align)=>{c.textAlign=align;const long=c.measureText(text).width,x0=align==='right'?x-long:align==='center'?x-long/2:x;c.fillStyle='rgba(3,14,22,.72)';c.fillRect(x0-6,y-10,long+12,20);c.fillStyle='#d9f8ff';c.fillText(text,x,y)}
  const low=at(-R*1.04,.045,0),high=at(-R*1.04,size.y,0)
  if(measure&&!solid&&low[1]-high[1]>24){
    line([low,high],cyan(.7));for(const p of [low,high])line([[p[0]-7,p[1]],[p[0]+7,p[1]]],cyan(.9),1.5)
    label(feet(size.y/scale),Math.max(low[0]-10,60),(low[1]+high[1])/2,'right')
  }
  if(title){
    const from=at(R*.5,size.y*.86,0),bend=Math.abs(from[1]-title[1]);line([from,[Math.min(from[0]+bend,title[0]-24),title[1]],title],cyan(.6),1.2)
    c.fillStyle='#ffbe5c';c.beginPath();c.arc(...from,3.5,0,TAU);c.fill();c.strokeStyle=amber(.5);c.beginPath();c.arc(...from,8+2*Math.sin(time*3),0,TAU);c.stroke()
  }
}
