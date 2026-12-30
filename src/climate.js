import {politeFetch} from './polite.js'
import {clamp,DEG,hash} from './math.js'
import {km,position,weatherAlerts} from './geography.js'

export function defaultUnits(locale){
  try{return ['US','GB','LR','MM'].includes(new Intl.Locale(locale).maximize().region)?'Imperial':'Metric'}
  catch{return 'Metric'}
}
export function units(system){
  const us=system==='Imperial'
  const number=(v,n=1)=>Number(v.toFixed(n))
  return {
    altitude:n=>Math.round(us?n/.3048:n)+(us?' ft':' m'),
    length:n=>us?(n<402?Math.round(n/.3048)+' ft':number(n/1609.344,n<1609?2:1)+' mi'):
      n<1000?Math.round(n)+' m':number(n/1000)+' km',
    speed:ms=>Math.round(ms*(us?2.236936:3.6))+(us?' mph':' km/h'),
    temp:c=>Math.round(us?c*1.8+32:c)+(us?' °F':' °C'),
    snow:m=>number(m/(us?.0254:.01))+(us?' in':' cm')
  }
}

export const weather={
  'After rain':[.088,0,.008,.94],Clear:[0,0,0,0],Overcast:[.89,0,.108,.23],
  Rain:[.91,.92,.193,1],Thunderstorm:[1,.9,.21,1],Fog:[.69,0,.98,.416],Tornado:[1,.66,.328,.955],
  Windy:[.32,0,.02,0],Snow:[.86,0,.21,.12],'Snow cover':[.23,0,.035,.16],Ice:[.42,0,.053,.9]
}
export function manual(kind,depth=.3048){
  const winter=kind==='Snow'||kind==='Snow cover'
  return {kind,values:weather[kind],storm:kind==='Thunderstorm',depth:winter?depth:0,flakes:kind==='Snow'?.94:0,
    ice:kind==='Ice'?1:winter?.36:0,wind:kind==='Windy'?17:kind==='Thunderstorm'?11:kind==='Tornado'?27:winter?6:2,angle:DEG*245}
}
// About how warm it is, in °C: the report if there is one, else what the latitude, the month and the hour suggest.
export function warmth({conditions:c={},world,ms,zoneOffset=0}){
  if(Number.isFinite(c.temp))return c.temp
  const lat=Math.abs(world.lat??40),d=new Date(ms+zoneOffset),month=d.getUTCMonth()+d.getUTCDate()/31+((world.lat??40)<0?6:0)
  const swing=clamp((lat-18)*.62,1,18),mean=Math.min(26,24.5-(lat-26)*.97)
  const t=mean-swing*Math.cos((month-.65)/6*Math.PI)-4*Math.cos((d.getUTCHours()-3)/12*Math.PI)
  return c.flakes||c.depth||c.ice===1?Math.min(t,-2):t
}
// What somebody wears then. Everybody feels the cold a little differently.
export function dressFor(t,id){
  const own=(hash(id)%100)/100
  return own<(t-13)/11?'light':own<(6-t)/9?'heavy':'plain'
}
const drizzle={51:.12,53:.2,55:.3,56:.16,57:.3,61:.34,63:.6,65:.9,66:.36,67:.72,80:.4,81:.66,82:.96,95:.82,96:.9,99:1}
const snowfall={71:.34,73:.64,75:1,77:.24,85:.52,86:.92}
const names={51:'Light drizzle',53:'Drizzle',55:'Heavy drizzle',56:'Freezing drizzle',57:'Freezing drizzle',61:'Light rain',63:'Rain',65:'Heavy rain',
  66:'Freezing rain',67:'Freezing rain',71:'Light snow',73:'Snow',75:'Heavy snow',77:'Snow grains',80:'Rain showers',81:'Rain showers',82:'Violent showers',
  85:'Snow showers',86:'Heavy snow showers',95:'Thunderstorm',96:'Thunderstorm with hail',99:'Thunderstorm with hail',45:'Fog',48:'Freezing fog'}
