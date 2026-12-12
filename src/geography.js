import {politeFetch} from './polite.js'
import {DEG,clamp} from './math.js'
import {coordinates} from './maps.js'

export function position(world,point){
  if(world.projection){
    const {scale,ox,oy}=world.projection
    return {lon:(ox+point.x/scale)/16384*360-180,
      lat:Math.atan(Math.sinh(Math.PI*(1-2*(oy+point.z/scale)/16384)))/DEG}
  }
  return {lat:world.lat-point.z/111132,lon:world.lon+point.x/(111320*Math.cos(world.lat*DEG))}
}
async function request(url,signal){
  const res=await politeFetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])})
  if(!res.ok)throw Error('Service returned '+res.status)
  return res.json()
}
export async function search(query,signal){
  const at=coordinates(query)
  if(at)return [{...at,name:query}]
  if(query.length<2)throw Error('Enter a city or latitude, longitude.')
  const {results=[]}=await request('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:query,count:10,language:'en'}),signal)
  return results.filter(p=>Math.abs(p.latitude)<80).map(p=>({
    name:[...new Set([p.name,p.admin1,p.country].filter(Boolean))].join(', '),
    lat:p.latitude,lon:p.longitude,zone:p.timezone,region:p.admin1,country:p.country
  }))
}

export function km(a,b){
  return 12742*Math.asin(Math.sqrt(clamp(Math.sin((b.lat-a.lat)*DEG/2)**2+
    Math.cos(a.lat*DEG)*Math.cos(b.lat*DEG)*Math.sin((b.lon-a.lon)*DEG/2)**2)))
}
export function stations(rows,here,radius){
  const list=new Map()
  for(const s of rows){
    if(s.geo_lat==null||s.geo_long==null||s.hls||s.lastcheckok===0)continue
    const p={lat:Number(s.geo_lat),lon:Number(s.geo_long)}
    const d=km(here,p),url=s.url_resolved||s.url
    if(!(d<=radius)||!s.name||!/^https:\/\//i.test(url)||list.has(url))continue
    list.set(url,{...p,d,name:s.name.trim().slice(0,64),url,codec:s.codec})
  }
  return [...list.values()].sort((a,b)=>a.d-b.d)
}
const stationCache=new Map()
export async function scan(here,radius,signal){
  const key=[here.lat.toFixed(2),here.lon.toFixed(2),radius].join('/')
  const hit=stationCache.get(key)
  if(hit && Date.now()-hit.time<900000)return stations(hit.rows,here,radius)
  const query=new URLSearchParams({geo_lat:here.lat.toFixed(4),geo_long:here.lon.toFixed(4),geo_distance:radius*1000,
    has_geo_info:true,hidebroken:true,order:'clickcount',reverse:true,limit:400})
  if(stationCache.size>20)stationCache.delete(stationCache.keys().next().value)
  for(const host of ['de1','nl1','fi1']){
    try{
      const rows=await request('https://'+host+'.api.radio-browser.info/json/stations/search?'+query,signal)
      if(!Array.isArray(rows))continue
      stationCache.set(key,{rows,time:Date.now()})
      return stations(rows,here,radius)
    }catch{if(signal.aborted)return []}
  }
  throw Error('Radio Browser is unavailable. Try again or use a saved station.')
}


export function mapPoint(world,{lat,lon}){
  if(!world.projection)return {x:(lon-world.lon)*111320*Math.cos(world.lat*DEG),z:(world.lat-lat)*111132}
  const {scale,ox,oy}=world.projection
  return {x:((lon+180)*16384/360-ox)*scale,z:((1-Math.asinh(Math.tan(lat*DEG))/Math.PI)*8192-oy)*scale}
}
