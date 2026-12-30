import {clamp} from './math.js'
import {denser} from './skin.js'

// Sculpting: simple forms melt into one another, then the surface around them becomes a mesh.
// A form is a function (x,y,z) that gives the distance to its surface, less than 0 inside. x is the side, never negative.

// Two forms join with a soft seam `k` wide, or one takes a soft bite out of the other.
export const join=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25}
export const bite=(a,b,k)=>-join(-a,b,k)

const oval=(u,v,a,b)=>{
  const p=u/a,q=v/b,k=Math.hypot(p,q)
  return k<1e-6?-Math.min(a,b):k*(k-1)/Math.hypot(p/a,q/b)
}
// Rows sorted by their first number, ready to be read anywhere in between.
function table(rows,n=72){
  const fine=denser(rows,n*3).sort((a,b)=>a[0]-b[0]),lo=fine[0][0],hi=fine.at(-1)[0],out=[]
  for(let i=0,k=0;i<n;i++){
    const at=lo+(hi-lo)*i/(n-1)
    while(k<fine.length-2&&fine[k+1][0]<at)k++
    const [a,b]=[fine[k],fine[k+1]],t=clamp((at-a[0])/(b[0]-a[0]||1))
    out.push(a.map((v,c)=>v+(b[c]-v)*t))
  }
  return {lo,hi,read(at,c){
    const f=clamp((at-lo)/(hi-lo))*(n-1),i=Math.min(n-2,Math.floor(f)),t=f-i
    return out[i][c]+(out[i+1][c]-out[i][c])*t
  }}
}
// The trunk: [z, top, bottom, half width, where it is widest (0 bottom, 1 top)].
export function trunk(rows){
  const t=table(rows.map(r=>[r[0],r[1],r[2],r[3],r[4]??.5]))
  return (x,y,z)=>{
    const top=t.read(z,1),low=t.read(z,2),w=t.read(z,3),mid=low+(top-low)*t.read(z,4)
    const d=oval(x,y-mid,w,y>mid?top-mid:mid-low),past=Math.max(t.lo-z,z-t.hi)
    return past>0?Math.hypot(Math.max(0,d),past):d
  }
}
// A leg: [y, z, half width, half depth, side].
export function limb(rows,side){
  const t=table(rows.map(r=>[r[0],r[1],r[2],r[3],r[4]??side]))
  return (x,y,z)=>{
    const d=oval(x-t.read(y,4),z-t.read(y,1),t.read(y,2),t.read(y,3)),past=Math.max(t.lo-y,y-t.hi)
    return past>0?Math.hypot(Math.max(0,d),past):d
  }
}
// Neck or head: [z, y, half width, up, down] along a line. The function also tells how far along a point is.
export function along(rows,n=26){
  const line=denser(rows,n)
  let all=0;for(let i=1;i<n;i++)all+=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1])
  const near=new Float64Array(n),soft=(all*.1)**2
  // Around the inside of a bend several places are nearly as close. They share, or the skin would fold there.
  const find=(y,z)=>{
    let best=1e9
    for(let i=0;i<n;i++){const d=(z-line[i][0])**2+(y-line[i][1])**2;near[i]=d;if(d<best)best=d}
    let sum=0,at=0
    for(let i=0;i<n;i++){const w=Math.exp((best-near[i])/soft);sum+=w;at+=w*i}
    // Where the line ends, sharing would pull inward: there the nearest place counts.
    const first=line[0],last=line[n-1],ends=[[line[1],first],[line[n-2],last]].map(([a,b])=>((z-b[0])*(b[0]-a[0])+(y-b[1])*(b[1]-a[1]))/Math.hypot(b[0]-a[0],b[1]-a[1]))
    at/=sum
    for(let k=0;k<2;k++){
      const i=Math.min(n-2,Math.floor(at)),dz=line[i+1][0]-line[i][0],dy=line[i+1][1]-line[i][1],l=dz*dz+dy*dy
      at=clamp(i+((z-line[i][0])*dz+(y-line[i][1])*dy)/l,at-1.5,at+1.5);at=clamp(at,0,n-1)
    }
    const i=Math.min(n-2,Math.floor(at)),t=at-i,dz=line[i+1][0]-line[i][0],dy=line[i+1][1]-line[i][1],l=Math.hypot(dz,dy)
    const off=((y-line[i][1]-dy*t)*dz-(z-line[i][0]-dz*t)*dy)/l
    return [at,off,at<.001?Math.max(0,ends[0]):at>n-1.001?Math.max(0,ends[1]):0]
  }
  const form=(x,y,z)=>{
    const [at,off,past]=find(y,z),i=Math.min(n-2,Math.floor(at)),t=at-i,v=c=>line[i][c]+(line[i+1][c]-line[i][c])*t
    const d=oval(x,off,v(2),off>0?v(3):v(4))
    return past>0?Math.hypot(Math.max(0,d),past):d
  }
  form.part=(y,z)=>find(y,z)[0]/(n-1)
  return form
}
// An egg at x,y,z with three half axes, leaning forward by `lean`.
export function egg([x0,y0,z0,a,b,c,lean=0]){
  const s=Math.sin(lean),k=Math.cos(lean),far=Math.max(a,b,c)
  return (x,y,z)=>{
    const p=x-x0,u=y-y0,v=z-z0,l=Math.hypot(p,u,v)
    if(l>far*2.6)return l-far
    const q=u*k+v*s,r=v*k-u*s,m=Math.hypot(p/a,q/b,r/c)
    return m<1e-6?-Math.min(a,b,c):m*(m-1)/Math.hypot(p/a/a,q/b/b,r/c/c)
  }
}
// Lines from a to b, `step` apart, closer together inside the ranges [from, to, step].
export function lines(a,b,step,fine=[]){
  const out=[a]
  while(out.at(-1)<b){
    const at=out.at(-1);let h=step
    for(const [f,t,s] of fine)h=Math.min(h,s+(step-s)*clamp(Math.max(f-at,at-t)/step/3))
    out.push(at+h)
  }
  return out
}
// The surface of a form as points, normals and triangles. Both sides are the same, unless it is `whole`: then xs runs from side to side.
export function cast(form,xs,ys,zs,whole=false){
  // No line runs through the middle, so the two halves meet without a seam.
  const half=xs.length,X=whole?xs:[...xs.slice().reverse().map(v=>-v),...xs],side=whole?v=>v:Math.abs,at=whole?0:half,nx=X.length,ny=ys.length,nz=zs.length
  const d=new Float32Array(nx*ny*nz),id=(i,j,k)=>i+nx*(j+ny*k)
  // Large figures: blocks of cells far from the surface are settled with one look at their middle.
  const done=whole&&new Uint8Array(nx*ny*nz),B=4
  if(whole)for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){
    const i1=Math.min(nx-1,i+B-1),j1=Math.min(ny-1,j+B-1),k1=Math.min(nz-1,k+B-1),v=form((X[i]+X[i1])/2,(ys[j]+ys[j1])/2,(zs[k]+zs[k1])/2)
    if(Math.abs(v)<Math.hypot(X[i1]-X[i],ys[j1]-ys[j],zs[k1]-zs[k])*1.35)continue
    for(let c=k;c<=k1;c++)for(let b=j;b<=j1;b++)for(let a=i;a<=i1;a++){const q=id(a,b,c);d[q]=v;done[q]=1}
  }
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<half;i++){
    if(whole&&done[id(i,j,k)])continue
    const v=form(xs[i],ys[j],zs[k]);d[id(at+i,j,k)]=v;if(!whole)d[id(half-1-i,j,k)]=v
    // Far outside or deep inside nothing changes over the next cells.
    const wide=xs[Math.min(half-1,i+1)]-xs[i],skip=whole?0:Math.min(half-1-i,Math.floor((Math.abs(v)*.45-wide)/(wide||1)))
    for(let s=1;s<=skip;s++){d[id(at+i+s,j,k)]=v;if(!whole)d[id(half-1-i-s,j,k)]=v}
    if(skip>0)i+=skip
  }
  const slope=(x,y,z,e=.004)=>{
    const f=(a,b,c)=>form(side(a),b,c),g=[f(x+e,y,z)-f(x-e,y,z),f(x,y+e,z)-f(x,y-e,z),f(x,y,z+e)-f(x,y,z-e)].map(v=>v/2/e)
    return g
  }
  // Four looks instead of six are enough for a normal.
  const quick=(x,y,z,e=.012)=>{const a=form(x+e,y-e,z-e),b=form(x-e,y-e,z+e),c=form(x-e,y+e,z-e),f=form(x+e,y+e,z+e);return [a-b-c+f,-a-b+c+f,-a+b-c+f]}
  const points=[],normals=[],faces=[],cell=new Int32Array(nx*ny*nz).fill(-1)
  const corners=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]],edges=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]]
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const v=corners.map(([a,b,c])=>d[id(i+a,j+b,k+c)])
    let mask=0;for(let c=0;c<8;c++)if(v[c]<0)mask|=1<<c
    if(!mask||mask===255)continue
    let p=[0,0,0],n=0
    for(const [a,b] of edges)if(v[a]<0!==v[b]<0){
      const t=v[a]/(v[a]-v[b]),A=corners[a],B=corners[b]
      p[0]+=X[i+A[0]]+(X[i+B[0]]-X[i+A[0]])*t;p[1]+=ys[j+A[1]]+(ys[j+B[1]]-ys[j+A[1]])*t;p[2]+=zs[k+A[2]]+(zs[k+B[2]]-zs[k+A[2]])*t;n++
    }
    p=p.map(q=>q/n)
    // A step onto the true surface, and its true slope for the light.
    // Large figures take the first slope from the grid itself, which saves half the work.
    const [hx,hy,hz]=[X[i+1]-X[i],ys[j+1]-ys[j],zs[k+1]-zs[k]].map(q=>q*4)
    let g=whole?[(v[1]+v[3]+v[5]+v[7]-v[0]-v[2]-v[4]-v[6])/hx,(v[2]+v[3]+v[6]+v[7]-v[0]-v[1]-v[4]-v[5])/hy,(v[4]+v[5]+v[6]+v[7]-v[0]-v[1]-v[2]-v[3])/hz]:slope(...p),l=g.reduce((s,q)=>s+q*q,0)||1
    const size=Math.min(X[i+1]-X[i],ys[j+1]-ys[j],zs[k+1]-zs[k])*.5,off=clamp(form(side(p[0]),p[1],p[2])/Math.sqrt(l),-size,size)/Math.sqrt(l)
    p=p.map((q,c)=>q-g[c]*off)
    g=whole?quick(...p):slope(...p);l=Math.hypot(...g)||1
    cell[id(i,j,k)]=points.length;points.push(p);normals.push(g.map(q=>q/l))
  }
  const quad=(a,b,c,e,flip)=>{if(a<0||b<0||c<0||e<0)return;if(flip)faces.push(a,c,b,b,c,e);else faces.push(a,b,c,b,e,c)}
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const o=d[id(i,j,k)]<0
    if(o!==d[id(i+1,j,k)]<0)quad(cell[id(i,j-1,k-1)],cell[id(i,j,k-1)],cell[id(i,j-1,k)],cell[id(i,j,k)],!o)
    if(o!==d[id(i,j+1,k)]<0)quad(cell[id(i-1,j,k-1)],cell[id(i-1,j,k)],cell[id(i,j,k-1)],cell[id(i,j,k)],!o)
    if(o!==d[id(i,j,k+1)]<0)quad(cell[id(i-1,j-1,k)],cell[id(i,j-1,k)],cell[id(i-1,j,k)],cell[id(i,j,k)],!o)
  }
  return {points,normals,faces,slope}
}
