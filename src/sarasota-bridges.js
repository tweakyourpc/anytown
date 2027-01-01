import {mapPoint} from './geography.js'
import {deck} from './elevation.js'
import {clamp,forward} from './math.js'
import {lit,metal,pane} from './mesh.js'

const indices=n=>Array.from({length:n},(_,i)=>i)
const seaLevel=world=>world.relief?-(world.land?.datum??.35):-.03

// West and east abutments, channel longitude and closed clearance in feet.
// The twin low decks between Bird and Coon keys have 21 short spans each.
const crossings=[
  ['ringling',27.32785,-82.56007,27.33453,-82.55397,-82.557,65],
  ['coon',27.32377,-82.56738,27.32521,-82.56472,-82.56605,10],
  ['siesta',27.30265,-82.54682,27.30279,-82.54289,-82.54528,25],
  ['stickney',27.25403,-82.53251,27.25465,-82.53091,-82.53148,18]
]

// Measure along the mapped roads, including when a tile cuts a span in two.
export function sarasotaBridges(world){
  if(!world.projection||Math.abs(world.lat-27.3)>.2||Math.abs(world.lon+82.55)>.2)return []
  return crossings.map(([name,lat,lon,north,east,channel,feet])=>{
    const a=mapPoint(world,{lat,lon}),b=mapPoint(world,{lat:north,lon:east})
    const len=Math.hypot(b.x-a.x,b.z-a.z),dx=(b.x-a.x)/len,dz=(b.z-a.z)/len
    const center=len*(channel-lon)/(east-lon)
    const station=p=>(p.x-a.x)*dx+(p.z-a.z)*dz-center
    const high=name==='ringling',low=name==='coon',single=name==='siesta'
    const width=high?12.2:low?10.6:single?13:11
    const matches=p=>{
      const along=station(p)+center,across=(p.x-a.x)*dz-(p.z-a.z)*dx
      return along>=-5&&along<=len+5&&Math.abs(across)<(low?19:12)
    }
    // Round the crest into straight grades. The channel datum is the underside of the girder.
    const height=(p,scene)=>{
      const d=Math.abs(station(p)),clear=feet*.3048+seaLevel(scene)
      if(low)return clear+1-.000075*d*d
      if(high)return clear+3-.05*(d<90?d*d/180:d-45)
      return clear+1.35-Math.max(0,d-24)*(single?.038:.045)
    }
    const walk=high?3.66:single?1.85:1.52
    return {name,station,matches,height,high,low,single,width,walk}
  })
}

// Palms along the slivers of park on either side of the causeway.
// Keep the grass and water boundaries from the map, including the boat ramps.
export function causewayParks(world,free){
  for(const [lat,lon,yaw,count] of [[27.3258,-82.56415,1.02,15],[27.32669,-82.56149,1.02,9],[27.32804,-82.55953,.73,7],[27.33481,-82.55344,1.23,6]]){
    const start=mapPoint(world,{lat,lon})
    for(const i of indices(count)){
      const p=forward(start,yaw,i*19,i%2?2:-2)
      if(!free(p,1.6))continue
      world.props.push({...p,type:'tree',species:'palm',size:7+i%4,yaw:i*2.4})
      const seat=forward(p,yaw,4)
      if(i%3===0&&free(seat,1.3))world.props.push({...seat,type:'bench',yaw:yaw-Math.PI/2})
    }
  }
}

const stone='#d6d3c8',shadow='#a8abad',steel=metal('#526c73'),white='#efeee3',red='#ce382c'
const dark=metal('#35474b'),sides=[-1,1]

