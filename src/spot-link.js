import {coordinates} from './maps.js'

// A normal web link that opens the game at one spot, to send to somebody.
const home='https://tweakyourpc.github.io/anytown/'
export function spotLink(address,{lat,lon},name=''){
  const page=new URL(address),url=new URL(/^https?:$/.test(page.protocol)?page.origin+page.pathname:home)
  url.searchParams.set('at',lat.toFixed(5)+','+lon.toFixed(5))
  if(name)url.searchParams.set('name',name.slice(0,60))
  return url.href
}
// What such a link asks for, as something resume.js can open, or null.
export function linkedSpot(params){
  try{
    const at=coordinates(params.get('at')||'')
    if(!at)return null
    const name=(params.get('name')||'').replace(/[^\p{L}\p{N} .,'’()-]/gu,'').trim().slice(0,60)||at.lat.toFixed(4)+', '+at.lon.toFixed(4)
    return {how:'map',linked:true,name,place:{name,...at},half:1600,center:{x:0,z:0}}
  }catch{return null}
}
