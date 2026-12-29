// Checks how an animal moves and gives numbers: node scripts/beast-check.mjs [SPECIES...]
// slide  how far a foot that carries weight slips, millimetres for an animal of its size   (at most 1.5)
// sunk   how far a toe goes into the ground, as a part of the height                       (at most 0.01)
// joints which joint leaves its range, and by how much                                     (none)
// tear   how much an edge of the skin gets longer in the worst place, 99.8 of 100 edges    (at most 3.4, in the folds of armpit and groin)
// open   holes in the skin                                                                  (0)
import {MeshBasicMaterial,Vector3} from 'three'
import {beastMesh,rigOf,shapeOf} from '../src/beasts.js'
import {limits,moment,straight} from '../src/gait.js'
import {species} from '../src/species.js'
export function inspect(spec){
  const rig=rigOf(spec),size=spec.tall,out={slide:0,sunk:0,joints:{},tear:1,open:0},g=Math.sqrt(9.81*rig.leg)
  const note=(name,a)=>{const [lo,hi]=name==='elbow'?[limits.elbow[0],straight(rig.sets[2])]:limits[name],over=a<lo?lo-a:a>hi?a-hi:0;if(over>.02)out.joints[name]=Math.max(out.joints[name]||0,Number(over.toFixed(2)))}
  for(const f of [.15,.45,.8,1.1,1.6,2.4])for(let i=0;i<48;i++){
    const a=moment(rig,f*g,i/48,1)
    a.legs.forEach((l,n)=>{
      const [t0,t1,t2,t3,t4]=l.turns
      if(a.feet[n].down)out.slide=Math.max(out.slide,l.miss/size*1000)
      out.sunk=Math.max(out.sunk,-a.toes[n][1]/size)
      if(n>1){note('blade',t0-a.pitch);note('shoulder',t1-t0);note('elbow',t2-t1);note('knee',t3-t2);note('fetlock',t4-t3)}
      else{note('stifle',t1-t0);note('hock',t2-t1);note('fetlock',t3-t2)}
    })
  }
  const shape=shapeOf(spec,false),edges=new Map(),F=shape.faces
  for(let i=0;i<F.length;i+=3)for(const [a,b] of [[F[i],F[i+1]],[F[i+1],F[i+2]],[F[i+2],F[i]]]){const k=a<b?a+','+b:b+','+a;edges.set(k,(edges.get(k)||0)+1)}
  out.open=[...edges.values()].filter(n=>n%2).length
  // The skin in motion: edges in every pose against the same edges at rest.
  const v={id:'check',type:'x',odo:0,speed:0,ridden:true},mesh=beastMesh(v,spec,new MeshBasicMaterial(),false),pos=mesh.geometry.attributes.position,q=new Vector3(),count=shape.points.length
  const pairs=[...edges.keys()].map(k=>k.split(',').map(Number)),at=new Float32Array(count*3)
  const rest=pairs.map(([a,b])=>Math.hypot(pos.getX(a)-pos.getX(b),pos.getY(a)-pos.getY(b),pos.getZ(a)-pos.getZ(b)))
  const worst=new Float32Array(pairs.length).fill(1)
  mesh.userData.pose(0)
  for(const f of [.45,1.1,2.4])for(let i=0;i<6;i++){
    v.speed=f*g;v.odo+=.37*rig.leg;mesh.userData.pose(i*.05);mesh.updateMatrixWorld(true);mesh.skeleton.update()
    for(let k=0;k<count;k++){q.fromBufferAttribute(pos,k);mesh.applyBoneTransform(k,q);at.set([q.x,q.y,q.z],k*3)}
    pairs.forEach(([a,b],n)=>{const l=Math.hypot(at[a*3]-at[b*3],at[a*3+1]-at[b*3+1],at[a*3+2]-at[b*3+2])/Math.max(rest[n],.012*size);if(l>worst[n])worst[n]=l})
  }
  out.tear=Number([...worst].sort((a,b)=>a-b)[Math.floor(worst.length*.998)].toFixed(2))
  out.slide=Number(out.slide.toFixed(2));out.sunk=Number(out.sunk.toFixed(3))
  out.good=out.slide<=1.5&&out.sunk<=.01&&!Object.keys(out.joints).length&&out.tear<=3.4&&!out.open
  return out
}
if(process.argv[1]?.endsWith('beast-check.mjs')){
  const only=process.argv.slice(2)
  for(const id of only.length?only:Object.keys(species))console.log(id.padEnd(9),JSON.stringify(inspect(species[id])))
}
