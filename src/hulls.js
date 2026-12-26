import {K,lit,metal,pane,surface} from './mesh.js'

// Boats, drawn from the waterline (y 0) with the bow along positive Z.
const white=surface('#f3f1ea',K.metal),deckM=surface('#d9cfb8',K.wood),teak=surface('#a67b4e',K.wood),dark=metal('#23272b'),steel=metal('#c3c9cc')
const glass=pane('#1b2c3c'),seat=surface('#e9e4d6'),canvas=surface('#fbfaf4'),rope=surface('#c9b88f')

function quad(f,a,b,c,d,m,out){
  const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]]
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  f.face(n[0]*out[0]+n[1]*out[1]+n[2]*out[2]<0?[d,c,b,a]:[a,b,c,d],m)
}
// Stations from stern to bow: [z, half width, height of the side, depth of the keel].
function hull(f,stations,paint,{stripe,well,floor=.25,top=deckM}={}){
  const row=([z,w,h,k])=>({z,w,h,keel:[0,-k,z],chine:[w*.86,-k*.35,z],line:[w*.96,h*.45,z],rim:[w,h,z],inner:[Math.max(0,w-.16),h,z]})
  const flip=([x,y,z])=>[-x,y,z],rows=stations.map(row)
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i]
    for(const side of [1,-1]){
      const s=side>0?p=>p:flip,out=[side,-.1,0]
      quad(f,s(a.keel),s(b.keel),s(b.chine),s(a.chine),dark,[side*.4,-1,0])
      quad(f,s(a.chine),s(b.chine),s(b.line),s(a.line),paint,out)
      quad(f,s(a.line),s(b.line),s(b.rim),s(a.rim),stripe||paint,out)
      const open=well&&a.z>=well[0]-.01&&b.z<=well[1]+.01
      if(open){
        quad(f,s(a.rim),s(b.rim),s(b.inner),s(a.inner),white,[0,1,0])
        quad(f,s(a.inner),s(b.inner),s([b.inner[0],floor,b.z]),s([a.inner[0],floor,a.z]),white,[-side,0,0])
        quad(f,[0,floor,a.z],[0,floor,b.z],s([b.inner[0],floor,b.z]),s([a.inner[0],floor,a.z]),top,[0,1,0])
      }else quad(f,[0,a.h+.05,a.z],[0,b.h+.05,b.z],s(b.rim),s(a.rim),top===deckM?white:top,[0,1,0])
    }
  }
  const t=rows[0]
  for(const side of [1,-1]){
    const s=side>0?p=>p:flip
    quad(f,t.keel,s(t.chine),s(t.rim),[0,t.h,t.z],paint,[0,0,-1])
  }
  if(well)for(const z of well){
    const r=stations.reduce((a,b)=>Math.abs(b[0]-z)<Math.abs(a[0]-z)?b:a)
    quad(f,[-r[1]+.16,floor,z],[r[1]-.16,floor,z],[r[1]-.16,r[2],z],[-r[1]+.16,r[2],z],white,[0,0,z===well[0]?1:-1])
  }
}
function crew(f,x,y,z,shirt){
  f.ball(x,y+1.05,z,.12,.14,.13,surface('#b98563'),7,5)
  f.ball(x,y+1.12,z-.01,.13,.1,.14,surface('#3b2d22'),7,4)
  f.tube([x,y+.4,z],[x,y+.9,z],.17,surface(shirt),7,.15)
  f.box(x,y+.3,z+.18,.34,.16,.5,surface('#39475a'))
}
function outboard(f,z){
  f.box(0,.62,z-.2,.34,.52,.44,dark);f.box(0,.1,z-.22,.14,.7,.2,dark)
}
const shirts=['#c84c3a','#2f6f9f','#e0b13c','#4f8a5b','#f0f0ea']
export function boatBody(f,v,detail){
  const color=v.color||'#2f6f9f',paint=surface(color,K.metal),shirt=shirts[Math.abs(Math.round((v.shade||0)*7))%shirts.length]
  if(v.type==='runabout'){
    hull(f,[[-3,1.02,.72,.3],[-1.6,1.12,.74,.32],[0,1.14,.78,.32],[1.2,1.02,.86,.28],[2.2,.66,.96,.18],[3.15,.06,1.06,0]],white,{stripe:paint,well:[-3,1.2],floor:.2,top:teak})
    outboard(f,-3)
    f.box(.42,.62,.35,.72,.8,.4,white);f.box(-.42,.62,.35,.72,.8,.4,white)
    quad(f,[-.95,.98,.62],[.95,.98,.62],[.78,1.42,.3],[-.78,1.42,.3],glass,[0,.4,1])
    f.tube([.42,1.06,.1],[.42,1.1,.06],.17,dark,10)
    for(const x of [-.42,.42]){f.box(x,.42,-.62,.52,.2,.5,seat);f.box(x,.72,-.88,.52,.5,.1,seat)}
    f.box(0,.4,-2.25,1.7,.24,.5,seat);f.box(0,.66,-2.5,1.7,.36,.1,seat)
    for(const x of [-.5,.5])f.tube([x,1,1.7],[x*.5,1.2,2.6],.02,steel,5)
    if(v.ai){crew(f,.42,.32,-.62,shirt);if((v.shade||0)>.4)crew(f,-.42,.32,-.62,'#e6dfd0')}
  }else if(v.type==='pontoon'){
    for(const x of [-.98,.98]){f.tube([x,.08,-3.5],[x,.08,3],.34,steel,10);f.tube([x,.08,3],[x,.2,3.75],.34,steel,10,.05)}
    f.box(0,.46,0,2.6,.1,7.1,teak)
    for(const x of [-1.24,1.24])f.box(x,.82,0,.06,.62,6.4,paint)
    f.box(0,.82,3.2,2.5,.62,.06,paint)
    for(const x of [-.95,.95]){f.box(x,.72,1.9,.55,.42,2.1,seat);f.box(x,.72,-2.3,.55,.42,1.4,seat)}
    f.box(.55,.86,-.4,.7,.72,.45,white)
    for(const x of [-1.15,1.15])for(const z of [-2.6,.6])f.tube([x,.5,z],[x,2.62,z],.03,steel,6)
    f.box(0,2.66,-1,2.5,.07,3.6,paint);outboard(f,-3.6)
    if(v.ai){crew(f,.55,.55,-1,shirt);crew(f,-.95,.6,1.6,'#e6dfd0');crew(f,.95,.6,2.2,'#d98a55')}
  }else if(v.type==='cruiser'){
    hull(f,[[-6.4,1.85,1.25,.5],[-3,2.02,1.3,.55],[0,2.05,1.42,.55],[2.8,1.8,1.62,.45],[5,1.05,1.86,.25],[6.7,.08,2.1,0]],white,{stripe:paint,well:[-6.4,-3],floor:.7,top:teak})
    f.loft([[1.35,3.1,6.2,.1,.5],[2.35,3,5.7,-.05,.5],[2.9,2.75,4.7,-.35,.45]],[glass,white],3)
    f.box(0,2.98,-.6,2.9,.12,5.2,white)
    f.box(0,3.35,1,2.1,.6,.5,white);quad(f,[-1,3.65,1.3],[1,3.65,1.3],[.9,4.05,1.02],[-.9,4.05,1.02],glass,[0,.3,1])
    f.box(0,3.35,-.4,1.6,.5,.5,seat)
    for(const x of [-1.2,1.2]){f.tube([x,3,-2.6],[x,4.7,-1.9],.05,white,6)}
    f.box(0,4.72,-1.5,2.6,.09,1.7,white);f.tube([0,4.72,-1.6],[0,5.5,-1.7],.03,steel,5)
    if(detail)for(const s of [-1,1]){let was=null;for(const [z,x,y] of [[-2,2,1.95],[1.6,1.92,2.15],[3.6,1.5,2.35],[5.2,.95,2.5],[6.6,.1,2.72]]){f.tube([s*x*.97,y-.62,z],[s*x*.97,y,z],.02,steel,4);if(was)f.tube(was,[s*x*.97,y,z],.022,steel,4);was=[s*x*.97,y,z]}}
    if(v.ai){crew(f,.4,3,-.2,shirt);crew(f,-1,.75,-5.4,'#e6dfd0')}
  }else if(v.type==='sailboat'){
    hull(f,[[-4.6,.95,.86,.35],[-2.4,1.42,.86,.5],[0,1.52,.92,.6],[2.4,1.08,1.02,.45],[4,.46,1.14,.2],[4.95,.04,1.24,0]],white,{stripe:paint,well:[-4.6,-2.4],floor:.4,top:teak})
    f.loft([[.9,1.9,4,-.1,.4],[1.42,1.6,3.5,-.2,.4]],white,3)
    for(const s of [-1,1])f.box(s*.92,1.18,-.1,.04,.2,2.4,glass)
    f.tube([0,.9,.9],[0,12.6,.7],.075,steel,7,.045);f.tube([0,1.9,.8],[0,2,-3.7],.06,steel,6)
    // The sails fill to the side away from the wind.
    const belly=.75,luff=y=>[0,y,.72],leech=y=>[belly*(1-y/12.4)*1.4+.12,y,.7-4.4*(1-(y-2)/10.2)]
    for(let i=0;i<5;i++){
      const a=2.05+i*2.02,b=a+2.02,mid=(y,k)=>{const p=luff(y),q=leech(y);return [p[0]+(q[0]-p[0])*k+belly*Math.sin(k*Math.PI)*.62*(1-y/14),y,p[2]+(q[2]-p[2])*k]}
      for(let k=0;k<3;k++)f.face([mid(a,k/3),mid(a,(k+1)/3),mid(b,(k+1)/3),mid(b,k/3)],canvas)
    }
    f.face([[.03,1.4,4.75],[.95,1.75,1.1],[.55,5.4,1.6],[.18,6.2,2.55]],canvas);f.face([[.18,6.2,2.55],[.55,5.4,1.6],[.05,10.6,.86]],canvas)
    for(const p of [[0,1.2,4.9],[1.4,.95,.6],[-1.4,.95,.6],[0,.9,-4.55]])f.tube(p,[0,12.4,.7],.012,steel,3)
    if(v.ai){crew(f,-.6,.55,-3.6,shirt);crew(f,.7,.55,-3,'#e6dfd0')}
  }else{
    hull(f,[[-7.6,2.05,1.3,.7],[-4,2.35,1.3,.8],[0,2.4,1.55,.8],[3.6,2.15,2.1,.7],[6,1.3,2.75,.4],[7.9,.08,3.3,0]],white,{stripe:paint,well:[-7.6,0],floor:.75,top:teak})
    f.box(0,2.95,2.2,3,2.3,3.4,white);f.box(0,3.3,2.2,3.06,.75,3.46,glass);f.box(0,4.18,2.2,3.3,.14,3.8,paint)
    f.tube([0,1,-.4],[0,9.4,-.6],.12,rope,7,.07)
    for(const s of [-1,1]){
      f.tube([s*1.5,1.6,-.4],[s*6.6,8.4,-1.4],.08,steel,6,.05);f.tube([0,9.2,-.6],[s*6.6,8.4,-1.4],.015,dark,3)
      if(detail)for(let i=0;i<5;i++)f.tube([s*(2.2+i*.95),2.5+i*1.25,-.55-i*.17],[s*(1.7+i*.25),1.4,-2.2-i*.5],.012,surface('#5c7a63'),3)
    }
    f.box(0,1.15,-4.6,1.8,.8,1.6,dark);f.box(-1.2,1.05,-6.6,.8,.6,.8,surface('#d9702f'))
    if(v.ai){crew(f,1,.8,-3,'#e0b13c');crew(f,-1.1,.8,-5.4,shirt)}
  }
  f.glow(0,v.type==='sailboat'?12.7:v.type==='cruiser'?5.6:v.type==='trawler'?9.5:1.7,v.type==='runabout'?-2.7:0,'#fff4d8',1.6,.5)
  if(detail&&v.type==='cruiser')f.box(0,1.75,-3.05,1.1,.7,.05,lit('#ffd9a0',.7))
}
