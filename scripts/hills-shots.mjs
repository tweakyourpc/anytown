// Pictures of real towns with real hills, and how fast they draw.
//   PAGE=build.html SHOTS=dir node scripts/hills-shots.mjs [place ...]   ANYTOWN_GPU=1 for a real GPU
// BROWSER=path uses another Chromium than Playwright's own.
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(import.meta.url)('playwright')
const places={pittsburgh:[40.4406,-79.9959],mtwashington:[40.4312,-80.0135],sanfrancisco:[37.8021,-122.4187],asheville:[35.5951,-82.5515],
  boulder:[39.9990,-105.2830],ames:[42.0308,-93.6319],...JSON.parse(process.env.SPOTS||'{}')}
const dir=process.env.SHOTS||'renders/hills'
mkdirSync(dir,{recursive:true})
const executablePath=process.env.BROWSER||undefined
const browser=await chromium.launch(process.env.ANYTOWN_GPU==='1'?{...(executablePath?{executablePath,headless:true}:{channel:'chromium'}),args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer']}:
  {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
async function visit(name){
  const [lat,lon]=places[name],errors=[],heights={files:0,bytes:0}
  const page=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('response',r=>{if(r.url().includes('mapterhorn')){heights.files++;heights.bytes+=Number(r.headers()['content-length']||0)}})
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'))
  url.searchParams.set('qa','1');url.searchParams.set('quality','high')
  await page.goto(url.href,{timeout:60000})
  await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
  await page.evaluate(()=>window.CountyQA.act('towns'))
  await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
  await page.getByRole('button',{name:'Search',exact:true}).click()
  const began=Date.now()
  await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
  await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.002,lat,{timeout:60000})
  const loaded=Date.now()-began
  const {shots,facts}=await page.evaluate(()=>{
    const q=window.CountyQA,g=q.game,w=g.world,shots={}
    g.setDate('2026-06-12');g.setHour(16.5);g.changeWeather('Clear')
    ;[g.cloud,g.rain,g.fog,g.wet]=[.12,0,0,0]
    const y=(x,z)=>w.relief?.(x,z)||0,p=g.body,keep=n=>{shots[n]=q.view.r.domElement.toDataURL('image/jpeg',.9)}
    q.cam.lookUntil=1e9;q.cam.cut=true
    for(let i=0;i<30;i++)q.frame(.05)
    keep('play')
    // Down the steepest street within 500 m, from a person's height.
    const fall=s=>Math.abs(y(s.a.x,s.a.z)-y(s.b.x,s.b.z))/s.len
    const s=w.segments.filter(s=>!s.bridge&&!s.graded&&s.len>30&&s.width>=6&&Math.hypot(s.x0-p.x,s.z0-p.z)<500).sort((a,b)=>fall(b)-fall(a))[0]
    const look=(name,pos,target,focus,fov=60,high=false)=>{
      const c={pos,target,fov,focus,hide:true,high}
      for(let i=0;i<60;i++)q.view.render(g,c,null)
      keep(name)
    }
    if(s){
      const [a,b]=y(s.a.x,s.a.z)>y(s.b.x,s.b.z)?[s.a,s.b]:[s.b,s.a]
      look('downhill',{x:a.x,y:y(a.x,a.z)+3,z:a.z},{x:b.x,y:y(b.x,b.z)+2,z:b.z},{x:a.x,z:a.z})
      look('uphill',{x:b.x,y:y(b.x,b.z)+3,z:b.z},{x:a.x,y:y(a.x,a.z)+2,z:a.z},{x:b.x,z:b.z})
    }
    look('above',{x:p.x-90,y:y(p.x-90,p.z+120)+75,z:p.z+120},{x:p.x+60,y:y(p.x+60,p.z-60),z:p.z-60},{x:p.x,z:p.z},60,true)
    const long=w.segments.filter(s=>s.bridge&&s.rise&&Math.hypot(s.x0-p.x,s.z0-p.z)<1400).sort((a,b)=>Math.max(...b.rise)-Math.max(...a.rise))[0]
    if(long){
      const m={x:(long.a.x+long.b.x)/2,z:(long.a.z+long.b.z)/2},k=Math.cos(long.yaw),n=Math.sin(long.yaw),top=y(m.x,m.z)+Math.max(...long.rise)
      const from={x:m.x+k*110+n*50,z:m.z-n*110+k*50}
      look('bridge',{...from,y:Math.max(top+14,y(from.x,from.z)+8)},{...m,y:top-6},{x:m.x,z:m.z},56)
    }
    look('high',{x:p.x-60,y:y(p.x-60,p.z+60)+170,z:p.z+60},{x:p.x+300,y:y(p.x,p.z)+20,z:p.z-300},{x:p.x,z:p.z},60,true)
    // Cost of a frame from the ordinary view.
    q.cam.cut=true
    const gl=q.view.r.getContext(),px=new Uint8Array(4),times=[]
    for(let i=0;i<60;i++){const t=performance.now();q.frame(1/60);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);times.push(performance.now()-t)}
    times.sort((a,b)=>a-b)
    let lo=0,hi=0
    for(let i=-1500;i<=1500;i+=50)for(let j=-1500;j<=1500;j+=50){const h=y(i,j);lo=Math.min(lo,h);hi=Math.max(hi,h)}
    return {shots,facts:{real:!!w.field,low:Math.round(lo),high:Math.round(hi),steepestStreet:s?Math.round(fall(s)*100)+'%':null,
      highestBridge:long?+Math.max(...long.rise).toFixed(1):null,water:!!w.water,frame:+times[30].toFixed(1),slowest:+times[57].toFixed(1),stats:q.view.stats}}
  })
  for(const [n,d] of Object.entries(shots))writeFileSync(`${dir}/${name}-${n}.jpg`,Buffer.from(d.split(',')[1],'base64'))
  await page.close()
  return {name,loadedMs:loaded,heights,...facts,errors}
}
let failed=false
const names=process.argv.slice(2).length?process.argv.slice(2):['mtwashington','sanfrancisco','boulder','ames']
while(names.length)await Promise.all(names.splice(0,2).map(async name=>{
  try{const r=await visit(name);failed||=!!r.errors.length;console.log(JSON.stringify(r))}
  catch(e){failed=true;console.log(name,String(e).slice(0,500))}
}))
await browser.close()
if(failed)process.exitCode=1
