// Sun, moon and planets, exact enough for eclipses: the moon to about ten seconds of arc, the planets to a few minutes.
// The moon is the main part of the ELP-2000/82 series as Jean Meeus gives it, the planets are Paul Schlyter's elements.
import {DEG,clamp,mod} from './math.js'
const {sin,cos,atan2,hypot,sqrt,asin,acos,PI}=Math

// D, M, M', F, then longitude in millionths of a degree and distance in metres.
const series=[
  [0,0,1,0,6288774,-20905355],[2,0,-1,0,1274027,-3699111],[2,0,0,0,658314,-2955968],[0,0,2,0,213618,-569925],
  [0,1,0,0,-185116,48888],[0,0,0,2,-114332,-3149],[2,0,-2,0,58793,246158],[2,-1,-1,0,57066,-152138],
  [2,0,1,0,53322,-170733],[2,-1,0,0,45758,-204586],[0,1,-1,0,-40923,-129620],[1,0,0,0,-34720,108743],
  [0,1,1,0,-30383,104755],[2,0,0,-2,15327,10321],[0,0,1,2,-12528,0],[0,0,1,-2,10980,79661],
  [4,0,-1,0,10675,-34782],[0,0,3,0,10034,-23210],[4,0,-2,0,8548,-21636],[2,1,-1,0,-7888,24208],
  [2,1,0,0,-6766,30824],[1,0,-1,0,-5163,-8379],[1,1,0,0,4987,-16675],[2,-1,1,0,4036,-12831],
  [2,0,2,0,3994,-10445],[4,0,0,0,3861,-11650],[2,0,-3,0,3665,14403],[0,1,-2,0,-2689,-7003],
  [2,0,-1,2,-2602,0],[2,-1,-2,0,2390,10056],[1,0,1,0,-2348,6322],[2,-2,0,0,2236,-9884],
  [0,1,2,0,-2120,5751],[0,2,0,0,-2069,0],[2,-2,-1,0,2048,-4950],[2,0,1,-2,-1773,4130],
  [2,0,0,2,-1595,0],[4,-1,-1,0,1215,-3958],[0,0,2,2,-1110,0]
]
const height=[
  [0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],[2,0,-1,-1,46271],
  [2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],
  [2,0,1,1,4200],[2,1,0,-1,-3359],[2,-1,-1,1,2463],[2,-1,0,1,2211],[2,-1,-1,-1,2065],[0,1,-1,-1,-1870],
  [4,0,-1,-1,1828],[0,1,0,1,-1794],[0,0,0,3,-1749],[0,1,-1,1,-1565],[1,0,0,1,-1491],[0,1,1,1,-1475],
  [0,1,1,-1,-1410],[0,1,0,-1,-1344],[1,0,0,-1,-1335],[0,0,3,1,1107],[4,0,0,-1,1021]
]
// The Earth turns unevenly: seconds between its clock and the even one of the planets.
const drift=[[1800,14],[1850,7],[1900,-3],[1920,21],[1950,29],[1970,40],[1980,50.5],[1990,57],[2000,64],[2010,66],[2020,69.4],[2050,75],[2100,95]]
function slip(ms){
  const y=1970+ms/31556952000,k=drift.findIndex(d=>d[0]>y)
  if(k<1)return drift.at(k?-1:0)[1]
  const [a,b]=[drift[k-1],drift[k]];return a[1]+(b[1]-a[1])*(y-a[0])/(b[0]-a[0])
}
const century=ms=>((ms+slip(ms)*1000)/86400000+2440587.5-2451545)/36525
const tilt=T=>(23.43929-.0130042*T)*DEG

// Ecliptic longitude and latitude in radians and the distance: the sun's in units of its mean distance, the moon's in radii of the Earth.
export function sunPlace(ms){
  const T=century(ms),M=(357.52911+35999.05029*T)*DEG,e=.016708634-.000042037*T
  const C=(1.914602-.004817*T)*sin(M)+(.019993-.000101*T)*sin(2*M)+.000289*sin(3*M)
  return {lon:mod(280.46646+36000.76983*T+.0003032*T*T+C-.00569,360)*DEG,lat:0,r:1.000001018*(1-e*e)/(1+e*cos(M+C*DEG))}
}
export function moonPlace(ms){
  const T=century(ms),L=218.3164477+481267.88123421*T-.0015786*T*T,D=297.8501921+445267.1114034*T-.0018819*T*T
  const M=357.5291092+35999.0502909*T-.0001536*T*T,N=134.9633964+477198.8675055*T+.0087414*T*T,F=93.272095+483202.0175233*T-.0036539*T*T
  const E=1-.002516*T
  let l=3958*sin((119.75+131.849*T)*DEG)+1962*sin((L-F)*DEG)+318*sin((53.09+479264.29*T)*DEG),r=385000560,b=-2235*sin(L*DEG)+382*sin((313.45+481266.484*T)*DEG)+127*sin((L-N)*DEG)-115*sin((L+N)*DEG)
  for(const [d,m,n,f,a,c] of series){const t=(d*D+m*M+n*N+f*F)*DEG,k=m?E**Math.abs(m):1;l+=a*k*sin(t);r+=c*k*cos(t)}
  for(const [d,m,n,f,a] of height)b+=a*(m?E**Math.abs(m):1)*sin((d*D+m*M+n*N+f*F)*DEG)
  return {lon:mod(L+l/1e6,360)*DEG,lat:b/1e6*DEG,r:r/6378137}
}
// Right ascension and declination in radians.
export function equatorial({lon,lat},ms){
  const e=tilt(century(ms)),x=cos(lat)*cos(lon),y=cos(lat)*sin(lon)*cos(e)-sin(lat)*sin(e),z=cos(lat)*sin(lon)*sin(e)+sin(lat)*cos(e)
  return [atan2(y,x),atan2(z,hypot(x,y))]
}

