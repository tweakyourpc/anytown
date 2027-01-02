import {BufferGeometry,Color,DoubleSide,Float32BufferAttribute,Mesh,ShaderMaterial,Vector3} from 'three'

// Planes in metres, nose along local negative Z, wings level at y 0 in the middle of the body.
// long and wide are the body, span the wings, sweep how far a tip lies behind its root.
// Sizes: 737-800, 787-9, E175, Citation Latitude and Cessna 172, rounded.
export const kinds={
  narrow:{long:39.5,wide:3.9,span:35.8,sweep:7.6,root:7.4,tip:1.5,fin:7.4,winglet:2.3,engine:[4.9,1.15,4.3]},
  wide:{long:63,wide:5.9,span:60,sweep:16,root:12.5,tip:1.7,fin:10.2,winglet:0,engine:[9.8,1.85,6.4]},
  regional:{long:31.7,wide:3.1,span:28.6,sweep:5.4,root:5.4,tip:1.3,fin:5.6,winglet:1.7,engine:[4.2,.86,3.4]},
  business:{long:19,wide:2.05,span:22,sweep:3.2,root:3.5,tip:1.1,fin:3.7,winglet:1,rear:[1.75,.62,3]},
  small:{long:8.3,wide:1.15,span:11,sweep:.15,root:1.63,tip:1.13,fin:1.5,high:1}
}
// What is seen of an airline from below: body, belly, tail, engines, wing tips. No names, no emblems.
// style 1 plain, 2 slanted bands, 3 stripes, 4 facets, 5 fading, 6 sun rays, 7 spots, 8 sweep of the belly up into the tail
export const schemes={
  american:{title:'American',body:'#d3d9dd',belly:'#c3cace',tail:['#0b4a86','#c8202f','#eef1f3'],style:3,engine:'#c9d0d4',tip:'#d3d9dd'},
  delta:{title:'Delta',body:'#f4f5f6',belly:'#12264f',tail:['#12264f','#c8102e','#8f1128'],style:4,engine:'#12264f',tip:'#12264f',line:-.52},
  united:{title:'United',body:'#f1f3f5',belly:'#9aa3ad',tail:['#0a2a78','#2f86d6','#0b3fa8'],style:5,engine:'#0b3fa8',tip:'#0b3fa8',line:-.42},
  southwest:{title:'Southwest',body:'#2440b8',belly:'#2440b8',tail:['#f7b718','#d3222f','#c9ced6'],style:2,engine:'#2440b8',tip:'#d3222f'},
  jetblue:{title:'JetBlue',body:'#1238a8',belly:'#1238a8',tail:['#1238a8','#74c8ec','#f2f6fa'],style:7,engine:'#1238a8',tip:'#74c8ec'},
  alaska:{title:'Alaska',body:'#f5f6f7',belly:'#f5f6f7',tail:['#0b2f5b','#1c8f93','#9ccb3b'],style:8,engine:'#f5f6f7',tip:'#0b2f5b'},
  frontier:{title:'Frontier',body:'#f5f7f6',belly:'#f5f7f6',tail:['#4f9fd0','#e8892f','#f5f7f6'],style:5,engine:'#0c6b45',tip:'#0c6b45'},
  allegiant:{title:'Allegiant',body:'#f5f6f8',belly:'#1a4fa3',tail:['#1a4fa3','#f08a24','#fbc02d'],style:6,engine:'#1a4fa3',tip:'#f08a24',line:-.62},
  hawaiian:{title:'Hawaiian',body:'#f5f5f7',belly:'#f5f5f7',tail:['#5b3a96','#c81e6e','#8f7cc0'],style:8,engine:'#f5f5f7',tip:'#5b3a96'},
  breeze:{title:'Breeze',body:'#3f7fe0',belly:'#2c55b8',tail:['#243f9c','#e8effa','#3f7fe0'],style:2,engine:'#243f9c',tip:'#e8effa'},
  suncountry:{title:'Sun Country',body:'#e9572b',belly:'#e9572b',tail:['#1d2a5c','#e9572b','#f5f6f8'],style:7,engine:'#1d2a5c',tip:'#1d2a5c'},
  fedex:{title:'FedEx',body:'#f4f4f6',belly:'#b9bcc4',tail:['#4d148c','#4d148c','#ff6600'],style:8,engine:'#f4f4f6',tip:'#4d148c',cargo:1},
  ups:{title:'UPS',body:'#f4f2ee',belly:'#4a2c17',tail:['#4a2c17','#4a2c17','#f2b01e'],style:8,engine:'#f4f2ee',tip:'#4a2c17',line:-.6,cargo:1},
  amazon:{title:'Amazon Air',body:'#f3f5f6',belly:'#f3f5f6',tail:['#26303b','#1aa7d8','#26303b'],style:8,engine:'#1aa7d8',tip:'#26303b',cargo:1},
  aircanada:{title:'Air Canada',body:'#f5f6f7',belly:'#1b1c1f',tail:['#1b1c1f','#d22630','#d22630'],style:4,engine:'#f5f6f7',tip:'#1b1c1f',line:-.5},
  british:{title:'British Airways',body:'#f5f6f8',belly:'#14284f',tail:['#f5f6f8','#c8202f','#14284f'],style:2,engine:'#14284f',tip:'#14284f',line:-.45},
  // Everybody else, and private planes.
  white:{title:'',body:'#f2f4f6',belly:'#c9ced4',tail:['#f2f4f6','#335c8a','#b4bcc6'],style:1,engine:'#dfe3e7',tip:'#f2f4f6',line:-.5},
  navy:{title:'',body:'#f2f4f6',belly:'#f2f4f6',tail:['#1d3a66','#1d3a66','#7f93ad'],style:1,engine:'#f2f4f6',tip:'#1d3a66'},
  green:{title:'',body:'#f3f5f3',belly:'#cdd3cf',tail:['#1f6b52','#1f6b52','#a7c957'],style:8,engine:'#e6eae7',tip:'#1f6b52'},
  redline:{title:'',body:'#f5f4f0',belly:'#f5f4f0',tail:['#f5f4f0','#a92a2a','#a92a2a'],style:3,engine:'#f5f4f0',tip:'#a92a2a'},
  blueline:{title:'',body:'#f5f6f7',belly:'#dfe4e8',tail:['#f5f6f7','#2c5f9e','#2c5f9e'],style:2,engine:'#f5f6f7',tip:'#2c5f9e'}
}
// Airline names in a plain game font, never the airlines' own lettering. One switch turns all of them off.
export const airlineTitles=true
export const liveries=Object.keys(schemes)
// The first three letters of a flight number tell the airline.
export const flightPrefix=paint=>Object.keys(codes).find(code=>codes[code]===paint)
const codes={AAL:'american',ENY:'american',PDT:'american',JIA:'american',DAL:'delta',EDV:'delta',UAL:'united',GJS:'united',SWA:'southwest',JBU:'jetblue',ASA:'alaska',QXE:'alaska',FFT:'frontier',AAY:'allegiant',
  HAL:'hawaiian',MXY:'breeze',SCX:'suncountry',FDX:'fedex',UPS:'ups',GTI:'amazon',ABX:'amazon',ACA:'aircanada',BAW:'british',RPA:'white',SKW:'white',WJA:'green',DLH:'navy',AFR:'white',KLM:'blueline'}
