import {ShapeUtils, Vector2} from 'three'

// Builds an object out of pieces that are attached to each other, so a recipe never needs a position in space.
// Sides and offsets always use the words of the whole object: right, up and ahead (toward the viewer).
const SIDES={right:[0,1],left:[0,-1],top:[1,1],bottom:[1,-1],front:[2,1],back:[2,-1]}
const FLAT={front:[2,0,1],side:[0,2,1],top:[1,0,2]}
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,t)=>a.map(v=>v*t)
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const norm=a=>mul(a,1/(Math.hypot(...a)||1))
const turn=(R,v)=>[0,1,2].map(i=>R[i][0]*v[0]+R[i][1]*v[1]+R[i][2]*v[2])
const times=(A,B)=>A.map(r=>[0,1,2].map(j=>r[0]*B[0][j]+r[1]*B[1][j]+r[2]*B[2][j]))
const EYE=[[1,0,0],[0,1,0],[0,0,1]]
const SQUARE=[[0,0],[1,0],[1,1],[0,1]]
const PLACE='name to side sink m right up ahead height lean tip spin circle angle'.split(' ')
const OWN={block:'wide tall deep soft',turned:'profile smooth steps',sheet:'outline thick facing',pipe:'path radius end smooth steps',leaf:'long wide rise droop fold shape curl',frame:'wide tall deep bar soft',hull:'stations wall deck stripes smooth',storey:'hull from until inset tall nose',rail:'hull from until inset tall posts wires radius'}
const STEPS=[1,.5,.3],SMALL=[0,.02,.07]

function rotation(lean=0,tip=0,spin=0){
  const [a,b,c]=[lean,-tip,spin].map(d=>d*Math.PI/180)
  const x=[[1,0,0],[0,Math.cos(a),-Math.sin(a)],[0,Math.sin(a),Math.cos(a)]]
  const z=[[Math.cos(b),-Math.sin(b),0],[Math.sin(b),Math.cos(b),0],[0,0,1]]
  const y=[[Math.cos(c),0,Math.sin(c)],[0,1,0],[-Math.sin(c),0,Math.cos(c)]]
  return times(times(x,z),y)
}
function numbers(name,list){
  for(const [k,v] of Object.entries(list))if(!Number.isFinite(v))throw Error(`${name}: ${k} must be a number, it is ${v}`)
}

// Rounds a lathe profile between its points. Sharp steps, two points at one distance, stay.
function curved(profile){
  const out=[profile[0]],step=(i,j)=>Math.abs(profile[i][0]-profile[j][0])<1e-9
  for(let i=0;i<profile.length-1;i++){
    const [a,p]=profile[i],[b,q]=profile[i+1]
    if(b>a&&!step(i,i+1)){
      const before=i&&profile[i-1][0]<a-1e-9?profile[i-1]:profile[i],after=i+2<profile.length&&profile[i+2][0]>b+1e-9?profile[i+2]:profile[i+1]
      const slope=(u,v)=>(v[1]-u[1])/Math.max(1e-6,v[0]-u[0])*(b-a),m=slope(before,profile[i+1]),n=slope(profile[i],after)
      for(let k=1;k<4;k++){
        const t=k/4,t2=t*t,t3=t2*t
        out.push([a+(b-a)*t,Math.max(0,(2*t3-3*t2+1)*p+(t3-2*t2+t)*m+(3*t2-2*t3)*q+(t3-t2)*n)])
      }
    }
    out.push(profile[i+1])
  }
  return out
}

