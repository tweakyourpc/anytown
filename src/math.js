export const TAU = 2 * Math.PI
export const DEG = Math.PI / 180
export const clamp = (value, low=0, high=1) => Math.max(low, Math.min(value, high))
export const mod = (v, n) => ((v % n) + n) % n
export const lerp = (a, b, t) => a + (b - a) * t
export const turn = (a, b) => mod(b - a + Math.PI, TAU) - Math.PI
export const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z)
export const direction = (a,b) => Math.atan2(b.x-a.x, b.z-a.z)
export const forward = (p, yaw, d, lateral=0) => ({
  x:p.x + Math.sin(yaw)*d + Math.cos(yaw)*lateral,
  z:p.z + Math.cos(yaw)*d - Math.sin(yaw)*lateral
})

export function hash(value) {
  let h = 2166136261
  for (const ch of String(value)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  h ^= h >>> 16
  h = Math.imul(h, 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return (h ^ (h >>> 16)) >>> 0
}

// Independent streams keep a new shop sign from changing the rest of the county.
export function random(seed) {
  let state = hash(seed)
  const next = () => {
    let x = state = state + 0x6d2b79f5 | 0
    x = Math.imul(x ^ x >>> 15, x | 1)
    x ^= x + Math.imul(x ^ x >>> 7, x | 61)
    return ((x ^ x >>> 14) >>> 0) / 4294967296
  }
  next.pick = a => a[Math.floor(next()*a.length)]
  next.range = (lo, hi) => lerp(lo,hi,next())
  next.int = (lo, hi) => Math.floor(next.range(lo,hi+1))
  return next
}

export function project(p, a, b) {
  const dx = b.x-a.x, dz = b.z-a.z
  const t = clamp(((p.x-a.x)*dx + (p.z-a.z)*dz) / (dx*dx + dz*dz || 1))
  const x = a.x + dx*t, z = a.z + dz*t
  return {x,z,t,d:Math.hypot(x-p.x,z-p.z)}
}

export function inside(p, points) {
  let odd = false
  for(let i=0, j=points.length-1; i<points.length; j=i++){
    const a = points[i], b = points[j]
    if ((a.z > p.z) !== (b.z > p.z) &&
        p.x < (b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x) odd = !odd
  }
  return odd
}

export function rect(x,z,w,d,yaw=0) {
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>forward({x,z},yaw,b*d/2,a*w/2))
}

export function bounds(points) {
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  for(const p of points){
    x0=Math.min(p.x,x0); x1=Math.max(p.x,x1)
    z0=Math.min(p.z,z0); z1=Math.max(p.z,z1)
  }
  return {x0,x1,z0,z1,x:(x0+x1)/2,z:(z0+z1)/2}
}

export function polygonDistance(p, points) {
  let closest
  for(let i=0;i<points.length;i++){
    const hit=project(p,points[i],points[(i+1)%points.length])
    if(!closest || hit.d<closest.d) closest=hit
  }
  closest.inside=inside(p,points)
  return closest
}

export class Grid {
  constructor(size=32){
    this.size=size
    this.cells = new Map()
  }
  each(x0,z0,x1,z1,fn){
    const s=this.size
    for(let i=Math.floor(x0/s);i<=Math.floor(x1/s);i++)
      for(let j=Math.floor(z0/s);j<=Math.floor(z1/s);j++) fn(i*65536+j)
  }
  add(item, box=item, padding=0){
    const {x0=box.x,z0=box.z,x1=box.x,z1=box.z}=box
    this.each(x0-padding,z0-padding,x1+padding,z1+padding, k=>{
      if(!this.cells.has(k)) this.cells.set(k,[])
      this.cells.get(k).push(item)
    })
  }
  near(p,r){
    const out=new Set()
    this.each(p.x-r,p.z-r,p.x+r,p.z+r,k=>{
      const cell=this.cells.get(k)
      if(cell) for(const item of cell) out.add(item)
    })
    return out
  }
}
