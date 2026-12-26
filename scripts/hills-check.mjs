// Real hills in the browser: rivers that arrive later, the Level switch, no heights
// to be had, walking uphill, and the view from the driver's seat and from the air.
//   PAGE=build.html SHOTS=dir node scripts/hills-check.mjs [town|offline|water]   ANYTOWN_GPU=1, BROWSER=path
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/hills-check'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
async function open(lat,lon,offline){
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  if(offline)await page.route('https://tiles.mapterhorn.com/**',r=>r.abort())
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'))
  url.searchParams.set('qa','1');url.searchParams.set('quality','high')
  await page.goto(url.href,{timeout:60000})
  await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
  await page.evaluate(()=>window.CountyQA.act('towns'))
  await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
  await page.getByRole('button',{name:'Search',exact:true}).click()
  await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
  await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.002,lat,{timeout:60000})
  return {page,errors}
}
const save=(name,data)=>writeFileSync(`${dir}/${name}.jpg`,Buffer.from(data.split(',')[1],'base64'))
const checks={
  async town(){
    const {page,errors}=await open(37.80190,-122.41650)
    const {shots,...facts}=await page.evaluate(()=>{
      const q=window.CountyQA,g=q.game,w=g.world,shots={},keep=n=>{shots[n]=q.view.r.domElement.toDataURL('image/jpeg',.88)}
      g.setDate('2026-06-12');g.setHour(15.5);g.changeWeather('Clear');[g.cloud,g.rain,g.fog,g.wet]=[.12,0,0,0]
      const press=(code,on)=>window.dispatchEvent(new window.KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))
      const y=(x,z)=>w.relief?.(x,z)||0,fall=s=>(y(s.b.x,s.b.z)-y(s.a.x,s.a.z))/s.len
      const s=w.segments.filter(s=>!s.bridge&&!s.graded&&s.len>40&&s.width>=6&&Math.hypot(s.x0,s.z0)<500).sort((a,b)=>Math.abs(fall(b))-Math.abs(fall(a)))[0]
      const [a,b]=fall(s)>0?[s.a,s.b]:[s.b,s.a],yaw=Math.atan2(b.x-a.x,b.z-a.z)
      if(g.vehicle)g.leave()
      for(let i=g.cars.length-1;i>=0;i--)if(Math.hypot(g.cars[i].x-a.x,g.cars[i].z-a.z)<150&&g.cars[i].type!=='sedan')g.cars.splice(i,1)
      const at=t=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
      Object.assign(g.player,{...at(.2),yaw,deck:0,hidden:false})
      Object.assign(q.cam,{heading:yaw,cut:true,lookUntil:1e9});q.cam.switch(g,'first')
      const start=y(g.player.x,g.player.z);press('KeyW',true)
      let blocked=0
      for(let i=0;i<150;i++){q.frame(1/30);const c=q.cam.previous?.pos;if(c&&c.y<y(c.x,c.z)+.3)blocked++}
      press('KeyW',false);keep('walking')
      const climbed=y(g.player.x,g.player.z)-start
      q.cam.switch(g,'street');for(let i=0;i<20;i++){q.frame(1/30);const c=q.cam.previous?.pos;if(c&&c.y<y(c.x,c.z)+.1)blocked++}
      keep('street')
      return {shots,real:!!w.field,climbed:+climbed.toFixed(1),framesUnderground:blocked}
    })
    for(const [n,d] of Object.entries(shots))save(n,d)
    // The switch, as a player uses it.
    const level=await page.evaluate(async()=>{
      const q=window.CountyQA,w=q.game.world,keep=w.relief,hills=w.relief(150,150)
      await q.act('menu')
      ;[...document.querySelectorAll('button')].find(b=>/Display/.test(b.textContent))?.click()
      const pick=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.textContent==='Real hills'))
      if(!pick)return {found:false}
      const set=v=>{pick.value=[...pick.options].find(o=>o.textContent===v).value;pick.dispatchEvent(new Event('change',{bubbles:true}));for(let i=0;i<10;i++)q.frame(1/30)}
      set('Level');const flat=w.relief?.(150,150)||0,horizon=q.view.hills?.visible??!!q.view.hills
      set('Real hills')
      return {found:true,before:+hills.toFixed(2),level:flat,back:+(w.relief?.(150,150)||0).toFixed(2),same:w.relief===keep,horizonWhenLevel:horizon}
    })
    return {...facts,switch:level,errors}
  },
  async offline(){
    const {page,errors}=await open(37.80190,-122.41650,true)
    const facts=await page.evaluate(()=>{const q=window.CountyQA,w=q.game.world;for(let i=0;i<30;i++)q.frame(1/30);let lo=0,hi=0;for(let i=-900;i<900;i+=30)for(let j=-900;j<900;j+=30){const h=w.relief?.(i,j)||0;lo=Math.min(lo,h);hi=Math.max(hi,h)};return {real:!!w.field,low:+lo.toFixed(1),high:+hi.toFixed(1),streets:w.segments.length}})
    return {...facts,errors}
  },
  async water(){
    const {page,errors}=await open(40.44090,-80.00900)
    const began=Date.now()
    await page.waitForFunction(()=>window.CountyQA.game.world.waters,null,{timeout:50000}).catch(()=>{})
    const {shot,...facts}=await page.evaluate(()=>{
      const q=window.CountyQA,g=q.game,w=g.world,y=(x,z)=>w.relief?.(x,z)||0
      g.setDate('2026-06-12');g.setHour(15.5);g.changeWeather('Clear');[g.cloud,g.rain,g.fog,g.wet]=[.12,0,0,0]
      for(let i=0;i<40;i++)q.frame(1/30)
      return {shot:q.view.r.domElement.toDataURL('image/jpeg',.9),real:!!w.field,waters:!!w.waters,level:+(w.water?.levelAt?.(200,200)??NaN).toFixed(1),ground:+y(200,200).toFixed(1)}
    })
    save('water',shot)
    return {...facts,waited:Date.now()-began,errors}
  }
}
for(const n of process.argv.slice(2).length?process.argv.slice(2):Object.keys(checks))
  try{console.log(JSON.stringify({check:n,...await checks[n]()}))}catch(e){process.exitCode=1;console.log(n,String(e).slice(0,500))}
await browser.close()
