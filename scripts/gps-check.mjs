// Drives a real town and reads what the GPS says: next streets, turns, spoken lines and town.
//   PAGE=build.html node scripts/gps-check.mjs lat lon   BROWSER=path, ANYTOWN_GPU=1, SHOT=file.jpg
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const [lat,lon]=process.argv.length>3?process.argv.slice(2).map(Number):[41.925,-87.652]
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
page.on('pageerror',e=>errors.push(String(e)))
await page.addInitScript(()=>{
  localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1,units:'Imperial'}))
  window.said=[]
  const speak=window.speechSynthesis.speak
  window.speechSynthesis.speak=function(u){window.said.push(u.text);return speak.call(this,u)}
})
const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));url.searchParams.set('qa','1')
await page.goto(url.href);await page.waitForFunction(()=>window.CountyQA?.game)
await page.evaluate(()=>window.CountyQA.act('towns'))
await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
await page.getByRole('button',{name:'Search',exact:true}).click()
await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.002,lat,{timeout:60000})
await page.keyboard.press('KeyN')
await page.evaluate(()=>{
  const q=window.CountyQA,g=q.game
  if(!g.vehicle)g.enter(g.cars[0])
  const far=g.world.segments.filter(s=>s.name&&!/service|track/.test(s.kind)).map(s=>({s,d:Math.hypot(s.a.x-g.body.x,s.a.z-g.body.z)})).filter(e=>e.d>700&&e.d<900)[0].s
  g.setTarget({x:far.a.x,z:far.a.z,name:'Check'});g.autopilot=true
  for(let i=0;i<10;i++)q.frame(1/30)
})
await page.waitForFunction(()=>{window.CountyQA.frame(1/30);return window.CountyQA.game.place},null,{timeout:25000}).catch(()=>{})
const rows=[]
for(let k=0;k<28;k++){
  rows.push(await page.evaluate(()=>{for(let i=0;i<60;i++)window.CountyQA.frame(1/30);return [...document.getElementById('nav').children].map(e=>e.textContent).join(' | ')}))
  if(k===6&&process.env.SHOT)writeFileSync(process.env.SHOT,await page.screenshot({type:'jpeg',quality:88}))
}
if(process.env.SHOT){
  const shot=async name=>{await page.evaluate(()=>{for(let i=0;i<40;i++)window.CountyQA.frame(1/30)});writeFileSync(process.env.SHOT.replace(/(\.\w+)$/,'-'+name+'$1'),await page.screenshot({type:'jpeg',quality:88}))}
  await page.evaluate(()=>window.CountyQA.act('first'));await shot('driver')
  await page.evaluate(()=>{const q=window.CountyQA;q.act('street');q.game.setTarget(null)});await page.setViewportSize({width:844,height:390});await page.waitForTimeout(400);await shot('phone')
}
const out=await page.evaluate(()=>({place:window.CountyQA.game.place,said:window.said,location:document.getElementById('location').textContent,vehicle:window.CountyQA.game.vehicle?.id}))
await browser.close()
console.log(JSON.stringify({lat,lon,...out,errors,rows:rows.filter((r,i)=>i%3===0||r.split('|')[1]!==rows[i-1]?.split('|')[1]).slice(0,16)},null,1))
if(errors.length||!out.place)process.exitCode=1
