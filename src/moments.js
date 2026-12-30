// Moments worth travelling in time for, and a search for the next eclipse over any place.
import {lunarEclipse,solarEclipse} from './heavens.js'
import {moonAt,skyAt,starAt,sunAt} from './sky.js'

// name, when it starts in UTC, where it is best: name, latitude, longitude, time zone; what to look for and where to look
const table=[
  ['The Great American Eclipse','2017-08-21T18:24:00Z','Nashville, Tennessee',36.1627,-86.7816,'America/Chicago','Totality comes at 1:28 PM and lasts two minutes. Look for Venus right of the sun.','sun'],
  ['Great North American Eclipse','2024-04-08T18:37:00Z','Dallas, Texas',32.7767,-96.797,'America/Chicago','Day turns to night at 1:41 PM for almost four minutes.','sun'],
  ['Ring of fire','2023-10-14T16:33:00Z','Albuquerque, New Mexico',35.0844,-106.6504,'America/Denver','The moon is too far away to cover the sun. A bright ring is left.','sun'],
  ['The next great eclipse','2045-08-12T17:24:00Z','Orlando, Florida',28.5384,-81.3789,'America/New_York','From California to Florida in one afternoon. Six minutes of totality.','sun'],
  ['Blood moon','2025-03-14T06:20:00Z','Kansas City, Missouri',39.0997,-94.5786,'America/Chicago','The shadow of the Earth moves over the moon. It is red from 1:26 to 2:31 AM.','moon'],
  ['Jupiter meets Saturn','2020-12-22T00:55:00Z','Tucson, Arizona',32.2226,-110.9747,'America/Phoenix','The two planets stand almost as one, low in the southwest after sunset.','Jupiter'],
  ['Perseids','2026-08-13T08:00:00Z','Bryce Canyon, Utah',37.604,-112.1577,'America/Denver','Summer meteors, best before dawn, with no moon this year.','shower'],
  ['Geminids','2026-12-14T07:30:00Z','Marfa, Texas',30.3094,-104.0206,'America/Chicago','The richest meteors of the year.','shower'],
  ['First steps on the moon','1969-07-21T02:56:15Z','Cape Canaveral, Florida',28.3922,-80.6077,'America/New_York','The moon as it stood when Neil Armstrong stepped onto it.','moon'],
  ['Longest day','2026-06-20T09:20:00Z','Anchorage, Alaska',61.2181,-149.9003,'America/Anchorage','The sun hardly sets, and it never gets dark.','sun'],
  ['Midnight on New Year’s Eve','2027-01-01T04:58:00Z','Times Square, New York',40.758,-73.9855,'America/New_York','Two minutes to go.','']
]
export const moments=table.map(([name,at,where,lat,lon,zone,note,look])=>({name,ms:Date.parse(at),where,lat,lon,zone,note,look}))

const lunation=29.530588853*86400000,firstNew=Date.UTC(2000,0,6,18,14)
// The next eclipse that can be seen from a place after a moment: {kind, ms (a little before), best, cover}.
export function nextEclipse(kind,after,lat,lon,least=.05){
  const half=kind==='sun'?0:.5
  for(let n=Math.floor((after-firstNew)/lunation)-1,end=n+1300;n<end;n++){
    const mid=firstNew+(n+half)*lunation
    // The moon runs up to 14 hours early or late.
    if(mid+16*3600000<after)continue
    const look=t=>{
      if(kind==='sun'){const s=sunAt(t,lat,lon);return s.alt<-.3?0:solarEclipse(s,moonAt(t,lat,lon)).cover}
      return moonAt(t,lat,lon).alt<0?0:lunarEclipse(t).cover
    }
    let best=0,at=0,start=0
    for(let t=mid-16*3600000;t<=mid+16*3600000;t+=600000){const c=t>after?look(t):0;if(c>0&&!start)start=t;if(c>best){best=c;at=t}}
    if(!best)continue
    for(let step=300000;step>=1000;step/=2)for(const t of [at-step,at+step]){const c=look(t);if(c>best){best=c;at=t}}
    if(best>=least)return {kind,cover:best,best:at,ms:kind==='sun'?Math.max(start-600000,at-(best>=1?240000:900000)):Math.max(start,at-2700000)}
  }
  return null
}

// Meteor showers: peak as day of the year from January 1, width in days, how many in an hour under a perfect sky, radiant in hours and degrees.
const showers=[['Quadrantids',3,.6,110,15.3,49],['Lyrids',112,1.5,18,18.1,34],['Eta Aquariids',126,4,50,22.5,-1],['Perseids',224.5,2.4,100,3.2,58],['Orionids',294,4,20,6.3,16],['Leonids',321,1.5,15,10.1,22],['Geminids',347.5,1.4,140,7.5,33]]
export function showerOn(ms){
  const year=new Date(ms).getUTCFullYear(),day=(ms-Date.UTC(year,0,1))/86400000+1
  return showers.map(([name,peak,width,rate,ra,dec])=>{
    const off=((day-peak+182.6+365.25)%365.25-182.6)/width
    return {name,ra,dec,rate:rate*Math.exp(-off*off)}
  }).reduce((a,b)=>b.rate>a.rate?b:a)
}

// The direction to look in, as [east, up, south].
export function wayTo(look,ms,lat,lon){
  if(look==='sun')return sunAt(ms,lat,lon).dir
  if(look==='moon')return moonAt(ms,lat,lon).dir
  if(look==='shower'){const s=showerOn(ms),d=starAt(ms,lat,lon,s.ra,s.dec);return [d[0],Math.max(.45,d[1]*.8),d[2]]}
  return look?skyAt(ms,lat,lon).stars.find(s=>s[4]===look)?.slice(0,3):null
}
