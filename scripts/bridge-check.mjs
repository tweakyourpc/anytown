// Looks for phantom overpasses in real towns, without a browser.
//   node scripts/bridge-check.mjs [place ...]       SRC=../other/src checks another checkout
// Needs the network once: map tiles are kept in CACHE (default renders/tiles).
//   HILLS=1 uses real ground heights (needs ffmpeg to read the tiles)
// What each bridge crosses is read from the raw tiles here, not from the game's own rules.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {VectorTile} from '@mapbox/vector-tile'
import Pbf from 'pbf'

const places={ames:[42.0308,-93.6319],pittsburgh:[40.4406,-79.9959],brooklyn:[40.7003,-73.9903],dallas:[32.7831,-96.7900],
  portland:[45.5231,-122.6675],asheville:[35.5951,-82.5515],austin:[30.2620,-97.7450],boulder:[40.0150,-105.2795]}
const src=resolve(process.env.SRC||'src'),cache=process.env.CACHE||'renders/tiles',half=1600
mkdirSync(cache,{recursive:true})
const load=f=>import(pathToFileURL(src+'/'+f).href)
const online=globalThis.fetch,tiles=[]
globalThis.fetch=async(url,options)=>{
  url=String(url)
  if(!url.startsWith('https://tiles.openfreemap.org/')&&!(process.env.HILLS&&url.startsWith('https://tiles.mapterhorn.com/')))return new Response('{}',{status:503})
  const file=cache+'/'+createHash('sha1').update(url).digest('hex')
  if(!existsSync(file)){
    const r=await online(url,options)
    if(!r.ok&&r.status!==204)return r
    writeFileSync(file,Buffer.from(await r.arrayBuffer()))
  }
  const body=readFileSync(file),at=/\/14\/(\d+)\/(\d+)\.pbf/.exec(url)
  if(at&&body.length)tiles.push([+at[1],+at[2],body])
  return new Response(body,{status:200})
}
// Stand-ins for the browser's picture decoder.
globalThis.createImageBitmap=async blob=>{
  const input=Buffer.from(await blob.arrayBuffer())
  return {width:512,height:512,data:execFileSync('ffmpeg',['-v','error','-i','-','-f','rawvideo','-pix_fmt','rgba','-'],{input,maxBuffer:4e6})}
}
globalThis.OffscreenCanvas=class{
  getContext(){let image;return {drawImage:i=>{image=i},getImageData:()=>image}}
}
const {deck}=await load('elevation.js'),{prepare}=await load('world.js')
let done
globalThis.postMessage=m=>{if(m.world||m.error)done(m)}
await load('tiles-worker.js')

