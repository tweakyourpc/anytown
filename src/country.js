// Open country: where a road leaves town, the street trees, lamps, sidewalks and street names end.
const cell=100
// Tells for any spot whether it lies outside of every town: few buildings within a quarter of a kilometer. A farm with its barns and a neighbor still is open country.
export function openCountry(world){
  if(!world.osm||world.gulf&&world.survey)return ()=>false
  const count=new Map(),known=new Map(),key=(i,j)=>i*4096+j
  for(const b of world.buildings){
    let x=0,z=0
    for(const p of b.points){x+=p.x;z+=p.z}
    const k=key(Math.floor(x/b.points.length/cell),Math.floor(z/b.points.length/cell))
    count.set(k,(count.get(k)||0)+1)
  }
  return p=>{
    const i=Math.floor(p.x/cell),j=Math.floor(p.z/cell),k=key(i,j)
    if(!known.has(k)){
      let n=0
      for(let a=-2;a<3;a++)for(let b=-2;b<3;b++)n+=count.get(key(i+a,j+b))||0
      known.set(k,n<16)
    }
    return known.get(k)
  }
}
export function leaveTown(world){
  world.open=openCountry(world)
  for(const s of world.segments){
    s.open=[s.a,{x:(s.a.x+s.b.x)/2,z:(s.a.z+s.b.z)/2},s.b].filter(world.open).length>1
    if(s.open)s.sidewalk=false
  }
}
