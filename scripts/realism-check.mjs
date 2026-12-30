// Measures how believable real places are: trees per square kilometre, ground cover, and things standing where they cannot.
//   node scripts/realism-check.mjs [place ...]   PAGE=other.html SHOTS=dir ANYTOWN_GPU=1 PLAYWRIGHT_FROM=package.json
// Needs the network: the maps come from OpenFreeMap.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
// [latitude, longitude, date, hour]
const places={tampa:[27.9420,-82.4680,'2026-01-15',10],sebring:[27.4956,-81.4409,'2026-01-15',10],wetland:[27.4000,-81.1200,'2026-07-10',9],wyoming:[42.8330,-108.7307,'2026-10-10',17],
  alaska:[61.2181,-149.9003,'2026-07-10',14],arizona:[32.2500,-110.9300,'2026-05-15',18.6],ohio:[39.6500,-84.1300,'2026-05-20',10],atlanta:[33.7680,-84.3500,'2026-06-20',21]}
const todo=process.argv.slice(2).length?process.argv.slice(2):Object.keys(places)
const browser=await chromium.launch(process.env.ANYTOWN_GPU?{channel:'chromium',args:['--use-gl=angle','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']}:{args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
async function visit(id){
  const [lat,lon,date,hour]=places[id],p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  p.on('pageerror',e=>errors.push(String(e).slice(0,200)))
  await p.addInitScript(()=>localStorage.setItem('anytown-v1',JSON.stringify({introSeen:true,liveClock:false,liveWeather:false,liveDefaults:1})))
  const url=pathToFileURL(resolve(process.env.PAGE||'dist/anytown.html'));for(const [k,v] of [['qa','1'],['quality','high'],['at',lat+','+lon],['name',id]])url.searchParams.set(k,v)
  await p.goto(url.href);await p.waitForFunction(a=>Math.abs((window.CountyQA?.game?.world.lat||0)-a)<.03,lat,{timeout:60000});await p.waitForTimeout(2500)
  const facts=await p.evaluate(([date,hour])=>{
    const q=window.CountyQA,g=q.game,w=g.world;g.setDate(date);g.setHour(hour);g.changeWeather('Clear')
    for(let i=0;i<30;i++)q.frame(.05)
    const c=g.player,R=500,near=o=>Math.abs(o.x-c.x)<R&&Math.abs(o.z-c.z)<R,flat=(b,o)=>{
      let inside=false;const P=b.points
      for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i].z>o.z)!==(P[j].z>o.z)&&o.x<(P[j].x-P[i].x)*(o.z-P[i].z)/(P[j].z-P[i].z)+P[i].x)inside=!inside
      return inside
    }
    const houses=w.buildings.filter(b=>b.points&&near(b.points[0])),roads=w.segments.filter(s=>near(s.a)||near(s.b)),bad={},count={}
    const lies=o=>{
      if(houses.some(b=>flat(b,o)))return 'in a building'
      for(const s of roads){if(s.bridge||s.tunnel)continue;const dx=s.b.x-s.a.x,dz=s.b.z-s.a.z,t=Math.max(0,Math.min(1,((o.x-s.a.x)*dx+(o.z-s.a.z)*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(o.x-s.a.x-dx*t,o.z-s.a.z-dz*t)<s.width/2-.35)return 'in the road'}
    }
    const plants=q.view.woods?.survey(c,R)||[]
    const things=[...w.props,...w.greens||[],...plants].filter(o=>/^(tree|bush|lamp|mailbox|flag|sign|limit|pole|hydrant|bench|fence|clock)$/.test(o.type)&&near(o))
    for(const o of things){count[o.type]=(count[o.type]||0)+1;const why=lies(o);if(why)bad[o.type+' '+why]=(bad[o.type+' '+why]||0)+1}
    // Crowns as wide as .85 of the height, not counting overlaps.
    const crowns=things.filter(o=>o.type==='tree').reduce((n,o)=>n+Math.PI*(o.size*.425)**2,0)
    return {perKm2:Object.fromEntries(Object.entries(count).map(([k,n])=>[k,Math.round(n/(2*R/1000)**2)])),canopy:+(100*crowns/(2*R)**2).toFixed(1),houses:houses.length,wrong:bad}
  },[date,hour])
  if(process.env.SHOTS)for(const [view,up,alt] of [['street',0,0],['above',16,.16]]){
    await p.evaluate(([up,alt])=>{const q=window.CountyQA,g=q.game;if(up){q.cam.switch(g,'drone');q.frame(.05);document.getElementById('feed')?.click()}const base=g.drone?{x:g.drone.x,z:g.drone.z,y:g.drone.y}:null,yaw=q.cam.heading
      window.hold=()=>{if(up)Object.assign(g.drone,{...base,y:base.y+up});q.cam.heading=yaw;q.cam.alt=alt;q.frame(.05)};for(let i=0;i<20;i++)window.hold()},[up,alt])
    for(let i=0;i<5;i++){await p.waitForTimeout(350);await p.evaluate(()=>window.hold())}
    await p.screenshot({path:`${process.env.SHOTS}/${id}-${view}.jpg`,type:'jpeg',quality:86})
  }
  console.log(JSON.stringify({id,...facts,errors}));await p.close()
}
try{await Promise.all([0,1,2,3].map(async()=>{while(todo.length)await visit(todo.shift())}))}finally{await browser.close()}
