import {importWall} from '../src/inscriptions.js'
import {build} from 'esbuild'
import {readFile, mkdir, writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {basename} from 'node:path'
import {discover} from './packs.mjs'
import {models} from '../src/models.js'
import {listShapes} from './shapes-index.mjs'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const read = path => readFile(path,'utf8')
const pack = async path => gzipSync(await readFile(path),{level:9}).toString('base64')
const wall=await read('maps/wall.tsv')
// Fresh jackpot snapshot for the shipped game (refreshed live at runtime when
// the feeds are reachable; this is the offline floor, dated at build time).
let lotterySnapshot={powerball:60000000,mega:70000000,date:'2026-12-18'}
try{
  const UA={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'}
  const [pbv,mmv]=await Promise.allSettled([
    fetch('https://nylottery.ny.gov/nyl-api/games/powerball/draws',{headers:UA}).then(r=>r.json()),
    fetch('https://megamillions.com/cmspages/utilservice.asmx/GetLatestDrawData',{method:'POST',headers:{...UA,'Content-Type':'application/json',Accept:'application/json',Origin:'https://megamillions.com',Referer:'https://megamillions.com/'}}).then(r=>r.json()),
  ])
  const pb=pbv.status==='fulfilled'?pbv.value?.data?.draws?.find(x=>x.estimatedJackpot>0)?.estimatedJackpot:null
  const mm=mmv.status==='fulfilled'?JSON.parse(mmv.value.d)?.Jackpot?.NextPrizePool:null
  if(pb)lotterySnapshot.powerball=pb
  if(mm)lotterySnapshot.mega=mm
  if(pb||mm)lotterySnapshot.date=new Date().toISOString().slice(0,10)
}catch{}
// LOTTERY holds the numbers of an earlier build, so the same page can be made again.
if(process.env.LOTTERY)lotterySnapshot=JSON.parse(process.env.LOTTERY)
console.log('lottery snapshot '+JSON.stringify(lotterySnapshot))
console.log(importWall(wall).length,'verified Wall entries')
const maps = {
  tipton:await pack('maps/tipton.osmcity'),
  washington:await pack('maps/washington.osmcity')
}
// Water snapshots from scripts/water-snapshot.mjs (OSM, Wikidata, USGS), gzip per site.
const water={}
if(existsSync('maps/water'))for(const name of (await import('node:fs')).readdirSync('maps/water'))
  if(name.endsWith('.json'))water[name.slice(0,-5)]=await pack('maps/water/'+name)
console.log(Object.keys(water).length,'water snapshots')
// Photo looks from Living-Photo.html: a few colours and speeds per site.
const looks={}
if(existsSync('maps/looks'))for(const name of (await import('node:fs')).readdirSync('maps/looks'))
  if(name.endsWith('.json'))looks[name.slice(0,-5)]={id:name.slice(0,-5),...JSON.parse(await read('maps/looks/'+name))}
const worker=await build({entryPoints:["src/tiles-worker.js"],bundle:true,minify:true,write:false,define:{__MAPS__:JSON.stringify({sarasota:await pack('maps/sarasota.json'),landmarks:existsSync('maps/landmarks.json')?await pack('maps/landmarks.json'):''})}})
const relay=/^\d{1,5}$/.test(process.env.PORT)?'http://127.0.0.1:'+process.env.PORT:''
// Pack only data. Keep the original Sculta and GIS imports for Node tools and
// tests, then restore the same values with the map reader's native gzip codec.
const tourAudio={}
for(const id of ['smithsonian','obelisk','wwii-memorial','reflecting-pool','lincoln-memorial','vietnam-wall']){
  try{tourAudio[id]=(await readFile(`attractions/washington/${id}/audio.mp3`)).toString('base64')}catch{}
}
for(const n of ['chat1','chat2','chat3','chat4','chat5']){
  try{tourAudio[n]=(await readFile(`tour-clips/${n}.mp3`)).toString('base64')}catch{}
}
await listShapes()
const tables={models,tours:JSON.stringify(discover('attractions',process.argv.includes('--demo'))),tourAudio:JSON.stringify(tourAudio)}
const assets={name:'offline-tables',setup(builder){
  builder.onLoad({filter:/\/src\/tour-data\.js$/},()=>({contents:`export default ()=>{const packs=JSON.parse(__TABLES__.tours);const a=JSON.parse(__TABLES__.tourAudio||'{}');for(const p of packs)if(a[p.id])p.audio=a[p.id];return packs};export const tourAudio=()=>JSON.parse(__TABLES__.tourAudio||'{}')`} ))
  builder.onLoad({filter:/\/src\/models\.js$/},()=>({contents:'export const models=__TABLES__.models'}))
  builder.onLoad({filter:/\/maps\/(states-10m|florida-mileposts|sarasota-heights)\.json$/},async({path})=>{
    const id=basename(path)
    tables[id]=JSON.parse(await read(path))
    return {contents:'export default __TABLES__['+JSON.stringify(id)+']'}
  })
}}
const result=await build({
  plugins:[assets],
  loader:{'.html':'text','.frag':'text','.vert':'text'},entryPoints:['src/entry.js'],bundle:true,format:'iife',write:false,target:'es2021',
  minify:true,legalComments:'none',define:{__HEROES__:JSON.stringify((await readFile('maps/heroes.webp')).toString('base64')),__HOMES__:JSON.stringify(await pack('maps/us-homes.bin')),__WALL__:JSON.stringify(wall),__LOTTERY_SNAPSHOT__:JSON.stringify(lotterySnapshot),__RELAY__:JSON.stringify(relay),__WORKER__:JSON.stringify(worker.outputFiles[0].text),__MAPS__:JSON.stringify(maps),__FLIGHTPACK__:JSON.stringify(existsSync('maps/flights-pack.json')?await read('maps/flights-pack.json'):''),__WATER__:JSON.stringify(water),__LOOKS__:JSON.stringify(looks),__SUBWAY__:JSON.stringify(await read('maps/nyc-subway.json')),__DCMETRO__:JSON.stringify(existsSync('maps/dc-metro.json')?await read('maps/dc-metro.json'):''),__DCMONUMENTS__:JSON.stringify(existsSync('maps/dc-monuments.json')?await read('maps/dc-monuments.json'):''),__DCSTATUES__:JSON.stringify(existsSync('maps/dc-statues.json')?await read('maps/dc-statues.json'):'')}
})
const notices = ['Anytown\n'+await read('LICENSE'),await read('node_modules/three/LICENSE'),await read('licenses/instruments.md'),await read('VERTEX-CITY.md'),await read('STRADA.md'),await read('maps/US-ATLAS-LICENSE.txt'),
  ...await Promise.all(['@mapbox/vector-tile/LICENSE.txt','@mapbox/point-geometry/LICENSE','pbf/LICENSE','esbuild/LICENSE.md'].map(async path=>path+'\n'+await read('node_modules/'+path))),
  await read('maps/SARASOTA.md'),await read('maps/OSM-ATTRIBUTION.md'),await read('maps/tipton.json')].join('\n')
const awaitedCSS=await read('style.css')
const data=JSON.stringify(Object.fromEntries(Object.keys(tables).sort().map(key=>[key,tables[key]])))
const packed=gzipSync(data,{level:9}).toString('base64')
const game=`(async()=>{const __TABLES__=await new Response(new Blob([Uint8Array.from(atob("${packed}"),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
function wildlifeBundle(){
${result.outputFiles[0].text}
}
wildlifeBundle()
})().catch(e=>{document.getElementById("status").textContent="Could not open the built-in data. "+e.message})`
const html=(await read('index.html'))
  .replace('/*STYLE*/',()=>awaitedCSS)
  .replace('/*GAME*/',()=>game.replace(/<\/script/gi,'<\\/script'))
  .replace('<!--CREDITS-->',()=>'<!--\n'+notices.replaceAll('--','—')+'\n-->')
await mkdir('dist',{recursive:true})
const file='dist/anytown.html'
const gzip=gzipSync(html,{level:9})
console.log(file, Buffer.byteLength(html),'bytes /',gzip.length,'gzip')
await writeFile(file,html)
await writeFile(file+'.gz',gzip)
if(process.argv.includes('--preview'))console.log(pathToFileURL(file).href+'?metro=smithsonian&coords')
