// One menu from every door: sections stay visible, and any page can be
// reached from any other without Back or closing. Run npm run build first,
// then node scripts/menu-check.mjs. Saves proof pictures in shots/after/.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

mkdirSync('shots/after',{recursive:true})
const url=pathToFileURL(resolve('dist/anytown.html'));url.search='?qa=1&quality=low'
const gpu=process.env.ANYTOWN_GPU==='1'
const browser=await chromium.launch(gpu?{channel:'chromium',args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']}:{channel:'chrome',args:['--enable-unsafe-swiftshader']})
const SECTIONS={towns:'go',explore:'go',map:'go',planner:'go',landmarks:'go',tour:'go',search:'go',metro:'go',you:'you',builder:'you',souvenirs:'you',sky:'world',flights:'world',radio:'settings',display:'settings',help:'help',contribute:'help'}
const state=p=>p.evaluate(()=>({open:document.getElementById('panel').open,cls:document.getElementById('panel').className,title:document.getElementById('panelTitle').textContent,current:document.querySelector('[data-menu-page][aria-current="page"]')?.dataset.menuPage,backHidden:document.getElementById('back').hidden}))
const ready=p=>p.waitForFunction(()=>document.body.dataset.ready==='true',null,{timeout:120000})
async function prove(p,what){
  const s=await state(p)
  assert.ok(s.open,what+': panel closed')
  assert.ok(s.cls.includes('menuOpen'),what+': rail missing, class '+s.cls)
  assert.equal(s.backHidden,true,what+': panel Back should be hidden')
  assert.ok(await p.getByRole('button',{name:'Resume'}).first().isVisible(),what+': Resume not in sight')
  return s
}
async function switchTo(p,key,title){
  const btn=p.locator('[data-menu-page="'+key+'"]')
  if(!await btn.isVisible()){
    await p.click('[data-menu-section="'+SECTIONS[key]+'"]')
    const mid=await state(p)
    assert.ok(mid.open,'switch to '+key+': panel closed at its section')
  }
  await btn.click()
  await p.waitForFunction(([t,k])=>{
    const panel=document.getElementById('panel')
    return panel.open&&panel.className.includes('menuOpen')&&
      document.getElementById('panelTitle').textContent.includes(t)&&
      document.querySelector('[data-menu-page][aria-current="page"]')?.dataset.menuPage===k
  },[title,key],{timeout:20000})
  const s=await prove(p,'switch to '+key)
  assert.equal(s.current,key,'switch to '+key+': current page')
  console.log('page',key,'ok:',s.title)
}
async function escapeCloses(p,what){
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!document.getElementById('panel').open,null,{timeout:10000})
  assert.ok(await p.locator('#panel').isHidden(),what+' still visible after closing')
  console.log(what,'closed by Escape')
}
async function freshPage(context,extra=''){
  const u=new URL(url.href);u.search+='&'+extra
  const page=await context.newPage()
  page.on('pageerror',e=>{console.error(e);process.exitCode=1})
  await page.goto(u.href);await ready(page)
  await page.evaluate(()=>window.CountyQA.frame(0))
  return page
}
const init=()=>{if(!localStorage['anytown-v1'])localStorage['anytown-v1']=JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})}
try{
  const wide=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'reduce'})
  await wide.addInitScript(init)
  const p=await freshPage(wide)

  // Every door lands in the one menu, at its own page.
  await p.click('[data-act=towns]')
  let s=await prove(p,'shield door')
  assert.equal(s.current,'towns');assert.equal(s.title,'Choose a town')
  assert.ok(await p.evaluate(()=>document.activeElement?.placeholder==='City or coordinates'),'shield door: search should be focused')
  await p.screenshot({path:'shots/after/wide-menu.png'})
  console.log('shield door ok: Go first, search focused')
  await escapeCloses(p,'towns')
  await p.click('[data-act=sky]')
  s=await prove(p,'clock door')
  assert.equal(s.current,'sky')
  assert.ok(await p.evaluate(()=>document.activeElement?.id==='panelTitle'),'clock door: focus should land on the page title')
  await p.keyboard.press('Tab')
  assert.ok(await p.evaluate(()=>document.activeElement?.id==='close'),'tab order: title then close')
  await p.keyboard.press('Tab')
  assert.ok(await p.evaluate(()=>document.getElementById('menuNav').contains(document.activeElement)&&document.activeElement.textContent.trim()==='Resume'),'tab order: close then rail Resume')
  console.log('clock door ok: World, keyboard focus sane')
  await escapeCloses(p,'sky')
  await p.click('[data-act=menu]')
  s=await prove(p,'pause door')
  assert.equal(s.current,'sky','pause should reopen the last page')
  console.log('pause door ok: back where one was')
  await escapeCloses(p,'sky again')
  for(const [key,act] of [['m','map'],['r','radio'],['/','help'],['l','landmarks'],['p','flights'],['F2','towns']]){
    await p.keyboard.press(key)
    s=await prove(p,'key '+key)
    assert.equal(s.current,act,'key '+key+' should open '+act)
    await escapeCloses(p,'key '+key)
  }
  console.log('keys ok: M R / L P F2 all land in the shell')

  await p.keyboard.press('/')
  await p.locator('#contents').evaluate(el=>el.scrollTop=el.scrollHeight)
  await p.click('[data-menu-section=world]')
  assert.equal(await p.locator('#contents').evaluate(el=>el.scrollTop),0,'new section starts at the top')
  await escapeCloses(p,'section change')

  // Every page from the last, crossing sections, never Back, never closed.
  await p.click('[data-act=towns]')
  for(const [key,title] of [
    ['explore','Places to explore'],['sky','Sky & weather'],['towns','Choose a town'],
    ['builder','Your look'],['flights','Flights'],['you','You'],['radio','Sound & radio'],
    ['landmarks','Wikipedia landmarks'],['display','Display & controls'],['souvenirs','Souvenirs'],
    ['contribute','Suggest or build a place'],['help','Controls'],['tour','Playground tour'],['map','County map'],
  ])await switchTo(p,key,title)
  // No trip is started here, so Road trip opens Choose a town with its note.
  await p.click('[data-menu-section=go]')
  await p.click('[data-menu-page=planner]')
  await p.waitForFunction(()=>document.querySelector('#contents .lead')?.textContent.includes('Start a road trip'),null,{timeout:15000})
  await prove(p,'road trip without a trip')
  console.log('road trip ok: starts a trip from towns, as before')
  // The Back button left inside Display now goes to its section landing.
  await switchTo(p,'display','Display & controls')
  await p.evaluate(()=>{[...document.querySelectorAll('#contents button')].find(b=>b.textContent.trim()==='Back')?.click()})
  await p.waitForFunction(()=>document.querySelector('[data-menu-page][aria-current="page"]')?.dataset.menuPage==='radio',null,{timeout:15000})
  console.log('in-page Back ok: Display Back lands on Sound & radio')
  // Drill down in Places to explore, Escape out, rail straight on.
  await switchTo(p,'explore','Places to explore')
  await p.getByRole('button',{name:/Pacific Coast/}).first().click()
  await p.waitForFunction(()=>document.getElementById('panelTitle').textContent==='Pacific Coast',null,{timeout:15000})
  await p.evaluate(()=>{[...document.querySelectorAll('#contents details button')].find(b=>b.offsetParent&&b.textContent.trim()&&b.textContent.trim()!=='All regions')?.click()})
  await p.waitForFunction(()=>document.getElementById('panel').className.includes('place'),null,{timeout:15000})
  await prove(p,'place drill-down')
  await escapeCloses(p,'place drill-down')
  await p.click('[data-act=menu]')
  await prove(p,'pause after drill-down')
  await switchTo(p,'towns','Choose a town')
  console.log('drill-down ok: Escape closes, pause reopens, rail switches on')

  // Walking only phone also proves the thumb bar, done below. Falls here:
  // the falls world forces walking, so Road trip hides and You offers the falls.
  await escapeCloses(p,'towns')
  await p.evaluate(()=>{window.CountyQA.game.world.falls={}})
  await p.click('[data-act=sky]')
  await prove(p,'falls sky')
  assert.ok(await p.evaluate(()=>document.querySelector('[data-menu-page=planner]').hidden),'falls: Road trip should hide while walking')
  await p.click('[data-menu-section=you]')
  await p.waitForFunction(()=>document.getElementById('panelTitle').textContent==='You',null,{timeout:15000})
  const fallsText=await p.locator('#contents').innerText()
  assert.match(fallsText,/Return to the footbridge/);assert.match(fallsText,/Restore sunset/)
  assert.ok(!fallsText.includes('Play mode'),'falls: no play mode choice')
  console.log('falls ok: falls returns offered, no play mode, road trip hidden')
  await escapeCloses(p,'falls you')
  await p.evaluate(()=>{delete window.CountyQA.game.world.falls})

  // At the Wall, Search names joins Go.
  await p.evaluate(()=>{const g=window.CountyQA.game;g.world.wall={origin:{x:g.body.x,z:g.body.z}}})
  await p.click('[data-act=menu]')
  await p.click('[data-menu-section=go]')
  assert.ok(await p.locator('[data-menu-page=search]').isVisible(),'wall: Search names should show in Go')
  await switchTo(p,'search','Search names')
  console.log('wall ok: Search names reachable from Go')
  await escapeCloses(p,'search names')
  await p.evaluate(()=>{delete window.CountyQA.game.world.wall})

  // Test drive: only Resume and Exit test drive.
  await p.evaluate(()=>{window.CountyQA.game.returnToDeck=window.CountyQA.game})
  await p.click('[data-act=menu]')
  s=await prove(p,'test drive')
  assert.equal(s.title,'You')
  assert.ok(await p.evaluate(()=>document.querySelector('.menuSections').hidden),'test drive: sections hidden')
  assert.ok(await p.getByRole('button',{name:'Exit test drive'}).first().isVisible(),'test drive: Exit test drive in sight')
  console.log('test drive ok: Resume and Exit test drive only')
  await escapeCloses(p,'test drive')
  await p.evaluate(()=>{window.CountyQA.game.returnToDeck=null})

  // Underground for real: walk down the Smithsonian stairs into transit.
  const mp=await freshPage(wide,'metro=smithsonian')
  const transit=await mp.evaluate(()=>{
    const g=window.CountyQA.game,body=g.player
    for(let i=0;i<200&&!g.transit;i++){body.x+=Math.sin(body.yaw)*.3;body.z+=Math.cos(body.yaw)*.3;window.CountyQA.frame(1/60)}
    return !!g.transit
  })
  assert.ok(transit,'metro: walking down the stairs should enter transit')
  await mp.evaluate(()=>window.CountyQA.frame(0))
  await mp.click('[data-act=menu]')
  s=await prove(mp,'underground menu')
  await mp.click('[data-menu-section=go]')
  await mp.waitForFunction(()=>document.getElementById('panel').className.includes('metro'),null,{timeout:15000})
  s=await prove(mp,'underground metro page')
  assert.match(s.title,/Metro/)
  assert.equal(s.current,'metro')
  assert.ok(await mp.evaluate(()=>document.querySelector('[data-menu-page=planner]').hidden),'underground: Road trip hidden')
  assert.ok(await mp.locator('[data-menu-page=towns]').isVisible(),'underground: towns still reachable')
  await switchTo(mp,'radio','Sound & radio')
  await switchTo(mp,'metro','Metro')
  console.log('underground ok: metro page, radio, and back to metro by rail')
  await mp.screenshot({path:'shots/after/wide-metro.png'})
  await escapeCloses(mp,'underground')
  await mp.close()
  await wide.close()

  // Phone in walking mode: bar at the bottom of the screen, road trip hidden.
  const phone=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',hasTouch:true,isMobile:true})
  await phone.addInitScript(init)
  const ph=await freshPage(phone,'walk=1')
  await ph.click('[data-act=towns]')
  s=await prove(ph,'phone shield')
  assert.equal(s.current,'towns')
  const navBox=await ph.locator('#menuNav').boundingBox()
  assert.ok(navBox&&navBox.y>844*.55&&navBox.y+navBox.height<=844,'phone: menu bar should sit at the bottom, got '+JSON.stringify(navBox))
  assert.ok(await ph.evaluate(()=>document.querySelector('[data-menu-page=planner]').hidden),'walking: Road trip hidden')
  await ph.screenshot({path:'shots/after/phone-menu.png'})
  console.log('phone ok: bar at bottom, walking hides road trip')
  await switchTo(ph,'sky','Sky & weather')
  await switchTo(ph,'builder','Your look')
  await switchTo(ph,'towns','Choose a town')
  console.log('phone switching ok: section then page, Resume always in sight')
  await escapeCloses(ph,'phone towns')
  await phone.close()
  console.log('menu-check passed: every door, every page, special places, phone bar')
}finally{
  await browser.close()
}