// The road frame is bent to the driving surface by fitMesh. All heights here
// are relative to that surface, including the bottoms of the piers.
export function bayDeck(f,r,world,lod){
  const {high,low,single,station}=r.bay
  // The road frame's positive x points left in the direction of travel.
  const half=r.width/2,mid=r.len/2,outer=-r.oneway||1
  const start=station(r.a),end=station(r.b),run=end-start
  const stationAt=t=>start+t*run/r.len
  const local=s=>(s-start)*r.len/run
  const depth=t=>{
    const p=forward(r.a,r.yaw,t)
    return deck(r,t/r.len)+(world.relief?.(p.x,p.z)||0)-seaLevel(world)
  }
  // A regular spacing continues through bends and tile seams.
  function repeat(step,offset,draw){
    const lo=Math.min(start,end),hi=Math.max(start,end)
    let s=offset+Math.ceil((lo-offset)/step)*step
    while(s<hi){
      draw(local(s),s)
      s+=step
    }
  }
  const box=(x,y,w,h,m)=>f.box(x,y,mid,w,h,r.len+.06,m)
  const walk=r.bay.walk
  const road=high?9:low?7.2:7.32
  const shift=high?.55*outer:0
  for(const side of sides){
    f.flat(shift+side*road/2,.046,mid,.15,r.len,r.oneway&&side===outer?'#edbd52':white)
    if(!single&&side!==outer){
      box(side*(half-.2),.46,.4,.94,stone)
      if(high)box(side*(half+.56),-.32,1.22,.53,stone)
      continue
    }
    const edge=half+walk
    box(side*(half+walk/2),-.16,walk,.56,stone)
    box(side*(edge-.15),.22,.32,.34,stone)
    for(const h of [.52,.83,1.15])box(side*(edge-.14),h,.095,.094,white)
    repeat(lod?5:2.5,0,t=>f.box(side*(edge-.15),.72,t,.12,1,.12,white))
    if(high){
      box(side*(half+.22),.46,.44,.94,stone)
      box(side*(half+.22),.97,.24,.11,white)
      repeat(36,0,t=>{
        const x=side*(half+.25)
        f.cyl(x,.51,t,.24,1.02,dark,8)
        f.cyl(x,4,t,.106,7,dark,8,.069)
        f.tube([x,7.32,t],[x-side*1.9,8.33,t],.071,dark,6)
        f.box(x-side*2,8.31,t,.96,.2,.41,dark)
        f.box(x-side*2,8.19,t,.78,.067,.33,lit('#ffe2aa'))
      })
    }
  }
  if(single)box(0,.039,.11,.026,'#edbd52')
  else repeat(12,0,t=>f.flat(shift,.048,t,.14,3,white))
  if(high)ringling(f,r,repeat,stationAt,depth,outer)
  else if(low){
    box(0,-.48,r.width,1,stone)
    repeat(14.61,7.305,t=>pier(f,t,half,depth(t),1))
  }else drawbridge(f,r,repeat,local,depth,outer,lod)
}

function pier(f,t,half,h,d){
  if(h<d+.2)return
  f.box(0,-d-.27,t,2*half,.6,1.6,stone)
  for(const x of [-half*.62,0,half*.62])f.cyl(x,-(h+d)/2-1,t,.48,h-d+2,shadow,8)
}

// Eleven variable-depth concrete spans. The box deepens in a curve over each pier.
function ringling(f,r,repeat,station,depth,side){
  const span=91.44,piers=span*4.5
  const drop=s=>{
    const near=clamp((Math.floor(s/span)+.5)*span,-piers,piers)
    return 3+2.9*clamp(1-Math.abs(s-near)/34)**2
  }
  const n=Math.ceil(r.len/4)
  const section=t=>{
    const h=drop(station(t))
    return [[-6.3,0],[9.76,0],[9.76,-.57],[5,-1.35],[4.2,-h],[-3.8,-h],[-5,-1.35],[-6.3,-.57]].map(([x,y])=>[side*x,y,t])
  }
  let a=section(0)
  for(const i of indices(n)){
    const b=section((i+1)*r.len/n)
    for(const j of [1,2,3,4,5,6,7]){
      const face=[a[j-1],a[j],b[j],b[j-1]]
      f.face(side>0?face:face.reverse(),j===5?shadow:stone)
    }
    a=b
  }
  repeat(span,span/2,(t,s)=>{
    if(Math.abs(s)>piers+.1)return
    const h=depth(t)
    f.box(0,-h+.45,t,10,1.4,8.4,shadow)
    f.box(0,-(h+5)/2,t,6.6,h-4,4.6,stone)
    f.box(0,-5.45,t,8.8,1.4,6.7,stone)
    for(const x of [-2.7,2.7])f.box(x,-(h+5)/2,t,1.4,h-4,5.3,stone)
  })
}

