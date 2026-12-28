// Compares the position of every park sight with the map: node scripts/sights-check.mjs [part of a name ...]
import {VectorTile} from '@mapbox/vector-tile'
import Pbf from 'pbf'
import {sightList} from '../src/sights-data.js'
const only=process.argv.slice(2).map(a=>a.toLowerCase()),list=sightList.filter(s=>!only.length||only.some(a=>s.name.toLowerCase().includes(a)))
const url=(await (await fetch('https://tiles.openfreemap.org/planet')).json()).tiles[0],k=2**14,plain=t=>t.toLowerCase().normalize('NFD').replace(/[^a-z ]/g,'').replace(/\b(the|natural|historic|entrance|light|lighthouse|tower|view|overlook|trailhead|summit)\b/g,'').trim()
const cache=new Map(),tile=(x,y)=>{const id=x+'/'+y;if(!cache.has(id))cache.set(id,fetch(url.replace('{z}/{x}/{y}','14/'+id)).then(async r=>r.ok?new VectorTile(new Pbf(new Uint8Array(await r.arrayBuffer()))):null).catch(()=>null));return cache.get(id)}
const check=async s=>{
  const [lat,lon]=s.at,u=(lon+180)/360*k,v=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*k,metres=40075017*Math.cos(lat*Math.PI/180)/k,found=[]
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){
    const t=await tile(Math.floor(u)+i,Math.floor(v)+j);if(!t)continue
    for(const id of ['poi','water_name','mountain_peak','building','park'])for(let n=0;n<(t.layers[id]?.length||0);n++){
      const f=t.layers[id].feature(n),name=f.properties.name;if(!name)continue
      const p=f.loadGeometry()[0][0],x=Math.floor(u)+i+p.x/f.extent,y=Math.floor(v)+j+p.y/f.extent,d=Math.hypot(x-u,y-v)*metres,a=plain(name),b=plain(s.name)
      if(a&&b&&(a===b||a.length>4&&b.includes(a)||b.length>4&&a.includes(b)))found.push({name,d,lat:Math.atan(Math.sinh(Math.PI*(1-2*y/k)))*180/Math.PI,lon:x/k*360-180,same:a===b})
    }
  }
  found.sort((a,b)=>b.same-a.same||a.d-b.d);const f=found[0]
  return f?`${f.d<60?'fine ':'MOVE '} ${s.name}: ${Math.round(f.d)} m, map "${f.name}" ${f.lat.toFixed(5)},${f.lon.toFixed(5)}`:`?     ${s.name} is not named on the map near ${s.at}`
}
const out=[];for(let i=0;i<list.length;i+=8)out.push(...await Promise.all(list.slice(i,i+8).map(check)))
console.log(out.filter(l=>l.startsWith('fine')).length+' fine');console.log(out.filter(l=>!l.startsWith('fine')).sort().join('\n'))
