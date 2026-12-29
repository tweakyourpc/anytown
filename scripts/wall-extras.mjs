import {toWall} from './dc-travel.mjs'
import assert from 'node:assert/strict'

// Search for a name, glide to it, climb the step ladder to rub it, then
// leave a memento at the foot of the Wall and see it kept after a reload.
export async function wallExtras(page,shot,mobile){
  const frame=dt=>page.evaluate(dt=>window.CountyQA.frame(dt),dt)
  const press=locator=>mobile?locator.tap():locator.click()
  const q=f=>page.evaluate(f)
  // Reduced motion skips the glide and the climb, so their controls never show.
  const motion=await q(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches)
  await toWall(page)
  // Search opens from the toolbar or K; the index is built on first open.
  await press(page.locator('[data-act=search]'))
  const input=page.getByRole('searchbox',{name:'Search names on the Wall'})
  await input.fill('zzzz')
  await page.getByText('No name here matches “zzzz”.').waitFor()
  await input.fill('  CÓTHRAN  ')
  await page.getByText('2 names · Select one to go to it.').waitFor()
  assert.equal(await page.locator('.results button').count(),2)
  await shot('search-panel')
  await press(page.locator('.results button').filter({hasText:'Panel 5E · Row 10'}))
  await page.waitForFunction(()=>window.CountyQA.game.world.wall&&window.CountyQA.game.target)
  await frame(.02)
  assert.equal(await page.locator('#glide').isVisible(),motion,'glide offers a skip')
  await frame(.6)
  await shot('search-glide')
  for(let i=0;i<8&&await page.locator('#glide').isVisible();i++)await frame(.5)
  assert.ok(await page.locator('#glide').isHidden(),'glide arrives')
  assert.ok(await q(()=>window.CountyQA.game.prompt()?.kind==='inscription'))
  assert.equal(await q(()=>window.CountyQA.game.rubbing()?.entry.name),'ROBERT C COTHRAN')
  assert.ok(await q(()=>!!window.CountyQA.view.wallView.glow))
  assert.ok(await q(()=>!!window.CountyQA.view.wallView.steps),'the ladder waits at the high name')
  await shot('search-arrived')
  // The name is high on the panel: the rubbing starts on a step ladder.
  await press(page.locator('#rub'))
  if(motion){
    await page.getByRole('button',{name:'Skip the ladder'}).waitFor()
    await page.waitForTimeout(mobile?650:500)
    await shot('ladder-climb')
  }
  await page.getByText(/Rub across the paper/).waitFor({timeout:8000})
  assert.equal(await page.getByRole('button',{name:'Skip the ladder'}).count(),1,'still available after the climb')
  await press(page.getByRole('button',{name:'Done'}))
  await page.keyboard.press('Escape')
  await frame(.2)
  assert.ok(await q(()=>window.CountyQA.game.player.deck>.5),'standing on the ladder')
  assert.ok(await q(()=>!!window.CountyQA.view.wallView.steps))
  await q(()=>{const {cam,game}=window.CountyQA;cam.switch(game,'street');cam.heading=game.player.yaw+.7;window.CountyQA.frame(.3)})
  await shot('ladder-3d')
  // Skipping the ladder leaves the character on the walk.
  await q(()=>{const {cam,game}=window.CountyQA;cam.switch(game,'first');window.CountyQA.frame(.1)})
  await press(page.locator('#action'))
  await press(page.locator('#contents').getByRole('button',{name:'Make a rubbing',exact:true}))
  await press(page.getByRole('button',{name:'Skip the ladder'}))
  await page.getByRole('button',{name:'Skip the ladder'}).waitFor({state:'detached'})
  await page.getByText(/Rub across the paper/).waitFor({timeout:8000})
  await page.keyboard.press('Escape')
  await frame(.2)
  assert.ok(await q(()=>!(window.CountyQA.game.player.deck>0)&&!window.CountyQA.view.wallView.steps))
  // A memento at a stretch of the east arm with no recorded names.
  await q(()=>{
    const {game,cam}=window.CountyQA,a=game.world.wall.arms[0]
    game.setTarget(null)
    Object.assign(game.player,a.point(20,1.1),{speed:0})
    cam.heading=Math.atan2(-a.nx,-a.nz);window.CountyQA.frame(.2)
  })
  assert.equal(await page.locator('#action span').textContent(),'Leave a memento')
  await press(page.locator('#action'))
  await press(page.getByRole('button',{name:'A candle'}))
  await frame(.2)
  const kept=await q(()=>JSON.parse(localStorage.getItem('anytown-mementos-v1')))
  assert.equal(kept.length,1);assert.equal(kept[0].kind,'candle');assert.deepEqual(Object.keys(kept[0]).sort(),['kind','s','side'])
  // Kneel-height view along the foot of the face.
  await q(()=>{
    const {cam,game}=window.CountyQA,a=game.world.wall.arms[0]
    Object.assign(game.player,a.point(20.6,1.9))
    cam.switch(game,'first');cam.heading=Math.atan2(-a.nx,-a.nz);cam.alt=.55;window.CountyQA.frame(.3)
  })
  await shot('mementos-base')
  // A jump that starts on the lawn behind the face never crosses the granite.
  await q(()=>{const {game}=window.CountyQA;Object.assign(game.player,game.world.wall.arms[0].point(30,-6));window.CountyQA.frame(.1)})
  await page.keyboard.press('k')
  await page.getByRole('searchbox',{name:'Search names on the Wall'}).fill('helsel 12w')
  await page.getByText('1 name · Select one to go to it.').waitFor()
  await press(page.locator('.results button').first())
  const crossed=await q(()=>{
    const {game}=window.CountyQA,{arms}=game.world.wall
    let bad=0
    for(let i=0;i<40;i++){
      window.CountyQA.frame(.15)
      for(const a of arms){const {s,d}=a.local(game.player);if(s>0&&s<75&&d>-.4&&d<.05)bad++}
    }
    return bad
  })
  assert.equal(crossed,0)
  assert.equal(await q(()=>window.CountyQA.game.rubbing()?.entry.panel),'12W')
  await page.reload()
  await page.waitForFunction(()=>document.body.dataset.ready==='true')
  assert.equal(await q(()=>JSON.parse(localStorage.getItem('anytown-mementos-v1')).length),1)
  console.log('Search, glide, ladder, skip and mementos passed')
}
