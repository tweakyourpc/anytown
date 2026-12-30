// Quality 61.4
export const title='Low-Profile Cruise Ship'
export default k=>{
  const white=k.paint('#eeeae2'),deck=k.paint('#ac9981'),glass=k.paint('#344f59'),orange=k.paint('#da692f'),blue=k.paint('#32526a'),charcoal=k.paint('#303638'),silver=k.metal('#a2a9ac'),hull=k.hull({name:'hull',m:white,deck,wall:0,sink:0,right:0,stripes:[[0,.06,k.paint('#864336')],[.06,.12,k.paint('#233947')],[.68,.78,k.paint('#304751')]],stations:[[-1.3,.123,.104,.104,0],[-1.16,.151,.104,.137,0],[-.87,.161,.104,.151,0],[0,.161,.104,.153,0],[.66,.161,.104,.15,0],[.94,.148,.104,.121,0],[1.13,.095,.118,.058,0],[1.23,.047,.132,.012,.012],[1.3,0,.145,0,.045]]}),podium=k.storey({name:'podium',hull,to:hull,m:white,from:-1.09,until:.92,inset:.041,nose:.065,tall:.0605,sink:0,right:0})
  for(const s of[-1,1])for(let i=0;i<8;i++){const boat=k.block({name:'lifeboat',to:podium,side:s<0?'left':'right',ahead:-.79+i*.128,height:.13,wide:.04,tall:.0426,deep:.108,soft:.015,m:orange,sink:0});for(const ahead of[-.034,.034])k.pipe({name:'davit',to:boat,ahead,right:0,sink:0,m:white,radius:.003,path:[[0,.015,0],[-s*.003,.023,0],[-s*.012,.027,0],[-s*.046,.027,0]]})}let floor=podium
  for(let i=0;i<8;i++){const ends={hull,from:-1.09+i*.015,until:.92-i*.015,nose:.065,sink:0,right:0},windows=k.storey({...ends,name:'window band',to:floor,m:glass,inset:.033,tall:.0191});floor=k.storey({...ends,name:'slab',to:windows,m:white,inset:.022,tall:.006})}const bridge=k.block({name:'bridge',to:floor,ahead:.65,right:0,sink:0,wide:.34,tall:.022,deep:.29,soft:.005,m:glass})
  k.block({name:'slab',to:bridge,right:0,sink:0,wide:.34,tall:.006,deep:.29,soft:.002,m:white})
  for(const right of k.spread(9,-.16,.16))k.block({name:'bridge',to:bridge,side:'front',right,height:.399,sink:0,wide:.003,tall:.022,deep:.003,soft:6e-4,m:white})
  const funnel=k.block({name:'funnel',to:floor,ahead:-.66,right:0,sink:0,wide:.094,tall:.141,deep:.15,soft:.012,m:blue})
  k.block({name:'funnel',to:funnel,right:0,sink:0,wide:.098,tall:.012,deep:.176,soft:.005,m:charcoal})
  for(const ahead of[-.24,.09])k.turned({name:'dome',to:floor,ahead,right:0,sink:0,m:white,steps:20,profile:[[0,.0209],[.0023,.0229],[.004,.0229],[.004,.0149],[.0085,.0149],[.0108,.0239],[.0142,.0298],[.0188,.0318],[.0233,.0308],[.0273,.0269],[.0307,.0189],[.0324,.0099],[.033,0]]})
  const mast=k.turned({name:'mast',to:floor,ahead:.36,right:0,sink:0,m:white,steps:12,profile:[[0,.0072],[.132,.0021]]})
  k.block({name:'mast',to:mast,side:'front',up:.0687,right:0,sink:0,wide:.078,tall:.006,deep:.006,soft:.001,m:silver}),k.rail({name:'rail',hull,from:.95,until:1.24,inset:.009,tall:.011,posts:6,wires:1,radius:.001,m:white,sink:0})
}
