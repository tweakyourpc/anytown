// Builds the sights of the national parks from their line in sights-data.js: one builder for every kind.
// f: where to draw, small: parts that only show from near by, o: name, size and
// ground(x,z), the height of the ground beside the middle of the sight, in metres across and in front.
import {K,surface,lit,metal} from './mesh.js'
import {TAU,clamp,lerp,random} from './math.js'
import {sightList} from './sights-data.js'
import {shapes} from './engine/shapes/index.js'
import {build as assemble} from './engine/shapes/kit.js'
import {building,good,waiting} from './sights-progress.js'

const stone=c=>surface(c,K.stone),wood=c=>surface(c,K.wood),rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
const blend=(a,b,t)=>{const p=rgb(a),q=rgb(b);return '#'+p.map((v,i)=>Math.round(clamp(lerp(v,q[i],t),0,255)).toString(16).padStart(2,'0')).join('')}
const ramp=(stops,t)=>{for(let i=1;i<stops.length;i++)if(t<=stops[i][0])return blend(stops[i-1][1],stops[i][1],clamp((t-stops[i-1][0])/(stops[i][0]-stops[i-1][0]||1)));return stops.at(-1)[1]}
// Layers of rock by region, as [colours, thickness of a layer].
const rocks={
  red:[['#a9714f','#b9714a','#c07a50','#c98c62','#b86c45','#bd744b'],2.6],pink:[['#d98f63','#e2a57c','#cf7d55','#ecc7a4','#d88a5e','#e7b48e'],2.2],
  tan:[['#c6a67c','#b8946b','#d0b48c','#bd9c74'],3],grey:[['#96908a','#a29c93','#88837d','#9b958c'],3.4],dark:[['#4a4542','#57504b','#3f3b39'],3],pale:[['#d5c7ad','#c9b59b','#dcd2bd','#c8a99a'],2.4]}
const rockOf={Arches:'red',Canyonlands:'red','Capitol Reef':'red',Zion:'red','Bryce Canyon':'pink','Mesa Verde':'tan','Grand Canyon':'tan','Petrified Forest':'red',Badlands:'pale','Joshua Tree':'tan',Saguaro:'tan',
  Chiricahua:'grey','Carlsbad Caverns':'pale','Crater Lake':'dark','Hawaiʻi Volcanoes':'dark','American Samoa':'dark','Virgin Islands':'grey',Pinnacles:'tan'}
const layer=(o,shift=0)=>{const [colors,step]=rocks[rockOf[o.park]||'grey'],mats=colors.map(stone);return y=>mats[((Math.floor((y+shift+400)/step)%mats.length)+mats.length)%mats.length]}

// Rock, bark or cast metal along a path. path: [across, up, in front, half width, half depth]
function limb(f,path,mat,r,{around=12,rough=.08,cap=true}={}){
  const phase=r()*9,skin=path.map(([x,y,z,w,d=w],i)=>{
    const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,tx=(b[0]-a[0])/l,ty=(b[1]-a[1])/l,worn=1+(r()-.5)*rough
    return Array.from({length:around+1},(_,k)=>{
      const t=k%around/around*TAU,c=Math.cos(t),s=Math.sin(t),q=(1+rough*.8*Math.sin(t*3+i*.6+phase)+rough*.5*Math.sin(t*5-i*1.1+phase))*worn
      return {at:[x+ty*c*w*q,y-tx*c*w*q,z+s*d*q],n:[ty*c,-tx*c,s]}
    })
  })
  for(let i=1;i<skin.length;i++)for(let k=0;k<around;k++){
    const four=[skin[i-1][k+1],skin[i-1][k],skin[i][k],skin[i][k+1]].reverse()
    f.face(four.map(p=>p.at),mat((four[0].at[1]+four[2].at[1])/2),undefined,four.map(p=>p.n))
  }
  if(cap){const top=skin.at(-1),[x,y,z]=path.at(-1);for(let k=0;k<around;k++)f.face([[x,y,z],top[k+1].at,top[k].at],mat(y),undefined,[[0,1,0],[0,1,0],[0,1,0]])}
}
const block=(f,x,z,y,w,h,r,mat,flat=1)=>limb(f,[[x,y-h*.25,z,w*.8,w*.8*flat],[x,y+h*.2,z,w,w*flat],[x+w*.05,y+h*.6,z,w*.9,w*.86*flat],[x+w*.05,y+h*.9,z,w*.5,w*.5*flat],[x,y+h,z,w*.12,w*.12*flat]],mat,r,{around:9,rough:.2})
// Rings of ground around a middle, laid on the terrain. color(angle, metres from the shore) and shore(angle)
// Inside the shore the ground is level, outside it falls to the terrain within the first rings.
function carpet(f,o,shore,rings,color,lift=.1,level=null,n=72,soft=true){
  const at=(k,d)=>{const a=k%n/n*TAU,s=shore(a),q=d<0?s*(1+d):s+d,x=Math.sin(a)*q,z=Math.cos(a)*q;const y=o.ground(x,z)+lift;return [x,level===null?y:d<=0?level:lerp(level,y,clamp(d/rings.at(-1)*1.6)),z]}
  for(let i=1;i<rings.length;i++)for(let k=0;k<n;k++){
    const a=rings[i-1],b=rings[i],four=[at(k,a),at(k,b),at(k+1,b),at(k+1,a)]
    f.face(a===-1?[four[0],four[1],four[2]]:four,color((k+.5)/n*TAU,(a+b)/2),undefined,(a===-1?[0,1,2]:[0,1,2,3]).map(()=>[0,1,0]))
    // Colours run into each other: every corner takes the one of its own spot.
    if(soft){const data=f.b.data,ends=a===-1?[[k,a],[k,b],[k+1,b]]:[[k,a],[k,b],[k+1,b],[k+1,a]];ends.forEach(([j,d],i)=>[1,3,5].forEach((at,c)=>{data[data.length-(ends.length-i)*4+c]=parseInt(color(j%n/n*TAU,d).color.slice(at,at+2),16)}))}
  }
}
const wave=(a,seed)=>.5*Math.sin(a*3+seed)+.3*Math.sin(a*7+seed*2.3)+.2*Math.sin(a*13+seed*4.1)
const ruler=n=>Array.from({length:n+1},(_,i)=>i/n)
const sinter='#cfc8ba'

