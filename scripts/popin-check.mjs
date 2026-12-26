// Drives through a real city and counts cars and people that appear or vanish in view.
//   PAGE=build.html node scripts/popin-check.mjs [lat lon]   TRAFFIC=Busy, BROWSER=path, ANYTOWN_GPU=1
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const [lat,lon]=process.argv.length>3?process.argv.slice(2).map(Number):[41.88200,-87.63100]
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const page=await browser.newPage({viewport:{width:640,height:360}}),errors=[]
page.on('pageerror',e=>errors.push(String(e)))
await page.addInitScript(traffic=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,traffic,liveClock:false,liveWeather:false,liveDefaults:1})),process.env.TRAFFIC||'Light')
const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));url.searchParams.set('qa','1')
await page.goto(url.href);await page.waitForFunction(()=>window.CountyQA?.game)
await page.evaluate(()=>window.CountyQA.act('towns'))
await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
await page.getByRole('button',{name:'Search',exact:true}).click()
await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.002,lat,{timeout:60000})
const result=await page.evaluate(async()=>{
  const q=window.CountyQA,g=q.game,d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),out={}
  if(!g.vehicle)g.enter(g.cars[0])
  const v=g.vehicle,first=g.world,tally={metres:0,maps:1,carsPopIn:0,carsVanish:0,peoplePopIn:0,peopleVanish:0,nearestPopIn:999,trafficInView:0}
  // Follow the streets, straight on where possible, at 25 m/s.
  let edge=null,at=0,samples=0,world=first
  const ms=[]
  const pick=()=>{
    if(!edge||world!==g.world){
      if(edge)tally.maps++
      world=g.world
      const s=[...world.streets.near(v,40)].filter(s=>s.width>=6&&!s.bridge).sort((a,b)=>d({x:(a.a.x+a.b.x)/2,z:(a.a.z+a.b.z)/2},v)-d({x:(b.a.x+b.b.x)/2,z:(b.a.z+b.b.z)/2},v))[0]
      const e=[s.a,s.b].flatMap(n=>n.links.filter(e=>e.seg===s).map(e=>({n,e}))).sort((a,b)=>Math.cos(b.e.yaw-v.yaw)-Math.cos(a.e.yaw-v.yaw))[0]
      edge=e;at=Math.max(0,(v.x-e.n.x)*Math.sin(e.e.yaw)+(v.z-e.n.z)*Math.cos(e.e.yaw))
    }else{
      const n=edge.e.to,e=n.links.filter(e=>e.to!==edge.n&&e.seg.width>=5).sort((a,b)=>Math.cos(b.yaw-edge.e.yaw)-Math.cos(a.yaw-edge.e.yaw))[0]||n.links[0]
      edge={n,e};at=0
    }
  }
  pick()
  const until=performance.now()+45000
  while(tally.metres<1500&&performance.now()<until){
    const cars=new Set(g.cars),people=new Set(g.people),spot={x:v.x,z:v.z}
    at+=.83;tally.metres+=.83
    if(at>edge.e.len||world!==g.world)pick()
    Object.assign(v,{x:edge.n.x+Math.sin(edge.e.yaw)*at,z:edge.n.z+Math.cos(edge.e.yaw)*at,yaw:edge.e.yaw,heading:edge.e.yaw,speed:0,slide:null})
    const t=performance.now();q.frame(1/30);ms.push(performance.now()-t)
    for(const c of g.cars)if(!cars.has(c)&&d(c,v)<105){tally.carsPopIn++;tally.nearestPopIn=Math.min(tally.nearestPopIn,Math.round(d(c,v)))}
    for(const c of cars)if(!g.cars.includes(c)&&d(c,spot)<105)tally.carsVanish++
    for(const p of g.people)if(!people.has(p)&&d(p,v)<62)tally.peoplePopIn++
    for(const p of people)if(!g.people.includes(p)&&d(p,spot)<62)tally.peopleVanish++
    tally.trafficInView+=g.cars.filter(c=>c.ai&&d(c,v)<110).length;samples++
    if(samples%6===0)await new Promise(r=>setTimeout(r,8))
  }
  ms.sort((a,b)=>a-b)
  return Object.assign(out,tally,{frameMs:+ms[ms.length>>1].toFixed(1),slow1pc:+ms[Math.floor(ms.length*.99)].toFixed(1),cars:g.cars.length,metres:Math.round(tally.metres),trafficInView:+(tally.trafficInView/samples).toFixed(1)})
})
console.log(JSON.stringify({...result,errors}))
await browser.close()
