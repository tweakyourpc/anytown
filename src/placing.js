import table from './placing-table.js'
import {ports} from './ports.js'
import {km,mapPoint,position} from './geography.js'
import {bodyAt,allowed,paddled} from './boat-rules.js'
import {open} from './boats.js'
import {approach,chart} from './seamarks.js'
import {airTemp,chillOf,climateTemp} from './waterworks.js'
import {regionOf} from './fauna-life.js'
import {sunAt} from './sky.js'
import {DEG,TAU,distance,forward,hash,project} from './math.js'

// Reads placing-table.js and answers one question: does this model belong here, and if not, why not?

// ---- facts about a spot. c holds {world, p, at (lat, lon), month, room: metres wanted}
const body=c=>c.body??=bodyAt(c.world,c.p).kind
const use=name=>c=>Math.min(1e4,...ports.filter(q=>q.uses[name]&&c.month>=q.uses[name][0]&&c.month<=q.uses[name][1]).map(q=>km(c.at,q)))
const around=[0,1,2,3,4,5,6,7,8,9,10,11].map(k=>k*TAU/12)
export const facts={
  sea:c=>body(c)==='ocean',
  river:c=>/river|stream|canal/.test(body(c)),
  lake:c=>!/ocean|river|stream|canal/.test(body(c)),
  park:c=>!!c.world.park,
  wild:c=>!!c.world.wild,
  lat:c=>c.at.lat,
  lon:c=>c.at.lon,
  // The usual afternoon of the month, not the weather of today.
  air:c=>climateTemp(c.at.lat,Date.UTC(2026,c.month-1,15),true)+4,
  town:c=>[...c.world.solids.near(c.p,150)].filter(b=>b.points).length>12,
  'no-motors':c=>!allowed(c.world,c.p).types.includes('runabout'),
  bridge:c=>Math.min(1e4,...[...c.world.streets.near(c.p,500)].filter(s=>s.bridge).map(s=>project(c.p,s.a,s.b).d)),
  // Metres of open water around the spot, looked at only as far as the line asks.
  room:c=>roomAt(c.world,c.p,c.ask,c.tall),
  shore:c=>roomAt(c.world,c.p,c.ask,2),
  ...Object.fromEntries(['cargo','cruise','ferry','beach','drift','swamp'].map(u=>[u,use(u)]))
}
for(const r of ['NE','SO','FL','MP','RM','SW','PC','AK','HI'])facts[r]=c=>regionOf(c.at)===r
// ---- facts about the moment
export const moments={
  hour:g=>((g.ms+(g.zoneOffset||0))/36e5%24+24)%24,
  month:g=>new Date(g.ms+(g.zoneOffset||0)).getUTCMonth()+1,
  light:g=>sunAt(g.ms,g.world.lat,g.world.lon).alt,
  wind:g=>g.conditions?.wind??2,
  storm:g=>+(!!g.conditions?.storm||g.weather==='Tornado'),
  frost:g=>+(!g.world.water?.vast&&chillOf(g.world,g.ms,g.conditions,g.weather)>.3),
  air:g=>Math.max(airTemp(g.world,g.ms,g.conditions,g.weather),Number.isFinite(g.conditions?.temp)?-99:climateTemp(g.world.lat,g.ms,true)+4)
}

function roomAt(world,p,want,tall=2){
  // The near rings first: most spots fail there and cost little.
  let free=0
  for(let r=Math.min(6,want);;r=Math.min(want,r+Math.max(12,r*.45))){
    if(!around.every(a=>open(world,forward(p,a,r),0,tall)))return free
    free=r
    if(r>=want)return want+.01
  }
}

// ---- the language of a line
// Every condition has a name of its own, such as tugboat.must.cargo, so that a report can say which one kept a model away.
function read(text,owner){
  return text.split(',').map(t=>t.trim()).filter(Boolean).map(t=>{
    const m=t.match(/^([\w-]+)\s*([<>])\s*(-?[\d.]+)$/)
    return m?{rule:owner+m[1],text:t,name:[m[1]],sign:m[2],value:+m[3]}:{rule:owner+t,text:t,name:t.split('/')}
  })
}
const holds=(f,known,c)=>f.name.some(n=>{
  c.ask=f.value
  const v=c.got=known[n](c)
  return f.sign==='<'?v<f.value:f.sign==='>'?v>f.value:!!v
})
export function parse(text){
  return text.trim().split('\n').map(line=>{
    const [id,on,must,never,when,many,how,size]=line.split('|').map(s=>s.trim())
    const [way,...extra]=how.split('+').map(s=>s.trim()),[most,apart]=many.split(',').map(Number)
    const [,style,long,turn,pace]=way.match(/^(\w+)(?: (\d+)x(\d+) at (\d+))?$/),[with_,at]=(extra[0]||'').split('@'),[behind,up]=(at||'').split(',').map(Number)
    return {id,on,must:read(must,id+'.must.'),never:read(never,id+'.never.'),when:read(when,id+'.when.'),most,apart,style,long:+long||0,turn:+turn||0,pace:+pace||0,tow:with_?{id:with_,behind,up}:null,size:+size||1}
  })
}
export const rows=parse(table)

