// Counts what kinds of places and buildings American towns have, from the same map tiles the game reads.
//   node scripts/places-tally.mjs [--out counts.json] [--write]     --write renews docs/places.md, the table of names and kinds
// 60 places: big cities, county seats, suburbs and small towns in every region. Four tiles of 2 km around each center.
import {VectorTile} from '@mapbox/vector-tile'
import Pbf from 'pbf'
import {existsSync,writeFileSync} from 'node:fs'
import {isOutdoors,kindOf,kinds as table} from '../src/kinds.js'

const towns=`city|New York|40.713,-74.004;city|Brooklyn|40.692,-73.987;city|Philadelphia|39.952,-75.164;city|Boston|42.358,-71.060;city|Chicago|41.882,-87.630;city|Atlanta|33.750,-84.390;city|Houston|29.760,-95.368;city|Dallas|32.779,-96.800;city|Phoenix|33.448,-112.076;city|Los Angeles|34.054,-118.244;city|San Francisco|37.779,-122.418;city|Seattle|47.603,-122.331;city|Denver|39.739,-104.990;city|Minneapolis|44.977,-93.266;city|Miami|25.775,-80.195;city|New Orleans|29.955,-90.075
seat|Sarasota FL|27.336,-82.538;seat|Bradenton FL|27.497,-82.573;seat|Savannah GA|32.079,-81.091;seat|Asheville NC|35.595,-82.551;seat|Greenville SC|34.850,-82.399;seat|Knoxville TN|35.961,-83.918;seat|Lexington KY|38.048,-84.497;seat|Dayton OH|39.759,-84.191;seat|Fort Wayne IN|41.079,-85.139;seat|Grand Rapids MI|42.965,-85.671;seat|Madison WI|43.073,-89.383;seat|Des Moines IA|41.587,-93.621;seat|Omaha NE|41.257,-95.937;seat|Wichita KS|37.687,-97.336;seat|Tulsa OK|36.151,-95.990;seat|Little Rock AR|34.746,-92.279;seat|Boise ID|43.616,-116.202;seat|Spokane WA|47.659,-117.425;seat|Santa Fe NM|35.687,-105.938;seat|Tucson AZ|32.222,-110.971;seat|Fresno CA|36.735,-119.787;seat|Burlington VT|44.477,-73.212;seat|Portland ME|43.658,-70.257;seat|Albany NY|42.651,-73.755;seat|Richmond VA|37.540,-77.434;seat|Billings MT|45.783,-108.505
suburb|Levittown NY|40.724,-73.514;suburb|Naperville IL|41.772,-88.148;suburb|Plano TX|33.020,-96.699;suburb|Mesa AZ|33.415,-111.831;suburb|Overland Park KS|38.982,-94.671;suburb|Bellevue WA|47.610,-122.201;suburb|Marietta GA|33.953,-84.550;suburb|Cary NC|35.788,-78.781
small|Mount Pleasant IA|40.964,-91.553;small|Galena IL|42.417,-90.429;small|Marfa TX|30.309,-104.021;small|Oxford MS|34.366,-89.519;small|Bardstown KY|37.809,-85.467;small|Gettysburg PA|39.831,-77.231;small|Durango CO|37.275,-107.880;small|Astoria OR|46.188,-123.831;small|Hannibal MO|39.708,-91.358;small|Red Cloud NE|40.089,-98.519;small|Venice FL|27.100,-82.443;small|Staunton VA|38.149,-79.072;small|Tipton IA|41.770,-91.128`
  .split(/[;\n]/).map(s=>{const [size,name,at]=s.split('|'),[lat,lon]=at.split(',').map(Number);return {size,name,lat,lon}})
