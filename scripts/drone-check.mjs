// Long and high drone flights: pictures at every height, then a flight far past the loaded streets,
// a portal down to the nearest road with the car, and the way home when the portal is not used.
//   PAGE=build.html SHOTS=dir node scripts/drone-check.mjs bradenton asheville ...   ANYTOWN_GPU=1, BROWSER=path, PICTURES=1 (only pictures)
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
// Where it starts, and how far east and south it flies.
const dir=process.env.SHOTS||'renders/drone',places={bradenton:[27.5049,-82.5745,-24000,6000],asheville:[35.5951,-82.5515,14000,-9000],sf:[37.7899,-122.4014,14000,-11000],
  pittsburgh:[40.4406,-79.9959,20000,0],venice:[27.0998,-82.4543,-30000,0],denver:[39.7392,-104.9903,-26000,0]}
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
async function visit(id){
  const [lat,lon,east,south]=places[id],page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));url.searchParams.set('qa','1');url.searchParams.set('quality','high')
  await page.goto(url.href,{timeout:60000});await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
  await page.evaluate(()=>window.CountyQA.act('towns'))
  await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
  await page.getByRole('button',{name:'Search',exact:true}).click()
  await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
  await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.002,lat,{timeout:60000})
  await page.evaluate(()=>{
    const q=window.CountyQA,g=q.game,press=(code,on)=>window.dispatchEvent(new window.KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))
    const slow=[]
    // Real time, so that downloads take as long as they do for a player.
    window.fly=async(seconds,keys=[],until)=>{
      for(const k of keys)press(k,true)
      let last=performance.now(),end=last+seconds*1000,done=false
      while(performance.now()<end&&!done){await new Promise(r=>setTimeout(r,8));const now=performance.now(),dt=(now-last)/1000;last=now;q.frame(Math.min(dt,.12));if(dt>.15)slow.push(+dt.toFixed(2));done=until?.()}
      for(const k of keys)press(k,false)
      return done
    }
    window.slow=slow;window.ready=()=>!q.view.aerial.asked&&!q.pending
    window.shot=()=>{q.frame(1/60);return q.view.r.domElement.toDataURL('image/jpeg',.88)}
    g.setHour(15);g.changeWeather('Clear')
    if(!g.vehicle)g.enter(g.cars.find(c=>!c.animal&&c.owned)||g.cars.find(c=>!c.animal))
  })
  const save=async name=>writeFileSync(`${dir}/${id}-${name}.jpg`,Buffer.from((await page.evaluate(()=>window.shot())).split(',')[1],'base64'))
  const facts={id}
  facts.ground=await page.evaluate(()=>{const q=window.CountyQA;q.cam.switch(q.game,'drone');q.cam.phone=false;return q.air.current(q.game).length})
  for(const y of [90,280,900,3000,9000]){
    await page.evaluate(async y=>{const q=window.CountyQA,d=q.game.drone;d.y=y;q.cam.heading=-.9;q.cam.alt=.3;await window.fly(.4);await window.fly(20,[],()=>window.ready());await window.fly(.4)},y)
    await save(y);if(y===900||y===9000||y===280){await page.evaluate(()=>{window.CountyQA.cam.alt=1.35});await save(y+'-down')}
  }
  for(const [name,hour,y] of [['dusk','dusk',700],['night',22,1500]]){
    await page.evaluate(async([hour,y])=>{const q=window.CountyQA,g=q.game;g.setHour(hour);g.drone.y=y;q.cam.alt=.22;q.cam.heading=Math.PI/2*3;await window.fly(.5);await window.fly(20,[],()=>window.ready())},[hour,y])
    await save(name)
  }
  await page.evaluate(()=>window.CountyQA.game.setHour(15))
  if(!process.env.PICTURES){
    facts.flight=await page.evaluate(async([east,south])=>{
      const q=window.CountyQA,g=q.game,d=g.drone,home={x:g.body.x,z:g.body.z},out={}
      d.y=1200;q.cam.heading=Math.atan2(east,south);q.cam.alt=.25
      const t=performance.now(),far=Math.hypot(east,south),gone=()=>Math.hypot(d.x-home.x,d.z-home.z)
      out.there=await window.fly(90,['KeyW','ShiftLeft'],()=>gone()>far);out.seconds=Math.round((performance.now()-t)/1000);out.km=+(gone()/1000).toFixed(1)
      out.carAtHome=Math.hypot(g.body.x-home.x,g.body.z-home.z)<1
      return out
    },[east,south])
    await save('far')
    facts.portal=await page.evaluate(async()=>{
      const q=window.CountyQA,g=q.game,at={x:g.drone.x,z:g.drone.z},before=g.vehicle,t=performance.now(),out={}
      q.act('land');const moved=await window.fly(25,[],()=>!g.crossing)
      out.done=moved;out.seconds=+((performance.now()-t)/1000).toFixed(1);out.drone=!!g.drone;out.said=g.notice?.text
      if(!g.drone){await window.fly(1);const r=g.world.streets.near(g.body,30);out.away=Math.round(Math.hypot(g.body.x-at.x,g.body.z-at.z));out.sameCar=g.vehicle===before;out.onRoad=g.onRoad;out.roads=[...r].length}
      return out
    })
    await save('portal')
    if(!facts.portal.drone)facts.drive=await page.evaluate(async()=>{const g=window.CountyQA.game,p={x:g.body.x,z:g.body.z};await window.fly(5,['KeyW']);return Math.round(Math.hypot(g.body.x-p.x,g.body.z-p.z))})
    // Up again, off, and back to the car without a portal.
    facts.back=await page.evaluate(async()=>{
      const q=window.CountyQA,g=q.game,home={x:g.body.x,z:g.body.z};if(!g.drone)q.cam.switch(g,'drone')
      Object.assign(g.drone,{x:home.x+5200,z:home.z+400,y:200});await window.fly(1);await window.fly(20,[],()=>window.ready());await window.fly(.5)
      const c=g.world.center,moved=Math.hypot(c.x-home.x,c.z-home.z)>1500,t=performance.now()
      q.act('drone');const w=g.world.limit,here=()=>{const l=g.world.limit;return g.body.x>l.x0&&g.body.x<l.x1&&g.body.z>l.z0&&g.body.z<l.z1}
      const ok=await window.fly(25,[],here);await window.fly(1)
      return {streetsFollowedDrone:moved,home:ok,stayed:Math.hypot(g.body.x-home.x,g.body.z-home.z)<30,seconds:+((performance.now()-t)/1000).toFixed(1),drone:!!g.drone,limit:!!w}
    })
    await save('back')
  }
  facts.slow=await page.evaluate(()=>window.slow);facts.errors=errors.slice(0,4)
  console.log(JSON.stringify(facts));await page.close()
}
for(const id of process.argv.slice(2).length?process.argv.slice(2):Object.keys(places))await visit(id).catch(e=>console.log(id,'failed',String(e).slice(0,400)))
await browser.close()
