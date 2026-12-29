// Drives real interchanges with the keyboard and measures what goes wrong:
// sudden jumps, driving through another road, and a view blocked by one.
//   SHOTS=dir PAGE=build.html node scripts/bridge-drive.mjs [place ...]   ANYTOWN_GPU=1 for a real GPU, BROWSER=path for another Chromium
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
// Routes in metres from the place, or null for the street that passes underneath and the bridge above it.
const places={
  wagner:[40.70859,-73.99989,{climb:[[-27,-72],[0,-3],[3,10],[4,23],[4,31],[3,37],[-2,50]],over:[[47,10],[6,1],[-10,-3],[-25,-9],[-46,-20],[-57,-27]],beside:[[-15,-55],[17,6],[22,14],[38,33]]}],
  crosstown:[40.44475,-79.99013,null],
  northshore:[40.44856,-80.01202,null],
  brooklynbridge:[40.70930,-74.00102,null],
  // Over the crest, and down the long ramp to where the road leaves the bridge.
  skyway:[27.6205,-82.6556,null,{far:200,only:'over'}],
  skywayramp:[27.5975,-82.6330,null,{far:200,only:'over'}],
  skywaynorth:[27.6432,-82.6725,null,{far:200,only:'over'}]
}
const dir=process.env.SHOTS||'renders/bridge-drive'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch(process.env.ANYTOWN_GPU==='1'?{...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--disable-software-rasterizer']}:
  {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
async function visit(place){
  const [lat,lon,given,{far:reach=100,only}={}]=places[place],errors=[]
  const page=await browser.newPage({viewport:{width:1280,height:720}})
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
  const routes=given||await page.evaluate(([reach,only])=>{
    const w=window.CountyQA.game.world,out={}
    const off=s=>{const l=s.len*s.len,t=Math.max(0,Math.min(1,-(s.a.x*(s.b.x-s.a.x)+s.a.z*(s.b.z-s.a.z))/l));return Math.hypot(s.a.x+t*(s.b.x-s.a.x),s.a.z+t*(s.b.z-s.a.z))}
    for(const [name,bridge] of [['under',false],['over',true]]){
      if(only&&name!==only)continue
      const s=w.segments.filter(s=>!!s.bridge===bridge&&s.len>3).sort((a,b)=>off(a)-off(b))[0]
      // Carry straight on, about 100 m each way.
      const walk=(n,yaw)=>{
        const path=[[n.x,n.z]]
        for(let far=0;far<reach;){
          const e=n.links.map(e=>[Math.cos(e.yaw-yaw),e]).sort((a,b)=>b[0]-a[0])[0]
          if(!e||e[0]<.5)break
          n=e[1].to;yaw=e[1].yaw;far+=e[1].len;path.push([n.x,n.z])
        }
        return path
      }
      const path=[...walk(s.a,s.yaw+Math.PI).reverse(),...walk(s.b,s.yaw)]
      out[name]=s.oneway<0?path.reverse():path
    }
    return out
  },[reach,only])
  // A bridge can be mapped as one piece of a kilometre: begin 200 m before the place.
  if(only)for(const [name,path] of Object.entries(routes)){
    const fine=path.slice(1).flatMap(([x,z],i)=>{const [u,v]=path[i],n=Math.ceil(Math.hypot(x-u,z-v)/20);return Array.from({length:n},(_,k)=>[u+(x-u)*k/n,v+(z-v)*k/n])})
    const near=fine.reduce((b,q,i)=>Math.hypot(...q)<Math.hypot(...fine[b])?i:b,0);routes[name]=fine.slice(Math.max(0,near-10),near+11)
  }
  for(const [name,path] of Object.entries(routes)){
    const r=await page.evaluate(([path,high,exact])=>{
      const q=window.CountyQA,g=q.game,w=g.world,press=(code,on)=>window.dispatchEvent(new window.KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}))
      const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
      g.setDate('2026-06-12');g.setHour(15.5);g.changeWeather('Clear')
      ;[g.cloud,g.rain,g.fog,g.wet]=[.15,0,0,0]
      if(g.vehicle){g.vehicle.speed=0;g.leave()}
      const yaw=Math.atan2(path[1][0]-path[0][0],path[1][1]-path[0][1])
      const car=window.mine||=g.cars.find(c=>c.type==='sedan')
      for(let i=g.cars.length-1;i>=0;i--)if(g.cars[i]!==car)g.cars.splice(i,1)
      Object.assign(car,{x:path[0][0],z:path[0][1],yaw,heading:yaw,speed:0,deck:high,edge:null,ai:false})
      Object.assign(g.player,{x:car.x,z:car.z,yaw,deck:high,hidden:false})
      g.enter(car);car.deck=high
      Object.assign(q.cam,{lookUntil:0,heading:yaw,cut:true});q.cam.switch(g,'street')
      const base=(x,z)=>w.relief?.(x,z)||0,height=v=>(v.deck||0)+base(v.x,v.z)
      // Height of a road at a place, from what the build itself stores.
      const roads=(x,z,pad)=>[...w.streets.near({x,z},14)].flatMap(s=>{
        const t=((x-s.a.x)*(s.b.x-s.a.x)+(z-s.a.z)*(s.b.z-s.a.z))/(s.len*s.len)
        if(t<0||t>1||Math.hypot(s.a.x+t*(s.b.x-s.a.x)-x,s.a.z+t*(s.b.z-s.a.z)-z)>s.width/2+pad)return []
        if(!s.bridge)return []
        // Absolute heights: with real hills the ground below may do anything.
        const list=s.top||s.rise,at=t*((list?.length||1)-1),i=Math.min((list?.length||2)-2,Math.floor(at))
        return [(list?list[i]+(list[i+1]-list[i])*(at-i):6.9)+(s.top?0:base(x,z))]
      })
      if(exact)g.player.deck=car.deck=Math.max(...roads(car.x,car.z,2))-base(car.x,car.z)
      const out={jump:0,through:0,blocked:0,top:0,steep:0,time:0,end:''},shots=[]
      let at=1,stuck=0
      for(let i=0;i<1500&&at<path.length;i++){
        const v=g.vehicle,[tx,tz]=path[at],e=turn(v.yaw,Math.atan2(tx-v.x,tz-v.z)),before=[height(v),v.x,v.z]
        press('KeyW',v.speed<9);press('KeyA',e>.05);press('KeyD',e<-.05)
        if(i%10===0)for(let k=g.cars.length-1;k>=0;k--)if(g.cars[k]!==v)g.cars.splice(k,1)
        q.frame(1/30)
        const y=height(v),moved=Math.hypot(v.x-before[1],v.z-before[2]),rise=Math.abs(y-before[0])
        if(i>5){if(rise>out.jump)out.jumpAt=[Math.round(v.x),Math.round(v.z)];out.jump=Math.max(out.jump,rise);if(moved>.1&&rise<.4)out.steep=Math.max(out.steep,rise/moved)}
        out.top=Math.max(out.top,v.deck||0)
        // Another road's deck is 1.3 m thick, and the car 1.6 m tall.
        if(roads(v.x,v.z,0).some(d=>d-y>.5&&d-y<2.9))out.through++
        const c=q.cam.previous?.pos
        if(c&&[.15,.3,.45,.6,.75].some(k=>{
          const x=c.x+(v.x-c.x)*k,z=c.z+(v.z-c.z)*k,h=c.y+(y+1.2-c.y)*k
          return roads(x,z,0).some(d=>h>d-1.3&&h<d+.05)
        }))out.blocked++
        if(i%15===0)shots.push(q.view.r.domElement.toDataURL('image/jpeg',.85))
        if(Math.hypot(tx-v.x,tz-v.z)<5)at++
        out.time=i/30
        stuck=v.speed<.4&&i>60?stuck+1:0
        if(stuck>45){out.end='stuck at '+Math.round(v.x)+','+Math.round(v.z);break}
      }
      for(const k of ['KeyW','KeyA','KeyD'])press(k,false)
      out.end||=at>=path.length?'arrived':'ran out of time'
      return {out,shots}
    },[path,name==='over'?6.9:0,!!only])
    r.shots.forEach((d,i)=>writeFileSync(`${dir}/${place}-${name}-${String(i).padStart(2,'0')}.jpg`,Buffer.from(d.split(',')[1],'base64')))
    const o=r.out
    console.log(JSON.stringify({place,route:name,end:o.end,seconds:+o.time.toFixed(1),biggestJump:+o.jump.toFixed(2),secondsThroughARoad:+(o.through/30).toFixed(1),secondsViewBlocked:+(o.blocked/30).toFixed(1),jumpAt:o.jumpAt,steepest:Math.round(o.steep*100)+'%',highest:+o.top.toFixed(1),shots:r.shots.length,errors}))
  }
  const looks=await page.evaluate(()=>{
    const q=window.CountyQA
    return [[-60,52,30],[45,-50,22]].map(([x,z,y])=>{
      const c={...q.cam.previous,pos:{x,y,z},target:{x:0,y:6,z:0},focus:{x:0,z:0},fov:55}
      for(let i=0;i<25;i++)q.view.render(q.game,c,null)
      return q.view.r.domElement.toDataURL('image/jpeg',.88)
    })
  })
  looks.forEach((d,i)=>writeFileSync(`${dir}/${place}-from-${i}.jpg`,Buffer.from(d.split(',')[1],'base64')))
  await page.close()
}
for(const p of process.argv.slice(2).length?process.argv.slice(2):Object.keys(places))
  try{await visit(p)}catch(e){process.exitCode=1;console.log(p,String(e).slice(0,400))}
await browser.close()
