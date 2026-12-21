// Falls Park, Sioux Falls. East, up, south in metres. Compressed park study,
// not a surveyed elevation model. Each spillway flows toward local -Z.
import {Batch,K,lit,metal,surface,tint} from './mesh.js'
import {random,rect,TAU} from './math.js'
export const poolLevel=.08
export const goldenHour=Date.UTC(2026,8,30,23,18)
export const lookouts=[
  {name:'Footbridge',x:17,z:-20.49,yaw:-.91,alt:.056,zoom:.82},
  {name:'The cascades',x:25.95,z:2.8,yaw:-1.22,alt:.024,zoom:.78},
  {name:'West bank',x:-42.95,z:-4,yaw:1.22,alt:.03,zoom:.82},
  {name:'Powerhouse',x:28,z:-17,yaw:.22,alt:-.04,zoom:.9}
]
const stone=['#965754','#ad7064','#895456','#995c58','#a26660','#754950','#be8778']
const steel=metal('#31404a'),chrome=surface('#cedae0',7,3),glass=surface('#293e49',9,3)
const brick=surface('#b26751',K.brick),trim='#e5bd91',roof=metal('#364f53')

export function fallsPark(){
  const walls=[],wall=(x,z,w,d,h=4.1)=>walls.push({points:rect(x,z,w,d),height:h})
  for(const z of [-20,-24])wall(-8.5,z,67,.15)
  for(const x of [-42,25]){
    wall(x,-8, .24,24)
    wall(x,-33,.24,18)
  }
  for(const [x,w] of [[-48,12],[35,20]]){
    wall(x,4,w,.35)
    wall(x,-42,w,.35)
  }
  wall(-54,-19,.3,46)
  wall(45,-19,.3,46)
  wall(38,-6,12.6,17.8,12)
  return {id:'sioux-falls',falls:true,name:'Falls Park · Sioux Falls, SD',seed:'Big Sioux',zone:'America/Chicago',
    lat:43.556,lon:-96.723,osm:false,limit:{x0:-105,z0:-90,x1:90,z1:95},
    roads:[{name:'Falls Park Drive',width:6.4,points:[{x:54,z:-76},{x:54,z:67}]}],
    props:[],buildings:[],signals:[],rides:[],lots:[],fields:[],groves:[],places:[],walls,
    floors:[{x0:-55,x1:-42,z0:-43,z1:5,y:3},{x0:25,x1:46,z0:-43,z1:5,y:3},
      {x0:-43,x1:26,z0:-24.3,z1:-19.7,y:3}],
    spawn:{...lookouts[0]},startCar:{x:51,z:-21,yaw:0}}
}

function ledge(f,r,x,z,w,d,top,base=-.22){
  const col=r.pick(stone),n=7
  const points=Array.from({length:n},(_,i)=>{
    const a=TAU*(i+r.range(-.19,.19))/n
    return [Math.cos(a)*w*r.range(.49,.64),Math.sin(a)*d*r.range(.49,.64)]
  })
  const ring=(y,k)=>points.map(([u,v])=>[x+u*k,y+.045*u-.028*v,z+v*k])
  const cap=ring(top,.84),mid=ring(top-Math.min(.26,(top-base)*.24),1),foot=ring(base,1.04)
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    f.face([foot[i],mid[i],mid[j],foot[j]],surface(tint(col,.74),K.stone))
    f.face([mid[i],cap[i],cap[j],mid[j]],surface(col,K.stone))
    f.face([cap[j],cap[i],[x,top,z]],surface(tint(col,1.13),K.stone))
  }
}

