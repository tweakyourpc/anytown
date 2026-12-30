export const title='Window'
export default function shape(k){
  const ivory=k.paint('#e5dfd1'),trim=k.paint('#f4eee1'),shade=k.paint('#c9c3b4')
  const putty=k.paint('#dad5c8'),room=k.plain('#526b76'),glass=k.glass()
  const brass=k.metal('#b28a4d'),bronze=k.metal('#715532'),nail=k.metal('#99998f')
  function board(name,to,right,height,wide,tall,deep,m,soft=.003,sink=0){
    return k.block({name,to,side:'front',right,height,wide,tall,deep,m,soft,sink})
  }
  function wall(name,height,wide,tall,deep,m,soft=.003){
    return board(name,k.wall,0,height,wide,tall,deep,m,soft)
  }
  const back=wall('backing',.995,1.116,1.81,.018,room,.002)
  const apron=wall('apron',.026,1.136,.052,.096,ivory,.004)
  board('apron bead',apron,0,.034,1.15,.018,.019,trim,.005)
  board('apron fillet',apron,0,.014,1.128,.009,.009,ivory,.002)
  const sill=wall('sill',.077,1.24,.062,.212,ivory,.005)
  k.sheet({name:'sill',to:sill,side:'top',m:trim,facing:'side',thick:1.24,ahead:.014,sink:0,
    outline:[[-.12,0],[.12,0],[.12,.007],[.117,.011],[.11,.013],[-.116,.038],[-.12,.038]]})
  board('sill lip',sill,0,.093,1.236,.03,.025,trim,.005)
  board('sill bead',sill,0,.063,1.224,.012,.012,ivory,.003)
  const head=board('lintel',back,0,1.832,1.16,.136,.104,ivory)
  board('head bead',head,0,1.779,1.158,.023,.014,trim,.005)
  board('lintel',head,0,1.863,1.176,.016,.018,trim,.003)
  const bed=board('crown bed',head,0,1.88,1.194,.018,.028,ivory,.004)
  board('crown moulding',bed,0,1.885,1.206,.012,.009,trim,.005)
  const crown=wall('lintel',1.9,1.24,.034,.159,ivory,.004)
  board('crown bead',crown,0,1.906,1.224,.018,.016,trim,.006)
  const cap=wall('drip cap',1.924,1.24,.032,.189,ivory,.004)
  k.sheet({name:'drip cap',to:cap,side:'top',facing:'side',thick:1.24,m:trim,sink:0,
    outline:[[-.0945,0],[.0945,0],[.0945,.005],[.09,.009],[-.0945,.02]]})
  board('drip bead',cap,0,1.93,1.234,.014,.009,trim,.003)
  const lowerPane=board('glass',back,0,.559,.918,.842,.011,glass,.001)
  const upperPane=board('glass',back,0,1.372,.918,.784,.0582,glass,.001)
  const lower=k.frame({name:'sash',to:lowerPane,side:'front',height:.559,
    wide:.918,tall:.842,deep:.0472,bar:.062,m:ivory,sink:0})
  const upper=k.frame({name:'sash',to:upperPane,side:'front',height:1.344,
    wide:.918,tall:.84,deep:.0472,bar:.062,m:trim,sink:0})
  for(const [frame,pane,mid,clear] of [
    [lower,lowerPane,.559,.718],[upper,upperPane,1.344,.716]
  ]){
    const pitch=.274,bar=.026,h=(clear-bar)/2
    const cross=board('muntin',pane,0,mid,.794,bar,.036,ivory,.003)
    board('muntin',cross,0,mid,.794,.014,.011,trim,.004)
    for(const s of [-1,1]){
      const x=s*pitch/2
      for(const t of [-1,1]){
        const y=mid+t*(h+bar)/2
        const stile=board('muntin',pane,x,y,bar,h,.036,ivory,.003)
        board('muntin',stile,0,y,.014,h+.012,.011,trim,.004)
        board('glazing bead',pane,s*.391,y,.012,h,.024,putty,.003)
      }
      board('sash',frame,s*.402,mid,.014,clear,.009,trim,.004)
      for(const [cx,w] of [[-.2735,.247],[0,.248],[.2735,.247]]){
        board('glazing bead',pane,cx,mid+s*(clear/2-.006),w,.012,.024,putty,.003)
      }
    }
  }
  board('sash',upper,0,1.708,.794,.012,.009,trim,.004)
  const meeting=board('sash',upper,0,.955,.892,.046,.011,ivory,.003)
  board('sash',meeting,0,.974,.794,.009,.007,trim,.003)
  board('meeting bead',meeting,0,.937,.888,.011,.008,trim,.004)
  const lowerMeeting=board('sash',lower,0,.916,.874,.016,.033,ivory,.003)
  board('rail bead',lowerMeeting,0,.918,.866,.008,.006,trim,.003)
  const bottomRail=board('sash',lower,0,.169,.892,.062,.012,ivory,.003)
  board('sash',bottomRail,0,.195,.794,.01,.008,trim,.003)
  board('rail bead',bottomRail,0,.155,.886,.01,.006,trim,.002)
  for(const s of [-1,1]){
    const jamb=board('casing',back,s*.52,.952,.12,1.624,.104,ivory,.004)
    board('casing',jamb,s*.046,.952,.018,1.62,.012,trim,.004)
    board('casing',jamb,-s*.043,.952,.024,1.62,.014,trim,.005)
    const track=board('sash track',lower,s*.447,.532,.024,.782,.04,shade,.002)
    board('parting bead',track,-s*.008,.532,.011,.78,.012,ivory,.004)
    const stop=board('blind stop',jamb,-s*.061,.952,.038,1.624,.03,trim,.008)
    board('stop bead',stop,-s*.011,.952,.013,1.614,.008,ivory,.005)
    const shoe=board('casing',jamb,0,.185,.117,.083,.019,trim,.004)
    board('shoe bead',shoe,0,.217,.119,.014,.008,ivory,.003)
    for(const h of [.256,.716,1.207,1.705]){
      k.turned({name:'nail',to:jamb,side:'front',right:s*.012,height:h,m:nail,sink:.001,steps:10,
        profile:[[0,.0045],[.003,.0045],[.004,.0035]]})
    }
    for(const h of [1.804,1.842]){
      k.turned({name:'nail',to:head,side:'front',right:s*.521,height:h,m:nail,sink:.001,steps:10,
        profile:[[0,.0045],[.003,.0045],[.004,.003]]})
    }
  }
  const topStop=board('blind stop',head,0,1.763,.918,.036,.03,trim,.007)
  board('stop bead',topStop,0,1.752,.892,.013,.008,ivory,.004)
  const plate=board('lock',meeting,0,.955,.134,.04,.009,bronze,.006)
  const face=board('lock',plate,0,.955,.126,.035,.006,brass,.005)
  for(const s of [-1,1]){
    const screw=k.turned({name:'lock screw',to:face,side:'front',right:s*.051,height:.955,
      m:brass,sink:.001,steps:12,profile:[[0,.0055],[.003,.0055],[.005,.004]]})
    board('screw slot',screw,0,.955,.007,.0015,.003,bronze,.0004,.002)
  }
  const hub=k.turned({name:'lock',to:face,side:'front',height:.955,right:-.009,m:brass,sink:.001,steps:20,
    profile:[[0,.017],[.004,.018],[.007,.016],[.008,.012],[.015,.012],[.018,.014],[.021,.012]]})
  const lever=k.pipe({name:'lock',to:hub,side:'end',m:brass,radius:.0075,end:.009,
    path:[[0,0,0],[.013,.003,.004],[.028,.01,.007],[.044,.013,.008],[.055,.012,.007]]})
  k.turned({name:'lock',to:lever,side:'end',m:brass,steps:16,sink:.002,
    profile:[[0,.008],[.003,.01],[.008,.011],[.012,.01],[.015,.007],[.017,.003]]})
}
