// A refresh leads back to the place, the car and the view one had; a new tab starts at home.
//   node scripts/resume-check.mjs [home tipton falls city offline]
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const url=pathToFileURL(resolve('dist/anytown.html'));url.search='?qa=1&quality=low'
const wanted=process.argv.slice(2),all=['home','tipton','falls','city','offline']
const gpu=process.env.ANYTOWN_GPU==='1'
const browser=await chromium.launch(gpu?{channel:'chromium',args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']}:{channel:'chrome',args:['--enable-unsafe-swiftshader']})
const state=()=>{const {game:g,cam}=window.CountyQA,b=g.body;return {world:g.world.id,name:g.world.name,x:b.x,z:b.z,yaw:b.yaw,vehicle:g.vehicle?.type||null,drone:g.drone&&{x:g.drone.x,y:g.drone.y,z:g.drone.z},mode:cam.mode,heading:cam.heading}}
const near=(a,b,by,what)=>assert.ok(Math.abs(a-b)<=by,what+': '+a+' instead of '+b)
const ready=p=>p.waitForFunction(()=>document.body.dataset.ready==='true',null,{timeout:80000})
async function open(context){
  const page=await context.newPage()
  page.on('pageerror',e=>{console.error(e);process.exitCode=1})
  await page.goto(url.href);await ready(page)
  return page
}
async function town(page,query,choice){
  await page.evaluate(()=>document.querySelector('[data-act=towns]').click())
  await page.locator('#panel form input').first().fill(query)
  await page.locator('#panel form button').first().click()
  await page.getByRole('button',{name:choice}).first().click()
}
const cases={
  async home(page){
    await page.evaluate(()=>{const {game:g}=window.CountyQA;g.enter(g.cars.find(c=>c.id==='mazda'))})
    await page.evaluate(()=>{const g=window.CountyQA.game;for(let i=0;i<150;i++)g.tick(1/60,{x:0,z:1,heading:g.body.yaw})})
    return {vehicle:'compact'}
  },
  async tipton(page){
    await town(page,'Tipton',/Tipton · Iowa/)
    await page.waitForFunction(()=>window.CountyQA.game.world.id==='tipton',null,{timeout:60000})
    await page.evaluate(()=>{const {game:g,cam}=window.CountyQA;cam.switch(g,'drone');Object.assign(g.drone,{x:g.drone.x+60,y:75});cam.heading=1.2})
    return {drone:true}
  },
  async falls(page){
    await page.evaluate(()=>{document.querySelector('[data-act=towns]').click()})
    await page.locator('#panel form input').first().fill('Falls Park')
    await page.locator('#panel form button').first().click()
    await page.getByRole('button',{name:/Falls Park/}).first().click()
    const go=page.getByRole('button',{name:/^(Go|Go there|Walk there|Visit|Travel)/}).first()
    if(await go.isVisible().catch(()=>false))await go.click()
    await page.waitForFunction(()=>window.CountyQA.game.world.falls,null,{timeout:60000})
    return {}
  },
  async city(page){
    await town(page,'37.8021,-122.4187',/37\.80/)
    await page.waitForFunction(()=>window.CountyQA.game.world.osm,null,{timeout:80000})
    await page.evaluate(()=>{const {game:g}=window.CountyQA;g.enter(g.cars.find(c=>c.id==='mazda'));g.vehicle.speed=0})
    return {vehicle:'compact'}
  },
  async offline(page,context){
    await cases.city(page)
    await context.route(/^https?:/,r=>r.abort())
    return {lost:true}
  },
}
try{
  await Promise.all((wanted.length?wanted:all).map(async name=>{
    const context=await browser.newContext({viewport:{width:900,height:560},reducedMotion:'reduce'})
    await context.addInitScript(()=>{if(!localStorage['anytown-v1'])localStorage['anytown-v1']=JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})})
    const page=await open(context),want=await cases[name](page,context),was=await page.evaluate(state)
    if(want.lost)await page.evaluate(()=>window.indexedDB.deleteDatabase('anytown-map'))
    await page.reload();await ready(page)
    const now=await page.evaluate(state)
    if(want.lost){
      assert.equal(now.world,'country')
      const kept=await page.evaluate(()=>JSON.parse(window.sessionStorage['anytown-here']).how)
      assert.equal(kept,'map','the town is still remembered');console.log(name,'passed: home for now, town kept for the next refresh')
      return context.close()
    }
    assert.equal(now.world,was.world);assert.equal(now.name,was.name)
    near(now.x,was.x,2,'x');near(now.z,was.z,2,'z')
    if(want.vehicle)assert.equal(now.vehicle,want.vehicle)
    if(want.drone){near(now.drone.y,was.drone.y,3,'height');near(now.drone.x,was.drone.x,3,'drone x');near(now.heading,was.heading,.05,'heading')}
    assert.equal(now.mode,was.mode)
    const fresh=await open(context)
    assert.equal(await fresh.evaluate(()=>window.CountyQA.game.world.id),'country','a new tab starts at home')
    console.log(name,'passed:',now.name,now.vehicle||(now.drone?'drone':'on foot'))
    await context.close()
  }))
}finally{await browser.close()}
