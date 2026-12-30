import {Bone,BufferAttribute,Skeleton,SkinnedMesh,Sphere,Vector3} from 'three'
import {Batch} from './mesh.js'
import {TAU,clamp,lerp} from './math.js'

// What animals, birds and people are made of: smooth skins that bend with bones, and a few helpers.

export const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))
export const rgb=c=>{const n=parseInt(c.slice(1),16);return [n>>16&255,n>>8&255,n&255]}
export const blend=(a,b,t)=>t<=0?a:t>=1?b:mix(a,b,t)

// A soft random field in space, for spots.
export function field(seed){
  const at=(x,y,z)=>{const n=Math.sin(x*127.1+y*311.7+z*74.7+seed*13.7)*43758.5453;return n-Math.floor(n)}
  return (x,y,z)=>{
    const [i,j,k]=[x,y,z].map(Math.floor),[u,v,w]=[x-i,y-j,z-k].map(smooth)
    const row=(b,c)=>lerp(at(i,b,c),at(i+1,b,c),u),plane=c=>lerp(row(j,c),row(j+1,c),v)
    return lerp(plane(k),plane(k+1),w)
  }
}
// Rows of numbers, made denser with a curve that runs through all of them.
export function denser(rows,count){
  const out=[]
  for(let i=0;i<count;i++){
    const at=i/(count-1)*(rows.length-1),k=Math.min(rows.length-2,Math.floor(at)),t=at-k
    const p=[k-1,k,k+1,k+2].map(n=>rows[clamp(n,0,rows.length-1)])
    out.push(p[1].map((_,c)=>{
      const [a,b,d,e]=p.map(r=>r[c]),m=(d-a)/2,n=(e-b)/2
      return (2*t**3-3*t*t+1)*b+(t**3-2*t*t+t)*m+(3*t*t-2*t**3)*d+(t**3-t*t)*n
    }))
  }
  return out
}

