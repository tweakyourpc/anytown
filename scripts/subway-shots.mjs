// Pictures a New York station from the street down to the train and back up.
//   SHOTS=dir node scripts/subway-shots.mjs [lat,lon] [station name]   ANYTOWN_GPU=1 for a real GPU
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/subway',[at='40.6925,-73.987',name='Jay St-MetroTech']=process.argv.slice(2),[lat,lon]=at.split(',').map(Number)
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch(process.env.ANYTOWN_GPU==='1'?{channel:'chromium',args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer']}:
  {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const page=await browser.newPage({viewport:{width:1600,height:900}}),errors=[]
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error'&&!/CORS|ERR_FAILED|Failed to load/.test(m.text()))errors.push(m.text().slice(0,900))})
await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'))
url.searchParams.set('qa','1');url.searchParams.set('quality',process.env.QUALITY||'high')
await page.goto(url.href,{timeout:60000})
await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
await page.evaluate(()=>window.CountyQA.act('towns'))
await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
await page.getByRole('button',{name:'Search',exact:true}).click()
await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.01,lat,{timeout:60000})
const shot=async id=>writeFileSync(`${dir}/${id}.png`,await page.screenshot())
// Stands `back` metres in front of the stairs, turned by `side`, at an hour.
const street=(back,side,hour)=>page.evaluate(([n,back,side,hour])=>{
  const q=window.CountyQA,g=q.game,s=g.world.metro.stations.find(x=>x.name===n)||g.world.metro.stations.find(x=>x.entries.length),e=s.entries[0]
  g.setDate('2026-10-12');g.setHour(hour);g.changeWeather('Clear')
  const c=Math.cos(e.yaw),k=Math.sin(e.yaw)
  Object.assign(g.player,{x:e.x-k*back+c*side,z:e.z-c*back-k*side,deck:0,yaw:e.yaw})
  q.cam.switch(g,'first');q.cam.heading=Math.atan2(e.x+k*2-g.player.x,e.z+c*2-g.player.z);q.cam.lookUntil=1e9;q.cam.cut=true
  for(let i=0;i<50;i++)q.frame(.05)
  return s.name+' '+s.routes.map(r=>r.name[0]).join('')
},[name,back,side,hour])
console.log(await street(6.5,-3.2,14.5));await shot('1-street')
await street(7,3,21);await shot('2-night')
await street(2.2,0,14.5);await shot('3-front')
const down=async(d,x,turn,id,seconds=.1)=>{
  await page.evaluate(([d,x,turn,seconds])=>{
    const q=window.CountyQA,g=q.game
    if(!g.transit){
      const e=g.world.metro.stations.find(s=>Math.hypot(s.entry.x-g.player.x,s.entry.z-g.player.z)<4).entry
      Object.assign(g.player,{x:e.x+Math.sin(e.yaw)*.2,z:e.z+Math.cos(e.yaw)*.2})
      q.frame(.02)
    }
    const t=g.transit
    t.d=d;t.x=x;t.stairs=d<25.6&&Math.abs(x)<1.85
    q.cam.lookUntil=1e9;q.cam.heading=t.stop.yaw+turn;q.cam.alt=.05;q.cam.aim=null
    for(let k=0;k<Math.max(2,seconds/.05);k++)q.frame(.05)
  },[d,x,turn,seconds])
  await shot(id)
}
await down(1.6,0,0,'4-stairs')
await down(9.1,0,0,'5-hall')
await down(17.5,0,0,'6-descent')
await down(27.2,7,-1.2,'7-platform')
await down(27.2,-14,1.3,'8-platform-back')
await page.evaluate(()=>{const q=window.CountyQA,t=q.game.transit;for(let i=0;i<900&&t.trains[0].phase!=='open';i++)q.frame(.05)})
await down(26.5,6.5,.55,'9-train')
await page.keyboard.press('m');await page.waitForTimeout(400);await shot('10-departures');await page.keyboard.press('Escape')
const ride=await page.evaluate(()=>{
  const q=window.CountyQA,g=q.game,t=g.transit
  for(let i=0;i<1500&&!(t.trains[0].phase==='open'&&t.trains[0].t>6);i++)q.frame(.05)
  g.interact()
  for(let i=0;i<900&&!t.run;i++)q.frame(.05)
  for(let i=0;i<160;i++)q.frame(.05)
  return {to:t.run?.to.name,line:t.train?.line.name}
})
await shot('11-ride')
const gl=await page.evaluate(()=>{
  const q=window.CountyQA,g=q.game,t=g.transit
  for(let i=0;i<6000&&t.run;i++)q.frame(.05)
  g.interact()
  for(let i=0;i<900&&!t.atExit;i++)q.frame(.05)
  return {at:t.stop.name,atExit:!!t.atExit}
})
await shot('12-next-stop')
console.log(JSON.stringify({ride,gl,errors:[...new Set(errors)].slice(0,4)}))
await browser.close()
if(errors.length)process.exitCode=1
