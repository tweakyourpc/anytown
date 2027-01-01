import {bounds,clamp,inside} from './math.js'
import {km,position} from './geography.js'
import {airTemp,climateTemp} from './waterworks.js'
import {sunAt} from './sky.js'
import {approach,chart} from './seamarks.js'

// Which boats belong on a piece of water, and who would take one out right now.
//
// `parks` and `spots` hold rules looked up on 26 December 2026; the page follows each line.
// Everywhere else the water decides: small lakes and narrow rivers in open country are for
// paddles, large lakes, wide rivers and the sea take motors and sails too.
//   motor  false: none. A list of [lat, lon, km, 'small']: only there ('small' = low power).
//   craft  false: no boats at all. A list: only these.
//   shut   [lat, lon, km]: water where nobody may boat
//   rivers false: rivers are shut          lakes 'paddle' or 'small': rule for inland lakes
//   months first and last month in which visitors usually paddle
//   why    one sentence for the player
const parks={
  'Yosemite':{motor:false,months:[5,10],why:'Yosemite allows rafts, kayaks and canoes, but no motors.'}, // nps.gov/yose/planyourvisit/boating.htm
  'Crater Lake':{craft:false,why:'Private boats, kayaks and canoes are not allowed on Crater Lake.'}, // nps.gov/crla/planyourvisit/cleetwood-cove.htm
  'Glacier Nat':{motor:[[48.58,-113.93,9],[48.69,-113.52,9],[48.485,-113.38,2.5,'small'],[48.87,-114.15,7,'small']],months:[5,9],why:'Only a few lakes in Glacier allow motors. This water is for paddles.'}, // nps.gov/glac/planyourvisit/boating.htm
  'Grand Teton':{motor:[[43.89,-110.63,6.5],[43.99,-110.69,10.5],[43.763,-110.727,2.1,'small']],months:[5,10],why:'In Grand Teton only Jackson Lake and Jenny Lake allow motors. This water is for paddles.'}, // nps.gov/grte/planyourvisit/boatonalake.htm
  'Yellowstone':{motor:[[44.45,-110.36,19],[44.305,-110.63,2.6]],rivers:false,months:[5,10],why:'Yellowstone allows motors on Yellowstone Lake and Lewis Lake only. This water is for paddles.',shutWhy:'The rivers of Yellowstone are closed to boats.'}, // nps.gov/yell/planyourvisit/boating.htm
  'Mount Rainier':{motor:false,shut:[[46.769,-121.731,.6],[46.87,-121.52,.5]],months:[6,10],why:'Mount Rainier allows paddles, but no motors.',shutWhy:'This lake is closed to boats.'}, // nps.gov/mora/planyourvisit/fishing-and-boating.htm
  'Rocky Mountain':{motor:false,shut:[[40.313,-105.648,.4]],months:[5,10],why:'Rocky Mountain National Park allows paddles, but no motors.',shutWhy:'Bear Lake is closed to boats.'}, // nps.gov/romo/planyourvisit/fishing.htm
  'Acadia':{lakes:'small',months:[5,10]}, // nps.gov/acad/planyourvisit/boating.htm
  'Zion':{motor:false,craft:['kayak'],months:[4,6],why:'The Virgin River takes only whitewater kayaks, by permit, when the water is high.'}, // nps.gov/zion/planyourvisit/rivertrips.htm
  'Grand Canyon':{motor:false,craft:['raft','kayak'],months:[4,10],why:'River trips through the Grand Canyon run on rafts and kayaks, by permit.'}, // nps.gov/grca/planyourvisit/whitewater-rafting.htm
  'New River Gorge':{motor:false,craft:['raft','kayak'],months:[4,10],why:'The New River here is whitewater, for rafts and kayaks.'}, // nps.gov/neri/planyourvisit/whitewater.htm
  'Black Canyon':{motor:false,craft:['kayak'],months:[5,9],why:'Only expert kayakers run the Black Canyon, by permit.'}, // nps.gov/blca/planyourvisit/innercanyon.htm
  'Congaree':{motor:false,craft:['canoe','kayak'],why:'Cedar Creek runs through wilderness: canoes and kayaks, no motors.'}, // nps.gov/cong/learn/management/compendium.htm
  'Cuyahoga':{motor:false,months:[4,10],why:'The Cuyahoga River in the park is for paddles only.'}, // nps.gov/cuva/learn/management/superintendents-compendium.htm
  'Lassen':{motor:false,shut:[[40.468,-121.513,.9]],months:[5,10],why:'Lassen allows paddles, but no motors.',shutWhy:'This lake is closed to boats.'}, // nps.gov/lavo/planyourvisit/boating.htm
  'Kings Canyon':{shut:[[36.79,-118.63,9]],shutWhy:'The South Fork of the Kings River is closed to boats and rafts here.'}, // nps.gov/seki/learn/management/superintendent-s-compendium.htm
  'Olympic':{motor:[[48.07,-123.8,9],[48.1,-124.64,7]],sea:true,why:'In Olympic only Lake Crescent and Lake Ozette allow motors. This water is for paddles.'}, // nps.gov/olym/planyourvisit/boating.htm
  'Isle Royale':{lakes:'paddle',months:[5,10],why:'The inland lakes of Isle Royale are for paddles only.'}, // nps.gov/isro/planyourvisit/boating-guide.htm
  'Big Bend':{motor:false,why:'People float the canyons of the Rio Grande here in rafts and canoes.'} // Up to 60 hp is legal outside the canyons, but rare: nps.gov/bibe/learn/management/riverregs.htm
}
const spots=[
  {at:[[43.075,-79.045,2.8]],craft:false,why:'The river is closed to boats above Niagara Falls.'}, // 33 CFR 165.902
  {at:[[42.4393,-71.3407,.7]],motor:false,craft:['canoe','kayak'],why:'Walden Pond is for canoes and kayaks. No motors.'}, // mass.gov/locations/walden-pond-state-reservation
  {at:[[30.25,-97.715,2.6],[30.265,-97.755,2.2],[30.276,-97.777,1.4]],motor:false,why:'Lady Bird Lake bans motorboats. Kayaks and canoes are fine.'} // austintexas.gov/parks/lady-bird-lake
]
const near=(p,list)=>list?.find(([lat,lon,r])=>km(p,{lat,lon})<r),small=3e5,broad=4e6
export const paddled=['kayak','canoe','raft','inflatable']

