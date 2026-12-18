import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  for(const mobile of [false,true]){
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile})
    page.on('pageerror',e=>{throw e})
    await page.addInitScript(()=>{
      localStorage.setItem('anytown-v1',JSON.stringify({liveClock:false,liveDefaults:1,liveWeather:false}))
      Object.defineProperty(window,'speechSynthesis',{value:undefined})
    })
    await page.goto(pathToFileURL(resolve('dist/anytown.html')).href+'?qa&metro=smithsonian')
    await page.waitForFunction(()=>window.CountyQA)
    await page.evaluate(()=>window.CountyQA.game.setHour(12))
    const advance=async(dt,key)=>{
      if(key)await page.keyboard.down(key)
      console.log(await page.evaluate(dt=>{
        const {game,frame}=window.CountyQA
        frame(dt)
        return [game.player.x,game.player.z,!!game.transit,document.querySelector('#cue').textContent]
      },dt))
      if(key)await page.keyboard.up(key)
    }
    const shot=name=>page.screenshot({path:resolve(process.env.SHOTS||'dist',name+'.jpg'),quality:92})
    if(mobile){
      await page.locator('[data-act=radio]:visible').first().tap()
      await page.getByRole('button',{name:/Tour Guide/}).tap()
      await page.getByLabel('Tour stops').selectOption('Smithsonian to the Wall')
      await shot('settings')
      await page.keyboard.press('Escape')
    }else await page.keyboard.press('j')
    await advance(.1)
    await shot(mobile?'mobile':'smithsonian')
    assert.match(await page.locator('#cue').innerText(),/Smithsonian/)
    if(mobile){
      assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('anytown-v1')).guide))
      await page.locator('#offGuide').tap()
      assert.ok(await page.locator('#tour').isHidden())
      continue
    }
    await page.locator('#replay').click()
    await page.locator('#skip').click()
    assert.ok(await page.locator('#tour').isHidden())
    await page.keyboard.down('Shift')
    await advance(4,'d')
    for(let i=0;i<8;i++)await advance(10,'w')
    await page.evaluate(()=>{
      const {view,frame,cam}=window.CountyQA
      cam.alt=-.26
      cam.heading=-2.14
      view.dirty=true
      frame(0)
    })
    await shot('monument')
    assert.match(await page.locator('#cue').innerText(),/1884/)
    await page.evaluate(()=>{
      const {game:g,frame}=window.CountyQA
      g.openPortal({kind:'local',x:-69,z:102,yaw:0,name:'Smithsonian'})
      Object.assign(g.player,{x:g.portal.x,z:g.portal.z,yaw:g.portal.yaw,speed:0})
      frame(.05)
      if(g.portal)throw Error('portal crossing failed')
    })
    assert.ok(await page.locator('#tour').isHidden())
  }
}finally{await browser.close()}
