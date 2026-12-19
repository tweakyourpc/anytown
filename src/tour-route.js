import {clamp,distance} from './math.js'

// Distance-timed tour itinerary. A tour is a densified, lane-offset road
// path plus stops placed at known arc-length positions; each stop's
// narration is scheduled to START early enough that it finishes as the
// trolley arrives (cueS = stopS - (speakTime + approachBuffer) * cruise).

export const CRUISE = 6.5 // m/s, the trolley's cruising pace between stops

// Rough spoken duration of a line: ~2.45 words/sec plus a breath per sentence.
export function estimateSeconds(text){
  const words=String(text||'').trim().split(/\s+/).filter(Boolean).length
  const sentences=(String(text||'').match(/[.!?]+/g)||[]).length
  return clamp(words/2.45+sentences*.45,3,60)
}

// Which side is `to` from a viewer at `from` facing `from.yaw`?
// Game axes: +x east, +z south, yaw 0 faces +z (south). The driver's right
// is forward's lateral-negative direction (-cos yaw, sin yaw) — the same
// convention as lane offsets in src/lanes.js / src/driving.js.
export function sideWord(from,to){
  const dx=to.x-from.x,dz=to.z-from.z
  if(Math.hypot(dx,dz)<.5)return 'straight ahead'
  const fwd=dx*Math.sin(from.yaw)+dz*Math.cos(from.yaw)
  const right=-dx*Math.cos(from.yaw)+dz*Math.sin(from.yaw)
  const a=Math.atan2(right,fwd)
  if(Math.abs(a)<.55)return 'straight ahead'
  if(Math.abs(a)>2.5)return 'behind you'
  return a>0?'on your right':'on your left'
}

// Densify a centreline polyline to points at most `step` metres apart,
// keeping every corner, and track cumulative arc length.
export function densify(points,step=10){
  const out=[],cum=[],anchors=[]
  let total=0
  for(let i=0;i<points.length;i++){
    const p=points[i]
    if(!i){out.push({x:p.x,z:p.z});cum.push(0);anchors.push(0);continue}
    const a=points[i-1],len=distance(a,p)
    const n=Math.max(1,Math.round(len/step))
    for(let k=1;k<=n;k++){
      const t=k/n
      out.push({x:a.x+(p.x-a.x)*t,z:a.z+(p.z-a.z)*t})
      total+=len/n;cum.push(total)
    }
    anchors.push(out.length-1)
  }
  return {points:out,cum,length:total,anchors}
}

// Place stops (in travel order) on a densified path and time their cues.
// `stops`: [{id,x,z,text,dwell,buffer?,idx?,between?,frac?}] where x/z is
// the landmark (for {side} wording). Anchored stops carry idx (a leg
// boundary from route building). `between:[idA,idB]` + frac places a cue
// at a fraction of the arc length between two anchored stops — used for
// landmarks passed mid-leg. Cue start spacing is enforced so cues never
// talk over each other.
export function buildSchedule(path, stops, {cruise=CRUISE}={}){
  const {points,cum,length}=path
  const out=[]
  let fromIdx=0,prevS=0
  const finish=(stop,idx)=>{
    const s=cum[idx],est=estimateSeconds(stop.text)
    const lead=(est+(stop.buffer??10))*cruise
    return {...stop,idx,s,cueS:Math.min(s-lead,s-5),est,played:false}
  }
  for(const stop of stops){
    if(stop.between){out.push({...stop,pending:true});continue}
    fromIdx=Math.min(fromIdx,points.length-1)
    let idx
    if(Number.isFinite(stop.idx)){
      idx=clamp(Math.round(stop.idx),fromIdx,points.length-1)
    }else{
      let best=Infinity
      for(let i=fromIdx;i<points.length;i++){
        const d=distance(points[i],stop)
        if(d<best)best=d
      }
      idx=fromIdx
      while(idx<points.length-1&&distance(points[idx],stop)>best+3)idx++
    }
    if(out.some(e=>!e.pending)&&cum[idx]<prevS+20){
      while(idx<points.length-1&&cum[idx]<prevS+20)idx++
    }
    const e=finish(stop,idx)
    out.push(e);fromIdx=idx+1;prevS=e.s
  }
  for(const e of out){
    if(!e.pending)continue
    const a=out.find(q=>q.id===e.between[0]),b=out.find(q=>q.id===e.between[1])
    if(!a||!b){e.pending=false;e.idx=a?.idx??0;e.s=a?.s??0;e.cueS=e.s;e.est=estimateSeconds(e.text);continue}
    const target=a.s+(b.s-a.s)*(e.frac??.5)
    let idx=a.idx
    while(idx<points.length-1&&cum[idx]<target)idx++
    Object.assign(e,finish(e,idx),{pending:false})
  }
  out.sort((x,y)=>x.s-y.s)
  for(let i=1;i<out.length;i++){
    const prevEnd=out[i-1].cueS+out[i-1].est*cruise+40
    if(out[i].cueS<prevEnd)out[i].cueS=Math.min(Math.max(out[i].cueS,prevEnd),out[i].s-10)
  }
  return {stops:out,length}
}

// Seconds until the next unplayed cue at progress `s` travelling `speed`.
export function secondsToCue(schedule,s,speed){
  const next=schedule.find(e=>!e.played)
  if(!next)return Infinity
  return Math.max(0,(next.cueS-s)/Math.max(speed,.5))
}