export class Kit{
  // out.face(points,material,uv,normals) takes three or four corners. level 0 is within reach, 2 is across the street.
  constructor(out,level=0){
    this.out=out;this.level=level;this.pieces=[];this.loose=[]
    this.ground={name:'ground',R:EYE,c:[0,0,0],half:[50,0,50],reach:()=>0}
    // The house wall behind a sign, a door or an awning. Pieces on it grow toward the viewer.
    this.wall={name:'wall',R:EYE,c:[0,50,0],half:[50,50,0],reach:()=>0}
  }
  paint(color){return {color,k:8,p:0}}
  metal(color){return {color,k:7,p:0}}
  wood(color){return {color,k:6,p:1}}
  stone(color){return {color,k:3,p:0}}
  glass(color='#263844'){return {color,k:9,p:0}}
  green(color){return {color,k:29,p:0}}
  bark(color){return {color,k:26,p:0}}
  plain(color){return {color,k:0,p:0}}
  light(color){return {color,k:12,p:1}}
  // Evenly spread offsets on a circle, usable on any side: for(const o of k.around(8,.12))k.turned({...o,...})
  around(count,radius,start=0){
    return Array.from({length:count},(_,i)=>{
      const a=(start/360+i/count)*Math.PI*2,x=Math.cos(a)*radius,y=Math.sin(a)*radius
      return {circle:[x,y],angle:a*180/Math.PI}
    })
  }
  // A different but always equal number for every whole number, for natural differences.
  vary(i,low=0,high=1){const x=Math.sin(i*127.1+311.7)*43758.5453;return low+(high-low)*(x-Math.floor(x))}
  // Evenly spread offsets from one end to the other, centred.
  spread(count,from,to){return Array.from({length:count},(_,i)=>count<2?(from+to)/2:from+(to-from)*i/(count-1))}
  arc(x,y,radius,from,to,count=8){
    return Array.from({length:count+1},(_,i)=>{const a=(from+(to-from)*i/count)*Math.PI/180;return [x+Math.cos(a)*radius,y+Math.sin(a)*radius]})
  }

  place(kind,o,half,start=null){
    const {name=kind,sink=.004}=o
    let {to=this.ground,side=o.to===this.wall?'front':'top'}=o
    const odd=Object.keys(o).filter(k=>!PLACE.includes(k)&&!OWN[kind].split(' ').includes(k))
    if(odd.length)throw Error(`${name}: there is no option "${odd[0]}". k.${kind} takes ${OWN[kind].split(' ').join(', ')} and ${PLACE.slice(0,12).join(', ')}`)
    if(typeof to==='string')to=this.pieces.findLast(p=>p.name===to)
    if(!to||!to.half)throw Error(`${name}: "to" must be a piece made earlier`)
    // On an end the middle is meant, whatever height is given with it.
    if(side==='end'){side=this.endOf(to);o={...o,height:undefined,up:undefined}}
    if(!SIDES[side])throw Error(`${name}: side must be one of ${Object.keys(SIDES).join(', ')}, end`)
    const m=o.m||to.m
    if(!m)throw Error(`${name}: the material m is missing`)
    numbers(name,{sink,lean:o.lean??0,tip:o.tip??0,spin:o.spin??0,right:o.right??0,up:o.up??0,ahead:o.ahead??0,height:o.height??0})
    const [axis,sign]=SIDES[side],at=[0,0,0],other=[0,1,2].filter(i=>i!==axis)
    if(axis!==0)at[0]=o.right??0
    if(axis!==2)at[2]=o.ahead??0
    if(axis!==1&&o.height!==undefined)at[1]=(o.height-to.c[1])/(Math.abs(to.R[1][1])>.3?to.R[1][1]:1)
    else if(axis!==1&&o.up!==undefined)at[1]=o.up-to.half[1]
    if(o.circle)other.forEach(i=>{at[i]+=o.circle[i===1||i===2&&axis===1?1:0]})
    if(to!==this.ground)for(const i of other)if(Math.abs(at[i])>to.half[i]+(start?0:half[i])+.002){
      const mid=to.c[i],words=[['left to right','right'],['above the ground','height'],['back to front','ahead']][i]
      this.loose.push({name,why:`${to.name} only reaches from ${(mid-to.half[i]).toFixed(3)} to ${(mid+to.half[i]).toFixed(3)} m ${words[0]}, but the piece is put at ${(mid+at[i]).toFixed(3)}`});break
    }
    at[axis]=sign*(to.reach(axis,sign,at)-sink)
    const own=rotation(o.lean,o.tip,o.spin),grow=start?[0,0,0]:[0,1,2].map(i=>i===axis?sign*half[i]:0)
    const piece={name,kind,axis,sign,half,m,R:times(to.R,own),c:add(to.c,turn(to.R,add(at,turn(own,grow)))),reach:a=>half[a]}
    piece.shown=Math.max(...half)>=SMALL[this.level]
    this.pieces.push(piece)
    return piece
  }
  // The side at which a piece ends, seen from where it was attached.
  endOf(piece){return Object.keys(SIDES).find(k=>SIDES[k][0]===piece.axis&&SIDES[k][1]===piece.sign)||'top'}
  face(piece,points,normals,uv=SQUARE){
    if(!piece.shown)return
    const p=points.map(v=>add(piece.c,turn(piece.R,v))),n=normals.map(v=>turn(piece.R,v))
    const flat=cross(sub(p[1],p[0]),sub(p[2],p[0])),far=p[3]?cross(sub(p[2],p[0]),sub(p[3],p[0])):flat
    const size=Math.hypot(...flat),rest=Math.hypot(...far)
    if(size<1e-10&&rest<1e-10)return
    if(p[3]&&(size<1e-10||rest<1e-10)){
      const keep=size<1e-10?[0,2,3]:[0,1,2]
      return this.face(piece,keep.map(i=>points[i]),keep.map(i=>normals[i]),keep.map(i=>uv[i]))
    }
    if(dot(size<1e-10?far:flat,n[0].map((v,i)=>v+n[1][i]+n[2][i]))<0){p.reverse();n.reverse();uv=uv.slice(0,p.length).reverse()}
    this.out.piece=piece
    this.out.face(p,piece.m,uv,n)
  }

