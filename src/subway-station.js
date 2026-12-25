import {K,lit,metal,surface} from './mesh.js'
import {rails,sign,stationGrit} from './metro-station.js'
import {flights,lip,mezzanine,platformY,foot,tread,rise,stairHalf,nearEdge,farEdge,platformHalf,
  tracks,underpass,platformCenter as center,benches,pylons} from './metro.js'
import {wellHalf} from './subway-entry.js'

// Inside a New York subway station, on the same measurements as the DC one so
// the walking and boarding rules hold: white tile, a mosaic band and name
// tablets in the station's colour, steel columns and a low ceiling.
// Material 50 is small wall tile; 51 takes the station's colour.
const tile=surface('#e6e3d8',50),accent=surface(0xffffff,51),paint=surface(0xffffff,51,1),floor=surface('#96938b',37)
const concrete=surface('#8d8a83',48),black='#141517',steel=metal('#a5a9ab'),dark=metal('#3b3e40'),tube=lit('#eefaf4',1.2)
const pi=Math.PI,half=pi/2,ceiling=4.1,narrowEnd=8.4,shaft=2.05

function handrail(f,x,d0,d1,y0,y1){
  f.tube([x,y0+.92,-d0],[x,y1+.92,-d1],.032,steel,8)
  for(const t of [.04,.5,.96])f.box(x*1.03,y0+(y1-y0)*t+.86,-d0-(d1-d0)*t,.1,.05,.05,dark)
}
export function drawSubwayWell(f,glass,atlas){
  let y=lip
  for(const [d,n] of flights){
    const upper=d<narrowEnd,w=(upper?wellHalf:stairHalf)*2,run=n*tread
    for(const s of [-1,1])handrail(f,s*(w/2-.09),d,d+run,y,y-rise*n)
    for(let i=0;i<n;i++){
      const z=-d-i*tread
      y-=rise
      f.box(0,y-.138,z-tread/2,w,.276,tread+.005,floor)
      f.box(0,y+.004,z-tread+.025,w-.06,.012,.05,surface('#d8b13a',K.inside))
      if(d+i*tread>underpass)f.box(0,(y+platformY)/2-.13,z-tread/2,w,y-platformY+.245,tread+.004,tile)
    }
    if(d===0||d===16){
      f.box(0,y-.114,-d-run-.6,w,.228,1.2,floor)
      if(d===16)f.box(0,(y+platformY)/2-.114,-(underpass+.28),w,y-platformY,.56,tile)
    }
  }
  const m=mezzanine,deep=lip-m+.3
  for(const s of [-1,1]){
    f.box(s*(wellHalf+.1),lip-.03-deep/2,-narrowEnd/2,.2,deep,narrowEnd,tile)
    f.box(s*(wellHalf-.004),m+1.5,-6.6,.01,.16,3.4,accent)
    f.box(s*(wellHalf+shaft)/2,m/2,-narrowEnd-.06,shaft-wellHalf,-m+.2,.12,tile)
    // Ticket hall
    f.box(s*(shaft+.1),(m-.1)/2,-(narrowEnd+16)/2,.2,-m+.1,16-narrowEnd,tile)
    f.box(s*(shaft-.006),m+2.35,-(narrowEnd+16)/2,.012,.24,16-narrowEnd,accent)
    f.box(s*(shaft-.006),m+.12,-(narrowEnd+16)/2,.012,.24,16-narrowEnd,accent)
    // Stair shaft down through the platform ceiling
    f.box(s*(shaft+.1),(platformY+ceiling-.5)/2,-(16+foot)/2-.1,.2,-.5-platformY-ceiling,foot-16+.4,tile)
    f.box(s*(shaft-.006),platformY+ceiling+.14,-(16+foot)/2,.012,.24,foot-16,accent)
  }
  f.box(0,m-.239,-12.2,4.3,.478,7.61,floor)
  f.box(0,-.247,-16.3,4.3,.444,19.4,concrete)
  f.box(0,(platformY+ceiling-.5)/2,-foot-.2,shaft*2+.4,-.5-platformY-ceiling,.2,tile)
  f.box(0,platformY+ceiling+.14,-foot-.095,shaft*2,.24,.012,accent)
  for(const z of [-7.6,-10.2,-12.8,-15.4,-18.4,-21.4,-24.2])for(const s of [-1,1])f.box(s*.62,-.5,z,.13,.06,1.5,tube)
  // Turnstiles, with the middle lane open
  for(const x of [-1.62,-.62,.62,1.62]){
    const q=f.at(x,m,-10.4)
    q.box(0,.46,0,.24,.92,1.25,steel);q.box(0,.95,0,.27,.07,1.3,dark)
    q.box(0,.99,.42,.15,.02,.22,lit(Math.abs(x)<1?'#5df09c':'#f2b13c',1.1))
  }
  for(const s of [-1,1])for(let k=0;k<3;k++){
    const a=k*pi*2/3+.5,hub=[s*1.44,m+.82,-10.4]
    f.tube(hub,[s*(1.44-.36*Math.abs(Math.cos(a))),m+.82+.4*Math.sin(a),-10.4+.3*Math.cos(a)],.022,steel,6)
  }
  // Ticket machines and a booth window
  for(const [i,z] of [-12.7,-13.6].entries()){
    const q=f.at(shaft-.2,m,z,-half)
    q.box(0,1.02,0,.78,2.04,.4,surface(i?'#2f63a8':'#c9b13a',37));q.box(0,1.4,.205,.5,.42,.02,lit('#8fd0ff',.9))
    q.box(0,.86,.21,.56,.2,.03,dark);q.box(0,1.86,.21,.7,.2,.02,black)
  }
  const booth=f.at(-shaft+.12,m,-13.2,half)
  booth.box(0,1.15,0,2.2,2.3,.22,dark);booth.box(0,1.5,.115,1.7,.82,.02,lit('#ffe9b8',.85));booth.box(0,2.12,.12,2,.24,.03,black)
  sign(f,atlas,'steps',0,m+3.06,-8.75,3.4,.6)
  sign(f.at(0,0,-8.86,pi),atlas,'exit',0,m+3.06,0,3.4,.6)
  sign(f,atlas,'hall1',0,m+3.07,-14.71,3.45,.7)
  sign(f.at(0,0,-14.82,pi),atlas,'exit',0,m+3.07,0,3.45,.7)
  sign(f,atlas,'entrance',0,platformY+ceiling+1.2,-foot-.03,3.6,.62)
  sign(f,atlas,'exitSmall',0,platformY+1.78,-underpass+.055,3.2,.44)
  for(const s of [-1,1]){
    const post=f.at(s*1.95,platformY,-foot+.35,pi)
    post.box(0,1.3,0,.1,2.6,.1,paint)
    atlas.panel(post.at(0,2.2,.06),'up',0,0,0,.16,.4)
  }
}

