// Boats in real places: launch from the shore, run at full speed, go ashore, watch the other boats for two
// minutes, sail far beyond the first streets, open a portal onto the water, and sit through sunset and sunrise.
//   PAGE=build.html SHOTS=dir node scripts/boat-check.mjs bradenton miami ...   ANYTOWN_GPU=1, BROWSER=path
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/boats',places={bradenton:[27.5049,-82.5745],venice:[27.0998,-82.4543],miami:[25.7743,-80.1853],sf:[37.7955,-122.3937],chicago:[41.8881,-87.6132],pittsburgh:[40.4406,-79.9959],key:[24.5551,-81.8068]}
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
async function visit(id){
  const [lat,lon]=places[id],page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,400)))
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
    window.go=async(seconds,keys=[],until)=>{ // real time
      for(const k of keys)press(k,true)
      let last=performance.now(),done=false;const end=last+seconds*1000
      while(performance.now()<end&&!done){await new Promise(r=>setTimeout(r,8));const now=performance.now();q.frame(Math.min((now-last)/1000,.12));last=now;done=until?.()}
      for(const k of keys)press(k,false)
      return done
    }
    window.quick=(seconds,keys=[],each)=>{for(const k of keys)press(k,true);for(let i=0;i<seconds*30;i++){q.frame(1/30);each?.()}for(const k of keys)press(k,false)}
    window.wet=b=>!Number.isNaN(q.game.world.water.maskAt(b.x,b.z))
    window.shot=()=>{q.frame(1/60);return q.view.r.domElement.toDataURL('image/jpeg',.88)}
    g.setHour(16);g.changeWeather('Clear')
  })
  const save=async name=>writeFileSync(`${dir}/${id}-${name}.jpg`,Buffer.from((await page.evaluate(()=>window.shot())).split(',')[1],'base64'))
  const facts={id};if(process.env.SAIL)await page.evaluate(s=>{window.sail=s},process.env.SAIL)
  // Walk up to the water: the nearest dry places where the game offers to launch a boat.
  facts.launch=await page.evaluate(()=>{
    const q=window.CountyQA,g=q.game,w=g.world;if(g.vehicle)g.leave()
    if(!w.water?.tiles)return 'no water'
    const t=performance.now();let tried=0,offers=0,first=null
    for(let d=0;d<1400&&tried<60;d+=18)for(let a=0;a<24&&tried<60;a++){
      const p={x:g.player.x*0+Math.sin(a*Math.PI/12)*d,z:Math.cos(a*Math.PI/12)*d}
      if(!Number.isNaN(w.water.maskAt(p.x,p.z)))continue
      if(![0,1,2,3,4,5,6,7].some(k=>!Number.isNaN(w.water.maskAt(p.x+Math.sin(k*Math.PI/4)*9,p.z+Math.cos(k*Math.PI/4)*9))))continue
      Object.assign(g.player,p,{deck:0});g.shore=null;tried++
      const o=g.prompt();if(o?.kind==='launch'){offers++;first??=p}
    }
    if(!first)return {tried,offers}
    Object.assign(g.player,first);g.shore=null;const ms=(performance.now()-t)/tried
    const car=g.cars.find(c=>c.owned);if(car)Object.assign(car,{x:first.x+3,z:first.z+3})
    g.interact();q.cam.switch(g,'street');q.cam.heading=g.vehicle?.yaw||0;q.cam.cut=true
    return {tried,offers,msEach:+ms.toFixed(1),aboard:g.vehicle?.type,wet:window.wet(g.vehicle)}
  })
  if(facts.launch.aboard){
    await page.evaluate(()=>window.quick(1));await save('launch')
    facts.run=await page.evaluate(()=>{const g=window.CountyQA.game,v=g.vehicle,p={x:v.x,z:v.z};let dry=0,top=0,far=0;window.quick(14,['KeyW','ShiftLeft'],()=>{if(!window.wet(v))dry++;top=Math.max(top,v.speed);far=Math.max(far,Math.hypot(v.x-p.x,v.z-p.z))});return {dry,top:+top.toFixed(1),far:Math.round(far)}})
    await save('run')
    facts.turn=await page.evaluate(()=>{const v=window.CountyQA.game.vehicle;let dry=0;const y=v.yaw;window.quick(5,['KeyW','KeyA'],()=>{if(!window.wet(v))dry++});return {dry,turned:+(v.yaw-y).toFixed(2)}});await save('turn')
    // Ramming about for a minute: never dry, never stuck for good.
    facts.rough=await page.evaluate(()=>{const v=window.CountyQA.game.vehicle;let dry=0,still=0,most=0;const keys=[['KeyW','ShiftLeft'],['KeyW','KeyD'],['KeyS','KeyA'],['KeyW','KeyA','ShiftLeft'],['KeyS'],['KeyW']];for(let i=0;i<18;i++){const p={x:v.x,z:v.z};window.quick(3.5,keys[i%6],()=>{if(!window.wet(v))dry++});if(Math.hypot(v.x-p.x,v.z-p.z)<.5)still++;else still=0;most=Math.max(most,still)}return {dry,stuckTurns:most}})
    facts.traffic=await page.evaluate(()=>{const g=window.CountyQA.game,seen=new Map(),out={dry:0,overlap:0,kinds:{}};const t=performance.now();window.quick(60,[],()=>{for(const b of g.boats){if(!b.ai)continue;if(!window.wet(b))out.dry++;const s=seen.get(b)||{x:b.x,z:b.z,b,far:0};s.far=Math.max(s.far,Math.hypot(b.x-s.x,b.z-s.z));seen.set(b,s);for(const c of g.boats)if(c!==b&&Math.hypot(c.x-b.x,c.z-b.z)<2.5)out.overlap++}});out.frame=+((performance.now()-t)/1800).toFixed(2);out.boats=seen.size;out.moved=[...seen.values()].filter(s=>s.far>25).length;out.anchored=[...seen.values()].filter(s=>s.b.anchored).length;for(const s of seen.values())out.kinds[s.b.type]=(out.kinds[s.b.type]||0)+1;return out})
    await page.evaluate(()=>{const q=window.CountyQA,g=q.game,b=g.boats.filter(b=>b.ai).sort((a,b)=>Math.hypot(a.x-g.body.x,a.z-g.body.z)-Math.hypot(b.x-g.body.x,b.z-g.body.z))[0];if(!b)return;q.cam.switch(g,'drone');q.cam.phone=false;Object.assign(g.drone,{x:b.x-Math.sin(b.yaw+.8)*30,z:b.z-Math.cos(b.yaw+.8)*30,y:9});q.cam.heading=b.yaw+.8;q.cam.alt=.2;window.quick(.3)})
    await save('traffic');await page.evaluate(()=>{const q=window.CountyQA;if(q.game.drone)q.cam.switch(q.game,null);q.cam.switch(q.game,'street')})
    // Straight out over the longest open water, far past the streets loaded first.
    facts.far=await page.evaluate(async()=>{
      const q=window.CountyQA,g=q.game;if(!g.watchSun(false))return 'no open water'
      const v=g.vehicle,start={x:v.x,z:v.z},from=g.world;let worlds=0,was=from,dry=0,most=0,wild=0
      await window.go(+(window.sail||50),['KeyW','ShiftLeft'],()=>{if(g.world!==was){worlds++;was=g.world;if(!was.segments.length)wild++}if(g.world.water&&!window.wet(v))dry++;most=Math.max(most,Math.hypot(v.x-start.x,v.z-start.z))})
      return {km:+(most/1000).toFixed(2),worlds,wild,dry,said:g.notice?.text}
    })
    await save('far')
    facts.ashore=await page.evaluate(()=>{const g=window.CountyQA.game,w=g.world,v=g.vehicle;let best=null
      for(let d=0;d<900&&!best;d+=8)for(let a=0;a<32&&!best;a++){const p={x:v.x+Math.sin(a*Math.PI/16)*d,z:v.z+Math.cos(a*Math.PI/16)*d};if(Number.isNaN(w.water.maskAt(p.x,p.z))||![0,1,2,3,4,5,6,7].some(k=>Number.isNaN(w.water.maskAt(p.x+Math.sin(k*Math.PI/4)*9,p.z+Math.cos(k*Math.PI/4)*9))))continue;best=p}
      if(!best)return 'no shore near';Object.assign(v,best,{speed:0,vx:0,vz:0});window.quick(1);g.interact();window.quick(.5)
      const car=g.cars.find(c=>c.owned);return {onFoot:!g.vehicle,dry:!window.wet(g.player),said:g.notice?.text,car:car?Math.round(Math.hypot(car.x-g.player.x,car.z-g.player.z)):null}})
    await save('ashore')
  }
  facts.sun=[]
  for(const [name,dawn] of [['sunset',false],['sunrise',true]]){
    const ok=await page.evaluate(async dawn=>{const q=window.CountyQA,g=q.game;if(g.drone)q.cam.switch(g,null);const c=g.world.center;if(!g.vehicle)Object.assign(g.player,{x:c.x,z:c.z});if(!g.watchSun(dawn))return false;q.cam.switch(g,'street');q.cam.heading=g.vehicle.yaw;q.cam.alt=.1;q.cam.cut=true;window.quick(1);return g.timeText},dawn)
    facts.sun.push(ok);if(ok){await save(name);await page.evaluate(()=>window.quick(45));await save(name+'-later')}
  }
  facts.portal=await page.evaluate(async()=>{const q=window.CountyQA,g=q.game,v=g.vehicle;if(!v?.boat)return null;const p={x:v.x,z:v.z};g.vehicle=null;g.boats=[];const c=g.cars.find(c=>c.owned);if(c){g.vehicle=c}q.cam.switch(g,'drone');Object.assign(g.drone,{...p,y:120});await window.go(1.5);q.act('land');await window.go(12,[],()=>!g.crossing);await window.go(.6);return {type:g.vehicle?.type,drone:!!g.drone,said:g.notice?.text,carries:!!g.vehicle?.carries}})
  await save('portal')
  facts.errors=errors.slice(0,3);console.log(JSON.stringify(facts));await page.close()
}
for(const id of process.argv.slice(2).length?process.argv.slice(2):Object.keys(places))await visit(id).catch(e=>console.log(id,'failed',String(e).slice(0,500)))
await browser.close()
