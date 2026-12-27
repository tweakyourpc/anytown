// Real ground heights from Mapterhorn: open elevation tiles for the whole world,
// 512 pixels wide, metres packed into red, green and blue (Terrarium).
// The idea of using them this way comes from TerraBake (MIT, Aleksandr Bogdanov).
const source='https://tiles.mapterhorn.com/',size=512,base=14
const fine=13,coarse=10,pad=620,reach=9600,spread=120

export function unpack(rgba){
  const out=new Float32Array(rgba.length/4)
  for(let i=0;i<out.length;i++)out[i]=rgba[i*4]*256+rgba[i*4+1]+rgba[i*4+2]/256-32768
  return out
}
async function pixels(buffer){
  const image=await globalThis.createImageBitmap(new Blob([buffer]),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
  const c=new globalThis.OffscreenCanvas(image.width,image.height).getContext('2d',{willReadFrequently:true})
  c.drawImage(image,0,0)
  return unpack(c.getImageData(0,0,image.width,image.height).data)
}
// Some browsers add noise to canvases to stop tracking. Heights read through
// that are spikes, so a district is better off without them.
export function sound(v,w){
  let wild=0
  // A real cliff goes down on one side only; noise sticks out on both.
  for(let i=0;i<v.length;i++){
    const l=v[i]-v[i-1],r=v[i]-v[i+1]
    if(i%w&&(i+1)%w&&l*r>0&&Math.min(Math.abs(l),Math.abs(r))>120||!(Math.abs(v[i])<9000))wild++
  }
  return wild<v.length*.0005
}
// A district's own heights at about 7 m, and the hills around it at 120 m.
function reader({scale,ox,oy},get,decode){
  const kept=new Map()
  // Where the finest tiles are missing, enlarge the next coarser one.
  function tile(z,x,y){
    const id=z+'/'+x+'/'+y
    if(!kept.has(id))kept.set(id,(async()=>{
      try{return await decode(await get(source+id+'.webp'))}
      catch(e){if(z<=8||!/404/.test(e.message))throw e}
      const up=await tile(z-1,x>>1,y>>1),out=new Float32Array(size*size)
      const dx=(x&1)*size/2,dy=(y&1)*size/2
      for(let j=0;j<size;j++)for(let i=0;i<size;i++){
        const u=Math.min(size-1.001,Math.max(0,dx+i/2-.25)),v=Math.min(size-1.001,Math.max(0,dy+j/2-.25)),a=u|0,b=v|0,s=u-a,t=v-b,k=b*size+a
        out[j*size+i]=(up[k]*(1-s)+up[k+1]*s)*(1-t)+(up[k+size]*(1-s)+up[k+size+1]*s)*t
      }
      return out
    })())
    return kept.get(id)
  }
  // Pixels of one zoom covering a box in metres, with the way from metres to pixels.
  async function cut(z,box){
    const k=size/2**(base-z),at=(m,o)=>(m/scale+o)*k-.5
    const x0=Math.floor(at(box.x0,ox))-2,y0=Math.floor(at(box.z0,oy))-2,w=Math.ceil(at(box.x1,ox))+3-x0,h=Math.ceil(at(box.z1,oy))+3-y0
    const v=new Float32Array(w*h),jobs=[]
    for(let ty=Math.floor(y0/size);ty*size<y0+h;ty++)for(let tx=Math.floor(x0/size);tx*size<x0+w;tx++)jobs.push(tile(z,tx,ty).then(t=>{
      const left=Math.max(x0,tx*size),right=Math.min(x0+w,(tx+1)*size)
      for(let y=Math.max(y0,ty*size);y<Math.min(y0+h,(ty+1)*size);y++){
        const from=(y-ty*size)*size
        v.set(t.subarray(from+left-tx*size,from+right-tx*size),(y-y0)*w+left-x0)
      }
    }))
    await Promise.all(jobs)
    if(!sound(v,w))throw Error('Heights could not be read')
    return {v,w,h,k:k/scale,u:at(0,ox)-x0,q:at(0,oy)-y0}
  }
  return cut
}
// An even grid of n by n heights over a square of country, for the view from the air.
export async function patch(projection,{x0,z0,side},n,zoom,get,decode=pixels){
  const {v,w,h,k,u,q}=await reader(projection,get,decode)(zoom,{x0,z0,x1:x0+side,z1:z0+side}),out=new Float32Array(n*n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const a=Math.min(w-1.001,Math.max(0,(x0+side*i/(n-1))*k+u)),b=Math.min(h-1.001,Math.max(0,(z0+side*j/(n-1))*k+q)),c=a|0,d=b|0,s=a-c,t=b-d,m=d*w+c
    out[j*n+i]=(v[m]*(1-s)+v[m+1]*s)*(1-t)+(v[m+w]*(1-s)+v[m+w+1]*s)*t
  }
  return out
}
// `wild`: open country, where the hills are the view: twice as fine out to the horizon.
export async function survey(projection,limit,center,get,decode=pixels,wild=false){
  const step=wild?spread/2:spread
  const cut=reader(projection,get,decode)
  const around=(x0,z0,x1,z1,m)=>({x0:x0-m,z0:z0-m,x1:x1+m,z1:z1+m})
  const [near,wide]=await Promise.all([cut(fine,around(limit.x0,limit.z0,limit.x1,limit.z1,pad)),
    cut(wild?coarse+1:coarse,around(center.x,center.z,center.x,center.z,reach+spread))])
  const n=2*reach/step+1,v=new Float32Array(n*n),x0=center.x-reach,z0=center.z-reach
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)
    v[j*n+i]=wide.v[Math.round((z0+j*step)*wide.k+wide.q)*wide.w+Math.round((x0+i*step)*wide.k+wide.u)]
  return {near,far:{v,n,x0,z0,step}}
}
