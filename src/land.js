import {BufferAttribute,BufferGeometry,Mesh} from 'three'
import {K} from './mesh.js'
import {clamp,project} from './math.js'
import {painter} from './wild.js'

// The ground of a district from surveyed heights (heights.js). Everything stands
// on one height field, so streets are levelled in the field itself: flat from
// kerb to kerb, with the slope beside them eased down to the natural ground.
const cell=3,verge=2.5,bank=9
const ease=t=>t*t*(3-2*t)

// Smooth surface through the survey's pixels.
export function natural({near,datum}){
  const {v,w,h,k,u:u0,q:q0}=near
  return (x,z)=>{
    const u=clamp(x*k+u0,1,w-2.001),q=clamp(z*k+q0,1,h-2.001),i=u|0,j=q|0,s=u-i,t=q-j,r=1-s,o=1-t
    const a=r*r*r,b=3*s*s*s-6*s*s+4,c=3*r*r*r-6*r*r+4,d=s*s*s
    let sum=0
    for(let n=-1;n<3;n++){
      const y=n<0?o*o*o:n<1?3*t*t*t-6*t*t+4:n<2?3*o*o*o-6*o*o+4:t*t*t,p=(j+n)*w+i
      sum+=y*(a*v[p-1]+b*v[p]+c*v[p+1]+d*v[p+2])
    }
    return sum/36-datum
  }
}
// Surveys leave bridges out, and the bank at each end already falls away a few
// metres before the bridge begins. From a bridge on, a road is filled up to a
// drivable slope as far as that takes, so it runs straight onto the deck.
const fall=.09,most=14
function approaches(world,raw){
  const lines=new Map(),nodes=new Map(),work=[]
  const point=(x,z)=>{const y=raw(x,z);return {y,most:y+most,beside:[]}}
  const node=n=>{
    // Out on a bridge there is no ground: only the slope is passed on.
    if(!nodes.has(n))nodes.set(n,Object.assign(n.links.some(e=>!e.seg.bridge)||n.links.length<2?point(n.x,n.z):{y:-Infinity,most:Infinity,beside:[],air:true},{links:n.links}))
    return nodes.get(n)
  }
  // The points of a road every few metres, joined to its neighbours when reached.
  const open=p=>{
    for(const {seg:s} of p.links)if(!lines.has(s)){
      const {a,b,len}=s,k=s.bridge?1:Math.max(1,Math.ceil(len/5)),l=[node(a)]
      for(let j=1;j<k;j++)l.push(point(a.x+(b.x-a.x)*j/k,a.z+(b.z-a.z)*j/k))
      l.push(node(b));lines.set(s,l)
      for(let j=1;j<=k;j++){l[j].beside.push([l[j-1],fall*len/k]);l[j-1].beside.push([l[j],fall*len/k])}
      for(const q of l)if(q!==p&&q.y>-Infinity)work.push(q)
    }
    p.links=null
  }
  for(const s of world.segments)if(s.bridge)for(const n of [s.a,s.b]){const p=node(n);if(!p.air&&p.links){open(p);work.push(p)}}
  for(let i=0;i<work.length;i++)for(const [q,drop] of work[i].beside){
    const y=Math.min(q.most,work[i].y-drop)
    if(y>q.y+.01){q.y=y;if(q.links)open(q);work.push(q)}
  }
  return {lines:new Map([...lines].filter(([s])=>!s.bridge).map(([s,l])=>[s,l.map(p=>p.y)])),ends:new Map([...nodes].filter(([,p])=>!p.air).map(([n,p])=>[n,p.y]))}
}
const along=(l,t)=>{const at=clamp(t)*(l.length-1),i=Math.min(l.length-2,at|0);return l[i]+(l[i+1]-l[i])*(at-i)}
export function landscape(world){
  const raw=natural(world.land),L=world.limit,room=600
  const x0=Math.floor((L.x0-room)/cell)*cell,z0=Math.floor((L.z0-room)/cell)*cell
  const w=Math.ceil((L.x1+room-x0)/cell)+1,h=Math.ceil((L.z1+room-z0)/cell)+1
  const v=new Float32Array(w*h),sum=new Float32Array(w*h),weight=new Float32Array(w*h),hold=new Float32Array(w*h),paved=new Uint8Array(w*h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)v[j*w+i]=raw(x0+i*cell,z0+j*cell)
  const {lines,ends}=approaches(world,raw)
  for(const s of world.segments){
    if(s.bridge)continue
    const line=lines.get(s),half=s.width/2,far=half+verge+bank
    const i0=Math.max(0,Math.ceil((s.x0-far-x0)/cell)),i1=Math.min(w-1,(s.x1+far-x0)/cell),j1=Math.min(h-1,(s.z1+far-z0)/cell)
    for(let j=Math.max(0,Math.ceil((s.z0-far-z0)/cell));j<=j1;j++)for(let i=i0;i<=i1;i++){
      const foot=project({x:x0+i*cell,z:z0+j*cell},s.a,s.b)
      if(foot.d>=far)continue
      if(foot.d<half-.3)paved[j*w+i]=1
      const k=j*w+i,g=1/(.6+Math.max(0,foot.d-half))**3
      sum[k]+=g*(line?along(line,foot.t):raw(foot.x,foot.z));weight[k]+=g
      hold[k]=Math.max(hold[k],1-ease(clamp((foot.d-half-verge)/bank)))
    }
  }
  for(let k=0;k<v.length;k++)if(hold[k])v[k]+=(sum[k]/weight[k]-v[k])*hold[k]
  const at=list=>(x,z)=>{
    const u=clamp((x-x0)/cell,0,w-1.001),q=clamp((z-z0)/cell,0,h-1.001),i=u|0,j=q|0,s=u-i,t=q-j,k=j*w+i
    return (list[k]*(1-s)+list[k+1]*s)*(1-t)+(list[k+w]*(1-s)+list[k+w+1]*s)*t
  }
  const field=at(v)
  // On the ground mesh's own points: how far it dips out of the way of a road.
  field.under=(x,z)=>paved[Math.round((z-z0)/cell)*w+Math.round((x-x0)/cell)]?.34:0
  // Roads near a bridge know their own height, whatever the ground beside them does.
  field.roads=lines;field.end=n=>ends.get(n)??field(n.x,n.z)
  field.road=(s,t)=>lines.has(s)?along(lines.get(s),t):undefined
  field.street=at(hold);field.datum=world.land.datum
  return field
}

