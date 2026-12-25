import {K,lit,metal,surface} from './mesh.js'
import {flights,lip,mezzanine,platformY,foot,tread,rise,stairHalf,opening,nearEdge,farEdge,
  platformHalf,tracks,underpass,platformCenter as center,benches,pylons} from './metro.js'

const charcoal='#242329',bronze=metal('#786454'),trim=metal('#a9adb2')
const stone=surface('#b0a695',37),tile=surface('#acbab4',47),paving=surface('#a95839',36)
const walnut='#43342e',strip=lit('#fff2cb',1.29),cool=lit('#defaff',1.16)
const pi=Math.PI,half=pi/2
export function sign(f,atlas,id,x,y,z,w,h){
  f.box(x,y,z,w+.09,h+.09,.105,charcoal)
  atlas.panel(f,id,x,y,z+.054,w,h,.047)
}

function rng(seed){return()=>{seed=(seed*16807)%2147483647;return seed/2147483647}}
// Spray-paint tag strokes (tubes just off the wall face) with drip runs.
function tag(f,x,y,z,col,seed){
  const rnd=rng(seed),m=lit(col,1.1)
  for(let i=0;i<7;i++){
    const nx=x+.26+rnd()*.34,ny=y+(rnd()-.38)*.52
    f.tube([x,y,z],[nx,ny,z],.03+rnd()*.018,m,6)
    if(rnd()<.45)f.box(nx,ny-.15,z,.045,.28,.02,m)
    x=nx;y=ny
  }
}

function outside(f,glass,atlas){
  // Pylon, glazed barrel canopy, and a clear sight line down the escalator well.
  f.box(0,.064,.673,4.64,.183,1.49,stone)
  for(const k of [-1,1]){
    const x=k*(stairHalf+.155)
    f.box(x,.399,-opening/2,.326,1.08,opening,stone)
    f.box(x,.961,-opening/2,.36,.065,opening,bronze)
    for(const d of [.16,3.26,6.4]){
      f.box(x,1.68,-d,.125,3.36,.132,bronze)
      f.box(x,1.01,-d,.234,.16,.22,trim)
    }
    f.box(x,3.01,-3.28,.178,.17,6.74,charcoal)
    f.box(x*.94,2.98,-3.28,.053,.068,6.74,cool)
  }
  for(let i=0;i<16;i++){
    const point=(j,z)=>[2.48*Math.cos(j*pi/16),3+1.12*Math.sin(j*pi/16),z]
    glass.face([point(i,.76),point(i+1,.76),point(i+1,-7.09),point(i,-7.09)],surface('#9ed2e0',41))
    if(i%4===0)f.tube(point(i,.76),point(i,-7.09),.028,trim,6)
    for(const z of [.75,.03,-3.26,-6.5,-7.09])f.tube(point(i,z),point(i+1,z),.071,bronze,6)
  }
  f.tube([-2.48,3,.75],[2.48,3,.75],.085,bronze)
  f.box(0,.42,-opening-.08,4.24,1.08,.18,stone)
  f.box(0,.98,-opening-.08,4.34,.11,.23,bronze)
  for(const x of [-1.52,1.52])f.box(x,2.96,.41,.05,.49,.05,trim)
  sign(f,atlas,'entrance',0,2.65,.4,3.87,.66)
  const p=f.at(2.6,0,.66)
  p.box(0,2.05,0,.59,4.1,.59,walnut)
  p.box(0,.093,0,.77,.37,.77,stone)
  p.box(0,4.12,0,.62,.052,.62,trim)
  for(let k=0;k<4;k++){
    const q=p.at(0,0,0,k*half)
    atlas.panel(q,'m',0,3.78,.298,.59,.59,.15)
    q.box(0,3.43,.299,.58,.037,.011,strip)
  }
  for(const k of [0,1])sign(p.at(0,0,0,k*pi),atlas,'city',0,2.34,.323,.51,.15)
  const map=f.at(-2.8,0,.38,.18)
  for(const k of [-1,1])map.box(k*.619,1.14,0,.099,2.28,.118,bronze)
  map.box(0,1.5,0,1.48,1.41,.142,walnut)
  map.box(0,2.27,0,1.6,.104,.327,charcoal)
  map.box(0,2.208,.108,1.44,.032,.105,strip)
  atlas.panel(map,'network',0,1.537,.073,1.33,1.242)
  sign(map.at(0,0,-.104,pi),atlas,'entrance',0,1.9,0,1.38,.23)
  for(const x of [-1.64,1.64])f.box(x,.17,.57,.19,.033,.99,bronze)
  f.box(0,.163,.205,3.53,.016,.36,surface('#f7bd37',39))
}

