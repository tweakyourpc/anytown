// Runway pieces from map tiles, made into one strip per runway.
export function joinRunways(list){
  const closed=f=>f.points.length>3&&Math.hypot(f.points[0].x-f.points.at(-1).x,f.points[0].z-f.points.at(-1).z)<1
  const length=f=>f.points.reduce((t,p,i)=>i?t+Math.hypot(p.x-f.points[i-1].x,p.z-f.points[i-1].z):0,0)
  const rest=[],groups=new Map()
  for(const f of list){
    if(f.width<=30){rest.push(f);continue}
    if(closed(f))continue
    const key=f.ref||''
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(f)
  }
  const runways=[]
  for(const [ref,pieces] of groups){
    const left=[...pieces].sort((a,b)=>length(b)-length(a))
    while(left.length){
      const main=left.shift(),a=main.points[0],b=main.points.at(-1),l=Math.hypot(b.x-a.x,b.z-a.z)||1
      const dx=(b.x-a.x)/l,dz=(b.z-a.z)/l,off=p=>Math.abs((p.x-a.x)*dz-(p.z-a.z)*dx),t=p=>(p.x-a.x)*dx+(p.z-a.z)*dz
      const along=f=>ref&&f.points.every(p=>off(p)<main.width)
      const cluster=[main]
      for(let k=left.length-1;k>=0;k--)if(along(left[k]))cluster.push(...left.splice(k,1))
      if(cluster.length===1&&main.points.length>2&&!main.points.every(p=>off(p)<main.width/2)){runways.push(main);continue}
      const ts=cluster.flatMap(f=>f.points.map(t)),lo=Math.min(...ts),hi=Math.max(...ts)
      runways.push({...main,points:[{x:a.x+dx*lo,z:a.z+dz*lo},{x:a.x+dx*hi,z:a.z+dz*hi}]})
    }
  }
  return [...runways,...rest]
}
