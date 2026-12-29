// Colored lights under a bridge, by the day of the year. A plan has two or three colors, how they move, and how long one color runs along the bridge.
import {Color} from 'three'

const plans={
  newyear:['New Year','#ffd36b','#fff4dc','#4f7bff','run'],
  winter:['Winter bay','#3f7dff','#9fd8ff','#7a4dff','wave'],
  valentine:['Valentine','#ff2f6e','#ff8fb4','#ff1430','wave'],
  flag:['Red, white and blue','#ff2026','#f4f2ff','#2a50ff','band'],
  green:["St. Patrick's Day",'#12d65a','#e9ffd9','#06a53f','band'],
  spring:['Spring','#ff8ec6','#8df2c0','#b89bff','wave'],
  earth:['Earth Day','#1fd16b','#25a9ff','#0a7a4c','wave'],
  rainbow:['Rainbow','#ff2a2a','#2fe06a','#3a5cff','rainbow'],
  summer:['Gulf waves','#00c2d6','#1769ff','#35f0b0','wave'],
  pink:['Breast cancer awareness','#ff4fa0','#ffb1d6','#ff2f86','wave'],
  halloween:['Halloween','#ff7a12','#8a2bff','#ff5200','band'],
  autumn:['Autumn sunset','#ff8a1f','#ff3d55','#b24cff','wave'],
  christmas:['Christmas','#ff1f2a','#12c94f','#fff1d2','band'],
}
// The nth weekday of a month, as a day of that month: 0 is Sunday, n -1 is the last one.
const nth=(y,m,day,n)=>{
  if(n<0){const last=new Date(Date.UTC(y,m,0));return last.getUTCDate()-(last.getUTCDay()-day+7)%7}
  return 1+(day-new Date(Date.UTC(y,m-1,1)).getUTCDay()+7)%7+(n-1)*7
}
export function planFor(ms,offset=0){
  const d=new Date(ms+offset),y=d.getUTCFullYear(),m=d.getUTCMonth()+1,day=d.getUTCDate(),n=m*100+day,on=(a,b=a)=>n>=a&&n<=b
  const key=on(1231)||on(101)?'newyear':on(210,214)?'valentine':m===2&&day===nth(y,2,1,3)?'flag':on(315,317)?'green':on(420,422)?'earth':
    m===5&&day>=nth(y,5,1,-1)-2&&day<=nth(y,5,1,-1)||on(614)||on(701,705)||m===9&&day>=nth(y,9,1,1)-2&&day<=nth(y,9,1,1)||on(911)||on(1109,1111)?'flag':
    m===6?'rainbow':on(1001,1023)?'pink':on(1024,1031)?'halloween':on(1201,1227)?'christmas':m<3||m===12?'winter':m<6?'spring':m<9?'summer':'autumn'
  const [name,...rest]=plans[key]
  return {key,name,colors:rest.slice(0,3),move:rest[3]}
}
const moves={wave:[0,.035,.18],run:[0,.16,.5],band:[1,.012,.42],rainbow:[2,.02,.12]}
export const glowUniforms=()=>({glowA:new Color(),glowB:new Color(),glowC:new Color(),glowPlan:[0,0,0]})
let shown=''
// Hands the colors of the day to the picture. Only when the day changes.
export function setGlow(uniforms,ms,offset){
  const plan=planFor(ms,offset),id=plan.key
  if(uniforms.glowPlan.value.id===id)return shown
  // Pure light colors, without the correction for painted surfaces.
  ;['glowA','glowB','glowC'].forEach((k,i)=>uniforms[k].value.setStyle(plan.colors[i],''))
  const v=[...moves[plan.move]];v.id=id;uniforms.glowPlan.value=v
  return shown=plan.name
}
// The color at a place along the bridge, in units of 100 m.
export const glowParts=`uniform vec3 glowA,glowB,glowC;uniform float glowPlan[3];
vec3 bridgeGlow(float along){
  float t=along*glowPlan[2]-time*glowPlan[1];
  if(glowPlan[0]>1.5){vec3 h=clamp(abs(fract(t+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.);return mix(h,h*h*(3.-2.*h),.6);}
  float f=fract(t)*3.;
  if(glowPlan[0]>.5)return f<1.?mix(glowC,glowA,smoothstep(0.,.12,f)):f<2.?mix(glowA,glowB,smoothstep(0.,.12,f-1.)):mix(glowB,glowC,smoothstep(0.,.12,f-2.));
  return f<1.?mix(glowA,glowB,smoothstep(0.,1.,f)):f<2.?mix(glowB,glowC,smoothstep(0.,1.,f-1.)):mix(glowC,glowA,smoothstep(0.,1.,f-2.));
}
`
