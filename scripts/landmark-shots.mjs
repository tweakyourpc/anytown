// Pictures New York landmarks: the Oculus and Times Square, by day and night.
//   SHOTS=dir node scripts/landmark-shots.mjs [oculus] [times] [eve]   ANYTOWN_GPU=1 for a real GPU
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/landmarks',wanted=process.argv.slice(2)
// Eye and target in metres east, up and south of the searched point.
const sets={
  oculus:{at:[40.7114,-74.0113],views:[['church',[59,1.7,14],[2,22,-14],14.5],['west',[-66,1.7,-34],[-10,24,-16],10.5],['above',[70,75,60],[-10,10,-16],14.5],['night',[59,1.7,14],[2,20,-14],20.5]]},
  times:{at:[40.758,-73.9855],views:[['south',[41,1.7,-104],[-60,34,140],14],['southnight',[41,1.7,-104],[-60,34,140],21],['steps',[49.5,6.4,-133],[-50,22,120],21],['north',[-38,1.7,92],[50,30,-150],21],
    ['redsteps',[34,1.7,-92],[48,6,-130],21],['tower',[-50,1.7,104],[-88,62,197],20],['above',[70,64,-125],[-50,8,110],21],['rain',[8,1.7,-30],[-60,26,150],22],['ticker',[-59,1.7,203],[-83,8,196],21],['posters',[-52,1.7,120],[-88,40,190],21]]},
  // The fourth number is seconds from midnight on New Year's Eve.
  eve:{at:[40.758,-73.9855],views:[['week',[34,1.7,-92],[48,14,-130],-6*86400],['clock',[-14,1.7,60],[-44,24,183],-6*86400],['crowd',[-38,1.7,92],[50,20,-150],-1200],['steps',[49.5,6.4,-133],[-50,22,120],-1200],['ten',[-50,1.7,104],[-88,62,197],-11],['midnight',[-40,1.7,80],[-88,95,197],6],['above',[60,70,-150],[-70,60,190],14],['confetti',[34,1.7,-92],[48,14,-130],40]]}}
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch(process.env.ANYTOWN_GPU==='1'?{channel:'chromium',args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer']}:
  {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
let failed=false
await Promise.all(Object.entries(sets).filter(([id])=>!wanted.length||wanted.includes(id)).map(async([id,{at:[lat,lon],views}])=>{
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
  await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.004,lat,{timeout:60000})
  await page.addStyleTag({content:'body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}'})
  if(id!=='oculus'){
    // Let the live headlines and theater listings arrive first.
    await page.evaluate(()=>{for(let i=0;i<4;i++)window.CountyQA.frame(.05)})
    await page.waitForFunction(()=>window.CountyQA.spectaculars.news.list.length,null,{timeout:9000}).catch(()=>console.log('no live headlines'))
    console.log(JSON.stringify(await page.evaluate(()=>{const {news,shows}=window.CountyQA.spectaculars;return {source:news.source?.name,headlines:news.list.length,first:news.list.slice(0,3),shows:shows.length,saved:!!localStorage.getItem('anytown-broadway')}})))
  }
  for(const [name,eye,to,hour] of views){
    const {data,...rest}=await page.evaluate(([name,eye,to,hour,id])=>{
      const q=window.CountyQA,g=q.game
      g.setDate('2026-12-28');g.setHour(hour);if(id==='eve'){g.setDate('2026-12-31');g.setHour(0);g.ms+=(86400+hour-2)*1000;g.rate=1}g.changeWeather(name==='rain'?'Rain':'Clear')
      q.cam.switch(g,'first');Object.assign(g.player,{x:eye[0],z:eye[2],deck:0,speed:0});q.cam.lookUntil=1e9;q.cam.cut=true
      for(let i=0;i<50;i++)q.frame(.05)
      const c={...q.cam.previous,pos:{x:eye[0],y:eye[1],z:eye[2]},target:{x:to[0],y:to[1],z:to[2]},focus:{x:eye[0],z:eye[2]},fov:62}
      for(let i=0;i<12;i++)q.view.render(g,c,null)
      return {data:q.view.r.domElement.toDataURL('image/jpeg',.92),screens:g.world.timesSquare?.screens.length,crowd:q.throng?.count||q.crowd?.sim.people.length,hall:g.world.buildings.some(b=>b.oculus)}
    },[name,eye,to,hour,id])
    if(name===views[0][0])console.log(id,JSON.stringify(rest))
    writeFileSync(`${dir}/${id}-${name}.jpg`,Buffer.from(data.split(',')[1],'base64'))
  }
  console.log(id,JSON.stringify({errors:[...new Set(errors)].slice(0,3)}));failed||=errors.length>0
}))
await browser.close()
if(failed)process.exitCode=1