const build={
  geyser(f,small,o,r){
    const {wide=14,cone=2}=o.size,base=wide/2,crust=a=>base*(1+.25*wave(a,2))
    carpet(f,o,crust,[0,2,5,9,14,20],(a,d)=>stone(blend(blend('#ded8cc','#b98a58',clamp(wave(a*2,5)*1.4)),'#a49a80',clamp(d/22))),.1)
    limb(f,[[0,-2,0,base*1.05],[0,cone*.25,0,base*.86],[0,cone*.6,0,base*.52],[0,cone*.9,0,base*.27],[0,cone,0,base*.16]],y=>stone(blend('#b7a588',sinter,clamp(y/cone))),r,{around:20,rough:.16,cap:false})
    limb(f,[[0,cone*.45,0,base*.1],[0,cone*.97,0,base*.165]],()=>stone('#3c3a38'),r,{around:12})
    for(let i=0;i<18;i++){const a=r()*TAU,d=base*r.range(.2,.75);small.ball(Math.sin(a)*d,cone*(1-d/base)*.86,Math.cos(a)*d,r.range(.15,.5),r.range(.1,.3),r.range(.15,.5),stone(blend(sinter,'#efeae0',r())),6,4)}
  },
  spring(f,small,o){
    const shore=o.shore||(a=>o.size.wide/2*(1+.1*wave(a,1))),R=o.size.wide/2,big=clamp(R/30,.12,1.6)
    const water=[[-1,'#0a3f9a'],[-.62,'#0f63bb'],[-.36,'#1c97c4'],[-.17,'#3fbdae'],[-.06,'#9ccf86'],[0,'#e9d95a']]
    const mats=[[0,'#efd447'],[2.2,'#eda928'],[6,'#e07f1c'],[12,'#bd561b'],[19,'#8d4a30'],[25,'#8f7c6e'],[32,'#b9afa1'],[44,'#a8a48e']]
    const level=Math.max(...ruler(24).flatMap(t=>[0,.35,.7,1].map(q=>{const a=t*TAU,s=shore(a)*q;return o.ground(Math.sin(a)*s,Math.cos(a)*s)})))+.15
    carpet(f,o,shore,[-1,-.86,-.74,-.63,-.53,-.44,-.36,-.29,-.23,-.18,-.13,-.09,-.06,-.03,0],(a,d)=>surface(ramp(water,Math.min(-.01,d+.06*wave(a,3)*(d+1))),K.water),.1,level,big>.4?144:48)
    // The mats run out in streams: far along some directions, short between them.
    const reach=a=>.62+.75*Math.max(0,wave(a*2,4.2))+.3*Math.sin(a*23)*Math.sin(a*9+1)
    carpet(f,o,shore,[0,.7,1.4,2.2,3,4,5,6,7.2,8.5,10,11.5,13,15,17,19,21.5,24,27,31,37,44].map(d=>d*big),(a,d)=>stone(ramp(mats,d/big/Math.max(.35,d/big>28?1:reach(a)))),clamp(R/150,.14,.4),level,big>.4?144:48)
  },
  terraces(f,small,o,r){
    const {high,wide}=o.size,n=11
    for(let i=0;i<n;i++){
      const t=i/n,y=high*t,R=wide/2*(1-t*.78),z=-wide*.16*t*2
      for(let j=0;j<9;j++){
        const a=(j/8-.5)*2.5,x=Math.sin(a)*R*.86,d=z+Math.cos(a)*R*.5,w=R*r.range(.17,.27),edge=Array.from({length:12},(_,k)=>{const q=-k/12*TAU;return {x:x+Math.cos(q)*w*r.range(.9,1.1),z:d+Math.sin(q)*w*.75}})
        const base=o.ground(x,d),h=high/n*r.range(.8,1.3)
        f.prism(edge,base+y-2,h+2,stone(ramp([[0,'#f1ece2'],[.6,'#dcc9a8'],[.85,'#c98a4c'],[1,'#a9683a']],r())),stone('#efe9de'))
        f.prism(edge.map(p=>({x:x+(p.x-x)*.84,z:d+(p.z-d)*.84})),base+y+h,.03,surface(r()<.6?'#69b9c0':'#c9e2dc',K.water))
      }
    }
  },
  arch(f,small,o,r){
    const {span,high,thick}=o.size,mat=layer(o),n=26
    limb(f,[[-span/2-thick,-8,0,thick*1.7,thick*1.5],...ruler(n).map(t=>{const a=Math.PI*(1-t),leg=Math.abs(Math.cos(a));return [Math.cos(a)*(span/2+thick*.7),Math.sin(a)**.72*(high+thick*.6),r.range(-.1,.1)*thick,thick*(.62+.75*leg**3),thick*(.7+.7*leg**3)]}),[span/2+thick,-8,0,thick*1.9,thick*1.6]],mat,r,{around:14,rough:.13})
  },
  doublearch(f,small,o,r){
    const {span,high}=o.size
    build.arch(f.at(0,0,0,.35),small,o,r)
    build.arch(f.at(-span*.12,0,-span*.33,-.42),small,{...o,size:{span:span*.72,high:high*.7,thick:o.size.thick*.86}},r)
    for(const [x,z,w,h] of [[-span*.72,-span*.12,11,high*.8],[span*.66,-span*.16,12,high*.9]])limb(f,[[x,-6,z,w*1.2],[x,h*.4,z,w],[x,h*.8,z,w*.8],[x,h,z,w*.4]],layer(o),r,{rough:.16})
  },
  balanced(f,small,o,r){
    const {high,wide}=o.size,mat=layer(o),foot=high*.56
    limb(f,[[0,-6,0,wide*.75],[0,foot*.25,0,wide*.52],[0,foot*.6,0,wide*.34],[0,foot*.88,0,wide*.24],[0,foot,0,wide*.2]],mat,r,{rough:.13})
    limb(f,[[0,foot,0,wide*.22],[.6,foot+high*.07,0,wide*.42,wide*.36],[.9,foot+high*.2,0,wide*.5,wide*.42],[.7,foot+high*.34,0,wide*.4,wide*.35],[.5,high,0,wide*.16]],layer(o,1.4),r,{rough:.15})
    for(let i=0;i<5;i++)block(f,wide*r.range(-1.3,1.3),wide*r.range(-1,.9),0,r.range(1,3),r.range(1.4,4),r,mat)
  },
  hoodoos(f,small,o,r){
    const {high,wide,count}=o.size,tall=(x,z,h,w)=>{
      const g=o.ground(x,z),path=[[x,g-4,z,w*1.5]],n=Math.max(5,Math.round(h/2.6))
      for(let i=0;i<=n;i++){const t=i/n;path.push([x+Math.sin(i*1.7+x)*w*.08,g+h*t,z,w*(1.25-.62*t)*(i%2?.8:1.06)])}
      path.push([x,g+h+w*.5,z,w*.95],[x,g+h+w*1.3,z,w*.82],[x,g+h+w*1.6,z,w*.3])
      limb(f,path,layer(o,g),r,{around:8,rough:.16})
    }
    // The one with the name stands alone in front, the others in rows behind it.
    if(o.model)o.model(f);else tall(0,0,high,high*.075)
    for(let i=1;i<count;i++){const z=-wide*(.08+.9*r()),x=(r()-.5)*wide*1.7;tall(x,z,high*r.range(.35,.95),r.range(1.3,3))}
  },
  spire(f,small,o,r){
    const {high,wide,count}=o.size
    for(let i=0;i<count;i++){
      const x=count>1?(i/(count-1)-.5)*wide*r.range(.85,1.1):0,z=count>1?(r()-.5)*wide*.35:0,h=high*(i===(count>>1)?1:r.range(.35,.85)),w=count>1?Math.max(wide/count*.75,h*.12):wide/2,g=o.ground(x,z)
      limb(f,[[x,g-8,z,w*1.3],[x,g+h*.2,z,w],[x+w*.1,g+h*.45,z,w*.62],[x+w*.05,g+h*.7,z,w*.42],[x+w*.12,g+h*.9,z,w*.27],[x+w*.1,g+h,z,w*.08]],layer(o,g),r,{around:11,rough:.2})
    }
  },
  boulders(f,small,o,r){
    const {high,wide,count}=o.size
    block(f,0,0,o.ground(0,0),high*.7,high,r,layer(o),.8)
    for(let i=1;i<count;i++){const a=r()*TAU,d=wide/2*Math.sqrt(r.range(.12,1)),x=Math.sin(a)*d,z=Math.cos(a)*d-2,h=high*r.range(.2,.75);block(f,x,z,o.ground(x,z),h*r.range(.6,1),h,r,layer(o,i),r.range(.7,1.2))}
  },
  tree(f,small,o,r){
    const {high,wide}=o.size,R=wide/2,bark=['#8f4f31','#84482d','#955638'].map(c=>surface(c,K.bark)),lean=r.range(-.01,.01)
    limb(f,[[0,-3,0,R*1.35],[0,.4,0,R*1.12],[0,high*.03,0,R],[0,high*.12,0,R*.74],[lean*high,high*.4,0,R*.62],[lean*high,high*.7,0,R*.46],[lean*high,high*.9,0,R*.24],[lean*high,high,0,R*.05]],y=>bark[Math.abs(Math.floor(y*1.7))%3],r,{around:16,rough:.13})
    for(let i=0;i<26;i++){
      const t=r.range(.42,1),y=high*t,a=r()*TAU,l=R*(1.5+2.2*(1-t))*r.range(.7,1.2),x=lean*high+Math.sin(a)*l,z=Math.cos(a)*l
      f.tube([lean*high,y-1,0],[x*.8,y,z*.8],R*.09*(1.4-t),bark[1],5,R*.04)
      f.ball(x,y+.6,z,l*.62,l*.38,l*.62,blend('#3c5a33','#5d7746',r()),7,5)
    }
  },
  grove(f,small,o,r){
    const one=o.model?(g,s,q)=>o.model(g,q.size.high/o.size.high):build.tree
    for(let i=0;i<o.size.count;i++){
      const a=i*2.4,d=i?6+Math.sqrt(i)*7:0,x=Math.sin(a)*d,z=Math.cos(a)*d-4
      one(f.at(x,o.ground(x,z),z),small,{...o,size:{high:o.size.high*(i?r.range(.62,.96):1),wide:o.size.wide*(i?r.range(.5,.95):1)}},r)
    }
  },
  // The water follows the steepest way down that the surveyed ground has near the spot.
  falls(f,small,o,r){
    const {high,wide}=o.size,run=o.slope||{x:0,z:-high*.12,dx:0,dz:1,length:high*.24+4,drop:high},n=22,strands=Math.max(5,Math.min(26,Math.round(wide/1.1)))
    for(let s=0;s<strands;s++){
      const u=(s/(strands-1)-.5)*wide*.9,half=wide/strands*r.range(.55,1.1),out=r.range(.3,1.5)*Math.max(1,high/45);let before=null
      for(let i=0;i<=n;i++){
        const t=i/n,d=run.length*t**1.5,wander=Math.sin(t*5+s)*half*.3+(u*(1+t*.45)),x=run.x+run.dx*d-run.dz*wander,z=run.z+run.dz*d+run.dx*wander
        const free=run.top!=null?run.top-run.drop*t:high*(1-t),y=Math.max(o.ground(x,z)+out,free+.4),a=[x+run.dz*half,y,z-run.dx*half],b=[x-run.dz*half,y,z+run.dx*half]
        if(before)f.face([before[0],before[1],b,a],blend('#c6d7dd','#f8fbfb',clamp(.35+.5*r()+.2*t)),undefined,[0,1,2,3].map(()=>[run.dx*.8,.6,run.dz*.8]))
        before=[a,b]
      }
    }
    const x=run.x+run.dx*run.length,z=run.z+run.dz*run.length
    for(let i=0;i<14;i++){const px=x+(r()-.5)*wide*1.5,pz=z+(r()-.2)*wide*.6;block(f,px,pz,o.ground(px,pz),r.range(.6,2),r.range(.7,2.2),r,layer(o))}
  },
  cave(f,small,o,r){
    const {high,wide}=o.size,mat=layer(o)
    limb(f,ruler(18).map(t=>{const a=Math.PI*(1-t);return [Math.cos(a)*(wide/2+high*.32),Math.sin(a)*(high+high*.25)-1,0,high*(.34+.12*Math.abs(Math.cos(a))),high*.62]}),mat,r,{around:10,rough:.24})
    const mouth=ruler(16).map(t=>{const a=Math.PI*t;return [Math.cos(a)*wide*.56,Math.sin(a)*high*1.06-.4,-high*.12]})
    for(let i=1;i<mouth.length;i++)f.face([[0,-.4,-high*.12],mouth[i-1],mouth[i]],'#0b0a0a')
    for(let i=0;i<9;i++)f.box(0,-.1-i*.02,high*.35+i*.9,wide*.5,.3,.86,stone('#a29c90'))
    for(const s of [-1,1]){small.tube([s*wide*.27,1,high*.3],[s*wide*.27,1,high*.3+8],.04,metal('#6d7275'),6);for(let i=0;i<5;i++)small.box(s*wide*.27,.5,high*.3+i*2,.07,1,.07,metal('#6d7275'))}
  },
  lighthouse(f,small,o){
    const {high,wide}=o.size,R=wide/2,white='#efeee8',top=high*.74
    f.cyl(0,.3,0,R*1.25,.8,stone('#a29f97'),20);f.cyl(0,top/2+.4,0,R,top,surface(white,K.brick),20,R*.72)
    f.cyl(0,top+.55,0,R*1.05,.3,metal('#33393c'),20);f.cyl(0,top+high*.09,0,R*.55,high*.13,surface('#a9d3de',K.glass),12);f.ball(0,top+high*.09,0,R*.22,R*.3,R*.22,lit('#ffe9b0',1.4),10,6)
    f.cyl(0,top+high*.2,0,R*.68,high*.1,metal('#8c2f26'),16,.08)
    for(let i=0;i<14;i++){const a=i/14*TAU;small.box(Math.sin(a)*R,top+1.1,Math.cos(a)*R,.05,1,.05,metal('#33393c'))}
    f.box(0,1.5,R*.95,1,2.1,.2,'#6b3a2a');house(f.at(R+3.6,0,-1),7,5,3,white,'#8c2f26')
  },
  cabin(f,small,o,r){
    const {wide,high,stone:rock}=o.size,d=wide*.72,h=high*.55
    if(rock)f.box(0,.4,0,wide+.5,2.2,d+.5,stone('#8d877d'))
    for(let i=0;i<h/.27;i++){const y=.2+i*.27+(rock?1:0),c=wood(r()<.5?'#77583d':'#6b4d34');for(const s of [-1,1]){f.tube([-wide/2-.25,y,s*d/2],[wide/2+.25,y,s*d/2],.145,c,7);f.tube([s*wide/2,y+.13,-d/2-.25],[s*wide/2,y+.13,d/2+.25],.145,c,7)}}
    house(f.at(0,rock?1:0,0),wide-.2,d-.2,h,'#4c3a2a','#5a4a3c',high-h)
    f.box(-wide*.2,1.1+(rock?1:0),d/2+.12,1,2,.12,wood('#4b3323'));f.box(wide*.22,1.5+(rock?1:0),d/2+.12,1,.9,.1,surface('#33434a',K.glass))
    f.box(wide/2+.2,high*.55,0,1.1,high*1.15,1.2,stone('#8d877d'))
  },
  chapel(f,small,o,r){
    build.cabin(f,small,{...o,size:{...o.size,high:o.size.high*.86}},r);const y=o.size.high*.86,z=o.size.wide*.3
    f.box(0,y+.3,z,1.7,1.5,1.5,wood('#6b4d34'));f.cyl(0,y+1.6,z,1.5,1.2,wood('#5a4a3c'),4,.05);f.box(0,y+2.9,z,.12,1.5,.12,wood('#e6dfd0'));f.box(0,y+3.1,z,.8,.12,.12,wood('#e6dfd0'))
  },
  watchtower(f,small,o,r){
    const {high,wide}=o.size,R=wide/2,mat=layer(o)
    limb(f,[[0,-3,0,R*1.12],[0,high*.3,0,R*.95],[0,high*.7,0,R*.86],[0,high,0,R*.86]],mat,r,{around:20,rough:.05});f.cyl(R*1.6,2.4,1,R*1.35,5.4,stone('#a98a66'),18)
    for(let i=0;i<14;i++){const a=i*2.4,y=high*(.2+.68*(i/14));f.at(0,y,0,a).box(0,0,R*.9,.5,.8,.4,'#1f1b18')}
    for(let i=0;i<10;i++){const a=i/10*TAU;f.at(0,high*.9,0,a).box(0,0,R*.83,1.1,1.5,.5,surface('#3d4a50',K.glass))}
    f.box(R*1.6,1.3,R*1.33+1,1.3,2.6,.3,wood('#4b3323'))
  },
  ramptower(f,small,o){
    const {high,wide}=o.size,R=wide/2,c=stone('#cfcabe'),turns=1.25,n=44,reach=R*2.7
    f.cyl(0,high/2,0,1.5,high,c,14);f.cyl(0,high-2.6,0,R,.5,c,24);f.cyl(0,high+.6,0,R*1.1,.4,c,24)
    for(let i=0;i<20;i++){const a=i/20*TAU;f.box(Math.sin(a)*R*.95,high-1.9,Math.cos(a)*R*.95,.09,1.1,.09,metal('#7d8385'));if(i%5===0)f.box(Math.sin(a)*R*.9,high-1,Math.cos(a)*R*.9,.3,3.2,.3,c)}
    const p=i=>{const a=i/n*TAU*turns,q=lerp(reach*1.25,R*.95,i/n);return [Math.sin(a)*q,(high-2.5)*i/n+.1,Math.cos(a)*q,a]}
    for(let i=0;i<n;i++){const a=p(i),b=p(i+1),w=(q,s)=>[q[0]+Math.sin(q[3])*s,q[1],q[2]+Math.cos(q[3])*s]
      f.face([w(a,-1),w(a,1),w(b,1),w(b,-1)],c);f.face([w(b,-1),w(b,1),w(a,1),w(a,-1)].map(v=>[v[0],v[1]-.3,v[2]]),c)
      for(const s of [-1,1]){const u=w(a,s),v=w(b,s);f.face([[u[0],u[1]-.3,u[2]],[v[0],v[1]-.3,v[2]],[v[0],v[1]+1,v[2]],[u[0],u[1]+1,u[2]]],c);f.face([[u[0],u[1]+1,u[2]],[v[0],v[1]+1,v[2]],[v[0],v[1]-.3,v[2]],[u[0],u[1]-.3,u[2]]],c)}
      if(i%6===3)f.cyl(a[0],a[1]/2,a[2],.3,a[1],c,8)}
  },
  steeltower(f,small,o){
    const {high,wide}=o.size,s=metal('#9aa3a6'),w=y=>wide/2*(1-.35*y/high)
    for(let y=0;y<high*.86;y+=6)for(let k=0;k<4;k++){const g=f.at(0,0,0,k*TAU/4),a=w(y),b=w(y+6);g.tube([-a,y,a],[-b,y+6,b],.22,s,6);g.tube([-a,y,a],[b,y+6,b],.09,s,5);g.tube([-b,y+6,b],[b,y+6,b],.12,s,5)}
    f.box(0,high*.43,0,3.4,high*.86,3.4,surface('#c9d0d2',K.plain));f.box(0,high*.9,0,wide,3.4,wide,surface('#5e7d8a',K.glass));f.box(0,high*.94,0,wide+1,.5,wide+1,metal('#d2d6d6'));f.box(0,high*.865,0,wide+1,.5,wide+1,metal('#d2d6d6'))
    f.tube([0,high*.94,0],[0,high*1.08,0],.12,metal('#c94b3a'),6)
  },
  // A weighted catenary with a three-sided section, 192 m high and as wide.
  steelarch(f,small,o){
    const H=o.size.high,n=64,s=surface('#b9c1c5',K.plain),half=t=>lerp(8.2,2.6,t),path=ruler(n).map(t=>{const x=lerp(-H/2,H/2,t),q=2.2;return [x,H*(1-(Math.cosh(q*2*x/H)-1)/(Math.cosh(q)-1))]})
    const rib=i=>{const [x,y]=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(n,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l,w=half(clamp(y/H));return [[x+nx*w*.55,y+ny*w*.55-(i%n?0:6),w],[x+nx*w*.55,y+ny*w*.55-(i%n?0:6),-w],[x-nx*w,y-ny*w-(i%n?0:6),0]]}
    for(let i=0;i<n;i++){const a=rib(i),b=rib(i+1);for(let k=0;k<3;k++){const j=(k+1)%3;f.face([a[k],b[k],b[j],a[j]],s)}}
    f.box(0,-.4,0,H+30,.3,34,stone('#b9b6ae'))
  },
  steelbridge(f,small,o){
    const {span}=o.size,rust=metal('#7a4a35'),deck=o.deck??40,rise=112,y=t=>deck-9-rise*(2*t-1)**2,n=36
    for(const z of [-9,9])for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n,xa=(a-.5)*span,xb=(b-.5)*span,deep=lerp(14,10,1-Math.abs(2*a-1))
      f.tube([xa,y(a),z],[xb,y(b),z],.8,rust,6);f.tube([xa,y(a)-deep,z],[xb,y(b)-deep,z],.8,rust,6);f.tube([xa,y(a)-deep,z],[xb,y(b),z],.4,rust,5);f.tube([xa,y(a)-deep,z],[xa,y(a),z],.4,rust,5)
      if(i%3===0)f.tube([xa,y(a),z],[xa,deck-2,z],.8,rust,6)
    }
    for(let i=0;i<=n;i+=3){const x=(i/n-.5)*span;f.tube([x,y(i/n),-9],[x,y(i/n),9],.4,rust,5)}
    f.box(0,deck-2,0,924,3,19,rust)
  },
  fort(f,small,o){
    const {high,wide}=o.size,R=wide/2,brick=surface('#a5583f',K.brick),dark='#2a1d18',at=k=>[Math.sin(k*TAU/6)*R,Math.cos(k*TAU/6)*R]
    for(let k=0;k<6;k++){
      const [x0,z0]=at(k),[x1,z1]=at(k+1),l=Math.hypot(x1-x0,z1-z0),side=f.at((x0+x1)/2,0,(z0+z1)/2,(k+.5)*TAU/6)
      side.box(0,high/2-1,-4,l,high+2,8,brick);side.box(0,high+.2,-1,l,1,2,stone('#b9a98f'));side.box(0,-.3,24,l*1.25,2.4,2,brick)
      for(let i=0;i<14;i++)for(const y of [3.4,9])side.box((i/13-.5)*l*.86,y,.06,2.2,2.6,.2,dark)
      if(o.model)o.model(f.at(x0*1.02,0,z0*1.02,k*TAU/6));else f.cyl(x0,high/2-1,z0,9,high+3,brick,12)
    }
  },
  dwelling(f,small,o,r){
    const {high,wide}=o.size,wall=['#c7a377','#bd986c','#d0ae83'].map(stone),dark='#1d1512'
    limb(f,ruler(20).map(t=>{const a=Math.PI*(1-t);return [Math.cos(a)*wide*.6,Math.sin(a)*high*1.7-1,-5,6+3*Math.abs(Math.cos(a)),13]}),layer(o),r,{around:12,rough:.16})
    for(let i=0;i<16;i++)f.box((i/15-.5)*wide*1.1,high*.8,-15,wide/14,high*1.7,1,stone(blend('#3a2a20','#5b4331',r())))
    // The ledge they stand on reaches out of the cliff.
    for(let i=0;i<9;i++)block(f,(i/8-.5)*wide,-10.4,-6,wide*.11,10.6,r,layer(o),1.1)
    if(o.model)return o.model(f.at(0,0,-4))
    for(let i=0;i<wide/3;i++){
      const x=(r()-.5)*wide*.92,row=i%3,z=-9+row*4.4,h=high*[.86,.58,.32][row]*r.range(.6,1.05),w=r.range(2.4,4.4)
      if(i%9===4){f.cyl(x,h*.6,z,1.9,h*1.2,wall[1],14,1.6);f.box(x,h*.8,z+1.75,.5,.8,.2,dark);continue}
      f.box(x,h/2,z,w,h,3.6,wall[i%3]);for(let y=1.6;y<h-.6;y+=2.3)f.box(x+r.range(-.6,.6),y,z+1.82,.6,.9,.06,dark)
    }
    for(let i=0;i<5;i++){const x=(i/4-.5)*wide*.6;f.cyl(x,-.6,3,2.6,2.6,wall[2],20);f.cyl(x,.72,3,2.1,.04,dark,20)}
  },
  mill(f,small,o){
    const {high,wide}=o.size,red=surface('#a3372a',K.plain),white='#ece6da',roof=metal('#8d8f8c')
    for(let i=0;i<8;i++){
      const w=wide*(1-.075*i),h=high/8*2.1,z=-i*6.2,y=Math.max(o.ground(0,z),0)+i*high/9.2
      f.box((i%2?1:-1)*wide*.05,y+h/2-3,z,w,h+6,9,red);house(f.at((i%2?1:-1)*wide*.05,y+h,z),w,9,.1,'#a3372a',roof,3)
      for(let k=0;k<w/4;k++)for(const q of [.3,.72]){f.box((i%2?1:-1)*wide*.05-w/2+2+k*4,y+h*q,z+4.54,1.5,1.9,.1,white);f.box((i%2?1:-1)*wide*.05-w/2+2+k*4,y+h*q,z+4.6,1.1,1.5,.1,surface('#2d3a40',K.glass))}
    }
  },
  windmill(f,small,o,r){
    const {high,wide}=o.size
    limb(f,[[0,-2,0,wide*.52],[0,high*.5,0,wide*.42],[0,high,0,wide*.33]],y=>stone(['#a99c88','#978b78','#b5a892'][Math.abs(Math.floor(y*1.3))%3]),r,{around:20,rough:.05,cap:false});f.cyl(0,high-.5,0,wide*.29,.1,'#1c1917',18)
    f.box(0,1.5,wide*.47,1.8,3,.7,'#1c1917');f.box(wide*1.5,1.5,-3,9,3,7,stone('#a99c88'))
  },
  logs(f,small,o,r){
    for(let i=0;i<o.size.count;i++){
      const x=(r()-.5)*o.size.wide,z=(r()-.6)*o.size.wide*.7,R=r.range(.25,.85),a=r()*TAU,y=o.ground(x,z)+R*.7;let at=0
      for(let k=0;k<r.int(2,7);k++){
        const l=R*r.range(1.2,3),p=[x+Math.sin(a)*at,y,z+Math.cos(a)*at],q=[x+Math.sin(a)*(at+l),y,z+Math.cos(a)*(at+l)];at+=l+R*r.range(.1,.5)
        f.tube(p,q,R,stone(r.pick(['#7a4a38','#8d5a43','#6b4a44'])),12);for(const [c,t] of [[p,-1],[q,1]])f.at(c[0]+Math.sin(a)*t*.01,c[1],c[2]+Math.cos(a)*t*.01,a+(t<0?Math.PI:0)).ball(0,0,0,R*.9,R*.9,.05,stone(r.pick(['#c96b4a','#d9a05b','#b9545a','#e2d2b8','#8c6fa0'])),10,5)
      }
    }
  },
  lava(f,small,o,r){
    const R=o.size.wide/2,crust=['#1d1817','#2a2320','#14100f'].map(stone),hot=lit('#ff6a18',1.6),shore=a=>R*(1+.12*wave(a,2))
    carpet(f,o,shore,[-1,-.86,-.72,-.6,-.5,-.4,-.3,-.2,-.1,0],(a,d)=>Math.sin(a*11+d*31)*Math.sin(a*5-d*47)>.42?hot:r.pick(crust),1,o.ground(0,0)+1.2,72,false)
    for(let i=0;i<44;i++){const a=i/44*TAU,s=shore(a)*r.range(1,1.08),x=Math.sin(a)*s,z=Math.cos(a)*s;block(f,x,z,o.ground(x,z),r.range(5,11),r.range(3,8),r,y=>crust[Math.abs(Math.floor(y))%3])}
  },
  marker(f,small,o){const h=o.size.high,s=metal('#b9bfc2');for(let k=0;k<3;k++){const a=k*TAU/3,b=a+TAU/3;f.face([[Math.sin(a)*.42,0,Math.cos(a)*.42],[Math.sin(b)*.42,0,Math.cos(b)*.42],[0,h,0]],s)}f.box(0,-.1,0,1.5,.4,1.5,stone('#a29c93'))},
  // Where the land itself is the sight: a stone terrace with a wall, a board and a telescope.
  view(f,small,o,r){
    const base=Math.max(...[[0,0],[-5,0],[5,0],[0,-5],[0,4]].map(p=>o.ground(...p)))
    const edge=Array.from({length:20},(_,k)=>({x:Math.cos(-k/20*TAU)*6.2,z:Math.sin(-k/20*TAU)*6.2}));f.prism(edge,base-(o.buried?5:.3),(o.buried?5:.3)+.12,stone('#a59b8b'),stone('#b7ad9d'))
    for(let i=0;i<=15;i++){const a=Math.PI/2+i/15*Math.PI;f.at(Math.sin(a)*5.8,base+.55,Math.cos(a)*5.8,a).box(0,0,0,1.28,r.range(.8,.95),.5,layer(o)(i*2.7))}
    const b=f.at(-2.3,base+.12,-4.1);b.box(0,.45,0,.12,.9,.12,wood('#5a4332'));b.at(0,1,0).face([[-.8,-.12,.35],[.8,-.12,.35],[.8,.2,-.25],[-.8,.2,-.25]],'#4d5a4a')
    const s=f.at(2.4,base+.12,-4.2);s.cyl(0,.1,0,.28,.2,metal('#565d60'),12);s.cyl(0,.7,0,.07,1.1,metal('#565d60'),10);s.tube([0,1.42,.28],[0,1.46,-.36],.15,metal('#9aa3a6'),10,.19)
  }
}
function house(f,w,d,h,wall,roof,rise=w*.28){
  const c=typeof roof==='string'?surface(roof,K.roof):roof
  f.box(0,h/2,0,w,h,d,wall)
  for(const s of [-1,1])f.face([[-w/2-.4,h-.1,s*(d/2+.4)],[w/2+.4,h-.1,s*(d/2+.4)],[w/2+.4,h+rise,0],[-w/2-.4,h+rise,0]].slice()[s>0?'slice':'reverse'](),c)
  for(const s of [-1,1])f.face(s>0?[[w/2,h,d/2],[w/2,h,-d/2],[w/2,h+rise,0]]:[[-w/2,h,-d/2],[-w/2,h,d/2],[-w/2,h+rise,0]],wall)
}

