import assert from 'node:assert/strict'

// QA controls the clock and heading. Travel uses the normal walking simulation.
export async function wallWalk(page,shot,mobile){
  const key=k=>page.keyboard.press(k)
  const frame=dt=>page.evaluate(dt=>window.CountyQA.frame(dt),dt)
  async function walk(seconds,sprint=false){
    if(sprint)await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await frame(seconds)
    await page.keyboard.up('w')
    if(sprint)await page.keyboard.up('Shift')
    await frame(.4)
  }
  async function step(target){
    const dist=await page.evaluate(target=>{
      const q=window.CountyQA,g=q.game,p=g.player
      const t=Array.isArray(target)?g.world.wall.arms[target[0]].point(target[1],target[2]):target||g.target
      q.cam.heading=Math.atan2(t.x-p.x,t.z-p.z);q.cam.alt=.13
      return Math.hypot(t.x-p.x,t.z-p.z)
    },target)
    await walk(dist/5.65,true)
    assert.ok(await page.evaluate(()=>!(window.CountyQA.view.wallView?.cache.size>6)))
  }
  const action=()=>mobile?page.locator('#action').tap():key('f')
  await page.evaluate(()=>{const q=window.CountyQA;q.game.setHour(13);q.frame(.1)})
  if(!mobile){
    await walk(13.2)
    await key('m')
    await page.locator('button.service').filter({hasText:/Smithsonian/}).first().click()
    for(let i=0;i<38;i++){
      if(await page.evaluate(()=>{
        const train=window.CountyQA.game.transit.trains[0]
        return train.next==='Smithsonian'&&train.phase==='open'
      }))break
      await frame(1)
    }
    await action();await frame(10);await action();await frame(52)
    assert.ok(await page.evaluate(()=>{
      const t=window.CountyQA.game.transit
      return t.stop.name==='Smithsonian'&&t.atExit&&!t.train
    }))
    await shot('platform')
    await walk(13)
    assert.ok(await page.evaluate(()=>!window.CountyQA.game.transit))
    await shot('smithsonian')
    await key('m')
    await page.getByPlaceholder('Search local streets and places').fill('Vietnam Veterans')
    await page.getByLabel('Destination',{exact:true}).selectOption({label:'Vietnam Veterans Memorial Wall'})
    await key('Escape')
    const path=await page.evaluate(()=>window.CountyQA.game.path.map(({x,z})=>({x,z})))
    assert.equal(path.length,4)
    for(const t of path.slice(1)){
      await step(t)
      if(t.x===-640)await shot('mall')
    }
  }else{
    await key('F2')
    await page.getByRole('button',{name:'Vietnam Veterans Memorial Wall',exact:true}).tap()
    await page.waitForFunction(()=>window.CountyQA.game.player.x < -1500)
    await page.evaluate(()=>{const q=window.CountyQA;q.game.setHour(13);q.frame(.1)})
  }
  assert.equal(await page.evaluate(()=>window.CountyQA.game.prompt()?.kind),'directory')
  await shot('east')
  await action()
  const input=page.getByPlaceholder('Name or panel')
  await input.fill('zzzzz')
  assert.ok(await page.getByText(/No local match/).isVisible())
  await input.fill('white')
  await shot('directory')
  const result=page.getByRole('button',{name:/WHITE.*Row 6/})
  if(mobile)await result.tap()
  else await result.press('Enter')
  await step([0,23,1.6]);await shot('descent')
  await step([0,.85,1.55])
  await page.evaluate(()=>{const q=window.CountyQA;q.cam.heading=3.48;q.cam.alt=.62;q.frame(.1)})
  assert.ok(await page.evaluate(()=>window.CountyQA.view.eye.position.y < -1.3))
  await shot('apex')
  await step();await shot('west')
  await action()
  await page.getByText('CHARLES F WHITE',{exact:true}).waitFor()
  await shot('closeup')
  await key('Escape')
  await step([1,76,1.7]);await shot('west-exit')
  assert.equal(await page.evaluate(()=>window.CountyQA.game.prompt()?.kind),'directory')
  await step([1,20,1.7]);await shot('west-descent')
  await key('F2');await page.getByRole('button',{name:/Ride Metro/}).click()
  await page.waitForFunction(()=>!window.CountyQA.view.wallView)
  console.log('Wall walk, directory, row and district unload passed')
}
