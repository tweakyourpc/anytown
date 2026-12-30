export const title='Flagpole'
export default function shape(k){
  const concrete=k.stone('#a8a498'),white=k.plain('#f0f0f0'),gold=k.metal('#d4af37'),steel=k.metal('#85898c'),ropeMat=k.plain('#e8e8e8')
  const base=k.block({name:'base',m:concrete,wide:.5,tall:.0525,deep:.4997})
  const collar=k.block({name:'collar',to:base,m:concrete,wide:.6003,tall:.0525,deep:.6011,up:.025})
  const boltProfile=[[0,.008],[.005,.009],[.006,.005]]
  for(const o of k.around(6,.24)){
    k.turned({name:'bolt',to:collar,...o,m:steel,profile:boltProfile,up:.03})
  }
  const poleProfile=[
    [0,.11],
    [2.9,.055],
    [7.4,.035]
  ]
  const pole=k.turned({name:'pole',to:collar,side:'top',height:.1,m:white,profile:poleProfile,smooth:true})
  const truckBase=k.block({name:'truck',to:pole,side:'top',height:7.5256,m:steel,wide:.1196,tall:.0395,deep:.0794})
  const truckWheel=k.turned({name:'truck',to:truckBase,side:'top',height:7.5132,m:steel,profile:[[0,.03],[.005,.035],[.01,.03],[.015,.02]]})
  const ball=k.turned({name:'ball',to:truckBase,side:'top',height:7.5442,m:gold,profile:[[0,.0399],[.02,.0399],[.04,.0399],[.04,.0199]]})
  const cleatBase=k.block({name:'cleat',to:pole,side:'front',height:1.2089,m:steel,wide:.06,tall:.0201,deep:.0204,right:.0519})
  const cleatTop=k.block({name:'cleat',to:cleatBase,side:'top',height:1.2024,m:steel,wide:.04,tall:.0201,deep:.0204,right:.0519})
  const bitt1=k.turned({name:'cleat',to:cleatBase,side:'front',m:steel,profile:[[0,.01],[.015,.01],[.015,.03],[.01,.03],[.01,.06]]})
  const bitt2=k.turned({name:'cleat',to:cleatBase,side:'back',m:steel,profile:[[0,.01],[.015,.01],[.015,.03],[.01,.03],[.01,.06]]})
  const rope1=k.pipe({name:'rope',to:truckBase,side:'left',m:ropeMat,radius:.0029,path:[
    [0,.05,0],
    [.04,.05,0],
    [.04,-.5,0],
    [.04,-1.2,0]
  ]})
  const rope2=k.pipe({name:'rope',to:truckBase,side:'left',m:ropeMat,radius:.0029,path:[
    [.04,.05,.02],
    [.04,-.5,.02],
    [.04,-1.2,.02]
  ]})
  const knot1=k.turned({name:'rope',to:rope1,side:'end',m:ropeMat,profile:[[0,.004],[.006,.005],[.004,.004]]})
  const knot2=k.turned({name:'rope',to:rope2,side:'end',m:ropeMat,profile:[[0,.004],[.006,.005],[.004,.004]]})
}
