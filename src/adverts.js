import {CanvasTexture,LinearFilter,LinearMipmapLinearFilter} from 'three'
import {jackpots} from './lotteries.js'
import {countdown} from './new-year.js'
import {back,disc,fade,glow,marquee,plain,poster,sans,serif,skyline,word} from './posters.js'

// The advertising sheet for Times Square: posters for the shows really on
// Broadway in the game's own designs, ads for this game, its code and the
// open-source work it stands on, and a few products nobody can buy.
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

// Scan it from the plaza: https://github.com/tweakyourpc/anytown
const code='8uc0ov 4iut6p 6gylp9 6gs47x 6gpsgt 4j0dvl 8tz2pr l728 5o0tnp 10tnfn y6qv1 8cp2mw 3asig1 25kyr 268a29 1t3mu8 5tptc1 3cx013 7gvrq1 1fyc7k 7rmsqi y04d 8u5he9 4ivp5d 6gnrp5 6gsskd 6gzudv 4ibxo8 8tyivt'.split(' '),modules=29
export function qr(c,x,y,size){
  const u=size/(modules+8)
  c.fillStyle='#fff';c.fillRect(x,y,size,size);c.fillStyle='#000'
  code.forEach((row,j)=>{
    let n=0n
    for(const ch of row)n=n*36n+BigInt(parseInt(ch,36))
    for(let i=0;i<modules;i++)if(n>>BigInt(modules-1-i)&1n)c.fillRect(x+(i+4)*u,y+(j+4)*u,u+.6,u+.6)
  })
}
// Squares of code committed, the way a busy year looks.
function commits(c,x,y,cols,rows,u){
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const v=Math.abs(Math.sin(i*37.7+j*11.3)*9173)%1
    c.fillStyle=v<.3?'#16301f':v<.55?'#0f6b34':v<.8?'#23b553':'#59f08a';c.fillRect(x+i*u,y+j*u,u*.78,u*.78)
  }
}
function cube(c,x,y,r,turn,color){
  const p=[];for(let i=0;i<8;i++){const a=turn+(i%4)*Math.PI/2,up=i<4?-1:1;p.push([x+Math.cos(a)*r,y+up*r*.62+Math.sin(a)*r*.36])}
  c.strokeStyle=color;c.lineWidth=Math.max(2,r*.035);c.lineJoin='round'
  for(let i=0;i<4;i++)for(const [m,n] of [[i,(i+1)%4],[i+4,(i+1)%4+4],[i,i+4],[i,(i+1)%4+4]]){c.beginPath();c.moveTo(...p[m]);c.lineTo(...p[n]);c.stroke()}
}
function streets(c,w,h,color,seed=1){
  c.strokeStyle=color;c.lineCap='round'
  for(let i=0;i<22;i++){const v=Math.abs(Math.sin(i*7.1+seed)*4371)%1;c.lineWidth=(i%5?2:6)*h/256;c.beginPath();if(i%2){c.moveTo(w*v,0);c.lineTo(w*(v-.12),h)}else{c.moveTo(0,h*v);c.lineTo(w,h*(v+.1))}c.stroke()}
}
const open='#59f08a'
const gameAd=
(c,w,h)=>{back(c,w,0,'#00c2d6','#1763ff','#6b2cff');skyline(c,w,h,h*.62,'rgba(6,14,60,.55)',11);skyline(c,w,h,h*.36,'rgba(6,14,60,.75)',31);word(c,'ANYTOWN, USA',w*.5,h*.38,240,'#fff',{style:'italic',skew:.1});word(c,'GO ANYWHERE. REALLY, ANYWHERE.',w*.5,h*.74,78,'#ffe26a',{font:plain,weight:800})}
const gitAd=(c,w,h)=>{back(c,w,h,'#06130c','#0b2417');commits(c,w*.6,h*.09,Math.floor(w*.4/(h*.118)),7,h*.118);c.fillStyle=fade(c,w*.55,0,w*.8,0,'#081a10','rgba(8,26,16,0)');c.fillRect(w*.55,0,w*.25,h);word(c,'github.com/tweakyourpc',w*.035,h*.38,h*.27,'#fff',{align:'left',width:w*.62});word(c,'MADE IN THE OPEN. TAKE IT APART.',w*.037,h*.7,h*.13,open,{align:'left',font:plain,weight:800,width:w*.55})}
const thanksAd=(c,w,h)=>{back(c,w,h,'#0b1030','#26104a','#0b1030');word(c,'THIS CITY RUNS ON OPEN SOURCE',w/2,h*.2,h*.17,'#ffe26a',{width:w*.9});['three.js','OpenStreetMap','OpenFreeMap','Mapbox Vector Tile'].forEach((t,i)=>word(c,t,w*(.135+i*.243),h*.52,h*.17,'#fff',{width:w*.225}));['esbuild','pbf','Open-Meteo','GeoNames'].forEach((t,i)=>word(c,t,w*(.135+i*.243),h*.79,h*.17,['#7fe8ff','#ff9ed0','#9dff9a','#ffc27a'][i],{width:w*.225}))}
const threeAd=(c,w,h)=>{back(c,w,h,'#101014','#2b2b36');const u=Math.min(w,h);for(let i=0;i<5;i++)cube(c,w*(.12+i*.19),h*(h>w?.12+i*.09:.3),u*(.1+.03*(i%3)),i*.5+.3,['#ff5f6d','#ffc371','#59f08a','#4fc3ff','#c58bff'][i]);word(c,'three.js',w/2,h*.66,u*.3,'#fff',{width:w*.88});word(c,'EVERY WINDOW YOU SEE',w/2,h*.87,u*.08,'#c9cbe0',{font:plain,weight:700,width:w*.86})}
const mapAd=(c,w,h)=>{back(c,w,h,'#eaf3df','#cfe6f5');streets(c,w,h,'#f6a34a',2);streets(c,w,h,'#fff',5);const u=Math.min(w,h);c.fillStyle='rgba(20,60,40,.86)';c.fillRect(0,h*.36,w,h*.5);word(c,'OpenStreetMap',w/2,h*.55,u*.24,'#fff',{width:w*.88});word(c,'EVERY STREET, DRAWN BY VOLUNTEERS',w/2,h*.75,u*.09,'#bdf5c4',{font:plain,weight:800,width:w*.86})}
const toolsAd=(c,w,h)=>{back(c,w,h,'#ffcf00','#ff9d00');['esbuild','pbf','Mapbox','Vector Tile'].forEach((t,i)=>word(c,t,w/2,h*(.17+i*.175),h*.16,'#141414',{width:w*.84}));word(c,'SMALL TOOLS. WHOLE CITY.',w/2,h*.88,h*.07,'#5a2b00',{font:plain,weight:800,width:w*.84})}
const codeAd=(c,w,h)=>{back(c,0,h,'#0b2417','#06130c');const q=Math.min(w,h)*.7;qr(c,(w-q)/2,h*.045,q);word(c,'SCAN THE SOURCE',w/2,h>w?h*.6:h*.83,Math.min(w,h)*.12,'#fff',{width:w*.86});word(c,'github.com/tweakyourpc/anytown',w/2,h>w?h*.68:h*.93,Math.min(w,h)*.06,open,{font:plain,weight:700,width:w*.9});if(h>w)commits(c,w*.08,h*.76,7,3,w*.123)}
const gameTall=(c,w,h)=>{back(c,0,h,'#6b2cff','#1763ff','#00c2d6');skyline(c,w,h,h*.4,'rgba(6,14,60,.6)',7);skyline(c,w,h,h*.24,'rgba(6,14,60,.85)',21);['ANY','TOWN','USA'].forEach((t,i)=>word(c,t,w/2,h*(.14+i*.15),h*.15,i===2?'#ffe26a':'#fff',{width:w*.86}));word(c,'YOU ARE HERE',w/2,h*.56,h*.05,'#fff',{font:plain,weight:800,width:w*.8})}
const cola=(c,w,h)=>{back(c,w,h,'#ff2a1f','#c40010','#8d0010');bubbles(c,w,h,90,'rgba(255,255,255,.17)');word(c,'Fizz Cola',w*.42,h*.42,h*.42,'#fff',{font:serif,style:'italic',weight:700,width:w*.7});word(c,'THE COLD ONE',w*.42,h*.8,h*.12,'#ffd9c9');bottle(c,w*.88,h*.52,h*.88,'#4a0a08','#ff3a2a','Fizz')}
const slice=
(c,w,h)=>{back(c,w,h,'#ffb01f','#ff5a1f');c.save();c.translate(w*.76,h*.52);c.rotate(.35);c.fillStyle='#e8a13a';c.beginPath();c.moveTo(0,h*.42);c.lineTo(-h*.36,-h*.34);c.quadraticCurveTo(0,-h*.52,h*.36,-h*.34);c.fill();c.fillStyle='#ffd95c';c.beginPath();c.moveTo(0,h*.38);c.lineTo(-h*.31,-h*.27);c.quadraticCurveTo(0,-h*.42,h*.31,-h*.27);c.fill();for(const [x,y] of [[-.12,-.16],[.13,-.18],[0,.02],[.03,.2],[-.02,-.3]])disc(c,x*h,y*h,h*.06,'#c5281c');c.restore();word(c,'BIG SLICE',w*.05,h*.35,140,'#fff',{align:'left',width:w*.52});word(c,'99¢ ALL NIGHT',w*.055,h*.68,84,'#5a1206',{align:'left',width:w*.5})}
const money=v=>!v?'—':v>=1e9?'$'+(v/1e9).toFixed(2)+' BILLION':'$'+Math.round(v/1e6)+' MILLION'
// The jackpots are the real ones, from the same source as the roadside boards.
const lotto=(c,w,h)=>{back(c,0,h,'#1a49c8','#081a5c','#050d30');for(let i=0;i<26;i++){const x=(i*173.3)%w,y=(i*97.7)%h,r=h*(.035+.03*(i%3));c.globalAlpha=.22;disc(c,x,y,r,i%4?'#fff':'#ff3a3a')}c.globalAlpha=1
  for(const [name,value,y,color] of [['POWERBALL',jackpots.powerball,0,'#ff5a4e'],['MEGA MILLIONS',jackpots.mega,.45,'#ffcf4a']]){word(c,name,w/2,h*(.1+y),h*.12,color,{width:w*.8});word(c,money(value),w/2,h*(.285+y),h*.24,'#fff',{width:w*.92})}
  word(c,'ESTIMATED JACKPOTS',w/2,h*.94,h*.065,'#bcd0ff',{font:plain,weight:700})}
