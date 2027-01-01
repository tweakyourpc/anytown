// Paints a square of country the way it looks from the air, from map tiles, and a
// second picture of its lights at night. Runs in the map worker.
const ground='#66744a'
const covers={wood:'#3f5a36',forest:'#3f5a36',grass:'#74844f',farmland:'#8f8c58',wetland:'#56694a',sand:'#cdbb8d',ice:'#e9eff2',rock:'#8b8378'}
const uses={residential:'#87867a',suburb:'#85857a',quarter:'#8a887d',neighbourhood:'#87867a',industrial:'#9a968c',commercial:'#98948b',retail:'#9b968c',railway:'#847d74',quarry:'#a89c86',
  cemetery:'#71824f',university:'#8c8b78',college:'#8c8b78',school:'#8c8b78',hospital:'#96938a',stadium:'#7d8a5a',pitch:'#6f8a4c',track:'#a67c5b',zoo:'#6c7d4b',military:'#7d7c5f'}
const water='#1f4d63'
const roads={motorway:[26,'#a7a59d',1],trunk:[20,'#a19f97',.8],primary:[15,'#99978e',.62],secondary:[12,'#93918a',.42],tertiary:[9,'#8d8b84',.3],minor:[7,'#8a8982',.2]}
const size=2048,dark=1024
const canvas=n=>new globalThis.OffscreenCanvas(n,n)

// The Golden Gate Bridge stands above its map. Its road is not painted on the waves.
const strait=[[37.8112,-122.47756],[37.8283,-122.47956]]
export function picture(tiles,{x0,z0,side},zoom,at,soil=ground){
  const day=canvas(size),night=canvas(dark),c=day.getContext('2d'),l=night.getContext('2d'),k=size/side,m=dark/side
  c.fillStyle=soil;c.fillRect(0,0,size,size)
  l.fillStyle='#000';l.fillRect(0,0,dark,dark)
  // Each tile paints inside its own square; what tiles share would else be painted twice.
  function each(id,fn){
    for(const t of tiles){
      const layer=t.layers[id]
      if(!layer)continue
      const s=t.side*k/layer.extent,x=(t.x-x0)*k,z=(t.z-z0)*k
      c.save();c.beginPath();c.rect(Math.floor(x),Math.floor(z),Math.ceil(t.side*k)+1,Math.ceil(t.side*k)+1);c.clip()
      for(let i=0;i<layer.length;i++){
        const f=layer.feature(i)
        fn(f.properties,()=>{
          const path=new globalThis.Path2D(),seen=new globalThis.Path2D(),day=[],night=[]
          for(const part of f.loadGeometry()){
            const d=[],e=[]
            part.forEach((p,n)=>{
              const u=x+p.x*s,v=z+p.y*s
              path[n?'lineTo':'moveTo'](u,v);seen[n?'lineTo':'moveTo'](u*m/k,v*m/k)
              d.push([u,v]);e.push([u*m/k,v*m/k])
            })
            day.push(d);night.push(e)
          }
          return {path,seen,day,night}
        },f.type)
      }
      c.restore()
    }
  }
  each('landcover',(t,shape)=>{const color=t.class==='grass'?soil:covers[t.class];if(color){c.fillStyle=color;c.fill(shape().path,'evenodd')}})
  each('landuse',(t,shape,type)=>{
    const color=uses[t.class]
    if(!color||type!==3)return
    const {path,seen}=shape()
    c.globalAlpha=.72;c.fillStyle=color;c.fill(path,'evenodd');c.globalAlpha=1
    if(/resid|suburb|quarter|neighb|indus|commer|retail/.test(t.class)){l.fillStyle=/resid|suburb|quarter|neighb/.test(t.class)?'rgba(255,178,92,.06)':'rgba(255,214,160,.11)';l.fill(seen,'evenodd')}
  })
  each('water',(t,shape)=>{const {path,seen}=shape();c.fillStyle=water;c.fill(path,'evenodd');l.fillStyle='#000';l.fill(seen,'evenodd')})
  c.lineCap=c.lineJoin=l.lineCap=l.lineJoin='round'
  each('waterway',(t,shape,type)=>{if(type===2&&t.class==='river'){c.strokeStyle=water;c.lineWidth=Math.max(1.1,30*k);c.stroke(shape().path)}})
  // Far out only the great roads can be told from the land.
  const least=zoom<8?.55:.9
  each('transportation',(t,shape,type)=>{
    const road=roads[t.class]
    if(!road||type!==2||t.brunnel==='tunnel'||zoom<8&&!/motorway|trunk/.test(t.class))return
    const {path,seen}=shape(),w=road[0]*k
    c.globalAlpha=Math.min(1,.35+w);c.strokeStyle=road[1];c.lineWidth=Math.max(least,w);c.stroke(path);c.globalAlpha=1
    for(const [wide,a] of [[5,.07],[1.1,.55]]){l.strokeStyle=`rgba(255,${t.class==='motorway'?214:188},${t.class==='motorway'?150:104},${a*road[2]})`;l.lineWidth=wide;l.stroke(seen)}
  })
  // Runways, taxiways and aprons were in the tiles all along, at every zoom from 10 up;
  // nothing drew them. Runway and taxiway arrive as centre lines, so the widths are the
  // usual built widths (45 m and 23 m), not measured ones.
  if(zoom>=10){
    each('aeroway',(t,shape,type)=>{
      if(type===3&&t.class==='apron'){const {path}=shape();c.globalAlpha=.85;c.fillStyle='#8b8b86';c.fill(path,'evenodd');c.globalAlpha=1;return}
      if(type!==2||!/runway|taxiway/.test(t.class))return
      const runway=t.class==='runway',width=runway?45:23,{path,seen,night}=shape()
      c.strokeStyle=runway?'#a9a69f':'#a3a098';c.lineWidth=Math.max(least,width*k);c.stroke(path)
      // At night the runway glows along its length, with a lamp every 60 m on each edge
      // (blue on taxiways, warm white on runways). From this height they merge to a ribbon.
      l.strokeStyle=runway?'rgba(255,196,120,.20)':'rgba(90,140,255,.16)';l.lineWidth=Math.max(1,width*m);l.stroke(seen)
      l.fillStyle=runway?'rgba(255,214,150,.85)':'rgba(120,165,255,.8)'
      for(const part of night)for(let i=1;i<part.length;i++){
        const [ax,az]=part[i-1],[bx,bz]=part[i],len=Math.hypot(bx-ax,bz-az),step=60*m
        if(!len)continue
        const ux=(bx-ax)/len,uz=(bz-az)/len,off=width/2*m
        for(let d=step/2;d<len;d+=step)for(const side of[-1,1]){
          l.beginPath();l.arc(ax+ux*d-uz*off*side,az+uz*d+ux*off*side,Math.max(.7,1.6*m),0,7);l.fill()
        }
      }
    })
  }
  if(zoom>10&&at){
    const [a,b]=strait.map(at)
    c.beginPath();c.moveTo((a.x-x0)*k,(a.z-z0)*k);c.lineTo((b.x-x0)*k,(b.z-z0)*k);c.lineCap='butt';c.strokeStyle=water;c.lineWidth=80*k;c.stroke()
  }
  return {paint:day.transferToImageBitmap(),lights:night.transferToImageBitmap()}
}
