import {clamp,distance,hash,mod} from './math.js'

// The noon whistle: in many small American towns the siren on the firehouse sounds at
// twelve every day. Half of the small towns have one here, always the same ones.
const day=864e5,noon=day/2
export const strikes=(before,after)=>before<noon&&after>=noon&&after-before<6e5
export function whistleTown(game){
  const {world}=game,at=game.body
  if(!world.osm)return world.id==='country'?{x:0,z:0,name:'Anytown'}:null
  const near=world.towns.filter(t=>distance(t,at)<3000).sort((a,b)=>distance(a,at)-distance(b,at))
  if(near.some(t=>t.size==='city'))return null
  return near.find(t=>/^(town|village)$/.test(t.size)&&hash(t.name)%2===0)||null
}
export class NoonWhistle{
  update(game,audio){
    const now=mod(game.ms+game.zoneOffset,day),before=this.last
    this.last=now
    if(before==null||!strikes(before,now)||!audio.enabled||audio.cinema||game.transit)return
    const town=whistleTown(game)
    if(!town)return
    audio.wail(clamp(1/(.75+distance(town,game.body)/900)))
    game.message('Noon in '+town.name+'. The firehouse siren sounds, as it does every day in many small towns.',7)
  }
}