const cut=(a,b,c,d)=>{
  const ex=b.x-a.x,ez=b.z-a.z,fx=d.x-c.x,fz=d.z-c.z,det=ex*fz-ez*fx
  if(Math.abs(det)<1e-6)return null
  const t=((c.x-a.x)*fz-(c.z-a.z)*fx)/det,u=((c.x-a.x)*ez-(c.z-a.z)*ex)/det
  return t>.02&&t<.98&&u>.02&&u<.98?{x:a.x+t*ex,z:a.z+t*ez}:null
}
const paved=/^(motorway|trunk|primary|secondary|tertiary|minor|service|track|unclassified|residential)$/
for(const id of process.argv.slice(2).length?process.argv.slice(2):Object.keys(places)){
  tiles.length=0
  const [lat,lon]=places[id],wait=new Promise(r=>{done=r})
  globalThis.onmessage({data:{meta:{id,name:id,lat,lon},center:{x:0,z:0},half}})
  const answer=await wait
  if(answer.error){console.log(id,answer.error);process.exitCode=1;continue}
  const began=performance.now(),world=prepare(structuredClone(answer.world)),took=Math.round(performance.now()-began),{scale,ox,oy}=world.projection,edges=[]
  for(const [x,y,body] of new Map(tiles.map(t=>[t[0]+','+t[1],t])).values()){
    const layer=new VectorTile(new Pbf(new Uint8Array(body))).layers.transportation
    for(let i=0;i<(layer?.length||0);i++){
      const f=layer.feature(i),t=f.properties,rail=(t.class==='rail'||t.class==='transit')&&t.brunnel!=='tunnel'
      if(!rail&&!(paved.test(t.class)&&t.brunnel!=='tunnel'))continue
      const level=Number(t.layer)||(t.brunnel==='bridge'?1:0)
      for(const part of f.loadGeometry()){
        const p=part.map(p=>({x:(x+p.x/f.extent-ox)*scale,z:(y+p.y/f.extent-oy)*scale}))
        for(let k=1;k<p.length;k++)if([p[k-1],p[k]].every(q=>q.x>=0-half&&q.x<half&&q.z>=-half&&q.z<half))
          edges.push({a:p[k-1],b:p[k],level,rail,bridge:t.brunnel==='bridge'})
      }
    }
  }
  const crossings=[]
  for(const b of edges)if(b.bridge&&!b.rail)for(const o of edges)if(o.level<b.level){
    const p=cut(b.a,b.b,o.a,o.b)
    if(p)crossings.push({p,b,o})
  }
  // The game's height for the road that runs through p along the edge.
  const heightAt=(p,edge)=>{
    const yaw=Math.atan2(edge.b.x-edge.a.x,edge.b.z-edge.a.z)
    let best=null
    for(const s of world.streets.near(p,3)){
      const l=s.len*s.len,t=((p.x-s.a.x)*(s.b.x-s.a.x)+(p.z-s.a.z)*(s.b.z-s.a.z))/l
      if(t<0||t>1||Math.abs(Math.sin(s.yaw-yaw))>.12)continue
      const d=Math.hypot(s.a.x+t*(s.b.x-s.a.x)-p.x,s.a.z+t*(s.b.z-s.a.z)-p.z)
      if(d<1.2&&(!best||d<best.d))best={d,s,y:deck(s,t)+(world.relief?.(s.a.x+t*(s.b.x-s.a.x),s.a.z+t*(s.b.z-s.a.z))||0)}
    }
    return best
  }
  let clear=0,low=0,joined=0
  const tight=[],good=[]
  for(const {p,b,o} of crossings){
    const upper=heightAt(p,b),lower=o.rail?{y:world.relief?.(p.x,p.z)||0}:heightAt(p,o)
    // Lines that meet just beside the crossing share a road here, so nothing passes under.
    if(!upper||!lower||upper.s===lower.s||lower.s&&[upper.s.a,upper.s.b].some(n=>n===lower.s.a||n===lower.s.b)){joined++;continue}
    const top=upper.y,under=lower.y
    if(top-under>=4.2){clear++;good.push([Math.round(p.x),Math.round(p.z),o.rail?'rail':'road'])}else{low++;tight.push([Math.round(p.x),Math.round(p.z),+(top-under).toFixed(1),o.rail?'rail':'road',+top.toFixed(1),+under.toFixed(1),b.level,o.level,!!o.bridge])}
  }
  // Raised road with nothing crossing under it within 180 m of its bridge is a phantom.
  const over=crossings.map(c=>c.p),far=p=>!over.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<180)
  const land=(s,t)=>world.relief?.(s.a.x+t*(s.b.x-s.a.x),s.a.z+t*(s.b.z-s.a.z))||0
  // Height of the road itself, for its slope: the ground below may do anything.
  const top=(s,t)=>deck(s,t)+land(s,t)
  let raised=0,phantom=0,steps=0,slope=0
  const gaps=[],humps=[]
  for(const s of world.segments){
    const mid={x:(s.a.x+s.b.x)/2,z:(s.a.z+s.b.z)/2},y=deck(s,.5)
    if(s.graded)for(let i=0;i<8&&s.len>1;i++)slope=Math.max(slope,Math.abs(top(s,(i+1)/8)-top(s,i/8))/s.len*8)
    if(y>2){raised+=s.len;if(far(mid)){phantom+=s.len;humps.push([Math.round(mid.x),Math.round(mid.z),+y.toFixed(1),s.name||s.kind,!!s.bridge,Math.round(s.len)])}}
  }
  for(const n of world.nodes.values()){
    const h=n.links.map(e=>deck(e.seg,e.seg.a===n?0:1)),gap=Math.max(...h)-Math.min(...h)
    if(gap>.5){steps++;gaps.push([Math.round(n.x),Math.round(n.z),+gap.toFixed(1),[...new Set(n.links.map(e=>e.seg.name||e.seg.kind))].join(' / ')])}
  }
  let lost=0
  for(const s of world.segments)for(const t of [.1,.5,.9])if(deck(s,t)<-.6)lost++
  console.log(JSON.stringify({id,realHills:!!world.field,buried:lost,streetGrade:Math.round(Math.max(...world.segments.filter(s=>s.len>20).map(s=>Math.abs(land(s,0)+deck(s,0)-land(s,1)-deck(s,1))/s.len))*100)+'%',bridges:world.segments.filter(s=>s.bridge).length,brokenJunctions:steps,raisedKm:+(raised/1000).toFixed(2),raisedWithNothingUnderKm:+(phantom/1000).toFixed(2),realCrossingsClear:clear,realCrossingsLow:low,roadsThatJoin:joined,ms:took,highest:+Math.max(...world.segments.map(s=>Math.max(deck(s,0),deck(s,.5),deck(s,1)))).toFixed(1),steepest:Math.round(slope*100)+'%'}))
  const ramps=world.segments.filter(s=>s.graded).map(s=>[+(Math.max(...[...Array(8).keys()].map(i=>Math.abs(top(s,(i+1)/8)-top(s,i/8))))/s.len*800).toFixed(0),(lat-(s.a.z+s.b.z)/2/111320).toFixed(5)+', '+(lon+(s.a.x+s.b.x)/2/111320/Math.cos(lat*Math.PI/180)).toFixed(5),s.name||s.kind,Math.round(s.len),s.bridge?'bridge':'ramp']).filter(r=>r[3]>5).sort((a,b)=>b[0]-a[0]).slice(0,5)
  if(process.env.LIST)console.log(JSON.stringify({ramps,gaps:gaps.sort((a,b)=>b[2]-a[2]).slice(0,+process.env.LIST),humps:humps.slice(0,+process.env.LIST),tight:tight.slice(0,+process.env.LIST),clear:good.slice(0,+process.env.LIST)}))
}
process.exit()
