import {DEG,clamp,hash} from './math.js'
import {airlineFor} from './airliner.js'

// Made-up flights between real airports, on the shortest way across the globe, for a
// sky that is never empty. Same place and moment, same planes. None of them is a real flight.
const airports=[['Atlanta',33.64,-84.43,2],['Dallas',32.9,-97.04,1.9],['Denver',39.86,-104.67,1.8],['Chicago',41.98,-87.9,1.9],['Los Angeles',33.94,-118.41,1.9],
  ['New York',40.64,-73.78,1.8],['Newark',40.69,-74.17,1.3],['Orlando',28.43,-81.31,1.4],['Miami',25.79,-80.29,1.5],['Charlotte',35.21,-80.94,1.4],['Las Vegas',36.08,-115.15,1.4],
  ['Phoenix',33.43,-112.01,1.4],['Seattle',47.45,-122.31,1.4],['San Francisco',37.62,-122.38,1.4],['Houston',29.98,-95.34,1.4],['Boston',42.36,-71.01,1.2],['Minneapolis',44.88,-93.22,1.2],
  ['Detroit',42.21,-83.35,1.1],['Philadelphia',39.87,-75.24,1],['Washington',38.95,-77.46,1.2],['Baltimore',39.18,-76.67,1],['Salt Lake City',40.79,-111.98,1],['San Diego',32.73,-117.19,1],
  ['Tampa',27.98,-82.53,1],['Sarasota',27.4,-82.55,.5],['Portland',45.59,-122.6,.8],['Nashville',36.12,-86.68,.9],['Austin',30.19,-97.67,.8],['St. Louis',38.75,-90.37,.7],['New Orleans',29.99,-90.26,.7],
  ['Kansas City',39.3,-94.71,.6],['Raleigh',35.88,-78.79,.7],['Pittsburgh',40.49,-80.23,.6],['Cleveland',41.41,-81.85,.6],['Indianapolis',39.72,-86.29,.6],['Memphis',35.04,-89.98,.6],['San Antonio',29.53,-98.47,.6],
  ['Jacksonville',30.49,-81.69,.5],['Asheville',35.44,-82.54,.4],['Albuquerque',35.04,-106.61,.5],['Boise',43.56,-116.22,.4],['Oklahoma City',35.39,-97.6,.4],['Omaha',41.3,-95.89,.4],['Billings',45.81,-108.54,.3],
  ['Burlington',44.47,-73.15,.3],['Honolulu',21.32,-157.92,.9],['Anchorage',61.17,-149.99,.6],['Toronto',43.68,-79.63,1],['Mexico City',19.44,-99.07,.8],['London',51.47,-.45,1.1]]
const airportCodes={
  Atlanta:'ATL',Dallas:'DFW',Denver:'DEN',Chicago:'ORD','Los Angeles':'LAX','New York':'JFK',Newark:'EWR',
  Orlando:'MCO',Miami:'MIA',Charlotte:'CLT','Las Vegas':'LAS',Phoenix:'PHX',Seattle:'SEA','San Francisco':'SFO',
  Houston:'IAH',Boston:'BOS',Minneapolis:'MSP',Detroit:'DTW',Philadelphia:'PHL',Washington:'IAD',Baltimore:'BWI',
  'Salt Lake City':'SLC','San Diego':'SAN',Tampa:'TPA',Sarasota:'SRQ',Portland:'PDX',Nashville:'BNA',Austin:'AUS',
  'St. Louis':'STL','New Orleans':'MSY','Kansas City':'MCI',Raleigh:'RDU',Pittsburgh:'PIT',Cleveland:'CLE',
  Indianapolis:'IND',Memphis:'MEM','San Antonio':'SAT',Jacksonville:'JAX',Asheville:'AVL',Albuquerque:'ABQ',
  Boise:'BOI','Oklahoma City':'OKC',Omaha:'OMA',Billings:'BIL',Burlington:'BTV',Honolulu:'HNL',Anchorage:'ANC',
  Toronto:'YYZ','Mexico City':'MEX',London:'LHR'
}
export const airportLabel=name=>airportCodes[name]?name+' ('+airportCodes[name]+')':name
export function airportName({lat,lon}){
  const place=airports.find(([,y,x])=>Math.hypot(lat-y,(lon-x)*Math.cos(lat*DEG))<.04)
  return place?.[0]||''
}

