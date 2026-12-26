// Guardrails in real towns: a car rammed into them at every angle, on wheels and on foot, under the bridge
// and out of the car. Nothing may leave a bridge, nothing may get stuck, and nobody may float.
//   PAGE=build.html SHOTS=dir node scripts/rail-check.mjs palmetto pittsburgh ...   ANYTOWN_GPU=1, BROWSER=path
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/rails',places={palmetto:[27.5049,-82.5745],pittsburgh:[40.4406,-79.9959],miami:[25.7743,-80.1853],manhattan:[40.7061,-74.0003],
  chicago:[41.89,-87.62],portland:[45.5205,-122.669],neworleans:[29.951,-90.063],galveston:[29.296,-94.79]}
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
async function visit(id){
  const [lat,lon]=places[id],page=await browser.newPage({viewport:{width:960,height:540}}),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));url.searchParams.set('qa','1')
  await page.goto(url.href,{timeout:60000});await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
  await page.evaluate(()=>window.CountyQA.act('towns'))
  await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
  await page.getByRole('button',{name:'Search',exact:true}).click()
  await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
  await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.002,lat,{timeout:60000})
  const {shots,...facts}=await page.evaluate(()=>{
    const q=window.CountyQA,g=q.game,w=g.world,shots={},keep=n=>{shots[n]=q.view.r.domElement.toDataURL('image/jpeg',.88)}
    g.setHour(15);g.changeWeather('Clear')
    const press=(code,on)=>window.dispatchEvent(new window.KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))
    const ground=p=>w.relief?.(p.x,p.z)||0,lay=(s,t)=>s.graded?(()=>{const l=s.ground?s.top:s.rise,at=t*(l.length-1),i=Math.min(l.length-2,Math.floor(at)),h=l[i]+(l[i+1]-l[i])*(at-i);return s.ground?h-ground({x:s.a.x+(s.b.x-s.a.x)*t,z:s.a.z+(s.b.z-s.a.z)*t}):h})():0
    const high=w.segments.filter(s=>s.bridge&&s.graded&&s.len>12&&s.width>=5&&Math.hypot(s.x,s.z)<1200&&lay(s,.5)>3).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))
    const pick=high.filter((_,i)=>i%Math.max(1,Math.floor(high.length/8))===0).slice(0,8)
    if(!g.vehicle)g.enter(g.cars.find(c=>!c.animal)||g.cars[0])
    const out={bridges:high.length,rams:0,fell:0,stuck:0,passed:[],walks:0,walkFell:0,exits:0,exitFell:0,noExit:0,drops:0,lost:0}
    const abs=p=>ground(p)+(p.deck||0)
    const near=p=>{let d=1e9;for(const s of w.segments){const l=s.len*s.len,t=Math.max(0,Math.min(1,((p.x-s.a.x)*(s.b.x-s.a.x)+(p.z-s.a.z)*(s.b.z-s.a.z))/l));d=Math.min(d,Math.hypot(p.x-s.a.x-(s.b.x-s.a.x)*t,p.z-s.a.z-(s.b.z-s.a.z)*t)-s.width/2-(s.sidewalk?1.95:0))}return d}
    const put=(s,yaw)=>{for(const c of [...g.cars])if(c!==g.vehicle&&Math.hypot(c.x-s.x,c.z-s.z)<120)g.cars.splice(g.cars.indexOf(c),1)
      const m={x:(s.a.x+s.b.x)/2,z:(s.a.z+s.b.z)/2};Object.assign(g.vehicle,{...m,yaw,heading:yaw,speed:0,deck:lay(s,.5),slide:null,spin:0,knock:null,lift:0});g.ledge=null;g.wedged=0}
    for(const [i,s] of pick.entries())for(const off of [12,35,60,90,-20,-50,-90,150]){
      put(s,s.yaw+off*Math.PI/180);out.rams++
      g.vehicle.speed=[14,20,26][i%3]
      press('KeyW',true);let last=abs(g.vehicle),fell=false,wide=0,at=null
      for(let k=0;k<75;k++){q.frame(1/30);const y=abs(g.vehicle);if(y<last-1.2)fell=true;last=y;if((g.vehicle.deck||0)>1.5){const n=near(g.vehicle);if(n>wide){wide=n;const c=[...w.streets.near(g.vehicle,12)].map(s=>{const l=s.len*s.len,t=((g.vehicle.x-s.a.x)*(s.b.x-s.a.x)+(g.vehicle.z-s.a.z)*(s.b.z-s.a.z))/l,k=Math.max(0,Math.min(1,t));return {d:+(Math.hypot(g.vehicle.x-s.a.x-(s.b.x-s.a.x)*k,g.vehicle.z-s.a.z-(s.b.z-s.a.z)*k)-s.width/2).toFixed(1),t:+t.toFixed(2),len:Math.round(s.len),kind:s.kind,bridge:s.bridge,w:s.width,h:+lay(s,k).toFixed(1)}}).sort((a,b)=>a.d-b.d).slice(0,3);at=c}}}
      press('KeyW',false)
      if(fell)out.fell++;if(wide>.1)out.passed.push([+wide.toFixed(1),off,at])
      if(i===0&&off===35)keep('rail')
      // Away from the rail again under its own power: back up, or carry on.
      const from={x:g.vehicle.x,z:g.vehicle.z};let far=0
      for(const key of ['KeyS','KeyW']){press(key,true);for(let k=0;k<45;k++){q.frame(1/30);far=Math.max(far,Math.hypot(g.vehicle.x-from.x,g.vehicle.z-from.z))}press(key,false)}
      if(far<1.5)out.stuck++
    }
    for(const s of pick.slice(0,5)){
      // Out of the car on the bridge, then on foot straight at both rails.
      put(s,s.yaw);const side=s.width/2-1.5;g.vehicle.x+=Math.cos(s.yaw)*side;g.vehicle.z-=Math.sin(s.yaw)*side;for(let k=0;k<5;k++)q.frame(1/30)
      g.vehicle.speed=0
      const car=g.vehicle,y=abs(car);g.leave();out.exits++
      if(g.vehicle){out.noExit++;continue}
      for(let k=0;k<5;k++)q.frame(1/30)
      if(abs(g.player)<y-1.2)out.exitFell++
      for(const a of [90,-90,45]){
        const heading=s.yaw+a*Math.PI/180;Object.assign(g.player,{x:(s.a.x+s.b.x)/2,z:(s.a.z+s.b.z)/2,deck:lay(s,.5),yaw:heading,speed:0});g.ledge=null
        Object.assign(q.cam,{heading,cut:true,lookUntil:1e9});out.walks++;let last=abs(g.player),fell=false
        press('KeyW',true);press('ShiftLeft',true);for(let k=0;k<150;k++){q.frame(1/30);const y=abs(g.player);if(y<last-1.2)fell=true;last=y}
        press('KeyW',false);press('ShiftLeft',false);if(fell)out.walkFell++
      }
      g.enter(car)
      // Already in the water under the bridge: one touch of the pedals brings it back.
      const m={x:(s.a.x+s.b.x)/2,z:(s.a.z+s.b.z)/2}
      if(!Number.isNaN(w.water?.maskAt(m.x,m.z)??NaN)){
        for(const across of [s.width/2+1.8,-s.width/2-1.8,s.width/2+2.4,-s.width/2-2.4]){Object.assign(g.vehicle,{x:m.x+Math.cos(s.yaw)*across,z:m.z-Math.sin(s.yaw)*across,deck:0,speed:0});g.ledge=null;out.drops++
        press('KeyW',true);for(let k=0;k<60;k++)q.frame(1/30);press('KeyW',false)
        if((g.vehicle.deck||0)<1&&!Number.isNaN(w.water.maskAt(g.vehicle.x,g.vehicle.z)))out.lost++}
      }
    }
    // Nobody stands in the air beside a deck.
    const floating=g.people.filter(p=>(p.deck||0)>1&&near(p)>2.2).length
    return {shots,...out,passed:out.passed.sort((a,b)=>b[0]-a[0]).slice(0,5),people:g.people.length,floating}
  })
  for(const [n,d] of Object.entries(shots))writeFileSync(`${dir}/${id}-${n}.jpg`,Buffer.from(d.split(',')[1],'base64'))
  await page.close()
  console.log(JSON.stringify({id,...facts,errors}))
  if(errors.length||facts.fell||facts.stuck||facts.walkFell||facts.exitFell||facts.lost||facts.floating)process.exitCode=1
}
for(const id of process.argv.slice(2).length?process.argv.slice(2):Object.keys(places))await visit(id).catch(e=>{process.exitCode=1;console.log(id,String(e).slice(0,500))})
await browser.close()
