import {direction,forward,inside,turn} from './math.js'
import {closestRoad} from './world.js'
import {stateCodeAt} from './gasprices.js'
import {politeFetch} from './polite.js'

const small=/^(service|track)$/
// The street a car is on, looking along its heading so a crossing street is not mistaken for it.
function under(world,p){
  let best=null,least=Infinity
  for(const road of world.streets.near(p,24)){
    const t=Math.max(0,Math.min(1,((p.x-road.a.x)*(road.b.x-road.a.x)+(p.z-road.a.z)*(road.b.z-road.a.z))/(road.len*road.len||1)))
    const d=Math.hypot(road.a.x+(road.b.x-road.a.x)*t-p.x,road.a.z+(road.b.z-road.a.z)*t-p.z)
    if(d>road.width/2+3)continue
    const cost=d+Math.abs(Math.sin(turn(road.yaw,p.yaw)))*14
    if(cost<least){least=cost;best={road,t}}
  }
  return best
}
// The next street that crosses or joins the one you are driving on.
export function nextStreet(world,body,far=1500){
  const here=under(world,body)
  if(!here)return null
  const ahead=Math.cos(turn(here.road.yaw,body.yaw))>=0,name=here.road.name
  let from=ahead?here.road.a:here.road.b,node=ahead?here.road.b:here.road.a,yaw=direction(from,node)
  let away=here.road.len*(ahead?1-here.t:here.t)
  for(let i=0;i<200&&away<far;i++){
    const ways=node.links.filter(e=>e.to!==from)
    const other=ways.filter(e=>e.seg.name&&e.seg.name!==name&&!small.test(e.seg.kind||''))
    if(other.length&&away>4){
      const sides=other.map(e=>turn(yaw,e.yaw)),best=other.reduce((a,b)=>b.seg.width>a.seg.width?b:a)
      const left=sides.some(a=>a>.5),right=sides.some(a=>a<-.5)
      return {name:best.seg.name,away,side:left&&right?'':left?'left':right?'right':'ahead'}
    }
    const on=ways.sort((a,b)=>Math.abs(turn(yaw,a.yaw))-Math.abs(turn(yaw,b.yaw)))[0]
    if(!on||Math.abs(turn(yaw,on.yaw))>1.2)return null
    from=node;node=on.to;yaw=on.yaw;away+=on.len
  }
  return null
}
export function streetBetween(world,a,b){
  const mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2},yaw=direction(a,b)
  return under(world,{...mid,yaw})?.road.name||closestRoad(world,forward(a,yaw,6),12)?.road.name||''
}

// Real city limits from the Census Bureau: which town, county and state a place is in.
const base='https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/'
const layers=[['town','Places_CouSub_ConCity_SubMCD/MapServer/4'],['town','Places_CouSub_ConCity_SubMCD/MapServer/5'],['county','State_County/MapServer/1']]
const half=.07,margin=.02
export class Limits{
  constructor(get=politeFetch){this.get=get;this.areas=[];this.box=null;this.retry=0}
  // Loads the limits around a place when it nears the edge of what is known.
  async load({lat,lon},now=Date.now()){
    const b=this.box
    if(this.busy||now<this.retry||b&&Math.abs(lat-b.lat)<half-margin&&Math.abs(lon-b.lon)<half-margin)return
    if(!stateCodeAt(lat,lon)){this.areas=[];this.box={lat,lon};return}
    this.busy=true
    try{
      const query=new URLSearchParams({geometry:[lon-half,lat-half,lon+half,lat+half].map(v=>v.toFixed(4)).join(),geometryType:'esriGeometryEnvelope',
        inSR:4326,outSR:4326,spatialRel:'esriSpatialRelIntersects',outFields:'BASENAME,NAME',geometryPrecision:5,maxAllowableOffset:.0001,f:'json'})
      const lists=await Promise.all(layers.map(async([kind,path])=>{
        const res=await this.get(base+path+'/query?'+query,{signal:AbortSignal.timeout(20000)}),data=res.ok&&await res.json()
        if(!data?.features)throw Error('City limits are unavailable.')
        return data.features.map(f=>({kind,name:kind==='county'?f.attributes.NAME:f.attributes.BASENAME,rings:f.geometry.rings.map(r=>r.map(([x,z])=>({x,z})))}))
      }))
      this.areas=lists.flat();this.box={lat,lon}
    }catch{this.retry=now+60000}
    this.busy=false
  }
  // Rings of islands and holes cancel out, so count how many contain the point.
  at({lat,lon}){
    if(!this.areas.length)return null
    const p={x:lon,z:lat},find=kind=>this.areas.find(a=>a.kind===kind&&a.rings.filter(r=>inside(p,r)).length%2)?.name||''
    const town=find('town'),county=find('county'),state=stateCodeAt(lat,lon)||''
    return county||town?{town,county,state}:null
  }
}
export const placeLine=p=>p?[p.town||'Outside city limits',p.county.startsWith(p.town+' ')&&p.town?'':p.county,p.state].filter(Boolean).join(' · '):''
export const placeName=p=>[p.town||p.county,p.state].filter(Boolean).join(', ')

// Spoken directions: once well ahead and once at the turn.
const feet=m=>{const f=m*3.281;return f>=1000?(Math.round(f/528)/10+' miles').replace(/^1 miles/,'1 mile').replace(/^0\.5 miles/,'half a mile'):Math.max(50,Math.round(f/50)*50)+' feet'}
const metres=m=>m>=950?Math.round(m/100)/10+' kilometers':Math.max(20,Math.round(m/10)*10)+' meters'
export class Voice{
  constructor(){this.said=''}
  // Returns a line to say, or nothing.
  cue(turning,speed,metric=false){
    if(!turning)return ''
    const id=Math.round(turning.x)+','+Math.round(turning.z),to=`turn ${turning.side}${turning.name?' onto '+turning.name:''}`
    const close=Math.max(28,speed*3.2),early=Math.max(130,speed*13)
    const stage=turning.away<close?'now':turning.away<early?'soon':''
    if(!stage||this.said===id+'now'||this.said===id+stage)return ''
    this.said=id+stage
    return stage==='now'?to[0].toUpperCase()+to.slice(1)+'.':`In ${(metric?metres:feet)(turning.away)}, ${to}.`
  }
}