function drawbridge(f,r,repeat,local,depth,side,lod){
  const half=r.width/2,sign=Math.sign(local(1)-local(0))
  // Hinges stand outside the 90 ft channel. Keep the two steel leaves closed for traffic.
  const part=(a,b,draw)=>{
    const lo=Math.max(0,Math.min(local(a),local(b))),hi=Math.min(r.len,Math.max(local(a),local(b)))
    if(hi>lo)draw((lo+hi)/2,hi-lo)
  }
  for(const k of sides){
    part(k*20,k*260,(t,len)=>f.box(0,-.66,t,r.width,1.35,len,stone))
    part(.08*k,k*20,(t,len)=>{
      f.box(0,-.17,t,r.width,.38,len,steel)
      f.box(0,-.68,t+k*sign*(len/2-.2),r.width,.95,.35,steel)
      f.flat(0,.036,t,r.width-.24,len,'#586165')
      for(const x of [-half+.4,0,half-.4])f.box(x,-.86,t,.42,1,len,steel)
      if(!lod)for(const i of indices(Math.floor(len/.42)))f.flat(0,.04,t-len/2+i*.42,r.width,.044,shadow)
    })
  }
  const seam=local(0)
  if(seam>=0&&seam<r.len)f.flat(0,.049,seam,r.width,.15,dark)
  repeat(22,0,(t,s)=>{
    if(Math.abs(s)>=44)pier(f,t,half,depth(t),1.35)
    if(Math.abs(s)!==22)return
    const h=depth(t)
    f.box(0,-h/2-1,t,r.width+1,h+1,9,stone)
    for(const x of sides){
      f.box(x*(half+.3),-.52,t,1.1,1.4,8,shadow)
      f.box(x*(half+.88),-.52,t,.14,.24,3,metal('#efad32'))
      f.tube([x*half,-.71,t],[x*(half+1),-.71,t],.57,steel,10)
      f.box(x*(half+1.03),-.71,t,.12,.8,.8,white)
    }
    if(s===22&&sign===1){
      const x=side*(half+4)
      f.box(x,-h/2,t,4.7,h+1,5.1,stone)
      f.box(x,1.48,t,4.4,2.9,4.8,stone)
      f.box(x,3.33,t,4.7,2.15,5,pane('#345968'))
      for(const u of [-2.3,0,2.3])for(const v of [-2.46,2.46])f.box(x+u,3.38,t+v,.17,2.2,.17,white)
      for(const u of [-2.32,2.32])f.box(x+u,3.38,t,.17,2.2,.17,white)
      f.box(x,4.5,t,5.44,.34,5.7,white)
      f.cyl(x,5.98,t,.04,2.8,dark,6)
    }
  })
  // Raised warning arms and hooded, unlit stop signals on each approach.
  for(const k of sides){
    const t=local(k*34)
    if(t<0||t>=r.len)continue
    const x=(r.oneway?side:-k*sign)*(half+.35)
    f.box(x,.73,t,.65,1.42,.68,shadow)
    for(const i of indices(12))f.box(x,1.65+i*.54,t,.15,.55,.16,i%2?white:red)
    f.box(x,4.45,t,1.58,.86,.28,dark)
    for(const d of [-.4,.4]){
      f.tube([x+d,4.45,t-.21],[x+d,4.45,t+.21],.19,'#882828',10)
      f.box(x+d,4.71,t,.5,.07,.59,dark)
    }
    f.flat(Math.sign(x)*1.9,.052,t+3*k*sign,3.6,.38,white)
  }
}
