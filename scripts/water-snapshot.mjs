// Gather water, streets and terrain for each site in src/water-sites.js into
// maps/water/<id>.json, then optionally rebuild the game. No AI, no keys.
//   node scripts/water-snapshot.mjs                 fetch sites that are missing
//   node scripts/water-snapshot.mjs niagara --refresh   refetch named sites
//   node scripts/water-snapshot.mjs --build         then run scripts/build.mjs
//   node scripts/water-snapshot.mjs --add id "Name" lat lon radius step   one-off place
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {inflateSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {waterSites} from '../src/water-sites.js'
import {waterSnapshot} from '../src/water-sources.js'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const args=process.argv.slice(2),flag=f=>args.includes(f)
let sites=waterSites
if(flag('--add')){
  const [id,name,lat,lon,radius='400',step='2']=args.slice(args.indexOf('--add')+1)
  sites=[{id,name,lat:+lat,lon:+lon,radius:+radius,step:+step}]
}else{
  const named=args.filter(a=>!a.startsWith('--'))
  if(named.length)sites=waterSites.filter(s=>named.includes(s.id))
}
mkdirSync('maps/water',{recursive:true})
// Keep what fromOverpass reads; drop house numbers and everything personal.
const keep=/^(highway|building|name|name:en|height|building:levels|roof:shape|roof:height|oneway|junction|ref|service|tunnel|surface|amenity|shop|office|brand|wikidata|wikipedia|parking)$/

// Global fallback heights (AWS Terrarium tiles) where USGS has none, e.g. Canada.
function png(buf){
  let at=8,w=0,h=0,type=0,idat=[]
  while(at<buf.length){
    const len=buf.readUInt32BE(at),kind=buf.toString('latin1',at+4,at+8),data=buf.subarray(at+8,at+8+len)
    if(kind==='IHDR'){w=data.readUInt32BE(0);h=data.readUInt32BE(4);type=data[9]}
    if(kind==='IDAT')idat.push(data)
    at+=12+len
  }
  const bpp=type===6?4:3,raw=inflateSync(Buffer.concat(idat)),out=Buffer.alloc(w*h*bpp),row=w*bpp
  for(let y=0;y<h;y++){
    const f=raw[y*(row+1)],src=raw.subarray(y*(row+1)+1,(y+1)*(row+1))
    for(let x=0;x<row;x++){
      const a=x>=bpp?out[y*row+x-bpp]:0,b=y?out[(y-1)*row+x]:0,c=x>=bpp&&y?out[(y-1)*row+x-bpp]:0
      const p=a+b-c,pr=Math.abs(p-a)<=Math.abs(p-b)&&Math.abs(p-a)<=Math.abs(p-c)?a:Math.abs(p-b)<=Math.abs(p-c)?b:c
      out[y*row+x]=(src[x]+[0,a,b,(a+b)>>1,pr][f])&255
    }
  }
  return {w,h,bpp,px:out}
}
async function fillGaps(t){
  const gaps=t.dm.filter(v=>v==null).length
  if(!gaps)return
  console.log(' ',gaps,'cells without USGS data, filling from Terrarium')
  const z=15,tiles=new Map()
  const tileXY=(lat,lon)=>{const n=2**z,r=lat*Math.PI/180;return [(lon+180)/360*n,(1-Math.asinh(Math.tan(r))/Math.PI)/2*n]}
  for(let j=0;j<t.h;j++)for(let i=0;i<t.w;i++){
    const k=j*t.w+i
    if(t.dm[k]!=null)continue
    const lat=t.north-(j+.5)/t.h*(t.north-t.south),lon=t.west+(i+.5)/t.w*(t.east-t.west)
    const [fx,fy]=tileXY(lat,lon),key=Math.floor(fx)+'/'+Math.floor(fy)
    if(!tiles.has(key)){
      const res=await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${key}.png`)
      tiles.set(key,res.ok?png(Buffer.from(await res.arrayBuffer())):null)
    }
    const img=tiles.get(key)
    if(!img)continue
    const px=Math.min(img.w-1,Math.floor((fx%1)*img.w)),py=Math.min(img.h-1,Math.floor((fy%1)*img.h)),o=(py*img.w+px)*img.bpp
    t.dm[k]=Math.round((img.px[o]*256+img.px[o+1]+img.px[o+2]/256-32768)*10)
  }
}

for(const site of sites){
  const file=`maps/water/${site.id}.json`
  if(existsSync(file)&&!flag('--refresh')&&!flag('--add')){console.log('have',site.id);continue}
  console.log('fetch',site.id)
  let snap
  try{snap=await waterSnapshot({...site,streets:!site.district,progress:s=>console.log(' ',s)})}
  catch(e){console.log('  skipped:',e.message,'(run again later)');continue}
  if(site.step&&!snap.terrain){console.log('  skipped: no elevation yet (run again later)');continue}
  if(snap.terrain)await fillGaps(snap.terrain)
  if(snap.overpass)for(const e of snap.overpass.elements){
    e.tags=Object.fromEntries(Object.entries(e.tags||{}).filter(([k])=>keep.test(k)))
    delete e.nodes
  }
  writeFileSync(file,JSON.stringify(snap))
  console.log(' ',snap.lines.length,'waterways',snap.areas.length,'areas',snap.points.length,'falls and fountains',
    snap.coast?.length||0,'coastlines',snap.terrain?`${snap.terrain.w}×${snap.terrain.h} heights`:'no heights')
  await new Promise(r=>setTimeout(r,1500))
}
if(flag('--build'))execFileSync(process.execPath,['scripts/build.mjs'],{stdio:'inherit'})
