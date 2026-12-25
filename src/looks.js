// Living looks: palette strips for the water shader, after the time-of-day
// palettes of color cycling (Mark Ferrari, Joseph Huckaby's canvascycle).
// One 256×8 strip, rebuilt when the light changes. Rows:
//   0 falling sheet   1 foam      2 pool grade (×2)   3 lake body
//   4 spray           5 pool colour from a photo (alpha = strength)
// The defaults reproduce the shader's original ramps; the grading on top
// is continuous in sun height, cloud and cold. A photo look (Living-Photo.html,
// "Save look for the game") replaces the daytime colours of a site.
import {DataTexture,LinearFilter,ClampToEdgeWrapping,Vector4} from 'three'

const W=256,ROWS=8
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const scale=(a,k)=>a.map((v,i)=>v*(Array.isArray(k)?k[i]:k))
const luma=c=>c[0]*.3+c[1]*.59+c[2]*.11
const three=(x,a,b,c)=>mix(mix(a,b,smooth(0,.66,x)),c,smooth(.59,1,x))
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)
// Piecewise-linear ramp through evenly spaced stops.
function through(stops,x){
  const f=x*(stops.length-1),i=Math.min(stops.length-2,Math.floor(f))
  return mix(stops[i],stops[i+1],f-i)
}
// A photo ramp, normalised so its brightest stop matches the game's brightest
// water: it keeps the place's hue and contrast but leaves lighting to the sun.
function photoStops(list,target){
  const stops=list.map(hex),top=Math.max(...stops.map(luma),.05)
  return stops.map(c=>scale(c,target/top))
}

export function lookMotion(world){
  const m=Array.from({length:6},()=>new Vector4(1,0,32,.6))
  // Surge water rocks back and forth instead of marching.
  if(world.water?.sea)m[2].set(.8,2,24,.5)
  const look=world.look?.motion||{}
  for(const [row,key] of [[0,'fall'],[2,'still'],[1,'foam']])if(look[key]){
    const v=look[key];m[row].set(v.rate??m[row].x,{forward:0,reverse:1,pingpong:2}[v.mode]??m[row].y,v.steps??m[row].z,v.blend??m[row].w)
  }
  return m
}

export class Looks{
  constructor(){
    this.data=new Uint8Array(W*ROWS*4)
    this.texture=new DataTexture(this.data,W,ROWS)
    this.texture.magFilter=this.texture.minFilter=LinearFilter
    this.texture.wrapS=this.texture.wrapT=ClampToEdgeWrapping
    this.key=''
  }
  // env: day 0..1, evening (golden) 0..1, dusk 0..1, cloud 0..1, chill 0..1
  update(env,look){
    const key=[env.day,env.evening,env.dusk,env.cloud,env.chill].map(v=>Math.round(v*40)).join()+(look?.id||'')
    if(key===this.key)return
    this.key=key
    const pearl=mix([.78,.94,.99],[1,.85,.64],env.evening*.49)
    const dark=[.047,.235,.288],blue=[.142,.52,.575]
    const strength=look?.strength??.75,rows=look?.rows||{}
    const fallPhoto=rows.fall&&photoStops(rows.fall,luma(pearl))
    const stillPhoto=rows.still&&photoStops(rows.still,luma(blue)*1.1)
    const blueHour=env.dusk*(1-env.day),night=1-Math.max(env.day,env.dusk)
    const grade=c=>{
      c=mix(c,scale(c,[1.12,.96,.8]),env.evening*.35)
      c=mix(c,scale(c,[.72,.82,1.22]),blueHour*.5)
      c=mix(c,scale(c,[.6,.7,.95]),night*.5)
      const g=luma(c);c=mix(c,[g*.95,g,g*1.03],env.cloud*.45)
      return mix(c,scale(c,[.9,1,1.1]),env.chill*.3)
    }
    const rowAt=[
      x=>{const base=three(x,dark,[.29,.644,.683],pearl);return fallPhoto?mix(base,through(fallPhoto,x),strength):base},
      x=>mix([.35,.64,.66],pearl,smooth(.12,.7,x)),
      ()=>scale(grade([1,1,1]),.5),
      x=>three(x,scale(dark,.53),dark,scale(blue,.76)),
      ()=>[.84,.88,.92],
      x=>stillPhoto?through(stillPhoto,x):[0,0,0]
    ]
    const d=this.data
    for(let r=0;r<ROWS;r++)for(let i=0;i<W;i++){
      const x=i/(W-1),k=(r*W+i)*4
      let c=rowAt[r]?rowAt[r](x):[0,0,0]
      if(r!==2&&r!==5)c=grade(c)
      if(r===5)c=grade(c)
      for(let j=0;j<3;j++)d[k+j]=Math.round(Math.min(1,Math.max(0,c[j]))*255)
      d[k+3]=r===5&&stillPhoto?Math.round(strength*255):255
    }
    this.texture.needsUpdate=true
  }
}
