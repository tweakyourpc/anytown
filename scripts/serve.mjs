import {flights} from './flights.mjs'
import {createServer} from 'node:http'
import {execFileSync} from 'node:child_process'
import {readFile} from 'node:fs/promises'

const service='anytown-web'
const port=Number(execFileSync('portbroker',['get','--name',service],{encoding:'utf8'}).trim())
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
    const data=await readFile(new URL('../dist/anytown.html'+(zip?'.gz':''),import.meta.url))
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache',
      Vary:'Accept-Encoding','Content-Length':data.length,...(zip?{'Content-Encoding':'gzip'}:{})}).end(data)
  }catch{ res.writeHead(503).end('Build the game first with npm run build.') }
})
server.listen(port,info.host,()=>console.log('Anytown, USA at http://localhost:'+port+'/'))