function railing(f,x,d0,d1,y0,y1,solid){
  const a=[x,y0+.936,-d0],b=[x,y1+.936,-d1]
  f.tube(a,b,.057,charcoal,9)
  f.tube([x,y0+.856,-d0],[x,y1+.856,-d1],.033,trim,7)
  f.tube([x,y0+.19,-d0],[x,y1+.19,-d1],.037,trim,7)
  if(solid)f.face([[x,y0-.22,-d0],[x,y0+.875,-d0],[x,y1+.875,-d1],[x,y1-.22,-d1]],metal('#737982'))
  const steps=Math.ceil((d1-d0)/1.35)
  for(let i=0;i<=steps;i++){
    const t=i/steps
    f.box(x,y0+(y1-y0)*t+.465,-d0-(d1-d0)*t,.066,.965,.066,trim)
  }
}

function stairs(f,atlas){
  const w=stairHalf*2,rail=stairHalf-.06
  let y=lip
  for(const [d,n] of flights){
    const run=n*tread
    for(const k of [-1,1])railing(f,rail*k,d,d+run,y,y-rise*n,true)
    for(let i=0;i<n;i++){
      const z=-d-i*tread
      y-=rise
      f.box(0,y-.138,z-tread/2,w,.276,tread+.005,surface('#8f9090',37))
      f.box(0,y+.005,z-tread+.021,w-.12,.011,.042,surface('#f6cf75',K.inside))
      for(const k of [-1,1])f.box(k*1.68,y+.01,z-tread/2,.056,.021,tread,lit('#ffd277',1))
      if(d+i*tread>underpass)f.box(0,(y+platformY)/2-.13,z-tread/2,w,y-platformY+.245,tread+.004,stone)
    }
    if(d===0||d===16){
      f.box(0,y-.114,-d-run-.6,w,.228,1.2,paving)
      if(d===16)f.box(0,(y+platformY)/2-.114,-(underpass+.28),w,y-platformY,.56,stone)
      for(const k of [-1,1])railing(f,k*rail,d+run,d+run+1.2,y,y,true)
    }
  }
  const m=mezzanine
  f.box(0,m-.239,-12.2,4.3,.478,7.61,paving)
  { // scraps and a puddle tracked in from the street
    const rnd=rng(424242),papers=['#cfc9ba','#b8b2a2','#e3ded0'].map(c=>surface(c,36))
    for(let i=0;i<26;i++){
      const q=f.at((rnd()-.5)*3.4,m+.015,-9.6-rnd()*4.6,rnd()*3.14)
      q.box(0,0,0,.15+rnd()*.12,.012,.18+rnd()*.14,papers[i%3])
    }
    f.cyl(1.1,m+.004,-11.2,.62,.012,metal('#394048'),16)
  }
  f.box(0,m-.455,-12.2,4.36,.076,7.61,stone)
  for(const k of [-1,1]){
    const q=f.at(k*2.06,0,0)
    q.box(0,m/2-.061,-9,.31,4.61,6.04,tile)
    q.box(0,m/2-.078,-2.96,.31,4.5,6.04,tile)
    q.box(0,(m+.01)/2,-12.36,.31,4.45,.8,tile)
    q.box(-k*.161,m+1.3,-10.51,.02,.19,4.48,walnut)
    q.box(-k*.17,m+1.498,-10.51,.018,.027,4.48,strip)
    railing(f,k*1.94,12.75,16,m,m,false)
    // Open gates leave the centre walkway clear.
    const gate=f.at(1.78*k,m,-10.24)
    gate.box(0,.5,0,.33,1.0,1.56,metal('#68625d'))
    gate.box(0,1.03,0,.36,.065,1.62,bronze)
    gate.box(0,1.08,.48,.23,.055,.39,charcoal)
    gate.box(0,1.112,.48,.164,.016,.25,lit('#6aefb1'))
    gate.box(0,.82,.788,.245,.156,.02,lit('#38ee99'))
    for(const z of [-14.2,-13.4])f.box(k*1.936,m-.52,z,.09,.06,.735,strip)
  }
  f.box(0,-.247,-10.74,4.25,.444,8.32,stone)
  for(const z of [-7.12,-9.87,-12.23,-14.44]){
    f.box(0,-.517,z,3.52,.13,.28,bronze)
    f.box(0,-.593,z,3.37,.035,.204,strip)
  }
  sign(f,atlas,'steps',0,m+3.06,-8.65,3.67,.64)
  sign(f.at(0,0,-8.76,pi),atlas,'entrance',0,m+3.06,0,3.67,.64)
  sign(f,atlas,'hall1',0,m+3.07,-14.71,3.45,.70)
  sign(f.at(0,0,-14.82,pi),atlas,'exit',0,m+3.07,0,3.45,.70)
  for(const k of [-1,1]){
    const post=f.at(k*1.802,platformY,-foot+.5,pi)
    post.box(0,1.34,0,.205,2.68,.165,walnut)
    post.box(0,2.66,0,.219,.086,.185,strip)
    atlas.panel(post,'up',0,2.29,.084,.17,.42)
  }
  sign(f,atlas,'exitSmall',0,platformY+1.78,-underpass+.055,3.32,.46)
}

