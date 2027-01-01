import {farmHeight} from './farm.js'
import {speciesAt} from './props.js'
import {Grid,bounds,clamp,distance,hash,inside,polygonDistance,project,random} from './math.js'
import {mapPoint} from './geography.js'
import {brandOf} from './brands.js'
import {kindOf,surveyedKind} from './kinds.js'
import {facing,layout} from './frontage.js'
import {closestRoad} from './world.js'

// What a building looks like depends on where it stands and when that
// neighborhood went up. Census shares by tract give the era and the kind of
// home; the rules below turn those into regional styles. The styles are
// rules of thumb, not a record of any real house.
let table=null
export async function loadHomes(packed=typeof __HOMES__==='undefined'?'':__HOMES__){
  if(table||!packed)return
  const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0))
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  readHomes(await new Response(stream).arrayBuffer())
}
export function readHomes(buffer){
  const n=new DataView(buffer).getUint32(0,true)
  table={n,lat:new Uint16Array(buffer,4,n),lon:new Uint16Array(buffer,4+n*2,n),
    state:new Uint8Array(buffer,4+n*4,n),mix:Array.from({length:5},(_,k)=>new Uint8Array(buffer,4+n*(5+k),n))}
}

const states={1:'south',2:'northwest',4:'southwest',5:'south',8:'mountain',9:'newengland',10:'midatlantic',11:'capital',12:'florida',
  13:'south',15:'florida',16:'mountain',17:'midwest',18:'midwest',19:'midwest',20:'plains',21:'south',22:'gulf',23:'newengland',
  24:'midatlantic',25:'newengland',26:'midwest',27:'midwest',28:'south',29:'midwest',30:'mountain',31:'plains',32:'southwest',
  33:'newengland',34:'midatlantic',35:'pueblo',37:'south',38:'plains',39:'midwest',40:'plains',41:'northwest',42:'midatlantic',
  44:'newengland',45:'south',46:'plains',47:'south',48:'texas',49:'mountain',50:'newengland',51:'south',53:'northwest',54:'midatlantic',
  55:'midwest',56:'mountain'}
function regionOf(state,lat,lon){
  if(state===6)return lat>37.1&&lat<38.4&&lon< -121.7?'bayarea':'socal'
  if(state===36)return lat<41.1?'newyork':'newengland'
  if(state===17)return lat>41.4&&lon> -88.3?'chicago':'midwest'
  if(state===51)return lat>38.65&&lon> -77.6?'midatlantic':'south'
  if(state===48)return lon< -104?'pueblo':'texas'
  return states[state]||'midwest'
}
const plain={age:[1,2,2,1,1],type:[5,0,1,1,0]}
export function localeOf(world){
  const {lat,lon}=world
  if(!Number.isFinite(lat)||!Number.isFinite(lon))return null
  const cells=[]
  if(table){
    const a=(lat-17)/55*65535,b=(lon+180)/115*65535,reach=.16
    const da=reach/55*65535,db=reach/Math.cos(lat*Math.PI/180)/115*65535
    for(let i=0;i<table.n;i++){
      if(Math.abs(table.lat[i]-a)>da||Math.abs(table.lon[i]-b)>db)continue
      const mix=table.mix.flatMap(m=>[m[i]&15,m[i]>>4])
      cells.push({...mapPoint(world,{lat:table.lat[i]/65535*55+17,lon:table.lon[i]/65535*115-180}),
        state:table.state[i],age:mix.slice(0,5),type:mix.slice(5)})
    }
    cells.sort((p,q)=>Math.hypot(p.x,p.z)-Math.hypot(q.x,q.z))
    cells.length=Math.min(cells.length,160)
  }
  const near=new Map()
  const at=p=>{
    const key=Math.round(p.x/70)+','+Math.round(p.z/70)
    let cell=near.get(key)
    if(!cell){
      cell=plain
      let best=Infinity
      for(const c of cells){const d=(c.x-p.x)**2+(c.z-p.z)**2;if(d<best){best=d;cell=c}}
      near.set(key,cell)
    }
    return cell
  }
  // Without the table, the state line is unknown: use broad bands.
  const region=cells.length?regionOf(cells[0].state,lat,lon):lat>24&&lat<50&&lon< -66&&lon> -125?
    lat<37&&lon< -103?'southwest':lat<36?'south':lon> -80?'midatlantic':'midwest':'midwest'
  return {region,at,home:cells[0]||plain,known:cells.length>0}
}

