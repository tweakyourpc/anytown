// The same frozen frame in Classic and Sunlit lighting, then frame times
// with TIME=1 (run nothing else on the GPU for those). CRAWL=1 holds the camera
// still, slides the shadow map in 7 cm steps and reports how much of the picture
// changes: a street with steady shadows should not change at all.
//   SHOTS=dir node scripts/light-shots.mjs [scene ids...]   ANYTOWN_GPU=1 for a real GPU
// PLAYWRIGHT_FROM can name a package.json whose node_modules has Playwright.
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/light',gpu=process.env.ANYTOWN_GPU==='1'
const width=Number(process.env.WIDTH||1920),height=Number(process.env.HEIGHT||1080),quality=process.env.QUALITY||'high'
mkdirSync(dir,{recursive:true})
const scenes=[
  {id:'golden-street',date:'2026-10-10',hour:17.7,weather:'Clear',mode:'street',spot:'main'},
  {id:'golden-wet',date:'2026-10-10',hour:17.7,weather:'After rain',mode:'street',spot:'main',turn:.5},
  {id:'golden-trees',date:'2026-10-10',hour:17.7,weather:'Clear',mode:'street',spot:'trees',sun:true},
  {id:'golden-block',date:'2026-10-10',hour:17.2,weather:'Clear',mode:'block',spot:'main',turn:2.4},
  {id:'summer-noon',date:'2026-06-20',hour:12,weather:'Clear',mode:'block'},
  {id:'overcast',date:'2026-10-10',hour:14,weather:'Overcast',mode:'street',spot:'main'},
  {id:'opening-dusk',date:'2026-12-25',hour:'dusk',weather:'After rain',mode:'block'},
  {id:'night',date:'2026-10-10',hour:22,weather:'After rain',mode:'street',spot:'main'},
  {id:'fog-morning',date:'2026-10-10',hour:8,weather:'Fog',mode:'street',spot:'trees',sun:true},
  {id:'washington',query:{metro:'smithsonian'},date:'2026-10-10',hour:17.7,weather:'Clear',mode:'street',sun:true},
  {id:'falls',query:{falls:'1'},hour:17.7,weather:'Clear',mode:'street'}
]
const only=process.argv.slice(2)
const browser=await chromium.launch(gpu?{channel:'chromium',args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer']}:
  {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const report=[]
async function shoot(scene){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error'&&!/CORS|ERR_FAILED/.test(m.text()))errors.push(m.text().slice(0,1500))})
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve('dist/anytown.html'))
  for(const [k,v] of Object.entries({qa:'1',quality,...scene.query}))url.searchParams.set(k,v)
  await page.goto(url.href,{timeout:60000})
  await page.waitForFunction(()=>document.body.dataset.ready==='true'||/Could not/.test(document.getElementById('status').innerText),null,{timeout:60000})
  await page.addStyleTag({content:'body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}'})
  const setup=await page.evaluate(s=>{
    const q=window.CountyQA,g=q.game
    if(s.date)g.setDate(s.date)
    g.setHour(s.hour);g.changeWeather(s.weather)
    q.cam.switch(g,s.mode)
    for(let i=0;i<10;i++)g.tick(.1)
    ;[g.cloud,g.rain,g.fog,g.wet]=g.conditions.values
    g.setHour(s.hour)
    q.frame(.016)
    const d=q.view.lighting.sun.dir
    if(s.spot==='trees'){
      // Stand in the shade of the fullest group of trees, facing the sun.
      const trees=g.world.props.filter(p=>p.type==='tree'),near=t=>trees.filter(o=>Math.hypot(o.x-t.x,o.z-t.z)<16).length
      const best=trees.map(t=>[near(t),t]).sort((a,b)=>b[0]-a[0])[0][1],l=Math.hypot(d[0],d[2])
      Object.assign(g.player,{x:best.x-d[0]/l*15,z:best.z-d[2]/l*15})
    }
    if(s.spot==='main'){
      const near=r=>g.world.buildings.filter(b=>Math.hypot(b.x-(r.a.x+r.b.x)/2,b.z-(r.a.z+r.b.z)/2)<70).length
      const street=g.world.segments.filter(r=>/main/i.test(r.name||'')).sort((a,b)=>near(b)-near(a))[0]
      if(!street)throw Error('No Main Street: '+[...new Set(g.world.segments.map(r=>r.name))].slice(0,12))
      const {a,b}=street
      Object.assign(g.player,{x:(a.x+b.x)/2+3,z:(a.z+b.z)/2+3})
      q.cam.heading=Math.atan2(b.x-a.x,b.z-a.z)
    }
    if(s.sun)q.cam.heading=Math.atan2(d[0],d[2])+.12
    if(s.turn)q.cam.heading+=s.turn
    q.cam.lookUntil=1e9
    q.cam.cut=true
    for(let i=0;i<4;i++)q.frame(.016)
    return {sun:+q.view.lighting.sun.alt.toFixed(1),device:q.view.device}
  },scene)
  const result={id:scene.id,...setup}
  for(const mode of ['Classic','Sunlit']){
    Object.assign(result,await page.evaluate(([m,timing])=>{
      const v=window.CountyQA.view,g=window.CountyQA.game,c=window.CountyQA.cam.previous
      v.setLighting(m)
      const gl=v.r.getContext(),px=new Uint8Array(4)
      const run=n=>{for(let i=0;i<n;i++)v.render(g,c,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}
      run(40)
      const times=[0]
      for(let k=0;k<(timing?9:0);k++){const t=performance.now();run(20);times.push((performance.now()-t)/20)}
      times.sort((a,b)=>a-b)
      run(2)
      return {[m+' ms']:+times[times.length>>1].toFixed(2),[m+' draws']:v.stats.draws,size:v.frame.width+'x'+v.frame.height,shadow:v.settings.shadow,sunlit:v.sunlit}
    },[mode,process.env.TIME==='1']))
    if(process.env.CRAWL==='1')result[mode+' crawl %']=await page.evaluate(()=>{
      const v=window.CountyQA.view,g=window.CountyQA.game,c=window.CountyQA.cam.previous
      const gl=v.r.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
      const x=Math.round(c.focus.x),z=Math.round(c.focus.z)
      let last=null,changed=0,n=0
      for(let i=0;i<8;i++){
        // Settle the noise filter on the same phase each time.
        v.dirty=true;v.air.tick=0
        const cam={...c,focus:{x:x-.28+i*.07,z:z-.28+i*.07}}
        for(let k=0;k<32;k++)v.render(g,cam,null)
        const px=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px)
        if(last){for(let j=0;j<px.length;j+=4)if(Math.abs(px[j+1]-last[j+1])>5)changed++;n+=w*h}
        last=px
      }
      return +(100*changed/n).toFixed(3)
    })
    // The WebGL canvas has no preserved buffer: draw and read in one task.
    const data=await page.evaluate(()=>{const q=window.CountyQA;q.view.render(q.game,q.cam.previous,null);return q.view.r.domElement.toDataURL('image/jpeg',.93)})
    writeFileSync(`${dir}/${scene.id}-${mode.toLowerCase()}.jpg`,Buffer.from(data.split(',')[1],'base64'))
  }
  if(errors.length)result.errors=errors
  await page.close()
  return result
}
try{
  for(const s of scenes)if(!only.length||only.includes(s.id)){
    try{report.push(await shoot(s))}catch(e){report.push({id:s.id,failed:String(e).slice(0,1800)})}
    console.log(JSON.stringify(report.at(-1)))
  }
}finally{await browser.close()}
writeFileSync(dir+'/report.json',JSON.stringify(report,null,1))
if(report.some(r=>r.failed||r.errors))process.exitCode=1