function vault(f){
  // Recessed concrete coffers follow an elliptical section. The opening
  // above the mezzanine connects to the street stairs.
  const segments=18, span=4, bay=pi/segments
  const point=(x,a,h=0)=>[x,3.16+(5.24+h)*Math.sin(a),-center+(14.3+h)*Math.cos(a)]
  const concrete=surface('#c5b7a0',48),soffit=surface('#9f9482',48)
  const shadow=surface('#716b62',48)
  for(let i=0;i<segments;i++){
    const a=i*bay,b=a+bay
    for(let j=-platformHalf;j<platformHalf;j+=span){
      if(j===-2&&i<6)continue
      const outside=[point(j,a),point(j+span,a),point(j+span,b),point(j,b)]
      const inset=(w,t,h)=>[point(j+w,a+t,h),point(j+span-w,a+t,h),
        point(j+span-w,b-t,h),point(j+w,b-t,h)]
      const rim=inset(.24,.017,0),inner=inset(.45,.038,.245)
      for(let k=0;k<4;k++){
        const n=(k+1)%4
        f.face([outside[k],outside[n],rim[n],rim[k]],concrete)
        f.face([rim[k],rim[n],inner[n],inner[k]],k===1||k===2?shadow:soffit)
      }
      f.face(inner,surface('#817c74',48))
    }
  }
  for(const k of [-1,1]){
    const wall=f.at(0,0,-center,k===1?0:pi)
    wall.box(0,1.01,-14.38,platformHalf*2,4.38,.18,stone)
    wall.box(0,2.5,-14.15,platformHalf*2,1.07,.35,walnut)
    wall.box(0,3.05,-14.11,platformHalf*2,.08,.36,strip)
    wall.box(0,.22,-14,platformHalf*2,.24,.21,strip)
    // One dead tube in each lighting strip, and tags in the panel gaps.
    wall.box(12,3.05,-14.09,4.6,.07,.37,surface('#4c4c4c',48))
    wall.box(-16,3.05,-14.09,3.2,.07,.37,surface('#4c4c4c',48))
    tag(wall,-29,1.15,-13.94,'#ff2e88',1000+k*77)
    tag(wall,16,1.5,-13.94,'#19c8e8',2000+k*91)
    tag(wall,-4,.7,-13.94,'#ffb020',3000+k*57)
    for(let j=-30;j<=30;j+=10){
      atlasWall(wall,j)
    }
    const end=f.at(-k*platformHalf,0,-center,k*half)
    end.box(0,5.94,0,28.7,5.62,.28,surface('#625c57',48))
    end.box(0,1.38,0,14.33,4.4,.28,stone)
    for(const side of [-1,1]){
      end.box(side*12.62,1.14,0,3.34,5,.28,stone)
      end.box(side*7.18,1.47,.22,.18,2.94,.21,bronze)
      end.box(side*7.18,2.14,.338,.136,.156,.071,lit('#fb5535'))
      end.box(side*7.18,1.87,.338,.136,.156,.071,lit('#ffa73c'))
    }
    // The dark tunnel mouths are wider than the car body.
    end.box(0,2.81,.22,10.76,.075,.078,strip)
    for(const x of [-2.1,2.1])end.box(x,1.15,.18,1.19,2.3,.088,metal('#473e35'))
    for(let x=-7;x<=7;x+=1.75)end.box(x,.55,.52,.06,1.1,.071,trim)
    tag(end,-5.6,.75,.17,'#ff2e88',4000+k*131)
    tag(end,1.8,1.6,.17,'#7dff3a',5000+k*149)
    tag(end,-2.2,2.7,.17,'#19c8e8',6000+k*163)
    end.box(0,1.115,.52,14.6,.057,.07,trim)
  }
  function atlasWall(wall,j){
    wall.box(j,2.45,-13.932,6.15,1.01,.047,walnut)
  }
}