function cascade(f,r,x,z,w,crest,toe,seed){
  const drop=crest-toe,depth=1.2+drop*.32
  const sheet=surface('#85c7cc',44,seed)
  // Travel time along the falling sheet drives the palette, so streaks
  // accelerate with the water instead of moving at a constant UV speed.
  const slices=Math.ceil(w/.85)
  const edge=(i,j)=>{
    const u=i/slices,v=j/9
    const a=seed+u*w*2.4
    return [x+w*(u-.5)*(1+.045*v)+.043*Math.sin(a+v*3),
      crest-drop*v*v+.074*Math.sin(a*2.12)*(1-v)+.035*Math.sin(a+v*5),
      z-depth*v+.105*Math.sin(a)+.057*Math.sin(a*2.34+v*1.5)]
  }
  for(let i=0;i<slices;i++){
    const a=i*w/slices,b=(i+1)*w/slices
    for(let j=0;j<9;j++){
      const step=Math.sqrt(2*drop/9.81)/9
      f.face([edge(i,j),edge(i,j+1),edge(i+1,j+1),edge(i+1,j)],sheet,
        [[a,j*step],[a,(j+1)*step],[b,(j+1)*step],[b,j*step]])
    }
    const left=edge(i,0),right=edge(i+1,0)
    f.face([left,right,[right[0],crest,z+1],[left[0],crest,z+1]],sheet,
      [[a,0],[b,0],[b,-.26],[a,-.26]])
  }
  const froth=surface('#d3e3dc',45,seed)
  for(let i=0;i<w*1.7;i++){
    const dx=r.range(-w*.51,w*.51),size=r.range(.24,.83)
    f.ball(x+dx,toe+.045,z-depth-r.range(0,.9),size,size*r.range(.23,.65),size*1.13,froth,7,4)
  }
  f.flat(x,toe+.036,z-depth-2.05,w*1.18,5.1,surface('#c0e0da',46,seed))
}

function cottonwood(f,r,x,y,z,h){
  const bark=surface('#543936',K.bark)
  f.tube([x,y,z],[x+.24,y+h*.71,z],h*.028,bark,7,h*.013)
  const col=r.pick(['#758246','#8b893f','#c78a36','#5d763d','#ac6333','#bda24a'])
  for(let i=0;i<6;i++){
    const a=i*2.4,radius=h*r.range(.13,.25),dx=Math.cos(a)*radius,dz=Math.sin(a)*radius
    const b=y+h*(.57+i*.055)
    if(i<4)f.tube([x,y+h*.32,z],[x+dx,b,z+dz],h*.015,bark,5,.035,false)
    f.ball(x+dx,b,z+dz,h*.25,h*.254,h*.22,tint(col,.68+i*.08),7,4,false)
  }
}

function railing(f,x,z,len,yaw=0){
  const g=f.at(x,3,z,yaw),n=Math.ceil(len/2)
  g.tube([0,1.08,0],[len,1.08,0],.045,chrome,10)
  for(const y of [.21,.49,.77])g.box(len/2,y,0,len,.024,.024,steel)
  for(let i=0;i<=n;i++){
    g.box(i*len/n,.53,0,.073,1.06,.073,steel)
    g.box(i*len/n,.05,0,.16,.1,.16,steel)
  }
}

function windowBay(g,w,h){
  g.box(0,h/2,0,w+.26,h+.2,.12,'#5b3934')
  g.box(0,h/2,.09,w,h,.08,glass)
  for(const x of [-1,0,1])g.box(x*w/2,h/2,.15,.07,h,.1,steel)
  for(let i=1;i<=4;i++)g.box(0,h*i/4,.15,w,.068,.1,steel)
  g.box(0,-.08,.1,w+.38,.18,.33,trim)
}

function powerhouse(f){
  const g=f.at(38,3,-6,-Math.PI/2)
  g.box(0,4.4,0,17.5,8.8,12.4,brick)
  g.box(0,.44,0,17.8,.88,12.7,surface('#916456',K.stone))
  for(const side of [-1,1]){
    const b=g.at(0,0,0,side<0?Math.PI:0)
    for(let i=-2;i<=2;i++){
      const p=b.at(i*3.31,1.43,6.25)
      windowBay(p,2.07,4.65)
      for(let j=0;j<11;j++){
        const a=Math.PI*j/11,c=Math.PI*(j+1)/11
        const v=(t,r)=>[r*Math.cos(t),4.65+r*Math.sin(t),.12]
        p.face([[0,4.65,.12],v(a,1.04),v(c,1.04)],glass)
        p.face([v(a,1.07),v(a,1.3),v(c,1.3),v(c,1.07)],j===5?trim:'#d48c6a')
      }
    }
    for(let i=-3;i<=2;i++)b.box((i+.5)*3.31,4.3,6.23,.41,8.6,.43,brick)
    const end=b.at(8.77,0,0,Math.PI/2)
    for(const x of [-3.7,0,3.7])windowBay(end.at(x,1.4,0),2.45,5.5)
    end.face([[-6.2,8.8,0],[6.2,8.8,0],[0,11.2,0]],brick)
    b.face([[-9.3,8.83,6.8],[9.3,8.83,6.8],[9.3,11.31,0],[-9.3,11.31,0]],roof)
    b.box(0,8.51,0,18.2,.32,13.1,trim)
  }
  g.box(-6,10,2,1.1,5.1,1.16,brick)
  g.box(-6,12.6,2,1.32,.24,1.4,trim)
}