const template=(await (await fetch('https://tiles.openfreemap.org/planet')).json()).tiles[0]
const jobs=[]
for(const t of towns){
  const x=(t.lon+180)/360*16384,y=(1-Math.asinh(Math.tan(t.lat*Math.PI/180))/Math.PI)*8192
  for(const i of [Math.round(x)-1,Math.round(x)])for(const j of [Math.round(y)-1,Math.round(y)])jobs.push({t,i,j})
}
const kinds={},failed=[],seen=new Set();let places=0,named=0
async function work(){
  for(let job;job=jobs.shift();){
    const {t,i,j}=job
    try{
      const res=await fetch(template.replace('{z}',14).replace('{x}',i).replace('{y}',j),{signal:AbortSignal.timeout(15000)})
      if(!res.ok)throw Error(res.status)
      const layer=new VectorTile(new Pbf(new Uint8Array(await res.arrayBuffer()))).layers.poi
      for(let n=0;n<(layer?.length||0);n++){
        const f=layer.feature(n),p=f.properties,at=f.loadGeometry()[0][0]
        // Tiles overlap at their edges.
        if(at.x<0||at.y<0||at.x>=f.extent||at.y>=f.extent)continue
        const id=(p.name||'')+t.name+Math.round(at.x/8)+','+Math.round(at.y/8)+i+','+j
        if(seen.has(id))continue
        seen.add(id);places++
        const key=p.class+'/'+(p.subclass||p.class),k=kinds[key]??={n:0,named:0,towns:new Set(),sizes:{},names:new Map()}
        k.n++;k.towns.add(t.name);k.sizes[t.size]=(k.sizes[t.size]||0)+1
        if(p.name){named++;k.named++;k.names.set(p.name,(k.names.get(p.name)||0)+1)}
      }
    }catch(e){if((job.tries=(job.tries||0)+1)<3)jobs.push(job);else failed.push(t.name+' '+e.message)}
  }
}
await Promise.all(Array.from({length:6},work))
const out={source:'OpenStreetMap contributors (ODbL), tiles by OpenFreeMap '+template.match(/planet\/([^/]+)/)[1],towns:towns.length,places,named,failed,
  kinds:Object.entries(kinds).map(([kind,k])=>({kind,n:k.n,named:k.named,towns:k.towns.size,sizes:k.sizes,names:[...k.names].sort((a,b)=>b[1]-a[1]).slice(0,40)})).sort((a,b)=>b.n-a.n)}
const file=process.argv[process.argv.indexOf('--out')+1]
if(process.argv.includes('--out'))writeFileSync(file,JSON.stringify(out))
console.log(out.source,'|',out.towns,'towns |',places,'places,',named,'with a name |',Object.keys(kinds).length,'kinds | failed',failed.length)
for(const k of out.kinds.slice(0,95))console.log(String(k.n).padStart(6),String(k.named).padStart(6),String(k.towns).padStart(3),k.kind.padEnd(36),k.names.slice(0,4).map(x=>x[0]).join(' · ').slice(0,90))

// The table: every kind with its count, its look and its street object, then the most common names.
const sums=Object.fromEntries(Object.keys(table).map(k=>[k,{n:0,names:new Map()}])),every=new Map(),open=[]
for(const k of out.kinds){
  const trade=k.kind.split('/')[1]
  if(!kindOf('',trade)&&!isOutdoors(trade)&&k.n>9)open.push(trade+' '+k.n)
  let left=k.named
  for(const [name,n] of k.names){
    const kind=kindOf(name,trade)?.key;left-=n
    if(!kind)continue
    sums[kind].n+=n;sums[kind].names.set(name,(sums[kind].names.get(name)||0)+n)
    if(n>1){const o=every.get(name)||{n:0,kind};o.n+=n;every.set(name,o)}
  }
  const rest=kindOf('',trade)?.key
  if(rest)sums[rest].n+=left
}
if(process.argv.includes('--write')){
  const rows=Object.entries(sums).sort((a,b)=>b[1].n-a[1].n),cell=s=>String(s).replace(/\|/g,'/')
  const done=(k,where='part')=>(table[k][where]||'').split(' ').filter(p=>existsSync('scripts/shapes/jobs/'+p+'.md')).map(p=>p+(existsSync('src/engine/shapes/'+p+'.js')?' (done)':' (waiting)')).join(', ')
  writeFileSync('docs/places.md',`# Kinds of places

Counted in ${out.towns} American places on the map: big cities, county seats, suburbs and small towns, about 25 square kilometers each. ${out.source}.
\`src/kinds.js\` holds the rules. \`node scripts/places-tally.mjs --write\` renews this page.

| Kind | Named places | Look | Window | Outdoors, on the street | Indoors, behind the glass | Examples |
|---|---:|---|---|---|---|---|
${rows.map(([k,s])=>`| ${table[k].title} | ${s.n} | ${table[k].look} | ${table[k].look==='shop'||table[k].look==='bank'?table[k].window:''} | ${done(k)} | ${done(k,'inside')} | ${cell([...s.names].sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]).join(', '))} |`).join('\n')}

Not classified, so drawn from the building survey instead: ${open.join(', ')}.

## Most common names

| Name | Found | Kind |
|---|---:|---|
${[...every].sort((a,b)=>b[1].n-a[1].n).slice(0,220).map(([name,o])=>`| ${cell(name)} | ${o.n} | ${table[o.kind].title} |`).join('\n')}
`)
}
