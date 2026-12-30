import {chromium} from 'playwright'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'

const root=process.env.SHOTS||tmpdir()
const width=Number(process.env.WIDTH||1280),height=Number(process.env.HEIGHT||800)
const gpu=process.env.ANYTOWN_GPU==='1'
const browser=await chromium.launch(gpu?{channel:'chromium',args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer']}:
  {channel:'chrome',chromiumSandbox:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  const mobile=process.argv.includes('touch')
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width,height},hasTouch:mobile,
    reducedMotion:mobile||process.env.MOTION==='1'?'no-preference':'reduce'})
  if(process.argv.includes('lights')){
    const saved={introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1,harvest:73,flags:{coffee:true}}
    await page.addInitScript(data=>localStorage.setItem('anytown-v1',JSON.stringify(data)),saved)
  }
  page.on('pageerror',err=>{console.error(err);errors.push(String(err))})
  // The camera files of this version, which the public site may not have yet.
  await page.route('**/anytown/cameras/*.json',r=>r.fulfill({path:'docs/cameras/'+r.request().url().split('/').pop(),headers:{'Access-Control-Allow-Origin':'*'}}))
  await page.route('**/anytown/energy/*.json',r=>r.fulfill({path:'docs/energy/'+r.request().url().split('/').pop(),headers:{'Access-Control-Allow-Origin':'*'}}))
  // The game is one file, so every request goes to somebody else's server. When one is down or busy that is logged, but it is no fault of the game.
  page.on('console',msg=>{if(msg.type()!=='error')return;const text=msg.text();console.error(text.slice(0,2200));if(!/CORS policy|net::ERR_|status of (429|5\d\d)/.test(text))errors.push(text)})
  const now=performance.now()
  const url=pathToFileURL(resolve('dist/anytown.html'))
  url.searchParams.set('qa','1')
  if(process.argv.includes('wall')){url.searchParams.set('metro','federal-triangle');url.searchParams.set('walk','1')}
  if(process.argv.includes('metro'))url.searchParams.set('metro','smithsonian')
  url.searchParams.set('quality',process.env.QUALITY||'auto')
  await page.goto(url.href,{timeout:90000})
  await page.waitForFunction(()=>document.body.dataset.ready==='true'||document.getElementById('status').innerText.startsWith('Could not'),null,{timeout:90000})
  console.log('Ready',Math.round(performance.now()-now),'ms',await page.evaluate(()=>window.CountyQA?.view.device))
  async function shot(name){
    await page.screenshot({path:root+'/'+name+'.jpg',quality:95,timeout:90000})
    console.log(name,await page.evaluate(()=>window.CountyQA?.view.stats),Math.round(performance.now()-now))
  }
  await shot('main')
  if(process.argv.includes('wall')){
    const {wallWalk}=await import('./wall-walk.mjs')
    await wallWalk(page,shot,mobile)
  }
  if(process.argv.includes('rubbing')){
    const {rubbingWalk}=await import('./rubbing-walk.mjs')
    await rubbingWalk(page,shot,mobile,root)
  }
  if(process.argv.includes('extras')){
    const {wallExtras}=await import('./wall-extras.mjs')
    await wallExtras(page,shot,mobile)
  }
  if(process.argv.includes('metro')){
    const {metroWalk}=await import('./metro-walk.mjs')
    await metroWalk(page,shot)
  }
  if(process.argv.includes('weather')){
    await page.keyboard.press('Escape')
    await page.locator('[data-menu-section=world]').click()
    await page.getByLabel('Units',{exact:true}).selectOption('Imperial')
    await page.getByLabel('Weather source').selectOption('Manual')
    await page.getByLabel('Conditions',{exact:true}).selectOption('Snow')
    await shot('climate')
    await page.keyboard.press('Escape')
    await page.evaluate(()=>{const q=window.CountyQA;q.game.setHour(13);q.frame(2.2)})
    await shot('snow')
    await page.keyboard.press('Escape')
    await page.locator('[data-menu-section=world]').click()
    await page.getByLabel('Weather source').selectOption('Live at game location')
    await page.waitForFunction(()=>!!window.CountyQA.game.report||document.querySelector('#contents').innerText.includes('Update failed'),null,{timeout:16000})
    console.log('Weather',await page.evaluate(()=>window.CountyQA.game.report))
    await shot('live')
    await page.keyboard.press('Escape')
    await page.keyboard.press('F2')
    await page.locator('form input').fill('Sarasota')
    await page.locator('form button').click()
    await page.getByRole('button',{name:/Sarasota, Florida/}).first().click()
    await page.waitForFunction(()=>!!window.CountyQA.game.world.projection,null,{timeout:55000})
    console.log('Plates',await page.evaluate(()=>window.CountyQA.game.cars.filter(v=>v.plate).slice(0,5).map(c=>c.plate)))
    await page.evaluate(()=>{const q=window.CountyQA;q.game.crime('Traffic collision',3);q.frame(.2)})
    await shot('sarasota')
  }
  if(process.argv.includes('gear')){
    await page.keyboard.press('f')
    await page.evaluate(()=>{const q=window.CountyQA;q.game.setTarget(q.game.destinations().find(p=>p.name==='Anytown Farm'));q.frame(.16)})
    await shot('dashboard')
    await page.keyboard.press('b')
    await page.evaluate(()=>window.CountyQA.frame(.03))
    await shot('backup')
    await page.keyboard.press('b')
    await page.keyboard.press('f')
    await page.keyboard.press('y')
    await page.keyboard.press('g')
    await page.evaluate(()=>{const q=window.CountyQA;q.cam.alt=.81;q.frame(.03)})
    await shot('phone')
    await page.keyboard.press('v')
    await page.evaluate(()=>{const q=window.CountyQA;q.game.drone.y=78;q.cam.alt=.55;q.frame(.05)})
    await shot('fpv')
    if(!await page.evaluate(()=>window.CountyQA.game.job?.kind==='survey'&&!window.CountyQA.cam.phone))throw Error('Drone survey missing')
    await page.keyboard.press('y')
  }
  if(process.argv.includes('street')){
    await page.evaluate(()=>{
      const q=window.CountyQA
      q.act("street")
      q.frame(.2)
    })
    await shot('street')
  }
  if(process.argv.includes('play')){
    await page.keyboard.press('f')
    await page.keyboard.down('w')
    await page.evaluate(()=>window.CountyQA.frame(.33))
    await page.keyboard.up('w')
    if(!await page.evaluate(()=>window.CountyQA.game.vehicle?.speed>0))throw Error('Car did not move')
    await page.keyboard.press('m')
    await page.locator('#panel select').selectOption({label:'Anytown Farm'})
    await page.getByText('Start driverless').click()
    if(!await page.evaluate(()=>window.CountyQA.game.autopilot))throw Error('Driverless did not start')
    await page.keyboard.press('Escape')
    await page.locator('[data-menu-section=go]').click()
    await page.locator('form input').fill('Tipton')
    await page.locator('form button').click()
    await page.getByText('Tipton · Iowa · Offline').click()
    await page.waitForFunction(()=>window.CountyQA.game.world.id==='tipton',null,{timeout:60000})
    await shot('tipton')
    await page.setViewportSize({width:390,height:844})
    await page.evaluate(()=>window.CountyQA.frame(.05))
    await shot('narrow')
    await page.keyboard.press('F2')
    await page.locator('form input').fill('National Mall')
    await page.locator('form button').click()
    await page.getByRole('button',{name:/National Mall/}).first().click()
    await page.getByRole('button',{name:'Go there'}).click()
    await page.waitForFunction(()=>window.CountyQA.game.world.id==='washington',null,{timeout:60000})
    await shot('washington')
  }
  if(process.argv.includes('explore')){
    await page.keyboard.press('Escape')
    const modes=await page.getByLabel('Play mode').locator('option').allTextContents()
    if(modes.includes('Action'))throw Error('Action mode should not exist in the fork')
    await page.getByText('Resume',{exact:true}).click()
    await page.evaluate(()=>{
      const q=window.CountyQA,g=q.game
      g.interact({kind:'talk',object:g.people.find(p=>!p.vendor)})
    })
    await shot('talk')
    await page.getByText(/I’ll take it to/).click()
    if(!await page.evaluate(()=>window.CountyQA.game.job?.kind==='errand'))throw Error('Missing errand')
    await page.evaluate(()=>window.CountyQA.game.cancelJob())
    await page.setViewportSize({width:390,height:844})
    await page.keyboard.press('F2')
    await shot('picker')
    await page.keyboard.press('Escape')
  }
  if(process.argv.includes('online')){
    await page.keyboard.press('F2')
    await page.locator('form input').fill('Iowa City')
    await page.locator('form button').click()
    await page.getByRole('button',{name:/Iowa City, Iowa/}).first().click()
    await page.waitForFunction(()=>!!window.CountyQA.game.world.projection,null,{timeout:55000})
    await shot('online')
    const network=await page.evaluate(()=>{
      const g=window.CountyQA.game
      const stops=g.destinations().filter((p,i)=>i%35===0&&Math.hypot(p.x,p.z)>400)
      const routes=stops.map(p=>{g.setTarget(p);return g.path.length})
      g.setTarget(null)
      return [g.world.junctions.length,routes]
    })
    console.log('Network',network)
    if(network[1].filter(n=>n>2).length<5)throw Error('No connected routes')
    if(!process.argv.includes('trip')){
    await page.evaluate(()=>{
      const q=window.CountyQA
      q.game.player.x=950
      q.frame(.016)
    })
    await page.waitForFunction(()=>window.CountyQA.game.world.center.x>0,null,{timeout:50000})
    console.log('Streamed',await page.evaluate(()=>{const w=window.CountyQA.game.world;return [w.center,w.segments.length,w.buildings.length,w.places.length]}))
  }
  }
  if(process.argv.includes('wiki')){
    await page.keyboard.press('l')
    await page.locator('#contents .stack button').first().waitFor({timeout:13000})
    await shot('landmarks')
    await page.locator('#contents .stack button').first().click()
    await page.locator('#contents a').first().waitFor({timeout:15000})
    console.log('Wikipedia',await page.locator('#contents a').first().getAttribute('href'))
    await shot('article')
    await page.getByText(/Directions ·/).click()
    if(!await page.evaluate(()=>window.CountyQA.game.target?.name))throw Error('No article destination')
  }
  if(process.argv.includes('trip')){
    await page.keyboard.press('f')
    await page.evaluate(()=>{
      const q=window.CountyQA
      if(!q.game.vehicle)q.game.enter(q.game.cars[0])
      q.startCar=q.game.vehicle
    })
    await page.keyboard.press('m')
    await page.getByText('Road trip',{exact:true}).click()
    for(const place of ['Coralville','University Heights']){
      await page.locator('form input').fill(place)
      await page.locator('form button').click()
      await page.getByRole('button',{name:new RegExp('Add '+place+', Iowa')}).first().click()
    }
    await shot('trip')
    await page.getByText('Follow route',{exact:true}).click()
    for(let i=0;i<26;i++){
      const step=await page.evaluate(()=>{
        const q=window.CountyQA,g=q.game
        if(g.vehicle!==q.startCar)throw Error('Lost the car')
        if(!g.itinerary.length)return null
        const p=g.body,d=g.target
        const dx=d.x-p.x,dz=d.z-p.z,len=Math.hypot(dx,dz)
        const t=Math.min(1,620/len)
        const n=g.path.length
        Object.assign(p,{x:p.x+dx*t,z:p.z+dz*t})
        g.tick(.02)
        q.follow()
        return [d.name,Math.round(len),n,g.world.center]
      })
      if(!step)break
      console.log('Leg',step)
      await page.waitForFunction(()=>!window.CountyQA.pending,null,{timeout:35000})
    }
    if(!await page.evaluate(()=>window.CountyQA.game.itinerary.length===0&&window.CountyQA.game.world.name.startsWith('University Heights')))throw Error('Trip incomplete')
    await page.evaluate(()=>window.CountyQA.frame(.02))
    await shot('arrival')
  }
  if(process.argv.includes('air')){
    await page.keyboard.press('p')
    await page.getByText('Turn on flyovers').click()
    await page.getByText('Turn off flyovers').waitFor({timeout:17000})
    console.log('Air',await page.locator('#contents').innerText().then(t=>t.slice(0,290)))
    await shot('flights')
    if(!await page.evaluate(()=>window.CountyQA.air.rows.length))throw Error('No live observations')
    await page.getByText(/(m|ft) altitude/).first().click()
    await page.keyboard.press('n')
    console.log('Music',await page.evaluate(()=>{
      const q=window.CountyQA
      q.frame(.02)
      return [q.audio.mood,q.audio.beat,q.audio.ctx.state,q.air.root.children.length]
    }))
    await shot('flyover')
  }
  if(process.argv.includes('radio')){
    await page.keyboard.press('r')
    await page.waitForFunction(()=>!/Scanning/.test(document.querySelector('#contents').innerText),null,{timeout:38000})
    const result=await page.locator('#contents').innerText()
    console.log('Radio',result.slice(0,480))
    await shot('radio')
    if(!result.includes('nearest first'))throw Error('No radio listings')
    if(process.argv.includes('listen')){
      await page.locator('#contents .stack button').first().click()
      await page.waitForFunction(()=>!document.querySelector('dialog').open||document.querySelector('#contents').innerText.includes('unavailable'),null,{timeout:20000})
      console.log('Playing',await page.evaluate(()=>!document.querySelector('dialog').open))
      if(!await page.locator('dialog').isVisible())await page.keyboard.press('r')
    }
    await page.getByText('Dialogue voices').click()
    await shot('voices')
  }
  if(process.argv.includes('lights')){
    await page.setViewportSize({width,height})
    url.searchParams.set('preview','holiday-inflatables')
    await page.goto(url.href)
    await page.waitForSelector('#modelChoice')
    const saved=await page.evaluate(()=>localStorage.getItem('anytown-v1'))
    const click=name=>page.getByRole('button',{name,exact:true}).click()
    const advance=(elapsed,dt=0)=>page.evaluate(([clock,t])=>window.CountyQA.frame(t,clock),[elapsed,dt])
    const state=()=>page.evaluate(()=>{
      const {game:g,view}=window.CountyQA
      const fan=view.decor?.userData.fans.find(f=>f.sku===g.exhibit?.sku)
      return [g.ms,g.weather,g.lightTour||false,fan?.mode,fan?.factor]
    })
    assert.equal(await page.locator('#modelChoice option').count(),8)
    await click('Deflated');await advance(0)
    assert.deepEqual((await state()).slice(3),['OFF',0])
    await click('Inflating');await advance(4,4)
    assert.deepEqual((await state()).slice(3),['INFLATING',.5])
    await shot('unfolding')
    await page.selectOption('#modelChoice',{label:'Scarf penguin'})
    await click('Illuminated');await advance(0)
    await shot('showroom')
    await click('Wind');await advance(1,1)
    await click('Deflating');await advance(6,6)
    assert.deepEqual((await state()).slice(3),['DEFLATING',.5])
    await click('Back')
    await click('Anytown Lights · Year-round Edition')
    await page.evaluate(()=>{
      const {game:g}=window.CountyQA
      g.setDate('2026-07-01');g.setHour(12);g.rate=6000
    })
    const original=(await state()).slice(0,2)
    await click('Visit the lights');await advance(1)
    assert.match(await page.locator('#trial').textContent(),/4:59/)
    await shot('lights-tour')
    await page.keyboard.press('Escape');await advance(500)
    assert.equal((await state())[2],true)
    await page.keyboard.press('Escape');await advance(298)
    assert.match(await page.locator('#trial').textContent(),/0:01/)
    await advance(1)
    assert.deepEqual((await state()).slice(0,3),[...original,false])
    assert.equal(await page.locator('dialog').isVisible(),false)
    await page.keyboard.press('Escape');await page.locator('[data-menu-section=world]').click()
    await page.getByLabel('Local date').fill('2026-12-24')
    await click('Evening');await advance(0)
    assert.ok(await page.evaluate(()=>window.CountyQA.view.decor.userData.fans.some(f=>f.state?.legend&&f.factor===1)))
    await page.keyboard.press('Escape')
    await page.locator('[data-menu-section=help]').click()
    await click('Anytown Workshop')
    await click('Anytown Lights · Year-round Edition');await click('Preview on this street')
    await advance(900)
    assert.equal((await state())[2],true)
    await page.locator('#trial').click();await advance(0)
    assert.equal(await page.evaluate(()=>localStorage.getItem('anytown-v1')),saved)
    assert.equal(await page.evaluate(()=>window.CountyQA.view.r.getContext().isContextLost()),false)
    console.log('Workshop, calendar, preview and guest save checks passed')
  }
  if(errors.length)throw Error('Browser errors found')
}finally{await browser.close()}
