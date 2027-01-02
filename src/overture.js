// Real building shapes from Overture Maps, one map tile at a time, out of the single
// large file (PMTiles) published with each monthly release. Only byte ranges are read.
import {VectorTile} from '@mapbox/vector-tile'
import Pbf from 'pbf'
import {Grid,bounds,clamp,inside,project} from './math.js'

const bucket='https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/',zoom=14
async function gunzip(bytes){
  if(bytes[0]!==31||bytes[1]!==139)return bytes
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}
// Tiles are numbered along a Hilbert curve, after all tiles of the coarser zooms.
export function tileId(z,x,y){
  let id=(4**z-1)/3
  for(let s=2**(z-1);s>=1;s/=2){
    const rx=x&s?1:0,ry=y&s?1:0
    id+=s*s*(3*rx^ry)
    if(!ry){
      if(rx){x=s-1-(x&(s-1));y=s-1-(y&(s-1))}
      ;[x,y]=[y,x]
    }
  }
  return id
}
export function directory(bytes){
  let at=0
  const next=()=>{let v=0,f=1,b;do{b=bytes[at++];v+=(b&127)*f;f*=128}while(b>127);return v}
  const n=next(),out=Array.from({length:n},()=>({}))
  let id=0
  for(const e of out)e.id=id+=next()
  for(const e of out)e.run=next()
  for(const e of out)e.length=next()
  out.forEach((e,i)=>{const v=next();e.offset=v?v-1:out[i-1].offset+out[i-1].length})
  return out
}
// The entry holding a tile, or the smaller directory to look in next (run 0).
export function lookup(entries,id){
  let lo=0,hi=entries.length-1
  while(lo<=hi){
    const mid=(lo+hi)>>1
    if(entries[mid].id<=id)lo=mid+1;else hi=mid-1
  }
  const e=entries[hi]
  return e&&(!e.run||id<e.id+e.run)?e:null
}
const number=(view,at)=>Number(view.getBigUint64(at,true))
// `get(key, url, from, length)` answers with bytes, from its cache when it can.
export class Overture{
  constructor(get,list){this.get=get;this.list=list;this.kept=new Map()}
  async open(){
    const releases=[...(await this.list(bucket+'?list-type=2&prefix=tiles/&delimiter=/')).matchAll(/<Prefix>tiles\/([\d.-]+)\/<\/Prefix>/g)].map(m=>m[1]).sort()
    if(!releases.length)throw Error('No building release found.')
    this.release=releases.at(-1)
    this.url=bucket+'tiles/'+this.release+'/buildings.pmtiles'
    const head=new Uint8Array(await this.range(0,16384)),view=new DataView(head.buffer,head.byteOffset)
    if(new TextDecoder().decode(head.subarray(0,7))!=='PMTiles'||head[7]!==3)throw Error('Unknown building file.')
    this.leaves=number(view,40);this.tiles=number(view,56)
    const root=number(view,8)
    this.root=directory(await gunzip(head.subarray(root,root+number(view,16))))
  }
  range(from,length){return this.get('overture/'+this.release+'/'+from,this.url,from,length)}
  leaf(e){
    if(!this.kept.has(e.offset)){
      if(this.kept.size>40)this.kept.delete(this.kept.keys().next().value)
      this.kept.set(e.offset,(async()=>directory(await gunzip(new Uint8Array(await this.range(this.leaves+e.offset,e.length)))))())
      this.kept.get(e.offset).catch(()=>this.kept.delete(e.offset))
    }
    return this.kept.get(e.offset)
  }
  // One failed start should not stop every later district.
  ready(){return this.opening??=this.open().catch(e=>{this.opening=null;throw e})}
  async tile(x,y){
    await this.ready()
    const id=tileId(zoom,x,y)
    let entry=lookup(this.root,id)
    for(let deep=0;entry&&!entry.run&&deep<3;deep++)entry=lookup(await this.leaf(entry),id)
    return entry?.run?gunzip(new Uint8Array(await this.range(this.tiles+entry.offset,entry.length))):null
  }
}
const ringArea=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a.x*b.y-b.x*a.y}return s/2}
// Footprints of one tile in the game's metres. `place` turns a tile fraction into a point.
export function footprints(bytes,place,tile){
  const layer=new VectorTile(new Pbf(bytes)).layers.building,out=[]
  for(let i=0;i<(layer?.length||0);i++){
    const feature=layer.feature(i),t=feature.properties
    if(t.is_underground||t.min_height>0)continue
    for(const ring of feature.loadGeometry()){
      if(ring.length<4||ring.length>513||ringArea(ring)<=0)continue // holes run the other way
      const points=ring.slice(0,-1).map(p=>place(p.x/feature.extent,p.y/feature.extent)),box=bounds(points)
      if(box.x<tile.x0||box.x>=tile.x1||box.z<tile.z0||box.z>=tile.z1)continue
      const width=box.x1-box.x0,depth=box.z1-box.z0
      if(Math.min(width,depth)<2.4||Math.max(width,depth)>540)continue
      const known=+t.height||(+t.num_floors?+t.num_floors*3+.5:0)
      out.push({points,box,known,height:clamp(known||6,2,400)})
    }
  }
  return out
}
const share=(a,b)=>{
  const w=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),h=Math.min(a.z1,b.z1)-Math.max(a.z0,b.z0)
  if(w<=0||h<=0)return 0
  const size=c=>(c.x1-c.x0)*(c.z1-c.z0)
  return w*h/(size(a)+size(b)-w*h)
}
// Adds the buildings the street map lacks. Outlines traced by machine from the air
// can lie across a street, and those are left out.
export function merge(world,found){
  const here=new Grid(40),streets=new Grid(40)
  for(const b of world.buildings){const box=bounds(b.points);here.add({b,box},box)}
  for(const r of world.roads)if(!/^(service|track|motorway|ramp)$/.test(r.kind)&&!r.bridge)
    for(let i=1;i<r.points.length;i++){const s={a:r.points[i-1],b:r.points[i]};streets.add(s,bounds([s.a,s.b]))}
  let added=0
  for(const f of found){
    const twin=[...here.near(f.box,20)].find(o=>share(f.box,o.box)>.45||inside(f.box,o.b.points)||inside(o.box,f.points))
    if(twin){
      if(twin.b.plain&&f.known){twin.b.height=f.height;if(f.height>7){twin.b.kind=0;twin.b.rise=0}}
      continue
    }
    const wide=Math.max(f.box.x1-f.box.x0,f.box.z1-f.box.z0)/2
    if([...streets.near(f.box,wide)].some(s=>inside(project(f.box,s.a,s.b),f.points)))continue
    // Nobody lives inside an airport's boundary: small buildings there are sheds and booths, with flat roofs.
    const house=f.height<=7&&(f.box.x1-f.box.x0)*(f.box.z1-f.box.z0)<(f.known?290:420)&&!world.aerodromes?.some(r=>inside(f.box,r))
    const b={points:f.points,height:f.height,kind:house?1:0,rise:house?1.37:0,name:''}
    world.buildings.push(b);here.add({b,box:f.box},f.box);added++
  }
  return added
}
