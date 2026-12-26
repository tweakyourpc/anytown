// Which way a far destination lies by road. The loaded streets end a mile away, so
// a coarse map of the whole trip is turned into a grid: how far it still is from
// every cell to the destination along mapped roads, over bridges, around water.
const ease={motorway:.6,trunk:.7,primary:.85,secondary:1,tertiary:1.1,minor:1.3},wild=14

// What crossing each cell costs. Water can only be crossed where a road does.
export function costs(tiles,{x0,z0,side},n){
  const cost=new Float32Array(n*n).fill(wild),k=n/side
  const each=(t,id,fn)=>{
    const layer=t.layers[id],s=t.side/(layer?.extent||4096)
    for(let i=0;i<(layer?.length||0);i++){
      const f=layer.feature(i)
      fn(f.properties,()=>f.loadGeometry().map(part=>part.map(p=>[(t.x+p.x*s-x0)*k,(t.z+p.y*s-z0)*k])))
    }
  }
  for(const t of tiles)each(t,'water',(p,shape)=>{
    if(p.class==='swimming_pool'||p.brunnel==='tunnel')return
    const rings=shape(),ys=rings.flat().map(q=>q[1])
    let top=n,bottom=0
    for(const y of ys){top=Math.min(top,y);bottom=Math.max(bottom,y)}
    for(let j=Math.max(0,Math.floor(top));j<=Math.min(n-1,bottom);j++){
      const y=j+.5,cuts=[]
      for(const r of rings)for(let i=0,a=r.at(-1);i<r.length;a=r[i++]){
        const b=r[i]
        if(a[1]>y!==b[1]>y)cuts.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]))
      }
      cuts.sort((a,b)=>a-b)
      for(let i=1;i<cuts.length;i+=2)for(let u=Math.max(0,Math.ceil(cuts[i-1]-.5));u<=Math.min(n-1,cuts[i]-.5);u++)cost[j*n+u]=Infinity
    }
  })
  for(const t of tiles)each(t,'transportation',(p,shape,c=ease[p.class])=>{
    if(!c||p.service)return
    for(const line of shape())for(let i=1;i<line.length;i++){
      const [a,b]=[line[i-1],line[i]],steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2))
      for(let q=0;q<=steps;q++){
        const u=Math.floor(a[0]+(b[0]-a[0])*q/steps),v=Math.floor(a[1]+(b[1]-a[1])*q/steps)
        if(u>=0&&v>=0&&u<n&&v<n&&!(cost[v*n+u]<=c))cost[v*n+u]=c
      }
    }
  })
  return cost
}
// Distances to the nearest seed [cell, distance], spreading over the grid.
export function spread(cost,n,cell,seeds){
  const far=new Float32Array(n*n).fill(Infinity),heap=[],rank=[]
  const push=(k,at)=>{
    const d=Math.fround(at)
    if(!(d<far[k]))return
    far[k]=d
    let i=heap.length
    heap.push(k);rank.push(d)
    while(i){const q=(i-1)>>1;if(rank[q]<=d)break;heap[i]=heap[q];rank[i]=rank[q];i=q}
    heap[i]=k;rank[i]=d
  }
  for(const [k,d] of seeds)push(k,d)
  while(heap.length){
    const k=heap[0],d=rank[0],lk=heap.pop(),ld=rank.pop(),m=heap.length
    if(m){
      let i=0
      for(let c;(c=2*i+1)<m;i=c){
        if(c+1<m&&rank[c+1]<rank[c])c++
        if(rank[c]>=ld)break
        heap[i]=heap[c];rank[i]=rank[c]
      }
      heap[i]=lk;rank[i]=ld
    }
    if(d>far[k])continue
    const x=k%n,y=(k-x)/n,own=Math.min(cost[k],wild)
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      if(!i&&!j||x+i<0||x+i>=n||y+j<0||y+j>=n)continue
      const q=k+j*n+i
      if(cost[q]<Infinity)push(q,d+(cost[q]+own)/2*cell*(i&&j?Math.SQRT2:1))
    }
  }
  return far
}
// Reads such a grid: the distance left from a point, or Infinity where none is known.
export function reading({x0,z0,cell,n,far}){
  return p=>{
    const x=Math.floor((p.x-x0)/cell),y=Math.floor((p.z-z0)/cell)
    let best=Infinity
    for(let j=Math.max(0,y-1);j<=Math.min(n-1,y+1);j++)for(let i=Math.max(0,x-1);i<=Math.min(n-1,x+1);i++)best=Math.min(best,far[j*n+i])
    return best
  }
}
const size=640
// `fetchTiles(box, zoom)` brings the map. Far trips are worked out twice: roughly for
// the whole way, then finely around the traveller, starting from the rough answer.
export async function lead(fetchTiles,from,to){
  const middle={x:(from.x+to.x)/2,z:(from.z+to.z)/2},apart=Math.max(Math.abs(from.x-to.x),Math.abs(from.z-to.z))
  const field=async(center,side,zoom,seed)=>{
    const box={x0:center.x-side/2,z0:center.z-side/2,side},n=size,cell=side/n,cost=costs(await fetchTiles(box,zoom),box,n)
    const seeds=seed?seed(box,cell,n):[]
    const u=Math.floor((to.x-box.x0)/cell),v=Math.floor((to.z-box.z0)/cell)
    if(u>=0&&v>=0&&u<n&&v<n){cost[v*n+u]=Math.min(cost[v*n+u],wild);seeds.push([v*n+u,0])}
    return {...box,cell,n,far:spread(cost,n,cell,seeds)}
  }
  if(apart<20000)return {...await field(middle,apart*1.5+14000,11),reach:Infinity}
  const side=apart*1.7+24000,wide=await field(middle,side,side<70000?10:side<280000?9:side<1100000?7:5),at=reading(wide)
  return {...await field(from,30000,11,(box,cell,n)=>{
    const seeds=[]
    for(let i=0;i<n;i++)for(const k of [i,(n-1)*n+i,i*n,i*n+n-1]){
      const d=at({x:box.x0+(k%n+.5)*cell,z:box.z0+(Math.floor(k/n)+.5)*cell})
      if(d<Infinity)seeds.push([k,d])
    }
    return seeds
  }),reach:8000}
}