function tower(f){
  const g=f.at(-61,3,9)
  g.box(0,8,0,6.6,16,6.6,brick)
  for(let i=0;i<4;i++){
    const wall=g.at(0,0,0,i*Math.PI/2)
    for(let j=0;j<4;j++)windowBay(wall.at(0,1+j*3.72,3.31),1.27,2.2)
    for(const x of [-2.9,2.9])wall.box(x,8,3.38,.44,16,.36,trim)
    for(const x of [-2.78,0,2.78])windowBay(wall.at(x,16.28,4.1),2.67,2.7)
    wall.face([[-4.85,19.25,4.85],[4.85,19.25,4.85],[0,22.41,0]],roof)
  }
  for(const y of [15.94,19.21])g.box(0,y,0,9.6,.44,9.6,trim)
  g.box(0,2.24,11,12,4.48,16,brick)
  g.box(0,4.54,11,12.8,.6,16.7,roof)
  for(let i=0;i<5;i++)windowBay(g.at(6,.79,5+i*3,Math.PI/2),2.24,2.68)
}

export function fallsGeometry(){
  const solid=new Batch(),water=new Batch(),f=solid.at(),flow=water.at(),r=random('Falls Park | quartzite')
  const granite=surface('#946b60',K.stone)
  flow.flat(-8.5,poolLevel,-35,68,88,surface('#296b80',43))
  for(const [x,w] of [[-71,58],[37,24]]){
    f.box(x,1.38,-14,w,3.16,61,granite)
    f.flat(x,3,-14,w,61,'#78864d')
  }
  f.flat(-48,3.02,-19,10.8,48,'#c2977b')
  f.flat(35,3.02,-19,19.7,48,'#bd9479')
  for(const x of [-42,25]){
    railing(f,x,4,24,Math.PI/2)
    railing(f,x,-24,18,Math.PI/2)
    for(let i=0;i<46;i++){
      const z=r.range(-42,6)
      if(z<-18&&z>-26)continue
      ledge(f,r,x+(x<0?1:-1)*r.range(.4,2.9),z,r.range(2,6),r.range(2.5,6),r.range(.16,2.2))
    }
  }
  for(const [x,w] of [[-54,12],[25,20]]){
    for(const z of [4,-42])railing(f,x,z,w)
    railing(f,x<0?x:x+w,4,46,Math.PI/2)
  }
  f.box(-8.5,2.73,-22,67,.5,4.3,steel)
  for(let i=0;i<20;i++)f.box(-8.5,2.97,-23.9+i*.2,67,.06,.192,surface('#a87755',K.wood))
  for(const z of [-20,-24])railing(f,-42,z,67)
  for(const x of [-29,-9,11]){
    f.box(x,1.18,-22,1.6,2.7,3.2,granite)
    f.box(x,2.26,-22,2.5,.4,4,trim)
  }
  let seed=0
  for(const [z,y,toe,depth,streams] of [
    [6,5.3,poolLevel,13,[[-32,6],[-19.5,11.5],[-5,12.5],[6.7,7.2],[16.5,4.4]]],
    [18,9.7,5.3,13,[[-29.5,8],[-13.5,10.1],[.8,11.2],[14,6]]],
    [30,13.5,9.7,22,[[-21,9],[-8,9.5],[5,6],[14.5,6]]]
  ]){
    f.box(-8.5,(y+toe)/2-.18,z+depth/2+.24,67,y-toe,depth,granite)
    flow.flat(-8.5,y,z+depth/2+.4,67,depth,surface('#387d88',47))
    for(const [x,w] of streams)cascade(flow,r,x,z,w,y,toe+(.008),++seed)
    for(let x=-41;x<25;x+=1.2){
      if(streams.some(([cx,w])=>Math.abs(x-cx)<w/2-.12))continue
      ledge(f,r,x,z-.4,r.range(2.9,5),r.range(3.4,5.4),y+r.range(.14,1.21),toe-.25)
      ledge(f,r,x,z-2.8,3.4,r.range(2,5),toe+r.range(.6,2.48),toe-.22)
    }
    for(let i=0;i<18;i++)ledge(f,r,r.range(-41,24),z+r.range(2,depth-1),r.range(1.2,6),r.range(1.3,4),y+r.range(.2,.88),y-.52)
  }
  for(let i=0;i<30;i++)ledge(f,r,r.range(-36,22),r.range(-6,2),r.range(.7,3.9),r.range(.9,3),r.range(.15,.86))
  for(const x of [-49,32])for(let i=0;i<39;i++){
    const z=r.range(7,55)
    ledge(f,r,x+r.range(-4,4),z,14,12,4.5+Math.min(z*.32,10)+r.range(-1,1.8))
  }
  powerhouse(f)
  tower(f)
  f.box(-8,6,58,112,15.6,17,surface('#687244',K.grass))
  for(let i=0;i<35;i++){
    const x=r.range(-97,73)
    cottonwood(f,r,x,13.3,r.range(48,59),r.range(4,14))
  }
  for(const side of [-1,1])for(let i=0;i<38;i++){
    const z=r.range(-50,42),x=side<0?r.range(-94,-56):r.range(48,84)
    if((side<0&&z<18&&z>-24)||(side>0&&x<61))continue
    cottonwood(f,r,x,z>12?5:2.67,z,r.range(4,14))
  }
  for(const x of [-51,34])for(const z of [9,14,21,26,35,44])cottonwood(f,r,x,z*.3+4,z,r.range(7,14))
  for(let i=0;i<34;i++){
    const x=r.range(-106,71),z=r.range(77,110),h=r.range(15,32)
    f.box(x,h/2,z,r.range(7,19),h,15,r.pick(['#885953','#877478','#685964','#a97c69']))
  }
  for(let i=0;i<38;i++){
    const z=-93+i*4.8
    f.box(-115,1,z,15,r.range(3,8),5,'#635963')
  }
  for(const [x,z] of [[-47,-38],[-47,2],[29,-37],[28,1]]){
    f.cyl(x,5.1,z,.08,4.2,steel)
    f.box(x,7.21,z,.55,.37,.55,lit('#ffcb81',1.33))
    f.box(x,7.46,z,.77,.13,.77,steel)
  }
  // Split the secondary runs into thin rills between the exposed shelves.
  for(const [x,z,h,y] of [[-26.5,2.6,5.07,.08],[-11.8,2.1,4.8,.08],[3,2.4,4.23,.08],[12,2.35,4.4,.08],[-21,14.4,9,5.3]]){
    ledge(f,r,x,z+1.5,2.12,3.4,h,y)
    cascade(flow,r,x,z,.64,h+.02,y,++seed)
  }
  for(let i=0;i<54;i++){
    const x=r.range(-40,24),z=r.range(4.9,7.5)
    if(Math.abs(x+26)<2.6||Math.abs(x+12)<1.37||Math.abs(x-2.84)<1.32||Math.abs(x-12)<1.85){
      f.ball(x,5.62,z,r.range(.44,1.56),r.range(.3,.72),1.03,r.pick(['#6c832e','#708644','#c5a33b']),7,4,false)
    }
  }
  f.box(-8,1.5,-81,67,3,5,granite)
  for(let i=0;i<19;i++)cottonwood(f,r,r.range(-50,27),2.93,-81,r.range(5,10))
  return {solid,water}
}