const wideTypes=/^(A3[3458]|A30|B7[4678]|B77|MD11|IL9)/,regionalTypes=/^(E1[3479]|E2[79]|E75|E45|CRJ|BCS1|AT[47]|DH8|SF34)/,narrowTypes=/^(A31|A32|A2[0-2]N|A1[89]N|B73|B3[789]M|B38|B39|B75|B71|MD8|MD9|BCS)/,smallTypes=/^(C1[2-9]|C2[01]|P28|P32|SR2|BE[1-7]|DA|M20|PA|RV|C72|C82|PC12|R[246][24]|EC|AS|H\d|B06|B40|A109|S76|TBM|GLAS|LA4)/
const pick=(list,n)=>list[Math.abs(n)%list.length]
// Kind and paint of a flight. `hash` gives the same answer for the same plane every time.
export function lookOf(a,hash){
  const type=String(a.type||''),n=hash(a.name||type)
  const kind=type==='Wide-body jet'||wideTypes.test(type)?'wide':type==='Regional jet'||regionalTypes.test(type)?'regional':type==='Airliner'||narrowTypes.test(type)?'narrow':
    type==='Single propeller'||smallTypes.test(type)?'small':type&&!a.simulated?'business':a.speed>0&&a.speed<75?'small':'narrow'
  const code=/^([A-Z]{3})\d/.exec(a.name||'')?.[1]
  const paint=a.airline||codes[code]||pick(kind==='small'||kind==='business'?['white','redline','blueline','navy']:['white','navy','green','white'],n)
  return {kind,paint}
}
// Who flies from where most, for made-up flights.
export const hubs={Atlanta:'delta delta southwest frontier',Dallas:'american american southwest',Denver:'united southwest frontier',Chicago:'united american southwest','Los Angeles':'delta american united alaska southwest','New York':'jetblue delta american',Newark:'united united jetblue',
  Orlando:'southwest jetblue frontier delta',Miami:'american american delta',Charlotte:'american',"Las Vegas":'southwest southwest allegiant frontier',Phoenix:'american southwest',Seattle:'alaska alaska delta','San Francisco':'united united alaska',Houston:'united southwest',
  Boston:'jetblue delta',Minneapolis:'delta suncountry',Detroit:'delta',Philadelphia:'american frontier',Washington:'united',Baltimore:'southwest','Salt Lake City':'delta','San Diego':'southwest alaska',Tampa:'southwest delta breeze',Sarasota:'allegiant breeze southwest',Portland:'alaska',
  Nashville:'southwest',Memphis:'fedex fedex fedex',Indianapolis:'fedex southwest allegiant',Honolulu:'hawaiian hawaiian united',Anchorage:'alaska alaska fedex ups',Toronto:'aircanada',London:'british british',Asheville:'allegiant delta','Kansas City':'southwest delta',Pittsburgh:'southwest american'}
