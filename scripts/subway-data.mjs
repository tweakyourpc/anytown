// Builds maps/nyc-subway.json from the MTA's open data.
//   node scripts/subway-data.mjs DIR
// DIR holds stations.json and entrances.json from data.ny.gov (39hk-dx4f and
// i9wp-a4ja) and the unzipped subway GTFS feed in g/. Only underground stations
// are kept: the game has no elevated structures yet, so trains pass those stops.
import {createReadStream,readFileSync,writeFileSync} from 'node:fs'
import {createInterface} from 'node:readline'

const dir=process.argv[2]
if(!dir)throw Error('Give the folder with the MTA files.')
function split(line){
  const out=[];let cell='',quoted=false
  for(const ch of line){
    if(ch==='"')quoted=!quoted
    else if(ch===','&&!quoted){out.push(cell);cell=''}
    else cell+=ch
  }
  return [...out,cell]
}
async function rows(name,use){
  let head
  for await(const line of createInterface({input:createReadStream(dir+'/g/'+name)})){
    if(!line)continue
    const cells=split(line.replace(/\r$/,''))
    if(!head){head=cells;continue}
    use(Object.fromEntries(head.map((k,i)=>[k,cells[i]])))
  }
}
const stops=JSON.parse(readFileSync(dir+'/stations.json')),entrances=JSON.parse(readFileSync(dir+'/entrances.json'))
const stopOf=new Map(stops.map(s=>[s.gtfs_stop_id,s])),under=id=>stopOf.get(id)?.structure==='Subway'
const skip=new Set(['6X','7X','FX','Z','SI','H'])
const routes=new Map(),trips=new Map(),shapes=new Map(),sequence=new Map()
await rows('routes.txt',r=>{if(!skip.has(r.route_id))routes.set(r.route_id,{label:r.route_short_name,colour:'#'+r.route_color.toLowerCase(),ink:'#'+r.route_text_color.toLowerCase()})})
await rows('trips.txt',t=>{if(t.direction_id==='1'&&/^weekday/i.test(t.service_id)&&routes.has(t.route_id))trips.set(t.trip_id,t)})
await rows('stop_times.txt',s=>{
  if(!trips.has(s.trip_id))return
  if(!sequence.has(s.trip_id))sequence.set(s.trip_id,[])
  sequence.get(s.trip_id).push([+s.stop_sequence,s.stop_id.slice(0,-1),+s.departure_time.slice(0,2)])
})
// The stops a route makes on a weekday in the middle of the day.
const daytime=new Map()
for(const [id,list] of sequence){
  list.sort((a,b)=>a[0]-b[0])
  if(list[0][2]<9||list[0][2]>15)continue
  const {route_id,shape_id}=trips.get(id),key=list.map(x=>x[1]).join()
  if(!daytime.has(route_id))daytime.set(route_id,new Map())
  const known=daytime.get(route_id)
  if(!known.has(key))known.set(key,{stops:list.map(x=>x[1]),shape:shape_id,trips:0})
  known.get(key).trips++
}
const chosen=new Map([...daytime].map(([id,known])=>[id,[...known.values()].sort((a,b)=>b.trips-a.trips)[0]]))
const wanted=new Set([...chosen.values()].map(p=>p.shape))
await rows('shapes.txt',p=>{
  if(!wanted.has(p.shape_id))return
  if(!shapes.has(p.shape_id))shapes.set(p.shape_id,[])
  shapes.get(p.shape_id).push([+p.shape_pt_lat,+p.shape_pt_lon])
})

const k=Math.cos(40.72*Math.PI/180)*111320,m=([lat,lon])=>[lon*k,lat*110950]
function foot(p,a,b){
  const [px,py]=m(p),[ax,ay]=m(a),[bx,by]=m(b),l=(bx-ax)**2+(by-ay)**2
  const t=l?Math.max(0,Math.min(1,((px-ax)*(bx-ax)+(py-ay)*(by-ay))/l)):0
  return {d:Math.hypot(ax+(bx-ax)*t-px,ay+(by-ay)*t-py),t,at:[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]}
}
function thin(line,limit=3){
  if(line.length<3)return line
  let far=0,index=0
  for(let i=1;i<line.length-1;i++){const {d}=foot(line[i],line[0],line.at(-1));if(d>far){far=d;index=i}}
  return far<limit?[line[0],line.at(-1)]:[...thin(line.slice(0,index+1),limit).slice(0,-1),...thin(line.slice(index),limit)]
}
const pack=line=>{let a=0,b=0;return line.flatMap(([lat,lon])=>{const y=Math.round(lat*1e5),x=Math.round(lon*1e5),out=[y-a,x-b];a=y;b=x;return out})}

