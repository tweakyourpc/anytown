// Keep the upstream fixed, share a snapshot among nearby clients and
// avoid sending any browser credentials or precise user location.
const cells=new Map()
let busy=false,next=0
export async function flights(req,res){
  const q=new URL(req.url,'http://localhost').searchParams
  const a=Number(q.get('lat')),b=Number(q.get('lon'))
  const send=(code,body)=>{
    res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store',
      ...(req.headers.origin==='null'?{'Access-Control-Allow-Origin':'null'}:{})})
    res.end(JSON.stringify(body))
  }
  if(!q.has('lat')||!q.has('lon')||!(Math.abs(a)<85&&Math.abs(b)<=180))return send(400,{})
  const tile=a.toFixed(1)+'/'+b.toFixed(1),cached=cells.get(tile)
  if(cached&&Date.now()-cached.time<40000)return send(200,cached)
  if(busy||Date.now()<next)return send(429,{})
  busy=true
  next=Date.now()+5000
  try{
    const response=await fetch('https://api.adsb.lol/v2/point/'+tile+'/30',{signal:AbortSignal.timeout(9500)})
    if(response.status===429)next=Date.now()+1000*Math.max(60,Number(response.headers.get('Retry-After'))||300)
    if(!response.ok)throw Error()
    const data=await response.json()
    if(!Array.isArray(data.ac))throw Error()
    const time=Number(data.now)
    const snapshot={time:Number.isFinite(time)&&time>0?(time<1e11?time*1000:time):Date.now(),
      ac:data.ac.slice(0,400).map(({lat,lon,flight,t,alt_geom,alt_baro,gs,track,seen_pos})=>
        ({lat,lon,flight,t,alt_geom,alt_baro,gs,track,seen_pos}))}
    if(cells.size>32)cells.delete(cells.keys().next().value)
    cells.set(tile,snapshot)
    send(200,snapshot)
  }catch(e){console.error('Flight feed unavailable',e.cause?.code||e.message);send(503,{})}
  finally{busy=false}
}
