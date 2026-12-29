import {hash} from './math.js'

import atlas from '../maps/states-10m.json' with {type:'json'}
import {position} from './geography.js'
const {scale,translate}=atlas.transform
const arcs=atlas.arcs.map(arc=>{
  let x=0,y=0
  return arc.map(([a,b])=>[(x+=a)*scale[0]+translate[0],(y+=b)*scale[1]+translate[1]])
})
export const borders=atlas.objects.states.geometries.map(s=>{
  const paths=s.type==='Polygon'?[s.arcs]:s.arcs
  const rings=paths.map(poly=>poly[0].flatMap(i=>i<0?arcs[~i].slice().reverse():arcs[i]))
  return {name:s.properties.name,rings}
})
const cache=new Map()
export function stateAt(lat,lon){
  for(const state of borders){
    for(const ring of state.rings){
      let inside=false
      for(let i=1;i<ring.length;i++){
        const [x,y]=ring[i-1],[u,v]=ring[i]
        if((y>lat)!==(v>lat)&&lon<(u-x)*(lat-y)/(v-y)+x)inside=!inside
      }
      if(inside)return state.name
    }
  }
  return null
}
export function regionMix(world,origin){
  const {lat,lon}=position(world,origin)
  const key=[Math.round(lat*500),Math.round(lon*500),world.region].join('/')
  if(cache.has(key))return cache.get(key)
  const xscale=Math.cos(lat*Math.PI/180)*111.32
  let home=world.region||world.country||world.name.split(', ')[0]
  const near=[]
  if(!world.country||/United States/.test(world.country))for(const state of borders){
    let d=Infinity
    for(const ring of state.rings){
      let inside=false
      for(let i=1;i<ring.length;i++){
        const [x,y]=ring[i-1],[u,v]=ring[i]
        if((y>lat)!==(v>lat)&&lon<(u-x)*(lat-y)/(v-y)+x)inside=!inside
        const a=(x-lon)*xscale,b=(y-lat)*111.13,dx=(u-x)*xscale,dy=(v-y)*111.13
        const t=Math.max(0,Math.min(1,-(a*dx+b*dy)/(dx*dx+dy*dy||1)))
        d=Math.min(d,(a+t*dx)**2+(b+t*dy)**2)
      }
      if(inside)home=state.name
    }
    near.push([state.name,Math.sqrt(d)])
  }
  const states=near.filter(([n])=>n!==home).sort((a,b)=>a[1]-b[1]).slice(0,5)
  const local=states.length&&near.some(([n,d])=>n===home||d<3)?1-(.10+.37*Math.exp(-states[0][1]/32)):1
  const weights=states.map(([,d])=>Math.exp(-d/85)+.006)
  const data={home,local,states,weights}
  if(cache.size>256)cache.clear()
  cache.set(key,data)
  return data
}
const palettes=[['#e4eef2','#184868'],['#faf4d9','#242f50'],['#f3f7eb','#18394f']]
export function plateFor(world,car){
  const {home,local,states,weights}=regionMix(world,car.home)
  const key=world.id+'|'+car.id+'|'+Math.round(car.home.x)+'|'+Math.round(car.home.z)
  let state=home
  if(world.id==='country')state='Anytown USA'
  else if(!car.owned&&hash(key+'origin')/4294967296>=local){
    let r=hash(key+'guest')/4294967296*weights.reduce((sum,x)=>sum+x,0)
    for(let i=0;i<weights.length;i++)if((r-=weights[i])<=0){state=states[i][0];break}
  }
  const letters='ABCDEFGHJKLMNPRSTUVWXYZ'
  let n=hash(key+'serial'),code=''
  for(let i=0;i<3;i++){code+=letters[n%letters.length];n=Math.floor(n/letters.length)}
  const number=code+' '+String(n%1000).padStart(3,'0')
  const [bg,ink]=state==='Florida'?['#fffef1','#146537']:state==='New York'?['#ffd45e','#1b3152']:palettes[hash(state)%3]
  return {state,number,bg,ink}
}
export const rearOnly=new Set(['Alabama','Arizona','Arkansas','Delaware','Florida','Georgia','Indiana','Kansas','Kentucky','Louisiana',
  'Michigan','Mississippi','New Mexico','North Carolina','Ohio','Oklahoma','Pennsylvania','South Carolina','Tennessee','West Virginia'])
export function plateUV(book,plate){
  const {number,state,ink,bg}=plate
  return book.tile('plate:'+state+number,120,52,(c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    c.textAlign='center';c.fillStyle=ink
    c.font='bold 13px sans-serif';c.fillText(state.toUpperCase(),60,15,106)
    if(state==='Florida'){
      c.fillStyle='#f6972c';c.beginPath();c.arc(60,32,6,0,7);c.fill()
      c.fillStyle=ink;c.fillRect(58,23,6,3)
    }
    c.font='bold 27px monospace'
    c.fillText(number.slice(0,3),30,43,46);c.fillText(number.slice(4),90,43,46)
  })
}
