// Finds roadside signs, lamps and trees that cut through a raised road in real towns.
//   node scripts/sign-check.mjs [place ...]       SRC=../other/src checks another checkout
// Uses the map tiles that bridge-check.mjs has already saved in CACHE.
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const places={wagner:[40.70859,-73.99989],ames:[42.0308,-93.6319],pittsburgh:[40.4406,-79.9959],brooklyn:[40.7003,-73.9903],dallas:[32.7831,-96.7900],
  portland:[45.5231,-122.6675],asheville:[35.5951,-82.5515],austin:[30.2620,-97.7450],boulder:[40.0150,-105.2795]}
const src=resolve(process.env.SRC||'src'),cache=process.env.CACHE||'renders/tiles'
const load=f=>import(pathToFileURL(src+'/'+f).href)
globalThis.fetch=async url=>{
  const file=cache+'/'+createHash('sha1').update(String(url)).digest('hex')
  return existsSync(file)?new Response(readFileSync(file),{status:200}):new Response('{}',{status:503})
}
const {deck}=await load('elevation.js'),{blocked,prepare}=await load('world.js'),{units}=await load('climate.js')
const roadside=await load('roadside.js')
let done
globalThis.postMessage=m=>{if(m.world||m.error)done(m)}
await load('tiles-worker.js')

// Upright parts of each object as drawn: offset across it, half width, bottom and top.
const parts={
  exit:o=>[[0,.24,0,8.7],[-(o.left?-1:1)*((o.reach??3.4)+o.span*.24),4.1,6.05,9.5]],
  gore:()=>[[0,.95,0,2.4]],limit:()=>[[0,.34,0,2.55]],mile:()=>[[0,.32,0,2.5]],
  lotteryboard:()=>[[-4.3,.17,0,5.2],[4.3,.17,0,5.2],[0,5.7,4.5,8.1]],
  distancesign:()=>[[-1.9,.1,0,4.4],[1.9,.1,0,4.4],[0,2.8,3.8,6]],
  pylon:()=>[[0,1.7,0,5.6],[0,2.4,5.6,7.3]],lamp:()=>[[0,.2,0,6]],flag:o=>[[0,.1,0,9*(o.size||1)]],
  tree:o=>[[0,(o.size||5)*.2,(o.size||5)*.3,(o.size||5)*.95],[0,.2,0,(o.size||5)*.3]]
}
for(const id of process.argv.slice(2).length?process.argv.slice(2):Object.keys(places)){
  const [lat,lon]=places[id],wait=new Promise(r=>{done=r})
  globalThis.onmessage({data:{meta:{id,name:id,lat,lon,country:'United States'},center:{x:0,z:0},half:1600}})
  const answer=await wait
  if(answer.error){console.log(id,answer.error);process.exitCode=1;continue}
  const world=prepare(structuredClone(answer.world))
  if(roadside.jackpotBoards)world.props.push(...roadside.jackpotBoards(world,blocked,()=>true),...roadside.distanceSigns(world,blocked,units('us')))
  else for(const [type,long,wide,every,out] of [['lotteryboard',50,9,900,8],['distancesign',40,8,1100,6]]){
    // Older checkouts place these in main.js, which needs a browser.
    let acc=0
    for(const s of world.segments){
      if(!(s.len>long&&s.width>=wide&&['motorway','trunk','primary','secondary'].includes(s.kind)))continue
      acc+=s.len
      if(acc<every)continue
      acc=0
      const p={x:(s.a.x+s.b.x)/2-Math.cos(s.yaw)*(s.width/2+out),z:(s.a.z+s.b.z)/2+Math.sin(s.yaw)*(s.width/2+out)}
      if(!blocked(world,p,2))world.props.push({type,...p,yaw:s.yaw+Math.PI})
    }
  }
  const count={},list=[]
  for(const o of world.props){
    if(!parts[o.type])continue
    const c=count[o.type]||={all:0,through:0,wrongLevel:0};c.all++
    const base=o.deck||0,roads=[...world.streets.near(o,24)]
    const at=(x,pad)=>{
      const p={x:o.x+Math.cos(o.yaw||0)*x,z:o.z-Math.sin(o.yaw||0)*x}
      return roads.flatMap(s=>{
        const t=((p.x-s.a.x)*(s.b.x-s.a.x)+(p.z-s.a.z)*(s.b.z-s.a.z))/(s.len*s.len)
        if(t<0||t>1)return []
        const d=Math.hypot(s.a.x+t*(s.b.x-s.a.x)-p.x,s.a.z+t*(s.b.z-s.a.z)-p.z)
        return d<s.width/2+pad?[{y:deck(s,t),edge:s.width/2-d,s}]:[]
      })
    }
    const hit=parts[o.type](o).some(([x,half,low,high])=>{
      for(let k=-1;k<=1;k+=1/Math.max(1,Math.ceil(half)))
        if(at(x+k*half,0).some(r=>r.y>1&&r.y+.9>base+low&&r.y-1.3<base+high&&!(low===0&&r.edge<1.25&&Math.abs(r.y-base)<.8)))return true
      return false
    })
    if(hit)c.through++
    // A traffic sign beside a raised road whose post starts on the ground below it.
    if(/^(exit|limit|gore)$/.test(o.type)){
      const own=at(0,o.type==='exit'?3.6:o.type==='gore'?4:1.3).filter(r=>o.type==='gore'||Math.abs(Math.sin(r.s.yaw-o.yaw))<.2)
      if(own.length&&own.every(r=>Math.abs(r.y-base)>1.5))c.wrongLevel++
    }
    if(hit)list.push([o.type,(lat-o.z/111320).toFixed(5)+', '+(lon+o.x/111320/Math.cos(lat*Math.PI/180)).toFixed(5)])
  }
  console.log(id,Object.entries(count).map(([k,c])=>`${k} ${c.through}/${c.all}`+(c.wrongLevel?` (${c.wrongLevel} on the wrong level)`:'')).join(', '))
  if(process.env.LIST)console.log(list.slice(0,+process.env.LIST).map(r=>r.join(' ')).join('\n'))
}
process.exit()
