// The way across the Golden Gate: road trips from around the bridge must take it and arrive, tunnels must
// lead through, and the bridge is pictured from the shore, the road, the water and the air.
//   PAGE=build.html SHOTS=dir node scripts/gate-check.mjs vista alexander pictures ...   ANYTOWN_GPU=1, BROWSER=path
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/gate',places={vista:[37.8322,-122.4797],alexander:[37.8405,-122.4835],baker:[37.8352,-122.4775],headlands:[37.8338,-122.4995],sausalito:[37.8591,-122.4853],crissy:[37.8050,-122.4668],pictures:[37.8322,-122.4797],
  fortpitt:[40.4290,-80.0265],boston:[42.3530,-71.0560],midtown:[40.7625,-73.9990]}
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
  const facts={id}
  if(id==='pictures'){
    const views={ // eye and aim as [lat, lon, metres above the sea], and the hour
      photo:[[37.83155,-122.47905,74],[37.8262,-122.4796,88],12],shore:[[37.8327,-122.4776,6],[37.8240,-122.4790,75],10],deck:[[37.8290,-122.47962,75],[37.8200,-122.4786,92],14],
      crissy:[[37.8065,-122.4680,5],[37.8190,-122.4785,85],17],sunset:[[37.8120,-122.4600,18],[37.8197,-122.4786,90],'dusk'],under:[[37.8235,-122.4800,4],[37.8150,-122.4780,70],11],
      point:[[37.8102,-122.4752,14],[37.8104,-122.4776,45],10],air:[[37.8330,-122.4900,420],[37.8180,-122.4780,50],15],night:[[37.8312,-122.4762,30],[37.8225,-122.4790,90],22]}
    for(const [name,[eye,aim,hour]] of Object.entries(views)){
      const data=await page.evaluate(async({eye,aim,hour})=>{
        const q=window.CountyQA,g=q.game,{scale,ox,oy}=g.world.projection,sea=-g.world.land.datum
        const at=([lat,lon,y])=>({x:((lon+180)/360*16384-ox)*scale,z:((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192-oy)*scale,y:y+sea})
        g.setHour(hour);const p=at(eye),t=at(aim)
        if(!g.drone)q.cam.switch(g,'drone')
        Object.assign(g.drone,{x:p.x,z:p.z,y:Math.max(6,p.y-sea)});await window.go(1.2)
        for(let i=0;i<300&&(q.pending||Math.max(Math.abs(p.x-g.world.center.x),Math.abs(p.z-g.world.center.z))>900);i++)await window.go(.1)
        Object.assign(g.drone,{x:p.x,z:p.z});await window.go(.6)
        const focus={x:p.x,z:p.z,deck:0,yaw:0}
        q.view.render(g,{pos:p,target:t,fov:48,focus});q.view.render(g,{pos:p,target:t,fov:48,focus})
        return q.view.r.domElement.toDataURL('image/jpeg',.9)
      },{eye,aim,hour})
      writeFileSync(`${dir}/${name}.jpg`,Buffer.from(data.split(',')[1],'base64'))
    }
  }else if(places[id][0]>37&&places[id][0]<38){
    const goal=id==='crissy'?['Sausalito',37.8591,-122.4853]:['San Francisco',37.7955,-122.4058]
    facts.trip=await page.evaluate(async([name,lat,lon])=>{
      const q=window.CountyQA,g=q.game,{scale,ox,oy}=g.world.projection
      const to={name,town:true,x:((lon+180)/360*16384-ox)*scale,z:((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192-oy)*scale}
      if(!g.vehicle){const c=g.cars.find(v=>v.owned);g.vehicle=c;Object.assign(g.player,{x:c.x,z:c.z})}
      g.roadTrip([to]);const out={problem:g.startTrip(),km:0,bridge:0,low:999,high:0,bores:0,stops:[]},began=performance.now()
      let was=g.bore,last={x:g.focus.x,z:g.focus.z},jump=0,y=null
      for(;performance.now()-began<75000&&g.target;){
        for(let i=0;i<8;i++){
          q.frame(1/30)
          const d=Math.hypot(g.focus.x-last.x,g.focus.z-last.z);last={x:g.focus.x,z:g.focus.z};if(d<20)out.km+=d/1000
          if(g.bore&&!was)out.bores++;was=g.bore
          if(g.street.startsWith('Golden Gate Bridge')&&g.world.streets.near(g.focus,6).size!==0&&g.focus.deck>12){out.bridge+=d;const h=g.world.relief(g.focus.x,g.focus.z)+g.focus.deck+g.world.land.datum;out.low=Math.min(out.low,h);out.high=Math.max(out.high,h);if(y!==null&&d<20)jump=Math.max(jump,Math.abs(h-y));y=h}else y=null
          if(!window.half&&out.bridge>900){window.half=1;q.cam.switch(g,'street');for(let k=0;k<20;k++)q.frame(1/60);window.picture=q.view.r.domElement.toDataURL('image/jpeg',.88)}
        }
        if(!g.autopilot&&g.target&&!g.bore){out.stops.push((g.notice?.text||'').slice(0,60)+' @'+Math.round(g.focus.x)+','+Math.round(g.focus.z));if(out.stops.length>12)break;await window.go(1);const e=g.startTrip();if(e){out.stops.push(e);break}}
        await new Promise(r=>setTimeout(r,q.pending?60:0))
      }
      return {...out,km:+out.km.toFixed(1),bridge:Math.round(out.bridge),low:+out.low.toFixed(1),high:+out.high.toFixed(1),jump:+jump.toFixed(2),arrived:!g.target,left:g.target?Math.round(Math.hypot(g.target.x-g.focus.x,g.target.z-g.focus.z)):0,seconds:Math.round((performance.now()-began)/1000)}
    },goal)
    const seen=await page.evaluate(()=>window.picture);if(seen)writeFileSync(`${dir}/${id}-crossing.jpg`,Buffer.from(seen.split(',')[1],'base64'))
  }
  // Every mouth of every tunnel nearby: drive in, come out on a road.
  if(id!=='pictures')facts.tunnels=await page.evaluate(()=>{
    const q=window.CountyQA,g=q.game,out={mouths:g.world.mouths.length,tried:0,through:0,bad:[]}
    if(!g.vehicle){const c=g.cars.find(v=>v.owned);if(c)g.vehicle=c}
    g.setTarget(null);const v=g.vehicle;if(!v)return 'no car'
    const world=g.world
    for(const m of world.mouths.filter(m=>m.ways.length&&Math.min(m.x-world.limit.x0,world.limit.x1-m.x,m.z-world.limit.z0,world.limit.z1-m.z)>30).slice(0,14)){
      if(g.world!==world)break
      const s=Math.sin(m.yaw),c=Math.cos(m.yaw),o=m.road.laneOffset||0;out.tried++
      const near=m.road.a===m.node?0:1,top=m.road.top?m.road.top.at(near?-1:0)-world.relief(m.x,m.z):0
      Object.assign(v,{x:m.x-s*5-c*o,z:m.z-c*5+s*o,yaw:m.yaw,heading:m.yaw,speed:9,deck:Math.max(0,top),slide:null,spin:0,knock:null})
      g.cars=g.cars.filter(k=>k===v||Math.hypot(k.x-v.x,k.z-v.z)>25)
      let into=false,done=false
      let d=999,road=false
      const w=m.ways[0].mouth
      window.quick(4,['KeyW'],()=>{if(g.bore)into=true;else if(into&&!done){done=true;d=Math.hypot(v.x-w.x,v.z-w.z);road=g.onRoad}})
      if(done&&d<40&&road)out.through++;else out.bad.push([m.name,Math.round(m.x),Math.round(m.z),into,done,Math.round(d),road].join(' '))
    }
    return out
  })
  if(id!=='pictures'&&facts.tunnels.tried)writeFileSync(`${dir}/${id}-mouth.jpg`,Buffer.from((await page.evaluate(()=>{
    const q=window.CountyQA,g=q.game,m=g.world.mouths.find(m=>m.ways.length&&m.width>=8)||g.world.mouths.find(m=>m.ways.length),s=Math.sin(m.yaw),c=Math.cos(m.yaw)
    Object.assign(g.vehicle,{x:m.x-s*17-c*2,z:m.z-c*17+s*2,yaw:m.yaw,heading:m.yaw,speed:0,deck:Math.max(0,m.road.top?m.road.top.at(m.road.a===m.node?0:-1)-g.world.relief(m.x,m.z):0)});q.cam.switch(g,'street');q.cam.heading=m.yaw;q.cam.cut=true;window.quick(1);return window.shot()
  })).split(',')[1],'base64'))
  console.log(JSON.stringify({...facts,errors}));await page.close()
}
await Promise.all(process.argv.slice(2).map(id=>visit(id).catch(e=>console.log(JSON.stringify({id,failed:String(e).slice(0,500)})))))
await browser.close()