  // A box with softly broken edges.
  block(o){
    const {wide,tall,deep}=o
    numbers(o.name||'block',{wide,tall,deep})
    const h=[wide/2,tall/2,deep/2],piece=this.place('block',o,h)
    const r=this.level?0:Math.min(o.soft??.004,...h.map(v=>v*.45)),s=[-1,1]
    for(let a=0;a<3;a++){
      const b=(a+1)%3,c=(a+2)%3,n=v=>[0,1,2].map(i=>i===a?v:0)
      for(const v of s){
        const at=(p,q)=>{const e=[0,0,0];e[a]=v*h[a];e[b]=p*(h[b]-r);e[c]=q*(h[c]-r);return e}
        this.face(piece,[at(-1,-1),at(1,-1),at(1,1),at(-1,1)],[n(v),n(v),n(v),n(v)])
        if(r)for(const w of s){
          const edge=(q,first)=>{const e=[0,0,0];e[a]=v*(h[a]-(first?0:r));e[b]=w*(h[b]-(first?r:0));e[c]=q*(h[c]-r);return e}
          const m=norm([0,1,2].map(i=>i===a?v:i===b?w:0))
          this.face(piece,[edge(-1,true),edge(1,true),edge(1,false),edge(-1,false)],[m,m,m,m])
        }
      }
    }
    if(r)for(const x of s)for(const y of s)for(const z of s){
      const q=[x,y,z],n=norm(q)
      this.face(piece,[0,1,2].map(a=>q.map((v,i)=>v*(h[i]-(i===a?0:r)))),[n,n,n])
    }
    return piece
  }

  // Turned on a lathe: profile is [[distance from where it is attached, radius], ...].
  turned(o){
    const name=o.name||'turned';let {profile}=o
    if(!Array.isArray(profile)||profile.length<2)throw Error(`${name}: profile needs two or more [distance,radius] pairs`)
    profile.forEach(([d,r],i)=>{numbers(name,{distance:d,radius:r});if(r<0)throw Error(`${name}: no radius may be negative, pair ${i+1} of profile is [${d},${r}]. Each pair is [distance,radius]`)})
    if(o.smooth&&!this.level)profile=curved(profile)
    if(o.to===this.wall)o={side:'front',...o}
    const holder=typeof o.to==='string'?this.pieces.findLast(p=>p.name===o.to):o.to
    if(o.side==='end'&&holder)o={...o,height:undefined,up:undefined,to:holder.tip||holder,side:holder.tip?.end||this.endOf(holder)}
    const [axis,sign]=SIDES[o.side||'top']||[1,1],b=(axis+1)%3,c=(axis+2)%3
    const first=Math.min(...profile.map(p=>p[0])),long=Math.max(...profile.map(p=>p[0]))-first,wide=Math.max(...profile.map(p=>p[1]))
    const half=[wide,wide,wide];half[axis]=long/2
    const piece=this.place('turned',o,half)
    // The profile may turn back, as the rim of a cup does, so the outermost line counts.
    const radius=d=>Math.max(0,...profile.slice(1).map(([y,q],i)=>{
      const [x,p]=profile[i]
      return d<Math.min(x,y)-1e-9||d>Math.max(x,y)+1e-9?0:Math.abs(y-x)<1e-9?Math.max(p,q):p+(q-p)*(d-x)/(y-x)
    }))
    piece.reach=(a,s,at)=>{
      if(a===axis)return long/2
      const r=radius(first+long/2+sign*at[axis]),beside=at[3-a-axis]
      return Math.sqrt(Math.max(0,r*r-beside*beside))
    }
    const n=o.steps||Math.max(5,Math.round((wide<.015?8:wide<.05?14:24)*STEPS[this.level]))
    const at=(d,r,t)=>{const v=[0,0,0];v[axis]=sign*(d-first-long/2);v[b]=Math.cos(t)*r;v[c]=Math.sin(t)*r;return v}
    const slopes=profile.slice(1).map(([d,r],i)=>norm([d-profile[i][0],r-profile[i][1],0]))
    const lean=(i,j)=>slopes[j]&&dot(slopes[i],slopes[j])>.8?norm(add(slopes[i],slopes[j])):slopes[i]
    const out=(s,t)=>{const v=[0,0,0];v[axis]=-sign*s[1];v[b]=Math.cos(t)*s[0];v[c]=Math.sin(t)*s[0];return v}
    const shift=n===4?Math.PI/4:0
    for(let k=0;k<n;k++){
      const t=k/n*Math.PI*2+shift,u=(k+1)/n*Math.PI*2+shift,mid=(t+u)/2,flat=n<7
      for(let i=0;i<slopes.length;i++){
        const [d,r]=profile[i],[e,q]=profile[i+1],p=lean(i,i-1),w=lean(i,i+1)
        this.face(piece,[at(d,r,t),at(d,r,u),at(e,q,u),at(e,q,t)],flat?[1,1,1,1].map(()=>out(slopes[i],mid)):[out(p,t),out(p,u),out(w,u),out(w,t)])
      }
      for(const [[d,r],s] of [[profile[0],-1],[profile.at(-1),1]])if(r>0){
        const v=[0,0,0];v[axis]=sign*s
        this.face(piece,[at(d,0,0),at(d,r,t),at(d,r,u)],[v,v,v])
      }
    }
    return piece
  }

