import florida from '../maps/florida-mileposts.json' with {type:'json'}
import {mapPoint,position} from './geography.js'
import {deck} from './elevation.js'
import {distance,forward,project} from './math.js'

// Look up each station in geographic space. Driving in reverse or loading a
// different map window must never restart the count.
function stations(world){
  const {x0,z0,x1,z1}=world.limit
  const nw=position(world,{x:x0-60,z:z0-60}),se=position(world,{x:x1+60,z:z1+60})
  const points=[]
  if(nw.lon<=-80&&se.lon>=-88&&nw.lat>=25&&se.lat<=31.1){
    for(const [route,rows] of Object.entries(florida)){
      for(const [mile,x,y] of rows){
        const lon=x/1e5,lat=y/1e5
        if(lon<nw.lon||lon>se.lon||lat>nw.lat||lat<se.lat)continue
        points.push({...mapPoint(world,{lon,lat}),mile,route})
      }
    }
  }
  return points.concat(world.mileposts||[])
}

function carriageways(world,p){
  const options=[]
  for(const s of world.streets.near(p,48)){
    if(s.kind!=='motorway')continue
    const hit=project(p,s.a,s.b)
    if(hit.d>48)continue
    if(p.route){
      const ref=String(s.ref||s.name||'').replace(/^I[ -]?/i,'')
      if((s.network&&s.network!=='us-interstate')||ref!==p.route)continue
    }
    for(const dir of s.oneway?[s.oneway]:[1,-1]){
      options.push({s,hit,yaw:s.yaw+(dir<0?Math.PI:0)})
    }
  }
  options.sort((a,b)=>a.hit.d-b.hit.d)
  const first=options[0]
  if(!first)return []
  const other=options.find(o=>Math.cos(o.yaw-first.yaw)<-.9)
  return other?[first,other]:[first]
}

export function mileSigns(world,blocked){
  const signs=[]
  for(const p of stations(world)){
    for(const {s,hit,yaw} of carriageways(world,p)){
      // On a bridge, attach the post to the outside parapet. Otherwise use
      // the shoulder, clear of merging traffic and other sign supports.
      for(const shift of [0,4,-4,8,-8]){
        const t=hit.t+shift/s.len*(s.oneway<0?-1:1)
        if(t<0||t>1)continue
        const height=deck(s,t)
        const at=forward(hit,yaw,shift,(s.bridge?.22:-1.35)-s.width/2)
        if(blocked(world,at,.35)||signs.some(q=>distance(q,at)<12))continue
        if(world.props.some(q=>['exit','gore','limit'].includes(q.type)&&distance(q,at)<6))continue
        const conflict=[...world.streets.near(at,15)].some(r=>{
          if(r===s)return false
          const foot=project(at,r.a,r.b)
          return foot.d<r.width/2+.45&&Math.abs(deck(r,foot.t)-height)<3
        })
        if(conflict)continue
        signs.push({...at,type:'mile',mile:p.mile,route:p.route,yaw:yaw+Math.PI,deck:deck(s,t,at)})
        break
      }
    }
  }
  return signs
}
