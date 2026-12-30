import {flights} from './flights.mjs'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'

const service=process.env.ANYTOWN_SERVICE||'anytown-web'
// ANYTOWN_PAGE=live/ serves a copy that rebuilding does not touch.
const page=process.env.ANYTOWN_PAGE||''
const port=Number(process.env.PORT)||8080
const {version}=JSON.parse(await readFile(new URL('../package.json',import.meta.url)))
const info={service,version,pid:process.pid,startedAt:new Date().toISOString(),host:'0.0.0.0',port}
const server=createServer(async (req,res)=>{
  const path=req.url.split('?')[0]
  if(!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end()
  if(path==='/community.json'){
    try{
      const snapshot=await readFile(new URL('../docs/community.json',import.meta.url))
      return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-cache'}).end(snapshot)
    }catch{return res.writeHead(404).end()}
  }
  if(/^\/(cameras|energy)\/(list|-?\d+_-?\d+)\.json$/.test(path)){
    try{return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-cache'}).end(await readFile(new URL('../docs'+path,import.meta.url)))}
    catch{return res.writeHead(404).end()}
  }
  if(path==='/api/jackpots'){
    const out={date:new Date().toISOString().slice(0,10)}
    try{
      const d=await (await fetch('https://nylottery.ny.gov/nyl-api/games/powerball/draws',{headers:{'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'}})).json()
      out.powerball=d.data.draws.find(x=>x.estimatedJackpot>0)?.estimatedJackpot||null
    }catch{out.powerball=null}
    try{
      const r=await fetch('https://megamillions.com/cmspages/utilservice.asmx/GetLatestDrawData',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json',Origin:'https://megamillions.com',Referer:'https://megamillions.com/','User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'}})
      const j=JSON.parse((await r.json()).d)
      out.mega=j?.Jackpot?.NextPrizePool||null
    }catch{out.mega=null}
    return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'public, max-age=900'}).end(JSON.stringify(out))
  }
  if(path==='/api/aircraft')return flights(req,res)
  if(path==='/maps/flights-pack.json'){
    try{const data=await readFile(new URL('../maps/flights-pack.json',import.meta.url))
      return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'public, max-age=3600'}).end(data)}
    catch{return res.writeHead(404).end()}
  }
  if(path==='/whoami') return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(info))
  if(!['/','/index.html','/anytown.html'].includes(path)) return res.writeHead(404).end()
  const zip=/\bgzip\b/.test(req.headers['accept-encoding']||'')
  try{
    const data=await readFile(new URL('../dist/'+page+'anytown.html'+(zip?'.gz':''),import.meta.url))
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache',
      Vary:'Accept-Encoding','Content-Length':data.length,...(zip?{'Content-Encoding':'gzip'}:{})}).end(data)
  }catch{ res.writeHead(503).end('Build the game first with npm run build.') }
})
server.on('error',e=>{
  console.error(e.code==='EADDRINUSE'?`Port ${port} is taken. Choose another one: PORT=8081 npm start`:e.message)
  process.exit(1)
})
server.listen(port,info.host,()=>console.log('Anytown, USA at http://localhost:'+port+'/'))