  // A flat outline cut from a plate, or a cross-section pulled long. facing: the way you look at the outline.
  sheet(o){
    const name=o.name||'sheet',{outline,thick,facing='front'}=o
    if(!FLAT[facing])throw Error(`${name}: facing must be front, side or top`)
    if(!Array.isArray(outline)||outline.length<3)throw Error(`${name}: outline needs three or more [x,y] corners`)
    outline.forEach(([x,y])=>numbers(name,{x,y}));numbers(name,{thick})
    const [a,b,c]=FLAT[facing],low=[0,1].map(i=>Math.min(...outline.map(p=>p[i]))),high=[0,1].map(i=>Math.max(...outline.map(p=>p[i])))
    const mid=[0,1].map(i=>(low[i]+high[i])/2),half=[0,0,0]
    half[a]=thick/2;half[b]=(high[0]-low[0])/2;half[c]=(high[1]-low[1])/2
    const piece=this.place('sheet',o,half)
    let pts=outline.map(p=>[p[0]-mid[0],p[1]-mid[1]]).filter((p,i,l)=>{const q=l[(i+1)%l.length];return Math.hypot(p[0]-q[0],p[1]-q[1])>1e-6})
    if(ShapeUtils.area(pts.map(p=>new Vector2(...p)))<0)pts=pts.reverse()
    piece.reach=(d,s,at)=>{
      if(d===a)return thick/2
      const i=d===b?0:1,w=at[i?b:c];let far=-1e9
      pts.forEach((p,k)=>{
        const q=pts[(k+1)%pts.length],x=p[1-i],y=q[1-i]
        if((x-w)*(y-w)<=0&&Math.abs(x-y)>1e-9)far=Math.max(far,s*(p[i]+(q[i]-p[i])*(w-x)/(y-x)))
      })
      return far>-1e9?far:half[d]
    }
    const at=(p,z)=>{const v=[0,0,0];v[a]=z*thick/2;v[b]=p[0];v[c]=p[1];return v}
    const edges=pts.map((p,i)=>{const q=pts[(i+1)%pts.length];return norm([q[1]-p[1],p[0]-q[0],0])}),N=pts.length
    const dir=e=>{const v=[0,0,0];v[b]=e[0];v[c]=e[1];return v}
    const soft=(i,j)=>dot(edges[i],edges[j])>.8?norm(add(edges[i],edges[j])):edges[i]
    for(let i=0;i<N;i++){
      const p=pts[i],q=pts[(i+1)%N],n=dir(soft(i,(i+N-1)%N)),m=dir(soft(i,(i+1)%N))
      this.face(piece,[at(p,-1),at(q,-1),at(q,1),at(p,1)],[n,m,m,n])
    }
    for(const tri of ShapeUtils.triangulateShape(pts.map(p=>new Vector2(...p)),[]))for(const s of [-1,1]){
      const n=[0,0,0];n[a]=s
      this.face(piece,tri.map(i=>at(pts[i],s)),[n,n,n])
    }
    return piece
  }

