import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

// Visit a recorded name, rub it with a mouse or touch drag, keep and save it.
export async function rubbingWalk(page,shot,mobile,root){
  const frame=dt=>page.evaluate(dt=>window.CountyQA.frame(dt),dt)
  const press=locator=>mobile?locator.tap():locator.click()
  await page.keyboard.press('F2')
  await press(page.getByRole('button',{name:'Vietnam Veterans Memorial Wall',exact:true}))
  await page.waitForFunction(()=>window.CountyQA.game.player.x < -1500)
  await page.evaluate(()=>{const q=window.CountyQA;q.game.setHour(13);q.frame(.1)})
  await press(page.locator('#action'))
  await page.getByPlaceholder('Name or panel').fill('white')
  await press(page.getByRole('button',{name:/WHITE.*Row 6/}))
  // Stand at the row the directory chose, then face the panel.
  await page.evaluate(()=>{
    const q=window.CountyQA,g=q.game,t=g.target
    Object.assign(g.player,{x:t.x,z:t.z,speed:0})
    const a=g.world.wall.arms[1]
    q.cam.heading=Math.atan2(-a.nx,-a.nz);q.cam.alt=.2
  })
  await frame(.3)
  assert.equal(await page.evaluate(()=>window.CountyQA.game.prompt()?.kind),'inscription')
  assert.equal(await page.evaluate(()=>window.CountyQA.game.rubbing()?.entry.name),'CHARLES F WHITE')
  assert.ok(await page.locator('#rub').isVisible())
  await shot('rubbing-prompt')
  await press(page.locator('#rub'))
  const stage=page.locator('.rubstage canvas')
  await stage.waitFor()
  if(mobile||process.env.MOTION==='1'){await page.waitForTimeout(380);await shot('rubbing-raise')}
  await page.getByText(/Rub across the paper/).waitFor()
  const box=await stage.boundingBox()
  const at=(u,v)=>({x:box.x+box.width*u,y:box.y+box.height*v})
  // A drag that covers part of the name, held still for the capture.
  const touch=mobile&&await page.context().newCDPSession(page)
  async function drag(points,lift=true){
    const [first,...rest]=points.map(([u,v])=>at(u,v))
    if(touch){
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[first]})
      for(const p of rest)await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[p]})
      if(lift)await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }else{
      await page.mouse.move(first.x,first.y);await page.mouse.down()
      for(const p of rest)await page.mouse.move(p.x,p.y,{steps:3})
      if(lift)await page.mouse.up()
    }
  }
  await drag([[.3,.38],[.34,.48],[.38,.38],[.42,.48]],false)
  await page.waitForTimeout(120)
  const partial=await page.evaluate(()=>document.querySelector('.rubhint').textContent)
  assert.match(partial,/Rub across/)
  await shot('rubbing-mid')
  if(touch)await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  else await page.mouse.up()
  // A short second rub is enough; the rest of the sheet fills in.
  await drag([[.5,.38],[.58,.5],[.66,.38],[.74,.5]])
  await page.getByText(/The name has come through/).waitFor({timeout:8000})
  await shot('rubbing-through')
  await page.evaluate(()=>{window.__raf=0;const raf=window.requestAnimationFrame;window.requestAnimationFrame=f=>{window.__raf++;return raf(f)}})
  await page.waitForTimeout(400)
  assert.equal(await page.evaluate(()=>window.__raf),0,'idle rubbing schedules no frames')
  await press(page.getByRole('button',{name:'Done'}))
  await page.locator('.sheet canvas').waitFor()
  assert.match(await page.locator('.sheetnote').textContent(),/Kept in Souvenirs/)
  await shot('rubbing-result')
  const [download]=await Promise.all([page.waitForEvent('download'),press(page.getByRole('button',{name:'Save as PNG'}))])
  assert.equal(download.suggestedFilename(),'rubbing-charles-f-white-28w-row-6.png')
  const file=root+'/'+(mobile?'phone-':'')+download.suggestedFilename()
  await download.saveAs(file)
  const png=await readFile(file)
  assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10])
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('anytown-rubbings-v1')))
  assert.deepEqual(stored.map(r=>[r.panel,r.row,r.slot,r.name]),[['28W',6,3,'CHARLES F WHITE']])
  await press(page.getByRole('button',{name:'Souvenirs'}))
  await page.getByText(/kept on this device/).waitFor()
  await page.waitForTimeout(200)
  await shot('rubbing-souvenirs')
  // Reopen the kept sheet from its thumbnail.
  await press(page.locator('.keepsakes button').first())
  await page.locator('.sheet canvas').waitFor()
  assert.match(await page.locator('.sheet canvas').getAttribute('aria-label'),/CHARLES F WHITE/)
  await page.keyboard.press('Escape')
  await page.evaluate(()=>{window.__raf=0})
  await page.waitForTimeout(400)
  assert.equal(await page.evaluate(()=>window.__raf),0,'closed rubbing schedules no frames')
  // Without a route, F (or the main button) offers the rubbing; Enter rubs.
  await page.evaluate(()=>{const q=window.CountyQA;q.game.setTarget(null);q.frame(.1)})
  assert.equal(await page.locator('#action span').textContent(),'Make a rubbing · CHARLES F WHITE')
  assert.ok(await page.locator('#rub').isHidden())
  await (mobile?page.locator('#action').tap():page.keyboard.press('f'))
  await page.getByText(/Rub across the paper/).waitFor()
  for(let i=0;i<4&&!await page.getByText(/The name has come through/).isVisible();i++){
    await page.locator('.rubstage canvas').press('Enter')
    await page.waitForTimeout(150)
  }
  await page.getByText(/The name has come through/).waitFor({timeout:8000})
  await page.keyboard.press('Escape')
  await page.reload()
  await page.waitForFunction(()=>document.body.dataset.ready==='true')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('anytown-rubbings-v1')).length),1)
  await page.keyboard.press('Escape')
  await press(page.getByRole('button',{name:'Souvenirs',exact:true}))
  await page.getByText(/CHARLES F WHITE · Panel 28W/).waitFor()
  console.log('Rubbing prompt, rub, result, PNG save and souvenirs passed',png.length,'bytes')
}
