// Water in real towns: pictures from the air and the shore, a car driven at the water, and every bridge over it.
//   PAGE=build.html SHOTS=dir node scripts/water-check.mjs palmetto chicago ...   ANYTOWN_GPU=1, BROWSER=path
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/water',places={palmetto:[27.505,-82.572],galveston:[29.296,-94.79],pittsburgh:[40.4406,-79.9959],sanfrancisco:[37.8019,-122.4165],
  chicago:[41.89,-87.62],neworleans:[29.951,-90.063],manhattan:[40.7061,-74.0003],miami:[25.7743,-80.1853],phoenix:[33.4335,-111.9335],minneapolis:[44.9795,-93.2636],venice:[45.4371,12.3326]}
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
async function visit(id){
  const [lat,lon]=places[id],page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));url.searchParams.set('qa','1');url.searchParams.set('quality','high')
  await page.goto(url.href,{timeout:60000});await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
  await page.evaluate(()=>window.CountyQA.act('towns'))
  await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
  await page.getByRole('button',{name:'Search',exact:true}).click()
  await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
  await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.002,lat,{timeout:60000})
  const {shots,...facts}=await page.evaluate(()=>{
    const q=window.CountyQA,g=q.game,w=g.world,shots={},keep=n=>{shots[n]=q.view.r.domElement.toDataURL('image/jpeg',.88)},wet=w.water?.wetAt||((x,z)=>w.water&&!Number.isNaN(w.water.maskAt(x,z)))
    if(!w.water)return {shots,water:false}
    g.setDate('2026-06-12');g.setHour(15.5);g.changeWeather('Clear');[g.cloud,g.rain,g.fog,g.wet]=[.12,0,0,0]
    const y=(x,z)=>w.relief?.(x,z)||0,stops=p=>w.water.stops(p),L=w.limit
    // Shore points near the middle: dry here, open water for 60 metres ahead.
    const shores=[]
    for(let x=-900;x<=900;x+=20)for(let z=-900;z<=900;z+=20)if(!wet(x,z))for(let k=0;k<8;k++){
      const yaw=k*Math.PI/4,at=d=>[x+Math.sin(yaw)*d,z+Math.cos(yaw)*d]
      if([30,40,50,60,75,90].every(d=>stops({x:at(d)[0],z:at(d)[1]}))&&![...w.solids.near({x,z},6)].length)shores.push({x,z,yaw,far:Math.hypot(x,z)})
    }
    shores.sort((a,b)=>a.far-b.far)
    if(!g.vehicle)g.enter(g.cars.find(c=>!c.animal)||g.cars[0])
    const press=(code,on)=>window.dispatchEvent(new window.KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))
    // Full throttle at the water from a dozen places.
    let runs=0,afloat=0,deepest=0
    for(const s of shores.filter((_,i)=>i%Math.max(1,Math.floor(shores.length/12))===0).slice(0,12)){
      Object.assign(g.vehicle,{x:s.x,z:s.z,yaw:s.yaw,heading:s.yaw,speed:0,deck:0});runs++
      press('KeyW',true);let swam=0
      for(let i=0;i<150;i++){q.frame(1/30);if(stops(g.vehicle))swam++}
      press('KeyW',false);if(runs===1){for(let i=0;i<20;i++)q.frame(1/30);keep('edge')};if(swam)afloat++;deepest=Math.max(deepest,swam)
    }
    // Dropped in the middle of the water: the car must find a road again.
    const mid=shores[0]&&{x:shores[0].x+Math.sin(shores[0].yaw)*75,z:shores[0].z+Math.cos(shores[0].yaw)*75}
    let rescued=null
    if(mid){Object.assign(g.vehicle,{...mid,speed:0,deck:0});press('KeyW',true);for(let i=0;i<60;i++)q.frame(1/30);press('KeyW',false);rescued=!stops(g.vehicle)}
    // Every street over water must let a car through from end to end.
    let spans=0,sunk=0;const shut=[]
    for(const s of w.segments){
      let over=false
      for(let d=0;d<=s.len;d+=4){const t=d/s.len,p={x:s.a.x+(s.b.x-s.a.x)*t,z:s.a.z+(s.b.z-s.a.z)*t}
        if(p.x<L.x0+5||p.x>L.x1-5||p.z<L.z0+5||p.z>L.z1-5)continue
        if(wet(p.x,p.z)){over=true;for(const side of [-1,0,1])if(stops({x:p.x+Math.cos(s.yaw)*side*s.width*.45,z:p.z-Math.sin(s.yaw)*side*s.width*.45})){shut.push(s.name||s.kind);break}}}
      if(over)spans++
      if(!s.bridge&&w.relief)for(const n of [s.a,s.b])if(wet(n.x,n.z)&&y(n.x,n.z)<w.water.levelAt(n.x,n.z)-.05){sunk++;break}
    }
    const drowned=w.buildings.filter(b=>wet(b.x,b.z)).length,swimmers=g.pedestrians?.filter(p=>stops(p)).length,cars=g.cars.filter(c=>stops(c)).length
    let under=0;for(const s of w.segments)if(!s.bridge)for(const n of [s.a,s.b])if(!wet(n.x,n.z)){const m=w.water.levelNear(n,25);if(m!==null&&w.relief&&y(n.x,n.z)<m-.6)under++}
    const s=shores.find(s=>s.far>30)||shores[0]
    if(s){
      g.leave();Object.assign(g.player,{x:s.x,z:s.z,yaw:s.yaw,deck:0,hidden:false});Object.assign(q.cam,{heading:s.yaw,cut:true,lookUntil:1e9});q.cam.switch(g,'first')
      for(let i=0;i<40;i++)q.frame(1/30)
      keep('shore')
      const t0=performance.now();for(let i=0;i<60;i++)q.frame(1/30);var ms=(performance.now()-t0)/60
    }
    return {shots,kinds:[...new Set(w.water.areas.map(a=>a.kind))].join(' '),creeks:w.water.lines.length,shores:shores.length,runs,afloat,rescued,spans,shut:[...new Set(shut)].slice(0,8),drowned,swimmers,cars,roadsBelowWaterNearby:under,sunk,frameMs:+(ms||0).toFixed(1),shoreAt:s}
  })
  // From the air, as the drone sees it.
  const above=await page.evaluate(s=>{
    const q=window.CountyQA,g=q.game
    if(!s)return null
    const y=g.world.relief?.(s.x,s.z)||0
    if(!g.drone)q.act('drone')
    if(!g.drone)return {data:null}
    const back=170;Object.assign(g.drone,{x:s.x-Math.sin(s.yaw)*back,z:s.z-Math.cos(s.yaw)*back,y:y+120,yaw:s.yaw});Object.assign(q.cam,{heading:s.yaw,cut:true,lookUntil:1e9})
    for(let i=0;i<40;i++)q.frame(1/30)
    return {data:q.view.r.domElement.toDataURL('image/jpeg',.88)}
  },facts.shoreAt).catch(e=>({why:String(e).slice(0,200)}))
  if(above?.data)shots.air=above.data
  for(const [n,d] of Object.entries(shots))writeFileSync(`${dir}/${id}-${n}.jpg`,Buffer.from(d.split(',')[1],'base64'))
  delete facts.shoreAt
  await page.close()
  console.log(JSON.stringify({id,...facts,air:above?.why||!!above?.data,errors}))
  if(errors.length||facts.afloat||facts.shut?.length||facts.rescued===false)process.exitCode=1
}
for(const id of process.argv.slice(2).length?process.argv.slice(2):Object.keys(places))await visit(id).catch(e=>{process.exitCode=1;console.log(id,String(e).slice(0,500))})
await browser.close()
