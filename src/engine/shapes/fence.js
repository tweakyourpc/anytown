export const title='Picket fence'
export default function shape(k){
  const white=k.wood('#f0f0f0')
  const metal=k.metal('#a0a0a0')
  const postW=0.10, postH=1.10, postD=0.10
  const railY1=0.25, railY2=0.75
  const picketW=0.05, picketD=0.02, picketH=0.95
  const postL=k.block({name:'post',m:white,wide:postW,tall:postH,deep:postD,right:-1.1467})
  const postR=k.block({name:'post',m:white,wide:postW,tall:postH,deep:postD,right:1.1377})
  const capBaseH=0.06
  const capL=k.turned({name:'cap',to:postL,side:'top',m:white,profile:[[0,.0599],[.0049,.0599],[.0247,.049],[.0247,0]]})
  const capR=k.turned({name:'cap',to:postR,side:'top',m:white,profile:[[0,.0599],[.0049,.0599],[.0247,.049],[.0247,0]]})
  const ballL=k.turned({name:'cap',to:capL,side:'top',m:white,profile:[[0,.025],[.015,.025],[.015,.015],[.008,.008],[.008,0]]})
  const ballR=k.turned({name:'cap',to:capR,side:'top',m:white,profile:[[0,.025],[.015,.025],[.015,.015],[.008,.008],[.008,0]]})
  const railDeep=0.08
  const railThick=0.03
  const railSpan=2.30
  const rail1=k.block({name:'rail',to:postL,side:'right',m:white,wide:railSpan,deep:railDeep,tall:railThick,right:railSpan/2,up:railY1})
  const rail2=k.block({name:'rail',to:postL,side:'right',m:white,wide:railSpan,deep:railDeep,tall:railThick,right:railSpan/2,up:railY2})
  const innerL = -1.10
  const innerR = 1.10
  const totalPickets = 17
  const totalPWidth = totalPickets * picketW
  const gapSpace = (innerR - innerL) - totalPWidth
  const gap = gapSpace / (totalPickets - 1)
  for(let i=0; i<totalPickets; i++){
    const x = innerL + picketW/2 + i*(picketW + gap)
    const isCrooked = (i===5 || i===12)
    const crook = isCrooked ? k.vary(i, -0.02, 0.02) : 0
    const crookAngle = isCrooked ? k.vary(i, -5, 5) : 0
    const p=k.block({name:'picket',m:white,wide:picketW,tall:picketH,deep:picketD,right:x,up:.0498})
    const tipH=0.06
    const tipShape=[[-picketW/2, 0], [picketW/2, 0], [0, tipH]]
    const tip=k.sheet({name:'picket',to:p,side:'top',outline:tipShape,thick:picketD,facing:'front',m:white})
    k.block({name:'nail',to:p,side:'front',m:metal,wide:.006,tall:.006,deep:.004,right:-.015,up:railY1 + 0.015})
    k.block({name:'nail',to:p,side:'front',m:metal,wide:.006,tall:.006,deep:.004,right:.015,up:railY1 + 0.015})
    k.block({name:'nail',to:p,side:'front',m:metal,wide:.006,tall:.006,deep:.004,right:-.015,up:railY2 + 0.015})
    k.block({name:'nail',to:p,side:'front',m:metal,wide:.006,tall:.006,deep:.004,right:.015,up:railY2 + 0.015})
  }
}
