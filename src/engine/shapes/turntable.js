// Quality 81.6
export const title='Cable car turntable'
export default k=>{
  const steel=k.metal('#43484c'),iron=k.metal('#2e3235'),railM=k.metal('#878e93'),dark=k.wood('#4a3b2f'),slotM=k.plain('#191a1c'),white=k.paint('#d8d2c4'),lineM=k.paint('#e6e1d3'),frameM=k.metal('#292625'),woods=['#8a7a67','#978878','#7e7062','#a08f7b','#77685c','#8f8174'].map(c=>k.wood(c)),rim=k.turned({name:'rim',m:steel,profile:[[0,4.45],[0,4.7],[.015,4.7],[.12,4.7],[.14,4.66],[.14,4.45],[0,4.45]]}),lip=k.turned({name:'rim',to:rim,m:steel,profile:[[0,4.45],[0,4.52],[.012,4.52],[.018,4.48],[.018,4.45],[0,4.45]]}),edge=k.turned({name:'edge',to:rim,m:white,profile:[[0,4.59],[0,4.66],[.016,4.66],[.016,4.59],[0,4.59]]}),deck=k.turned({name:'deck',m:dark,profile:[[0,0],[0,4.45],[.0989,4.45],[.1088,4.4],[.1088,0]]}),planks=[]
  for(let i=0;i<25;i++){const x=(i-12)*.355,outer=Math.abs(x)+.165,half=Math.sqrt(Math.max(.04,4.43*4.43-outer*outer));planks.push(k.block({name:'plank',to:deck,m:woods[i%woods.length],wide:.33,tall:.0336,deep:half*2-.02,right:x,spin:k.vary(i,-.06,.06)}))}for(const s of[-1,1])k.block({name:'rail',to:planks[12],m:railM,wide:8.96,tall:.022,deep:.08,ahead:s*.535})
  k.block({name:'slot',to:planks[12],m:slotM,wide:8.96,tall:.009,deep:.12})
  for(const s of[-1,1])k.block({name:'line',to:planks[12],m:lineM,wide:8.6,tall:.009,deep:.055,ahead:s*.72})
  for(const sx of[-1,1])for(const sz of[-1,1]){const plate=k.block({name:'plate',to:rim,m:iron,wide:.4,tall:.0056,deep:.2191,right:sx*4.34,ahead:sz*.535});for(const bx of[-1,1])for(const bz of[-1,1])k.block({name:'plate',to:plate,m:iron,wide:.035,tall:.0056,deep:.035,right:bx*.14,ahead:bz*.08})}const hub=k.turned({name:'plate',to:deck,m:iron,profile:[[0,0],[0,.18],[.01,.18],[.016,.14],[.016,0],[0,0]]})
  k.turned({name:'plate',to:hub,m:steel,profile:[[0,.08],[0,.1],[.012,.1],[.012,.08],[0,.08]]})
  for(const o of k.around(4,.13))k.turned({name:'plate',to:hub,...o,m:iron,profile:[[0,.012],[.008,.012],[.01,.008]]})
  const hatch=k.block({name:'hatch',to:planks[12],m:frameM,wide:1.24,tall:.0056,deep:1.24,ahead:1.85})
  for(let i=0;i<3;i++)k.block({name:'hatch',to:hatch,m:woods[(i+2)%woods.length],wide:.35,tall:.012,deep:1.08,right:(i-1)*.375})
  for(const s of[-1,1])k.block({name:'hatch',to:hatch,m:frameM,wide:.07,tall:.012,deep:1.24,right:s*.585}),k.block({name:'hatch',to:hatch,m:frameM,wide:1.1,tall:.012,deep:.07,ahead:s*.585})
  const grip=k.block({name:'plate',to:hatch,m:iron,wide:.18,tall:.016,deep:.0502,ahead:.4491})
  k.block({name:'plate',to:grip,m:iron,wide:.16,tall:.012,deep:.03,up:.012})
}
