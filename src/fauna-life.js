// What you may meet at a place, at this hour and in this month: the table of src/fauna.js
// weighed by state, land, season and time of day. Drawing nothing itself, it says how many.
import {fauna} from './fauna.js'
import {stateCodeAt} from './gasprices.js'
import {coverAt} from './wild.js'

export const regionNames={NE:'Northeast',SO:'South',FL:'Florida and the Gulf',MP:'Midwest and Plains',RM:'Rocky Mountains',SW:'Southwest',PC:'Pacific coast',AK:'Alaska',HI:'Hawaii'}
const states={NE:'ME NH VT MA RI CT NY NJ PA DE MD DC',SO:'VA WV NC SC GA AL MS TN KY AR LA OK TX',FL:'FL',MP:'OH MI IN IL WI MN IA MO ND SD NE KS',RM:'MT ID WY CO UT',SW:'NV AZ NM',PC:'CA OR WA',AK:'AK',HI:'HI'}
const regionOfState=Object.fromEntries(Object.entries(states).flatMap(([r,list])=>list.split(' ').map(s=>[s,r])))
// The state borders are rough at the coast: a harbor or an island takes the nearest state around it.
function stateNear(lat,lon){
  for(const d of [0,.1,.3,.8])for(let i=0;i<(d?8:1);i++){
    const state=stateCodeAt(lat+Math.cos(i*Math.PI/4)*d,lon+Math.sin(i*Math.PI/4)*d*1.3)
    if(state)return state
  }
  return null
}
const regions=new Map()
export function regionOf({lat,lon}){
  const key=Math.round(lat*50)+'|'+Math.round(lon*50)
  if(!regions.has(key))regions.set(key,regionFor(lat,lon))
  return regions.get(key)
}
function regionFor(lat,lon){
  const state=stateNear(lat,lon)
  if(state==='TX')return lon<-101?'SW':lat<30&&lon>-97.9?'FL':'SO'
  if(state==='LA'||state==='MS'||state==='AL')return lat<30.8?'FL':'SO'
  if(state==='CA')return lat<36.2&&lon>-117.4?'SW':'PC'
  if(state==='MT'||state==='WY'||state==='CO')return lon>-104.5?'MP':'RM'
  return regionOfState[state]||null
}
// Some live in a corner of their region only: south, north, west, east.
const corners={crocodile:[[24,26.6,-82.2,-80]],flamingo:[[24,26.2,-82.2,-80]],spoonbill:[[24,30.8,-98,-80]],manatee:[[24,30.8,-88,-80]],polarbear:[[65,72,-170,-140]],
  puffin:[[43,45.2,-70.5,-66.5],[51,72,-180,-129],[42,49,-125,-123.5]],seaotter:[[34.4,37.9,-124,-120],[47,49,-125,-123],[51,62,-180,-129]],orca:[[46,49.2,-125.5,-122],[51,72,-180,-129]],
  mountaingoat:[[43,49.2,-124,-109],[37,41,-109,-104],[54,65,-152,-129]],javelina:[[26,36,-115,-97]],roadrunner:[[26,38.5,-122,-93]],jackrabbit:[[26,49,-125,-94.5]],prairiedog:[[29,49,-114,-97]],pronghorn:[[29,49.2,-122,-97]],
  // herds that really exist: Yellowstone, Teton, the Black Hills and Badlands, Theodore Roosevelt, the Bison Range, Flint Hills, Osage, Wichita Mountains, Antelope Island, Henry Mountains, Caprock, Delta Junction
  bison:[[44.1,45.2,-111.2,-109.8],[43.4,44.1,-111,-110.4],[43.2,44.1,-103.8,-101.7],[46.8,47.8,-104,-103.1],[47.2,47.5,-114.4,-114],[38.3,39.2,-96.8,-96.3],[36.7,37,-96.6,-96.2],[34.6,34.9,-98.9,-98.4],[40.8,41.2,-112.4,-112.1],[37.9,38.3,-111,-110.6],[34.3,34.5,-101.2,-100.9],[63.5,64.3,-146.5,-145]],
  wolf:[[44,49.2,-125,-84],[37,41.1,-109.1,-105],[51,72,-170,-129]],moose:[[40.5,49.2,-118,-104],[45.5,49.2,-97,-84],[42.5,47.5,-74.5,-66.5],[51,72,-170,-129]],
  elk:[[31,49.2,-125,-102],[34.5,38.5,-84.5,-81]],cougar:[[25,27,-82,-80],[29,49.2,-125,-102]],caribou:[[60,72,-170,-139]],grizzly:[[43.5,49.2,-116.5,-109],[54,72,-170,-129]],
  parakeet:[[24,30.8,-98,-80],[40.4,41.5,-74.3,-72.8],[32.5,33.2,-97.3,-96.4]],alligator:[[24,34.8,-98,-76.5]],cottonmouth:[[24,37.2,-98.5,-76]],armadillo:[[24,39.5,-103,-78]],sandhill:[[26,30.8,-83.5,-80.8],[31.5,49.2,-116,-82],[55,72,-170,-140]],
  wildhorse:[[36,46,-120.5,-106.5],[36.2,38.2,-76,-75]],flyingfish:[[24,27.5,-83,-79.5],[18,23,-161,-154]],reeffish:[[24,26,-83,-80],[18,23,-161,-154]],gopherturtle:[[25.5,33,-91,-80],[32,37.5,-118,-112]]}
