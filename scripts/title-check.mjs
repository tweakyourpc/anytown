// Run after npm run build. QA advances only the film clock between shots.
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {builtins,readPack} from '../src/maps.js'

const url=pathToFileURL(resolve('dist/anytown.html'))
url.search='?qa&title&quality=low'
const channel=process.env.BROWSER_CHANNEL??'chrome'
const browser=await chromium.launch({...(channel&&{channel}),args:['--enable-unsafe-swiftshader']})
const selected=process.argv.slice(2)
const errors=[]
await mkdir('shots',{recursive:true})
async function check(name,run){
  if(selected.length&&!selected.includes(name))return
  const phone=name==='phone'
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1136,height:680},
    hasTouch:phone,reducedMotion:name==='still'?'reduce':'no-preference'})
  page.on('pageerror',e=>{console.error(e);errors.push(e)})
  page.setDefaultTimeout(90000)
  await page.route(/^https?:/,route=>route.abort())
  const ready=()=>page.waitForFunction(()=>document.body.dataset.ready==='true')
  const shot=id=>page.screenshot({path:'shots/title-'+id+'.jpg',quality:90})
  const advance=seconds=>page.evaluate(s=>window.CountyQA.frame(.05,s),seconds)
  const key=k=>page.keyboard.press(k)
  const button=name=>page.getByRole('button',{name,exact:true})
  const title=page.locator('#title')
  const playing=async()=>{
    assert.equal(await title.count(),0)
    assert.ok(await page.locator('#hud').isVisible())
    assert.equal(await page.locator('dialog[open]').count(),0)
  }
  const profile={openingSeen:name==='again',welcomed:['again','skip'].includes(name),liveClock:false,liveWeather:false,liveDefaults:1}
  if(name==='continue'){
    // Use real Tipton streets as the worker response, independent of the map servers.
    const data=await readFile('maps/tipton.osmcity')
    const town=readPack(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),builtins.tipton)
    const {lat,lon,name:label,zone}=town
    profile.recent=[{lat,lon,name:label,zone}]
    await page.addInitScript(world=>{
      const {lat,lon}=world
      const post=Worker.prototype.postMessage
      Worker.prototype.postMessage=function(request,...rest){
        if(request.meta?.lat!==lat||request.meta?.lon!==lon)return post.call(this,request,...rest)
        world.center=request.center
        window.setTimeout(()=>this.onmessage({data:{world}}),0)
      }
    },town)
  }
  await page.addInitScript(data=>{
    if(!localStorage['anytown-v1'])localStorage['anytown-v1']=JSON.stringify(data)
  },profile)
  await page.goto(url.href+(name==='places'?'&live':''))
  await ready()
  assert.ok(await title.isVisible())
  assert.ok(await page.locator('#hud').isHidden())
  await run({page,key,button,advance,shot,ready,playing})
  await page.close()
  console.log(name,'passed')
}
try{
  // The first screen waits. The opening runs once, all eight chapters, and ends in the game with a welcome.
  await check('first',async({page,key,advance,shot,button})=>{
    await shot('front')
    for(const k of ['w','Escape'])await key(k)
    await page.mouse.click(900,300)
    for(let i=0;i<3;i++)await advance(12)
    assert.ok(await page.locator('.front').isVisible(),'the title screen stays until somebody chooses')
    await button('Play').click()
    const seen=[]
    for(const [i,id] of ['build','people','sky','country','inside','learn','radio','arrive'].entries()){
      if(i)await key(String(i+1))
      await advance(id==='country'?9:3)
      seen.push(await page.locator('#title').getAttribute('data-chapter'))
      assert.ok((await page.locator('.say').textContent()).length>5)
      await shot(id)
    }
    assert.deepEqual(seen,['build','people','sky','country','inside','learn','radio','arrive'])
    assert.equal(await page.evaluate(()=>window.CountyQA.audio.enabled),true)
    await advance(7)
    await page.locator('#panel.welcome').waitFor()
    assert.equal(await page.locator('#title').count(),0)
    await shot('welcome')
    await button('Look around').click()
    const spot=await page.evaluate(()=>{const {player,cars}=window.CountyQA.game,c=cars.find(c=>c.id==='mazda');return {x:player.x,z:player.z,far:Math.hypot(c.x-player.x,c.z-player.z)}})
    assert.ok(spot.z<-5&&spot.z>-8&&spot.far<4,'on Main Street beside the car')
  })
  // The voice speaks with the pictures, stops for Pause and goes away with Skip.
  await check('voice',async({page,key,advance,button})=>{
    const voice=()=>page.evaluate(()=>!!window.CountyQA.audio.cinema?.voice)
    const run=async seconds=>{for(let t=0;t<seconds;t+=.1){await advance(.1);await page.waitForTimeout(60)}}
    await button('Play').click()
    await run(3)
    assert.ok(await voice(),'the town chapter is spoken')
    for(const k of ['4','6']){await key(k);await run(1.6);assert.ok(await voice(),'chapter '+k+' is spoken')}
    await button('Pause').click();await run(.3)
    assert.ok(!await voice(),'quiet while paused')
    await key('Escape');await advance(.1)
    assert.ok(!await voice())
  })
  await check('skip',async({page,key,button,playing,ready,advance})=>{
    await key('Enter')
    await page.locator('.skip').waitFor()
    await key('Escape')
    await playing()
    await advance(.1)
    const spot=()=>page.evaluate(()=>window.CountyQA.game.player.x)
    await page.evaluate(()=>{window.CountyQA.game.player.x+=1})
    const x=await spot()
    await page.reload()
    await ready()
    await button('Continue in Anytown').click()
    await playing()
    assert.ok(Math.abs(await spot()-x)<.1,'a refresh keeps the spot')
  })
  // Whoever has seen the opening gets the short ride into town.
  await check('again',async({page,key,button,playing,advance})=>{
    await key('ArrowDown')
    assert.ok(await button('Watch the opening').evaluate(b=>b===document.activeElement))
    await button('Settings').click()
    await page.locator('#panel.display').waitFor()
    await key('Escape')
    await button('Play').click()
    assert.equal(await page.locator('#title').getAttribute('data-chapter'),'arrive')
    await advance(9.8)
    await playing()
    await page.evaluate(()=>window.CountyQA.act('opening'))
    assert.equal(await page.locator('#title').getAttribute('data-chapter'),'build')
    await key('Escape')
    await playing()
    await page.evaluate(()=>window.CountyQA.act('front'))
    await button('Continue in Anytown').click()
    await playing()
    await page.evaluate(()=>{window.CountyQA.game.profile.harvest=5;window.CountyQA.act('fresh')})
    await page.locator('#panel').getByRole('button',{name:'Start a new game',exact:true}).last().click()
    assert.equal(await page.locator('#title').getAttribute('data-chapter'),'build')
    assert.equal(await page.evaluate(()=>window.CountyQA.game.profile.harvest),0)
  })
  await check('continue',async({page,button,playing})=>{
    await button('Continue in Tipton, Iowa').click()
    await page.waitForFunction(()=>window.CountyQA.game.world.id==='tipton')
    await playing()
  })
  await check('still',async({page,button,advance,shot,key})=>{
    const eye=()=>page.evaluate(()=>window.CountyQA.view.eye.position.toArray())
    const start=await eye()
    await advance(10)
    assert.deepEqual(await eye(),start)
    await button('Watch the opening').click()
    await advance(2)
    const above=await eye()
    await advance(4)
    assert.deepEqual(await eye(),above)
    await key('4')
    await page.waitForTimeout(700)
    await shot('still')
  })
  await check('phone',async({page,shot,playing,advance,button})=>{
    await shot('phone')
    const fits=()=>page.locator('#title').evaluate(el=>el.scrollWidth===el.clientWidth)
    await page.setViewportSize({width:320,height:568})
    await advance(.1)
    assert.ok(await fits())
    await shot('small')
    await page.setViewportSize({width:390,height:844})
    await advance(.1)
    await button('Watch the opening').tap()
    await advance(5)
    assert.ok(await fits())
    await shot('phone-film')
    await page.setViewportSize({width:844,height:390})
    await advance(.1)
    await shot('phone-wide')
    await page.locator('.skip').tap()
    await page.locator('#panel.welcome').waitFor()
    await shot('phone-welcome')
    await button('Look around').tap()
    await playing()
  })
  // The browser keeps its own keys: refresh, find, print, the address bar.
  await check('keys',async({page,button})=>{
    await button('Settings').click()
    await page.keyboard.press('Escape')
    await page.evaluate(()=>window.CountyQA.act('front'))
    const taken=()=>page.evaluate(()=>[['F1'],['F3'],['F5'],['F6'],['F11'],['F12'],['KeyR',1],['KeyF',1],['KeyP',1],['KeyL',1],['KeyT',1],['KeyN',1]].filter(([code,ctrlKey])=>
      !document.body.dispatchEvent(new window.KeyboardEvent('keydown',{code,key:ctrlKey?code.at(-1).toLowerCase():code,ctrlKey:!!ctrlKey,bubbles:true,cancelable:true}))).map(k=>k.join()))
    assert.deepEqual(await taken(),[],'on the title screen')
    await button('Watch the opening').click()
    await page.evaluate(()=>window.CountyQA.frame(.05,.05))
    await page.waitForFunction(()=>window.CountyQA.audio.ambGain.gain.value<.01,null,{timeout:8000})
    assert.deepEqual(await taken(),[],'while the opening plays')
    assert.ok(await page.locator('.skip').isVisible(),'and none of them ends it')
    await page.keyboard.press('Escape')
    if(await page.locator('dialog[open]').count())await page.keyboard.press('Escape')
    assert.deepEqual(await taken(),[],'in the game')
    await page.evaluate(()=>window.CountyQA.frame(.05,.05))
    await page.waitForFunction(()=>window.CountyQA.audio.ambGain.gain.value>.3,null,{timeout:8000})
    await page.keyboard.press('y')
    assert.ok(await page.evaluate(()=>!!window.CountyQA.game.drone),'Y sends up the drone')
  })
  // Each place opens on its own time, whatever was simulated before. The radio follows the player on foot.
  await check('places',async({page,key,shot,button,advance})=>{
    const game=f=>page.evaluate(f)
    await button('Settings').click()
    await key('Escape')
    await game(()=>{const g=window.CountyQA.game;g.profile.liveClock=false;g.setHour(3);window.CountyQA.act('towns')})
    await page.locator('#panel form input').first().fill('Tipton')
    await key('Enter')
    await button('Tipton · Iowa · Offline').click()
    await page.waitForFunction(()=>window.CountyQA.game.world.id==='tipton')
    assert.equal(await game(()=>window.CountyQA.game.liveClock),true,'a new place opens on its own time')
    await advance(.1)
    await game(()=>window.CountyQA.act('sky'))
    await shot('sky')
    await key('Escape')
    await game(()=>{window.CountyQA.game.vehicle&&window.CountyQA.game.leave();window.CountyQA.act('radio')})
    await shot('radio')
    await page.locator('.stations button').filter({hasText:'Jazz'}).click()
    assert.equal(await page.locator('.stations [aria-pressed=true] strong').textContent(),'Jazz')
    await key('Escape')
    await game(()=>{for(let i=0;i<4;i++)window.CountyQA.frame(.05,.05)})
    assert.ok(await game(()=>window.CountyQA.game.player.phones),'headphones on')
    await shot('headphones')
  })
  assert.deepEqual(errors,[])
}finally{await browser.close()}
