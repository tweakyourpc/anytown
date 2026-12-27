// Who is on the water in real places: what the rules allow, which boats come out on a July day, at night
// and in snow, what a player may launch, and close pictures of the craft.
//   PAGE=build.html SHOTS=dir node scripts/paddle-check.mjs merced crater ...   ANYTOWN_GPU=1, BROWSER=path
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/paddle',places={merced:[37.7431,-119.5905],tenaya:[37.8327,-119.4634],jenny:[43.7525,-110.7225],crater:[42.9121,-122.1431],sarasota:[27.3315,-82.5465],lewis:[44.72,-110.4998],pond:[40.6602,-73.9702]}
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
    const q=window.CountyQA,g=q.game
    window.quick=(seconds,keys=[])=>{const press=(code,on)=>window.dispatchEvent(new window.KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}));for(const k of keys)press(k,true);for(let i=0;i<seconds*30;i++)q.frame(1/30);for(const k of keys)press(k,false)}
    window.shot=()=>{q.frame(1/60);return q.view.r.domElement.toDataURL('image/jpeg',.88)}
    window.fleet=()=>{const n={};for(const b of g.boats)if(b.ai)n[b.type]=(n[b.type]||0)+1;return n}
    g.setDate('2026-07-15');g.setHour(14);g.changeWeather('Clear')
  })
  const save=async name=>writeFileSync(`${dir}/${id}-${name}.jpg`,Buffer.from((await page.evaluate(()=>window.shot())).split(',')[1],'base64'))
  // To the nearest shore where the water is wide enough to be of use.
  const facts={id,...await page.evaluate(()=>{
    const q=window.CountyQA,g=q.game,w=g.world;if(g.vehicle)g.leave()
    if(!w.water?.tiles)return {park:w.park,water:false}
    let tried=0
    for(let d=0;d<1500&&tried<80;d+=16)for(let a=0;a<24&&tried<80;a++){
      const p={x:Math.sin(a*Math.PI/12)*d,z:Math.cos(a*Math.PI/12)*d};if(!Number.isNaN(w.water.maskAt(p.x,p.z)))continue
      if(![0,1,2,3,4,5,6,7].some(k=>!Number.isNaN(w.water.maskAt(p.x+Math.sin(k*Math.PI/4)*8,p.z+Math.cos(k*Math.PI/4)*8))))continue
      Object.assign(g.player,p,{deck:0});g.shore=null;tried++
      const o=g.prompt();if(o?.kind!=='launch')continue
      const s=o.object;window.start={...p};window.quick(8)
      const day=window.fleet();g.setHour(23);window.quick(4);const night=window.fleet()
      g.setHour(14);g.changeWeather('Snow');window.quick(4);const snow=window.fleet();g.changeWeather('Clear');window.quick(6)
      return {park:w.park,tried,label:o.label,type:s.type,closed:s.closed,at:[Math.round(p.x),Math.round(p.z)],day,night,snow}
    }
    return {park:w.park,tried,label:null}
  })}
  if(facts.type){
    await page.evaluate(()=>{const q=window.CountyQA,g=q.game;Object.assign(g.player,window.start);g.shore=null;g.interact();q.cam.switch(g,'street');q.cam.heading=(g.vehicle?.yaw||0)+.7;q.cam.cut=true;window.quick(1)})
    facts.said=await page.evaluate(()=>window.CountyQA.game.notice?.text||document.querySelector('#toast,#message,[role=status]')?.textContent||'')
    await save('launch');await page.evaluate(()=>{window.quick(6.4,['KeyW','ShiftLeft'])});await save('under-way')
    facts.speed=await page.evaluate(()=>+window.CountyQA.game.vehicle.speed.toFixed(2))
    // Beside each kind of craft that came out.
    facts.craft=await page.evaluate(()=>[...new Set(window.CountyQA.game.boats.filter(b=>b.ai).map(b=>b.type))])
    for(const type of facts.craft.filter(t=>['kayak','canoe','raft','inflatable'].includes(t))){
      const ok=await page.evaluate(type=>{const q=window.CountyQA,g=q.game,b=g.boats.find(b=>b.ai&&b.type===type);if(!b)return false;const v=g.vehicle;g.boats=g.boats.filter(o=>o===b||o===v);g.boatCheck=1e9
        Object.assign(v,{x:b.x-Math.sin(b.yaw+1.9)*5.5,z:b.z-Math.cos(b.yaw+1.9)*5.5,vx:0,vz:0,speed:0});Object.assign(g.player,{x:v.x,z:v.z});g.boatCheck=g.time+1e6;q.cam.heading=b.yaw+1.9;q.cam.cut=true;window.quick(.7);g.boatCheck=0;return true},type)
      if(ok)await save(type);await page.evaluate(()=>window.quick(8))
    }
  }else await save('shore')
  facts.errors=errors.slice(0,3);console.log(JSON.stringify(facts));await page.close()
}
const list=process.argv.slice(2).length?process.argv.slice(2):Object.keys(places)
const next=async()=>{for(let id;id=list.shift();)await visit(id).catch(e=>console.log(id,'failed',String(e).slice(0,500)))}
await Promise.all([next(),next()]);await browser.close()