function weigh(shares,r){
  let t=r()*shares.reduce((a,b)=>a+b,0)
  for(let i=0;i<shares.length;i++){t-=shares[i];if(t<0)return i}
  return 0
}
function choose(list,r){
  return list[weigh(list.map(x=>x[1]),r)][0]
}

// Detached homes by region and era: before 1940, 1940-59, 1960-79, 1980-99, later.
const detached={
  newengland:[[['colonial',3],['victorian',3],['foursquare',2]],[['cape',5],['colonial',2]],[['colonial',3],['ranch',2],['cape',1]],[['colonial',4],['suburb',2]],[['suburb',3],['colonial',3]]],
  newyork:[[['foursquare',3],['colonial',2],['victorian',2]],[['cape',5],['colonial',2]],[['colonial',3],['ranch',2]],[['colonial',2],['suburb',2]],[['suburb',1]]],
  midatlantic:[[['foursquare',3],['victorian',2],['colonial',2],['bungalow',2]],[['cape',4],['colonial',2],['ranch',1]],[['ranch',3],['colonial',3]],[['suburb',3],['colonial',2]],[['suburb',1]]],
  capital:[[['foursquare',3],['colonial',3],['bungalow',1]],[['colonial',3],['cape',2]],[['colonial',2],['ranch',1]],[['colonial',1]],[['colonial',1]]],
  chicago:[[['brickbungalow',5],['cottage',4],['foursquare',2]],[['brickbungalow',3],['cape',2],['ranch',1]],[['ranch',3],['colonial',1]],[['suburb',1]],[['suburb',1]]],
  midwest:[[['foursquare',4],['farmhouse',4],['bungalow',3],['victorian',1]],[['cape',3],['ranch',3]],[['ranch',1]],[['suburb',3],['ranch',2]],[['suburb',1]]],
  plains:[[['farmhouse',4],['bungalow',3],['foursquare',2]],[['cape',2],['ranch',3]],[['ranch',1]],[['ranch',2],['suburb',2]],[['suburb',1]]],
  south:[[['bungalow',4],['farmhouse',3],['foursquare',2]],[['ranch',4],['cape',2]],[['brickranch',1]],[['brickranch',2],['suburb',3]],[['suburb',1]]],
  gulf:[[['shotgun',6],['creole',4],['bungalow',2]],[['ranch',3],['bungalow',1],['shotgun',1]],[['brickranch',1]],[['brickranch',2],['suburb',1]],[['raised',3],['suburb',1]]],
  texas:[[['bungalow',5],['farmhouse',2]],[['ranch',1]],[['brickranch',1]],[['brickranch',2],['suburb',2]],[['suburb',1]]],
  southwest:[[['bungalow',3],['spanish',4]],[['blockranch',1]],[['blockranch',1]],[['stuccotile',1]],[['stuccotile',1]]],
  pueblo:[[['adobe',5],['bungalow',1]],[['adobe',3],['blockranch',2]],[['adobe',2],['blockranch',2]],[['adobe',2],['stuccotile',2]],[['adobe',1],['stuccotile',2]]],
  socal:[[['spanish',4],['bungalow',4]],[['stuccoranch',4],['spanish',1]],[['stuccoranch',1]],[['stuccotile',1]],[['stuccotile',1]]],
  bayarea:[[['painted',4],['bungalow',3]],[['stuccoranch',2],['marina',3]],[['stuccoranch',1]],[['stuccotile',1],['suburb',1]],[['suburb',1]]],
  northwest:[[['bungalow',5],['foursquare',3]],[['cape',2],['ranch',3]],[['ranch',1]],[['suburb',1]],[['suburb',1]]],
  mountain:[[['bungalow',5],['foursquare',2],['farmhouse',1]],[['brickranch',3],['cape',1]],[['ranch',1]],[['suburb',1]],[['suburb',1]]],
  florida:[[['bungalow',4],['spanish',2]],[['blockranch',1]],[['blockranch',1]],[['stuccotile',1]],[['stuccotile',1]]]
}
const attached={newengland:'brownstone',newyork:'brownstone',capital:'dcrow',midatlantic:'philly',chicago:'greystone',midwest:'greystone',
  bayarea:'painted',gulf:'creole',south:'philly'}
const units={newengland:'tripledecker',newyork:'brickwalkup',chicago:'greystone',midwest:'foursquare',capital:'brickwalkup',midatlantic:'brickwalkup',
  bayarea:'painted',gulf:'creole'}

