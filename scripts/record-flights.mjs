// Record one typical day of ADS-B observations into a compact projected pack.
//
//   node scripts/record-flights.mjs [lat lon] [--minutes N] [--out maps/flights-pack.json]
//
// Polls adsb.lol's point endpoint every 45 seconds (one request at a time,
// never faster) and stores simplified tracks keyed by time of day. The game
// replays them as *projected* traffic: positions for that time of day from the
// recording day, not live positions. Delays, diversions and cancellations on
// replay day are not reflected — the UI says so.
//
// For a full typical day run --minutes 1440 on a homelab host (cron/tmux).
// Short runs produce a shorter recorded window; tracks only appear at the
// times of day they were recorded.
import {writeFile} from 'node:fs/promises'

const args=process.argv.slice(2)
const num=(i,d)=>Number.isFinite(Number(args[i]))?Number(args[i]):d
const lat=num(0,27.2988),lon=num(1,-82.448)
const opt=(name,d)=>{const i=args.indexOf(name);return i>=0&&args[i+1]?args[i+1]:d}
const minutes=Number(opt('--minutes',1440))||1440
const out=opt('--out','maps/flights-pack.json')
const end=Date.now()+minutes*60000
const tracks=new Map()
const sleep=ms=>new Promise(r=>setTimeout(r,ms))

while(Date.now()<end){
  try{
    const res=await fetch(`https://api.adsb.lol/v2/point/${lat.toFixed(2)}/${lon.toFixed(2)}/30`,{
      signal:AbortSignal.timeout(9500),headers:{'User-Agent':'AnytownUSA flight recorder (+https://github.com/tweakyourpc/anytown)'}})
    if(res.status===429){console.log('rate limited, backing off 5 min');await sleep(300000);continue}
    if(!res.ok)throw Error('status '+res.status)
    const data=await res.json()
    const sec=Math.floor((Date.now()/1000)%86400)
    for(const a of data.ac||[]){
      const alt=Number.isFinite(a.alt_geom)?a.alt_geom:a.alt_baro
      if(!Number.isFinite(a.lat)||!Number.isFinite(a.lon)||!Number.isFinite(alt)||a.alt_baro==='ground')continue
      const key=(a.flight||'').trim()||a.hex
      if(!key)continue
      if(!tracks.has(key))tracks.set(key,{name:(a.flight||'').trim()||a.hex,type:a.t||'',points:[]})
      const t=tracks.get(key)
      const last=t.points.at(-1)
      if(!last||last[0]!==sec)t.points.push([sec,round(a.lat),round(a.lon),Math.round(alt)])
    }
    console.log(new Date().toISOString(),'tracks:',tracks.size)
  }catch(e){console.error('poll failed:',e.message)}
  const wait=45000-(Date.now()%45000)
  if(Date.now()+wait<end)await sleep(Math.max(5000,wait))
}
function round(n){return Math.round(n*10000)/10000}
async function writePack(){
  const list=[...tracks.values()]
    .map(t=>({...t,points:t.points.sort((a,b)=>a[0]-b[0])}))
    .filter(t=>t.points.length>1)
    .sort((a,b)=>b.points.length-a.points.length)
    .slice(0,800)
  const pack={
    kind:'projected-day',
    center:{lat,lon},
    recordedMinutes:minutes,
    notice:`Projected traffic replayed from ADS-B observations recorded ${new Date().toISOString().slice(0,10)}. Not live data — delays, diversions and cancellations are not reflected.`,
    source:'adsb.lol (ODbL 1.0), recorded by scripts/record-flights.mjs',
    tracks:list
  }
  await writeFile(out,JSON.stringify(pack))
  console.log('wrote',out,'tracks:',list.length,'bytes:',JSON.stringify(pack).length)
}
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,async()=>{await writePack();process.exit(0)})
await writePack()