const flysWide=/^(american|delta|united|hawaiian|fedex|ups|amazon|aircanada|british)$/
export function airlineFor(name,n,type){
  const [from,to]=name.split(' to '),abroad={London:'british',Toronto:'aircanada'},list=[...(hubs[from]||'').split(' '),...(hubs[to]||'').split(' ')].filter(Boolean)
  const away=abroad[from]||abroad[to]
  if(away&&n%2)return away
  const home=list.filter(a=>!Object.values(abroad).includes(a)&&(type!=='Wide-body jet'||flysWide.test(a)))
  return home.length?pick(home,n>>1):pick(['delta','american','united'],n>>1)
}

// ---- shape
const FUSELAGE=0,WING=1,FIN=2,ENGINE=3,DARK=4,TIP=5,BLADES=6
function solid(){
  const pos=[],nor=[],part=[]
  const tri=(p,n,k)=>{
    // The corners run so that the outside is the front.
    const [a,b,c]=p,u=b.map((v,i)=>v-a[i]),v=c.map((w,i)=>w-a[i]),q=n[0].map((w,i)=>w+n[1][i]+n[2][i])
    if((u[1]*v[2]-u[2]*v[1])*q[0]+(u[2]*v[0]-u[0]*v[2])*q[1]+(u[0]*v[1]-u[1]*v[0])*q[2]<0){p=[a,c,b];n=[n[0],n[2],n[1]]}
    for(let i=0;i<3;i++){pos.push(...p[i]);nor.push(...n[i]);part.push(k)}
  }
  // Rows of points around a body, smooth across it. Every row has the same count.
  const skin=(rows,k,close=true)=>{
    const at=(i,j)=>rows[i][(j+rows[i].length)%rows[i].length],sub=(a,b)=>a.map((v,i)=>v-b[i]),last=rows.length-1,turns=rows[0].length
    const normal=(i,j)=>{
      const u=sub(at(Math.min(last,i+1),j),at(Math.max(0,i-1),j)),v=sub(at(i,j+1),at(i,j-1)),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)
      return l>1e-9?n.map(x=>x/l):null
    }
    // At a point like the tip of the nose the way along the body counts.
    const tipway=i=>{const d=rows[i?last-1:1].reduce((s,p)=>s.map((v,a)=>v+p[a]),[0,0,0]).map(v=>v/turns),c=at(i,0),n=sub(c,d),l=Math.hypot(...n)||1;return n.map(x=>x/l)}
    const N=rows.map((r,i)=>r.map((_,j)=>normal(i,j)||tipway(i)))
    // Outward is away from the middle of the row.
    const c=rows[last>>1].reduce((s,p)=>s.map((v,a)=>v+p[a]/turns),[0,0,0]),w=sub(at(last>>1,0),c),q=N[last>>1][0],s=w[0]*q[0]+w[1]*q[1]+w[2]*q[2]<0?-1:1
    for(let i=0;i<last;i++)for(let j=0;j<turns;j++){
      const h=(j+1)%turns,P=[at(i,j),at(i+1,j),at(i+1,h),at(i,h)],M=[N[i][j],N[i+1][j],N[i+1][h],N[i][h]].map((v,x)=>((x===0||x===3)&&i===0||(x===1||x===2)&&i+1===last)&&!normal(x===0||x===3?i:i+1,j)?v:v.map(y=>y*s))
      tri([P[0],P[1],P[2]],[M[0],M[1],M[2]],k);tri([P[0],P[2],P[3]],[M[0],M[2],M[3]],k)
    }
    if(close)for(const i of [0,last]){
      const m=rows[i].reduce((s,p)=>s.map((v,a)=>v+p[a]/turns),[0,0,0]);if(Math.hypot(...sub(at(i,0),m))<1e-6)continue
      const n=tipway(i);for(let j=0;j<turns;j++)tri([m,at(i,j),at(i,j+1)],[n,n,n],k)
    }
  }
  return {pos,nor,part,skin}
}
const foil=[[0,0],[.06,.36],[.2,.55],[.45,.5],[.75,.22],[1,0],[.7,-.16],[.4,-.34],[.12,-.32]]
// A wing or fin from cuts [across, up, front, chord, thickness]; `stand` turns it upright.
const blade=(cuts,side,stand)=>cuts.map(([x,y,z,c,t])=>foil.map(([u,v])=>stand?[v*t,y,z+u*c]:[side*x,y+v*t,z+u*c]))
// Half width of the body, and how its middle rises, at s metres behind the nose.
export function bodyAt(kind,s){
  const k=kinds[kind],r=k.wide/2,nose=k.high?k.wide*1.5:k.wide*1.45,tail=k.long*(k.high?.62:.3),e=k.long-s
  let w=1,y=0
  // The nose is blunt: round like a ball at the tip, nearly half as wide as the body after a tenth of its length.
  if(s<nose){const t=1-s/nose;w=Math.max(0,1-t**2.25)**.5;y=-.2*r*t**1.6}
  if(e<tail){const t=1-e/tail;w=1-(1-(k.high?.12:.13))*t**1.55;y=r*(k.high?.35:.62)*t**1.5}
  return {r:r*w,y}
}
export function planeGeometry(kind,parked=false){
  const k=kinds[kind],{pos,nor,part,skin}=solid(),half=k.long/2,r=k.wide/2,rows=[]
  const nose=k.wide*1.45,cuts=[0,.012,.045,.1,.18,.3,.46,.7,1].map(t=>t*nose)
  for(let i=1;i<=3;i++)cuts.push(nose+(k.long*.7-nose)*i/3)
  for(let i=1;i<=7;i++)cuts.push(k.long*(.7+.3*i/7))
  for(const s of cuts){const b=bodyAt(kind,s),row=[];for(let j=0;j<20;j++){const a=j/20*Math.PI*2;row.push([Math.cos(a)*b.r,b.y+Math.sin(a)*b.r*(k.high?1.12:1),s-half])}rows.push(row)}
  skin(rows,FUSELAGE)
  const lift=k.span*.045,z0=k.long*(k.high?-.2:-.1)-k.root*.35
  for(const side of [-1,1]){
    const wing=[],y0=k.high?r*1.05:-r*.55,tipZ=z0+k.sweep,end=k.span/2-(k.winglet?.25:0)
    wing.push([0,y0,z0,k.root,k.root*.13])
    if(!k.high)wing.push([r,y0,z0+k.sweep*.1,k.root*.93,k.root*.125],[k.span*.19,y0+lift*.3,z0+k.sweep*.38,k.root*.6,k.root*.075])
    wing.push([end,y0+(k.high?lift*.35:lift),tipZ,k.tip,k.tip*.12]);skin(blade(wing,side),WING)
    if(k.winglet){
      const y=y0+lift,t=k.tip;skin(blade([[end,y,tipZ,t,t*.12],[end+.22,y+.18,tipZ+.25,t*.92,t*.13],[end+.42,y+k.winglet*.5,tipZ+k.winglet*.5,t*.66,t*.13],[end+.6,y+k.winglet,tipZ+k.winglet*.95,t*.36,t*.1]],side),TIP)
    }
    if(k.wide>5)skin(blade([[end,y0+lift,tipZ,k.tip,k.tip*.12],[end+1.4,y0+lift+.35,tipZ+2.1,.25,.04]],side),TIP)
    const pod=k.engine||k.rear
    if(pod){
      const [x,R,L]=pod,cy=k.rear?r*.45:-r*.55-R*.86,cz=k.rear?half-k.long*.36:z0+k.sweep*.18-L*.62,ring=(R2,z)=>Array.from({length:16},(_,j)=>[side*x+Math.cos(j/8*Math.PI)*R2,cy+Math.sin(j/8*Math.PI)*R2,cz+z])
      skin([ring(R*.84,.1*R),ring(R*.93,0),ring(R*1.02,.18*L),ring(R*1.03,.42*L),ring(R*.82,.8*L)],ENGINE,false);skin([ring(R*.6,.74*L),ring(R*.5,L),ring(.05,L*1.16)],DARK)
      skin([ring(R*.85,.12*R),ring(R*.3,.16*R),ring(0,0)],DARK,false)
      // The arm that holds the engine.
      skin(k.rear?blade([[r*.6,cy,cz+L*.25,L*.6,.2],[x-R*.8,cy,cz+L*.2,L*.6,.2]],side):[[-.13,0],[.13,0],[.13,1],[-.13,1]].map(()=>0)&&[0,1].map(q=>[[-.12,-1],[.12,-1],[.12,1],[-.12,1]].map(([u,v])=>[side*x+u,cy+R*.9+q*R*.55,cz+L*(q?.7:.55)+v*L*(q?.3:.4)])),ENGINE)
    }
    const high=!!k.rear,ty=high?r*.9+k.fin*.93:bodyAt(kind,k.long*.92).y+(k.high?.12:.25),tz=high?half-k.root*.45:half-k.root*(k.high?.62:.55),c=k.root*(k.high?.55:.46),b=k.span*(k.high?.155:.18)
    skin(blade([[0,ty,tz,c,c*.1],[b,ty+(high||k.high?0:b*.12),tz+(k.high?.12:c*.75),c*.42,c*.05]],side),WING)
  }
  const fy=bodyAt(kind,k.long*.88).y+r*(k.high?.2:.35),fz=half-k.fin*(k.high?1.05:1.02),fc=k.fin*(k.high?.72:.84)
  skin(blade([[0,fy,fz-(k.high?.5:k.fin*.35),fc*1.32,k.wide*.05],[0,fy+k.fin*.17,fz,fc,k.wide*.05],[0,r*(k.high?.35:.9)+k.fin,fz+k.fin*(k.high?.55:.72),fc*.42,k.wide*.025]],1,true),FIN)
  if(parked&&k.engine){
    // Wheels and legs for a plane standing one body width above the pavement.
    for(const x of [-r*1.65,0,r*1.65]){
      const z=x?k.long*.09:-half+k.wide*1.3,R=x?.55:.4,y=-k.wide+R
      skin([y,-r*.7].map(h=>Array.from({length:8},(_,i)=>[x+.12*Math.cos(i*Math.PI/4),h,z+.12*Math.sin(i*Math.PI/4)])),ENGINE)
      skin([-.32,.32].map(d=>Array.from({length:14},(_,i)=>[x+d,y+R*Math.cos(i*Math.PI/7),z+R*Math.sin(i*Math.PI/7)])),DARK)
    }
  }
  if(k.high){
    // Spinner, a turning disc for the propeller, struts and fixed wheels.
    const disc=[];for(const [R,z] of [[.95,-half-.03],[.95,-half-.02]])disc.push(Array.from({length:20},(_,j)=>[Math.cos(j/10*Math.PI)*R,-.1+Math.sin(j/10*Math.PI)*R,z]));skin(disc,BLADES)
    const bar=(a,b,R,m)=>skin([a,b].map(p=>Array.from({length:6},(_,j)=>[p[0]+Math.cos(j/3*Math.PI)*R,p[1],p[2]+Math.sin(j/3*Math.PI)*R])),m)
    for(const s of [-1,1]){bar([s*r*.8,-r*.7,-.9],[s*2.6,r*1.1,-1.1],.045,WING);bar([s*r*.6,-r*.9,-.5],[s*1.25,-1.35,-.45],.05,WING)}
    const wheel=(x,z)=>skin([-.08,.08].map(d=>Array.from({length:12},(_,j)=>[x+d,-1.42+Math.cos(j/6*Math.PI)*.2,z+Math.sin(j/6*Math.PI)*.2])),DARK)
    wheel(-1.3,-.45);wheel(1.3,-.45);wheel(0,-half+1.1);bar([0,-r*.8,-half+1.1],[0,-1.35,-half+1.1],.05,WING)
  }
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(pos,3));g.setAttribute('normal',new Float32BufferAttribute(nor,3));g.setAttribute('part',new Float32BufferAttribute(part,1))
  return g
}

