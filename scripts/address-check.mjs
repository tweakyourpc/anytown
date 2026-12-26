// Clicks real houses and reads the address that opens. TRUTH=1 also compares every
// house number in view of the start with the street OpenStreetMap records for it.
//   PAGE=build.html node scripts/address-check.mjs lat lon   BROWSER=path, ANYTOWN_GPU=1, SHOT=file.jpg
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {streetOf} from '../src/address.js'
import {Grid,bounds} from '../src/math.js'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const [lat,lon]=process.argv.length>3?process.argv.slice(2).map(Number):[37.80190,-122.41650]
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
page.on('pageerror',e=>errors.push(String(e)))
await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));url.searchParams.set('qa','1')
await page.goto(url.href);await page.waitForFunction(()=>window.CountyQA?.game)
await page.evaluate(()=>window.CountyQA.act('towns'))
await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
await page.getByRole('button',{name:'Search',exact:true}).click()
await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.002,lat,{timeout:60000})
const data=await page.evaluate(()=>{
  const q=window.CountyQA,w=q.game.world
  q.game.setHour(14);for(let i=0;i<40;i++)q.frame(1/30)
  return {addresses:w.addresses,projection:w.projection,segments:w.segments.filter(s=>s.name).map(s=>({name:s.name,kind:s.kind,width:s.width,a:{x:s.a.x,z:s.a.z},b:{x:s.b.x,z:s.b.z}}))}
})
// Click across the picture, as a player would.
const clicks={tried:0,house:0,numbered:0,examples:[]}
for(const y of [150,230,310])for(const x of [120,330,540,750,960,1160]){
  clicks.tried++
  await page.mouse.click(x,y)
  await page.evaluate(()=>{for(let i=0;i<2;i++)window.CountyQA.frame(1/30)})
  const text=await page.evaluate(()=>{const d=document.querySelector('dialog[open]');return d?d.innerText:''})
  if(!text)continue
  if(!clicks.lookup||/Looking|Probable/.test(clicks.lookup)&&clicks.house<4){
    await page.waitForFunction(()=>!document.querySelector('dialog[open]')?.innerText.includes('Looking up'),null,{timeout:26000}).catch(()=>{})
    clicks.lookup=await page.evaluate(()=>document.querySelector('dialog[open]')?.innerText.split('\n').filter(l=>l.trim().length>2).slice(0,3).join(' | '))
  }
  const title=text.split('\n').filter(l=>l.trim().length>2)
  clicks.house++;if(/\d+(–\d+)? [A-Z0-9]/.test(title.slice(0,3).join(' ')))clicks.numbered++
  if(clicks.examples.length<5)clicks.examples.push(title.slice(0,3).join(' | '))
  if(clicks.house===1&&process.env.SHOT)writeFileSync(process.env.SHOT,await page.screenshot({type:'jpeg',quality:88}))
  await page.keyboard.press('Escape')
}
await browser.close()
const out={lat,lon,addresses:data.addresses.length,clicks,errors}
if(process.env.TRUTH){
  const {scale,ox,oy}=data.projection,world={streets:new Grid(32),addresses:data.addresses}
  for(const s of data.segments)world.streets.add(s,bounds([s.a,s.b]))
  const d=.0045,q=`[out:json][timeout:25];nwr["addr:housenumber"]["addr:street"](${lat-d},${lon-d*1.3},${lat+d},${lon+d*1.3});out center tags;`
  let truth
  for(const host of ['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter']){
    const r=await fetch(host,{method:'POST',headers:{'User-Agent':'anytown-address-check/1','Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(q)}).catch(()=>null)
    if(r?.ok){truth=(await r.json()).elements;break}
  }
  const plain=s=>s.toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\b(street|avenue|road|drive|lane|place|court|boulevard|terrace|north|south|east|west|northeast|northwest|southeast|southwest)\b/g,m=>m.length>5&&/north|south|^east|^west/.test(m)?m.replace(/north/,'n').replace(/south/,'s').replace(/east/,'e').replace(/west/,'w'):m.slice(0,2))
  let right=0,wrong=0,nearest=0;const misses=[],began=Date.now()
  for(const t of truth||[]){
    const la=t.lat??t.center?.lat,lo=t.lon??t.center?.lon,n=Math.PI/180
    const p={x:((lo+180)/360*16384-ox)*scale,z:((1-Math.asinh(Math.tan(la*n))/Math.PI)/2*16384-oy)*scale}
    const a=data.addresses.find(a=>a.number===t.tags['addr:housenumber']&&Math.hypot(a.x-p.x,a.z-p.z)<6)
    if(!a)continue
    const got=streetOf(world,a,+a.number)
    if(plain(streetOf(world,a,0))===plain(t.tags['addr:street']))nearest++
    if(plain(got)===plain(t.tags['addr:street']))right++;else{wrong++;if(misses.length<4)misses.push(a.number+' '+t.tags['addr:street']+' → '+got)}
  }
  out.truth={known:truth?.length??'no answer',right,wrong,percent:Math.round(right/(right+wrong)*100),nearestStreetOnly:Math.round(nearest/(right+wrong)*100),msEach:+((Date.now()-began)/(right+wrong)/2).toFixed(1),misses}
}
console.log(JSON.stringify(out))
