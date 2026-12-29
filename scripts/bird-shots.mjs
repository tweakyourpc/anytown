// Pictures of every bird in the air: from below, from above, through one wing beat, and flocks crossing the town.
//   SHOTS=dir node scripts/bird-shots.mjs [below above beat flock]   ANYTOWN_GPU=1 for a real GPU
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {ANIMALS} from '../src/animals.js'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/birds',only=process.argv.slice(2),wants=n=>!only.length||only.includes(n)
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch(process.env.ANYTOWN_GPU==='1'?{channel:'chromium',args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer']}:
  {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const page=await browser.newPage({viewport:{width:1600,height:900}}),errors=[]
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error'&&!/CORS|ERR_|Failed to load/.test(m.text()))errors.push(m.text().slice(0,900))})
await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'))
url.searchParams.set('qa','1');url.searchParams.set('quality','high')
await page.goto(url.href,{timeout:60000})
await page.waitForFunction(()=>window.CountyQA?.game&&document.body.dataset.ready==='true',null,{timeout:60000})
const birds=ANIMALS.filter(a=>a.fly>0).map(a=>JSON.parse(JSON.stringify(a)))
const shot=async id=>writeFileSync(`${dir}/${id}.png`,await page.screenshot())
await page.evaluate(()=>{
  const q=window.CountyQA,g=q.game,w=q.wildlife
  g.setDate('2027-05-12');g.setHour(10.5);g.changeWeather('Clear')
  document.getElementById('hud').style.visibility='hidden'
  q.cam.switch(g,'first');q.cam.heading=2.4;q.cam.alt=-.75;q.cam.lookUntil=1e9;q.cam.cut=true
  for(let i=0;i<20;i++)q.frame(.05)
  window.live=w.update.bind(w);w.update=()=>{}
  for(const a of w.agents)w.remove(a)
  w.agents=[]
  // Puts one bird in the picture: column, row, metres away, and how it is turned.
  window.put=(spec,x,y,far,[pitch,yaw,roll],t,phase,scale)=>{
    q.view.eye.updateMatrixWorld();const e=q.view.eye.matrixWorld.elements,a=w.makeAgent(g,spec),b=a.bird
    w.show(a,true);b.fly(t,phase);b.position.y=0;b.scale.setScalar(scale)
    a.group.position.set(...[0,1,2].map(k=>e[12+k]-e[8+k]*far+e[k]*x+e[4+k]*y))
    a.group.rotation.set(pitch,yaw+q.cam.heading,roll);window.shown.push(a);return a
  }
  window.shown=[]
  window.clean=()=>{for(const a of window.shown)w.remove(a);window.shown=[]}
})
const sheet=(name,turn)=>page.evaluate(({birds,turn})=>{
  window.clean()
  birds.forEach((s,i)=>window.put(s,(i%6-2.5)*2.35,(1-Math.floor(i/6))*2.4,8,turn,0,.02+i*.13%.3,1.05/(s.size*(s.size>1?1.15:.8))))
  for(let i=0;i<3;i++)window.CountyQA.frame(.001)
  const a=window.shown[0].group,v=window.CountyQA.view
  return [a.position.toArray(),v.eye.position.toArray(),[...v.eye.matrixWorld.elements].slice(8,15),window.shown.length,!!a.parent,window.shown[0].bird.visible]
},{birds,turn}).then(x=>{if(process.env.DEBUG)console.log(JSON.stringify(x));return shot(name)})
if(wants('below'))await sheet('birds-below',[-.15,1.05,0])
if(wants('above'))await sheet('birds-above',[-2.2,.3,0])
if(wants('beat')){
  await page.evaluate(birds=>{
    window.clean()
    ;['robin','crow','goose','egret'].forEach((id,r)=>{
      const s=birds.find(b=>b.id===id)
      for(let i=0;i<8;i++)window.put(s,(i-3.5)*1.75,(1.5-r)*1.75,8,[-.05,.9,0],0,i/8,.78/(s.size*(s.size>1?1.1:.75)))
    })
    for(let i=0;i<3;i++)window.CountyQA.frame(.001)
  },birds)
  await shot('birds-beat')
}
if(wants('flock')){
  await page.evaluate(()=>{window.clean();window.CountyQA.wildlife.update=window.live})
  for(const id of ['goose','crow','mallard','grackle','egret']){
    const n=await page.evaluate(spec=>{
      const q=window.CountyQA,g=q.game,w=q.wildlife
      if(w.crossing){for(const m of w.crossing.crowd.meshes)w.scene.remove(m);w.crossing=null}
      const c=w.startCrossing(g,spec,9)
      if(!c)return 0
      for(let i=0;i<999&&c.left>265;i++){w.cross(g,9,.05,false);w.t+=.05}
      const b=c.birds[Math.min(2,c.birds.length-1)],p=g.player
      q.cam.heading=Math.atan2(b.x-p.x,b.z-p.z);q.cam.alt=-Math.atan2(b.y-1.7,Math.hypot(b.x-p.x,b.z-p.z));q.cam.lookUntil=1e9;q.cam.cut=true
      for(let i=0;i<3;i++)q.frame(.001)
      return c.birds.length
    },birds.find(b=>b.id===id))
    console.log(id,n);await shot('flock-'+id)
  }
}
if(wants('flush')){
  await page.evaluate(birds=>{
    window.clean()
    const q=window.CountyQA,g=q.game,w=q.wildlife,h=q.cam.heading;w.update=window.live;w.agents=[]
    ;['robin','crow','cardinal','grackle','pigeon'].forEach((id,i)=>{
      const a=w.makeAgent(g,birds.find(b=>b.id===id)),side=(i-2)*2.2,d=11
      Object.assign(a,{x:g.player.x+Math.sin(h)*d+Math.cos(h)*side,z:g.player.z+Math.cos(h)*d-Math.sin(h)*side,mode:'ground',timer:9});a.y=g.player.y||0;w.agents.push(a)
    })
    window.flushed=[...w.agents];q.cam.alt=-.16;q.cam.lookUntil=1e9;q.cam.cut=true
    for(let i=0;i<14;i++)q.frame(.05)
  },birds)
  await shot('flush-1')
  console.log('flush',await page.evaluate(()=>{for(let i=0;i<12;i++)window.CountyQA.frame(.05);return window.flushed.map(a=>a.spec.id+' '+a.mode+' '+a.y.toFixed(1))}));await shot('flush-2')
}
const cost=await page.evaluate(()=>{
  const w=window.CountyQA.wildlife,g=window.CountyQA.game,a=[]
  for(let i=0;i<300;i++){const t=performance.now();w.update(g,1/60);a.push(performance.now()-t)}
  a.sort((x,y)=>x-y);return {median:+a[150].toFixed(3),p95:+a[285].toFixed(3),max:+a[299].toFixed(2),agents:w.agents.length}
})
console.log(JSON.stringify({cost,errors:[...new Set(errors)].slice(0,4)}))
await browser.close()
if(errors.length)process.exitCode=1
