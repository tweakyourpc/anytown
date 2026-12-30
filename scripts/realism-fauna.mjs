// How much of the wildlife that should be in sight the game can draw, over 18 American places, all seasons and hours,
// and which missing animals would help most: node scripts/realism-fauna.mjs [how many to list]
import {ANIMALS} from '../src/animals.js'
import {meets} from '../src/fauna-life.js'
const drawn=new Set(ANIMALS.map(a=>a.id==='deer'?'whitetail':a.id)),most=+process.argv[2]||20
const places=[[27.95,-82.46],[27.5,-81.2],[33.76,-84.35],[39.7,-84.2],[41.8,-91.5],[43.5,-108.5],[63.7,-149.5],[61.2,-149.9],[32.25,-111.2],[37.77,-122.4],[47.6,-122.3],[40.7,-74],[42.36,-71.06],[29.9,-90.1],[35.6,-83.5],[21.3,-157.8],[44.5,-110.6],[30.3,-97.7]]
const lands=['yard','woods','grass','farm','wet','coast','lake','scrub','high','city','park']
export function coverage(){
  const missing={};let cases=0,share=0
  for(const [lat,lon] of places)for(const land of lands)for(const month of [0,3,6,9])for(const hour of [7,13,19,23]){
    // One animal of a kind counts as much as a swarm: what matters is meeting it.
    const seen=meets({lat,lon},land,{month,hour}).map(m=>[m.id,Math.min(1,m.visible)]),all=seen.reduce((n,m)=>n+m[1],0)
    if(!all)continue
    cases++
    for(const [id,v] of seen)if(drawn.has(id))share+=v/all;else missing[id]=(missing[id]||0)+v/all
  }
  return {share:share/cases,missing:Object.entries(missing).sort((a,b)=>b[1]-a[1]).map(([id,v])=>[id,v/cases])}
}
if(process.argv[1]?.endsWith('realism-fauna.mjs')){
  const {share,missing}=coverage()
  console.log((100*share).toFixed(1)+' % of the animals that should be in sight can be drawn')
  for(const [id,v] of missing.slice(0,most))console.log(id.padEnd(16)+'+'+(100*v).toFixed(1)+' %')
}