  // A round bar bent through points that count from where it is attached: path is [[right,up,ahead], ...].
  pipe(o){
    const name=o.name||'pipe',{path,radius}=o
    if(!Array.isArray(path)||!path.length)throw Error(`${name}: path needs one or more [right,up,ahead] points`)
    path.forEach(p=>numbers(name,{right:p[0],up:p[1],ahead:p[2]}));numbers(name,{radius})
    let line=[[0,0,0],...path].filter((p,i,l)=>!i||Math.hypot(...sub(p,l[i-1]))>1e-6)
    if(line.length<2)throw Error(`${name}: path goes nowhere`)
    if(o.smooth!==false&&line.length>2){
      const n=Math.max(1,Math.round(5*STEPS[this.level])),bent=[]
      for(let i=0;i<line.length-1;i++)for(let j=0;j<n;j++){
        const t=j/n,[p,q,r,s]=[-1,0,1,2].map(d=>line[Math.max(0,Math.min(line.length-1,i+d))])
        bent.push(q.map((v,a)=>.5*(2*v+(r[a]-p[a])*t+(2*p[a]-5*v+4*r[a]-s[a])*t*t+(3*v-p[a]-3*r[a]+s[a])*t*t*t)))
      }
      line=[...bent,line.at(-1)]
    }
    const half=[0,1,2].map(i=>Math.max(...line.map(p=>Math.abs(p[i])))+radius),piece=this.place('pipe',o,half,true)
    const end=o.end??radius,count=o.steps||Math.max(4,Math.round((radius<.012?7:12)*STEPS[this.level])),lines=line.map((p,i)=>norm(sub(line[Math.min(i+1,line.length-1)],line[Math.max(0,i-1)])))
    let x=norm(cross(lines[0],Math.abs(lines[0][1])>.9?[1,0,0]:[0,1,0])),ring=null
    line.forEach((p,i)=>{
      x=norm(sub(x,mul(lines[i],dot(x,lines[i]))))
      const y=cross(lines[i],x),r=radius+(end-radius)*i/(line.length-1),next=[]
      for(let k=0;k<=count;k++){const t=k/count*Math.PI*2,n=add(mul(x,Math.cos(t)),mul(y,Math.sin(t)));next.push([add(p,mul(n,r)),n])}
      for(let k=0;k<count;k++){
        if(ring)this.face(piece,[ring[k][0],ring[k+1][0],next[k+1][0],next[k][0]],[ring[k][1],ring[k+1][1],next[k+1][1],next[k][1]])
        if(!i||i===line.length-1){const n=mul(lines[i],i?1:-1);this.face(piece,[p,next[k][0],next[k+1][0]],[n,n,n])}
      }
      ring=next
    })
    const spot=t=>{
      const f=Math.max(0,Math.min(1,t))*(line.length-1),i=Math.min(line.length-2,Math.floor(f)),p=add(line[i],mul(sub(line[i+1],line[i]),f-i)),r=radius+(end-radius)*t
      return {name,m:piece.m,R:piece.R,c:add(piece.c,turn(piece.R,p)),half:[r,r,r],reach:()=>r}
    }
    piece.at=spot;piece.tip=spot(1)
    const last=sub(line.at(-1),line.at(-2)),main=[0,1,2].sort((a,b)=>Math.abs(last[b])-Math.abs(last[a]))[0]
    piece.tip.axis=main;piece.tip.sign=Math.sign(last[main]);piece.tip.end=this.endOf(piece.tip)
    return piece
  }

