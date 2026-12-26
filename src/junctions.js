import {bounds,Grid,project,distance} from './math.js'

// Vector tiles are drawn as polylines. Crossings can have no shared vertex,
// and quantization can leave a T junction just short of its other street.
export function connect(roads){
  const points=new Grid(3),segments=new Grid(37),members=new Map()
  // A bridge meets the streets on other levels only where it ends. Points it
  // merely passes over stay apart, even at the very same spot on the map.
  const meets=(list,layer,end)=>list.some(m=>{
    if(m.layer===layer)return true
    const high=Math.abs(m.layer)>Math.abs(layer)?m:{layer,end},low=high===m?{layer,end}:m
    const ends=list.filter(o=>o.layer===high.layer&&o.end).length+(high===m?0:1)
    return high.end&&(low.end||ends<2)
  })
  function snap(p,layer,end=false,r=.65){
    let taken=false
    for(const q of points.near(p,r))if(distance(q,p)<r){
      const list=members.get(q)
      if(meets(list,layer,end)){list.push({layer,end});return q}
      taken=true
    }
    // Remember the level, because the road network finds its nodes by position.
    const q=taken?{...p,level:layer}:p
    points.add(q);members.set(q,[{layer,end}])
    return q
  }
  for(const road of roads){
    const last=road.points.length-1
    road.points=road.points.map((p,i)=>snap(p,road.layer||0,i===0||i===last))
  }
  const groups=[]
  for(const road of roads){
    const parts=[]
    groups.push(parts)
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i]
      if(a===b)continue
      const box=bounds([a,b])
      const edge={a,b,dx:b.x-a.x,dz:b.z-a.z,layer:road.layer||0,cuts:[{t:0,p:a},{t:1,p:b}]}
      parts.push(edge)
      const nearby=new Set()
      segments.each(box.x0-1,box.z0-1,box.x1+1,box.z1+1,k=>{
        for(const s of segments.cells.get(k)||[])nearby.add(s)
      })
      for(const s of nearby){
        if(s.layer!==edge.layer||s.a===a||s.a===b||s.b===a||s.b===b)continue
        const det=edge.dx*s.dz-edge.dz*s.dx
        if(Math.abs(det)<.0001)continue
        const x=s.a.x-a.x,z=s.a.z-a.z
        const t=(x*s.dz-z*s.dx)/det,u=(x*edge.dz-z*edge.dx)/det
        if(t>=0&&t<=1&&u>=0&&u<=1){
          const p=snap({x:a.x+t*edge.dx,z:a.z+t*edge.dz},edge.layer,false,.8)
          edge.cuts.push({t,p});s.cuts.push({t:u,p})
        }else{
          for(const [part,p] of [[s,a],[s,b],[edge,s.a],[edge,s.b]]){
            const foot=project(p,part.a,part.b)
            if(foot.d<.85&&foot.t>0&&foot.t<1)part.cuts.push({t:foot.t,p})
          }
        }
      }
      segments.add(edge,box)
    }
  }
  for(const [i,parts] of groups.entries()){
    const path=[]
    for(const part of parts){
      for(const {p} of part.cuts.sort((a,b)=>a.t-b.t))if(p!==path.at(-1))path.push(p)
    }
    roads[i].points=path
  }
}
