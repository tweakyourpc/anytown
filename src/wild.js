// What grows and what lies bare in open country. The map tiles say where there is forest,
// rock, sand or grass; the latitude, the height and a few regions say what kind.
import {clamp,random} from './math.js'
import {K} from './mesh.js'
import {marsh,shoreOf} from './marsh.js'
import {climate,groundColor} from './vegetation.js'

export const covers={wood:1,forest:1,rock:2,sand:3,grass:4,wetland:5,ice:6,farmland:7,scrub:8}
export const coverOf=t=>covers[t.subclass]||covers[t.class]||0
export function coverAt(map,x,z){
  if(!map)return 0
  const i=Math.round((x-map.x0)/map.cell),j=Math.round((z-map.z0)/map.cell)
  return i<0||j<0||i>=map.w||j>=map.h?0:map.data[j*map.w+i]
}
const within=(w,s,n,west,east)=>w.lat>s&&w.lat<n&&w.lon>west&&w.lon<east
const hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
const palette=(o)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,Array.isArray(v)?v.map(hex):hex(v)]))
// Colours of the ground by region, first match wins. `bands`: the layers of a cliff, one
// after another every `step` metres of height. `dry` ground shows between its plants.
const lands=[
  {name:'canyon',layers:.8,where:w=>within(w,35,39.6,-114.3,-107.3)||within(w,34.6,35.4,-110.2,-109.4),step:21,dry:.8,
    ...palette({soil:'#b08a66',rock:'#b77a58',grass:'#8f8a5e',bands:['#c9a07a','#b5694a','#a85a3f','#d2ab86','#9d5540','#c4825e','#ba7350']})},
  {name:'badlands',layers:1,where:w=>within(w,43.3,44.1,-103,-101)||within(w,46.7,47.8,-104,-103),step:5,dry:.7,
    ...palette({soil:'#a59d73',rock:'#cdbfa8',grass:'#9a9a66',bands:['#ded3be','#c9a795','#d8cbb4','#bfae9b','#d6b8a3']})},
  {name:'gypsum',layers:0.2,where:w=>within(w,32.6,33,-106.5,-106),step:40,dry:1,...palette({soil:'#efece3',rock:'#e6e1d4',sand:'#f6f4ee',grass:'#b9b795',bands:['#e6e1d4']})},
  {name:'desert',layers:0.6,where:w=>within(w,31,37.6,-119,-113.9)||within(w,31,34.5,-114.5,-108.5)||within(w,28.8,32.5,-107,-102),step:34,dry:.85,
    ...palette({soil:'#b49c7a',rock:'#a08a72',grass:'#9b9468',bands:['#a08a72','#b39a7c','#8d7965','#a99073']})},
  {name:'lava',layers:0.4,where:w=>within(w,18.5,22.5,-161,-154),step:60,dry:.1,...palette({soil:'#5f5a45',rock:'#3a3634',grass:'#6b8148',sand:'#8d8069',bands:['#3a3634','#45403c']})},
  {name:'mountain',layers:.16,where:w=>within(w,37,49.5,-125,-104)||within(w,51,72,-170,-129),step:70,dry:.12,
    ...palette({soil:'#7d7d58',rock:'#96928a',grass:'#7f8a55',bands:['#96928a','#a09b91','#8a877f','#9b958a']})},
  {name:'green',layers:0.35,where:()=>true,step:60,dry:0,...palette({soil:'#76804f',rock:'#8f8b80',grass:'#7b8b50',bands:['#8f8b80','#98938a']})}
]
export const landOf=world=>lands.find(l=>l.where(world))
const shared=palette({wood:'#435034',sand:'#cbb78c',wetland:'#6c7a4c',ice:'#e8eef2',farmland:'#8f8c58',scrub:'#84865a'})
const wave=(x,z)=>Math.sin(x*.043+1.7*Math.sin(z*.031))+Math.sin(z*.057+1.3*Math.sin(x*.023))
// The colour of open ground at a point: x, z and height in the world, `up` how level it is.
export function painter(world,map=world.cover){
  const land=landOf(world),datum=world.land?.datum||0,near=world.cover,far=near?(near.w-1)*near.cell:0,mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
  const desert=climate(world).zone==='desert'
  const turf=hex(groundColor(world)),soil=land.dry>.5&&!desert?land.soil:turf
  return (x,z,y,up)=>{
    const c=coverAt(near&&x>near.x0&&x<near.x0+far&&z>near.z0&&z<near.z0+far?near:map,x,z),n=wave(x,z)*.25,steep=clamp(((land.dry>.5?.95:.88)-up)*5)
    let base=c===1?(land.dry>.5&&y+datum<2250?mix(shared.wood,land.soil,.6):shared.wood):c===3?land.sand||shared.sand:c===4?(desert?mix(turf,land.grass,.42):turf):c===5?shared.wetland:c===6?shared.ice:c===7?shared.farmland:c===8?mix(shared.scrub,soil,land.dry):soil
    const at=(y+datum)/land.step+n*.35,band=Math.floor(at),k=land.bands.length,stone=mix(land.bands[(band%k+k)%k],land.rock,.45)
    const bare=c===6?steep*.5:c===2?Math.max(.55+.3*n,steep):steep
    base=mix(base,stone,bare)
    const shade=1+n*.13
    const grass=(c===0||c===4)&&!desert&&land.dry<.5
    return [...base.map(v=>clamp(v*shade,0,255)),bare>.5?K.stone:grass?K.grass:K.dirt]
  }
}

