export const title='Street clock'
export default function shape(k,minute=608){
  const iron=k.paint('#20483c'),edge=k.paint('#112f29')
  const gold=k.metal('#b59650'),brass=k.metal('#96783e')
  const black=k.paint('#111515'),white=k.paint('#f5f2e5')
  const base=k.block({name:'base',m:edge,wide:.9,deep:.9,tall:.065,soft:.012,sink:0})
  const step=k.block({name:'base',to:base,m:iron,wide:.8,deep:.8,tall:.095,soft:.009,sink:0})
  const lip=k.block({name:'base',to:step,m:edge,wide:.735,deep:.735,tall:.045,soft:.008,sink:0})
  for(const right of [-.295,.295])for(const ahead of [-.295,.295]){
    const washer=k.turned({name:'washer',to:lip,right,ahead,m:edge,steps:8,sink:0,
      profile:[[0,.032],[.008,.032]]})
    k.turned({name:'anchor',to:washer,m:brass,steps:6,sink:0,
      profile:[[0,.022],[.013,.022],[.017,.018]]})
  }
  const plinth=k.turned({name:'plinth',to:lip,m:iron,steps:24,sink:0,
    profile:[[0,.346],[.028,.346],[.044,.331],[.075,.3],[.135,.254],[.17,.236],[.205,.228],[.31,.228],[.345,.21]]})
  const foot=k.turned({name:'ring',to:plinth,m:edge,steps:20,sink:0,
    profile:[[0,.205],[.012,.215],[.026,.218],[.04,.21],[.07,.21],[.084,.204],[.1,.184],[.115,.18]]})
  const footGold=k.turned({name:'ring',to:foot,m:gold,steps:20,sink:0,
    profile:[[0,.198],[.003,.205],[.014,.205],[.018,.198]]})
  const bell=k.turned({name:'plinth',to:footGold,m:iron,steps:20,sink:0,
    profile:[[0,.179],[.023,.18],[.045,.169],[.08,.143],[.126,.124],[.18,.116],[.202,.117],[.215,.128],[.23,.128],[.242,.117]]})
  const lower=k.turned({name:'ring',to:bell,m:gold,steps:20,sink:0,
    profile:[[0,.115],[.004,.121],[.014,.121],[.018,.115]]})
  const column=k.turned({name:'column',to:lower,m:iron,steps:24,sink:0,
    profile:[[0,.111],[.035,.111],[.065,.101],[.13,.099],[1.69,.069],[1.728,.07],[1.758,.08]]})
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.sin(a),z=Math.cos(a)
    k.pipe({name:'flute',to:lower,m:iron,radius:.012,end:.008,smooth:false,sink:0,
      path:[[x*.103,0,z*.103],[x*.098,.07,z*.098],[x*.068,1.69,z*.068]]})
  }
  const middle=k.turned({name:'ring',to:column,m:edge,steps:16,sink:.938,
    profile:[[0,.089],[.012,.103],[.026,.103],[.042,.095],[.078,.095],[.092,.102],[.105,.102],[.118,.088]]})
  k.turned({name:'ring',to:middle,m:gold,steps:16,sink:.075,
    profile:[[0,.096],[.003,.099],[.016,.099],[.019,.096]]})
  const neck=k.turned({name:'ring',to:column,m:edge,steps:16,sink:0,
    profile:[[0,.08],[.009,.093],[.023,.098],[.044,.087],[.068,.087],[.078,.098],[.09,.1]]})
  const collar=k.turned({name:'ring',to:neck,m:gold,steps:16,sink:0,
    profile:[[0,.099],[.004,.105],[.015,.105],[.019,.099]]})
  const capital=k.turned({name:'plinth',to:collar,m:iron,steps:20,sink:0,
    profile:[[0,.098],[.024,.1],[.052,.11],[.087,.135],[.115,.17],[.13,.202],[.148,.215],[.16,.215],[.17,.205]]})
  const table=k.block({name:'plinth',to:capital,m:edge,wide:.58,deep:.58,tall:.055,soft:.009,sink:0})
  const ledge=k.block({name:'plinth',to:table,m:iron,wide:.89,deep:.89,tall:.05,soft:.008,sink:0})
  const head=k.block({name:'head',to:ledge,m:iron,wide:.8,deep:.8,tall:.8,soft:.014,sink:0})
  const h=3.485
  const numerals=['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI']
  for(const side of ['front','right','back','left']){
    const front=side==='front'||side==='back'
    const sign=side==='front'||side==='left'?1:-1
    const offset=x=>front?{right:sign*x}:{ahead:sign*x}
    const facing=front?'front':'side'
    k.turned({name:'ring',to:head,side,height:h,m:black,steps:48,sink:0,
      profile:[[0,.36],[.008,.376],[.021,.373],[.03,.357],[.03,.342],[.024,.334],[.012,.334]]})
    const face=k.turned({name:'face',to:head,side,height:h,m:white,steps:48,sink:0,
      profile:[[0,.336],[.014,.336]]})
    function plate(name,to,angle,x,y,points,thick,sink){
      const a=angle*Math.PI/180,u=Math.sin(a),v=Math.cos(a)
      const outline=points.map(([dx,dy])=>[sign*(dx*v+dy*u),dy*v-dx*u])
      if(sign<0)outline.reverse()
      return k.sheet({name,to,side,...offset(x*v+y*u),height:h+y*v-x*u,
        facing,outline,thick,m:black,sink})
    }
    for(let i=0;i<60;i++){
      const hour=i%5===0
      const w=hour?.006:.003,l=hour?.013:.007
      plate(hour?'hour marker':'minute marker',face,i*6,0,.323-l,
        [[-w,-l],[w,-l],[w,l],[-w,l]],.005,.001)
    }
    for(let i=0;i<12;i++){
      const numeral=numerals[i]
      const widths=Array.from(numeral,c=>c==='I'?.011:.036)
      const gap=.007
      let left=-(widths.reduce((sum,w)=>sum+w,0)+gap*(numeral.length-1))/2
      for(let j=0;j<numeral.length;j++){
        const letter=numeral[j],w=widths[j],x=left+w/2
        let outline
        if(letter==='I'){
          outline=[[-.0055,-.032],[.0055,-.032],[.0055,.032],[-.0055,.032]]
        }else if(letter==='V'){
          outline=[[-.004,-.032],[.004,-.032],[.018,.032],
            [.012,.032],[.001,-.015],[-.008,.032],[-.019,.032]]
        }else{
          outline=[[-.018,-.032],[-.011,-.032],[-.001,-.009],
            [.009,-.032],[.02,-.032],[.005,.002],[.018,.032],
            [.011,.032],[.001,.009],[-.009,.032],[-.02,.032],[-.005,-.002]]
        }
        plate('numeral',face,i*30,x,.255,outline,.005,.001)
        left+=w+gap
      }
    }
    const hub=k.turned({name:'pivot',to:face,side:'end',m:black,steps:12,sink:0,
      profile:[[0,.027],[.017,.027],[.021,.023]]})
    for(const [angle,length,width,depth] of [[minute/2,.209,.019,.007],[minute%60*6,.289,.011,.014]]){
      const center=(length-.042)/2
      const blade=[[-width*.55,-.042],[width*.55,-.042],[width*.46,.045],
        [width*.48,length*.48],[width,length*.65],[width*.48,length*.82],
        [0,length],[-width*.48,length*.82],[-width,length*.65],
        [-width*.48,length*.48],[-width*.46,.045]]
      plate('hand',hub,angle,0,center,blade.map(([x,y])=>[x,y-center]),.006,.021-depth)
    }
    k.turned({name:'pivot cap',to:hub,side:'end',m:gold,steps:12,sink:0,
      profile:[[0,.019],[.004,.021],[.01,.011]]})
    for(const x of [-.348,.348])for(const y of [-.348,.348]){
      const boss=k.turned({name:'rosette',to:head,side,...offset(x),height:h+y,m:edge,steps:8,sink:0,
        profile:[[0,.028],[.013,.021]]})
      k.turned({name:'stud',to:boss,side:'end',m:brass,steps:6,sink:0,
        profile:[[0,.012],[.008,.009]]})
    }
  }
  const cornice=k.block({name:'crown',to:head,m:edge,wide:.86,deep:.86,tall:.045,soft:.007,sink:0})
  const bead=k.block({name:'ring',to:cornice,m:gold,wide:.872,deep:.872,tall:.01,soft:.003,sink:0})
  const eave=k.block({name:'crown',to:bead,m:iron,wide:.9,deep:.9,tall:.025,soft:.006,sink:0})
  const curb=k.block({name:'crown',to:eave,m:edge,wide:.79,deep:.79,tall:.024,soft:.006,sink:0})
  const roof=k.turned({name:'crown',to:curb,m:iron,steps:24,sink:0,
    profile:[[0,.386],[.012,.386],[.024,.368],[.04,.329],[.065,.281],[.096,.229],[.129,.183],[.16,.148],[.183,.133],[.216,.119]]})
  const socket=k.turned({name:'ring',to:roof,m:gold,steps:16,sink:0,
    profile:[[0,.091],[.006,.096],[.016,.096],[.025,.069]]})
  k.turned({name:'finial',to:socket,m:iron,steps:16,sink:0,
    profile:[[0,.069],[.012,.075],[.025,.06],[.046,.047],[.061,.054],[.08,.069],[.103,.074],[.126,.065],[.145,.045],[.158,.024],[.17,.012]]})
}
