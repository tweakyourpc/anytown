// Offline compiler. Keep raw GIS responses out of the game and source tree.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {bounds,Grid,inside,project} from '../src/math.js'

const cache=process.argv[2]
if(!cache)throw Error('Usage: node scripts/sarasota.mjs /path/to/cache [--fetch]')
await mkdir(cache,{recursive:true})
const areas=[[-82.499,27.293,-82.462,27.322],[-82.509,27.291,-82.499,27.298],[-82.499,27.29,-82.462,27.293],
  [-82.498,27.285,-82.492,27.29],[-82.462,27.29,-82.447,27.301]]
const county='https://ags3.scgov.net/server/rest/services/Hosted/'
const sources=[
  [county+'AddressPoint','objectid,addnumber,addsuffix,dwellingtype,streetname,streetsuffix,parcelid',"addressstatus='AC'"],
  [county+'BuildingFootprint','objectid,buildingid'],
  ['https://services3.arcgis.com/icrWMv7eBkctFu1f/arcgis/rest/services/ParcelAppraisal_Scpao',
    'OBJECTID,ID,Locn,Locs,StoryHgt,RoofStruct_Desc,RoofCover_Desc,PrimeWall_Desc,PARKSF']
]
async function page(url){
  const file=cache+'/'+createHash('sha256').update(url).digest('hex')+'.json'
  try{return JSON.parse(await readFile(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
  if(!process.argv.includes('--fetch'))throw Error('Missing cached page. Add --fetch to read public GIS data.')
  await delay(1200)
  const res=await fetch(url,{signal:AbortSignal.timeout(60000),headers:{'User-Agent':'AnytownUSA/0.1 (+https://github.com/tweakyourpc/anytown)'}})
  if(!res.ok)throw Error('GIS request failed: '+res.status)
  const data=await res.json()
  if(!data.features)throw Error(JSON.stringify(data.error))
  await writeFile(file,JSON.stringify(data))
  return data
}
async function collect([root,outFields,where='1=1'],index){
  const rows=new Map()
  for(const area of areas){
    for(let offset=0;;){
      const query=new URLSearchParams({where,geometry:area.join(','),geometryType:'esriGeometryEnvelope',inSR:4326,outSR:4326,
        orderByFields:outFields.split(',')[0],outFields,returnGeometry:index!==2,resultOffset:offset,resultRecordCount:2000,f:'json'})
      const {features,exceededTransferLimit}=await page(root+'/FeatureServer/0/query?'+query)
      const before=rows.size
      for(const f of features)rows.set(f.attributes.objectid??f.attributes.OBJECTID,f)
      if(!exceededTransferLimit)break
      if(rows.size===before||offset>40000)throw Error('Unexpected GIS page')
      offset+=features.length
    }
  }
  console.log(root.split('/').at(-1),rows.size)
  return [...rows.values()]
}
const addresses=await collect(sources[0],0)
const footprints=await collect(sources[1],1)
const details=await collect(sources[2],2)
const appraisal=new Map(details.map(({attributes:a})=>[a.ID?.replaceAll('-',''),a]))
const units=200000,origin=[-82.48,27.3083]
const point=(x,y)=>({x:(x-origin[0])*units,z:(origin[1]-y)*units})
const grid=new Grid(60),sites=[]
for(const {geometry,attributes} of footprints){
  for(const ring of geometry?.rings||[]){
    const points=ring.slice(0,-1).map(([x,y])=>point(x,y))
    const area=points.reduce((s,a,i)=>{const b=points[(i+1)%points.length];return s+a.x*b.z-b.x*a.z},0)
    if(area<180)continue // clockwise Esri exterior, about 25 square metres
    const site={points,number:attributes.buildingid,occupants:[]}
    grid.add(site,bounds(points));sites.push(site)
  }
}
for(const {geometry:g,attributes:a} of addresses){
  if(!g)continue
  const p=point(g.x,g.y)
  const hits=[...grid.near(p,0)].filter(s=>inside(p,s.points))
  if(hits.length===1)hits[0].occupants.push(a)
}
function outline(points){
  const p=points.map(q=>({x:Math.round(q.x),z:Math.round(q.z)}))
  for(let i=p.length-1;i>=0&&p.length>3;i--){
    if(project(p[i],p.at(i-1),p[(i+1)%p.length]).d<1.1)p.splice(i,1)
  }
  return p.flatMap(({x,z},i)=>i?[x-p[i-1].x,z-p[i-1].z]:[x,z])
}
const streets=[''],rows=[],counts={}
for(const {occupants,number,points} of sites){
  const a=occupants[0]
  const single=occupants.length===1&&a.dwellingtype==='SF'&&!a.addsuffix&&a.addnumber===number&&/^[1-9]\d{0,4}$/.test(number)
  const apartment=occupants.some(t=>['AP','MF','CD','TH','DP'].includes(t.dwellingtype))
  const type=single?1:apartment?2:occupants.some(t=>t.dwellingtype==='CM')?3:0
  if(!type&&points.length<4)continue
  const detail=appraisal.get(a?.parcelid)
  const street=single?[a.streetname,a.streetsuffix].filter(Boolean).join(' '):''
  if(!streets.includes(street))streets.push(street)
  const info=detail&&(!single||detail.Locn===number&&detail.Locs===street)?detail:{}
  const roof=/^Hip/.test(info.RoofStruct_Desc)?'h':/^Gable/.test(info.RoofStruct_Desc)?'g':/^Flat/.test(info.RoofStruct_Desc)?'f':'-'
  const cover=/^Metal/.test(info.RoofCover_Desc)?'m':/Tile/.test(info.RoofCover_Desc)?'t':'-'
  const wall=/Brick/.test(info.PrimeWall_Desc)?'b':/Wood|Siding/.test(info.PrimeWall_Desc)?'w':'-'
  const parking=info.PARKSF>=350?2:info.PARKSF>0?1:0
  const style=type===1||type===2?[roof,cover,wall,parking,Math.round(info.StoryHgt||0)].join(''):''
  rows.push([type,single&&street!=='WEBBER ST'?Number(number):0,streets.indexOf(street),style,...outline(points)])
  counts[type]=(counts[type]||0)+1
}
rows.sort((a,b)=>a[2]-b[2]||a[1]-b[1]||a[4]-b[4])
console.log(counts,'Webber Street',rows.filter(r=>streets[r[2]]==='WEBBER ST').length)
if(counts[1]<1000||counts[2]<10||!streets.includes('WEBBER ST'))throw Error('Incomplete sample')
const header=JSON.stringify({origin,units,areas,streets}).slice(0,-1)
await writeFile('maps/sarasota.json',header+',"rows":[\n'+rows.map(row=>JSON.stringify(row)).join(',\n')+'\n]}\n')
