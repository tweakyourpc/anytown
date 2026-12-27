// Drives a car along every road around a place, in its lane, at the height of that road, and lists
// each spot where the car is held although the road goes on.
//   PAGE=build.html RADIUS=700 KIND=raised|all SHOTS=dir node scripts/road-check.mjs lat lon [lat lon ...]   ANYTOWN_GPU=1, BROWSER=path
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
// The game's own rules, to name what stops the car.
const rules=(await build({stdin:{contents:"export {hold,afloat,standing} from './src/rails.js';export {blocked} from './src/world.js';export {roadAtHeight} from './src/elevation.js';export {railSpans,railLine} from './src/clearance.js'",resolveDir:process.cwd()},
  bundle:true,write:false,format:'iife',globalName:'Rules',loader:{'.frag':'text','.vert':'text','.glsl':'text'},define:{__WORKER__:'""',__HEROES__:'""'},logLevel:'error'})).outputFiles[0].text
const args=process.argv.slice(2).map(Number),dir=process.env.SHOTS
if(dir)mkdirSync(dir,{recursive:true})
async function visit(lat,lon){
  const page=await (await browser.newContext({viewport:{width:1280,height:720}})).newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));url.searchParams.set('qa','1')
  await page.goto(url.href);await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
  await page.evaluate(()=>window.CountyQA.act('towns'))
  await page.getByRole('searchbox').or(page.locator('form input')).first().fill(lat+', '+lon)
  await page.getByRole('button',{name:'Search',exact:true}).click();await page.getByRole('button',{name:lat+', '+lon,exact:true}).click()
  await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.002,lat,{timeout:60000})
  // Offline from here on, or the next district would replace this one near its edge.
  await page.context().setOffline(true)
  await page.addScriptTag({content:rules+';window.Rules=Rules'})
  const out=await page.evaluate(([radius,all,seconds])=>{
    const q=window.CountyQA,g=q.game,w=g.world,{scale,ox,oy}=w.projection,draw=q.view.render,began=performance.now()
    const place=p=>{const n=Math.PI*(1-(p.z/scale+oy)/8192);return [+(Math.atan(Math.sinh(n))*180/Math.PI).toFixed(5),+((p.x/scale+ox)*360/16384-180).toFixed(5)]}
    const c={x:g.body.x,z:g.body.z}
    // The height of a road above the ground, as the build stores it.
    const deck=(s,x,z)=>{
      if(!s.graded)return 0
      const t=Math.max(0,Math.min(1,((x-s.a.x)*(s.b.x-s.a.x)+(z-s.a.z)*(s.b.z-s.a.z))/(s.len*s.len))),list=s.ground?s.top:s.rise,at=t*(list.length-1),i=Math.min(list.length-2,Math.floor(at))
      return list[i]+(list[i+1]-list[i])*(at-i)-(s.ground?s.ground(x,z):0)
    }
    const why=(x,z,h,yaw,to)=>{
      const R=window.Rules,l=2.3-.85,ends=[0,l,-l],sin=Math.sin(yaw),cos=Math.cos(yaw),v={x,z,deck:h},y=R.standing(w,v),at=d=>({x:to.x+sin*d,z:to.z+cos*d})
      if(ends.some(d=>R.blocked(w,at(d),.85,h)))return 'solid'
      if(R.afloat(w,to,y)||R.afloat(w,at(2.3),y))return 'water'
      for(const d of ends){
        const held=R.hold(w,{x:x+sin*d,z:z+cos*d},at(d),.85,y)
        if(held){
          const s=[...w.streets.near(at(d),14)].filter(s=>Math.abs(Math.sin(s.yaw-held.yaw))<1e-6&&(s.bridge||s.kind==='motorway'||s.graded)).map(s=>[s.kind,s.layer??s.level,s.bridge?'bridge':'ground',s.width,+(deck(s,x,z)).toFixed(1)].join(' '))
          return 'rail '+[...w.streets.near(at(d),14)].filter(s=>Math.abs(Math.sin(s.yaw-held.yaw))<1e-6&&s.bridge).slice(0,1).map(s=>JSON.stringify([1,-1].map(k=>R.railSpans(w,s,k).map(q=>q.map(Math.round))))+' len '+Math.round(s.len)+' at '+Math.round((x-s.a.x)*Math.sin(s.yaw)+(z-s.a.z)*Math.cos(s.yaw))+','+Math.round((x-s.a.x)*Math.cos(s.yaw)-(z-s.a.z)*Math.sin(s.yaw))).join('')+' '+Math.round(Math.abs(Math.asin(Math.sin(held.yaw-yaw)))*57.3)+'° of '+s.slice(0,2).join(' / ')
        }
      }
      return 'unknown, now at deck '+(v.deck??0).toFixed(1)+' road '+(R.roadAtHeight(w,{...v,yaw})?.y??-1).toFixed(1)
    }
    const near=s=>Math.hypot((s.a.x+s.b.x)/2-c.x,(s.a.z+s.b.z)/2-c.z),seen=new Set(),drivable=s=>s.width>4&&(all||s.bridge||s.graded)
    const roads=w.segments.filter(s=>drivable(s)&&near(s)<radius).sort((a,b)=>near(a)-near(b))
    g.setHour(13);g.changeWeather('Clear');if(!g.vehicle)g.enter(g.cars.find(c=>c.type==='sedan')||g.cars[0])
    q.view.render=()=>{}
    const v=g.vehicle,held=[];let metres=0,done=0,speed=14
    for(const first of roads)for(const dir of first.oneway?[first.oneway]:[1,-1]){
      if(performance.now()-began>seconds*1000)continue
      // Straight on from here, over whatever follows.
      const lane=[];let s=first,d=dir,far=0
      while(s&&far<500&&near(s)<radius+150){
        const key=w.segments.indexOf(s)+'|'+d;if(seen.has(key))break
        seen.add(key);lane.push([s,d]);far+=s.len
        const n=d>0?s.b:s.a,yaw=d>0?s.yaw:s.yaw+Math.PI
        const e=n.links.filter(e=>e.seg!==s&&drivable(e.seg)&&!(e.seg.oneway&&e.seg.oneway!==(e.seg.a===n?1:-1))).map(e=>[Math.cos(e.yaw-yaw),e]).sort((a,b)=>b[0]-a[0])[0]
        s=e&&e[0]>.75?e[1].seg:null;if(s)d=s.a===n?1:-1
      }
      if(!lane.length)continue
      done++
      let deckAt=null
      for(const [s,d] of lane){
        const yaw=d>0?s.yaw:s.yaw+Math.PI,off=s.laneOffset||0,sin=Math.sin(yaw),cos=Math.cos(yaw),from=d>0?s.a:s.b
        for(let along=0,tries=0;along<s.len&&tries<900;tries++){
          // Steered onto the middle of the lane, as a driver would.
          const x=from.x+sin*along-cos*off,z=from.z+cos*along+sin*off,h=deck(s,x,z)
          if(deckAt===null||tries===0||Math.abs((v.deck||0)-h)>1.5)Object.assign(v,{x,z,deck:h,edge:null})
          deckAt=h;Object.assign(v,{x,z,yaw,heading:yaw,speed,slide:null,spin:0,yawRate:0,lift:0});g.ledge=null;g.bore=null
          for(let k=g.cars.length-1;k>=0;k--)if(g.cars[k]!==v)g.cars.splice(k,1)
          q.frame(1/30)
          const went=(v.x-x)*sin+(v.z-z)*cos,want=speed/30
          // Into a tunnel: the game takes over there, as it should.
          if(g.bore)along+=want
          else if(went<want*.4){
            const near=[...w.solids.near({x,z},4)].filter(b=>b.points&&x>b.x0-4&&x<b.x1+4&&z>b.z0-4&&z<b.z1+4).map(b=>({kind:b.kind,height:+(b.height??-1).toFixed(1),name:b.name,parked:b.parked,estimated:b.estimated,layer:b.layer,min:b.min,through:b.through?.length}))
            held.push({why:why(x,z,h,yaw,{x:x+sin*want,z:z+cos*want}),after:[went,(v.x-x)*cos-(v.z-z)*sin,v.speed,v.lift||0,v.deck||0,g.cars.length,g.vehicle===v?1:0,g.cars.filter(c=>c!==v).reduce((m,c)=>Math.min(m,Math.hypot(c.x-x,c.z-z)),999)].map(n=>+n.toFixed(2)),said:g.toast?.text||g.notice||'',at:place({x,z}),x:Math.round(x),z:Math.round(z),road:s.name||s.kind,kind:s.kind,layer:s.layer??s.level,bridge:!!s.bridge,deck:+h.toFixed(1),width:s.width,along:Math.round(along),len:Math.round(s.len),near,wet:w.water&&!Number.isNaN(w.water.maskAt(x,z)),edge:Math.round(Math.min(x-w.limit.x0,w.limit.x1-x,z-w.limit.z0,w.limit.z1-z))})
            along+=8
          }else along+=want
          metres+=want
        }
      }
    }
    q.view.render=draw
    return {sameWorld:g.world===w,roads:roads.length,chains:done,left:roads.filter(s=>!seen.has(w.segments.indexOf(s)+'|1')&&!seen.has(w.segments.indexOf(s)+'|-1')).length,km:+(metres/1000).toFixed(1),seconds:Math.round((performance.now()-began)/1000),held}
  },[+process.env.RADIUS||700,process.env.KIND==='all',+process.env.SECONDS||45])
  console.log(JSON.stringify({place:[lat,lon],...out,held:out.held.length,why:out.held.reduce((n,h)=>{const k=h.why.split(' ')[0];n[k]=(n[k]||0)+1;return n},{}),errors}))
  for(const h of out.held.slice(0,+process.env.LIST||40))console.log(' ',JSON.stringify(h))
  if(dir&&out.held[0]){
    const pictures=await page.evaluate(list=>list.map(h=>{
      const q=window.CountyQA,y=(q.game.world.relief?.(h.x,h.z)||0)+h.deck
      const c={...q.cam.previous,pos:{x:h.x+14,y:y+11,z:h.z+20},target:{x:h.x,y:y+1,z:h.z},focus:{x:h.x,z:h.z},fov:60}
      for(let i=0;i<20;i++)q.view.render(q.game,c,null)
      return q.view.r.domElement.toDataURL('image/jpeg',.88)
    }),out.held.slice(0,4))
    pictures.forEach((d,i)=>writeFileSync(`${dir}/held-${lat}-${i}.jpg`,Buffer.from(d.split(',')[1],'base64')))
  }
  await page.context().close()
}
for(let i=0;i<args.length;i+=2)try{await visit(args[i],args[i+1])}catch(e){process.exitCode=1;console.log(args[i],String(e).slice(0,400))}
await browser.close()
