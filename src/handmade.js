// Landmarks made by hand, each in a file of its own. To add one, import it and put it in the
// list: PLACES.md shows how. A landmark has a name, a spot, a direction and build(near,far).
import {groundY} from './elevation.js'
import {mapPoint} from './geography.js'
import {bounds,distance} from './math.js'
import {Batch} from './mesh.js'
import {delicateArch} from './delicate-arch.js'

export const handmade=[delicateArch]

// Metres across and in front of a landmark, as a spot in the world.
const spot=(o,[x,z])=>({x:o.x+Math.cos(o.yaw)*x+Math.sin(o.yaw)*z,z:o.z+Math.cos(o.yaw)*z-Math.sin(o.yaw)*x})

// Finds the ones that stand in this part of the map and makes room for them.
export function installHandmade(world,list=handmade){
  if(!world.osm||!world.projection)return
  const {x0,x1,z0,z1}=world.limit
  world.handmade=list.flatMap(of=>{
    const p=mapPoint(world,{lat:of.at[0],lon:of.at[1]})
    return p.x>x0&&p.x<x1&&p.z>z0&&p.z<z1?[{of,x:p.x,z:p.z,yaw:of.yaw||0}]:[]
  })
  for(const o of world.handmade){
    const {of}=o
    if(of.stand)o.stand=spot(o,of.stand)
    if(of.clear)world.clearings=[...(world.clearings||[]),{x:o.x,z:o.z,r:of.clear}]
    // The map's plain block for it makes way.
    if(of.replaces)world.buildings=world.buildings.filter(b=>{const q=bounds(b.points);return distance(o,{x:(q.x0+q.x1)/2,z:(q.z0+q.z1)/2})>of.replaces})
    for(const [x,z,w,d,height] of of.solids||[]){
      const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>spot(o,[x+a*w/2,z+b*d/2])),box=bounds(points)
      world.solids.add({points,...box,height},box)
    }
  }
}
// One mesh each for what shows from afar and for small parts that only show from near by.
export function handmadeMeshes(world,Mesh,Group,material){
  return (world.handmade||[]).map(o=>{
    const far=new Batch(),near=new Batch(),group=new Group()
    o.of.build(far.at(),near.at())
    for(const b of [far,near])if(b.indices.length)group.add(new Mesh(b.geometry(),material))
    group.position.set(o.x,groundY(world,o),o.z);group.rotation.y=o.yaw
    group.userData.look=eye=>{
      const d=distance(o,eye)
      group.visible=d<(o.of.reach||2500)
      if(group.children[1])group.children[1].visible=d<(o.of.detail||250)
    }
    return group
  })
}
