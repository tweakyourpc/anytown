// Renews docs/cameras: every mapped license plate camera in the United States, one small file per degree.
//   node scripts/cameras.mjs            Data (c) OpenStreetMap contributors (ODbL), as collected by deflock.org
import {mkdirSync,rmSync,writeFileSync} from 'node:fs'
import {directions} from '../src/flock.js'

const source='https://cdn.deflock.me/regions/',out='docs/cameras/'
// Squares of 20 degrees that touch the country, from Hawaii and Alaska to Puerto Rico.
const regions=[0,20,40,60].flatMap(lat=>[-180,-160,-140,-120,-100,-80].map(lon=>lat+'/'+lon))
const index=await (await fetch(source+'index.json')).json(),tiles=new Map()
let count=0
for(const region of regions.filter(r=>index.regions.includes(r))){
  const [lat,lon]=region.split('/'),r=await fetch(index.tile_url.replace('{lat}',lat).replace('{lon}',lon))
  if(!r.ok)throw Error(region+' answered '+r.status)
  for(const e of await r.json()){
    if(!Number.isFinite(e.lat)||!Number.isFinite(e.lon))continue
    const key=Math.floor(e.lat)+'_'+Math.floor(e.lon),t=e.tags||{},{toward,ways}=directions(t.direction??t['camera:direction'])
    if(!tiles.has(key))tiles.set(key,{names:[],rows:[]})
    const tile=tiles.get(key),name=text=>{if(!text)return -1;const s=String(text).slice(0,80),i=tile.names.indexOf(s);return i<0?tile.names.push(s)-1:i}
    tile.rows.push([+e.lat.toFixed(6),+e.lon.toFixed(6),toward,e.id,name(t.manufacturer||t.brand),name(t.operator),ways]);count++
  }
}
if(count<1e5)throw Error('only '+count+' cameras: the old files stay')
rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true})
for(const [key,tile] of tiles){
  tile.rows.sort((a,b)=>a[3]-b[3])
  writeFileSync(out+key+'.json','{"names":'+JSON.stringify(tile.names)+',"rows":[\n'+tile.rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]}\n')
}
writeFileSync(out+'list.json',JSON.stringify([...tiles.keys()].sort())+'\n')
console.log(count+' cameras in '+tiles.size+' files')