// What one cannot walk through: across, front, width, depth, height.
const solid={
  arch:({span,thick,high})=>[-1,1].map(s=>[s*(span/2+thick),0,thick*3,thick*2.6,high]),balanced:({wide,high})=>[[0,0,wide*.9,wide*.9,high]],tree:({wide,high})=>[[0,0,wide,wide,high]],lighthouse:({wide,high})=>[[0,0,wide,wide,high],[wide/2+3.6,-1,7,5,4]],
  cabin:({wide,high})=>[[0,0,wide,wide*.72,high]],chapel:({wide,high})=>[[0,0,wide,wide*.72,high]],watchtower:({wide,high})=>[[0,0,wide,wide,high]],windmill:({wide,high})=>[[0,0,wide,wide,high]],mill:({wide,high})=>[[0,-22,wide,52,high]],
  geyser:({wide})=>[[0,0,wide*.6,wide*.6,3]],steeltower:({wide,high})=>[[0,0,wide,wide,high]],fort:({wide,high})=>[[0,wide*.433-4,wide*.5,8,high]],dwelling:({wide,high})=>[[0,-9,wide,10,high]]}
// A model from the shape queue takes the place of the first version as soon as it is kept. It is
// small, so it is enlarged about the spot it stands on.
const partly=new Set(['grove','hoodoos','dwelling','fort'])
const modelOf=s=>shapes.find(m=>m.sight===s.name)||(s.kind==='view'?shapes.find(m=>m.id==='overlook'):null)
// How far a sight is. Nobody has to keep this up to date: the queue and the finished models say it.
//   soon      waits for somebody to build it. A wire model stands in its place
//   building  somebody is on it. The wire model stays until the first round is done
//   phase1    a first simple version stands there
//   phase2    a model made for it stands there
//   phase3    that model is a good one. It can still get better
export const progress={
  soon:{label:'Coming soon',sign:'COMING SOON',text:'Nobody is building it yet. You can.',wire:true},
  building:{label:'In progress',sign:'IN PROGRESS',text:'It is being built right now.',wire:true},
  phase1:{label:'Phase 1 complete',sign:'PHASE 1 COMPLETE',text:'A first version. Phase 2 brings a better model.'},
  phase2:{label:'Phase 2 complete',sign:'PHASE 2 COMPLETE',text:'A new model. Phase 3 makes it better.'},
  phase3:{label:'Phase 3 complete',sign:'PHASE 3 COMPLETE',text:'It can still get better. You can help.'}
}
const farOf=(s,shape)=>shape?good.includes(s.name)?'phase3':'phase2':building.includes(s.name)?'building':waiting.includes(s.name)?'soon':'phase1'
export function enlarged(shape){
  return (f,share=1)=>{
    const {b}=f,from=b.pos.length,by=shape.scale*share
    assemble(shape.recipe,f)
    for(let i=from;i<b.pos.length;i+=3){b.pos[i]=f.x+(b.pos[i]-f.x)*by;b.pos[i+1]=f.y+(b.pos[i+1]-f.y)*by;b.pos[i+2]=f.z+(b.pos[i+2]-f.z)*by}
  }
}
// The map draws its own plain building for some of them. It makes way: metres around the middle.
const instead={view:11,steelarch:115,lighthouse:7,cabin:9,chapel:10,watchtower:14,ramptower:14,steeltower:14,windmill:8,mill:45,fort:130}
const wet=new Set(['spring','geyser','lava','terraces'])

