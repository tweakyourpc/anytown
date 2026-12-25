// Places built from data alone. Each entry is a centre, a radius, a survey
// step and an opening moment; scripts/water-snapshot.mjs bundles the data.
import {fromOverpass} from './maps.js'
import {waterSnapshot} from './water-sources.js'

export const waterSites=[
  {id:'minnehaha',name:'Minnehaha Falls · Minneapolis, MN',river:'Minnehaha Creek',lat:44.9153,lon:-93.2110,radius:420,step:2,
    zone:'America/Chicago',opening:Date.UTC(2027,0,16,21,10),weather:'Snow cover',temp:-12,sun:[8,17]},
  {id:'niagara',name:'Niagara Falls · New York and Ontario',river:'Niagara River',lat:43.0811,lon:-79.0722,radius:600,step:3,
    zone:'America/New_York',opening:Date.UTC(2027,5,21,22,30),weather:'Clear',sun:[6,21]},
  // Opens at the moment of a visit photo: 12 July 2026, 1:29 PM PDT.
  {id:'horsetail',name:'Horsetail Falls · Columbia River Gorge, OR',river:'Horsetail Creek',lat:45.5893,lon:-122.0686,radius:380,step:2,
    zone:'America/Los_Angeles',opening:Date.UTC(2026,6,12,20,29),weather:'Clear',sun:[7,21]},
  // Opens at the moment of a visit video: 15 July 2026, 7:04 PM PDT.
  {id:'stonefield',name:'Stonefield Beach · Tenmile Creek, OR',river:'Tenmile Creek',lat:44.2258,lon:-124.1112,radius:420,step:2,
    zone:'America/Los_Angeles',opening:Date.UTC(2026,6,16,2,4),weather:'Overcast',sun:[7,21],tideStation:'9435380',rock:'#7d6f5e'},
  // Thor's Well, the user's "Devil's Eye": a sea-fed hole on the Cape Perpetua shelf.
  // OSM has no water tag for it, so the site names it. Radius and depth are estimates.
  {id:'thors-well',name:"Thor's Well (Devil's Eye) · Cape Perpetua, OR",river:'Pacific Ocean',lat:44.2783,lon:-124.1136,radius:360,step:1.5,
    zone:'America/Los_Angeles',opening:Date.UTC(2026,6,16,3,8),weather:'Overcast',sun:[7,21],tideStation:'9435380',rock:'#3a3633',ground:[480,480],
    features:[{kind:'well',name:"Thor's Well",lat:44.2783,lon:-124.1136,radius:2.6,depth:5,flow:3,period:11}]},
  // Marine Gardens tide pools beside Devil's Punchbowl, at a visit photo: 17 July 2026, 10:16 AM PDT.
  {id:'otter-rock',name:"Otter Rock tide pools · Devil's Punchbowl, OR",river:'Marine Gardens',lat:44.7512,lon:-124.0643,radius:380,step:1,
    zone:'America/Los_Angeles',opening:Date.UTC(2026,6,17,17,16),weather:'Overcast',sun:[6,21],tideStation:'9435380',rock:'#7a6a55',ground:[480,480],
    features:[{kind:'tidepools',lat:44.7515,lon:-124.0645,radius:150,strata:.35}]},
  // Water only, laid into an existing district.
  {id:'national-mall',district:'washington',lat:38.8855,lon:-77.0365,radius:2300,step:0}
]
export const siteById=id=>waterSites.find(s=>s.id===id)
// Colours and motion saved from a photo with Living-Photo.html (maps/looks/<id>.json).
export const bundledLook=id=>typeof __LOOKS__==='undefined'?null:__LOOKS__[id]||null

export async function bundledWater(id){
  const packed=typeof __WATER__==='undefined'?null:__WATER__[id]
  if(!packed)return null
  const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0))
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).json()
}

// A walkable world for a site: streets and buildings from the same OSM
// snapshot, heights from USGS, water from waterworks.js.
export async function siteWorld(site,progress){
  const snap=await bundledWater(site.id)||await waterSnapshot({...site,streets:true,progress})
  snap.features=site.features||[]
  const world=fromOverpass(snap.overpass,{id:site.id,name:site.name,zone:site.zone,lat:site.lat,lon:site.lon})
  snap.rock=site.rock;snap.ground=site.ground
  return Object.assign(world,{falls:true,waters:snap,river:site.river,opening:site.opening,weather:site.weather,
    temp:site.temp,sunRange:site.sun,estimatedHomes:true,seed:site.id,look:bundledLook(site.id)})
}

// Water for any other loaded place: bundled for known districts, else fetched now.
export async function districtWater(world){
  const site=waterSites.find(s=>s.district&&s.district===world.id)
  if(site)return bundledWater(site.id)
  if(!world.osm||!Number.isFinite(world.lat))return null
  const half=Math.min(1200,Math.max(...['x0','x1','z0','z1'].map(k=>Math.abs(world.limit[k]))))
  return waterSnapshot({lat:world.lat,lon:world.lon,radius:half})
}
