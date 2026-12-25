import {CanvasTexture,LinearFilter,LinearMipmapLinearFilter} from 'three'

// The advertising sheet for Times Square. Every product, show and slogan is
// invented. Four wide 4:1 pictures, four at 2:1, four square, eight tall.
const TAU=Math.PI*2,sans='"Arial Black",Impact,"Helvetica Neue",Arial,sans-serif',plain='"Helvetica Neue",Arial,sans-serif',serif='Georgia,"Times New Roman",serif'
function fade(c,x0,y0,x1,y1,...stops){
  const g=c.createLinearGradient(x0,y0,x1,y1)
  stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s))
  return g
}
function glow(c,x,y,r,inner,outer='rgba(0,0,0,0)'){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,inner);g.addColorStop(1,outer)
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function word(c,text,x,y,size,color,{font=sans,align='center',weight=900,style='',width=0,skew=0}={}){
  c.save();c.translate(x,y);if(skew)c.transform(1,0,-skew,1,0,0)
  c.font=`${style} ${weight} ${size}px ${font}`
  if(width){const w=c.measureText(text).width;if(w>width)c.scale(width/w,1)}
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(text,0,0);c.restore()
}
const disc=(c,x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
const back=(c,w,h,...stops)=>{c.fillStyle=fade(c,0,0,w,h,...stops);c.fillRect(0,0,w,h)}
function skyline(c,w,y,h,color,seed=1){
  c.fillStyle=color
  for(let x=0,i=seed;x<w;i++){const v=Math.abs(Math.sin(i*12.9)*43758)%1,b=w*(.018+.03*v),t=h*(.3+.7*(Math.abs(Math.sin(i*78.2)*9631)%1));c.fillRect(x,y-t,b,t);if(v>.75)c.fillRect(x+b/2-2,y-t-h*.2,4,h*.2);x+=b}
}
function bottle(c,x,y,h,glass,label,text){
  const w=h*.27
  c.fillStyle=glass;c.beginPath();c.moveTo(x-w*.2,y-h*.5);c.lineTo(x+w*.2,y-h*.5);c.lineTo(x+w*.22,y-h*.26)
  c.quadraticCurveTo(x+w*.55,y-h*.12,x+w*.48,y+h*.08);c.quadraticCurveTo(x+w*.38,y+h*.18,x+w*.5,y+h*.3);c.lineTo(x+w*.46,y+h*.5);c.lineTo(x-w*.46,y+h*.5);c.lineTo(x-w*.5,y+h*.3)
  c.quadraticCurveTo(x-w*.38,y+h*.18,x-w*.48,y+h*.08);c.quadraticCurveTo(x-w*.55,y-h*.12,x-w*.22,y-h*.26);c.fill()
  c.fillStyle='#f5f1e6';c.fillRect(x-w*.24,y-h*.54,w*.48,h*.05)
  c.fillStyle=label;c.fillRect(x-w*.47,y-h*.06,w*.94,h*.17);word(c,text,x,y+h*.03,h*.1,'#fff',{font:serif,style:'italic',width:w*.8})
  c.fillStyle='rgba(255,255,255,.35)';c.fillRect(x-w*.32,y-h*.1,w*.07,h*.55)
}
const bubbles=(c,w,h,n,color)=>{for(let i=0;i<n;i++)disc(c,(i*97.3)%w,(i*57.7)%h,2+(i*7)%13,color)}
const bulbs=(c,w,h,step,color)=>{
  for(let x=step/2;x<w;x+=step)for(const y of [step/2,h-step/2])disc(c,x,y,step*.24,color)
  for(let y=step*1.5;y<h-step;y+=step)for(const x of [step/2,w-step/2])disc(c,x,y,step*.24,color)
}

const wides=[
  (c,w,h)=>{back(c,w,h,'#ff2a1f','#c40010','#8d0010');bubbles(c,w,h,90,'rgba(255,255,255,.17)');word(c,'Fizz Cola',w*.44,h*.45,310,'#fff',{font:serif,style:'italic',weight:700});word(c,'THE COLD ONE',w*.44,h*.83,70,'#ffd9c9');for(const x of [.8,.9])bottle(c,w*x,h*.52,h*.86,'#4a0a08','#ff3a2a','Fizz')},
  (c,w,h)=>{back(c,0,h,'#17104a','#6a2f8d','#ff7b52','#ffc56e');for(let i=0;i<90;i++)disc(c,(i*331)%w,(i*71)%(h*.5),1.5+i%3,'rgba(255,255,255,.8)');disc(c,w*.83,h*.4,120,'#fff2cf');skyline(c,w,h,h*.35,'#1b0f33',5);word(c,'LUNA AIR',w*.06,h*.36,210,'#fff',{align:'left',skew:.18});word(c,'nonstop to somewhere better',w*.065,h*.66,84,'#ffe6c4',{align:'left',font:plain,weight:500});c.fillStyle='#fff';c.beginPath();c.moveTo(w*.62,h*.3);c.lineTo(w*.74,h*.2);c.lineTo(w*.755,h*.215);c.lineTo(w*.7,h*.32);c.lineTo(w*.72,h*.46);c.lineTo(w*.705,h*.46);c.lineTo(w*.67,h*.34);c.lineTo(w*.635,h*.36);c.fill()},
  (c,w,h)=>{back(c,0,h,'#22060d','#7a1023','#22060d');for(let i=0;i<9;i++)glow(c,w*(i+.5)/9,h*.5,260,'rgba(255,170,60,.2)');bulbs(c,w,h,44,'#ffe6a0');word(c,'THE LAST TRAIN WEST',w/2,h*.42,190,'#ffd670',{font:serif,width:w*.86});word(c,'THE NEW AMERICAN MUSICAL   ★   NOW ON BROADWAY',w/2,h*.74,66,'#fff3d8',{font:plain,weight:700})},
  (c,w,h)=>{back(c,w,0,'#00c2d6','#1763ff','#6b2cff');skyline(c,w,h,h*.62,'rgba(6,14,60,.55)',11);skyline(c,w,h,h*.36,'rgba(6,14,60,.75)',31);word(c,'ANYTOWN, USA',w*.5,h*.38,240,'#fff',{style:'italic',skew:.1});word(c,'GO ANYWHERE. REALLY, ANYWHERE.',w*.5,h*.74,78,'#ffe26a',{font:plain,weight:800})},
]
const lands=[
  (c,w,h)=>{back(c,w,h,'#d8ff2a','#7dff3a');c.fillStyle='#0c0f14';for(let i=0;i<7;i++){c.save();c.translate(w*(.5+i*.09),0);c.transform(1,0,-.5,1,0,0);c.fillRect(0,0,28,h*1.2);c.restore()}word(c,'RUN',w*.05,h*.32,230,'#0c0f14',{align:'left',skew:.2});word(c,'THE CITY',w*.05,h*.72,130,'#0c0f14',{align:'left',skew:.2});c.fillStyle='#ff2f6d';c.beginPath();c.moveTo(w*.6,h*.75);c.quadraticCurveTo(w*.64,h*.35,w*.72,h*.42);c.quadraticCurveTo(w*.8,h*.62,w*.96,h*.66);c.lineTo(w*.97,h*.76);c.closePath();c.fill();c.fillStyle='#fff';c.fillRect(w*.595,h*.75,w*.38,h*.07)},
  (c,w,h)=>{back(c,w,h,'#05060d','#141c3d');glow(c,w*.72,h*.5,330,'rgba(255,60,160,.95)');glow(c,w*.62,h*.6,280,'rgba(60,120,255,.9)');glow(c,w*.8,h*.35,220,'rgba(255,190,60,.9)');c.fillStyle='#0a0b10';c.fillRect(w*.64,h*.14,170,h*.74);c.strokeStyle='#dfe6f2';c.lineWidth=7;c.strokeRect(w*.64,h*.14,170,h*.74);glow(c,w*.64+85,h*.5,80,'rgba(255,255,255,.95)');word(c,'halo 9',w*.07,h*.42,170,'#fff',{align:'left',font:plain,weight:300});word(c,'See it brighter.',w*.075,h*.67,60,'#c5d2ff',{align:'left',font:plain,weight:400})},
  (c,w,h)=>{back(c,w,h,'#ffb01f','#ff5a1f');c.save();c.translate(w*.76,h*.52);c.rotate(.35);c.fillStyle='#e8a13a';c.beginPath();c.moveTo(0,h*.42);c.lineTo(-h*.36,-h*.34);c.quadraticCurveTo(0,-h*.52,h*.36,-h*.34);c.fill();c.fillStyle='#ffd95c';c.beginPath();c.moveTo(0,h*.38);c.lineTo(-h*.31,-h*.27);c.quadraticCurveTo(0,-h*.42,h*.31,-h*.27);c.fill();for(const [x,y] of [[-.12,-.16],[.13,-.18],[0,.02],[.03,.2],[-.02,-.3]])disc(c,x*h,y*h,h*.06,'#c5281c');c.restore();word(c,'BIG SLICE',w*.05,h*.35,140,'#fff',{align:'left',width:w*.52});word(c,'99¢ ALL NIGHT',w*.055,h*.68,84,'#5a1206',{align:'left',width:w*.5})},
  (c,w,h)=>{back(c,w,h,'#2a0052','#0a0020');for(let i=0;i<34;i++){const v=.2+.75*Math.abs(Math.sin(i*1.7)*Math.cos(i*.6));c.fillStyle=fade(c,0,h*(1-v),0,h,'#ff3df2','#33e1ff');c.fillRect(w*i/34+4,h*(1-v*.8),w/34-8,h)}word(c,'PULSE',w*.5,h*.34,210,'#fff');word(c,'100.3 FM  ·  THE CITY, LOUD',w*.5,h*.62,52,'#ffe95c',{font:plain,weight:800})},
]
const squares=[
  (c,w,h)=>{back(c,w,h,'#ffd1e6','#ff5fa8','#c4127a');glow(c,w*.5,h*.42,230,'rgba(255,255,255,.75)');c.fillStyle='#e0134f';c.beginPath();c.moveTo(w*.18,h*.42);c.quadraticCurveTo(w*.38,h*.2,w*.5,h*.32);c.quadraticCurveTo(w*.62,h*.2,w*.82,h*.42);c.quadraticCurveTo(w*.5,h*.72,w*.18,h*.42);c.fill();c.fillStyle='#7d0532';c.beginPath();c.moveTo(w*.22,h*.42);c.quadraticCurveTo(w*.5,h*.38,w*.78,h*.42);c.quadraticCurveTo(w*.5,h*.47,w*.22,h*.42);c.fill();word(c,'GLOW',w/2,h*.82,120,'#fff',{font:serif,weight:400})},
  (c,w,h)=>{back(c,0,h,'#0b1650','#2453d6','#36b6ff');skyline(c,w,h,h*.42,'#071038',3);word(c,'HELLO,',w/2,h*.2,104,'#fff');word(c,'NEW YORK',w/2,h*.42,104,'#ffd83d',{width:w*.9})},
  (c,w,h)=>{back(c,w,h,'#ff1f3d','#ff1f3d');c.fillStyle='#fff';c.fillRect(24,24,w-48,h-48);c.fillStyle='#ff1f3d';c.fillRect(38,38,w-76,h-76);word(c,'SALE',w/2,h*.4,190,'#fff',{width:w*.8});word(c,'EVERYTHING.',w/2,h*.65,56,'#fff');word(c,'EVERY FLOOR.',w/2,h*.78,56,'#fff')},
  (c,w,h)=>{back(c,w,h,'#04141a','#075a4d');disc(c,w*.5,h*.45,150,'#f6e9c9');glow(c,w*.5,h*.45,250,'rgba(255,235,170,.35)');c.fillStyle='#04141a';c.beginPath();c.moveTo(w*.33,h*.62);c.lineTo(w*.38,h*.3);c.lineTo(w*.45,h*.4);c.lineTo(w*.55,h*.4);c.lineTo(w*.62,h*.3);c.lineTo(w*.67,h*.62);c.fill();for(const x of [.44,.56])disc(c,w*x,h*.47,13,'#ffcf3f');word(c,'ALLEY CATS',w/2,h*.82,76,'#ffcf3f',{width:w*.88})},
]
const poster=(title,sub,stops,art)=>(c,w,h)=>{back(c,0,h,...stops);art(c,w,h);const lines=title.split(' ');lines.forEach((t,i)=>word(c,t,w/2,h*.76+i*46-(lines.length-1)*20,54,'#fff',{width:w*.88}));word(c,sub,w/2,h*.95,17,'#ffe9b8',{font:plain,weight:700,width:w*.9})}
const talls=[
  poster('STARDUST ALLEY','A MUSICAL',['#12032e','#5a1a8a','#ff4f9a'],(c,w,h)=>{for(let i=0;i<60;i++)disc(c,(i*83)%w,(i*47)%(h*.6),1+i%3,'#fff');c.fillStyle='#ffe25a';c.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?34:84;c.lineTo(w/2+Math.cos(a)*r,h*.34+Math.sin(a)*r)}c.fill()}),
  poster('PAPER LANTERNS','LIMITED ENGAGEMENT',['#2a0808','#b3261a','#ff8c2a'],(c,w,h)=>{for(const [x,y,r] of [[.3,.22,38],[.68,.32,48],[.38,.5,32]]){glow(c,w*x,h*y,r*2.2,'rgba(255,220,120,.7)');disc(c,w*x,h*y,r,'#ffcf5a')}}),
  poster('SKYLARK','THE PLAY EVERYONE IS TALKING ABOUT',['#8fe3ff','#2a8bff','#0c2f8f'],(c,w,h)=>{c.strokeStyle='#fff';c.lineWidth=12;c.lineCap='round';c.beginPath();c.moveTo(w*.15,h*.4);c.quadraticCurveTo(w*.35,h*.2,w*.5,h*.38);c.quadraticCurveTo(w*.65,h*.2,w*.85,h*.4);c.stroke()}),
  poster('NEON HEARTS','EIGHT SHOWS A WEEK',['#050510','#1c0a3c','#050510'],(c,w,h)=>{c.lineWidth=9;for(const [s,col] of [[1,'#ff2f7d'],[.68,'#35e0ff']]){c.strokeStyle=col;c.shadowColor=col;c.shadowBlur=22;c.beginPath();c.moveTo(w/2,h*.36+80*s);c.bezierCurveTo(w/2-130*s,h*.36-10*s,w/2-60*s,h*.36-100*s,w/2,h*.36-32*s);c.bezierCurveTo(w/2+60*s,h*.36-100*s,w/2+130*s,h*.36-10*s,w/2,h*.36+80*s);c.stroke()}c.shadowBlur=0}),
  (c,w,h)=>{back(c,0,h,'#ff5a3a','#d40018');bubbles(c,w,h,40,'rgba(255,255,255,.2)');bottle(c,w/2,h*.47,h*.76,'#4a0a08','#ff3a2a','Fizz');word(c,'Fizz',w/2,h*.93,66,'#fff',{font:serif,style:'italic'})},
  (c,w,h)=>{back(c,w,h,'#0a0a0c','#3a2f22','#0a0a0c');glow(c,w/2,h*.46,140,'rgba(255,190,90,.6)');c.fillStyle='#d9a24a';c.fillRect(w*.3,h*.36,w*.4,h*.26);c.fillStyle='#111';c.fillRect(w*.41,h*.27,w*.18,h*.08);word(c,'NOIR',w/2,h*.49,38,'#1a1208',{font:serif});word(c,'NOIR',w/2,h*.16,80,'#f2d9a4',{font:serif,weight:400});word(c,'eau de midnight',w/2,h*.8,28,'#f2d9a4',{font:serif,style:'italic',weight:400})},
  (c,w,h)=>{back(c,0,h,'#00e0c6','#00a0ff');c.fillStyle='rgba(255,255,255,.18)';for(let i=0;i<9;i++)c.fillRect(0,i*64+10,w,26);['DON’T','STOP','LOOK','UP'].forEach((t,i)=>word(c,t,w/2,72+i*112,92,'#fff',{width:w*.9}))},
  poster('THE UNDERSTUDY','TONIGHT AT EIGHT',['#1a1a1a','#0f5a3a','#0a1f18'],(c,w,h)=>{c.fillStyle='rgba(255,245,200,.35)';c.beginPath();c.moveTo(w*.42,0);c.lineTo(w*.58,0);c.lineTo(w*.92,h*.62);c.lineTo(w*.08,h*.62);c.fill();disc(c,w/2,h*.33,24,'#0a0f0c');c.fillStyle='#0a0f0c';c.beginPath();c.moveTo(w*.38,h*.61);c.lineTo(w*.45,h*.38);c.lineTo(w*.55,h*.38);c.lineTo(w*.62,h*.61);c.fill()}),
]
export function advertSheet(){
  const el=document.createElement('canvas');el.width=4096;el.height=2048
  const c=el.getContext('2d',{willReadFrequently:true})
  const put=(x,y,w,h,art)=>{c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();art(c,w,h);c.restore()}
  wides.forEach((a,i)=>put(i%2*2048,(i>>1)*512,2048,512,a))
  lands.forEach((a,i)=>put(i*1024,1024,1024,512,a))
  squares.forEach((a,i)=>put(i*512,1536,512,512,a))
  talls.forEach((a,i)=>put(2048+i*256,1536,256,512,a))
  return finish(new CanvasTexture(el),true)
}
function finish(t,mips){t.generateMipmaps=mips;t.minFilter=mips?LinearMipmapLinearFilter:LinearFilter;t.magFilter=LinearFilter;t.anisotropy=8;return t}
// News ribbon above, the year on the tower below.
export class Ribbon{
  constructor(){
    const el=document.createElement('canvas');el.width=2048;el.height=128
    this.c=el.getContext('2d',{willReadFrequently:true});this.texture=finish(new CanvasTexture(el),true)
  }
  write(text,year){
    if(this.text===text+year)return
    this.text=text+year
    const c=this.c
    c.fillStyle='#070608';c.fillRect(0,0,2048,128)
    c.font='800 46px '+plain;c.textBaseline='middle';c.textAlign='left'
    const unit=text+'   ★   ',w=c.measureText(unit).width,n=Math.max(1,Math.round(2048/w))
    c.save();c.scale(2048/(w*n),1);c.fillStyle='#ffb42e';for(let i=0;i<n;i++)c.fillText(unit,i*w,34);c.restore()
    c.font='900 62px '+sans;c.textAlign='center';c.fillStyle='#fff';c.fillText(year,64,98,122)
    this.texture.needsUpdate=true
  }
}
