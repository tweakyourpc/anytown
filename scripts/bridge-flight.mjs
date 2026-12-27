// Go to the Golden Gate Bridge the way a player does, launch the drone there, hide the
// buttons, come down on the bridge again. HOW=portal|load|pin, BROWSER=<chromium path>.
import {createRequire} from 'node:module'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(import.meta.url)('playwright')
const how=process.env.HOW||'portal',dir='renders/flight-'+how,size=(process.env.SIZE||'1440x770').split('x').map(Number)
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.BROWSER,args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']})
const page=await browser.newPage({viewport:{width:size[0],height:size[1]},hasTouch:size[0]<700}),errors=[],failed=[]
page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,400)))
await page.addInitScript(()=>localStorage.getItem('anytown-v1')||localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveWeather:false,liveClock:true,liveDefaults:1})))
const url=pathToFileURL(resolve('dist/anytown.html'));url.searchParams.set('qa','1')
const check=(name,ok,detail='')=>{console.log((ok?'ok   ':'FAIL ')+name,detail);if(!ok)failed.push(name)}
const shot=name=>page.screenshot({path:dir+'/'+name+'.jpg',type:'jpeg'})
const state=()=>page.evaluate(()=>{const {game:g,view:v,cam}=window.CountyQA,d=g.drone,shown=[...document.querySelectorAll('#hud button')].filter(b=>b.checkVisibility()).map(b=>b.id||b.dataset.act)
  return {gate:!!v.gate,deck:Math.round(g.body.deck||0),street:g.street,drone:d&&Math.round(d.y),near:+v.eye.near.toFixed(2),up:v.eye.up.y,shown,prompt:g.prompt?.()?.label,phone:document.body.classList.contains('phone'),alt:cam.alt,credits:document.getElementById('osm').checkVisibility()}})
const run=()=>page.evaluate(()=>{let t=performance.now();window.setInterval(()=>{const n=performance.now();window.CountyQA.frame(Math.min(.1,(n-t)/1000));t=n},16)})
await page.goto(url.href);await page.waitForFunction(()=>window.CountyQA?.game);await run()
const through=()=>page.evaluate(()=>{const g=window.CountyQA.game,p=g.portal;Object.assign(g.focus,{x:p.x,z:p.z})})
await page.evaluate(()=>window.CountyQA.act('towns'))
const query=how==='pin'?'37.8087, -122.4750':'golden gate bridge'
await page.locator('form input').first().fill(query);await page.getByRole('button',{name:'Search',exact:true}).click();await page.waitForTimeout(400)
await page.getByRole('button',{name:how==='portal'?/^◎ Portal to/:how==='pin'?query:'Golden Gate Bridge, San Francisco',exact:how==='pin'}).first().click()
if(how==='portal'){await page.waitForTimeout(500);await through()}
await page.waitForFunction(()=>Math.abs(window.CountyQA.game.world.lat-37.81)<.05,null,{timeout:40000});await page.waitForTimeout(2000)
if(how==='pin'){
  // The spot the map gives for the bridge can be on the shore below it.
  await page.evaluate(()=>{const g=window.CountyQA.game,s=g.world.segments.filter(s=>s.famous).sort((a,b)=>b.len-a.len)[0];g.openPortal({kind:'local',x:s.x+45,z:s.z,yaw:0,name:'Golden Gate Bridge'})})
  await page.waitForTimeout(300);await through();await page.waitForTimeout(1500)
}
let s=await state();await shot('1-arrived')
check('arrives on the bridge',s.gate&&s.deck>5&&s.street==='Golden Gate Bridge',s.deck+' m up, '+s.street);check('no boat is offered up there',!/boat/i.test(s.prompt||''),s.prompt)
await page.keyboard.press('F5');await page.waitForTimeout(1200);s=await state();await shot('2-launched')
check('the drone starts above the road',s.drone>=s.deck+20&&s.up===1,s.drone+' m')
await page.keyboard.press('KeyX');await page.waitForTimeout(3600);s=await state();await shot('3-clear')
check('X leaves one button',s.shown.filter(b=>!['brake','run','lower'].includes(b)).join()==='show'&&!s.phone&&s.credits,s.shown.join())
await page.keyboard.down('Space');await page.waitForTimeout(3500);await page.keyboard.up('Space')
await page.mouse.move(size[0]/2,size[1]/2);await page.mouse.down();await page.mouse.move(size[0]/2,size[1]/2-110,{steps:8});await page.mouse.up();await page.waitForTimeout(400)
s=await state();await shot('4-climbed');check('keys still fly the drone',s.drone>s.deck+60,s.drone+' m, near '+s.near)
await page.keyboard.press('KeyT');await page.waitForTimeout(2500);s=await state();await shot('5-landed');check('T lands on the bridge again',s.drone==null&&s.deck>5&&s.street==='Golden Gate Bridge',s.deck+' m up, '+s.street)
await page.reload();await page.waitForFunction(()=>window.CountyQA?.game);await page.waitForTimeout(600)
check('the choice is remembered',await page.evaluate(()=>JSON.parse(localStorage.getItem('anytown-v1')).clean===true))
await page.locator('#show').click();await run();await page.waitForTimeout(400);s=await state();check('the small button brings them all back',s.shown.length>8&&!s.shown.includes('show'),s.shown.length)
check('no errors',!errors.length,errors[0]||'')
await browser.close();if(failed.length){console.error('failed: '+failed.join(', '));process.exitCode=1}