// ---- paint
const vert=`attribute float part;varying vec3 spot;varying vec3 norm;varying vec3 way;flat varying int kind;
void main(){spot=position;kind=int(part+.5);norm=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);way=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}`
const frag=`uniform vec3 body,belly,tailA,tailB,tailC,engine,tip,horizon,zenith,lightDir;uniform vec4 size;uniform float line,style,cargo,small,daylight,far,cloud,time,above,dusk,onGround;uniform sampler2D grain;
varying vec3 spot;varying vec3 norm;varying vec3 way;flat varying int kind;
#ifdef LETTERS
uniform sampler2D lettering;
uniform float titleWidth;
vec3 decal(vec3 paint,vec2 offset,vec2 span,float row){
  vec2 uv=offset/span+.5;
  if(all(lessThan(abs(uv-.5),vec2(.5)))){
    vec4 ink=texture2D(lettering,vec2(uv.x,uv.y*.5+row));
    return mix(paint,ink.rgb,ink.a);
  }
  return paint;
}
#endif
float edge(float a,float v){float w=fwidth(v)+1e-5;return smoothstep(a-w,a+w,v);}
// Bands, stripes and sweeps of the tail. u runs back, v up, both in heights of the fin.
vec3 tailPaint(float u,float v,float x){
  if(style<1.5)return mix(tailA,tailB,edge(.55,v)*(1.-edge(.8,v)));
  if(style<2.5){float t=u-v*.78;vec3 c=mix(tailA,tailC,edge(.37,t));c=mix(c,tailB,edge(.42,t));return c;}
  if(style<3.5){float s=v*7.;vec3 c=mix(tailA,tailB,edge(.4,u-v*.78));return mix(tailC,c,edge(.42,abs(fract(s)-.5)*2.));}
  if(style<4.5){float t=u-v*.72;vec3 c=mix(tailA,tailB,edge(.36,t)*edge(.0,1.12-v-t*.5)*edge(.42,v+t*.45));return mix(c,tailC,edge(.62,t)*edge(.0,.6-v)*edge(.42,v+t*.45));}
  if(style<5.5){vec3 c=mix(tailA,tailB,smoothstep(.0,1.,v*.75+u*.3));return mix(c,tailC,.55*edge(.84,sin(u*16.+v*5.))*step(v,.7));}
  if(style<6.5){vec2 d=vec2(u-.62,v-.02);float a=atan(d.x,d.y),r=length(d);vec3 ray=mix(tailB,tailC,smoothstep(.8,.15,r));return mix(tailA,ray,edge(.1,sin(a*13.))*edge(.16,r)*(1.-edge(.86,r))*step(-.2,v));}
  if(style<7.5){vec2 g=vec2(u*2.6+v*.8,v*2.6);vec2 c=fract(g)-.5;float n=fract(sin(dot(floor(g),vec2(12.99,78.23)))*437.5),r=length(c);return mix(tailA,n>.45?tailB:tailC,(1.-edge(.2+.24*n,r))*step(.12,n));}
  return mix(tailA,tailB,edge(.8,u-v*.5)*.0+edge(.0,.06-abs(u-v*.72+.04)));
}
void main(){
  vec3 n=normalize(norm),V=normalize(way);if(dot(n,V)>0.)n=-n;
  float R=size.y*.5,s=spot.z+size.x*.5,u=(s-size.x+size.z*1.02+size.z*.35)/size.z,v=(spot.y-R*.75)/size.z,shine=.35,lamp=0.;vec3 c;
  if(kind==0){
    float h=spot.y/R;
    c=mix(belly,body,edge(line,h));
    // The paint of the tail runs down and forward over the back of the body.
    float back=u-v*.6;
    if(style>1.5&&style<2.5)c=mix(c,tailPaint(u,v,spot.x),edge(-.12,u-v*.78)*(1.-edge(1.,u-v*.78)));
    else if(style>5.5)c=mix(c,style>7.5?mix(tailB,tailA,edge(.07,u-v*.95+.12)):tailA,edge(style>7.5?-.12:-.3,u-v*(style>7.5?.95:.5)));
    if(small>.5){float glass=edge(R*.35,spot.y)*(1.-edge(R*1.06,spot.y))*edge(size.x*.19,s)*(1.-edge(size.x*.46,s));c=mix(c,vec3(.03,.045,.06),glass*(1.-edge(.93,abs(fract(s*.9)-.5)*2.)));c=mix(c,tailB,edge(-R*.12,spot.y)*(1.-edge(R*.06,spot.y))*(1.-glass));}
    else{
      // Cabin windows fade into a grey line when they are smaller than a dot of the screen.
      float row=smoothstep(.155,.13,abs(spot.y-R*.2))*step(size.y*1.75,s)*step(s,size.x*.8)*(1.-cargo),p=fract(s/.53),w=clamp(fwidth(s)/.53*1.6,0.,1.);
      c=mix(c,vec3(.035,.045,.06),row*mix(smoothstep(.27,.2,abs(p-.5)),.42,w)*.9);
      lamp=row*mix(smoothstep(.27,.2,abs(p-.5)),.42,w)*step(.25,fract(sin(floor(s/.53)*12.99)*437.5));
      // Six panes around the nose.
      float x=abs(spot.x)/R,band=edge(R*.14,spot.y)*(1.-edge(R*(.5-.1*x),spot.y))*edge(size.y*.12,s)*(1.-edge(size.y*.7,s+spot.y*.25));
      band*=edge(.025,x)*edge(.03,abs(x-.44))*edge(size.y*.012,abs(s-size.y*.5));
      c=mix(c,vec3(.02,.028,.04),band);shine=mix(shine,1.,band);
      for(int i=0;i<2;i++){float d=max(abs(s-(i==0?size.y*1.35:size.x*.79))-.45,abs(spot.y-R*.02)-1.);c=mix(c,c*.62,(1.-edge(.05,abs(d)))*step(R*.5,abs(spot.x)));}
      #ifdef LETTERS
      if(abs(spot.x)>R*.55){
        float side=-sign(spot.x);
        c=decal(c,vec2(side*(s-size.x*.727),spot.y+R*.21),vec2(3.5,.8),.5);
        if(titleWidth>0.)c=decal(c,vec2(side*(s-size.x*.33),spot.y-R*.58),vec2(titleWidth,R*.47),0.);
      }
      #endif
    }
  }else if(kind==1)c=small>.5?body:mix(vec3(.62,.65,.68),vec3(.5,.53,.56),step(n.y,0.));
  else if(kind==2){c=style<1.5||style>7.5?mix(tailPaint(u,v,0.),tailB,style>7.5?smoothstep(.35,.95,v)*step(.5,distance(tailA,tailB)+.2)*.8:0.):tailPaint(u,v,0.);if(style>4.5&&style<5.5)c=mix(c,tailA,smoothstep(.3,-.1,v));}
  else if(kind==3)c=engine;
  else if(kind==4){c=vec3(.045,.05,.055);shine=.1;}
  else if(kind==5)c=tip;
  else{if(fract(dot(gl_FragCoord.xy,vec2(.5,.25)))>.3)discard;c=vec3(.2);}
  c=pow(c,vec3(1.45));vec3 paint=c;
  float sun=max(0.,dot(n,lightDir)),up=.5+.5*n.y;
  vec3 sky=mix(horizon,zenith,.5),ground=horizon*vec3(.42,.41,.36);
  vec3 light=mix(ground,sky,up)*1.12+sun*daylight*mix(vec3(.92,.87,.78),vec3(1.15,.66,.4),dusk);
  c*=light;
  vec3 H=normalize(lightDir-V);c+=shine*daylight*pow(max(0.,dot(n,H)),60.)*1.3+sky*shine*.35*pow(1.-max(0.,-dot(n,V)),4.);
  // By night the cabin is lit, and small lamps on the tailplane light the fin.
  c+=(1.-daylight)*(lamp*vec3(1.,.8,.5)*.8+(kind==2&&small<.5?paint*.22*(1.-.6*clamp(v,0.,1.)):vec3(0.)));
  // On the ground, apron floodlights: warm light from above, strongest on the upper body.
  c+=(1.-daylight)*onGround*paint*vec3(1.,.93,.8)*(.34+.22*max(0.,n.y));
  // The air in between, and the same clouds as in the sky.
  float h=max(.0001,V.y);vec3 air=mix(horizon,zenith,clamp(pow(h,.61)*1.37,0.,1.));
  c=mix(air,c,exp(-far));
  vec2 at=V.xz/(h+.121)*.123+vec2(time*.00054,0.);float k=texture2D(grain,at).b+.34*texture2D(grain,at*2.4+.1).b;
  k=smoothstep(.744-.4*cloud,.967-.27*cloud,k)*smoothstep(0.,.18,h)*above;
  c=mix(c,mix(mix(zenith+.065,vec3(.962,.957,.91),daylight),air,.25),min(1.,k*(.75+.35*cloud)));
  gl_FragColor=vec4(c,1.);
}`
const shapes={}
const shapeOf=(kind,parked)=>shapes[parked?kind+'-ground':kind]??=planeGeometry(kind,parked)
// One plane. `shared` are the uniforms of the scene: light, sky, clouds.
export function plane({kind,paint,parked},shared){
  const k=kinds[kind],s=schemes[paint]||schemes.white,own=v=>({value:new Color(v).convertLinearToSRGB()})
  const m=new ShaderMaterial({side:DoubleSide,vertexShader:vert,fragmentShader:frag,uniforms:{
    body:own(s.body),belly:own(s.belly),tailA:own(s.tail[0]),tailB:own(s.tail[1]),tailC:own(s.tail[2]),engine:own(s.engine),tip:own(s.tip),
    size:{value:[k.long,k.wide,k.fin,k.span]},onGround:{value:parked?1:0},line:{value:s.line??-2},style:{value:s.style},cargo:{value:s.cargo||0},small:{value:k.high||0},far:{value:0},above:{value:0},
    ...Object.fromEntries(['horizon','zenith','lightDir','daylight','cloud','time','grain','dusk'].map(n=>[n,shared?.[n]||{value:n==='lightDir'?new Vector3(.4,.7,.5).normalize():n==='horizon'||n==='zenith'?new Vector3(.6,.75,.85):0}]))
  }})
  const mesh=new Mesh(shapeOf(kind,parked),m);mesh.userData.look=kind+paint;mesh.frustumCulled=false
  return mesh
}