// One mesh with one skin over a set of bones.
export class Skin{
  constructor(){this.b=new Batch();this.bones=[];this.index=[];this.weight=[]}
  bone(parent,x,y,z){
    const o=new Bone(),from=parent?.userData.at||[0,0,0]
    o.position.set(x-from[0],y-from[1],z-from[2]);o.userData.at=[x,y,z];o.userData.id=this.bones.length
    parent?.add(o);this.bones.push(o)
    return o
  }
  // A grid of points becomes skin. `paint` gives a color for a point, `hold` the bones that move it, as [bone, share].
  // `normals` replaces the measured ones. `hair` is its length at a point: then thin shells stand off the skin, and the
  // shader leaves only strands of them. Coordinates are metres along and around, so that hair and feathers keep their size.
  grid(points,paint,hold,{closed=true,kind=0,param=0,inside=false,normals=null,hair=null,shells=0,skip=null,plain=false}={}){
    const b=this.b,R=points.length,N=points[0].length,C=closed?N+1:N,way=inside?-127:127
    let round=0
    for(const row of points){let l=0;for(let j=1;j<C;j++)l+=Math.hypot(...row[j%N].map((v,k)=>v-row[j-1][k]));round=Math.max(round,l)}
    const along=Array(C).fill(0),all=[]
    for(let i=0;i<R;i++)for(let j=0;j<C;j++){
      const c=j%N,p=points[i][c],l=points[i][closed?(c+N-1)%N:Math.max(0,c-1)],r=points[i][closed?(c+1)%N:Math.min(N-1,c+1)]
      const d=points[Math.max(0,i-1)][c],u=points[Math.min(R-1,i+1)][c]
      const e=r.map((v,k)=>v-l[k]),f=u.map((v,k)=>v-d[k])
      let n=normals?.[i][c]||[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],long=Math.hypot(...n)
      if(long<1e-9){n=f.map(v=>i?-v:v);long=Math.hypot(...n)||1}   // the closed end of a tube
      n=n.map(v=>v/long)
      if(i)along[j]+=Math.hypot(...p.map((v,k)=>v-points[i-1][c][k]))
      const h=[...hold(p,i/(R-1))].sort((x,y)=>y[1]-x[1]).slice(0,4),sum=h.reduce((s,x)=>s+x[1],0)||1
      all.push({p,n,uv:[j/N*round,along[j]],t:i/(R-1),j:c/N,h,sum,hair:hair?hair(p,i/(R-1)):0})
    }
    for(let shell=0;shell<=(hair?shells:0);shell++){
      const base=b.pos.length/3
      for(const {p,n,uv,t,j,h,sum,hair:length} of all){
        const k=shell/(shells||1),out=length*k
        // Hair hangs a little, the more the longer it is.
        b.pos.push(p[0]+n[0]*out,p[1]+n[1]*out-length*k*k*.35,p[2]+n[2]*out)
        b.norm.push(...n.map(v=>Math.round(v*way)));b.data.push(...paint(p,t,j,n.map(v=>v*way)).map(Math.round),kind)
        b.uv.push(...(plain?[-1,1]:uv));b.style.push(shell?param+k*.9:param)
        for(let q=0;q<4;q++){this.index.push(h[q]?.[0].userData.id||0);this.weight.push(Math.round((h[q]?.[1]||0)/sum*255))}
      }
      for(let i=0;i<R-1;i++)for(let j=0;j<C-1;j++){
        const a=base+i*C+j,c=a+1,d=a+C,e=d+1
        if(skip&&skip(i,j%N)&&skip(i,(j+1)%N)&&skip(i+1,j%N)&&skip(i+1,(j+1)%N))continue
        if(shell&&Math.max(all[a-base].hair,all[d-base].hair)<.004)continue
        if(inside)b.indices.push(a,d,c,c,d,e)
        else b.indices.push(a,c,d,c,e,d)
      }
    }
  }
  // Rows [z, y, half width, up, down] along a line become a rounded tube that is closed at both ends.
  // `wrap` may move the points onto another surface: it takes the grid and returns {points, normals, skip}.
  tube(rows,count,steps,paint,hold,x=0,square=.92,more={}){
    const line=denser(rows,count),ends=[line[0],line[count-1]],points=[]
    line.forEach(([z,y,w,up,down],i)=>{
      const a=line[Math.max(0,i-1)],c=line[Math.min(count-1,i+1)],l=Math.hypot(c[0]-a[0],c[1]-a[1])||1
      const nz=-(c[1]-a[1])/l,ny=(c[0]-a[0])/l
      // It begins underneath, where the seam is out of sight.
      points.push(Array.from({length:steps},(_,j)=>{
        const t=TAU*(j/steps+.5),s=-Math.sin(t),k=Math.cos(t),r=k>0?up:down
        const h=Math.sign(k)*Math.abs(k)**square*r
        return [x+Math.sign(s)*Math.abs(s)**square*w,y+ny*h,z+nz*h]
      }))
    })
    const cap=e=>points[0].map(()=>[x,e[1],e[0]]),grid=[cap(ends[0]),...points,cap(ends[1])],on=more.wrap?.(grid)
    this.grid(on?.points||grid,(p,t,j,n)=>paint(p,t,(j+.5)%1,n),hold,{...more,normals:on?.normals,skip:on?.skip})
  }
  // Something sculpted (src/clay.js). `dress(i)` gives [r, g, b, spot, light] for a point, `code` is the second color.
  // Longer hair stands off it in thin shells, `hair[i]` metres long, and hangs down.
  cast({points,normals,faces,hold},dress,{kind,code=0,hair=null,shells=0}){
    const b=this.b,looks=points.map((_,i)=>dress(i))
    const put=(i,k)=>{
      const p=points[i],n=normals[i],out=k?hair[i]*k:0,[r,g,l,spot,light]=looks[i]
      b.pos.push(p[0]+n[0]*out,p[1]+n[1]*out-out*k*.45,p[2]+n[2]*out);b.norm.push(...n.map(v=>Math.round(v*127)))
      b.data.push(Math.round(r),Math.round(g),Math.round(l),kind);b.uv.push(spot,light);b.style.push(code+k*.96)
      for(let q=0;q<4;q++){this.index.push(hold[i][q]?.[0]||0);this.weight.push(Math.round((hold[i][q]?.[1]||0)*255))}
    }
    const base=b.pos.length/3
    points.forEach((_,i)=>put(i,0));for(const f of faces)b.indices.push(base+f)
    if(!hair||!shells)return
    const long=[];for(let f=0;f<faces.length;f+=3)if(hair[faces[f]]>.004&&hair[faces[f+1]]>.004&&hair[faces[f+2]]>.004)long.push(faces[f],faces[f+1],faces[f+2])
    const used=[...new Set(long)],at=new Map(used.map((v,i)=>[v,i]))
    for(let k=1;k<=shells;k++){const from=b.pos.length/3;for(const i of used)put(i,k/shells);for(const f of long)b.indices.push(from+at.get(f))}
  }
  // A lock of hair: points with the way it is wide, `wide` metres at the root. `hold(t)` gives its bones.
  lock(path,across,wide,color,hold,seed){
    const b=this.b,base=b.pos.length/3,n=path.length
    path.forEach((p,i)=>{
      const t=i/(n-1),u=path[Math.min(n-1,i+1)].map((v,k)=>v-path[Math.max(0,i-1)][k]),a=across[i],w=wide*(.55+.9*t*(1.4-t))*.5
      const m=[a[1]*u[2]-a[2]*u[1],a[2]*u[0]-a[0]*u[2],a[0]*u[1]-a[1]*u[0]],l=Math.hypot(...m)||1,h=hold(t)
      for(const e of [-1,0,1]){
        const bow=(e?0:.22*w)/l
        b.pos.push(...p.map((v,k)=>v+a[k]*w*e+m[k]*bow));b.norm.push(...m.map((v,k)=>Math.round(clamp(v/l*.85+a[k]*e*.5,-1,1)*127)))
        b.data.push(...color.map(v=>Math.round(Math.min(255,v))),58);b.uv.push((e+1)/2,t);b.style.push(seed)
        for(let q=0;q<4;q++){this.index.push(h[q]?.[0]||0);this.weight.push(Math.round((h[q]?.[1]||0)*255))}
      }
    })
    for(let i=0;i<n-1;i++)for(let e=0;e<2;e++){const o=base+i*3+e;b.indices.push(o,o+3,o+1,o+1,o+3,o+4)}
  }
  ball(x,y,z,r,color,bone,kind=0,steps=8){
    const ring=Array.from({length:6},(_,i)=>{
      const a=Math.PI*(i/5-.5),q=Math.cos(a)*r+1e-5
      return Array.from({length:steps},(_,j)=>[x+q*Math.sin(TAU*j/steps),y+Math.sin(a)*r,z+q*Math.cos(TAU*j/steps)])
    })
    this.grid(ring,()=>rgb(color),()=>[[bone,1]],{kind})
  }
  // A horn, an antler or a strand: points with a radius each.
  rod(path,color,bone,steps=6,tip=color){
    const line=denser(path,path.length*2),points=line.map(([x,y,z,r],i)=>{
      const a=line[Math.max(0,i-1)],c=line[Math.min(line.length-1,i+1)],d=new Vector3(c[0]-a[0],c[1]-a[1],c[2]-a[2]).normalize()
      const s=new Vector3(0,0,1).cross(d);if(s.lengthSq()<.02)s.set(1,0,0)
      s.normalize();const u=d.clone().cross(s)
      return Array.from({length:steps},(_,j)=>{const t=TAU*j/steps,p=Math.cos(t)*r,q=Math.sin(t)*r;return [x+s.x*p+u.x*q,y+s.y*p+u.y*q,z+s.z*p+u.z*q]})
    })
    const from=rgb(color),to=rgb(tip)
    points.unshift(points[0].map(()=>line[0].slice(0,3)))
    this.grid(points,(p,t)=>blend(from,to,t*t),()=>[[bone,1]])
  }
  finish(material,pose,size,geometry){
    const g=geometry||this.b.geometry(),mesh=new SkinnedMesh(g,material)
    if(!geometry)g.setAttribute('skinIndex',new BufferAttribute(new Uint16Array(this.index),4))
    if(!geometry)g.setAttribute('skinWeight',new BufferAttribute(new Uint8Array(this.weight),4,true))
    mesh.add(this.bones[0]);mesh.updateMatrixWorld(true);mesh.bind(new Skeleton(this.bones))
    mesh.boundingSphere=new Sphere(new Vector3(0,size*.6,0),size*1.3)
    mesh.userData.pose=pose
    return mesh
  }
}
