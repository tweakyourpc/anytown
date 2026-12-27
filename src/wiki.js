import {politeFetch} from './polite.js'
// Adapted from Christopher Davis's Vertex City src/wiki.js (MIT).
// Never resolve a landmark by free text. GeoSearch returns nearby article
// coordinates, while OSM tags identify a particular mapped feature.
import {position,mapPoint,km} from './geography.js'

const memory=new Map()
export function wikiKey(tags){
  if(typeof tags?.wikipedia==='string'&&tags.wikipedia)return 'w:'+tags.wikipedia
  if(/^Q\d+$/.test(tags?.wikidata))return 'q:'+tags.wikidata
  return null
}
async function read(url,signal){
  const res=await politeFetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])})
  if(!res.ok)throw Error('Wikipedia is unavailable.')
  return res.json()
}
async function cached(key,ttl,load){
  const hit=memory.get(key)
  if(hit&&Date.now()-hit.time<ttl)return hit.value
  const value=await load()
  if(memory.size>=100)memory.delete(memory.keys().next().value)
  memory.set(key,{value,time:Date.now()})
  return value
}
export async function nearby(world,point,signal=new AbortController().signal){
  const here=position(world,point)
  if(world.landmarks?.length){
    const offline=world.landmarks.map(p=>({...p,d:km(here,p)})).filter(p=>p.d<10).sort((a,b)=>a.d-b.d)
    if(offline.length)return offline
  }
  const coord=here.lat.toFixed(3)+'|'+here.lon.toFixed(3)
  const data=await cached(coord,600000,()=>read('https://en.wikipedia.org/w/api.php?'+new URLSearchParams({
    action:'query',list:'geosearch',gscoord:coord,gsradius:5000,gslimit:36,format:'json',origin:'*'
  }),signal))
  if(!data.query?.geosearch)throw Error('No geographic results.')
  const {x0,x1,z0,z1}=world.limit
  return data.query.geosearch.map(p=>({...mapPoint(world,p),name:p.title,d:km(here,p),
    wikipedia:'en:'+p.title})).filter(p=>world.projection||p.x>=x0&&p.x<=x1&&p.z>=z0&&p.z<=z1).sort((a,b)=>a.d-b.d)
}

export async function summary(key,signal){
  if(!key)throw Error('No article linked.')
  return cached(key,86400000,async()=>{
    let lang='en',title=key.slice(2)
    if(key.startsWith('q:')){
      const item=await read('https://www.wikidata.org/w/api.php?'+new URLSearchParams({
        action:'wbgetentities',ids:title,props:'sitelinks',sitefilter:'enwiki',format:'json',origin:'*'
      }),signal)
      title=item.entities?.[title]?.sitelinks?.enwiki?.title
    }else{
      const tag=/^([a-z-]{2,12}):(.+)$/i.exec(title)
      if(tag){lang=tag[1].toLowerCase();title=tag[2]}
    }
    if(!title)throw Error('No matching article.')
    const root='https://'+lang+'.wikipedia.org'
    const result=await read(root+'/api/rest_v1/page/summary/'+encodeURIComponent(title.replaceAll(' ','_')),signal)
    if(!result.extract)throw Error('No article preview.')
    const name=result.title||title
    return {title:name,text:result.extract.slice(0,700)+(result.extract.length>700?'…':''),
      url:root+'/wiki/'+encodeURIComponent(name.replaceAll(' ','_'))}
  })
}
