export const title='Awning'
export default function shape(k){
  const green=k.plain('#91ad78'),cream=k.plain('#f3eddf')
  const pine=k.plain('#73945e'),oat=k.plain('#d9ceb8')
  const enamel=k.paint('#345344'),edge=k.paint('#587662')
  const alloy=k.metal('#b5b4a8'),steel=k.metal('#78847d')
  const rubber=k.plain('#303a34')
  const box=k.block({name:'box',to:k.wall,height:1.24,wide:4,tall:.12,deep:.0846,soft:.008,sink:0,m:enamel})
  k.block({name:'box lip',to:box,side:'front',height:1.189,wide:3.97,tall:.018,deep:.009,soft:.003,m:edge})
  k.block({name:'feed slot',to:box,side:'front',height:1.211,wide:3.98,tall:.024,deep:.007,soft:.002,m:rubber})
  k.block({name:'rain lip',to:box,side:'front',height:1.283,wide:3.98,tall:.015,deep:.012,soft:.003,m:edge})
  for(const s of [-1,1]){
    const end=k.block({name:'case end',to:box,side:'front',right:s*1.978,height:1.24,wide:.04,tall:.108,deep:.014,soft:.004,sink:.003,m:enamel})
    for(const height of [1.207,1.273]){
      k.turned({name:'case screw',to:end,side:'front',height,steps:6,sink:.001,m:steel,profile:[[0,.006],[.004,.006],[.005,.004]]})
    }
  }
  const curve=[
    [0,1.212],[.44,.982],[.854,.769],[.917,.734],
    [.97,.693],[1.015,.638],[1.052,.565],
    [1.082,.472],[1.105,.367],[1.124,.273],[1.136,.22]
  ]
  function fabric(right,thick,skin,m,name,gauge){
    const lining=skin.map(([z,h],n)=>{
      const a=skin[Math.max(0,n-1)]
      const b=skin[Math.min(skin.length-1,n+1)]
      const dz=b[0]-a[0],dy=b[1]-a[1]
      const length=Math.hypot(dz,dy)
      return [z+gauge*dy/length,h-gauge*dz/length]
    }).reverse()
    const outline=[...skin,...lining]
    const levels=outline.map(p=>p[1])
    const mid=(Math.max(...levels)+Math.min(...levels))/2
    return k.sheet({name,to:box,side:'front',right,height:mid,
      facing:'side',outline:outline.map(([z,h])=>[z,h-mid]),
      thick,sink:.002,m})
  }
  const fronts=[]
  for(let i=0;i<8;i++){
    const right=(i-3.5)*.5
    const m=i%2?cream:green
    const sag=k.vary(i,.005,.008)
    for(const j of [-1,0,1]){
      const x=j/6
      const skin=curve.map(([z,h])=>{
        const bow=sag*(1-16*x*x)*Math.sin(Math.PI*z/1.136)
        return [z,h-bow]
      })
      const cloth=fabric(right+x,1/6,skin,m,'cloth',.008)
      if(j===0)fronts.push(cloth)
    }
  }
  for(let i=0;i<=8;i++){
    const right=i===0?-1.994:i===8?1.994:i*.5-2
    const seam=curve.map(([z,h],n)=>{
      const a=curve[Math.max(0,n-1)]
      const b=curve[Math.min(curve.length-1,n+1)]
      const dz=b[0]-a[0],dy=b[1]-a[1]
      const length=Math.hypot(dz,dy)
      return [z-.0035*dy/length,h+.0035*dz/length]
    })
    fabric(right,.012,seam,i===8?oat:pine,'seam',.008)
  }
  for(let i=0;i<8;i++){
    const m=i%2?cream:green
    const binding=i%2?oat:pine
    const scallop=[]
    for(let j=0;j<=12;j++){
      const a=Math.PI*j/12
      scallop.push([-.25*Math.cos(a),.026-.136*Math.sin(a)])
    }
    const valance=k.sheet({name:'valance',to:fronts[i],side:'front',height:.11,
      outline:[[-.25,.11],...scallop,[.25,.11]],facing:'front',thick:.0145,sink:.007,m})
    const hem=scallop.map(([x,y])=>[x,y+.011]).reverse()
    k.sheet({name:'bound hem',to:valance,side:'front',height:.0735,
      outline:[...scallop,...hem].map(([x,y])=>[x,y+.0365]),
      facing:'front',thick:.005,sink:.001,m:binding})
    k.block({name:'valance welt',to:valance,side:'front',height:.212,wide:.5,tall:.016,deep:.009,soft:.003,sink:.001,m:binding})
    k.block({name:'folded heading',to:valance,side:'back',height:.203,wide:.5,tall:.034,deep:.022,soft:.003,sink:.002,m})
  }
  const clamps=[]
  for(const s of [-1,1]){
    const right=s*1.824
    const plate=k.block({name:'bracket',to:k.wall,right,height:.116,wide:.128,tall:.232,deep:.026,sink:0,soft:.006,m:enamel})
    for(const x of [-.043,.043]){
      for(const height of [.028,.204]){
        const washer=k.turned({name:'washer',to:plate,side:'front',right:x,height,m:steel,sink:.001,steps:8,profile:[[0,.014],[.004,.014]]})
        k.turned({name:'anchor bolt',to:washer,side:'end',steps:6,sink:.001,m:alloy,profile:[[0,.009],[.007,.009],[.009,.007]]})
      }
    }
    const shoe=k.block({name:'bracket',to:plate,side:'front',height:.116,wide:.076,tall:.102,deep:.046,soft:.006,sink:.003,m:edge})
    for(const d of [-1,1]){
      const ear=k.block({name:'pivot cheek',to:shoe,side:'front',height:.126,right:d*.029,wide:.016,tall:.068,deep:.043,soft:.004,sink:.012,m:enamel})
      k.turned({name:'pivot pin',to:ear,side:d<0?'left':'right',height:.126,m:alloy,sink:.002,steps:8,profile:[[0,.015],[.005,.015],[.008,.012]]})
    }
    const rear=k.pipe({name:'arm',to:shoe,side:'front',height:.126,m:edge,radius:.021,end:.019,sink:0,smooth:false,
      path:[[0,0,0],[-s*.025,.026,.044],[-s*.355,.574,.891]]})
    const joint=k.turned({name:'elbow',to:rear.tip,side:s<0?'left':'right',m:enamel,sink:.028,steps:10,
      profile:[[0,.032],[.008,.04],[.047,.04],[.056,.032]]})
    const bush=k.turned({name:'hinge washer',to:joint,side:'end',m:steel,sink:.002,steps:10,profile:[[0,.024],[.005,.024],[.007,.021]]})
    k.turned({name:'hinge bolt',to:bush,side:'end',m:alloy,steps:6,sink:.001,profile:[[0,.014],[.009,.014],[.012,.011]]})
    const upper=k.block({name:'bracket',to:k.wall,right,height:.746,wide:.108,tall:.154,deep:.023,soft:.006,sink:0,m:enamel})
    for(const x of [-.034,.034]){
      for(const height of [.696,.796]){
        k.turned({name:'anchor bolt',to:upper,side:'front',right:x,height,steps:6,sink:.001,m:alloy,profile:[[0,.012],[.004,.012],[.004,.008],[.011,.008]]})
      }
    }
    const lug=k.block({name:'bracket',to:upper,side:'front',height:.753,wide:.052,tall:.064,deep:.059,soft:.005,sink:.003,m:edge})
    k.turned({name:'stay pin',to:lug,side:s<0?'left':'right',height:.753,m:alloy,steps:8,sink:.001,profile:[[0,.013],[.006,.013],[.009,.01]]})
    k.pipe({name:'arm',to:lug,side:'front',height:.753,m:enamel,radius:.014,end:.012,sink:0,smooth:false,
      path:[[0,0,0],[-s*.355,-.053,.881]]})
    const fore=k.pipe({name:'arm',to:rear.tip,m:edge,radius:.019,end:.017,sink:0,smooth:false,
      path:[[0,0,0],[s*.034,-.044,.019],[s*.335,-.474,.202]]})
    const clamp=k.block({name:'bar bracket',to:fore.tip,m:enamel,wide:.078,tall:.068,deep:.068,soft:.006,sink:.034})
    clamps.push(clamp)
    k.turned({name:'clamp screw',to:clamp,side:'bottom',m:alloy,steps:6,sink:.002,profile:[[0,.012],[.007,.012],[.009,.01]]})
    k.pipe({name:'tension rod',to:shoe,side:'front',height:.097,m:steel,radius:.006,end:.006,smooth:false,
      path:[[0,0,0],[-s*.06,.067,.105],[-s*.349,.577,.877]]})
  }
  k.turned({name:'bar',to:clamps[0],side:'right',height:.226,sink:.002,m:edge,steps:12,
    profile:[[0,.029],[.014,.029],[.018,.026],[3.246,.026],[3.25,.029],[3.264,.029]]})
  for(const s of [-1,1]){
    const side=s<0?'left':'right'
    const stub=k.turned({name:'bar',to:clamps[s<0?0:1],side,height:.226,sink:.002,m:edge,steps:12,
      profile:[[.029,0],[.029,.012],[.026,.016],[.026,.1034],[.03,.1064],[.03,.1152]]})
    const cap=k.turned({name:'end cap',to:stub,side:'end',sink:.002,m:enamel,steps:12,
      profile:[[0,.031],[.004,.032],[.012,.032],[.016,.029],[.018,.024]]})
    k.turned({name:'axle button',to:cap,side:'end',sink:.001,m:alloy,steps:8,profile:[[0,.012],[.003,.012],[.006,.009]]})
  }
}