function column(f,atlas){
  for(const s of [-1,1])f.box(0,ceiling/2,s*.17,.36,ceiling,.045,paint)
  f.box(0,ceiling/2,0,.05,ceiling,.32,paint)
  f.box(0,.06,0,.52,.12,.5,surface('#77746d',37))
  for(const s of [-1,1])f.box(0,ceiling-.16,s*.05,.62,.3,.09,paint)
  for(const k of [0,1])atlas.panel(f.at(0,0,0,k*pi),'city',0,1.92,.196,.35,.084)
}
function woodBench(f){
  const wood=surface('#7a5636',45)
  f.box(0,.42,0,3.4,.07,.62,wood);f.box(0,.2,0,3.2,.4,.12,wood)
  for(let i=0;i<=5;i++)f.box(-1.66+i*.664,.53,0,.06,.2,.62,wood)
}
function track(side,atlas){
  const thickness=farEdge-nearEdge,edge=thickness/2,long=platformHalf*2,wall=-14.2
  rails(side,-edge-1.65,long,surface('#24221f',44))
  side.box(0,-1.2,-12.5,long,.5,3.6,surface('#3a352f',44))
  // Platform edge and warning strip
  side.box(0,-.16,-edge-.02,long,.32,.12,concrete)
  side.flat(0,.011,-edge+.36,long,.6,surface('#f2b92c',39))
  side.flat(0,.012,-edge+.7,long,.07,'#d9d6cb')
  // The wall across the tracks
  side.box(0,1.45,wall-.1,long,5.4,.2,tile)
  side.box(0,3.02,wall+.008,long,.5,.02,accent)
  for(const y of [2.73,3.31])side.box(0,y,wall+.012,long,.055,.02,surface('#cbbf9c',50))
  side.box(0,-.5,wall+.01,long,1,.02,surface('#5d5850',37))
  for(const x of [-30,-20,-10,0,10,20,30]){
    side.box(x,1.95,wall+.02,4.5,.78,.03,surface('#cbbf9c',50))
    atlas.panel(side,'tablet',x,1.95,wall+.04,4.2,.5,.1)
  }
  for(let x=-35;x<=35;x+=5)side.box(x,1.45,wall+.09,.3,5.4,.16,surface('#d3cfc2',50))
  for(const x of pylons)column(side.at(x,0,-edge+2.4),atlas)
  // Tubes over the platform edge, one of them dead
  for(let x=-36;x<=36;x+=4){
    side.box(x,ceiling-.1,-edge+1.35,2.6,.12,.2,dark)
    side.box(x,ceiling-.175,-edge+1.35,2.44,.05,.12,x===20?surface('#5b5d5a',48):tube)
    side.box(x,ceiling-.1,-2.1,2.4,.08,.14,tube)
  }
}
export function drawSubwayHall(f,glass,atlas){
  const g=f.at(0,platformY,0),long=platformHalf*2,thickness=farEdge-nearEdge,open=[16-.1,foot+.1]
  g.box(0,-.71,-center,long,1.4,thickness,concrete)
  g.flat(0,.001,-center,long,thickness,floor)
  // Ceiling around the stair opening, with cross beams
  const z0=-center+14.4,z1=-center-14.4,slab=(x,w,a,b)=>g.box(x,ceiling+.1,(a+b)/2,w,.2,Math.abs(a-b),concrete)
  for(const s of [-1,1])slab(s*(platformHalf+shaft)/2,platformHalf-shaft,z0,z1)
  slab(0,shaft*2,z0,-open[0]);slab(0,shaft*2,-open[1],z1)
  for(let x=-35;x<=35;x+=5)g.box(x,ceiling-.12,-center,.2,.24,28.6,surface('#b3b0a6',48))
  for(const s of tracks){
    const side=g.at(0,0,-center,s===1?0:pi)
    track(side,atlas)
    for(const x of [-24,-7,7,24]){
      const board=side.at(x,0,-thickness/2+1.95)
      for(const k of [-1,1])board.box(k*1.7,ceiling-.12,0,.04,.3,.04,dark)
      sign(board,atlas,'hall'+s,0,3.42,0,4.2,.84)
      sign(board.at(0,0,0,pi),atlas,'wall',0,3.42,0,4.2,.84)
    }
    for(const x of benches){
      const p=side.at(x,0,-1.45)
      p.box(0,1.3,0,1.8,2.5,.12,black)
      atlas.panel(p,x*s>0?'poster':'night',0,1.345,.07,1.62,2.3,.05)
      atlas.panel(p.at(0,0,0,pi),'network',0,1.4,.07,1.6,1.5)
      woodBench(p.at(0,0,-.77))
    }
  }
  for(const k of [-1,1]){
    const end=g.at(-k*platformHalf,0,-center,k*half)
    end.box(0,1.45,0,14.33,5.3,.28,tile)
    end.box(0,3.02,.15,14.33,.5,.02,accent)
    end.box(0,3.65,0,28.7,.95,.28,concrete)
    for(const s of [-1,1]){
      end.box(s*12.62,1.14,0,3.34,5,.28,concrete)
      end.box(s*7.18,2.14,.338,.136,.156,.071,lit('#fb5535'))
      end.box(s*7.18,1.87,.338,.136,.156,.071,lit('#5ee08a'))
    }
    sign(end.at(0,0,.2),atlas,'wall',0,2.2,0,4.4,.76)
  }
  stationGrit(g,false)
}