function haze(metres){
  if(!Number.isFinite(metres))return 0
  return metres<150?.98:metres<400?.86:metres<1000?.66:metres<3000?.4:metres<8000?.18:.03
}
export function forecast(c){
  if(!c||![c.temperature_2m,c.weather_code,c.wind_speed_10m,c.cloud_cover].every(Number.isFinite))throw Error('Incomplete weather report')
  const code=c.weather_code,temp=c.temperature_2m,wind=Math.max(c.wind_speed_10m,(c.wind_gusts_10m||0)*.7)
  const fog=code===45||code===48
  const freeze=[56,57,66,67].includes(code)||(code===48&&temp<=0)
  const snow=Object.hasOwn(snowfall,code)||c.snowfall>0
  const rain=!snow&&(Object.hasOwn(drizzle,code)||c.precipitation>0)
  const storm=code>=95
  const depth=Math.max(0,c.snow_depth||0)
  const ice=freeze?1:temp<=0&&(rain||depth>0||snow)?(depth>.04?.53:.86):0
  const kind=storm?'Rain':snow?'Snow':freeze?'Ice':rain?'Rain':fog?'Fog':depth>0?'Snow cover':wind>=10?'Windy':c.cloud_cover>60?'Overcast':'Clear'
  const flakes=snow?clamp(Math.max(snowfall[code]||.3,(c.snowfall||0)*1.6)):0
  const pour=rain?clamp(Math.max(drizzle[code]||.25,(c.precipitation||0)*.22)):0
  const mist=Math.max(fog?.72:0,haze(c.visibility),flakes*.42,pour*.18)
  const label=names[code]||(depth>0?'Snow on the ground':kind)
  return {kind,label,wind,angle:(c.wind_direction_10m||0)*DEG,temp,depth,missingDepth:c.snow_depth==null,ice,flakes,storm,
    visibility:c.visibility,
    values:[storm?1:clamp(Math.max(c.cloud_cover/100,pour*.9,flakes*.8)),pour,clamp(mist,.02,.98),rain?1:ice?.32:depth>0?.16:0]}
}
export async function getClimate(point,signal){
  const current='weather_code,cloud_cover,precipitation,snowfall,snow_depth,temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,visibility'
  const url='https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({
    latitude:point.lat.toFixed(3),longitude:point.lon.toFixed(3),current,wind_speed_unit:'ms'})
  const response=await politeFetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(12000)])})
  if(!response.ok)throw Error('Weather service unavailable')
  return forecast((await response.json()).current)
}
export class LiveWeather{
  stop(){this.controller?.abort();this.controller=null;this.pending=false}
  async update(g,force=false){
    const now=Date.now()
    if(!force&&(!g.profile.liveWeather||this.pending||now<this.retry))return
    const point=position(g.world,g.body)
    if(!force&&g.report&&now-g.report.at<900000&&(now-g.report.at<60000||km(point,g.report.point)<5))return
    this.stop()
    const controller=this.controller=new AbortController()
    this.pending=true
    try{
      const data=await getClimate(point,controller.signal)
      if(controller.signal.aborted)return
      g.changeWeather(data.kind,{...data,point,at:Date.now()})
      this.failed=false;this.strikes=0
      try{
        const alerts=await weatherAlerts(point,controller.signal)
        if(controller.signal.aborted)return
        for(const a of alerts){
          const key=a.id||a.headline
          if(this.seenAlerts?.has(key))continue
          ;(this.seenAlerts??=new Set()).add(key)
          g.message('Weather alert: '+a.event,8)
        }
      }catch{ /* alerts are garnish on live weather */ }
    }catch{
      if(controller.signal.aborted)return
      this.strikes=(this.strikes||0)+1
      this.retry=Date.now()+Math.min(1800000,60000*2**(this.strikes-1))
      if(!this.failed)g.message('Live weather is unavailable. Keeping current conditions and trying again later.',6)
      this.failed=true
    }finally{if(this.controller===controller)this.pending=false}
  }
}
