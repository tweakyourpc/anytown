export const title='Pub sign'
export default function shape(k){
  const iron=k.metal('#45433e')
  const edge=k.metal('#696355')
  const brass=k.metal('#b18a49')
  const oak=k.wood('#75432a')
  const bevel=k.wood('#a36940')
  const shadow=k.wood('#492b1e')
  const face=k.paint('#35634f')
  const plate=k.block({name:'bracket',to:k.wall,height:.785,right:-.454,
    wide:.042,tall:.54,deep:.12,soft:.005,sink:0,m:iron})
  for(const h of [.557,1.013]){
    for(const a of [-.039,.039]){
      const washer=k.turned({name:'bolt',to:plate,side:'right',height:h,
        ahead:a,steps:8,profile:[[0,.015],[.004,.015],[.006,.013]],
        sink:.001,m:edge})
      k.turned({name:'bolt',to:washer,side:'end',steps:6,
        profile:[[0,.01],[.007,.01],[.009,.008]],sink:.001,m:iron})
    }
  }
  const arm=k.block({name:'bracket',to:plate,side:'right',height:1.025,
    wide:.854,tall:.036,deep:.036,soft:.003,sink:.003,m:iron})
  k.block({name:'bracket',to:plate,side:'right',height:1.025,
    wide:.032,tall:.054,deep:.0584,soft:.003,sink:.002,m:edge})
  k.turned({name:'bracket',to:arm,side:'right',sink:.002,m:iron,steps:10,
    profile:[[0,.023],[.006,.026],[.013,.026],[.017,.017],[.024,.016],
      [.034,.023],[.044,.025],[.054,.019],[.059,.009]]})
  for(const x of [-.386,.386]){
    k.block({name:'bracket',to:arm,right:x,sink:.041,
      wide:.026,tall:.046,deep:.046,soft:.002,m:edge})
  }
  k.turned({name:'bracket',to:arm,right:.386,sink:.002,m:iron,steps:10,
    profile:[[0,.019],[.007,.021],[.012,.012],[.019,.01],[.028,.015],
      [.036,.015],[.045,.011],[.059,.002]]})
  const shoe=k.block({name:'bracket',to:plate,side:'right',height:.607,
    wide:.018,tall:.0697,deep:.0504,soft:.004,sink:.002,m:edge})
  for(const h of [.586,.628]){
    k.turned({name:'bolt',to:shoe,side:'right',height:h,sink:.001,
      steps:6,m:iron,profile:[[0,.007],[.0049,.007],[.0069,.005]]})
  }
  k.pipe({name:'scroll',to:shoe,side:'right',height:.607,radius:.011,
    end:.0055,m:iron,sink:.003,path:[[0,0,0],[.037,.022,0],
      [.08,.098,0],[.142,.284,0],[.188,.362,0],[.24,.398,0],
      [.285,.391,0],[.308,.361,0],[.3,.32,0],[.264,.307,0],
      [.242,.329,0],[.253,.347,0],[.267,.346,0]]})
  k.pipe({name:'scroll',to:arm,side:'bottom',right:.26,radius:.008,
    end:.0045,m:iron,path:[[0,0,0],[-.032,-.029,0],[-.083,-.113,0],
      [-.129,-.158,0],[-.18,-.175,0],[-.225,-.161,0],
      [-.246,-.128,0],[-.234,-.081,0],[-.193,-.069,0],
      [-.166,-.095,0],[-.181,-.123,0],[-.202,-.115,0]]})
  for(const x of [-.172,.26]){
    const clamp=k.block({name:'bracket',to:arm,side:'bottom',right:x,
      wide:.024,tall:.0469,deep:.046,sink:.041,soft:.002,m:edge})
    for(const side of ['front','back']){
      k.turned({name:'bolt',to:clamp,side,steps:8,sink:.001,m:iron,
        profile:[[0,.006],[.003,.006],[.005,.004],[.006,.001]]})
    }
  }
  function panel(inset){
    const w=.3-inset
    const r=.6025-inset
    const angle=Math.acos(w/r)*180/Math.PI
    return [[-w,-.375+inset],[w,-.375+inset],
      ...k.arc(0,-.2275,r,angle,180-angle,9)]
  }
  const board=k.sheet({name:'frame',right:.11,ahead:.06,facing:'front',
    outline:panel(0).map(([x,y])=>[x,y+.375]),thick:.0386,sink:0,m:oak})
  const faces={}
  for(const side of ['front','back']){
    const bed=k.sheet({name:'frame',to:board,side,height:.375,
      facing:'front',outline:panel(.006),thick:.0093,sink:.001,m:shadow})
    faces[side]=k.sheet({name:'signboard',to:bed,side,height:.375,
      facing:'front',outline:panel(.051),thick:.007,sink:.001,m:face})
    function rim(outer,inner,m,thick){
      const outside=panel(outer)
      const inside=panel(inner)
      const n=outside.length
      for(const [start,stop] of [[0,1],[1,2],[2,n-1],[n-1,n]]){
        const points=[]
        for(let i=start;i<=stop;i++)points.push(outside[i%n])
        for(let i=stop;i>=start;i--)points.push(inside[i%n])
        const xs=points.map(p=>p[0])
        const ys=points.map(p=>p[1])
        const cx=(Math.min(...xs)+Math.max(...xs))/2
        const cy=(Math.min(...ys)+Math.max(...ys))/2
        const rail=k.sheet({name:'frame',to:bed,side,right:cx,height:.375+cy,
          facing:'front',outline:points.map(([x,y])=>[x-cx,y-cy]),
          thick,sink:.001,m})
        if(outer===.023 && start===0){
          for(const x of [-.242,.242]){
            k.turned({name:'bolt',to:rail,side,right:x,height:.0325,
              steps:8,sink:.001,m:brass,
              profile:[[0,.0055],[.003,.0055],[.004,.004]]})
          }
        }
      }
    }
    rim(.006,.012,bevel,.009)
    rim(.012,.017,shadow,.012)
    rim(.017,.023,bevel,.017)
    rim(.023,.042,oak,.020)
    rim(.042,.047,bevel,.016)
    rim(.047,.052,brass,.011)
  }
  const strapOutline=[
    [-.019,.054],[-.019,.015],[-.014,.005],[-.014,-.015],
    [-.018,-.026],[-.016,-.038],[-.009,-.047],[0,-.054],
    [.009,-.047],[.016,-.038],[.018,-.026],[.014,-.015],
    [.014,.005],[.019,.015],[.019,.054]
  ]
  for(const x of [-.2,.2]){
    const straps=[]
    for(const side of ['front','back']){
      const strap=k.sheet({name:'bracket',to:faces[side],side,right:x,
        height:.657,facing:'front',outline:strapOutline,
        thick:.0224,sink:.003,m:iron})
      straps.push(strap)
      for(const h of [.626,.682]){
        const seat=k.turned({name:'bolt',to:strap,side,height:h,
          steps:8,sink:.001,m:edge,profile:[[0,.01],[.003,.01],[.004,.008]]})
        k.turned({name:'bolt',to:seat,side:'end',sink:.001,
          steps:8,m:brass,profile:[[0,.0075],[.002,.0075],[.004,.0055],[.005,.002]]})
      }
      k.block({name:'ring',to:strap,side:'top',sink:.005,
        wide:.029,tall:.023,deep:.023,soft:.002,m:edge})
    }
    const anchor=.11+x-(-.433-.003+.427)
    k.block({name:'ring',to:arm,right:anchor,sink:.039,
      wide:.029,tall:.042,deep:.042,soft:.003,m:edge})
    k.pipe({name:'ring',to:straps[0],side:'top',sink:.004,
      radius:.008,m:edge,path:[[0,0,0],[0,.032,-.001],
        [0,.283,-.016],[0,.316,-.017],[0,.335,-.024],
        [0,.344,-.038],[0,.344,-.049],[0,.335,-.063],
        [0,.316,-.07],[0,.283,-.071],[0,.032,-.086],[0,0,-.087]]})
  }
}