export const sights=sightList.map(s=>{
  const a=s.from*Math.PI/180,{size,kind}=s,shape=modelOf(s),wide=size.wide||size.span||12
  return {...s,far:farOf(s,shape),yaw:Math.atan2(Math.sin(a),-Math.cos(a)),stand:[0,s.away],replaces:instead[kind],clear:kind==='view'?8:kind==='tree'||kind==='grove'?s.away+10:wet.has(kind)?wide*.5+(kind==='spring'?34*clamp(wide/60,.12,1.6):20):kind==='steelarch'||kind==='steelbridge'?0:Math.min(140,wide*.62+6),
    solids:solid[kind]?.(size),reach:Math.max(2500,(size.high||0)*30),
    build:(f,small,o={})=>{
      const all={ground:()=>0,...s,...o,model:shape&&enlarged(shape)},w=(size.wide||8)/3
      if(shape&&!partly.has(kind))all.model(f.at(0,Math.min(...[[0,0],[-w,0],[w,0],[0,-w],[0,w]].map(p=>all.ground(...p))),0))
      else build[kind](f,small,all,random(s.name))
    }}
})
// The outline of the pool as the map has it, seen from its middle: how far the shore is in a direction.
export function shoreOf(ring,middle){
  return a=>{
    const dx=Math.sin(a),dz=Math.cos(a);let far=0
    for(let i=0;i<ring.length;i++){
      const p=ring[i],q=ring[(i+1)%ring.length],px=p.x-middle.x,pz=p.z-middle.z,ex=q.x-p.x,ez=q.z-p.z,det=dx*ez-dz*ex
      if(Math.abs(det)<1e-9)continue
      const t=(px*ez-pz*ex)/det,u=(px*dz-pz*dx)/det
      if(t>0&&u>=0&&u<=1)far=Math.max(far,t)
    }
    return far||1
  }
}
// The steepest way down near a waterfall's spot, from the surveyed ground.
export function slopeNear(ground,high){
  const reach=Math.min(120,20+high*.5),length=clamp(high*.4,4,150);let best=null
  for(let x=-reach;x<=reach;x+=reach/9)for(let z=-reach;z<=reach;z+=reach/9){
    const top=ground(x,z)
    for(let k=0;k<16;k++){const dx=Math.sin(k*TAU/16),dz=Math.cos(k*TAU/16),drop=top-ground(x+dx*length,z+dz*length)-.06*Math.hypot(x,z);if(!best||drop>best.drop)best={x,z,dx,dz,length,top,drop}}
  }
  best.drop=best.top-ground(best.x+best.dx*length,best.z+best.dz*length)
  return best.drop>Math.min(3,high*.3)?best:null
}
// A geyser plays for a while, then rests. Real ones rest for an hour or days; here nobody has to wait that long.
export const playing=(jet,time)=>{const t=(time+jet.every-40)%jet.every;return t<jet.lasts&&time>40}