const religious=/\b(church|cathedral|chapel|synagogue|temple|basilica|parish|tabernacle|mosque|congregation(al)?)\b/i
const formal=/museum|department|federal|court ?house|supreme|library|treasury|archives|capitol|city hall|state house|national|bureau|union station|embassy|memorial/i
const civic=/school|college|university|academy|hospital|police|fire|station|institute|center|centre/i
const flatsName=/apartment|condo|residences|lofts|towers?\b|house on|flats/i

function extent(points,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const b=bounds(points.map(p=>({x:p.x*c-p.z*s,z:p.x*s+p.z*c})))
  return {w:b.x1-b.x0,d:b.z1-b.z0}
}
const areaOf=pts=>Math.abs(pts.reduce((s,a,i)=>{const b=pts[(i+1)%pts.length];return s+a.x*b.z-b.x*a.z},0))/2

// FEMA's USA Structures: use and height for the building standing there.
function survey(world){
  const grid=new Grid(24)
  for(const s of world.structures||[])grid.add(s,{x0:s.x,x1:s.x,z0:s.z,z1:s.z})
  return b=>{
    let best=null,near=9
    for(const s of grid.near(b,Math.min(40,Math.max(b.x1-b.x0,b.z1-b.z0)/2+2))){
      const d=inside(s,b.points)?distance(s,b)*.05:distance(s,b)
      if(d<near){near=d;best=s}
    }
    return best
  }
}
const uncertain=new Set([4.2,5,5.2,6,7,9.6])

// What the map says a place is decides first. Names and the building survey fill in the rest.
const publicType={church:'church',courthouse:'federal',museum:'federal',hotel:'flats',theatre:'shop',garage:'shop',bank:'shop'}
export function sort(b,use,area,cell,region,place=null){
  const name=b.name||'',tall=b.height>=13&&!b.guess
  if(place){
    if(area<42&&b.kind!==1)return 'shed'
    const {look}=place,type=publicType[look]||'civic'
    if(look==='hotel'&&area<330&&!tall)return 'shop'
    if(type==='federal')return area>350?type:'civic'
    if(look==='bureau'||look==='cityhall')return area>350&&(region==='capital'||cell.age[0]>2)?'federal':'civic'
    if(look!=='shop')return tall&&type==='shop'&&look!=='theatre'?'office':type
    if(b.kind===2||flatsName.test(name))return area<330?'house':'flats'
    if(b.kind===4)return area<150?'shed':'industrial'
    return tall?'office':'shop'
  }
  if(religious.test(name)||/Religious/.test(use?.use||''))return 'church'
  if(name&&formal.test(name)&&area>350)return region==='capital'||cell.age[0]>2?'federal':'civic'
  if(area<42&&b.kind!==1)return 'shed'
  if(/Educ|School|College|Government|Emergency|Hospital/.test(use?.use||'')||b.kind===5||name&&civic.test(name)&&area>350)return 'civic'
  if(/Industrial|Storage|Warehouse|Light|Heavy/.test(use?.use||'')||b.kind===4)return area<150?'shed':'industrial'
  if(b.kind===2||/Multi/.test(use?.use||'')&&(area>330||b.height>11.5)||flatsName.test(name))return area<330?'house':'flats'
  if(b.kind===3||name||/Commercial|Retail|Professional|Personal|Entertainment|Bank|Wholesale|Parking|Temporary/.test(use?.use||''))
    return tall?'office':'shop'
  if(b.kind===1)return 'house'
  if(b.kind===6)return 'shed'
  if(area<330&&!tall)return 'house'
  if(tall)return cell.type[3]>3&&hash(b.x+'f')%3?'flats':'office'
  return cell.type[3]>2?'flats':area>1500?'industrial':'shop'
}

