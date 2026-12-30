export const title='Barber pole'
export default function shape(k){
  const chrome=k.metal('#c4cbd0')
  const satin=k.metal('#929ba2')
  const trim=k.metal('#59636c')
  const nickel=k.metal('#d7d9d8')
  const pewter=k.metal('#9da6ac')
  const white=k.paint('#f6f4ed')
  const red=k.paint('#bd182b')
  const blue=k.paint('#174480')
  const glow=k.light('#fff8e9')
  function plate(h,outline,holes){
    const base=k.sheet({name:'bracket',to:k.wall,height:h,m:pewter,
      facing:'front',thick:.014,sink:0,outline})
    function layer(to,scale,depth,m){
      return k.sheet({name:'bracket',to,side:'front',height:h,m,
        facing:'front',thick:depth+.001,sink:.001,
        outline:outline.map(([x,y])=>[x*scale,y*scale])})
    }
    const rim=layer(base,.968,.006,chrome)
    const reveal=layer(rim,.918,.0036,trim)
    const face=layer(reveal,.88,.006,satin)
    for(const [x,y] of holes){
      const washer=k.turned({name:'bolt',to:face,side:'front',
        right:x,height:h+y,m:pewter,sink:.001,steps:10,
        profile:[[0,.014],[.003,.014],[.005,.012]]})
      const head=k.turned({name:'bolt',to:washer,side:'end',m:nickel,
        steps:6,sink:.001,profile:[[0,.0097],[.006,.0097],[.008,.0082]]})
      k.block({name:'bolt',to:head,side:'end',m:trim,
        wide:.011,tall:.0025,deep:.004,soft:0,sink:.001})
    }
    return face
  }
  const lower=plate(.108,[
    [-.042,-.094],[.042,-.094],[.066,-.08],[.084,-.052],
    [.1,-.028],[.1,.035],[.088,.056],[.055,.076],
    [-.055,.076],[-.088,.056],[-.1,.035],[-.1,-.028],
    [-.084,-.052],[-.066,-.08]
  ],[[-.068,.018],[.068,.018]])
  const upper=plate(.835,[
    [-.065,-.155],[.065,-.155],[.093,-.134],[.108,-.095],
    [.138,-.076],[.15,-.055],[.15,-.015],[.134,.006],
    [.112,.024],[.11,.115],[.096,.135],[.062,.148],
    [0,.155],[-.062,.148],[-.096,.135],[-.11,.115],
    [-.112,.024],[-.134,.006],[-.15,-.015],[-.15,-.055],
    [-.138,-.076],[-.108,-.095],[-.093,-.134]
  ],[[-.116,-.037],[.116,-.037],[-.076,.096],[.076,.096]])
  function arm(base,h){
    const foot=k.turned({name:'bracket',to:base,side:'front',
      height:h,m:chrome,sink:.002,steps:14,
      profile:[[0,.049],[.005,.052],[.0109,.052],[.0149,.048],[.0159,.041],[.0218,.038],[.0318,.032]]})
    const bar=k.block({name:'bracket',to:foot,side:'end',m:chrome,
      wide:.066,tall:.0379,deep:.186,soft:.012,sink:.002})
    k.sheet({name:'bracket',to:bar,side:'bottom',ahead:-.033,
      facing:'side',thick:.018,m:satin,sink:.003,
      outline:[[-.058,0],[.058,0],[.046,-.008],[.016,-.014],
        [-.008,-.024],[-.029,-.039],[-.044,-.055],[-.058,-.055]]})
    return bar
  }
  const bottom=arm(lower,.08)
  arm(upper,.798)
  const heel=k.turned({name:'cap',to:bottom,side:'bottom',ahead:.0845,
    m:chrome,sink:.002,steps:18,
    profile:[[0,.098],[.008,.1],[.013,.098],[.016,.089],[.021,.088],[.03,.076],[.039,.058],[.046,.032],[.052,.029],[.059,.012]]})
  function ring(to,m,profile,steps=20){
    return k.turned({name:'cap',to,m,profile,sink:.001,steps})
  }
  const skirt=ring(heel,chrome,[
    [0,.1007],[.0076,.1028],[.0143,.1028],[.0191,.0987],
    [.0239,.0956],[.0285,.0956]])
  const groove=ring(skirt,trim,[
    [0,.0955],[.0015,.0965],[.005,.0965],[.006,.0955]])
  const bead=ring(groove,chrome,[
    [0,.0956],[.0049,.1007],[.0101,.1007],[.0168,.1048],
    [.0226,.1048],[.0264,.0997],[.0273,.0935],[.0331,.0935],
    [.0379,.1007]])
  const lip=ring(bead,nickel,[
    [0,.098],[.0067,.099],[.0125,.096],[.018,.088],
    [.0259,.086],[.0317,.086],[.035,.084]])
  const seal=ring(lip,trim,[
    [0,.085],[.003,.087],[.006,.086],[.007,.083]])
  const length=.5759
  const tube=k.turned({name:'tube',to:seal,m:white,sink:.006,
    steps:36,profile:[[0,.08],[length,.08]]})
  const r=.057
  const pitch=.464
  for(let i=0;i<6;i++){
    const phase=i*Math.PI/3
    const x=r*Math.sin(phase)
    const z=r*Math.cos(phase)
    const path=[]
    for(let j=0;j<=38;j++){
      const y=length*j/38
      const a=phase+y*2*Math.PI/pitch
      path.push([r*Math.sin(a)-x,y,r*Math.cos(a)-z])
    }
    k.pipe({name:'stripe',to:seal,right:x,ahead:z,
      m:i%2?blue:red,radius:.0295,path,smooth:false,sink:.006})
  }
  const topSeal=k.turned({name:'cap',to:tube,m:trim,sink:.006,
    steps:20,profile:[[0,.085],[.003,.088],[.007,.088],[.009,.086]]})
  const cuff=ring(topSeal,nickel,[
    [0,.0861],[.003,.0941],[.0071,.1011],[.014,.1031],
    [.0201,.1001],[.0241,.0931]])
  const recess=ring(cuff,trim,[
    [0,.0931],[.002,.094],[.0052,.094],[.0062,.0931]])
  const crown=ring(recess,chrome,[
    [0,.0931],[.0059,.1011],[.0139,.1051],[.0321,.1051],
    [.0401,.1021],[.0443,.0961],[.0472,.0901]])
  const dome=k.turned({name:'cap',to:crown,m:chrome,sink:.002,
    steps:20,profile:[[0,.0954],[.0045,.0974],[.0091,.0954],[.0154,.0854],[.0218,.0713],[.0263,.0583],[.03,.0502],[.0326,.0502],[.0354,.0553],[.04,.0553],[.0436,.0492]]})
  const socket=k.turned({name:'cap',to:dome,m:satin,sink:.002,
    steps:18,profile:[[0,.044],[.0046,.046],[.0083,.048],[.012,.046],[.0157,.042],[.0234,.042],[.0266,.046],[.0298,.05],[.0322,.049]]})
  const globe=[]
  for(let i=0;i<=14;i++){
    const a=Math.PI*i/14
    globe.push([.09*(1-Math.cos(a)),.09*Math.sin(a)])
  }
  k.turned({name:'ball',to:socket,m:glow,steps:26,
    sink:.01765,profile:globe})
}
