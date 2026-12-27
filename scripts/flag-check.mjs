// Goes abroad by search, by portal and by typed coordinates, and looks which flag flies there.
//   node scripts/flag-check.mjs [Kyoto Paris] · SHOTS=dir for pictures · BROWSER, ANYTOWN_GPU, PAGE as in hero.mjs
import {createRequire} from 'node:module'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS;if(dir)mkdirSync(dir,{recursive:true})
// Name, what is typed, how one gets there, the flag expected.
const trips=[['Paris','Paris','search','fr'],['Kyoto','Kyoto','portal','jp'],['Bern','46.948, 7.4474','coordinates','ch'],['London','51.5007, -0.1246','coordinates','gb'],
  ['Detroit','42.3314, -83.0458','coordinates','us'],['Windsor','42.3149, -83.0364','coordinates','ca'],['Rio','Rio de Janeiro','portal','br'],['Boise','Boise','search','us']]
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
let bad=0
const only=process.argv.slice(2)
await Promise.all(trips.filter(t=>!only.length||only.includes(t[0])).map(async([name,typed,how,flag])=>{
  const page=await browser.newPage({viewport:{width:960,height:540}}),errors=[]
  page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,200)))
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));url.searchParams.set('qa','1');url.searchParams.set('quality','high')
  try{
    await page.goto(url.href);await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
    const first=await page.evaluate(()=>window.CountyQA.game.world.id)
    await page.evaluate(()=>window.CountyQA.act('towns'))
    await page.locator('form input').first().fill(typed)
    await page.getByRole('button',{name:'Search',exact:true}).click()
    const pick=page.locator('#contents .stack button').filter({hasText:typed.split(',')[0]})
    await (how==='portal'?pick.filter({hasText:'Portal to'}):pick).first().click()
    await page.evaluate(async first=>{const q=window.CountyQA,end=performance.now()+60000;let last=performance.now()
      const step=async()=>{await new Promise(r=>setTimeout(r,12));const now=performance.now();q.frame(Math.min((now-last)/1000,.1));last=now}
      while(q.game.world.id===first&&performance.now()<end){await step();const g=q.game;if(g.portal&&g.world.id===first)Object.assign(g.player,{x:g.portal.x,z:g.portal.z})}
      const rest=performance.now()+4000;while(performance.now()<rest)await step()},first)
    const s=await page.evaluate(async()=>{const q=window.CountyQA,g=q.game,w=g.world,poles=w.props.filter(p=>p.type==='flag'),f=poles[0]
      if(f){g.setHour(13);g.changeWeather('Windy');q.cam.switch(g,'first');Object.assign(g.player,{x:f.x+7,z:f.z+9,deck:0});q.cam.heading=Math.atan2(-7,-9);q.cam.alt=-.42;q.cam.lookUntil=1e9;let last=performance.now();for(let i=0;i<160;i++){await new Promise(r=>setTimeout(r,12));const now=performance.now();q.frame(Math.min((now-last)/1000,.1));last=now}}
      return {here:w.name,said:g.notice?.text||document.querySelector('#contents .state')?.textContent||'',portal:!!g.portal,country:w.country,nation:w.nation,region:w.region,poles:poles.length,shown:q.flags?.ready??null,metric:w.props.filter(p=>p.type==='limit').slice(0,1).map(p=>p.metric||p.kmh?'km/h':'mph')[0]}})
    const ok=(s.nation||'us')===flag&&s.poles>0&&(s.shown===null||s.shown===flag)&&!errors.length;if(!ok)bad++
    console.log(ok?'✓':'✗',name.padEnd(8),how.padEnd(11),JSON.stringify(s),errors[0]||'')
    if(dir)await page.screenshot({path:`${dir}/${name}.jpg`,type:'jpeg',quality:85})
  }catch(e){bad++;console.log('✗',name,String(e.message).split('\n')[0],errors[0]||'')}
  await page.close()
}))
await browser.close();process.exitCode=bad?1:0