// Where the view is from a spot in open country: the way to the highest mountain in sight,
// or to the deepest valley.
export function vista(world,p,eye){
  const {v,n,x0,z0,step}=world.land.far,{datum}=world.land
  let best=null,score=.035
  for(let k=0;k<48;k++){
    const a=k*Math.PI/24
    let high=-1,low=0
    for(let d=350;d<7000;d*=1.12){
      const i=Math.round((p.x+Math.sin(a)*d-x0)/step),j=Math.round((p.z+Math.cos(a)*d-z0)/step)
      if(i<0||j<0||i>=n||j>=n)break
      const rise=(v[j*n+i]-datum-eye)/d
      // Only ground that nothing nearer hides.
      if(rise>=high){high=rise;low=Math.min(low,rise)}
    }
    const worth=high>0?high:-low*.8
    if(worth>score){score=worth;best={heading:a,rise:high}}
  }
  return best
}
// The country around a district, out to about ten kilometres. The town itself
// fades into haze; its hills stand out above it.
export function horizon(world,material){
  const {v,n,x0,z0,step}=world.land.far,{datum}=world.land
  const pos=new Float32Array(n*n*3),paint=new Uint8Array(n*n*4),index=[]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*n+i
    pos.set([x0+i*step,v[k]-datum-4,z0+j*step],k*3)
    if(i&&j)index.push(k,k-n,k-1,k-1,k-n,k-n-1)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(pos,3))
  g.setIndex(index);g.computeVertexNormals()
  const up=g.attributes.normal,wild=world.wild&&painter(world,world.land.far.cover)
  for(let k=0;k<n*n;k++){
    if(world.land.far.wet?.[k]){paint.set(world.wild?[46,92,112,K.water]:[38,84,98,K.plain],k*4);continue}
    if(wild){paint.set([...wild(pos[k*3],pos[k*3+2],pos[k*3+1],up.getY(k)).slice(0,3),K.plain],k*4);continue}
    const rock=clamp((.93-up.getY(k))*7)
    paint.set([86+46*rock,103+17*rock,66+42*rock,K.plain],k*4)
  }
  g.setAttribute('pigment',new BufferAttribute(paint,4,true))
  g.setAttribute('uv',new BufferAttribute(new Float32Array(n*n*2),2))
  g.setAttribute('parameter',new BufferAttribute(new Float32Array(n*n),1))
  const mesh=new Mesh(g,material)
  mesh.frustumCulled=false
  return mesh
}
