// The astronomy from src/real_sky.c in east, up, south coordinates.
// The J2000 catalog and Schlyter lunar model use the Vertex City convention.
import {DEG, mod, clamp} from './math.js'
const {sin,cos,tan,asin,atan2,hypot,sqrt}=Math
const sinD = d=>sin(d*DEG)
const catalog = [
  [18.6156,38.78,.03,'Vega'],[2.5297,89.26,1.97,'Polaris'],[5.2423,-8.20,.18,'Rigel'],[5.9195,7.41,.50,'Betelgeuse'],
  [6.7525,-16.72,-1.46,'Sirius'],[14.2610,19.18,.05,'Arcturus'],[6.3992,-52.70,-.72,'Canopus'],[19.8463,8.87,.77,'Altair'],
  [7.6550,5.22,.34,'Aldebaran'],[4.5987,16.51,.85,'Capella'],[12.4433,-63.10,1.25],[13.4200,-11.16,.98,'Spica'],
  [5.2782,45.998,.08,'Capella'],[16.4901,-26.43,1.06,'Antares'],[7.7553,28.03,1.14,'Pollux'],[7.5766,31.888,1.58,'Castor'],
  [20.6905,45.28,1.25,'Deneb'],[10.1395,11.967,1.40,'Regulus'],[22.9608,-29.62,1.16,'Fomalhaut'],[1.6285,-57.24,.45,'Achernar'],
  [14.6600,-60.83,-.01],[5.4189,6.35,1.64,'Bellatrix'],[5.6036,-1.20,1.69,'Alnitak'],[5.6793,-1.943,1.77,'Alnilam'],
  [5.5334,-.299,2.25,'Mintaka'],[11.0621,61.751,1.79,'Dubhe'],[13.7923,49.313,1.86,'Alkaid'],[12.9005,55.960,1.77,'Alioth'],
  [13.3987,54.925,2.04,'Mizar'],[3.1361,40.956,2.12],[3.4054,49.861,1.79,'Mirfak'],[.1398,29.091,2.06],
  [2.1195,23.462,2.00,'Hamal'],[11.8177,14.572,2.14,'Denebola'],[9.4598,-8.659,1.98,'Alphard'],[13.0362,10.959,2.83],
]

function direction(alt,az){
  return [cos(alt)*sin(az),sin(alt),-cos(alt)*cos(az)]
}
function position(jd,lat,lon,ra,dec,parallax=0){
  const h=(mod(280.46061837+360.98564736629*(jd-2451545),360)+lon)*DEG-ra
  const phi=lat*DEG
  let alt=asin(clamp(sin(dec)*sin(phi)+cos(dec)*cos(phi)*cos(h),-1,1))
  const az=atan2(-sin(h),tan(dec)*cos(phi)-sin(phi)*cos(h))
  alt-=parallax*cos(alt)
  return {alt:alt/DEG,az:mod(az/DEG,360),dir:direction(alt,az)}
}
// Where a star stands, as a direction. Right ascension in hours, declination in degrees.
export const starAt=(ms,lat,lon,ra,dec)=>position(julian(ms),lat,lon,ra*15*DEG,dec*DEG).dir
export const julian = ms=>ms/86400000+2440587.5

export function sunAt(ms,lat,lon){
  const jd=julian(ms), n=jd-2451545
  const m=mod(357.528+.9856003*n,360)*DEG
  const e=(280.46+.9856474*n+1.915*sin(m)+.02*sin(2*m))*DEG
  const ob=(23.439-.0000004*n)*DEG
  return position(jd,lat,lon,atan2(cos(ob)*sin(e),cos(e)),asin(sin(ob)*sin(e)))
}

function anomaly(mean,e){
  let E=mean*DEG
  for(let i=0;i<8;i++) E-=(E-e*sin(E)-mean*DEG)/(1-e*cos(E))
  return atan2(sqrt(1-e*e)*sin(E),cos(E)-e)
}

export function moonAt(ms,lat,lon){
  const jd=julian(ms), d=jd-2451543.5
  const N=mod(125.1228-.0529538083*d,360), w=mod(318.0634+.1643573223*d,360)
  const M=mod(115.3654+13.0649929509*d,360), e=.0549
  const a=anomaly(M,e), v=a+w*DEG, ci=cos(5.1454*DEG)
  let r=60.2666*(1-e*e)/(1+e*cos(a))
  const x=r*(cos(N*DEG)*cos(v)-sin(N*DEG)*sin(v)*ci)
  const y=r*(sin(N*DEG)*cos(v)+cos(N*DEG)*sin(v)*ci)
  let lambda=atan2(y,x)/DEG, beta=atan2(r*sin(v)*sinD(5.1454),hypot(x,y))/DEG
  const S=mod(356.047+.9856002585*d,360), ws=mod(282.9404+.0000470935*d,360)
  const sun=anomaly(S,.016709-.000000001151*d)/DEG+ws
  const L=N+w+M,D=L-ws-S,F=L-N
  lambda+=-1.274*sinD(M-2*D)+.658*sinD(2*D)-.186*sinD(S)-.059*sinD(2*M-2*D)
    -.057*sinD(M-2*D+S)+.053*sinD(M+2*D)+.046*sinD(2*D-S)+.041*sinD(M-S)
    -.035*sinD(D)-.031*sinD(M+S)-.015*sinD(2*F-2*D)+.011*sinD(M-4*D)
  beta+=-.173*sinD(F-2*D)-.055*sinD(M-F-2*D)-.046*sinD(M+F-2*D)
    +.033*sinD(F+2*D)+.017*sinD(2*M+F)
  r-=.58*cos((M-2*D)*DEG)+.46*cos(2*D*DEG)
  const ob=(23.4393-.0000003563*d)*DEG
  const xx=cos(beta*DEG)*cos(lambda*DEG), yy=cos(beta*DEG)*sinD(lambda), zz=sinD(beta)
  const ye=yy*cos(ob)-zz*sin(ob), ze=yy*sin(ob)+zz*cos(ob)
  return {...position(jd,lat,lon,atan2(ye,xx),atan2(ze,hypot(xx,ye)),asin(1/r)),
    phase:(1-cos((lambda-sun)*DEG)*cos(beta*DEG))/2}
}