export function dress(world,locale=localeOf(world)){
  if(!locale)return
  world.locale=locale
  const {region}=locale,found=survey(world),stand=new Grid(30),adrift=new Set()
  for(const b of world.buildings){Object.assign(b,bounds(b.points));stand.add(b,b)}
  for(const b of world.buildings){
    if(b.style||b.look||b.name&&brandOf(b.name)&&!brandOf(b.name).tenant&&b.kind!==1&&b.height<=11)continue
    if(world.gulf&&b.kind===1)continue
    const cell=locale.at(b),area=areaOf(b.points),use=found(b)
    // Bridge machinery, floats and mapping leftovers: nothing says these are homes.
    if(!b.name&&!use&&wet(world,b)&&b.points.filter(p=>wet(world,p)).length>b.points.length/2){adrift.add(b);continue}
    b.guess=uncertain.has(Math.round(b.height*10)/10)
    if(b.guess&&use?.height>2.4&&use.height<250){b.height=use.height;b.guess=false}
    const place=b.name&&kindOf(b.name,b.trade)||surveyedKind(use?.use)
    let type=b.farm&&!place?'farm':sort(b,use,area,cell,region,place)
    const face=facing(world,b)
    // Neighbors on one block share a builder; one house in five is an exception.
    const road=face.front?.road
    const block=(road?.name||'')+Math.round(b.x/150)+','+Math.round(b.z/150)
    const own=random(world.seed+':'+Math.round(b.x)+','+Math.round(b.z)),street=random(block)
    const r=own()<.2?random('odd'+Math.round(b.x)+','+Math.round(b.z)):street
    const era=weigh(cell.age.some(Boolean)?cell.age:plain.age,r)
    // Walls shared with a neighbor get no windows.
    const party=[]
    face.walls.forEach((s,i)=>{
      if(s.w<1.5)return
      const p={x:s.x+Math.sin(s.yaw)*.7,z:s.z+Math.cos(s.yaw)*.7}
      for(const o of stand.near(p,1))if(o!==b&&p.x>o.x0-.1&&p.x<o.x1+.1&&p.z>o.z0-.1&&p.z<o.z1+.1&&inside(p,o.points)){party.push(i);break}
    })
    const door=face.door||face.walls.reduce((a,s)=>a.w>s.w?a:s)
    const size=extent(b.points,door.yaw)
    // Small buildings with no street wall, or set well behind one, are back-lot garages.
    if(type==='house'&&!party.length&&area<72&&(!face.front||!face.door||face.front.d>24||size.w<5.5)||type==='house'&&area<34)type='shed'
    b.look={type,era,region,rustic:!!(world.park&&world.wild),party,face:face.walls.indexOf(door),area,...size,role:b.role}
    if(place)Object.assign(b.look,{place:place.key,named:!!b.name})
    b.look.yaw=door.yaw
    // Open ground between the wall and the curb, for steps and canopies.
    b.look.room=face.front?distance(door,face.front)-face.front.road.width/2:9
    // Shops that share a side wall and stand right at the sidewalk are an old Main Street, whatever the survey
    // says about the neighborhood. Strip malls sit back behind their parking.
    b.look.mainStreet=type==='shop'&&party.length>0&&!!face.front&&b.look.room<8&&b.height<14&&area<900
    if(b.look.mainStreet&&era>1)b.look.era=street()<.7?0:1
    if(type==='house'){
      const narrow=size.w<9.6,joined=party.length>0&&narrow
      let style
      if(joined)style=attached[region]&&(era<2||era===2&&region!=='south'||/newyork|newengland/.test(region))?attached[region]:'townhome'
      else if(cell.type[4]>1&&size.w<6.5&&size.d>10||cell.type[4]>1&&size.d<6.5&&size.w>10)style='mobile'
      else if(era<2&&units[region]&&weigh([cell.type[0]+cell.type[1],cell.type[2]],r)===1&&area>70)style=units[region]
      else style=choose((detached[region]||detached.midwest)[era],r)
      if(narrow&&!joined&&size.w<8&&/suburb|colonial|^ranch|brickranch/.test(style))style=/southwest|pueblo|socal|florida/.test(region)?'blockranch':'cottage'
      b.look.style=style
      b.kind=1
    }
    Object.assign(b.look,{seed:own()*1e6|0,street:street()*1e6|0})
    settle(b,own)
    b.look.tanks=tanks(b)
    if(type==='house'&&b.look.garage===undefined)b.look.garage=0
    if(type==='house')layout(world,b)
    else if(!face.front){const near=closestRoad(world,b,95);if(near)b.front=near}
  }
  if(adrift.size)world.buildings=world.buildings.filter(b=>!adrift.has(b))
}

// Heights: keep a surveyed height, otherwise use what the style would have.
const storeys={philly:[2,3],dcrow:[2,3],brownstone:[3,4],greystone:[2,3],tripledecker:[3,3],brickwalkup:[3,4],painted:[2,3],townhome:[2,3],
  colonial:[2,2],victorian:[2,2],foursquare:[2,2],farmhouse:[2,2],suburb:[2,2],marina:[2,2],creole:[1,1],shotgun:[1,1],raised:[1,1]}
