import {coordinates} from './maps.js'

// A normal web link that opens the game at one spot, to send to somebody.
// With a moment it also carries the time (to the minute, in UTC) and the weather; with a look, the way the sender
// faced, in whole degrees.
const home='https://tweakyourpc.github.io/anytown/'
const minute=/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/,sky=/^[A-Za-z ]{1,16}$/
export function spotLink(address,{lat,lon},name='',moment=null,look=null){
  const page=new URL(address),url=new URL(/^https?:$/.test(page.protocol)?page.origin+page.pathname:home)
  url.searchParams.set('at',lat.toFixed(5)+','+lon.toFixed(5))
  if(name)url.searchParams.set('name',name.slice(0,60))
  if(Number.isFinite(moment?.ms))url.searchParams.set('when',new Date(moment.ms).toISOString().slice(0,16)+'Z')
  if(moment?.sky&&sky.test(moment.sky))url.searchParams.set('sky',moment.sky)
  if(Number.isFinite(look))url.searchParams.set('face',String(((Math.round(look*180/Math.PI)%360)+360)%360))
  return url.href
}
// The time and weather a link carries, or null. The caller checks the weather is one it knows.
function sentMoment(params){
  const when=params.get('when')||'',kind=params.get('sky')||''
  const ms=minute.test(when)?Date.parse(when):NaN
  const moment={...(Number.isFinite(ms)?{ms}:{}),...(sky.test(kind)?{sky:kind}:{})}
  return Object.keys(moment).length?moment:null
}
// What such a link asks for, as something resume.js can open, or null.
export function linkedSpot(params){
  try{
    const at=coordinates(params.get('at')||'')
    if(!at)return null
    const name=(params.get('name')||'').replace(/[^\p{L}\p{N} .,'’()-]/gu,'').trim().slice(0,60)||at.lat.toFixed(4)+', '+at.lon.toFixed(4)
    // look=lat,lon: stand exactly at the spot, facing that point, instead of on the nearest street.
    // face=degrees: the way the sender faced; when=, sky=: the moment they sent.
    const look=coordinates(params.get('look')||''),moment=sentMoment(params),deg=/^\d{1,3}$/.test(params.get('face')||'')?Number(params.get('face')):NaN
    return {how:'map',linked:true,name,place:{name,...at},half:1600,center:{x:0,z:0},...look?{look}:{},...(moment?{moment}:{}),...(deg<360?{face:deg*Math.PI/180}:{})}
  }catch{return null}
}
