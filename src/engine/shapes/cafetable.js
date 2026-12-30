export const title='Café table'
export default function shape(k){
  const iron=k.paint('#39453e')
  const enamel=k.paint('#316451')
  const brass=k.metal('#a88650')
  const marble=k.stone('#e8e4dc')
  const rubber=k.plain('#292b29')
  const wood=k.wood('#925e36')
  const boards=['#bd8751','#b6804c','#c18c56','#b9824d'].map(c=>k.wood(c))
  const base=k.turned({
    name:'column',m:iron,sink:0,steps:16,
    profile:[[0,.047],[.009,.054],[.026,.054],[.034,.046],[.075,.046],[.096,.063],[.116,.068],[.136,.061],[.161,.049]]
  })
  for(let i=0;i<3;i++){
    const a=(i*120+30)*Math.PI/180
    const x=Math.sin(a),z=Math.cos(a)
    const pad=k.turned({
      name:'foot',m:iron,right:.262*x,ahead:.262*z,sink:0,steps:10,
      profile:[[0,.022],[.006,.025],[.014,.023],[.023,.016],[.032,.015]]
    })
    k.pipe({
      name:'foot',to:pad,m:iron,sink:.005,radius:.016,end:.026,
      path:[[0,0,0],[-.023*x,.006,-.023*z],
        [-.096*x,.064,-.096*z],[-.163*x,.091,-.163*z],
        [-.222*x,.09,-.222*z]]
    })
    k.pipe({
      name:'foot',to:pad,m:iron,sink:.008,radius:.015,end:.011,
      path:[[0,0,0],[.022*x,.006,.022*z],[.043*x,.031,.043*z]]
    })
    k.turned({
      name:'foot',to:pad,m:iron,sink:.006,steps:8,
      profile:[[0,.016],[.008,.018],[.017,.01]]
    })
  }
  const shaft=k.turned({
    name:'column',to:base,m:iron,sink:0,steps:16,
    profile:[[0,.049],[.009,.053],[.018,.052],[.026,.044],[.05,.036],[.115,.028],[.352,.024],[.382,.028],[.401,.039],[.417,.041],[.43,.037]]
  })
  const collar=k.turned({
    name:'column',to:shaft,m:brass,sink:0,steps:16,
    profile:[[0,.037],[.003,.041],[.01,.041],[.013,.038]]
  })
  const spider=k.turned({
    name:'column',to:collar,m:iron,sink:0,steps:16,
    profile:[[0,.038],[.018,.045],[.046,.061],[.062,.083],[.074,.119],[.078,.15],[.088,.153]]
  })
  const edge=k.turned({
    name:'top',to:spider,m:brass,sink:0,steps:48,
    profile:[[0,.284],[.004,.298],[.007,.3],[.015,.3],[.018,.296]]
  })
  k.turned({
    name:'top',to:edge,m:marble,sink:.003,steps:48,
    profile:[[0,.294],[.004,.298],[.027,.298],[.031,.296],[.033,.291]]
  })
  for(const s of [-1,1]){
    const cx=s*.666,cz=-s*.168
    const angle=Math.atan2(.168,.666)
    const c=Math.cos(angle),d=Math.sin(angle)
    function offset(x,z){
      return {right:x*c+z*d,ahead:z*c-x*d}
    }
    function point(x,y,z){
      return [x*c+z*d,y,z*c-x*d]
    }
    let support
    for(const u of [-1,1]) for(const v of [-1,1]){
      const p=offset(u*.178,v*.179)
      const shoe=k.turned({
        name:'leg',m:rubber,right:cx+p.right,ahead:cz+p.ahead,
        sink:0,steps:8,
        profile:[[0,.0129],[.0025,.0149],[.0075,.0139],[.0099,.011]]
      })
      const leg=k.pipe({
        name:'leg',to:shoe,m:enamel,sink:.002,radius:.0068,smooth:false,
        path:[[0,0,0],point(-u*.063,.4035,-v*.064)]
      })
      if(u===-1 && v===-1) support=leg.tip
      if(u===-1){
        k.pipe({
          name:'chair',to:leg.at(.5),m:enamel,sink:0,radius:.0065,
          path:[[0,0,0],point(.054,-.026,v*.011),
            point(.1465,-.034,v*.024),point(.239,-.026,v*.011),
            point(.293,0,0)]
        })
      }
      if(v===-1){
        k.pipe({
          name:'chair',to:leg.at(.5),m:enamel,sink:0,radius:.0065,
          path:[[0,0,0],point(u*.011,-.026,.054),
            point(u*.024,-.034,.147),point(u*.011,-.026,.24),
            point(0,0,.294)]
        })
      }
    }
    const rim=k.turned({
      name:'chair',to:support,...offset(.115,.115),m:enamel,sink:0,
      steps:32,profile:[[0,.184],[.0024,.208],[.008,.208],[.0104,.2]]
    })
    const seat=k.turned({
      name:'seat',to:rim,m:wood,sink:0,steps:32,
      profile:[[0,.195],[.004,.202],[.012,.202],[.018,.196]]
    })
    for(let j=-5;j<=5;j++){
      const z=j*.035
      const outline=[]
      for(const side of [1,-1]){
        for(const n of [-1,0,1]){
          const dz=side*n*.01625
          const half=Math.sqrt(.196**2-(z+dz)**2)
          const p=offset(side*half,dz)
          outline.push([p.right,p.ahead])
        }
      }
      const slat=k.sheet({
        name:'seat',to:seat,m:boards[(j+5)%4],...offset(0,z),
        sink:0,facing:'top',thick:.009,outline
      })
      if(j%2===0){
        const x=Math.sqrt(.175**2-z*z)
        for(const side of [-1,1]){
          k.turned({
            name:'seat',to:slat,m:brass,...offset(side*x,0),
            sink:.001,steps:6,
            profile:[[0,.0045],[.003,.004],[.004,.0025]]
          })
        }
      }
    }
    for(const v of [-1,1]){
      const socket=k.turned({
        name:'chair',to:rim,m:enamel,...offset(s*.132,v*.158),
        sink:.009,steps:10,
        profile:[[.015,0],[.019,.004],[.019,.012],[.015,.017],[.013,.029]]
      })
      const ferrule=k.turned({
        name:'chair',to:socket,m:brass,sink:.003,steps:10,
        profile:[[0,.013],[.002,.015],[.008,.015],[.01,.012]]
      })
      const lower=k.pipe({
        name:'back',to:ferrule,m:enamel,radius:.0094,sink:.003,
        path:[[0,0,0],point(s*.012,.036,v*.003),
          point(s*.046,.105,v*.007),point(s*.074,.182,v*.005)]
      })
      const upper=k.pipe({
        name:'back',to:lower.tip,m:enamel,radius:.0094,sink:0,
        path:[[0,0,0],point(s*.016,.06,-v*.002),
          point(s*.025,.119,-v*.009)]
      })
      if(v===-1){
        k.pipe({
          name:'back',to:lower.tip,m:enamel,radius:.009,sink:0,
          path:[[0,0,0],point(s*.019,.006,.043),
            point(s*.036,.012,.103),point(s*.041,.014,.163),
            point(s*.036,.012,.223),point(s*.019,.006,.283),
            point(0,0,.326)]
        })
        k.pipe({
          name:'back',to:upper.tip,m:enamel,radius:.009,sink:0,
          path:[[0,0,0],point(s*.016,.006,.041),
            point(s*.029,.013,.097),point(s*.033,.015,.154),
            point(s*.029,.013,.211),point(s*.016,.006,.267),
            point(0,0,.308)]
        })
        k.pipe({
          name:'back',to:upper.tip,m:enamel,radius:.0094,sink:0,
          path:[[0,0,0],point(s*.008,.056,.01),
            point(s*.017,.108,.041),point(s*.023,.145,.092),
            point(s*.025,.1614,.154),point(s*.023,.145,.216),
            point(s*.017,.108,.267),point(s*.008,.056,.298),
            point(0,0,.308)]
        })
      }
    }
    for(const v of [-1,1]){
      k.turned({
        name:'chair',to:rim,side:v===1?'front':'back',height:.417,
        m:brass,sink:.003,steps:8,
        profile:[[0,.006],[.0051,.006],[.0072,.0035]]
      })
    }
  }
}
