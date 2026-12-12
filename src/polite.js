// Every online request goes through here so one player can never hammer a free service:
// a few requests per host at a time, and a growing pause after the host refuses or fails.
const hosts=new Map()
const limit=4

function state(host){
  if(!hosts.has(host))hosts.set(host,{active:0,queue:[],until:0,strikes:0})
  return hosts.get(host)
}
export function pausedFor(url){
  const s=hosts.get(new URL(url).host)
  return s?Math.max(0,s.until-Date.now()):0
}
function retryAfter(res){
  const v=res.headers.get('retry-after')
  if(!v)return 0
  const n=Number(v)
  return Number.isFinite(n)?n*1000:Math.max(0,Date.parse(v)-Date.now())
}
function strike(s,ms=0){
  s.strikes++
  s.until=Date.now()+Math.min(900000,Math.max(ms,30000*2**(s.strikes-1)))
}
export async function politeFetch(url,options={}){
  const s=state(new URL(url).host)
  if(Date.now()<s.until)throw Error('Service is cooling down. Using saved data where possible.')
  if(s.active>=limit)await new Promise(resolve=>s.queue.push(resolve))
  s.active++
  try{
    const res=await fetch(url,{credentials:'omit',...options})
    if(res.status===429||res.status===503||res.status>=500)strike(s,retryAfter(res))
    else if(res.ok)s.strikes=0
    return res
  }catch(e){
    if(e?.name!=='AbortError')strike(s)
    throw e
  }finally{
    s.active--
    s.queue.shift()?.()
  }
}
export function resetPolite(){hosts.clear()}