// What stands at a spot: a kind for woods.js, its height, or nothing.
const tall=/redwood|sequoia|muir woods/i
export function flora(world,shore=shoreOf(world)){
  const {zone}=climate(world)
  const land=landOf(world),datum=world.land?.datum||0,{lat,lon}=world,name=world.park||world.name||''
  const giant=tall.test(name)&&lon< -118,west=lon< -104&&lon> -170&&lat>30,desert=land.name==='desert',canyon=land.name==='canyon'
  const sonora=within(world,31,34,-114.5,-109.5),mojave=within(world,33.6,37.4,-118.5,-113)
  const tropic=Math.abs(lat)<26.5
  const cone=h=>lat>58?.95:west?.96:lon< -52&&lon> -104?h>1150?.75:lat>46?.55:lat>43.5?.35:.14:Math.abs(lat)>56||h>1000&&Math.abs(lat)>35?.85:.28
  // cover, ground height, three dice: trees come first in forest, single plants elsewhere.
  return (cover,y,a,b,c,x=0,z=0)=>{
    if(cover===5)return marsh(zone,x,z,shore(x,z,y),lat<29,a,b,c)
    const h=y+datum
    if(cover===6||cover===7||cover===3&&a>.12)return null
    if(cover===1){
      if(canyon&&h<2250||desert&&h<1900)return a<.62?{kind:'juniper',size:2.6+3.2*b}:null
      if(a>.92)return null
      if(giant)return b<.4?{kind:'giant',size:46+34*c}:b<.7?{kind:'fir',size:14+16*c}:{kind:'bush',size:1+c}
      if(tropic)return b<.3?{kind:'palm',size:7+6*c}:{kind:'broad',size:6+6*c}
      if(b<cone(h))return {kind:'fir',size:(west&&lat>45&&h<1500?20:west&&h<2700?15:9)*(.55+.75*c)}
      return {kind:'broad',size:9+9*c}
    }
    if(sonora&&h<1350&&cover!==2)return a<.05?{kind:'saguaro',size:3.4+5*b}:a<.34?{kind:'bush',size:.8+1.1*b}:null
    if(mojave&&h>750&&h<1900&&cover!==2)return a<.045?{kind:'joshua',size:3+4*b}:a<.3?{kind:'bush',size:.5+.7*b}:null
    if(land.dry>.5){const most=h<60?.03:cover===2?.06:.3;return a<most?canyon&&b<.16&&h>1200?{kind:'juniper',size:2.2+2.6*c}:{kind:'bush',size:.45+.75*c}:null}
    if(cover===8)return a<.42?{kind:b<.12?'broad':'bush',size:b<.12?4+3*c:.8+1.3*c}:null
    if(cover===2)return a<.05?{kind:west?'fir':'bush',size:west?4+5*c:1+c}:null
    // The map is silent here: a few trees where trees would grow by themselves.
    if(cover===0&&world.park)return a<.05?{kind:b<cone(h)?'fir':'broad',size:6+8*c}:a<.12?{kind:'bush',size:.8+c}:null
    return null
  }
}

// Plants of one square of ground, always the same ones.
export const patch=34
export function sow(world,i,j,grow,blocked){
  const out=[],r=random((world.park||'wild')+Math.round(world.lat*50)+':'+i+','+j),n=5,s=patch/n
  for(let k=0;k<n*n;k++){
    const x=i*patch+(k%n+.12+.76*r())*s,z=j*patch+(Math.floor(k/n)+.12+.76*r())*s,a=r(),b=r(),c=r(),yaw=r()*6.283
    const cover=coverAt(world.cover,x,z)
    if(!cover&&!world.park&&!world.wild)continue
    const y=world.relief?.(x,z)||0,plant=grow(cover,y,a,b,c,x,z)
    if(!plant||blocked({x,z},plant))continue
    // Nothing but a stray bush holds on to a cliff.
    const e=3,fall=world.relief&&Math.hypot(world.relief(x+e,z)-world.relief(x-e,z),world.relief(x,z+e)-world.relief(x,z-e))/(2*e)
    if(fall>1.5||fall>.95&&plant.kind!=='fir'&&plant.kind!=='bush')continue
    out.push({x,y,z,yaw,...plant,tone:k%2})
  }
  return out
}
