// Build the offline landmarks pack from Wikipedia.
//
//   node scripts/landmarks.mjs [lat lon] [radiusKm] [out]
//
// GeoSearch finds articles near a center; each gets a short plain-text
// extract (<=500 chars). The pack ships inside the game (embedded at build
// time, see scripts/build.mjs) so landmark previews work fully offline.
// Refresh by re-running; extracts are (c) Wikipedia contributors, CC BY-SA.
import {writeFile} from 'node:fs/promises'

const [latS,lonS,radiusS,outS]=process.argv.slice(2)
const lat=Number(latS)||27.2988,lon=Number(lonS)||-82.448
const radiusKm=Math.min(50,Number(radiusS)||5)
const out=outS||'maps/landmarks.json'
const ua={'User-Agent':'AnytownUSA landmarks builder (+https://github.com/tweakyourpc/anytown)'}
const get=async url=>{
  const res=await fetch(url,{signal:AbortSignal.timeout(20000),headers:ua})
  if(!res.ok)throw Error(url.split('?')[0]+' -> '+res.status)
  return res.json()
}
const coord=lat.toFixed(4)+'|'+lon.toFixed(4)
const search=await get('https://en.wikipedia.org/w/api.php?'+new URLSearchParams({
  action:'query',list:'geosearch',gscoord:coord,gsradius:Math.round(radiusKm*1000),gslimit:60,format:'json'}))
const hits=search.query?.geosearch||[]
const places=[]
for(const hit of hits){
  try{
    const detail=await get('https://en.wikipedia.org/w/api.php?'+new URLSearchParams({
      action:'query',prop:'extracts',explaintext:1,exintro:1,exchars:600,titles:hit.title,format:'json'}))
    const page=Object.values(detail.query?.pages||{})[0]
    const extract=(page?.extract||'').replace(/\s+/g,' ').trim()
    if(!extract)continue
    places.push({name:hit.title,lat:hit.lat,lon:hit.lon,
      extract:extract.slice(0,500)+(extract.length>500?'…':''),
      url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(hit.title.replaceAll(' ','_'))})
  }catch(e){console.error('skip',hit.title,e.message)}
}
const pack={center:{lat,lon},radiusKm,generated:new Date().toISOString().slice(0,10),
  source:'Wikipedia contributors, CC BY-SA 4.0 (extracts trimmed offline)',places}
await writeFile(out,JSON.stringify(pack,null,1))
console.log('wrote',out,'places:',places.length,'bytes:',JSON.stringify(pack).length)