export const lives=(f,p)=>!!f.regions[regionOf(p)]&&(!corners[f.id]?.length||corners[f.id].some(([s,n,w,e])=>p.lat>=s&&p.lat<=n&&p.lon>=w&&p.lon<=e))

const names=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
// 0 to 1: how much of them is here in this month (0 is January). Those that migrate are in both homes in March, April, September and October.
export function seasonal(f,region,month){
  if(f.season==='all')return 1
  if(f.season.includes('>')){
    const [summer,winter]=f.season.split('>').map(s=>s.split(' ').includes(region)),between=[2,3,8,9].includes(month)
    return summer&&winter?1:between?(summer||winter?.6:.2):month>3&&month<8?+summer:+winter
  }
  const [a,b]=f.season.split('-').map(m=>names.indexOf(m))
  return +(a<=b?month>=a&&month<=b:month>=a||month<=b)
}
export function awake(f,hour){
  const dusk=hour>=5&&hour<8.5||hour>=17&&hour<21,day=hour>=7&&hour<19
  return f.active==='any'?1:f.active==='day'?(day?1:dusk?.5:.03):f.active==='night'?(day?.03:1):dusk?1:day?.2:.5
}
// Animals per square kilometer on one kind of land, and how many of those you would notice.
export function density(f,region,land){
  const r=(f.regions[region]||0)/3,h=(f.habitat[land]||0)/3
  return f.km2*r*r*h*h
}
// The kinds of land around a spot: what the map says at the spot and 90 metres around it.
const covered=[null,'woods','rock','sand','grass','wet','ice','farm','scrub']
// Where the map says nothing and no house stands.
const usual={NE:'woods',SO:'woods',FL:'woods',MP:'farm',RM:'grass',SW:'scrub',PC:'woods',AK:'scrub',HI:'grass'}
export function landsAround(world,p){
  const found=new Set(),high=(world.land?.datum||0)>2300
  for(let i=0;i<9;i++){
    const x=p.x+(i?Math.sin(i*Math.PI/4)*90:0),z=p.z+(i?Math.cos(i*Math.PI/4)*90:0),land=covered[coverAt(world.cover,x,z)]
    if(land)found.add(high&&land!=='woods'?'high':land)
    const m=world.water?.maskAt?.(x,z)
    if(m!==undefined&&!Number.isNaN(m))found.add(world.water.vast||world.gulf?'coast':'lake')
  }
  if(world.props?.some(o=>o.type==='pool'&&Math.hypot(o.x-p.x,o.z-p.z)<260))found.add('lake')
  const houses=world.solids?.near?[...world.solids.near(p,110)].filter(b=>b.points):[]
  if(houses.length>2)found.add(houses.filter(b=>b.h>13).length>3?'city':'yard')
  if(!found.size)found.add(world.solids?.near?usual[regionOf(world)]||'grass':'yard')
  if(world.park)found.add('park')
  return [...found]
}
// How likely each of these animals is the next one to show itself here: its number in sight, on the land that suits it best.
export function weights(ids,place,lands,when){
  const best={}
  for(const land of lands)for(const m of meets(place,land,when))best[m.id]=Math.max(best[m.id]||0,m.visible)
  return ids.map(id=>best[id]||0)
}
export function draw(list,shares,roll){
  let left=roll*shares.reduce((a,b)=>a+b,0)
  for(let i=0;i<list.length;i++)if((left-=shares[i])<0)return list[i]
  return null
}
export function meets(place,land,{month=5,hour=12}={}){
  const region=regionOf(place)
  if(!region)return []
  return fauna.filter(f=>lives(f,place)).map(f=>{
    const here=density(f,region,land)*seasonal(f,region,month),shown=here*f.seen*awake(f,hour)
    // `visible`: how many are in sight on average, within the distance at which one notices them.
    return {id:f.id,name:f.name,here,herd:f.herd,visible:shown*Math.PI*(f.sight/1000)**2}
  }).filter(m=>m.here>0).sort((a,b)=>b.visible-a.visible)
}
// One dice throw per animal: which groups are in sight now. The same seed gives the same animals.
export function encounter(place,land,when,rng){
  return meets(place,land,when).flatMap(m=>{
    const n=m.herd[0]+Math.floor(rng()*(m.herd[1]-m.herd[0]+1)),mean=(m.herd[0]+m.herd[1])/2
    return rng()<Math.min(1,m.visible/mean)?[{id:m.id,count:n}]:[]
  })
}
