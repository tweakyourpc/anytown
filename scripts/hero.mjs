// Makes the picture at the top of the README, docs/hero.jpg, from the game itself.
//   node scripts/hero.mjs [shot ...]     pictures go to SHOTS, the finished graphic to OUT
//   ONLY=compose uses pictures taken before · ANYTOWN_GPU=1 · BROWSER=<chromium path> · PAGE=build.html
// To change it, edit `shots` and `tiles`. Places outside Anytown download their map, so this needs a network.
import {createRequire} from 'node:module'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const dir=process.env.SHOTS||'renders/hero',out=process.env.OUT||'docs/hero.jpg'
// Eye and aim are [latitude, longitude, metres above the sea]; near: metres east, up and south of the player.
const extra=process.env.VIEWS?JSON.parse(readFileSync(process.env.VIEWS,'utf8')):{}
const shots={
  bridge:{at:[37.8199,-122.4783],eye:[37.8287,-122.4722,100],aim:[37.8228,-122.4806,92],hour:'dusk',fov:46,size:[1600,900]},
  square:{at:[40.758,-73.9855],east:[[34,1.7,-92],[48,14,-130]],hour:21,after:14,fov:62},
  hills:{at:[37.8021,-122.4187],eye:[37.7993,-122.4186,45],aim:[37.8050,-122.4197,15],ground:true,hour:15,fov:50},
  boats:{at:[24.5571,-81.8069],sail:true,dawn:true},
  cow:{cow:true,fov:42},
  ...extra
}
const tiles=[['square','Midnight in Times Square'],['hills','Real streets, real hills'],['boats','Take a boat out'],['cow','Ride the cow']]
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({...(process.env.BROWSER?{executablePath:process.env.BROWSER}:{channel:'chromium'}),
  args:process.env.ANYTOWN_GPU==='1'?['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
async function take(id){
  const s=shots[id],[width,height]=s.size||[1032,576],page=await browser.newPage({viewport:{width,height}}),errors=[]
  page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,300)))
  await page.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1,clean:true})))
  // Live headlines and theater listings belong to others: fine on the square, not in our own picture.
  await page.route(/nytimes|abcnews|wikipedia/,route=>route.abort())
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));url.searchParams.set('qa','1');url.searchParams.set('quality','high')
  await page.goto(url.href,{timeout:60000});await page.waitForFunction(()=>window.CountyQA?.game,null,{timeout:60000})
  if(s.at){
    const name=s.at.join(', ')
    await page.evaluate(()=>window.CountyQA.act('towns'))
    await page.locator('form input').first().fill(name)
    await page.getByRole('button',{name:'Search',exact:true}).click()
    await page.getByRole('button',{name,exact:true}).click()
    await page.waitForFunction(a=>Math.abs(window.CountyQA.game.world.lat-a)<.002,s.at[0],{timeout:60000})
  }
  const {data,note}=await page.evaluate(async s=>{
    const q=window.CountyQA,g=q.game,wait=async seconds=>{let last=performance.now();const end=last+seconds*1000;while(performance.now()<end){await new Promise(r=>setTimeout(r,8));const now=performance.now();q.frame(Math.min((now-last)/1000,.1));last=now}}
    g.changeWeather('Clear');if(s.hour!=null)g.setHour(s.hour)
    let pos,target
    if(s.eye){
      const {scale,ox,oy}=g.world.projection,sea=-(g.world.land?.datum||0)
      const at=([lat,lon,y])=>({x:((lon+180)/360*16384-ox)*scale,z:((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192-oy)*scale,y:y+sea})
      pos=at(s.eye);target=at(s.aim)
      q.cam.switch(g,'drone');Object.assign(g.drone,{x:pos.x,z:pos.z,y:Math.max(6,s.eye[2])});await wait(2)
      for(let i=0;i<150&&q.pending;i++)await wait(.1)
      Object.assign(g.drone,{x:pos.x,z:pos.z});await wait(2)
      // Heights over a hill are easier to give above its ground.
      if(s.ground)for(const p of [pos,target])p.y+=g.world.relief(p.x,p.z)-sea
    }else if(s.east){
      [pos,target]=s.east.map(([x,y,z])=>({x,y,z}));g.setDate('2026-12-28');g.setHour(s.hour)
      q.cam.switch(g,'first');Object.assign(g.player,{x:pos.x,z:pos.z,deck:0,speed:0});q.cam.lookUntil=1e9
      // Seconds after midnight on New Year's Eve, when the signs carry wishes and no advertisements.
      if(s.after!=null){g.setDate('2026-12-31');g.setHour(0);g.ms+=(86400+s.after-6)*1000;g.rate=1}
      await wait(6)
    }else if(s.sail){
      if(!g.watchSun(!!s.dawn))return {note:'no open water'}
      q.cam.switch(g,'street');q.cam.heading=g.vehicle.yaw+(s.turn||0);q.cam.alt=s.alt||.1;q.cam.lookUntil=1e9;q.cam.cut=true;await wait(6)
    }else if(s.cow){
      g.setHour(s.hour||10);const cow=g.cars.find(v=>v.type==='cow');if(!cow)return {note:'no cow: '+g.cars.map(v=>v.type)}
      Object.assign(g.player,{x:cow.x+1,z:cow.z,speed:0});await wait(.3)
      for(let i=0;i<9&&g.vehicle?.type!=='cow';i++){g.interact();await wait(.4)}
      const v=g.vehicle;if(!v)return {note:'not on the cow'};await wait(1)
      const [side,y,ahead]=s.from||[-3.2,1.7,4.6],sin=Math.sin(v.yaw),cos=Math.cos(v.yaw),x=side*cos+ahead*sin,z=ahead*cos-side*sin,h=g.world.relief?.(v.x,v.z)||0;pos={x:v.x+x,y:h+y,z:v.z+z};target={x:v.x,y:h+(s.look||1.5),z:v.z}
    }
    const c=pos?{pos,target,fov:s.fov,focus:{x:pos.x,z:pos.z,deck:0,yaw:0}}:{...q.cam.previous}
    if(s.cow)c.focus={x:g.body.x,z:g.body.z,deck:0,yaw:0}
    for(let i=0;i<10;i++)q.view.render(g,c,null)
    return {data:q.view.r.domElement.toDataURL('image/jpeg',.95),note:g.timeText+' '+g.world.name}
  },s)
  console.log(id,note,errors.length?errors[0]:'')
  if(data)writeFileSync(`${dir}/${id}.jpg`,Buffer.from(data.split(',')[1],'base64'));else process.exitCode=1
  await page.close()
}
if(process.env.ONLY!=='compose')await Promise.all((process.argv.length>2?process.argv.slice(2):Object.keys(shots)).map(take))
if(process.env.ONLY!=='shots'&&['bridge',...tiles.map(t=>t[0])].every(id=>existsSync(`${dir}/${id}.jpg`))){
  const image=id=>'data:image/jpeg;base64,'+readFileSync(`${dir}/${id}.jpg`).toString('base64')
  const page=await browser.newPage({viewport:{width:1600,height:900}})
  await page.setContent(`<style>
    *{box-sizing:border-box;margin:0}body{width:1600px;height:900px;position:relative;overflow:hidden;font-family:Inter,Arial,sans-serif;color:#fff8e9;background:url(${image('bridge')}) center/cover}
    .shade{position:absolute;inset:0;background:linear-gradient(90deg,#071019d9,#07101980 34%,transparent 62%),linear-gradient(0deg,#071019f0,#071019a0 26%,transparent 44%)}
    .words{position:absolute;left:80px;top:70px}.bar{width:121px;height:9px;background:#ffad49;margin-bottom:36px}
    h1{font-size:124px;line-height:1;font-weight:900;font-style:italic;letter-spacing:-.035em;text-transform:uppercase;text-shadow:3px 4px 0 #0a1016}
    h2{font-size:37px;color:#ffbd6b;margin:26px 0 12px}p{font-size:26px;line-height:1.42;width:640px;text-shadow:0 2px 6px #000}
    .row{position:absolute;left:76px;right:76px;bottom:22px;display:grid;grid-template-columns:repeat(4,1fr);gap:24px}
    img{display:block;width:100%;height:194px;object-fit:cover;border-radius:16px;border:2px solid #fff8e9}span{display:block;margin-top:14px;font-size:21px;font-weight:700;color:#ffbd6b}
  </style><div class="shade"></div><div class="words"><div class="bar"></div><h1>Anytown,<br>USA</h1><h2>Real America, remixed.</h2><p>Drive, fly, sail or walk anywhere in the US. Real streets, real hills and real weather, in one HTML file.</p></div>
  <div class="row">${tiles.map(([id,text])=>`<div><img src="${image(id)}"><span>${text}</span></div>`).join('')}</div>`)
  await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:out,type:'jpeg',quality:88});console.log(out)
}
await browser.close()
