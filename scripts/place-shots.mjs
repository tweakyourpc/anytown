// Pictures of real public buildings and shopping streets, to judge whether each looks like what it is.
//   SHOTS=dir node scripts/place-shots.mjs lexington sarasota ...     PAGE=other.html pictures another build from the same places
import {createRequire} from 'node:module'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/places',tag=process.env.TAG||'new',gpu=process.env.ANYTOWN_GPU==='1'
const towns={lexington:[38.048,-84.497],sarasota:[27.336,-82.538],bradenton:[27.497,-82.573],savannah:[32.079,-81.091],dayton:[39.759,-84.191],
  gettysburg:[39.831,-77.231],marfa:[30.309,-104.021],oxford:[34.366,-89.519],madison:[43.073,-89.383],boise:[43.616,-116.202],tucson:[32.222,-110.971],brooklyn:[40.692,-73.987]}
const wanted=(process.env.KINDS||'courthouse,cityhall,police,fire,library,post,shops').split(',')
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch(gpu?{...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer']}:
  {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
async function visit(id){
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'}),errors=[],[lat,lon]=towns[id]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error'&&!/CORS|ERR_FAILED|Failed to load/.test(m.text()))errors.push(m.text().slice(0,600))})
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'))
  url.searchParams.set('qa','1');url.searchParams.set('quality','high')
  await page.goto(url.href,{timeout:60000})
  await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
  await page.evaluate(()=>window.CountyQA.act('towns'))
  await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
  await page.getByRole('button',{name:'Search',exact:true}).click()
  await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
  await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.01,lat,{timeout:60000})
  await page.addStyleTag({content:'body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}'})
  const file=`${dir}/${id}-spots.json`,spots=existsSync(file)?JSON.parse(readFileSync(file)):null
  const {found,count,sheet}=await page.evaluate(([wanted,spots])=>{
    const q=window.CountyQA,w=q.game.world,out=spots||{}
    if(!spots)for(const kind of wanted){
      if(kind==='sign'){
        const p=w.props.filter(p=>p.type==='distancesign').sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0]
        if(p)out[kind]={name:p.rows.map(r=>r.join(' ')).join(', '),x:p.x+Math.sin(p.yaw)*15-Math.cos(p.yaw)*3,z:p.z+Math.cos(p.yaw)*15+Math.sin(p.yaw)*3,tx:p.x,tz:p.z,h:10}
        continue
      }
      const fits=b=>b.front&&b.look&&(kind==='shops'?b.look.type==='shop'&&b.name&&b.shops?.length>1:b.look.place===kind)
      const far=b=>Math.hypot(b.x-w.spawn.x,b.z-w.spawn.z),size=b=>Math.min(3,(b.x1-b.x0)*(b.z1-b.z0)/700)
      const b=w.buildings.filter(b=>fits(b)&&far(b)<900).sort((a,c)=>kind==='shops'?c.shops.length-a.shops.length:size(c)-size(a)||far(a)-far(c))[0]
      if(!b)continue
      // From across the street, a little to one side of the wall with the door, with nothing in between.
      const n=b.points.length,i=b.look.face,p=b.points[i],e=b.points[(i+1)%n],yaw=b.look.yaw
      const s={x:(p.x+e.x)/2,z:(p.z+e.z)/2,w:Math.hypot(e.x-p.x,e.z-p.z)},far0=kind==='shops'||kind==='bar'||kind==='hair'||kind==='bank'?15:Math.min(34,Math.max(14,s.w*.62+b.height*.55))
      const within=(p,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i].z>p.z)!==(r[j].z>p.z)&&p.x<(r[j].x-r[i].x)*(p.z-r[i].z)/(r[j].z-r[i].z)+r[i].x)c=!c;return c}
      let spot=null
      for(const back of [far0,far0*.75,far0*.55,8])for(const side of [.42,-.42,.1,-.8,.8]){
        if(spot)break
        const at={x:s.x+Math.sin(yaw)*back+Math.cos(yaw)*side*back,z:s.z+Math.cos(yaw)*back-Math.sin(yaw)*side*back}
        const clear=Array.from({length:14},(_,k)=>({x:s.x+Math.sin(yaw)*.6+(at.x-s.x)*k/13,z:s.z+Math.cos(yaw)*.6+(at.z-s.z)*k/13})).every(q=>!w.buildings.some(o=>q.x>o.x0-1&&q.x<o.x1+1&&q.z>o.z0-1&&q.z<o.z1+1&&within(q,o.points)))
        if(clear)spot=at
      }
      if(spot)out[kind]={name:b.name,...spot,tx:s.x,tz:s.z,h:b.height}
    }
    const count={}
    for(const b of w.buildings)if(b.look?.place)count[b.look.place]=(count[b.look.place]||0)+1
    return {found:out,count,sheet:q.view.book?.used}
  },[wanted,spots])
  for(const [kind,s] of Object.entries(found)){
    if(!wanted.includes(kind))continue
    const data=await page.evaluate(s=>{
      const q=window.CountyQA,g=q.game,w=g.world
      g.setDate('2026-06-12');g.setHour(s.hour||15);g.changeWeather('Clear');[g.cloud,g.rain,g.fog,g.wet]=[.15,0,0,0]
      q.cam.switch(g,'street');Object.assign(g.player,{x:s.x,z:s.z});q.cam.heading=Math.atan2(s.tx-s.x,s.tz-s.z);q.cam.lookUntil=1e9;q.cam.cut=true
      for(let i=0;i<50;i++)q.frame(.05)
      g.player.hidden=true
      const ground=(x,z)=>w.terrainHeight?.(x,z)||0,y=Math.max(ground(s.x,s.z),ground(s.tx,s.tz))
      const c={...q.cam.previous,pos:{x:s.x,y:y+2.6,z:s.z},target:{x:s.tx,y:y+Math.min(s.h*.45,7),z:s.tz},focus:{x:s.tx,z:s.tz},fov:62}
      for(let i=0;i<30;i++)q.view.render(g,c,null)
      return q.view.r.domElement.toDataURL('image/jpeg',.9)
    },{...s,hour:Number(process.env.HOUR)||0})
    writeFileSync(`${dir}/${id}-${kind}-${tag}.jpg`,Buffer.from(data.split(',')[1],'base64'))
  }
  if(!spots&&Object.keys(found).length)writeFileSync(file,JSON.stringify(found))
  const full=await page.evaluate(()=>({used:window.CountyQA.view.book?.used,missed:window.CountyQA.view.book?.missed||0,signs:window.CountyQA.game.world.props.filter(p=>p.type==='distancesign').map(p=>p.rows.map(r=>r.join(' ')).join(', ')).slice(0,8)}))
  console.log(JSON.stringify({id,full,places:Object.fromEntries(Object.entries(found).map(([k,v])=>[k,v.name])),count,sheet,errors:[...new Set(errors)].slice(0,3)}))
  await page.close()
  return !errors.length
}
const fine=await Promise.all(process.argv.slice(2).map(id=>visit(id).catch(e=>{console.log(id,String(e).slice(0,500))})))
await browser.close()
if(!fine.every(Boolean))process.exitCode=1
