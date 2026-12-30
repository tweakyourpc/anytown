export const title='Shop door'
export default function shape(k){
  const green=k.paint('#305f43'),dark=k.paint('#204733'),shade=k.paint('#153525')
  const edge=k.paint('#4b7655'),field=k.paint('#39694b'),putty=k.paint('#9a9b80')
  const brass=k.metal('#a17b43'),bright=k.metal('#c59c59'),aged=k.metal('#72532e')
  const worn=k.metal('#b18a50'),stone=k.stone('#a39b8c'),glass=k.glass()
  const black=k.plain('#211f19')
  function wall(name,m,right,height,wide,tall,deep,soft=0){
    return k.block({name,m,to:k.wall,right,height,wide,tall,deep,soft,sink:0})
  }
  function face(to,name,m,right,height,wide,tall,deep,soft=0){
    return k.block({name,m,to,side:'front',right,height,wide,tall,deep,soft,sink:0})
  }
  function rim(to,name,m,wide,tall,bar,deep,height){
    return k.frame({name,m,to,side:'front',wide,tall,bar,deep,height,sink:0})
  }
  function stud(to,right,height,m=aged){
    return k.turned({name:'screw',to,side:'front',right,height,m,steps:6,sink:0,
      profile:[[0,.0045],[.002,.0045],[.0035,.003]]})
  }
  function round(to,name,m,height,profile,steps=12){
    return k.turned({name,to,side:'front',height,profile,steps,m,sink:0})
  }
  const sill=wall('threshold',stone,0,.04,1.2,.08,.22,.005)
  const weather=k.block({name:'threshold',to:sill,m:aged,wide:1.008,tall:.006,
    deep:.038,ahead:.048,sink:0})
  for(const a of [-.011,0,.011]){
    k.block({name:'threshold',to:weather,m:worn,wide:1.002,tall:.004,
      deep:.005,ahead:a,sink:0})
  }
  const jambs=[]
  for(const s of [-1,1]){
    const jamb=wall('frame',green,s*.5525,1.49,.095,2.82,.156)
    jambs.push(jamb)
    const casing=face(jamb,'frame',dark,s*.028,1.584,.035,2.632,.016)
    face(casing,'frame',edge,-s*.005,1.584,.017,2.632,.008,.002)
    face(casing,'frame',green,s*.011,1.584,.007,2.632,.005)
    face(jamb,'frame',shade,-s*.024,1.584,.01,2.632,.006)
    const stop=face(jamb,'frame',green,-s*.039,1.584,.015,2.632,.013)
    face(stop,'frame',edge,-s*.003,1.584,.006,2.632,.005)
    const foot=face(jamb,'frame',green,0,.166,.095,.172,.029,.003)
    face(foot,'frame',dark,0,.096,.095,.024,.006)
    face(foot,'frame',edge,0,.242,.095,.016,.008)
    face(jamb,'frame',edge,0,.26,.095,.016,.033)
  }
  const top=wall('transom',green,0,2.854,1.01,.092,.156)
  face(top,'frame',edge,0,2.879,1.01,.027,.019)
  face(top,'frame',shade,0,2.855,1.01,.009,.006)
  face(top,'transom',dark,0,2.827,1.01,.024,.013)
  const cross=wall('transom',green,0,2.335,1.01,.11,.157)
  const cap=face(cross,'transom',green,0,2.364,1.01,.041,.023,.003)
  face(cap,'transom',edge,0,2.374,1.01,.015,.007)
  face(cross,'transom',shade,0,2.334,1.01,.011,.008)
  face(cross,'transom',dark,0,2.307,1.01,.032,.015)
  face(cross,'transom',edge,0,2.288,1.01,.008,.019)
  const fan=wall('pane',glass,0,2.599,1.01,.418,.096)
  const sash=rim(fan,'transom',green,1.01,.418,.028,.058,2.599)
  rim(sash,'transom',edge,.998,.406,.009,.008,2.599)
  const fanBead=rim(fan,'transom',dark,.954,.362,.012,.034,2.599)
  rim(fanBead,'transom',green,.95,.358,.008,.007,2.599)
  rim(fan,'transom',putty,.93,.338,.006,.012,2.599)
  for(const s of [-1,1]){
    const bar=face(fan,'transom',dark,s*.264,2.599,.03,.326,.035)
    const crown=face(bar,'transom',green,0,2.599,.021,.326,.01)
    face(crown,'transom',edge,0,2.599,.009,.326,.005)
  }
  const stiles=[]
  for(const s of [-1,1]){
    const stile=wall('stile',green,s*.44,1.18,.12,2.2,.125)
    stiles.push(stile)
    face(stile,'stile',dark,s*.053,1.18,.008,2.19,.005)
    face(stile,'stile',edge,-s*.052,1.582,.009,1.128,.006)
  }
  const lower=wall('rail',green,0,.199,.76,.238,.125)
  const middle=wall('rail',green,0,.923,.76,.19,.125)
  const upper=wall('rail',green,0,2.213,.76,.134,.125)
  face(upper,'rail',dark,0,2.258,.76,.016,.006)
  face(upper,'rail',edge,0,2.245,.76,.008,.009)
  const light=wall('pane',glass,0,1.582,.76,1.128,.077)
  const bead=rim(light,'frame',green,.76,1.128,.022,.058,1.582)
  rim(bead,'frame',edge,.752,1.12,.009,.007,1.582)
  const rebate=rim(light,'frame',dark,.716,1.084,.013,.035,1.582)
  rim(rebate,'frame',green,.712,1.08,.008,.007,1.582)
  rim(light,'frame',putty,.69,1.058,.006,.012,1.582)
  const mullion=wall('stile',green,0,.573,.074,.51,.125)
  for(const s of [-1,1]){
    face(mullion,'stile',dark,s*.03,.573,.007,.51,.005)
    const panel=wall('panel',shade,s*.2085,.573,.343,.51,.095)
    const border=rim(panel,'panel',green,.343,.51,.032,.036,.573)
    rim(border,'panel',edge,.333,.5,.011,.008,.573)
    rim(border,'panel',dark,.308,.475,.01,.005,.573)
    const bevel=face(panel,'panel',dark,0,.573,.265,.432,.012)
    const raised=face(bevel,'panel',green,0,.573,.249,.416,.011)
    face(raised,'panel',field,0,.573,.227,.394,.009,.003)
    face(raised,'panel',edge,0,.775,.235,.007,.005)
    face(raised,'panel',dark,0,.371,.235,.007,.004)
  }
  face(middle,'rail',dark,0,.844,.76,.019,.006)
  face(middle,'rail',edge,0,.855,.76,.006,.009)
  face(middle,'rail',dark,0,1.002,.76,.009,.005)
  face(middle,'rail',edge,0,1.011,.76,.007,.009)
  const kick=face(lower,'kickplate',brass,0,.195,.942,.176,.006,.002)
  face(kick,'kickplate',worn,0,.277,.932,.006,.003)
  face(kick,'kickplate',aged,0,.113,.932,.006,.003)
  for(const x of k.spread(5,-.452,.452)){
    for(const h of [.128,.262]) stud(kick,x,h)
  }
  for(let i=0;i<12;i++){
    const x=k.vary(3*i+20,-.36,.36)
    const h=k.vary(3*i+21,.143,.238)
    const w=k.vary(3*i+22,.018,.076)
    k.sheet({name:'wear',to:kick,side:'front',right:x,height:h,
      facing:'front',thick:.003,sink:0,m:i%4===0?aged:worn,
      outline:[[-w/2,-.0015],[-w*.18,.0015],[w/2,.003],[w*.23,0]]})
  }
  const slot=face(middle,'mail slot',aged,0,.929,.338,.102,.008,.004)
  const plate=face(slot,'mail slot',brass,0,.929,.328,.092,.005)
  const mouth=face(plate,'mail slot',black,0,.927,.274,.05,.004)
  const flap=face(mouth,'mail slot',worn,0,.933,.265,.036,.006,.002)
  face(flap,'mail slot',bright,0,.918,.261,.006,.005)
  const pivot=face(plate,'mail slot',bright,0,.961,.276,.009,.009)
  for(const s of [-1,1]){
    stud(plate,s*.15,.929)
    face(pivot,'mail slot',aged,s*.124,.961,.019,.013,.004)
  }
  const pull=stiles[1]
  const mounts=[]
  for(const h of [1.085,1.545]){
    const rose=round(pull,'handle',brass,h,
      [[0,.046],[.004,.046],[.007,.042],[.007,.036],[.011,.033],[.012,.023]])
    for(const s of [-1,1]){
      k.turned({name:'screw',to:rose,side:'front',right:s*.029,height:h,m:aged,
        steps:6,sink:.003,profile:[[0,.004],[.004,.004],[.006,.003]]})
    }
    const arm=k.turned({name:'handle',to:rose,side:'end',m:brass,steps:10,sink:0,
      profile:[[0,.021],[.006,.021],[.012,.015],[.018,.013],[.045,.013],[.051,.017],[.057,.017]]})
    mounts.push(arm)
    k.turned({name:'handle',to:arm,side:'end',m:bright,steps:12,sink:0,
      profile:[[0,.017],[.005,.022],[.011,.024],[.017,.022],[.023,.016],[.026,.006]]})
  }
  const grip=k.pipe({name:'handle',to:mounts[0],side:'end',m:worn,radius:.015,sink:0,
    smooth:false,path:[[0,0,.006],[0,.46,.006]]})
  for(const t of [.08,.88]){
    k.turned({name:'handle',to:grip.at(t),side:'end',m:bright,steps:10,sink:0,
      profile:[[0,.0155],[.003,.018],[.006,.018],[.009,.016],[.015,.016],[.018,.018],[.021,.018],[.024,.0155]]})
  }
  const lock=round(pull,'lock',brass,.918,
    [[0,.034],[.004,.034],[.007,.031],[.009,.024],[.009,.018],[.013,.017]])
  k.turned({name:'keyhole',to:lock,side:'end',m:black,steps:8,sink:0,
    profile:[[0,.006],[.003,.006]]})
  face(lock,'keyhole',black,0,.91,.005,.014,.003)
  for(const h of [.407,1.18,2.043]){
    const strap=face(stiles[0],'hinge',aged,-.027,h,.066,.134,.006)
    const leaf=face(strap,'hinge',brass,.006,h,.046,.126,.004)
    for(const dy of [-.045,0,.045]) stud(leaf,.004,h+dy)
    const fixed=face(jambs[0],'hinge',aged,.033,h,.029,.134,.018)
    const fixedLeaf=face(fixed,'hinge',brass,-.003,h,.019,.126,.004)
    for(const dy of [-.044,.044]) stud(fixedLeaf,0,h+dy)
    const lug=face(strap,'hinge',aged,-.026,h-.063,.014,.008,.05)
    const barrel=k.turned({name:'hinge',to:lug,side:'top',m:brass,
      right:-.009,ahead:.018,steps:10,sink:0,
      profile:[[0,.012],[.036,.012],[.036,.01],[.04,.01],[.04,.012],[.084,.012],[.084,.01],[.088,.01],[.088,.012],[.126,.012]]})
    k.turned({name:'hinge',to:barrel,side:'end',m:bright,steps:10,sink:0,
      profile:[[0,.011],[.003,.014],[.006,.014],[.01,.011],[.013,.005]]})
    k.turned({name:'hinge',to:lug,side:'bottom',right:-.009,ahead:.018,
      m:bright,steps:10,sink:0,
      profile:[[0,.011],[.003,.014],[.006,.014],[.01,.011],[.013,.005]]})
    face(strap,'hinge',brass,-.026,h+.003,.014,.042,.046)
  }
}