const earth=6371000,cruise=235,ramp=400,slow=.68,near=45000
const vec=(lat,lon)=>[Math.cos(lat*DEG)*Math.cos(lon*DEG),Math.cos(lat*DEG)*Math.sin(lon*DEG),Math.sin(lat*DEG)]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const chance=key=>(hash(key)%100003)/100003
// Metres flown after t seconds: slow off the runway, then at cruising speed.
const flown=t=>cruise*(t-slow*ramp*(1-Math.exp(-t/ramp)))
const flysSmall=/^(american|delta|united|alaska|aircanada)$/
let routes
function network(){
  const list=[]
  for(const a of airports)for(const b of airports){
    if(a===b)continue
    const p=vec(a[1],a[2]),q=vec(b[1],b[2]),span=Math.acos(clamp(dot(p,q),-1,1))*earth
    if(span<180000||span>9000000)continue
    const n=cross(p,q),l=Math.hypot(...n),name=a[0]+' to '+b[0]
    let lo=0,hi=span
    for(let i=0;i<40;i++){const m=(lo+hi)/2;if(flown(m)<span/2)lo=m;else hi=m}
    list.push({name,p,n:n.map(v=>v/l),span,half:lo,every:clamp(5200/(a[3]*b[3]),1300,21600),seed:hash(name),
      type:span>5e6?'Wide-body jet':span>9e5?'Airliner':'Regional jet',high:span<4e5?6400:9400+hash(name+'!')%6*400})
  }
  return list
}
export function simulated(here,now=Date.now()){
  routes??=network()
  const at=vec(here.lat,here.lon),rows=[],seconds=now/1000,degrees=earth*DEG
  const add=(row,x,z)=>{const d=Math.hypot(x,z);if(d<near)rows.push({...row,d:d/1000,time:now,simulated:true,lat:here.lat-z/degrees,lon:here.lon+x/degrees/Math.cos(here.lat*DEG)})}
  const east=[-Math.sin(here.lon*DEG),Math.cos(here.lon*DEG),0],north=cross(at,east)
  for(const r of routes){
    if(Math.abs(dot(r.n,at))*earth>near+9000)continue
    const m=cross(r.n,r.p),along=Math.atan2(dot(at,m),dot(at,r.p))*earth
    if(along<-near||along>r.span+near)continue
    const last=Math.floor((seconds-r.seed%r.every)/r.every)
    for(let k=last;k>last-Math.ceil(2*r.half/r.every)-1;k--){
      const t=seconds-r.seed%r.every-k*r.every
      if(t<0||t>2*r.half)continue
      const s=t<r.half?flown(t):r.span-flown(2*r.half-t),alt=Math.min(r.high,s*.075,(r.span-s)*.052)
      if(Math.abs(s-along)>near||alt<160)continue
      // Each flight keeps its own few kilometres to one side, except near the runways.
      const drift=(chance(r.name+k)-.5)*14000*Math.min(1,s/15e4,(r.span-s)/15e4)
      const c=Math.cos(s/earth),q=Math.sin(s/earth),u=drift/earth
      const p=[0,1,2].map(i=>r.p[i]*c+m[i]*q+r.n[i]*u),way=[0,1,2].map(i=>m[i]*c-r.p[i]*q)
      const left=Math.min(t,2*r.half-t)
      // Colors of an airline that is at home at one of the airports, with a plane it could have.
      const airline=airlineFor(r.name,hash(r.name+k),r.type)
      add({name:r.name,type:r.type==='Regional jet'&&!flysSmall.test(airline)?'Airliner':r.type,airline,alt,pitch:alt<r.high?(t<r.half?.12:.03):.03,track:Math.atan2(dot(way,east),dot(way,north)),speed:cruise*(1-slow*Math.exp(-left/ramp))},dot(p,east)*earth,-dot(p,north)*earth)
    }
  }
  // Small planes go round and round over their own patch of country.
  const size=.3,i0=Math.floor(here.lat/size),j0=Math.floor(here.lon/size)
  for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++){
    const key='small'+i+','+j
    if(chance(key)>.55)continue
    const radius=2500+chance(key+'r')*5000,way=chance(key+'w')<.5?-1:1,a=(way*seconds*55/radius+chance(key+'a')*6.283)%(Math.PI*2)
    const lat=(i+.2+.6*chance(key+'y'))*size,lon=(j+.2+.6*chance(key+'x'))*size
    add({name:'Small plane',type:'Single propeller',alt:450+chance(key+'h')*900,bank:-way*55*55/9.8/radius,track:a+way*Math.PI/2,speed:55},
      (lon-here.lon)*degrees*Math.cos(here.lat*DEG)+Math.sin(a)*radius,-(lat-here.lat)*degrees-Math.cos(a)*radius)
  }
  return rows.sort((a,b)=>a.d-b.d).slice(0,24)
}