// Null when the model belongs here, otherwise the condition that keeps it away. c.got is what was measured.
export function against(row,c){
  // Cheap facts first, the look around last.
  const slow=f=>/^(room|shore|bridge|town)$/.test(f.name[0])
  for(const pass of [false,true]){
    for(const f of row.never)if(slow(f)===pass&&holds(f,facts,c))return f
    for(const f of row.must)if(slow(f)===pass&&!holds(f,facts,c))return f
  }
  return null
}
export const now=(row,game)=>!waits(row,game)
// The condition of the moment that keeps it away, or nothing.
export const waits=(row,game)=>{
  const c=Object.create(game)
  for(const f of row.when)if(!holds(f,moments,c))return {...f,got:c.got}
}
// ---- why something is missing
// Collects refusals: how many spots each condition turned down, and the value that came closest.
export function note(why,f,got){
  const w=why[f.rule]??={spots:0,needs:f.sign?(f.rule.includes('.never.')?'not ':'')+f.sign+' '+f.value:f.rule.includes('.never.')?'no '+f.text:f.text}
  w.spots++
  if(typeof got==='number'&&f.sign&&(w.closest===undefined||Math.abs(got-f.value)<Math.abs(w.closest-f.value)))w.closest=got
}
// The refusals in words, the most frequent first.
export const reasons=why=>Object.entries(why).sort((a,b)=>b[1].spots-a[1].spots).map(([rule,w])=>
  `${rule}: ${w.closest===undefined?'':'closest '+Math.round(w.closest*10)/10+', '}needs ${w.needs}${w.spots>1?` (${w.spots} spots)`:''}`)

// A track of two straight legs with half circles at the ends, or a circle when it has no length.
export function onTrack(o,s){
  const half=o.long/2,arc=Math.PI*o.turn,all=2*(o.long+arc),d=((s%all)+all)%all,sin=Math.sin(o.yaw),cos=Math.cos(o.yaw)
  let x,z,a
  if(d<o.long){x=o.turn;z=d-half;a=0}
  else if(d<o.long+arc){a=-(d-o.long)/o.turn;x=o.turn*Math.cos(a);z=half-o.turn*Math.sin(a)}
  else if(d<2*o.long+arc){x=-o.turn;z=half-(d-o.long-arc);a=Math.PI}
  else{a=Math.PI-(d-2*o.long-arc)/o.turn;x=o.turn*Math.cos(a);z=-half-o.turn*Math.sin(a)}
  return {x:o.x+x*cos+z*sin,z:o.z-x*sin+z*cos,yaw:o.yaw+a}
}
const trackFree=(world,o,r,tall,paddle)=>{
  const all=2*(o.long+Math.PI*o.turn),n=Math.ceil(all/15)
  // A fixed route cannot brake, so faster crossings need room beyond the slow water.
  const {clearance}=chart(world),margin=Math.max(o.r,r,o.row.pace>3?approach:0)+all/(2*n)
  for(const i of Array(n).keys()){
    const p=onTrack(o,i*all/n)
    if(clearance(p,paddle)<margin||!open(world,p,r,tall))return false
  }
  return true
}

// Everybody who comes here sees the same ones in the same place: the grid lies on the globe, not on the map on screen.
// `first` are spots of ships already in view: they stay when the map moves along.
// The month and the spot throw the dice for how many there are, from one to the most the line allows.
export function place(world,row,month,taken=[],shape={wide:4,tall:4,deep:8},why,first=[]){
  const out=[],l=world.limit
  if(!world.water?.tiles||row.on!=='water'||!l){if(why)note(why,{rule:row.id+'.on',text:row.on+' on the map'});return out}
  const step=row.apart>400?90:row.apart>200?60:40,spots=[]
  const a=step/111132,b=step/(111320*Math.cos(Math.round(world.lat)*DEG)),low=position(world,{x:l.x0,z:l.z1}),high=position(world,{x:l.x1,z:l.z0})
  for(let i=Math.ceil(low.lat/a);i*a<high.lat;i++)for(let k=Math.ceil(low.lon/b);k*b<high.lon;k++){
    const p=mapPoint(world,{lat:i*a,lon:k*b})
    if(!Number.isNaN(world.water.maskAt(p.x,p.z)))spots.push({...p,luck:hash(row.id+i+','+k)})
  }
  if(!spots.length&&why)note(why,{rule:row.id+'.on',text:row.on+' on the map'})
  spots.sort((a,b)=>a.luck-b.luck)
  spots.unshift(...first)
  const tall=shape.tall*row.size,many=Math.max(first.length,1+hash(row.id+month+Math.round(world.lat*50)+','+Math.round(world.lon*50))%row.most)
  const paddle=paddled.includes(row.id)||row.id==='paddleboard'
  const {clearance}=chart(world)
  for(const p of spots){
    if(out.length>=many)break
    if(row.style!=='loop'&&clearance(p,paddle)<Math.max(shape.deep,shape.wide)*row.size/2){
      if(why)note(why,{rule:row.id+'.marks',text:'room outside the buoy line'})
      continue
    }
    const tooNear=out.some(o=>distance(o,p)<row.apart)?'apart':taken.some(o=>distance(o,p)<o.r+shape.deep*row.size/2+o.reach+30)&&'taken'
    if(tooNear){if(why)note(why,{rule:row.id+'.'+tooNear,text:tooNear==='apart'?row.apart+' m to the next of its kind':'a spot nothing else has taken'});continue}
    const c={world,p,at:position(world,p),month,tall},no=against(row,c)
    if(no){if(why)note(why,no,c.got);continue}
    const o={id:row.id,row,x:p.x,z:p.z,yaw:p.luck%360*Math.PI/180,long:row.long,turn:row.turn,start:p.luck%1000,luck:p.luck,r:shape.deep*row.size/2,reach:row.style==='loop'?row.long/2+row.turn:0}
    if(row.style==='loop'){
      const free=around.slice(0,6).map(a=>p.luck%6*TAU/12+a).find(yaw=>trackFree(world,{...o,yaw},Math.max(2,shape.wide*row.size/2),tall,paddle))
      if(free===undefined){if(why)note(why,{rule:row.id+'.track',text:'a free track of '+row.long+' x '+row.turn*2+' m'});continue}
      o.yaw=free
    }
    out.push(o)
  }
  return out
}