  // The body of a boat. The waterline lies at height 0, the bow points ahead.
  // stations are cuts from stern to bow: [ahead, half width at the edge, height of the edge, half width at the water, height at which the cut begins].
  // The last one lifts a raked bow off the water. wall is how far the sides stand above the deck.
  hull(o){
    const name=o.name||'hull',{stations,wall=0,stripes=[]}=o
    if(!Array.isArray(stations)||stations.length<3)throw Error(`${name}: stations needs three or more [ahead, half width, height, half width at the water] from stern to bow`)
    numbers(name,{wall})
    let rows=stations.map((r,i)=>{
      const [z,w,h,b=w*.92,low=0]=r;numbers(name,{ahead:z,'half width':w,height:h,'half width at the water':b,'lowest height':low})
      if(i&&z<=stations[i-1][0])throw Error(`${name}: stations must run from the stern to the bow, ahead has to grow each time`)
      if(w<0||b<0||h<=low)throw Error(`${name}: station ${i+1} needs widths of 0 or more and an edge above its lowest height`)
      return [z,w,h,b,low]
    })
    const n=o.smooth===false?1:[4,2,1][this.level],bent=[]
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
      const t=j/n,[p,q,r,s]=[-1,0,1,2].map(d=>rows[Math.max(0,Math.min(rows.length-1,i+d))]),long=r[0]-q[0]
      // Tangents by distance, held back where a line would swing past its neighbours.
      bent.push(q.map((v,a)=>{
        if(!a)return v+long*t
        const own=(r[a]-v)/long,held=(x,y)=>x*y<=0?0:2*x*y/(x+y),m=q===p?own:held((v-p[a])/(q[0]-p[0]),own),k=r===s?own:held(own,(s[a]-r[a])/(s[0]-r[0]))
        return (2*t**3-3*t*t+1)*v+(t**3-2*t*t+t)*long*m+(3*t*t-2*t**3)*r[a]+(t**3-t*t)*long*k
      }))
    }
    rows=[...bent,rows.at(-1)]
    const most=i=>Math.max(...rows.map(r=>r[i])),z0=rows[0][0],z1=rows.at(-1)[0],top=most(2),mid=(z0+z1)/2,half=[Math.max(most(1),most(3)),top/2,(z1-z0)/2]
    const piece=this.place('hull',{sink:0,...o,name},half),up=[4,3,2][this.level]
    const lip=wall?Math.min(.12,half[0]*.06):0,flare=t=>t*(.55+.45*t)
    const row=z=>{
      const next=rows.findIndex(r=>r[0]>z),i=next<0?rows.length-2:Math.max(0,next-1),t=Math.max(0,Math.min(1,(z-rows[i][0])/(rows[i+1][0]-rows[i][0])))
      return rows[i].map((v,a)=>v+(rows[i+1][a]-v)*t)
    }
    const width=(r,y)=>{const t=Math.max(0,Math.min(1,(y-r[4])/(r[2]-r[4])));return r[3]+(r[1]-r[3])*flare(t)}
    piece.edge=(ahead,inset=0)=>{const r=row(ahead+mid);return Math.max(0,r[1]-inset)}
    piece.rim=ahead=>row(ahead+mid)[2];piece.wall=wall;piece.ends=[z0-mid,z1-mid]
    piece.reach=(a,s,at)=>{
      const r=row(at[2]+mid)
      return a===2?half[2]:a===1?s>0?r[2]-wall-top/2:top/2-r[4]:width(r,at[1]+top/2)
    }
    // Cuts of the side: the usual even ones and the borders of the stripes, all as parts of its height.
    const cuts=[...new Set([...Array.from({length:up+1},(_,i)=>i/up),...stripes.flatMap(q=>[q[0],q[1]])])].filter(t=>t>=0&&t<=1).sort((a,b)=>a-b)
    const paint=t=>stripes.findLast(q=>t>q[0]&&t<q[1])?.[2]||piece.m,dip=this.out.dip||0
    const spot=(r,t)=>{const y=r[4]+(r[2]-r[4])*t;return [width(r,y),y-top/2,r[0]-mid]}
    const steep=(i,j)=>{
      const a=rows[Math.max(0,i-1)],b=rows[Math.min(rows.length-1,i+1)],t=cuts[j],l=sub(spot(b,t),spot(a,t)),u=sub(spot(rows[i],Math.min(1,t+.1)),spot(rows[i],Math.max(0,t-.1)))
      const n=norm(cross(u,l));return n[0]<0?mul(n,-1):n
    }
    const flip=(v,s)=>[v[0]*s,v[1],v[2]],draw=(p,n,m)=>{const own=piece.m;piece.m=m;this.face(piece,p,n);piece.m=own}
    const flat=(p,n,m)=>draw(p,p.map(()=>n),m),deck=o.deck||piece.m,floor=r=>r[2]-wall-top/2,inner=r=>Math.max(0,r[1]-lip)
    for(let i=0;i<rows.length-1;i++){
      const r=rows[i],q=rows[i+1],a=r[0]-mid,b=q[0]-mid
      for(const s of [-1,1]){
        for(let j=0;j<cuts.length-1;j++)draw([[r,i,j],[q,i+1,j],[q,i+1,j+1],[r,i,j+1]].map(([x,,k])=>flip(spot(x,cuts[k]),s)),[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([x,k])=>flip(steep(x,k),s)),paint((cuts[j]+cuts[j+1])/2))
        // Below the water only as deep as waves may bare it.
        if(dip)flat([[s*r[3],r[4]-top/2,a],[s*q[3],q[4]-top/2,b],[s*q[3]*.8,q[4]-top/2-dip,b],[s*r[3]*.8,r[4]-top/2-dip,a]],norm([s,-.5,0]),paint(.01))
        if(wall){
          flat([[s*r[1],r[2]-top/2,a],[s*q[1],q[2]-top/2,b],[s*inner(q),q[2]-top/2,b],[s*inner(r),r[2]-top/2,a]],[0,1,0],piece.m)
          flat([[s*inner(r),r[2]-top/2,a],[s*inner(q),q[2]-top/2,b],[s*inner(q),floor(q),b],[s*inner(r),floor(r),a]],[-s,0,0],piece.m)
        }
      }
      flat([[-inner(r),floor(r),a],[inner(r),floor(r),a],[inner(q),floor(q),b],[-inner(q),floor(q),b]],[0,1,0],deck)
      if(!dip)flat([[-r[3],r[4]-top/2,a],[r[3],r[4]-top/2,a],[q[3],q[4]-top/2,b],[-q[3],q[4]-top/2,b]],[0,-1,0],piece.m)
    }
    for(const [r,s] of [[rows[0],-1],[rows.at(-1),1]]){
      for(let j=0;j<cuts.length-1;j++){
        const a=spot(r,cuts[j]),b=spot(r,cuts[j+1])
        flat([flip(a,-1),a,b,flip(b,-1)],[0,0,s],paint((cuts[j]+cuts[j+1])/2))
      }
      if(wall)flat([[-inner(r),floor(r),r[0]-mid],[inner(r),floor(r),r[0]-mid],[inner(r),r[2]-top/2,r[0]-mid],[-inner(r),r[2]-top/2,r[0]-mid]],[0,0,-s],piece.m)
    }
    return piece
  }
  hullOf(o,kind){
    const hull=typeof o.hull==='string'?this.pieces.findLast(p=>p.name===o.hull):o.hull
    if(!hull?.edge)throw Error(`${o.name||kind}: "hull" must be a piece made with k.hull`)
    const {from=hull.ends[0],until=hull.ends[1],inset=0}=o;numbers(o.name||kind,{from,until,inset})
    if(until<=from)throw Error(`${o.name||kind}: until must lie ahead of from`)
    return {hull,from:Math.max(from,hull.ends[0]),until:Math.min(until,hull.ends[1]),inset}
  }
  // One storey, deck slab or band of windows whose sides follow the hull. nose rounds its front by that many metres.
  storey(o){
    const {hull,from,until,inset}=this.hullOf(o,'storey'),{tall,nose=0}=o,name=o.name||'storey',n=[12,7,4][this.level],side=[]
    numbers(name,{tall,nose})
    for(let i=0;i<=n;i++){const z=from+(until-nose-from)*i/n;side.push([hull.edge(z,inset),z])}
    const [w]=side.at(-1);if(nose)for(let i=1;i<=4;i++){const t=i/4*Math.PI/2;side.push([w*Math.cos(t),until-nose+nose*Math.sin(t)])}
    const outline=[...side,...side.toReversed().map(([x,z])=>[-x,z])].filter(([x,z],i,l)=>!i||Math.hypot(x-l[i-1][0],z-l[i-1][1])>1e-4)
    const rest=Object.fromEntries(Object.entries(o).filter(([k])=>PLACE.includes(k)))
    const at=o.to&&o.to!==hull?(typeof o.to==='string'?this.pieces.findLast(p=>p.name===o.to):o.to):hull
    if(!at)throw Error(`${name}: "to" must be a piece made earlier`)
    return this.sheet({...rest,name,to:at,ahead:(from+until)/2-(at.c[2]-hull.c[2]),facing:'top',outline,thick:tall})
  }
  // A railing along both edges of the hull: posts, a top bar and wires.
  rail(o){
    const {hull,from,until,inset}=this.hullOf(o,'rail'),{tall=1,posts=8,wires=1,radius=.02,m}=o,name=o.name||'rail'
    numbers(name,{tall,posts,wires,radius})
    const zs=this.spread(Math.max(2,Math.round(posts)),from,until),tie=until>=hull.ends[1]-1e-6;let last
    for(const s of [-1,1]){
      const foot=zs.map(z=>[s*hull.edge(z,inset||radius*2),hull.rim(z),z])
      const stand=foot.map(([x,,z])=>this.pipe({name,to:hull,m,right:x,ahead:z,radius,path:[[0,tall+hull.wall,0]]}));last=stand.at(-1)
      for(let w=0;w<=wires;w++){
        const h=tall*(1-w/(wires+1)),line=foot.map(([x,y,z])=>[x-foot[0][0],y-foot[0][1],z-foot[0][2]])
        if(tie&&s>0)line.push([-foot[0][0],line.at(-1)[1],line.at(-1)[2]])
        this.pipe({name,to:stand[0].at((hull.wall+h)/(hull.wall+tall)),m,sink:radius,radius:w?radius*.6:radius,smooth:false,path:line.slice(1)})
      }
    }
    return last
  }

  // A leaf, petal or grass blade that grows from a stem and bends under its weight.
  // angle turns it around the stem, rise is its lift above level in degrees, droop how far it bends down.
  leaf(o){
    const {long,wide,angle=0,rise=30,droop=40,fold=.25,shape='oval',curl=0}=o,name=o.name||'leaf'
    numbers(name,{long,wide,angle,rise,droop,fold,curl})
    const form={oval:t=>Math.sin(Math.PI*Math.min(1,t**.8)),lance:t=>Math.sin(Math.PI*t**.55),blade:t=>(1-t)**.6,heart:t=>Math.min(1,t*5)**.5*(1-t)**.75*1.15,round:t=>Math.sqrt(Math.max(0,1-(2*t-1)**2))}[shape]
    if(!form)throw Error(`${name}: shape must be oval, lance, blade, heart or round`)
    const n=[6,3,2][this.level],a=angle*Math.PI/180,out=[Math.sin(a),0,Math.cos(a)],side=[Math.cos(a),0,-Math.sin(a)]
    const rows=[];let p=[0,0,0]
    for(let i=0;i<=n;i++){
      const t=i/n,e=(rise-droop*t)*Math.PI/180,way=add(mul(out,Math.cos(e)),[0,Math.sin(e),0]),up=cross(way,side),w=Math.max(shape==='blade'?0:.02,form(t))*wide/2
      const twist=curl*t*Math.PI/180,across=add(mul(side,Math.cos(twist)),mul(up,Math.sin(twist))),over=cross(way,across)
      rows.push({p,l:add(p,add(mul(across,-w),mul(over,w*fold))),r:add(p,add(mul(across,w),mul(over,w*fold))),nl:norm(add(over,mul(across,fold))),nr:norm(sub(over,mul(across,fold)))})
      p=add(p,mul(way,long/n))
    }
    const half=[0,1,2].map(i=>Math.max(...rows.flatMap(q=>[q.p,q.l,q.r]).map(v=>Math.abs(v[i])))),piece=this.place('leaf',{sink:0,...o,name},half,true)
    for(let i=0;i<n;i++){
      const u=rows[i],v=rows[i+1],a1=i/n,b1=(i+1)/n
      this.face(piece,[u.l,u.p,v.p,v.l],[u.nl,u.nl,v.nl,v.nl],[[0,a1],[.5,a1],[.5,b1],[0,b1]])
      this.face(piece,[u.p,u.r,v.r,v.p],[u.nr,u.nr,v.nr,v.nr],[[.5,a1],[1,a1],[1,b1],[.5,b1]])
    }
    return piece
  }

  // Four bars around an opening, as on windows, doors and panels. wide and tall are the outside measures.
  frame(o){
    const {wide,tall,deep,bar}=o,name=o.name||'frame'
    numbers(name,{wide,tall,deep,bar})
    const half=[wide/2,tall/2,deep/2],piece=this.place('frame',{...o,name},half);this.pieces.pop()
    const hold={...piece,half:[0,0,0],reach:()=>0},parts=[
      [wide,bar,0,(tall-bar)/2],[wide,bar,0,(bar-tall)/2],[bar,tall-bar*2,(bar-wide)/2,0],[bar,tall-bar*2,(wide-bar)/2,0]]
    for(const [w,h,right,up] of parts){
      const c={...hold,name,c:add(piece.c,turn(piece.R,[right,up,-deep/2]))}
      this.block({to:c,side:'front',sink:0,wide:w,tall:h,deep,m:piece.m,name,soft:o.soft})
    }
    piece.inside={wide:wide-bar*2,tall:tall-bar*2}
    return piece
  }
}
export function build(recipe,out,level=0){
  const kit=new Kit(out,level)
  recipe(kit)
  return kit
}
