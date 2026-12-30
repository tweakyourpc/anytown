export const title='Shop window'
export default function shape(k){
  const green=k.paint('#295941')
  const trim=k.paint('#3b7051')
  const edge=k.paint('#548263')
  const shade=k.paint('#1c4232')
  const inset=k.paint('#32654a')
  const glass=k.glass()
  const lining=k.paint('#789095')
  const brass=k.metal('#89764e')
  function board(name,right,height,wide,tall,deep,m,soft=0){
    return k.block({name,to:k.wall,right,height,wide,tall,deep,m,soft,sink:0})
  }
  function face(to,name,right,height,wide,tall,projection,m,soft=0){
    return k.block({name,to,side:'front',right,height,wide,tall,
      deep:projection+.001,m,soft,sink:.001})
  }
  function rim(to,name,height,wide,tall,bar,projection,m){
    return k.frame({name,to,side:'front',height,wide,tall,bar,
      deep:projection+.001,m,sink:.001})
  }
  function screw(to,height){
    const head=k.turned({name:'fixing',to,side:'front',height,
      m:brass,steps:10,sink:.001,
      profile:[[0,.0065],[.002,.0065],[.004,.0045]]})
    face(head,'screw slot',0,height,.007,.0015,.0015,shade)
  }
  const bays=[-1.03,0,1.03]
  const posts=[-1.545,-.515,.515,1.545]
  const base=board('bulkhead',0,.3,3.2,.6,.295,green,.004)
  const plinth=face(base,'plinth',0,.045,3.2,.09,.052,shade,.004)
  face(plinth,'moulding',0,.073,3.2,.024,.014,green,.003)
  face(base,'moulding',0,.106,3.2,.032,.078,trim,.007)
  face(base,'moulding',0,.136,3.2,.028,.051,green,.004)
  for(const x of bays){
    const field=face(base,'panel',x,.338,.92,.352,.008,shade)
    const surround=rim(field,'panel',.338,.92,.352,.039,.042,green)
    rim(surround,'moulding',.338,.894,.326,.015,.009,trim)
    const bead=rim(field,'moulding',.338,.842,.274,.018,.029,trim)
    rim(bead,'moulding',.338,.832,.264,.008,.007,edge)
    const raised=face(field,'panel',0,.338,.784,.216,.016,inset,.005)
    const bevel=face(raised,'panel',0,.338,.756,.188,.009,trim,.004)
    face(bevel,'panel',0,.338,.73,.162,.007,inset,.003)
  }
  for(const x of posts){
    const foot=face(base,'post',x,.338,.11,.376,.05,green,.003)
    const tablet=face(foot,'panel',0,.338,.072,.262,.009,inset)
    face(tablet,'panel',0,.338,.052,.238,.006,trim,.003)
    for(const y of [.18,.496])screw(foot,y)
  }
  face(base,'moulding',0,.537,3.2,.022,.057,shade)
  face(base,'moulding',0,.555,3.2,.014,.082,trim,.003)
  board('sill',0,.6,3.2,.076,.4,trim,.018)
  board('moulding',0,.65,3.2,.024,.369,shade,.003)
  board('moulding',0,.677,3.2,.03,.35,green,.005)
  for(const x of bays){
    for(const [name,y,h] of [['pane',1.472,1.56],['transom',2.475,.37]]){
      const backing=board('window lining',x,y,.92,h,.3,lining)
      const light=face(backing,name,0,y,.92,h,.01,glass)
      const stop=rim(light,'moulding',y,.92,h,.021,.016,green)
      rim(stop,'moulding',y,.908,h-.012,.009,.008,trim)
      rim(light,'putty',y,.878,h-.042,.006,.007,inset)
    }
    const rail=board('moulding',x,2.271,.92,.038,.34,green,.003)
    face(rail,'moulding',0,2.271,.92,.018,.01,trim,.004)
  }
  for(const x of posts){
    const post=board('post',x,1.676,.11,1.968,.337,shade,.002)
    for(const [y,h] of [[1.477,1.364],[2.478,.3]]){
      for(const s of [-1,1]){
        face(post,'post',s*.043,y,.024,h,.013,green,.003)
      }
      const shaft=face(post,'post',0,y,.042,h,.013,trim,.004)
      face(shaft,'moulding',0,y,.016,h-.012,.005,green)
    }
    const shoe=face(post,'post',0,.733,.11,.082,.029,green,.004)
    face(shoe,'moulding',0,.71,.11,.018,.008,trim)
    face(post,'moulding',0,.784,.11,.022,.037,trim,.004)
    face(post,'moulding',0,2.169,.11,.02,.023,trim,.003)
    const neck=face(post,'post',0,2.21,.11,.062,.019,green)
    face(neck,'moulding',0,2.21,.076,.042,.006,inset,.003)
    face(post,'moulding',0,2.246,.11,.01,.026,trim)
    const joint=face(post,'post',0,2.271,.11,.04,.018,green)
    face(joint,'panel',0,2.271,.076,.024,.006,trim,.002)
    face(post,'moulding',0,2.299,.11,.016,.026,trim,.003)
    face(post,'post',0,2.3175,.11,.021,.017,green)
    face(post,'moulding',0,2.644,.11,.032,.024,trim,.004)
  }
  board('moulding',0,2.672,3.2,.024,.356,shade)
  board('moulding',0,2.697,3.2,.026,.378,trim,.006)
  board('moulding',0,2.716,3.2,.012,.36,edge,.003)
  const header=board('moulding',0,2.772,3.2,.1,.34,green,.003)
  face(header,'moulding',0,2.735,3.2,.016,.016,shade)
  face(header,'moulding',0,2.804,3.2,.024,.022,trim,.005)
  board('moulding',0,2.832,3.2,.02,.367,green,.004)
  board('moulding',0,2.852,3.2,.02,.386,trim,.005)
  board('moulding',0,2.881,3.2,.038,.4,green,.007)
}
