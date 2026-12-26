// Pictures of bridges and the corners beside them, for before and after.
//   SHOTS=dir PAGE=build.html node scripts/bridge-shots.mjs [view ...]   ANYTOWN_GPU=1 for a real GPU
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
// Where to look, then metres to stand back from the bridge, along it, and above the ground.
const views={
  creek:[40.01379,-105.28725,62,-45,15],
  corner:[30.26860,-97.75122,55,40,15],
  overpass:[35.59664,-82.55959,70,-45,16],
  river:[45.51320,-122.67084,170,-120,38],
  ...JSON.parse(process.env.SPOTS||'{}')
}
const dir=process.env.SHOTS||'renders/bridges'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch(process.env.ANYTOWN_GPU==='1'?{channel:'chromium',args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer']}:
  {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const names=process.argv.slice(2).length?process.argv.slice(2):Object.keys(views)
async function visit(name){
  const [lat,lon,back,along,up]=views[name],errors=[]
  const page=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'))
  url.searchParams.set('qa','1');url.searchParams.set('quality','high')
  await page.goto(url.href,{timeout:60000})
  await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
  await page.evaluate(()=>window.CountyQA.act('towns'))
  await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
  await page.getByRole('button',{name:'Search',exact:true}).click()
  await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
  await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.002,lat,{timeout:60000})
  const {data,at}=await page.evaluate(([back,along,up])=>{
    const q=window.CountyQA,g=q.game,w=g.world,mid=s=>({x:(s.a.x+s.b.x)/2,z:(s.a.z+s.b.z)/2})
    g.setDate('2026-06-12');g.setHour(15.5);g.changeWeather('Clear')
    ;[g.cloud,g.rain,g.fog,g.wet]=[.15,0,0,0]
    // The nearest bridge, the same one in every build.
    const s=w.segments.filter(s=>s.bridge&&s.len>5).sort((a,b)=>Math.hypot(mid(a).x,mid(a).z)-Math.hypot(mid(b).x,mid(b).z))[0]
    const c=mid(s),k=Math.sin(s.yaw),z=Math.cos(s.yaw),ground=w.terrainHeight?.(c.x,c.z)||0
    // Start from the asked-for side and turn until no mapped building is in the way.
    const cut=(p,q,a,b)=>{const o=(p,q,r)=>(q.x-p.x)*(r.z-p.z)-(q.z-p.z)*(r.x-p.x);return o(p,q,a)*o(p,q,b)<0&&o(a,b,p)*o(a,b,q)<0}
    const blocks=w.buildings.filter(b=>b.points&&!b.estimated&&Math.hypot(b.points[0].x-c.x,b.points[0].z-c.z)<400)
    const hidden=p=>blocks.some(b=>b.points.some((q,i)=>cut(p,c,q,b.points[(i+1)%b.points.length])))
    const spots=[1,.75,.55,.4].flatMap(r=>[...Array(24).keys()].map(i=>{
      const turn=(i%2?-1:1)*Math.ceil(i/2)*Math.PI/12,x=(back*Math.cos(turn)-along*Math.sin(turn))*r,y=(back*Math.sin(turn)+along*Math.cos(turn))*r
      return {x:c.x+z*x+k*y,z:c.z-k*x+z*y}
    }))
    const from=spots.find(p=>!hidden(p))||spots[0]
    q.cam.switch(g,'block')
    Object.assign(g.player,{x:from.x,z:from.z,hidden:true})
    q.cam.lookUntil=1e9;q.cam.cut=true
    for(let i=0;i<60;i++)q.frame(.05)
    const eye={...q.cam.previous,pos:{x:from.x,y:ground+up,z:from.z},target:{x:c.x,y:ground+3,z:c.z},focus:{x:c.x,z:c.z},fov:52}
    for(let i=0;i<40;i++)q.view.render(g,eye,null)
    return {data:q.view.r.domElement.toDataURL('image/jpeg',.92),at:{street:s.name||s.kind,length:Math.round(s.len),x:Math.round(c.x),z:Math.round(c.z)}}
  },[back,along,up])
  writeFileSync(`${dir}/${name}.jpg`,Buffer.from(data.split(',')[1],'base64'))
  await page.close()
  return {name,...at,errors}
}
let failed=false
// Two at a time keeps the graphics card and the map server comfortable.
while(names.length)await Promise.all(names.splice(0,2).map(async name=>{
  try{const r=await visit(name);failed||=!!r.errors.length;console.log(JSON.stringify(r))}
  catch(e){failed=true;console.log(name,String(e).slice(0,400))}
}))
await browser.close()
if(failed)process.exitCode=1