const floorHeight={philly:2.95,dcrow:3.2,brownstone:3.3,greystone:3.2,painted:3.15,victorian:3.1}
const plinth={philly:.62,dcrow:1.05,brownstone:1.7,greystone:1.15,tripledecker:.75,brickwalkup:.7,painted:1.3,townhome:.3,colonial:.45,victorian:.8,
  foursquare:.75,farmhouse:.55,bungalow:.65,brickbungalow:1.05,cottage:.9,cape:.4,shotgun:.75,creole:.4,raised:2.3,mobile:.7,suburb:.22,marina:.1}
const pitches={cape:.95,colonial:.7,victorian:1.15,foursquare:.62,farmhouse:.95,bungalow:.48,brickbungalow:.5,cottage:.95,shotgun:.72,creole:.8,raised:.6,
  ranch:.4,brickranch:.46,stuccoranch:.32,blockranch:.24,spanish:.38,stuccotile:.42,suburb:.72,mobile:.18,painted:.95,townhome:.7}
const flat=/^(philly|dcrow|brownstone|greystone|tripledecker|brickwalkup|adobe|marina)$/
const rows=/philly|dcrow|brownstone|greystone|painted|townhome|marina|creole|shotgun/
// How far porches stand out from the wall; other homes only have their steps.
const porches={victorian:2.4,foursquare:2.7,farmhouse:2.3,bungalow:2.7,shotgun:2.2,creole:1.9,raised:2.2,tripledecker:2.1}
const garages={ranch:1,brickranch:2,stuccoranch:2,blockranch:1,stuccotile:2,suburb:2,colonial:1,raised:0,cape:0}
function settle(b,r){
  const look=b.look,known=!b.guess
  if(look.type==='farm'){farmHeight(b);return}
  if(look.type==='house'){
    const [lo,hi]=storeys[look.style]||[1,1],fh=floorHeight[look.style]||2.75,base=plinth[look.style]??.25
    look.roof=flat.test(look.style)?'flat':'pitched'
    const narrow=/shotgun|cottage|painted|victorian|farmhouse|brickbungalow|mobile/.test(look.style)
    const span=(narrow?look.w:Math.min(look.w,look.d))/2
    const rise=look.roof==='flat'?0:clamp(span*(pitches[look.style]||.5),.5,4.6)
    let floors=lo+(hi>lo&&random(look.street)()<.45?1:0)
    if(known&&b.height>3)floors=clamp(Math.round((b.height-rise*.6-base)/fh),1,Math.max(hi,look.roof==='flat'&&hi>2?4:Math.min(2,hi+1)))
    Object.assign(look,{fh,base,floors,rise})
    if(garages[look.style]&&look.w>9)look.garage=garages[look.style]===2&&look.w>12?2:1
    look.row=rows.test(look.style);look.shade=/southwest|pueblo/.test(look.region)?.45:.72
    look.apron={full:!!porches[look.style],depth:(porches[look.style]||0)+(base>.12?.5+.29*Math.round(base/.185):.7)}
    b.rise=rise;b.floors=floors;b.height=base+floors*fh+rise
    return
  }
  const old=look.era===0
  if(look.type==='shed'){look.rise=b.rise=.7;b.height=Math.min(Math.max(b.height,2.9),4.2);if(b.guess)b.height=3.1;return}
  if(look.type==='church'){look.rise=b.rise=clamp(Math.min(look.w,look.d)*.5,2,9);b.height=Math.max(b.height,6.5)+look.rise;return}
  if(b.guess){
    const dense=(b.look.region==='capital'||b.look.region==='newyork')&&look.area>700
    const n=look.type==='flats'?dense?r.int(5,8):old?r.int(3,4):3
      :look.type==='federal'?r.int(4,6):look.type==='office'?r.int(3,6)
      :look.type==='shop'?dense?r.int(4,8):old&&look.area<600?r.int(2,3):1
      :look.place==='fire'||look.place==='post'?1:look.place==='hospital'?r.int(3,5):look.type==='civic'?2:look.type==='industrial'?old?2:1:1
    b.height=look.place==='fire'?6.9:n*(look.type==='federal'?4.2:3.4)+(n===1?1.4:.9)
  }
  if(look.type==='shop'&&b.height>15)look.type='office'
  b.rise=0
}

