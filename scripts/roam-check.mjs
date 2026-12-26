// Drives from one real town into the next without stopping, while map and buildings load.
// Reports every hand-over: wait, longest frame, distance left to the edge, real and invented homes.
//   PAGE=build.html node scripts/roam-check.mjs fromLat fromLon toLat toLon   SECONDS=45 RATE=4 GLIDE=metres-per-second SHOT=file.jpg
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const [lat,lon,lat2,lon2]=process.argv.length>5?process.argv.slice(2).map(Number):[27.385,-82.549,27.49,-82.575]
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
page.on('pageerror',e=>errors.push(String(e)))
await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1,units:'Imperial'})))
const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));url.searchParams.set('qa','1')
await page.goto(url.href);await page.waitForFunction(()=>window.CountyQA?.game)
await page.evaluate(()=>window.CountyQA.act('towns'))
await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
await page.getByRole('button',{name:'Search',exact:true}).click()
const began=Date.now()
await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.002,lat,{timeout:60000})
const first=Date.now()-began
const out=await page.evaluate(async({lat2,lon2,seconds,rate,glide})=>{
  const q=window.CountyQA,g=q.game,{scale,ox,oy}=g.world.projection
  const goal={x:((lon2+180)*16384/360-ox)*scale,z:((1-Math.asinh(Math.tan(lat2*Math.PI/180))/Math.PI)*8192-oy)*scale,name:'Next town',town:true}
  g.setHour(13);if(!g.vehicle)g.enter(g.cars[0]);g.setTarget(goal)
  const trip=glide?'':g.startTrip(),homes=w=>({real:w.buildings.filter(b=>!b.estimated).length,invented:w.buildings.filter(b=>b.estimated).length})
  const pauses=[];new window.PerformanceObserver(l=>l.getEntries().forEach(e=>e.duration>90&&pauses.push(Math.round(e.duration)))).observe({entryTypes:['longtask']})
  const log=[],towns=[],times=[];let world=g.world,edge=1e9,went=0,last={x:g.body.x,z:g.body.z},stuck=0
  const start=homes(world),t0=performance.now()
  while(performance.now()-t0<seconds*1000){
    const a=performance.now()
    if(glide){
      // Follow the route's streets far above any speed limit: a hard test for the loader.
      let left=glide/30
      for(let n=0;n<60&&left>0;n++){
        const p=g.path[1]
        if(!p){g.setTarget(goal);if(g.path.length<2)break;continue}
        const d=Math.hypot(p.x-g.vehicle.x,p.z-g.vehicle.z),s=Math.min(1,left/(d||1))
        g.vehicle.yaw=Math.atan2(p.x-g.vehicle.x,p.z-g.vehicle.z);g.vehicle.x+=(p.x-g.vehicle.x)*s;g.vehicle.z+=(p.z-g.vehicle.z)*s;left-=d*s
        if(s===1)g.path.shift()
      }
      g.vehicle.speed=0;q.frame(1/30)
      if(Math.hypot(g.body.x-goal.x,g.body.z-goal.z)<400)break
    }else for(let i=0;i<rate;i++)q.frame(1/30)
    q.follow()
    const ms=performance.now()-a,swapped=g.world!==world
    went+=Math.hypot(g.body.x-last.x,g.body.z-last.z);last={x:g.body.x,z:g.body.z}
    const L=g.world.limit;edge=Math.min(edge,g.body.x-L.x0,L.x1-g.body.x,g.body.z-L.z0,L.z1-g.body.z)
    if(swapped){log.push({atKm:+(went/1000).toFixed(2),edgeLeft:Math.round(edge),...homes(g.world)});world=g.world;edge=1e9}
    times.push(ms)
    if(g.place?.town&&towns.at(-1)!==g.place.town)towns.push(g.place.town)
    if(!glide&&!g.autopilot&&stuck++<20){g.setTarget(goal);g.startTrip()}
    await new Promise(r=>setTimeout(r,Math.max(0,33-(performance.now()-a))))
  }
  times.sort((x,y)=>y-x)
  return {trip,start,left:Math.round(Math.hypot(g.body.x-goal.x,g.body.z-goal.z)),km:+(went/1000).toFixed(2),handovers:log,towns,pausesMs:pauses,longestFramesMs:times.slice(0,6).map(Math.round),usualFrameMs:+(times[times.length>>1]/rate).toFixed(1),restarts:stuck}
},{lat2,lon2,seconds:+process.env.SECONDS||45,rate:+process.env.RATE||4,glide:+process.env.GLIDE||0})
if(process.env.SHOT)writeFileSync(process.env.SHOT,await page.screenshot({type:'jpeg',quality:88}))
await browser.close()
console.log(JSON.stringify({firstLoadMs:first,...out,errors}))
if(errors.length)process.exitCode=1