export function rails(f,z,length,material){
  f.box(0,-1.18,z,length,.14,3.76,material)
  for(const side of [-1,1]){
    f.box(0,-.923,z+side*.748,length,.166,.1,metal('#736f6b'))
    f.box(0,-.819,z+side*.748,length,.052,.093,trim)
    f.box(0,-1.027,z+side*.748,length,.09,.187,metal('#322928'))
  }
  for(let x=-length/2+.31;x<length/2;x+=.655)f.box(x,-1.082,z,.185,.133,2.74,material)
}

function bench(f){
  for(const x of [-1.25,1.25])f.box(x,.19,0,.14,.38,.61,metal('#6e6863'))
  f.box(0,.444,0,3.23,.12,.74,stone)
  for(const x of [-1.51,-.5,.5,1.51]){
    f.box(x,.565,0,.056,.26,.054,trim)
    f.box(x,.714,0,.055,.053,.68,trim)
  }
}
function platform(f,atlas){
  const size=platformHalf*2,thickness=farEdge-nearEdge
  f.box(0,-.71,-center,size,1.4,thickness,stone)
  f.flat(0,.001,-center,size,thickness,paving)
  for(const s of tracks){
    const side=f.at(0,0,-center,s===1?0:pi)
    const edge=thickness/2
    const rail=edge+1.65
    rails(side,-rail,size,surface('#302d2b',44))
    side.box(0,-.98,-12.52,size,2.45,3.25,surface('#615849',44))
    side.box(0,.28,-10.95,size,.28,.38,stone)
    side.box(0,.375,-11.01,size,.152,.177,strip)
    side.box(0,-.09,-edge,size,.19,.145,metal('#928a76'))
    side.box(0,-.39,-edge-.04,size,.078,.11,cool)
    side.flat(0,.011,-edge+.383,size,.64,surface('#ffbf36',39))
    side.flat(0,.013,-edge+.792,size,.065,'#fcf3db')
    for(let x=-37;x<=37;x+=1.7){
      side.cyl(x,.016,-edge+.381,.12,.029,charcoal,10)
      side.cyl(x,.035,-edge+.381,.084,.008,surface('#fff6b8',40),10)
    }
    for(const x of [0,...pylons]){
      atlas.panel(side,'wall',x,2.5,-13.904,5.8,.988,.108)
      if(!x)continue
      const p=side.at(x,0,-edge+2.4)
      p.box(0,1.8,0,.54,3.6,.57,walnut)
      p.box(0,3.69,0,.56,.17,.59,strip)
      p.box(0,.125,0,.65,.25,.68,bronze)
      atlas.panel(p,'m',0,3.19,.29,.519,.519)
      for(const k of [-1,1])atlas.panel(p.at(0,0,0,k*half),'m',0,3.19,.276,.5,.5)
    }
    for(const x of [-24,-7,7,24]){
      const board=side.at(x,0,-edge+1.32)
      for(const k of [-1,1])board.box(k*1.64,5.4,0,.035,4.3,.038,bronze)
      sign(board,atlas,'hall'+s,0,3.36,0,4.78,.954)
      sign(board.at(0,0,0,pi),atlas,'wall',0,3.36,0,4.78,.954)
    }
    for(const x of benches){
      const p=side.at(x,0,-1.45)
      p.box(0,1.34,0,1.85,2.67,.17,bronze)
      atlas.panel(p,x*s>0?'poster':'night',0,1.345,.089,1.691,2.54,.04)
      atlas.panel(p.at(0,0,0,pi),'map'+s,0,1.87,.092,1.69,.353)
      p.box(0,2.69,0,1.88,.081,.236,strip)
      bench(p.at(0,0,-.77))
      if(x<0){
        const heap=p.at(x*.62,.6,-.77,.4)
        heap.ball(0,0,0,.36,.17,.27,surface('#4a3f36',40),9,5)
        heap.box(.3,.05,.1,.34,.2,.22,surface('#6e2f26',40))
        heap.box(-.28,.02,-.06,.4,.07,.3,surface('#2f3a52',40))
      }
    }
  }
}