// Rooftop water tanks. City mains only push water up about six floors, so
// taller buildings keep a tank on the roof. New York still uses wooden ones
// nearly everywhere; a few older blocks in other cities do too.
const tankCities={newyork:1,chicago:.3,midatlantic:.14,newengland:.1}
export function tanks(b){
  const look=b.look,share=tankCities[look.region],h=b.height
  if(!share||/church|federal|shed/.test(look.type)||look.roof==='pitched'||h<11||h>150)return null
  // Row houses drink straight from the main; small walk-ups need six floors.
  if(look.type==='house'&&(look.style!=='brickwalkup'||h<17))return null
  const r=random('tank'+look.seed),old=look.era<2,loft=old&&/industrial|office|shop/.test(look.type)
  const odds=h>=17?old?.82:.6:h>=14?.4:loft?.3:0
  if(r()>=odds*share||look.area<95)return null
  const out=[],n=look.area>1500&&h>=17?2:1,box=bounds(b.points)
  for(let tries=0;tries<60&&out.length<n;tries++){
    const R=clamp(Math.sqrt(look.area)*.075,1.35,2.3)*r.range(.9,1.1)
    const p={x:r.range(box.x0,box.x1),z:r.range(box.z0,box.z1)},hit=polygonDistance(p,b.points)
    if(!hit.inside||hit.d<R+.7||tries<30&&hit.d>R+5||out.some(t=>distance(t,p)<t.r+R+1.2))continue
    out.push({...p,r:R,stand:r.range(2.4,4.6),yaw:r.range(0,Math.PI/2),
      wood:r.pick(['#7a5c40','#6a4f38','#856a4d','#5d4938','#8d7a63']),cap:r.pick(['#4d463f','#5b5148','#3f3c3a'])})
  }
  return out.length?out:null
}

const wetKinds=new Set(['tree','lamp','mailbox','pole','sign','bench','bin','mail','hydrant','exit','limit','access'])
export function wet(world,p){
  if(world.water?.wetAt)return world.water.wetAt(p.x,p.z)
  for(const a of world.water?.areas||[])
    if(p.x>=a.box.x0&&p.x<=a.box.x1&&p.z>=a.box.z0&&p.z<=a.box.z1&&inside(p,a.ring)&&!a.holes.some(h=>inside(p,h)))return true
  return false
}
// Street trees that grow there. Washington keeps its mapped elms and cherries.
const streetTrees={southwest:[['paloverde',6],['palm',3]],pueblo:[['paloverde',2],['shade',4],['pine',2]],socal:[['palm',5],['shade',4]],florida:[['palm',5],['liveoak',4]],
  gulf:[['liveoak',6],['shade',3],['palm',1]],south:[['shade',6],['liveoak',2],['pine',2]],texas:[['liveoak',5],['shade',4]],northwest:[['pine',4],['shade',5]],mountain:[['shade',5],['pine',4]]}
export function grow(world){
  const {region}=world.locale
  for(const p of world.props){
    if(p.type!=='tree'||p.species||p.gulf)continue
    const local=region==='capital'?speciesAt(p.x,p.z):'oak'
    p.species=local!=='oak'?local:choose(streetTrees[region]||[['shade',1]],random('tree'+Math.round(p.x)+','+Math.round(p.z)))
  }
}
// Nothing planted or posted on land may stand in the water.
export function dry(world){
  if(!world.water?.areas?.length)return 0
  const before=world.props.length
  world.props=world.props.filter(p=>!wetKinds.has(p.type)||!wet(world,p))
  return before-world.props.length
}
// Points along the bank of a named water, a few steps back from the edge.
export function shoreline(world,name,step,back){
  const area=world.water?.areas?.filter(a=>a.name===name).sort((a,b)=>b.size-a.size)[0],out=[]
  if(!area)return out
  let left=step/2
  for(let i=0;i<area.ring.length;i++){
    const a=area.ring[i],b=area.ring[(i+1)%area.ring.length],l=distance(a,b)
    if(l<.01)continue
    const n={x:(b.z-a.z)/l,z:-(b.x-a.x)/l}
    for(;left<l;left+=step){
      const p={x:a.x+(b.x-a.x)*left/l,z:a.z+(b.z-a.z)*left/l}
      for(const s of [1,-1]){
        const q={x:p.x+n.x*s*back,z:p.z+n.z*s*back}
        if(!wet(world,q)&&!area.ring.some((c,j)=>project(q,c,area.ring[(j+1)%area.ring.length]).d<back*.7)){out.push(q);break}
      }
    }
    left-=l
  }
  return out
}
