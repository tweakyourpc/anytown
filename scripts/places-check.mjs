// Visits places through the "Places to explore" menu, as a player does, and reports what is there.
//   node scripts/places-check.mjs                 every national park
//   node scripts/places-check.mjs Zion Acadia     only these (short names from src/places.js)
//   PART=1/2 one half · SHOTS=dir a picture of every arrival · PAGES=6 at a time · BROWSER, ANYTOWN_GPU, PAGE as in hero.mjs
import {createRequire} from 'node:module'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {places} from '../src/places.js'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const [part,parts]=(process.env.PART||'1/1').split('/').map(Number),asked=process.argv.slice(2)
const list=places.filter(p=>asked.length?asked.includes(p.short):p.kind==='park').filter((p,i)=>i%parts===part-1),dir=process.env.SHOTS
const unknown=asked.filter(n=>!places.some(p=>p.short===n))
if(unknown.length)throw Error('Not in src/places.js: '+unknown.join(', '))
if(dir)mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
let bad=0
async function visitor(){
  const page=await browser.newPage({viewport:{width:960,height:540}}),errors=[]
  page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,200)))
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));url.searchParams.set('qa','1');url.searchParams.set('quality','high')
  await page.goto(url.href);await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
  for(let p;(p=list.shift());){
    const faults=[],started=Date.now()
    let s={}
    try{
      await page.evaluate(()=>window.CountyQA.act('explore'))
      await page.getByRole('button',{name:new RegExp('^'+p.region+'\\b')}).click()
      for(const d of await page.locator('#contents details:not([open]) summary').all())await d.click()
      await page.locator('#contents details button').filter({hasText:p.short}).first().click()
      await page.getByRole('button',{name:'Go there',exact:true}).click()
      await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.0001,p.lat,{timeout:45000})
      s=await page.evaluate(async()=>{
        const q=window.CountyQA,g=q.game;g.changeWeather('Clear');g.setHour(14)
        const times=[];let last=performance.now()
        for(let i=0;i<400&&(i<60||g.world.park&&!g.world.plaques);i++){await new Promise(r=>setTimeout(r,12));const now=performance.now();q.frame(Math.min((now-last)/1000,.1));times.push(performance.now()-now);last=now}
        const w=g.world,at=g.player,plaques=w.plaques||[]
        times.splice(0,30);times.sort((a,b)=>a-b)
        return {park:w.park,wild:!!w.wild,heights:!!w.land,off:Math.round(Math.hypot(at.x,at.z)),buildings:w.buildings.length,plants:q.view.woods?.count||0,frame:+times[times.length>>1].toFixed(1),
          plaques:plaques.length,nearest:Math.round(Math.min(...plaques.map(a=>Math.hypot(a.x-at.x,a.z-at.z)))),
          onRoad:plaques.filter(a=>[...w.streets.near(a,12)].some(r=>{const dx=r.b.x-r.a.x,dz=r.b.z-r.a.z,t=Math.max(0,Math.min(1,((a.x-r.a.x)*dx+(a.z-r.a.z)*dz)/(dx*dx+dz*dz)));return Math.hypot(a.x-r.a.x-dx*t,a.z-r.a.z-dz*t)<r.width/2+.4})).length}
      })
      if(!s.heights)faults.push('no heights');if(s.off>450&&!p.note)faults.push('starts '+s.off+' m away');if(s.onRoad)faults.push('plaque on a road')
      if(p.kind==='park'&&!p.note&&!s.park)faults.push('the map knows no park here');if(s.park&&!s.plaques)faults.push('no plaques')
      if(dir)await page.screenshot({path:`${dir}/${p.short.replace(/\W+/g,'-')}.jpg`,type:'jpeg',quality:80})
    }catch(e){faults.push(String(e.message).split('\n')[0]);faults.push(await page.locator('#contents .state').first().textContent({timeout:500}).catch(()=>''))}
    if(errors.length)faults.push(errors.shift())
    if(faults.length)bad++
    console.log((faults.length?'✗ ':'✓ ')+p.short.padEnd(28),`${s.off??'-'} m from the point · ${s.plaques??0} plaques, first at ${s.nearest??'-'} m · ${s.plants??0} plants · ${s.buildings??0} buildings${s.wild?', open country':''} · ${s.frame} ms · ${((Date.now()-started)/1000).toFixed(0)} s`,faults.filter(Boolean).join('; '))
  }
  await page.close()
}
await Promise.all(Array.from({length:Number(process.env.PAGES||6)},visitor))
await browser.close()
console.log(bad?bad+' places need a look':'All places reached');process.exitCode=bad?1:0
