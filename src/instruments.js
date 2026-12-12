import {units} from './climate.js'
import {distance,direction,turn,project} from './math.js'

export function guidance(g){
  if(!g.target)return 'NAV  ·  Set destination'
  const fmt=units(g.profile.units)
  const path=g.path
  let best=Infinity,index=0,remaining=0
  for(let i=1;i<path.length;i++){
    const foot=project(g.body,path[i-1],path[i])
    if(foot.d<best){best=foot.d;index=i;remaining=distance(foot,path[i])}
  }
  if(best>26)return '↗  Recalculate route'
  for(let i=index;i<path.length-1;i++){
    const angle=turn(direction(path[i-1],path[i]),direction(path[i],path[i+1]))
    if(Math.abs(angle)>.56&&remaining>3)return (angle>0?'↰ Left':'↱ Right')+' in '+fmt.length(remaining)
    remaining+=distance(path[i],path[i+1])
  }
  return '↑ Continue · '+fmt.length(remaining)
}
export function rearView(g){
  return !!(!g.drone&&g.vehicle?.id==='mazda'&&(g.vehicle.rear||g.vehicle.speed<-.27))
}
export function startSurvey(g){
  if(g.job){g.message('Finish or cancel your current job first.');return}
  if(g.heat){g.message('Lose the sheriff first.');return}
  const pool=g.destinations().filter(p=>distance(p,g.body)>45&&distance(p,g.body)<580)
  const points=[]
  for(const p of pool.sort((a,b)=>distance(a,g.body)-distance(b,g.body))){
    if(points.every(q=>distance(p,q)>67))points.push(p)
    if(points.length===3)break
  }
  if(!points.length){g.message('Try a district with more named landmarks.');return}
  g.job={kind:'survey',name:'County survey',points,step:0,pay:points.length*40}
  if(!g.drone)g.emit('camera','drone')
  g.setTarget(points[0])
  g.say('Walt','Get aerial views of the marked spots. Fly over each one and record the site.')
}
export function capture(g){
  const job=g.job
  if(!g.drone||job?.kind!=='survey')return
  const spot=job.points[job.step]
  if(distance(g.drone,spot)>32){g.message('Fly within '+units(g.profile.units).altitude(32)+' of '+spot.name);return}
  if(g.drone.y<20||g.drone.y>170){g.message('Fly between '+units(g.profile.units).altitude(20)+' and '+units(g.profile.units).altitude(170)+' high.');return}
  g.emit('sound','shutter')
  job.step++
  if(job.step<job.points.length){
    g.setTarget(job.points[job.step])
    g.message('Survey recorded · '+spot.name)
  }else{
    g.profile.money+=job.pay
    g.profile.surveys=(g.profile.surveys||0)+1
    g.job=null
    g.setTarget(g.itinerary[0])
    g.message('Survey complete · +$'+job.pay,5)
    g.emit('save')
  }
}
