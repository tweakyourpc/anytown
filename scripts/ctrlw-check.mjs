// Flying down must never use Ctrl: Ctrl+W closes the browser tab.
//   PAGE=build.html node scripts/ctrlw-check.mjs   BROWSER=path, ANYTOWN_GPU=1
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const page=await browser.newPage({viewport:{width:1000,height:600}}),errors=[]
page.on('pageerror',e=>errors.push(String(e)))
await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));url.searchParams.set('qa','1')
await page.goto(url.href)
await page.waitForFunction(()=>window.CountyQA?.game)
await page.locator('#game').click({position:{x:500,y:300}})
if(await page.evaluate(()=>!!document.querySelector('dialog[open]')))await page.keyboard.press('Escape')
const run=n=>page.evaluate(n=>{for(let i=0;i<n;i++)window.CountyQA.frame(1/30);return +(window.CountyQA.game.drone?.y??NaN).toFixed(2)},n)
await page.evaluate(()=>window.CountyQA.act('drone'))
await page.keyboard.down('Space');const start=await run(90);await page.keyboard.up('Space')
await run(30);const rest=await run(1)
await page.keyboard.down('Control');const ctrl=await run(30);await page.keyboard.up('Control')
await page.keyboard.down('KeyC');const c=await run(30);await page.keyboard.up('KeyC')
// Closing: asks in the middle of a move, and stays out of the way otherwise.
const asks=()=>page.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true})))
await page.keyboard.down('Control');const held=await asks();await page.keyboard.up('Control')
await page.keyboard.down('KeyW');const moving=await asks();await page.keyboard.up('KeyW')
const idle=await asks()
const ok=c<rest-.5&&Math.abs(ctrl-rest)<.05&&held&&moving&&!idle&&!errors.length
console.log(JSON.stringify({ok,start,rest,afterCtrl:ctrl,afterC:c,asksWithCtrlHeld:held,asksWhileMoving:moving,asksWhenIdle:idle,errors}))
await browser.close()
process.exitCode=ok?0:1