export function drawEntrance(f,glass,atlas){
  outside(f,glass,atlas)
  stairs(f,atlas)
}

export function stationGrit(f,pavers=true){
  // Litter, bottles, crushed cans, newspapers, puddles and grime across
  // both platform surfaces (f frame: x along the hall, z=-17..-30 is the
  // walking surface, y=0 the platform top).
  const rnd=rng(987654321)
  const papers=['#cfc9ba','#b8b2a2','#e3ded0','#9c968a'].map(c=>surface(c,36))
  for(let i=0;i<120;i++){
    const x=-37+rnd()*74,z=-(17.6+rnd()*12.2),p=f.at(x,.02,z,rnd()*3.14)
    if(rnd()<.7)p.box(0,0,0,.16+rnd()*.15,.012,.2+rnd()*.18,papers[i%4])
    else if(rnd()<.5)p.cyl(0,.05,0,.037,.1,surface('#ded8ca',36),8)
    else p.cyl(0,.045,0,.04,.09,metal(rnd()<.5?'#b03a2e':'#3f6fb5'),10)
  }
  for(let i=0;i<16;i++){
    const x=-36+rnd()*72,z=-(18+rnd()*11)
    f.cyl(x,.11,z,.034,.22,surface(rnd()<.5?'#2e6b34':'#6b4a2a',36),8)
    f.cyl(x,.25,z,.013,.06,surface('#3a3a3a',36),6)
  }
  for(let i=0;i<7;i++){
    const p=f.at(-34+rnd()*68,.018,-(19+rnd()*9),rnd()*3)
    p.box(0,0,0,.58,.014,.4,surface('#ddd8ca',36))
    p.box(0,.009,0,.4,.006,.26,surface('#8f8a7c',36))
  }
  for(let i=0;i<6;i++)f.cyl(-32+rnd()*64,.008,-(19+rnd()*9),.7+rnd()*1.1,.014,metal('#394048'),18)
  if(pavers)for(let i=0;i<10;i++)f.flat(-36+rnd()*72,.006,-(18+rnd()*11),1.2+rnd()*2.2,.8+rnd()*1.4,surface('#7d4c3a',36))
  // Overturned litter bin with its contents spilled around it.
  const bin=f.at(9.5,.02,-18.8,.7)
  bin.tube([-0.34,.3,0],[0.34,.3,0],.3,metal('#5a6068'),12,.26)
  bin.tube([0.34,.3,0],[0.4,.3,0],.24,surface('#22252a',36),12,.24)
  for(let i=0;i<14;i++){
    const q=bin.at(.4+rnd()*.9,.02,(rnd()-.5)*1.4,rnd()*3.14)
    q.box(0,0,0,.14+rnd()*.12,.012,.18+rnd()*.14,papers[i%4])
  }
}
export function drawStation(f,glass,atlas){
  const lower=f.at(0,platformY,0)
  vault(lower)
  platform(lower,atlas)
  stationGrit(lower)
}

export const tunnelLength=12
export function drawTunnel(f){
  // A repeating stretch of real geometry. Its local origin moves by rail
  // distance. Separate light fixtures, sleepers and signal boxes add parallax.
  const shell=surface('#575353',42),wire=surface('#252422',42)
  const n=16,l=tunnelLength/2
  const point=(x,i)=>[x,1.04+2.57*Math.sin(i*pi*2/n),2.58*Math.cos(i*pi*2/n)]
  for(let i=0;i<n;i++){
    f.face([point(-l,i),point(l,i),point(l,i+1),point(-l,i+1)],shell)
    for(const x of [-5.8,-1.8,2.2])f.tube(point(x,i),point(x,i+1),.084,wire,5)
  }
  for(const s of [-1,1]){
    for(let i=0;i<5;i++)f.box(0,.37+i*.115,2.34*s,12,.061,.068,wire)
    f.box(0,-.168,s*2.26,12,.157,.48,shell)
    f.box(-.44,1.55,2.23*s,2.11,.165,.146,wire)
    f.box(-.44,1.55,2.144*s,1.87,.099,.047,surface(s===1?'#ffcca2':'#b4e3fa',43,.86))
    f.box(3.64,1.18,s*2.285,.68,.84,.26,shell)
    f.box(3.64,1.29,s*2.148,.14,.094,.011,surface('#70d5ae',43,1.01))
  }
  rails(f,0,12,wire)
}