// name, brightness, then node, inclination, perihelion, size, eccentricity and mean anomaly, those that move with their change a day
const planets=[
  ['Mercury',0,48.3313,3.24587e-5,7.0047,29.1241,1.01444e-5,.387098,.205635,168.6562,4.0923344368],
  ['Venus',-4.2,76.6799,2.4659e-5,3.3946,54.891,1.38374e-5,.72333,.006773,48.0052,1.6021302244],
  ['Mars',0,49.5574,2.11081e-5,1.8497,286.5016,2.92961e-5,1.523688,.093405,18.6021,.5240207766],
  ['Jupiter',-2.3,100.4542,2.76854e-5,1.303,273.8777,1.64505e-5,5.20256,.048498,19.895,.0830853001],
  ['Saturn',.5,113.6634,2.3898e-5,2.4886,339.3939,2.97661e-5,9.55475,.055546,316.967,.0334442282]
]
export function planetPlaces(ms){
  const d=century(ms)*36525+1.5,sun=sunPlace(ms),J=19.895+.0830853001*d,S=316.967+.0334442282*d,s=v=>sin(v*DEG)
  return planets.map(([name,mag,N0,N1,i0,w0,w1,a,e,M0,M1])=>{
    const N=(N0+N1*d)*DEG,i=i0*DEG,w=(w0+w1*d)*DEG,M=mod(M0+M1*d,360)*DEG
    let E=M;for(let k=0;k<8;k++)E-=(E-e*sin(E)-M)/(1-e*cos(E))
    const v=atan2(sqrt(1-e*e)*sin(E),cos(E)-e)+w,r=a*(1-e*cos(E))
    let lon=atan2(sin(N)*cos(v)+cos(N)*sin(v)*cos(i),cos(N)*cos(v)-sin(N)*sin(v)*cos(i))
    const lat=asin(sin(v)*sin(i))
    // Jupiter and Saturn pull at each other.
    if(name==='Jupiter')lon+=(-.332*s(2*J-5*S-67.6)-.056*s(2*J-2*S+21)+.042*s(3*J-5*S+21)-.036*s(J-2*S)+.022*s(J-S+90)+.023*s(2*J-3*S+52)-.016*s(J-5*S-69))*DEG
    if(name==='Saturn')lon+=(.812*s(2*J-5*S-67.6)-.229*s(2*J-4*S+88)+.119*s(J-2*S-3)+.046*s(2*J-6*S-69)+.014*s(J-3*S+32))*DEG
    const x=r*cos(lat)*cos(lon)+sun.r*cos(sun.lon),y=r*cos(lat)*sin(lon)+sun.r*sin(sun.lon),z=r*sin(lat),far=hypot(x,y,z)
    // Mars grows forty times brighter when it is near.
    return {name,mag:name==='Mars'?-1.5+5*Math.log10(r*far):mag,lon:atan2(y,x),lat:atan2(z,hypot(x,y))}
  })
}

const angle=(a,b)=>2*asin(Math.min(1,hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/2))
// How much of the sun's face is covered, as a share of its area. All angles in the same unit.
function covered(d,sun,moon){
  if(d>=sun+moon)return 0
  if(d<=Math.abs(sun-moon))return moon>=sun?1:(moon/sun)**2
  const a=acos(clamp((d*d+sun*sun-moon*moon)/(2*d*sun),-1,1)),b=acos(clamp((d*d+moon*moon-sun*sun)/(2*d*moon),-1,1))
  return clamp((sun*sun*(a-sin(2*a)/2)+moon*moon*(b-sin(2*b)/2))/(PI*sun*sun))
}
// The sun and the moon as they stand for somebody on the ground. `cover` is the share of the sun that is hidden.
export function solarEclipse(sun,moon){
  const apart=angle(sun.dir,moon.dir),ratio=moon.size/sun.size
  return {apart,ratio,cover:sun.alt>-1?covered(apart,sun.size,moon.size):0}
}
// The Earth's shadow at the moon, the same for everybody. `off`: from the middle of the moon to the middle of the shadow, in radii of the moon.
export function lunarEclipse(ms){
  const sun=sunPlace(ms),moon=moonPlace(ms),size=asin(.2725/moon.r),shade=1.01*(asin(1/moon.r)-.2666*DEG/sun.r+.00244*DEG)
  const x=mod((sun.lon+PI-moon.lon)*cos(moon.lat)+PI,2*PI)-PI,y=-moon.lat,d=hypot(x,y)
  return {off:[x/size,y/size],shade:shade/size,cover:covered(d,size,shade)}
}
