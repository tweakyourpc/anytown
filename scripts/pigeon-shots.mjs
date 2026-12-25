// Pictures a New York pigeon flock: calm, close up, scared off, and landed.
//   SHOTS=dir node scripts/pigeon-shots.mjs [lat,lon]   ANYTOWN_GPU=1 for a real GPU
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/pigeons',[lat,lon]=(process.argv[2]||'40.6925,-73.987').split(',').map(Number)
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch(process.env.ANYTOWN_GPU==='1'?{channel:'chromium',args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer']}:
  {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const page=await browser.newPage({viewport:{width:1600,height:900}}),errors=[]
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error'&&!/CORS|ERR_FAILED|Failed to load/.test(m.text()))errors.push(m.text().slice(0,900))})
await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'))
url.searchParams.set('qa','1');url.searchParams.set('quality','high')
await page.goto(url.href,{timeout:60000})
await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
await page.evaluate(()=>window.CountyQA.act('towns'))
await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
await page.getByRole('button',{name:'Search',exact:true}).click()
await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.01,lat,{timeout:60000})
const shot=async id=>writeFileSync(`${dir}/${id}.png`,await page.screenshot())
const stats=await page.evaluate(()=>{
  const q=window.CountyQA,g=q.game
  g.setDate('2027-01-12');g.setHour(13.5);g.changeWeather('Clear')
  q.cam.switch(g,'first')
  for(let i=0;i<40;i++)q.frame(.05)
  const s=q.pigeons.sim,f=s.flocks.filter(f=>f.birds.length>7&&!s.airborne(f)).sort((a,b)=>Math.hypot(a.site.x-g.player.x,a.site.z-g.player.z)-Math.hypot(b.site.x-g.player.x,b.site.z-g.player.z))[0]
  window.flock=f;f.calm=1e9
  // Step back along the sidewalk and face the flock.
  window.stand=(back,side=0,drop=0)=>{
    const c=Math.cos(f.site.yaw),k=Math.sin(f.site.yaw)
    Object.assign(g.player,{x:f.site.x-k*back+c*side,z:f.site.z-c*back-k*side,speed:0,deck:0,crouch:!!drop})
    q.cam.heading=Math.atan2(f.site.x-g.player.x,f.site.z-g.player.z);q.cam.alt=drop?.12:.2;q.cam.lookUntil=1e9;q.cam.cut=true
  }
  return {flocks:s.flocks.length,birds:s.birds().length,here:f.birds.length}
})
const step=(n,dt=.05)=>page.evaluate(([n,dt])=>{for(let i=0;i<n;i++)window.CountyQA.frame(dt)},[n,dt])
await page.evaluate(()=>window.stand(5.5));await step(30);await shot('1-flock')
await page.evaluate(()=>window.stand(2.4,.3,1));await step(24);await shot('2-close')
await page.evaluate(()=>window.stand(6.5));await step(10)
const burst=await page.evaluate(()=>{
  const q=window.CountyQA,g=q.game,s=q.pigeons.sim,f=window.flock,yaw=q.cam.heading
  let walked=0
  while(!s.airborne(f)&&walked<9){g.player.speed=2.4;g.player.x+=Math.sin(yaw)*.12;g.player.z+=Math.cos(yaw)*.12;walked+=.12;s.update(g,.05)}
  return +walked.toFixed(1)
})
await step(9);await shot('3-burst');await step(10);await shot('4-away')
await page.evaluate(()=>{const q=window.CountyQA;for(let i=0;i<30;i++){const b=window.flock.birds.find(b=>b.mode==='fly');if(b)q.cam.heading=Math.atan2(b.x-q.game.player.x,b.z-q.game.player.z);q.frame(.05)}});await shot('5-flight')
await page.evaluate(()=>{const q=window.CountyQA;for(let i=0;i<250;i++)q.frame(.05);window.flock.calm=1e9;if(!window.flock.gone)window.stand(4.5,.6)});await step(16);await shot('6-landed')
const cost=await page.evaluate(()=>{
  const q=window.CountyQA,g=q.game,p=q.pigeons,a=[]
  for(let i=0;i<300;i++){g.time+=1/60;const t=performance.now();p.update(g);a.push(performance.now()-t)}
  a.sort((x,y)=>x-y);return {median:a[150],p95:a[285],max:a[299]}
})
console.log(JSON.stringify({stats,burst,gone:await page.evaluate(()=>!!window.flock.gone),cost,errors:[...new Set(errors)].slice(0,4)}))
await browser.close()
if(errors.length)process.exitCode=1
