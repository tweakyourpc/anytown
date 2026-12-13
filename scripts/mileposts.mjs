// Compile the two public FDOT inventories offline. BEGIN_POST measures distance
// along a local roadway section. Only MILEPOINT is the number on the sign.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {km} from '../src/geography.js'

const cache=process.argv[2]
if(!cache)throw Error('Usage: node scripts/mileposts.mjs /path/to/cache [--fetch]')
await mkdir(cache,{recursive:true})
async function inventory(name,fields,points=false){
  const file=cache+'/'+name+'.json'
  try{return JSON.parse(await readFile(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
  if(!process.argv.includes('--fetch'))throw Error('Missing inventory. Use --fetch to download it.')
  const rows=[]
  for(;;){
    const params=new URLSearchParams({where:'1=1',outFields:fields,returnGeometry:points,outSR:4326,
      orderByFields:'FID',resultOffset:rows.length,resultRecordCount:2000,f:'json'})
    const url='https://services1.arcgis.com/O1JpcwDW8sjYuddV/ArcGIS/rest/services/'+name+'_TDA/FeatureServer/0/query?'+params
    const res=await fetch(url,{signal:AbortSignal.timeout(45000)})
    if(!res.ok)throw Error(name+' returned '+res.status)
    const data=await res.json()
    if(!data.features?.length)throw Error(data.error?.message||'Empty FDOT response')
    rows.push(...data.features)
    if(!data.exceededTransferLimit)break
  }
  await writeFile(file,JSON.stringify(rows))
  return rows
}
const roads=await inventory('Interstates','ROADWAY,RouteNum,BEGIN_POST,END_POST')
const markers=await inventory('Mile_Markers','ROADWAY,BEGIN_POST,MILEPOINT',true)
const pairs=new Map()
for(const {attributes:a,geometry:g} of markers){
  if(!g||!/^\d{1,3}(\.\d)?$/.test(a.MILEPOINT))continue
  const routes=new Set(roads.map(r=>r.attributes).filter(r=>a.ROADWAY===r.ROADWAY&&
    a.BEGIN_POST>=r.BEGIN_POST&&a.BEGIN_POST<=r.END_POST).map(r=>Number(r.RouteNum)))
  if(routes.size!==1)continue
  const [route]=routes,mile=Number(a.MILEPOINT),key=route+'/'+mile
  if(!pairs.has(key))pairs.set(key,{route,mile,points:[]})
  pairs.get(key).points.push({lon:g.x,lat:g.y})
}
const lines={}
for(const {route,mile,points} of [...pairs.values()].sort((a,b)=>a.mile-b.mile)){
  // Both carriageways can have entries at the same station. Omit ambiguous pairs.
  if(points.some(p=>km(points[0],p)>.09))continue
  const mean=k=>Math.round(points.reduce((sum,p)=>sum+p[k],0)*1e5/points.length)
  ;(lines[route]??=[]).push([mile,mean('lon'),mean('lat')])
}
if(!lines[75]?.some(([mile])=>mile===207.5))throw Error('Missing Bee Ridge reference point')
await writeFile(new URL('../maps/florida-mileposts.json',import.meta.url),'{\n'+
  Object.entries(lines).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n}\n')
console.log(Object.fromEntries(Object.entries(lines).map(([k,v])=>['I-'+k,v.length])))
