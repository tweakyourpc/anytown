// One look at each water site: two viewpoints after the water clock runs.
//   node scripts/water-shots.mjs [site ids...]      SHOTS=dir  ANYTOWN_GPU=1 for real GPU
import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {waterSites} from '../src/water-sites.js'

const dir=process.env.SHOTS||'renders/water'
mkdirSync(dir,{recursive:true})
const gpu=process.env.ANYTOWN_GPU==='1'
const browser=await chromium.launch({args:gpu?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const ids=process.argv.slice(2).length?process.argv.slice(2):waterSites.filter(s=>!s.district).map(s=>s.id)
for(const id of ids){
  const page=await browser.newPage({viewport:{width:1280,height:760}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  const url=pathToFileURL(resolve('dist/anytown.html'))
  url.searchParams.set('qa','1');url.searchParams.set('water',id);url.searchParams.set('quality',process.env.QUALITY||'medium')
  await page.goto(url.href,{timeout:120000})
  await page.waitForFunction(()=>document.body.dataset.ready==='true'||/Could not/.test(document.getElementById('status').innerText),null,{timeout:180000})
  for(const view of [0,1]){
    await page.evaluate(v=>{
      const sel=document.getElementById('riverView')
      if(sel&&sel.options.length>v){sel.selectedIndex=v;sel.dispatchEvent(new Event('change'))}
      const q=window.CountyQA
      for(let i=0;i<8;i++){q.game.flowTime+=.37;q.frame(i*40)}
    },view)
    await page.screenshot({path:`${dir}/${id}-${view}.jpg`,quality:88})
  }
  const facts=await page.evaluate(()=>{const w=window.CountyQA.game.world;return {name:w.name,falls:w.water?.falls.slice(0,3).map(f=>`${f.name||'drop'} ${f.H.toFixed(0)} m ${f.Q.toFixed(1)} m3/s`),looks:(w.lookouts||[]).map(l=>l.name)}})
  console.log(id,JSON.stringify(facts),errors.length?'ERRORS '+errors.join(' | ').slice(0,600):'')
  await page.close()
}
await browser.close()