const paths=[],pathOf=new Map(),lines=[],used=new Set()
for(const [id,{stops:list,shape}] of [...chosen].sort((a,b)=>a[0]<b[0]?-1:1)){
  const track=shapes.get(shape),route=routes.get(id)
  // Where each stop sits along the drawn track, always moving forward.
  let from=0
  const place=list.map(stop=>{
    const s=stopOf.get(stop),p=[+s.gtfs_latitude,+s.gtfs_longitude]
    let best={d:Infinity}
    for(let i=from;i<track.length-1;i++){
      const hit=foot(p,track[i],track[i+1])
      if(hit.d<best.d)best={...hit,i}
      if(best.d<40&&hit.d>900)break
    }
    from=best.i
    return best
  })
  // Runs of underground stops. Up to three elevated ones in a row are passed.
  const runs=[]
  let run=[]
  for(let i=0;i<list.length;i++){
    if(!under(list[i]))continue
    if(run.length&&i-run.at(-1)>4){runs.push(run);run=[]}
    run.push(i)
  }
  runs.push(run)
  for(const r of runs.filter(x=>x.length>1)){
    const segments=[]
    for(let j=1;j<r.length;j++){
      const a=place[r[j-1]],b=place[r[j]],key=list[r[j-1]]+'>'+list[r[j]]
      if(!pathOf.has(key)){
        pathOf.set(key,paths.length)
        paths.push(pack(thin([a.at,...track.slice(a.i+1,b.i+1),b.at])))
      }
      segments.push(pathOf.get(key))
    }
    const keys=r.map(i=>stopOf.get(list[i]).complex_id)
    if(new Set(keys).size!==keys.length)throw Error(id+' calls twice at one station')
    keys.forEach(x=>used.add(x))
    lines.push({name:route.label+(route.label==='S'?' shuttle':' train'),colour:route.colour,ink:route.ink,
      ends:[stopOf.get(list[0]).stop_name,stopOf.get(list.at(-1)).stop_name],stations:keys,segments})
  }
}
const five=v=>Math.round(+v*1e5)
const stations=[...used].map(id=>{
  const parts=stops.filter(s=>s.complex_id===id&&under(s.gtfs_stop_id)),ids=new Set(parts.map(s=>s.gtfs_stop_id))
  const open=entrances.filter(e=>e.complex_id===id&&e.entry_allowed==='YES')
  const own=open.filter(e=>ids.has(e.gtfs_stop_id)),pick=own.length?own:open
  const stairs=pick.filter(e=>/^Stair/.test(e.entrance_type)),at=(stairs.length?stairs:pick)
  // The busiest name for a complex is the one most of its parts share.
  const count=new Map();for(const s of parts)count.set(s.stop_name,(count.get(s.stop_name)||0)+s.daytime_routes.split(' ').length)
  const name=[...count].sort((a,b)=>b[1]-a[1])[0][0]
  const middle=key=>parts.reduce((t,s)=>t+ +s[key],0)/parts.length
  return {id,name,at:[five(middle('gtfs_latitude')),five(middle('gtfs_longitude'))],
    entrances:at.flatMap(e=>[five(e.entrance_latitude),five(e.entrance_longitude)])}
})
const out={source:'Metropolitan Transportation Authority open data: subway GTFS (fall 2026), Subway Stations and Subway Entrances and Exits, data.ny.gov',lines,stations,paths}
writeFileSync('maps/nyc-subway.json',JSON.stringify(out))
console.log(lines.length+' lines, '+stations.length+' stations, '+paths.length+' track sections, '+stations.reduce((s,x)=>s+x.entrances.length/2,0)+' entrances, '+JSON.stringify(out).length+' bytes')
for(const l of lines)console.log(l.name,l.stations.length,l.ends.join(' > '),stations.find(s=>s.id===l.stations[0]).name,'...',stations.find(s=>s.id===l.stations.at(-1)).name)
