import {hash,random} from './math.js'

// Drawing for the Times Square screens, and a poster for any show. The real
// title and theater go on a design of the game's own: a mood in color, light
// and simple shapes, never a show's real logo or artwork.
const TAU=Math.PI*2
export const sans='"Arial Black",Impact,"Helvetica Neue",Arial,sans-serif',plain='"Helvetica Neue",Arial,sans-serif',serif='Georgia,"Times New Roman",serif'
export function fade(c,x0,y0,x1,y1,...stops){
  const g=c.createLinearGradient(x0,y0,x1,y1)
  stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s))
  return g
}
export function glow(c,x,y,r,inner,outer='rgba(0,0,0,0)'){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,inner);g.addColorStop(1,outer)
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
export function word(c,text,x,y,size,color,{font=sans,align='center',weight=900,style='',width=0,skew=0}={}){
  c.save();c.translate(x,y);if(skew)c.transform(1,0,-skew,1,0,0)
  c.font=`${style} ${weight} ${size}px ${font}`
  if(width){const w=c.measureText(text).width;if(w>width)c.scale(width/w,1)}
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(text,0,0);c.restore()
}
export const disc=(c,x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
// Fills the whole picture; w or h of 0 makes the fade run straight up or across.
export const back=(c,w,h,...stops)=>{c.fillStyle=fade(c,0,0,w,h,...stops);c.fillRect(0,0,4096,4096)}
export function skyline(c,w,y,h,color,seed=1){
  c.fillStyle=color
  for(let x=0,i=seed;x<w;i++){const v=Math.abs(Math.sin(i*12.9)*43758)%1,b=w*(.018+.03*v),t=h*(.3+.7*(Math.abs(Math.sin(i*78.2)*9631)%1));c.fillRect(x,y-t,b,t);if(v>.75)c.fillRect(x+b/2-2,y-t-h*.2,4,h*.2);x+=b}
}

const motifs={
  rays(c,w,h,a){for(let i=0;i<18;i++){c.fillStyle=a;c.globalAlpha=.12+.2*(i%2);c.beginPath();c.moveTo(w/2,h*.36);c.arc(w/2,h*.36,w+h,i*TAU/18,(i+.55)*TAU/18);c.fill()}c.globalAlpha=1},
  sun(c,w,h,a){const r=Math.min(w,h)*.34;for(let i=0;i<9;i++){c.save();c.beginPath();c.rect(0,h*.34-r+i*r*.24,w,r*(.21-i*.015));c.clip();disc(c,w/2,h*.34,r,a);c.restore()}},
  stars(c,w,h,a,r){for(let i=0;i<90;i++)disc(c,r()*w,r()*h*.75,Math.min(w,h)*(.002+.008*r()*r()),i%4?'#fff':a)},
  spot(c,w,h,a){c.globalAlpha=.4;c.fillStyle=a;for(const x of [.2,.8]){c.beginPath();c.moveTo(w*(x-.03),0);c.lineTo(w*(x+.03),0);c.lineTo(w*(1.18-x),h*.62);c.lineTo(w*(.82-x),h*.62);c.fill()}c.globalAlpha=1;glow(c,w/2,h*.58,Math.min(w,h)*.5,'rgba(255,255,230,.5)')},
  curtain(c,w,h,a){const n=Math.round(w/h*16)+8;for(let i=0;i<n;i++){c.fillStyle=fade(c,w*i/n,0,w*(i+1)/n,0,'rgba(0,0,0,.5)',a,'rgba(0,0,0,.5)');c.fillRect(w*i/n,0,w/n+1,h)}},
  bulbs(c,w,h,a){const u=Math.min(w,h)/9;for(let x=u/2;x<w;x+=u)for(let y=u/2;y<h*.5;y+=u){glow(c,x,y,u*.6,a);disc(c,x,y,u*.16,'#fff')}},
  waves(c,w,h,a){c.strokeStyle=a;c.lineWidth=Math.min(w,h)*.022;for(let j=0;j<9;j++){c.globalAlpha=.25+j*.08;c.beginPath();for(let i=0;i<=40;i++)c.lineTo(w*i/40,h*(.1+j*.055)+Math.sin(i*.42+j*.8)*h*.035);c.stroke()}c.globalAlpha=1},
  skyline(c,w,h,a){glow(c,w*.5,h*.4,Math.max(w,h)*.5,a);skyline(c,w,h*.62,h*.42,'rgba(0,0,0,.62)',9)},
  moon(c,w,h,a,r){motifs.stars(c,w,h,a,r);const u=Math.min(w,h);glow(c,w/2,h*.3,u*.5,a);disc(c,w/2,h*.3,u*.21,'#fff8e4')},
  stripes(c,w,h,a){c.save();c.transform(1,0,-.4,1,0,0);c.fillStyle=a;const u=Math.min(w,h)*.16;for(let x=-u;x<w+h;x+=u*2)c.fillRect(x,0,u,h);c.restore()},
  confetti(c,w,h,a,r){for(let i=0;i<120;i++){c.save();c.translate(r()*w,r()*h*.7);c.rotate(r()*TAU);c.fillStyle=[a,'#fff','#ffd83d','#ff4f9a','#4fd8ff'][i%5];const u=Math.min(w,h)*(.015+.025*r());c.fillRect(-u,-u*.4,u*2,u*.8);c.restore()}},
  tiles(c,w,h,a,r){const u=Math.min(w,h)/8;for(let x=0;x<w;x+=u)for(let y=0;y<h*.62;y+=u){c.globalAlpha=.08+.7*r()*r();c.fillStyle=a;c.fillRect(x+1,y+1,u-2,u-2)}c.globalAlpha=1},
  windows(c,w,h,a,r){const u=Math.min(w,h)/7;for(let x=u*.4;x<w-u*.5;x+=u)for(let y=u*.4;y<h*.6;y+=u*1.2){c.fillStyle=r()<.18?a:'rgba(255,255,255,.07)';c.fillRect(x,y,u*.6,u*.8)}},
  smoke(c,w,h,a,r){for(let i=0;i<26;i++){c.globalAlpha=.32;glow(c,r()*w,h*(.1+.5*r()),Math.min(w,h)*(.12+.24*r()),a)}c.globalAlpha=1},
  notes(c,w,h,a,r){const u=Math.min(w,h);c.fillStyle=c.strokeStyle=a;c.lineWidth=u*.014;for(let i=0;i<9;i++){const x=w*(.08+.86*r()),y=h*(.14+.42*r()),s=u*(.03+.025*r());disc(c,x,y,s,a);c.beginPath();c.moveTo(x+s*.9,y);c.lineTo(x+s*.9,y-s*4.4);c.lineTo(x+s*2.4,y-s*3.4);c.stroke()}},
}
const type={bold:{font:sans,weight:900},book:{font:serif,weight:700},slant:{font:serif,weight:700,style:'italic'},clean:{font:plain,weight:800},typed:{font:'"Courier New",monospace',weight:700}}
// Mood for the shows we know: background, accent, shapes, lettering.
const moods={
  'hamilton':['#3b2a10','#b98a35','#ffe9b0','rays','book'],'the lion king':['#7a1c05','#f07a12','#ffd24a','sun','bold'],'wicked':['#021a12','#0c6b45','#8dffb0','smoke','book'],
  'chicago':['#050505','#3a0008','#ff3040','spot','bold'],'aladdin':['#120a45','#3c2aa8','#ffcf4a','stars','slant'],'the book of mormon':['#0b4fa8','#5db7ff','#fff6b8','rays','bold'],
  'hadestown':['#160303','#8a1d08','#ff9a3d','smoke','book'],'six':['#1a0033','#7a16c8','#ffd23f','spot','bold'],'mj the musical':['#0a0a12','#33334a','#f4f6ff','spot','bold'],
  '& juliet':['#ff2f92','#7a2cff','#ffe95c','confetti','bold'],'the great gatsby':['#071c1a','#0f4d47','#f0cd7a','rays','book'],'the outsiders':['#1c0f08','#b0481a','#ffc070','sun','bold'],
  'stranger things: the first shadow':['#050208','#3a0410','#ff2a2a','windows','book'],'harry potter and the cursed child':['#0d0a18','#3b2f52','#ffcf6b','moon','book'],
  'maybe happy ending':['#0a2b4a','#2f8fb5','#ffc9a0','windows','clean'],'just in time':['#0b1030','#a01f3c','#ffd98a','bulbs','slant'],'buena vista social club':['#0c4a4a','#e0662a','#ffe08a','notes','bold'],
  'oh, mary!':['#2a0b2e','#8c2458','#ffd0e4','curtain','slant'],'operation mincemeat':['#1d2a1a','#5a6b3a','#ffe9a8','stripes','typed'],'schmigadoon!':['#2a7a3a','#8fd04a','#fff2a0','confetti','slant'],
  'the lost boys':['#08020f','#4a0a3a','#ff4a5a','moon','bold'],'the rocky horror show':['#120008','#7a0018','#ff3a4a','curtain','slant'],'the fantasticks':['#2c1a4a','#8a5ab0','#ffe6a0','moon','slant'],
  'dolly: a true original musical':['#a8155c','#ff6fb0','#ffe48a','bulbs','slant'],'galileo':['#050a24','#1d3a7a','#ffdf8a','stars','book'],'much ado about nothing':['#5a0f3a','#e0567a','#ffe3b0','confetti','book'],
  'a few good men':['#0a1626','#2a4566','#f2f5fa','stripes','clean'],'paranormal activity':['#020506','#0f2a2e','#b8fff2','windows','typed'],'downstate':['#26323a','#7a8a8c','#fff0c0','skyline','clean'],
  'inter alia':['#101014','#6b1a2a','#ffffff','tiles','clean'],'860':['#0a1a2c','#d0602a','#fff1d6','skyline','bold'],'purple rain':['#12002e','#5a18b8','#e6c8ff','waves','book'],
  "it's a wonderful life: a live radio play":['#0c2038','#3f78a8','#fff2c8','moon','slant'],'blue man group: a new holiday surprise':['#00103a','#0a5cff','#8fe0ff','waves','bold'],
}
const spare=[['#1a0638','#7a1a8a','#ffcf5a'],['#04202c','#0f7a8a','#ffe9b0'],['#2c0a06','#b03a1a','#ffe0a0'],['#0a1a08','#3a7a2a','#f4ffb0'],['#0a0a24','#3a3ab0','#ffd0f0'],['#24100a','#8a5a2a','#fff0d0']]
export function moodOf(title){
  const known=moods[title.toLowerCase()]
  if(known)return known
  const n=hash(title),m=Object.keys(motifs)
  return [...spare[n%spare.length],m[(n>>>4)%m.length],Object.keys(type)[(n>>>9)%4]]
}
// Break a title into the lines that let it be set largest.
export function setTitle(c,text,width,height,{font,weight,style=''}){
  const words=text.split(' ');let best={size:0,lines:[text]}
  c.font=`${style} ${weight} 100px ${font}`
  const long=words.map(t=>c.measureText(t).width),space=c.measureText(' ').width
  for(let cuts=0;cuts<1<<Math.min(words.length-1,8);cuts++){
    const lines=[[]];let run=0,most=0
    words.forEach((t,i)=>{
      if(i&&cuts>>(i-1)&1){lines.push([]);run=0}
      run+=long[i]+(lines.at(-1).length?space:0);lines.at(-1).push(t);most=Math.max(most,run)
    })
    const size=Math.min(width/most*100,height/(lines.length*1.02),height*.62)
    if(size>best.size*1.04)best={size,lines:lines.map(l=>l.join(' '))}
  }
  return best
}
const months=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC']
const short=iso=>months[+iso.slice(5,7)-1]+' '+ +iso.slice(8)
export function status(show,now=Date.now()){
  if(show.opens&&Date.parse(show.opens)>now)return 'OPENS '+short(show.opens)
  if(show.closes&&Date.parse(show.closes)-now<120*864e5)return 'THROUGH '+short(show.closes)
  return 'NOW ON BROADWAY'
}
export const poster=(show,now)=>(c,w,h)=>{
  const [a,b,ink,shape,letters]=moodOf(show.title),tall=h>w,u=Math.min(w,h)
  back(c,0,h,a,b,a);motifs[shape](c,w,h,ink==='#ffffff'?b:ink,random(show.title))
  const top=tall?h*.4:h*.2
  c.fillStyle=fade(c,0,top-h*.16,0,h*(tall?.62:.5),'rgba(0,0,0,0)','rgba(0,0,0,.62)');c.fillRect(0,top-h*.16,w,h)
  const [main,sub]=show.title.split(/:\s+/),room=tall?h*(sub?.34:.42):h*(sub?.42:.52),t=type[letters],{size,lines}=setTitle(c,letters==='bold'?main.toUpperCase():main,w*.88,room,t)
  const mid=top+room/2+(tall?h*.02:0)
  lines.forEach((l,i)=>word(c,l,w/2,mid+(i-(lines.length-1)/2)*size*1.02,size,ink,{...t,width:w*.9}))
  if(sub)word(c,sub.toUpperCase(),w/2,mid+lines.length*size*.51+h*.045,Math.min(u*.09,h*.075),'#fff',{font:plain,weight:700,width:w*.86})
  word(c,show.theater.toUpperCase(),w/2,h*(tall?.905:.86),u*(tall?.085:.09),'#fff',{font:plain,weight:700,width:w*.88})
  word(c,status(show,now),w/2,h*(tall?.955:.945),u*.068,ink,{font:plain,weight:800,width:w*.88})
}
// Three titles in lights.
export const marquee=(shows,today)=>(c,w,h)=>{
  back(c,0,h,'#22060d','#7a1023','#22060d')
  for(let x=22;x<w;x+=44)for(const y of [22,h-22])disc(c,x,y,10,'#ffe6a0')
  for(let y=66;y<h-44;y+=44)for(const x of [22,w-22])disc(c,x,y,10,'#ffe6a0')
  word(c,'ON BROADWAY NOW',w/2,h*.2,h*.13,'#fff3d8',{font:plain,weight:800})
  for(let i=0;i<Math.min(3,shows.length);i++){
    const s=shows[(today*3+i*11+2)%shows.length],x=w*(.19+i*.31),{size,lines}=setTitle(c,s.title.split(/:\s+/)[0].toUpperCase(),w*.27,h*.42,type.book)
    lines.forEach((l,j)=>word(c,l,x,h*.52+(j-(lines.length-1)/2)*size,size,'#ffd670',{...type.book,width:w*.28}))
    word(c,s.theater.toUpperCase(),x,h*.83,h*.075,'#fff',{font:plain,weight:700,width:w*.27})
  }
}