// The lake, river or sea at a point. A shore cut off by the edge of the map counts as large.
const sums=new WeakMap()
export function bodyAt(world,p){
  const {areas}=world.water
  if(!sums.has(areas)){
    const by=new Map(),l=world.limit
    for(const a of areas){
      const k=a.id??a,b=a.box||bounds(a.ring),cut=b.x0<l.x0+5||b.z0<l.z0+5||b.x1>l.x1-5||b.z1>l.z1-5
      by.set(k,(by.get(k)||0)+(cut?Infinity:a.size||0))
    }
    sums.set(areas,by)
  }
  const over=q=>areas.find(a=>(!a.box||q.x>=a.box.x0&&q.x<=a.box.x1&&q.z>=a.box.z0&&q.z<=a.box.z1)&&inside(q,a.ring)&&!a.holes?.some(h=>inside(q,h)))
  // The water's edge on the raster can lie just outside the outline.
  let a=over(p)
  for(let k=0;k<8&&!a;k++)a=over({x:p.x+5*Math.sin(k*Math.PI/4),z:p.z+5*Math.cos(k*Math.PI/4)})
  return a?{kind:a.kind,size:sums.get(areas).get(a.id??a)}:{kind:'stream',size:0}
}
// Whether any water close by is about sixty metres across.
function wide(world,p){
  const wet=(x,z)=>!Number.isNaN(world.water.maskAt(x,z))
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
    const x=p.x+i*14,z=p.z+j*14
    if(wet(x,z)&&[0,1,2,3,4,5,6,7].every(k=>wet(x+28*Math.sin(k*Math.PI/4),z+28*Math.cos(k*Math.PI/4))))return true
  }
  return false
}
const known=new WeakMap()
// What may float here: {types, why, months, slow}. `slow` waters allow low power only. No types means no boats.
export function allowed(world,p){
  if(!known.has(world))known.set(world,new Map())
  const cells=known.get(world),key=Math.round(p.x/12)+','+Math.round(p.z/12)
  if(!cells.has(key))cells.set(key,decide(world,p))
  // A buoy line can cut right through a cached cell.
  const rule=cells.get(key),{clearance}=chart(world)
  if(clearance(p,true)<=0)return {types:[],why:'Keep between the channel marks.'}
  const room=clearance(p)
  if(room<=0)return {...rule,types:rule.types.filter(t=>paddled.includes(t)),why:rule.why||'Paddles only inside the buoy line.'}
  return room<approach?{...rule,slow:true}:rule
}
function decide(world,p){
  const at=position(world,p),{kind,size}=bodyAt(world,p),sea=kind==='ocean',river=kind==='river'||kind==='stream',still=!sea&&!river
  const park=Object.keys(parks).find(k=>(world.park||'').includes(k)),rule=spots.find(s=>near(at,s.at))||parks[park]||{},{months}=rule
  if(kind==='pool')return {types:[]}
  if(rule.craft===false)return {types:[],why:rule.why}
  if(near(at,rule.shut)||rule.rivers===false&&river)return {types:[],why:rule.shutWhy}
  let types=(sea?['kayak','inflatable']:river?world.park||world.wild?['raft','kayak','canoe','inflatable']:['kayak','canoe']:['canoe','kayak','inflatable']).filter(t=>!rule.craft||rule.craft.includes(t))
  let power=true,why=rule.why
  if(Array.isArray(rule.motor)&&!(rule.sea&&sea)){const m=near(at,rule.motor);power=m?m[3]||true:false}
  else if(rule.motor===false)power=false
  if(rule.lakes&&still&&size<broad)power=rule.lakes==='small'&&'small'
  if(power&&kind!=='basin'&&(still&&size<small||kind==='stream'||river&&(world.park||world.wild)&&!wide(world,p))){power=false;why='This water is small and quiet: paddles only, no motors.'}
  if(power)types=[...types,...power==='small'||still&&size<broad?['runabout','pontoon']:sea?['runabout','sailboat','cruiser','pontoon','trawler']:['runabout','sailboat','cruiser','pontoon']]
  return {types,months,slow:power==='small',why:power?'':why||'This water is for paddles only, no motors.'}
}
// How many people would take a boat out now, from 0 to 1: with a paddle, and with a motor or sail.
export function outing(game,at=game.focus){
  const {world,conditions:c={},weather=''}=game,{lat,lon}=position(world,at),{alt}=sunAt(game.ms,lat,lon)
  // Live weather brings the temperature. Otherwise it is the usual one for an afternoon.
  const temp=airTemp(world,game.ms,{temp:Number.isFinite(c.temp)?c.temp:climateTemp(lat,game.ms,world.water.areas.some(a=>a.kind==='ocean'))+4},weather)
  const wind=c.wind??2,rain=c.values?.[1]||0,fog=c.values?.[2]||0,storm=c.storm||weather==='Tornado',snow=/Snow|Ice/.test(weather)||(c.flakes||0)>0
  const month=new Date(game.ms+(game.zoneOffset||0)).getUTCMonth()+1
  if(storm)return {paddle:0,power:0,night:alt<0,month}
  const calm=(from,to)=>clamp((to-wind)/(to-from))
  return {month,night:alt<-1,
    paddle:snow||fog>.6?0:clamp((alt-1)/7)*clamp((temp-8)/9)*calm(6,11)*clamp(1-rain*2.5),
    power:(alt<-1?.4:1)*(snow?.15:clamp((temp+2)/14,.2,1))*calm(12,20)*(1-rain*.6)*(fog>.6?.3:1)}
}
export const inSeason=(rule,month)=>!rule.months||month>=rule.months[0]&&month<=rule.months[1]
// The boat a player gets here: a motorboat where that is allowed, or the craft that suits the water.
export const boatFor=(world,p)=>{const {types}=allowed(world,p);return types.includes('runabout')?'runabout':types[0]||null}