const lips=
(c,w,h)=>{back(c,w,h,'#ffd1e6','#ff5fa8','#c4127a');glow(c,w*.5,h*.42,230,'rgba(255,255,255,.75)');c.fillStyle='#e0134f';c.beginPath();c.moveTo(w*.18,h*.42);c.quadraticCurveTo(w*.38,h*.2,w*.5,h*.32);c.quadraticCurveTo(w*.62,h*.2,w*.82,h*.42);c.quadraticCurveTo(w*.5,h*.72,w*.18,h*.42);c.fill();c.fillStyle='#7d0532';c.beginPath();c.moveTo(w*.22,h*.42);c.quadraticCurveTo(w*.5,h*.38,w*.78,h*.42);c.quadraticCurveTo(w*.5,h*.47,w*.22,h*.42);c.fill();word(c,'GLOW',w/2,h*.82,120,'#fff',{font:serif,weight:400})}
const hello=
(c,w,h)=>{back(c,0,h,'#0b1650','#2453d6','#36b6ff');skyline(c,w,h,h*.42,'#071038',3);word(c,'HELLO,',w/2,h*.2,104,'#fff');word(c,'NEW YORK',w/2,h*.42,104,'#ffd83d',{width:w*.9})}
const cats=
(c,w,h)=>{back(c,w,h,'#04141a','#075a4d');disc(c,w*.5,h*.45,150,'#f6e9c9');glow(c,w*.5,h*.45,250,'rgba(255,235,170,.35)');c.fillStyle='#04141a';c.beginPath();c.moveTo(w*.33,h*.62);c.lineTo(w*.38,h*.3);c.lineTo(w*.45,h*.4);c.lineTo(w*.55,h*.4);c.lineTo(w*.62,h*.3);c.lineTo(w*.67,h*.62);c.fill();for(const x of [.44,.56])disc(c,w*x,h*.47,13,'#ffcf3f');word(c,'ALLEY CATS',w/2,h*.82,76,'#ffcf3f',{width:w*.88})}
const fizz=
(c,w,h)=>{back(c,0,h,'#ff5a3a','#d40018');bubbles(c,w,h,40,'rgba(255,255,255,.2)');bottle(c,w/2,h*.47,h*.76,'#4a0a08','#ff3a2a','Fizz');word(c,'Fizz',w/2,h*.93,66,'#fff',{font:serif,style:'italic'})}
const lookUp=
(c,w,h)=>{back(c,0,h,'#00e0c6','#00a0ff');c.fillStyle='rgba(255,255,255,.18)';for(let i=0;i<9;i++)c.fillRect(0,i*64+10,w,26);['DON’T','STOP','LOOK','UP'].forEach((t,i)=>word(c,t,w/2,72+i*112,92,'#fff',{width:w*.9}))}
// The sheet: two rows of 4:1 pictures, two of 2:1, one of squares, three of
// tall posters. The shader finds a picture by its shape and number.
export const counts=[4,8,8,48]
export function plan(shows,now=Date.now()){
  const today=Math.floor(now/864e5),open=shows.filter(s=>Date.parse(s.opens)<=now),big=(open.length?open:shows),show=i=>big.length?poster(big[(today*5+i*7)%big.length],now):hello
  const extra=[codeAd,gameTall,threeAd,mapAd,fizz,lookUp],talls=[...shows.map(s=>poster(s,now))].slice(0,48-extra.length)
  // Spread the ads among the posters, then repeat until the rows are full.
  extra.forEach((a,i)=>talls.splice(Math.round((i+.5)*(talls.length+1)/extra.length),0,a))
  for(let i=0;talls.length<48;i++)talls.push(talls[i])
  return [[gameAd,gitAd,thanksAd,marquee(big,today)],[threeAd,show(0),mapAd,show(1),cola,show(2),slice,lotto],[show(3),codeAd,show(4),hello,toolsAd,show(5),lips,cats],talls]
}
export function advertSheet(shows,scale=1,now=Date.now()){
  const el=document.createElement('canvas');el.width=el.height=4096*scale
  const c=el.getContext('2d',{willReadFrequently:true})
  c.scale(scale,scale)
  const put=(x,y,w,h,art)=>{c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();art(c,w,h);c.restore()}
  const [wides,lands,squares,talls]=plan(shows,now)
  wides.forEach((a,i)=>put(i%2*2048,(i>>1)*512,2048,512,a))
  lands.forEach((a,i)=>put(i%4*1024,1024+(i>>2)*512,1024,512,a))
  squares.forEach((a,i)=>put(i*512,2048,512,512,a))
  talls.forEach((a,i)=>put(i%16*256,2560+(i>>4)*512,256,512,a))
  return finish(new CanvasTexture(el),true)
}
function finish(t,mips){t.generateMipmaps=mips;t.minFilter=mips?LinearMipmapLinearFilter:LinearFilter;t.magFilter=LinearFilter;t.anisotropy=8;return t}
export function heroSheet(image,scale=1){
  const el=document.createElement('canvas');el.width=image.width*scale;el.height=image.height*scale
  el.getContext('2d',{willReadFrequently:true}).drawImage(image,0,0,el.width,el.height)
  return finish(new CanvasTexture(el),true)
}
// The countdown to the new year, in three shapes on one small sheet: 2:1
// across the top, a square and a tall panel below. Redrawn once a second.
export class CountdownBoard{
  constructor(scale=1){
    this.el=document.createElement('canvas');this.el.width=this.el.height=1024*scale
    this.c=this.el.getContext('2d',{willReadFrequently:true});this.scale=scale;this.texture=finish(new CanvasTexture(this.el),true)
  }
  draw({left,party,final,year}){
    const parts=countdown(left),n=Math.ceil(left),id=party?'party'+year:final?'final'+n:parts.join()
    if(this.id===id)return
    this.id=id
    const {c}=this;c.setTransform(this.scale,0,0,this.scale,0,0)
    const art=party?hooray:final?last:clock
    for(const [x,y,w,h] of [[0,0,1024,512],[0,512,512,512],[512,512,256,512]]){c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();art(c,w,h,{parts,n,year:String(year)});c.restore()}
    this.texture.needsUpdate=true
  }
}
const spray=(c,w,h,n)=>{for(let i=0;i<n;i++){c.fillStyle=['#ff3b5c','#3d8bff','#ffd05a','#b44dff','#2fe0c8','#fff'][i%6];c.save();c.translate((i*131.7)%w,(i*89.3)%h);c.rotate(i);c.fillRect(-7,-4,14,8);c.restore()}}
// The new year's number stays a surprise until the ball is down.
const clock=(c,w,h,{parts})=>{
  back(c,0,h,'#12063a','#3a0d86','#0a0a3c');glow(c,w/2,h*.55,h*.8,'rgba(150,90,255,.35)')
  word(c,'COUNTDOWN TO THE',w/2,h*(w>h?.115:.09),h*(w>h?.1:.07),'#fff',{width:w*.86});word(c,'NEW YEAR',w/2,h*(w>h?.28:.2),h*(w>h?.22:.15),'#ffd83d',{width:w*.9})
  const names=['DAYS','HOURS','MINUTES','SECONDS']
  parts.forEach((v,i)=>{
    const [x,y,s]=w>h?[w*(.14+i*.24),h*.62,h*.34]:w===h?[w*(.28+(i%2)*.44),h*(.42+(i>>1)*.31),h*.19]:[w/2,h*(.355+i*.165),h*.1]
    const bw=w>h?w*.215:w===h?w*.39:w*.86,bh=w>h?h*.4:w===h?h*.255:h*.145
    c.fillStyle='rgba(0,0,0,.45)';c.fillRect(x-bw/2,y-bh*.5,bw,bh)
    word(c,v,w<h?x-bw*.2:x,w<h?y:y-bh*.09,s,'#fff',{width:bw*(w<h?.45:.9)});word(c,names[i],w<h?x+bw*.27:x,w<h?y:y+bh*.37,w<h?h*.036:bh*.16,'#ffd83d',{width:bw*(w<h?.4:.86)})
  })
}
const last=(c,w,h,{n})=>{
  const hot=n<=10;back(c,0,h,...hot?['#ff2a4a','#a8003a','#ff2a4a']:['#1b2cff','#0a0f6a','#1b2cff']);glow(c,w/2,h/2,Math.min(w,h)*.7,'rgba(255,255,255,.3)')
  word(c,String(n),w/2,h*.5,Math.min(h*.86,w*(n>9?.8:1.15)),'#fff',{width:w*.9})
}
const hooray=(c,w,h,{year})=>{
  back(c,0,h,'#1a0850','#7a1fd0','#ff3f8e');spray(c,w,h,w>h?90:60)
  const y=w>h?[.2,.66,.24,.46]:[.13,.62,.13,.3]
  if(w>h)word(c,'HAPPY NEW YEAR',w/2,h*y[0],h*y[2],'#fff',{width:w*.94});else ['HAPPY','NEW','YEAR'].forEach((t,i)=>word(c,t,w/2,h*(y[0]+i*.15),h*y[2],'#fff',{width:w*.88}))
  word(c,year,w/2,h*(w>h?y[1]:.76),h*y[3],'#ffe45a',{width:w*.92})
}
// Seven rows of moving type, read as one long strip, and the year below.
export const strip=4096,rows=7
export class Ribbon{
  constructor(){
    const el=document.createElement('canvas');el.width=strip;el.height=512
    this.c=el.getContext('2d',{willReadFrequently:true});this.texture=finish(new CanvasTexture(el),true);this.long=strip
  }
  // Each part is {text,color,width}. A set width keeps the clock from
  // pushing everything after it along the wall.
  write(parts,year){
    const id=JSON.stringify([parts,year])
    if(this.id===id)return
    this.id=id
    const c=this.c
    c.fillStyle='#070608';c.fillRect(0,0,strip,512)
    c.font='800 46px '+plain;c.textBaseline='middle';c.textAlign='left'
    let x=20
    for(const {text,color='#ffb42e',width} of parts){
      const w=width||c.measureText(text).width+34
      if(x+w>strip*rows)break
      c.fillStyle=color
      for(let r=Math.floor(x/strip);r<=Math.floor((x+w)/strip)&&r<rows;r++){c.save();c.beginPath();c.rect(0,r*64,strip,64);c.clip();c.fillText(text,x-r*strip,r*64+34);c.restore()}
      x+=w
    }
    this.long=x
    c.font='900 62px '+sans;c.textAlign='center';c.fillStyle='#fff';c.fillText(year,64,482,122)
    this.texture.needsUpdate=true
  }
}
