// Street and rooftop pictures of real towns, for judging regional buildings.
//   SHOTS=dir node scripts/town-shots.mjs philadelphia phoenix ...   ANYTOWN_GPU=1 for a real GPU, BROWSER=path
// PAGE=other.html SPOTS=dir/id-spots.json pictures another build from the same places.
// Needs the network: streets come from OpenFreeMap and building use from FEMA.
import {createRequire} from 'node:module'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/towns',gpu=process.env.ANYTOWN_GPU==='1'
const places={philadelphia:[39.927,-75.16],phoenix:[33.476,-112.048],iowa:[40.964,-91.553],chicago:[41.94,-87.715],neworleans:[29.964,-90.045],
  boston:[42.33,-71.05],brooklyn:[40.671,-73.977],downtownbrooklyn:[40.6925,-73.987],flatbush:[40.6501,-73.9496],midtown:[40.752,-73.985],sanfrancisco:[37.757,-122.431],santafe:[35.683,-105.935],seattle:[47.671,-122.34],
  dallas:[32.98,-96.75],atlanta:[33.755,-84.345],denver:[39.732,-104.952],levittown:[40.724,-73.514],capitolhill:[38.889,-76.994],
  bradenton:[27.483,-82.572],galveston:[29.296,-94.79]}
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch(gpu?{...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer']}:
  {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
async function visit(id){
  const page=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'}),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error'&&!/CORS|ERR_FAILED|Failed to load/.test(m.text()))errors.push(m.text().slice(0,900))})
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'))
  for(const [k,v] of Object.entries({qa:'1',quality:'high',...id==='washington'?{metro:'smithsonian'}:{}}))url.searchParams.set(k,v)
  await page.goto(url.href,{timeout:60000})
  await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
  const started=Date.now()
  if(places[id]){
    const [lat,lon]=places[id]
    await page.evaluate(()=>window.CountyQA.act('towns'))
    await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
    await page.getByRole('button',{name:'Search',exact:true}).click()
    await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
    await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.01,lat,{timeout:60000})
  }
  await page.addStyleTag({content:'body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}'})
  const result={id,load:Date.now()-started,...await page.evaluate(()=>{
    const w=window.CountyQA.game.world,count=k=>{const o={};for(const b of w.buildings){const v=b.look?.[k]||'-';o[v]=(o[v]||0)+1}return o}
    return {region:w.locale?.region,buildings:w.buildings.length,structures:w.structures?.length,guessed:w.buildings.filter(b=>b.guess).length,types:count('type'),styles:count('style')}
  })}
  const saved=process.env.SPOTS&&JSON.parse(readFileSync(`${process.env.SPOTS}/${id}-spots.json`)),spots={}
  for(const view of (process.env.VIEWS||'home,home2,shops,above').split(',')){
    const {data,spot}=await page.evaluate(([v,known,date])=>{
      const q=window.CountyQA,g=q.game,w=g.world
      g.setDate(date);g.setHour(/night/.test(v)?21.5:v==='home2'?18.6:v==='steam'?8.4:15.5);g.changeWeather('Clear')
      ;[g.cloud,g.rain,g.fog,g.wet]=[.15,0,0,0]
      let spot=known
      if(!spot&&v==='basin'){
        // From the bank of the Tidal Basin, looking across to the Jefferson Memorial.
        const area=w.water.areas.filter(a=>a.name==='Tidal Basin').sort((a,b)=>b.size-a.size)[0]
        const mid=area.ring.reduce((s,p)=>({x:s.x+p.x/area.ring.length,z:s.z+p.z/area.ring.length}),{x:0,z:0})
        const hall=w.buildings.find(b=>/Jefferson Memorial/.test(b.name||''))||mid
        const from=area.ring.map(p=>[Math.hypot(p.x-hall.x,p.z-hall.z),p]).sort((a,b)=>b[0]-a[0])[0][1]
        const l=Math.hypot(from.x-mid.x,from.z-mid.z)
        spot={x:from.x+(from.x-mid.x)/l*7,z:from.z+(from.z-mid.z)/l*7,heading:Math.atan2(hall.x-from.x,hall.z-from.z)}
      }
      if(!spot&&/^steam/.test(v)&&w.vents?.length){
        // Looking along the street from behind the vent with the most company.
        const near=p=>w.vents.filter(o=>Math.hypot(o.x-p.x,o.z-p.z)<75).length
        const p=[...w.vents].filter(o=>Math.hypot(o.x,o.z)<600&&o.grate).sort((a,b)=>near(b)-near(a))[0]||w.vents[0]
        const ahead=w.vents.filter(o=>Math.sin(p.yaw)*(o.x-p.x)+Math.cos(p.yaw)*(o.z-p.z)>0&&Math.hypot(o.x-p.x,o.z-p.z)<75).length
        const yaw=p.yaw+(ahead*2>=near(p)?0:Math.PI)
        spot={x:p.x-Math.sin(yaw)*9,z:p.z-Math.cos(yaw)*9,heading:yaw}
      }
      if(!spot&&v==='tanks'){
        const list=w.buildings.filter(b=>b.look?.tanks&&Math.hypot(b.x,b.z)<600),near=p=>list.filter(o=>Math.hypot(o.x-p.x,o.z-p.z)<90).length
        const b=list.sort((a,c)=>near(c)-near(a))[0]
        if(b)spot={x:b.x-60,z:b.z-60,heading:Math.PI/4,top:b.height}
      }
      // The street with the most of what the picture is about.
      const want=v==='shops'?b=>/shop|office|flats|federal/.test(b.look?.type):b=>b.look?.type==='house'
      const rank=w.segments.filter(s=>s.len>40&&s.width<=12&&!/motorway|ramp|service|trunk/.test(s.kind)).map(s=>{
        const m={x:(s.a.x+s.b.x)/2,z:(s.a.z+s.b.z)/2}
        return [[...w.terrain.near(m,48)].filter(b=>b.look&&Math.hypot(b.x-m.x,b.z-m.z)<62&&want(b)).length,s]
      }).sort((a,b)=>b[0]-a[0])
      if(!spot){
      const s=rank[v==='home2'?Math.min(rank.length-1,60):Math.min(3,rank.length-1)][1],yaw=Math.atan2(s.b.x-s.a.x,s.b.z-s.a.z)
      const side=v==='above'?0:-s.width/2+.6
      spot={x:(s.a.x*.7+s.b.x*.3)+Math.cos(yaw)*side,z:(s.a.z*.7+s.b.z*.3)-Math.sin(yaw)*side,heading:yaw-(v==='above'?.3:.95)}
      }
      q.cam.switch(g,/above|basin|tanks/.test(v)?'block':'street')
      Object.assign(g.player,{x:spot.x,z:spot.z})
      q.cam.heading=spot.heading
      q.cam.lookUntil=1e9;q.cam.cut=true
      // Trees take their season from a check every two seconds of game time.
      for(let i=0;i<60;i++)q.frame(.05)
      g.player.hidden=true
      let c=q.cam.previous
      if(v==='tanks'){
        // From just above the roofs, across the thickest cluster of tanks.
        const y=w.terrainHeight?.(spot.x,spot.z)||0,s=Math.sin(spot.heading),z=Math.cos(spot.heading)
        c={...c,pos:{x:spot.x,y:y+spot.top+13,z:spot.z},target:{x:spot.x+s*60,y:y+spot.top+2,z:spot.z+z*60},focus:{x:spot.x+s*40,z:spot.z+z*40},fov:52}
      }
      for(let i=0;i<30;i++)q.view.render(g,c,null)
      return {data:q.view.r.domElement.toDataURL('image/jpeg',.92),spot}
    },[view,saved?.[view],process.env.DATE||'2026-06-12'])
    spots[view]=spot
    writeFileSync(`${dir}/${id}-${view}.jpg`,Buffer.from(data.split(',')[1],'base64'))
  }
  if(!saved)writeFileSync(`${dir}/${id}-spots.json`,JSON.stringify(spots))
  result.wet=await page.evaluate(()=>{
    const w=window.CountyQA.game.world,areas=w.water?.areas||[],out={}
    const within=(p,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i].z>p.z)!==(r[j].z>p.z)&&p.x<(r[j].x-r[i].x)*(p.z-r[i].z)/(r[j].z-r[i].z)+r[i].x)c=!c;return c}
    for(const p of w.props)if(/tree|lamp|mailbox|sign/.test(p.type)&&areas.some(a=>within(p,a.ring)&&!(a.holes||[]).some(h=>within(p,h)))){const k=p.species||p.type;out[k]=(out[k]||0)+1}
    return {inWater:out,cherries:w.props.filter(p=>p.species==='cherry').length}
  })
  if(process.env.TIME==='1')result.ms=await page.evaluate(()=>{
    const q=window.CountyQA,gl=q.view.r.getContext(),px=new Uint8Array(4),times=[]
    for(let k=0;k<9;k++){const t=performance.now();for(let i=0;i<20;i++)q.view.render(q.game,q.cam.previous,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);times.push((performance.now()-t)/20)}
    times.sort((a,b)=>a-b)
    return {frame:+times[4].toFixed(2),draws:q.view.stats.draws,vertices:q.view.district.resident}
  })
  if(errors.length)result.errors=[...new Set(errors)].slice(0,4)
  await page.close()
  return result
}
let failed=false
await Promise.all(process.argv.slice(2).map(async id=>{
  try{const r=await visit(id);failed||=!!r.errors;console.log(JSON.stringify(r))}
  catch(e){failed=true;console.log(id,String(e).slice(0,600))}
}))
await browser.close()
if(failed)process.exitCode=1
