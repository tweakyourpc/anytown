import {Box3,Vector3} from 'three'
import {Batch,lit,metal,surface} from './mesh.js'
import {rect} from './math.js'
import {animalById} from './animals.js'
import {drawBird} from './wildlife.js'
import {stockMesh} from './people.js'
import {vehicleMesh} from './vehicles.js'
import {models} from './models.js'

export const HOLODECK_STAGES=['Cyber','ASCII','Pixel','Normal']
export const BAY={x:278,z:118,w:48,d:32,h:10,door:14,clearance:7}
const consoleX=6,consoleZ=2.5

export function placeHolodeck(world){
  const {x,z,w,d,h,door}=BAY
  world.fields=world.fields.filter(p=>Math.abs(p.x-x)>(p.w+w)/2||Math.abs(p.z-z)>(p.d+d)/2)
  world.props=world.props.filter(p=>Math.abs(p.x-x)>w/2+1||p.z<z-d/2-1||p.z>156)
  world.holodeck={type:'holodeck',x,z,yaw:0,reach:30}
  world.props.push(world.holodeck)
  const wall=(dx,dz,width,depth,height=h)=>world.walls.push({points:rect(x+dx,z+dz,width,depth),height})
  wall(0,-d/2,w,.28)
  for(const side of [-1,1]){
    wall(side*w/2,0,.28,d)
    wall(side*(w+door)/4,d/2,(w-door)/2,.28)
  }
  wall(consoleX,consoleZ,1.5,.65,1.8)
  world.places.push({name:'Holodeck computer',role:'holodeck',x:x+consoleX-.5,z:z+consoleZ+.75})
}

export function drawHolodeck(f,o,book,lod){
  const {w,d,h,door,clearance}=BAY
  const shell=metal('#475969'),frame=metal('#192635'),inside=surface('#1b2330',40)
  f.box(0,h+.17,0,w+.72,.34,d+.72,shell)
  f.box(0,h/2,-d/2-.12,w,h,.24,shell)
  for(const s of [-1,1]){
    f.box(s*(w/2+.12),h/2,0,.24,h,d+.48,shell)
    f.box(s*(w+door)/4,h/2,d/2+.12,(w-door)/2,h,.24,shell)
    f.box(s*(door/2+.15),clearance/2,d/2+.34,.3,clearance,.2,frame)
    f.box(s*(door/2+.15),clearance/2,d/2+.45,.045,clearance,.04,lit('#ffbd55'))
    f.box(s*(w/2-.02),h/2,0,.04,h,d,inside)
    f.box(s*(w+door)/4,h/2,d/2-.02,(w-door)/2,h,.04,inside)
  }
  f.box(0,h/2,-d/2+.02,w,h,.04,inside)
  f.box(0,(h+clearance)/2,d/2+.12,door,h-clearance,.24,shell)
  f.box(0,(h+clearance)/2,d/2-.02,door,h-clearance,.04,inside)
  f.box(0,clearance/2,d/2,door,clearance,.06,surface('#293440',41))
  f.flat(0,.029,0,w,d,inside)
  f.box(0,h-.025,0,w,.05,d,inside)
  f.flat(0,.027,26,door+2,20,'#858989')
  book.write(f,0,8.5,d/2+.26,18,1.9,'ANYTOWN   /   HOLODECK','#192635','#f0f5f7','bold','DESIGN WAREHOUSE   ·   MILL ROAD',.96,true)
  if(lod===2)return
  const t=f.at(consoleX,.03,consoleZ,-.57)
  t.box(0,.05,0,1.25,.1,.64,frame)
  t.box(0,.55,0,.69,1,.44,shell)
  t.box(0,1,0,1.46,.13,.7,frame)
  t.box(0,1.46,-.21,1.54,.84,.14,frame)
  t.box(0,1.46,-.13,1.47,.77,.025,lit('#214254'))
  t.panel(0,1.46,-.11,1.42,.74,surface('#ffffff',42))
  book.write(t,0,.8,.23,.68,.22,'F  /  DESIGNS','#102535','#82efff','bold','',1.2,true)
  for(let i=0;i<9;i++)t.box((i-4)*.128,1.074,.16,.102,.021,.14,lit(i===8?'#f6b353':'#4b95aa',.8))
}

// Both displays use this factory. A stage changes the shader, never the silhouette.
export function designMesh(ex,material,book){
  const sp=ex.species&&animalById(ex.species)
  let obj
  if(ex.vehicle)obj=vehicleMesh({type:ex.vehicle,color:ex.color},material,book,true)
  else if(sp&&!sp.size)obj=stockMesh({type:sp.id,id:sp.id,color:'#925939',phase:0},material,true)
  else{
    const b=new Batch()
    if(sp)drawBird(b.at(),{...sp,size:sp.size*2.6},true)
    else b.at().model(models[ex.model])
    obj=b.mesh(material)
  }
  obj.userData.pose?.(0)
  obj.updateMatrixWorld(true)
  obj.skeleton?.update()
  const bounds=new Box3().setFromObject(obj,true)
  const size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3())
  if(!ex.vehicle)obj.position.set(-center.x,-bounds.min.y,-center.z)
  obj.userData.dimensions=size
  return obj
}