export function skyAt(ms,lat,lon){
  const sun=sunAt(ms,lat,lon), moon=moonAt(ms,lat,lon)
  const stars=catalog.map(([ra,dec,mag,name])=>[
    ...position(julian(ms),lat,lon,ra*15*DEG,dec*DEG).dir,10**(-.25*mag),name||''])
  return {sun,moon,stars,day:clamp((sun.alt+12)/18)}
}

// Telescope lookup: nearest sun/moon/catalogued star within a small angle of a view direction.
export function identifySky(lighting,dir){
  const dot=(a,b)=>clamp(a[0]*b[0]+a[1]*b[1]+a[2]*b[2],-1,1)
  const angle=a=>Math.acos(dot(a,dir))
  let best=null
  const consider=(kind,name,p,detail,limit)=>{
    const d=angle(p)
    if(d<limit&&(!best||d<best.angle))best={kind,name,detail,angle:d}
  }
  if(lighting.sun)consider('Sun','The Sun',lighting.sun.dir,`Altitude ${(lighting.sun.alt/DEG).toFixed(1)}°`,.055)
  if(lighting.moon)consider('Moon','The Moon',lighting.moon.dir,`Illumination ${Math.round(lighting.moon.phase*100)}%`,.04)
  for(const s of lighting.stars||[]){
    if(!(s[1]>.01))continue
    const mag=-4*Math.log10(Math.max(.001,s[3]))
    consider('Star',s[4]||'Bright star',s,`Magnitude ~${mag.toFixed(1)}`,.03)
  }
  return best
}

// Prefer the district time zone. A raw coordinate without a time zone uses local solar time.
export function utcOffset(ms,world){
  if(world.zone){
    try{
      const parts=new Intl.DateTimeFormat('en-US',{timeZone:world.zone,minute:'2-digit',hour:'2-digit',
        hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(ms)
      const t=Object.fromEntries(parts.map(p=>[p.type,Number(p.value)]))
      return Date.UTC(t.year,t.month-1,t.day,t.hour,t.minute) - Math.floor(ms/60000)*60000
    }catch{ /* Unknown time zone in an imported district. */ }
  }
  return Math.round(world.lon/15)*3600000
}

export function atHour(ms,world,hour) {
  const offset=utcOffset(ms,world)
  const local=ms+offset
  const target=local-mod(local,86400000)+hour*3600000
  return target-utcOffset(target-offset,world)
}

export function twilight(ms,world,dawn=false){
  const noon=atHour(ms,world,12)
  let best=noon, score=Infinity
  for(let n=0;n<=144;n++){
    const t=noon+(dawn?-1:1)*n*300000
    const delta=Math.abs(sunAt(t,world.lat,world.lon).alt+3)
    if(delta<score){score=delta;best=t}
  }
  return best
}

// The moment on this date when the sun stands a little above the horizon.
export function lowSun(ms,world,dawn=false,height=3.6){
  const noon=atHour(ms,world,12)
  let best=noon,score=Infinity
  for(let n=0;n<=360;n++){
    const t=noon+(dawn?-1:1)*n*120000,d=Math.abs(sunAt(t,world.lat,world.lon).alt-height)
    if(d<score){score=d;best=t}
  }
  return dawn?best-(score<1?480000:0):best
}

// Local wall seconds at the upper limb's apparent horizon. Bracket the
// crossings first, including days when the sun stays above or below it.
export function sunriseSunset(ms,world,offset=utcOffset(ms,world)){
  const midnight=ms-mod(ms+offset,86400000)
  const above=s=>sunAt(midnight+s*1000,world.lat,world.lon).alt>=-.833
  let light=above(0),rise=light?0:43200,set=light?86400:43200
  for(let end=3600;end<=86400;end+=3600){
    if(above(end)===light)continue
    let a=end-3600,b=end
    while(b-a>1){
      const mid=Math.floor((a+b)/2)
      if(above(mid)===light)a=mid
      else b=mid
    }
    if(light)set=b
    else rise=b
    light=!light
  }
  return {rise,set}
}
