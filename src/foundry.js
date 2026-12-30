import {Box3,Group,Vector3} from 'three'
import {Batch,lit,metal,surface} from './mesh.js'
import {clamp,rect} from './math.js'
import {animalById} from './animals.js'
import {drawBird} from './wildlife.js'
import {beastMesh} from './beasts.js'
import {species} from './species.js'
import {vehicleMesh} from './vehicles.js'
import {models} from './models.js'
import {PerchedEagle,snag} from './eagle.js'
import {inflatable} from './inflatables.js'
import {lightTree,candyCane,spooks} from './holidays.js'
import {signal} from './roads.js'
import {drawProp} from './props.js'
import {build} from './engine/shapes/kit.js'
import {shapes} from './engine/shapes/index.js'
import {handmade} from './handmade.js'

export const FOUNDRY_STAGES=['Wireframe','Glyphs','Pixels','Materialized']
export const BAY={x:278,z:118,w:48,d:32,h:10,door:14,clearance:7}
export const monitor={x:6.6,y:1.68,z:10.4,w:1.44,h:.9}
const {x:consoleX,z:consoleZ}=monitor
export const inBay=p=>Math.abs(p.x-BAY.x)<BAY.w/2&&Math.abs(p.z-BAY.z)<BAY.d/2
export const welcome='Welcome to the Procedural Asset Foundry. Press F at the design terminal to try current designs and prototypes.'

export function placeFoundry(world){
  const {x,z,w,d,h,door}=BAY
  world.fields=world.fields.filter(p=>Math.abs(p.x-x)>(p.w+w)/2||Math.abs(p.z-z)>(p.d+d)/2)
  world.props=world.props.filter(p=>Math.abs(p.x-x)>w/2+1||p.z<z-d/2-1||p.z>156)
  world.foundry={type:'foundry',x,z,yaw:0,reach:30}
  world.props.push(world.foundry)
  const wall=(dx,dz,width,depth,height=h)=>world.walls.push({points:rect(x+dx,z+dz,width,depth),height})
  wall(0,-d/2,w,.28)
  for(const side of [-1,1]){
    wall(side*w/2,0,.28,d)
    wall(side*(w+door)/4,d/2,(w-door)/2,.28)
  }
  wall(consoleX,consoleZ,.9,.6,2.3)
  world.places.push({name:'Design terminal',role:'foundry',x:x+consoleX,z:z+consoleZ+.75})
}

export function drawFoundry(f,o,book,lod){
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
  book.write(f,0,8.5,d/2+.26,18,1.9,'PROCEDURAL ASSET FOUNDRY','#192635','#f0f5f7','bold','ANYTOWN   ·   MILL ROAD',.96,true)
  if(lod===2)return
  // A slim pedestal that throws a sheet of light.
  const t=f.at(consoleX,0,consoleZ),glow=lit('#70deed')
  t.cyl(0,.05,0,.44,.1,frame,24,.4);t.cyl(0,.106,0,.36,.012,glow,24);t.cyl(0,.5,0,.13,.8,shell,18,.075);t.cyl(0,.905,0,.075,.03,glow,18)
  t.cyl(0,.96,0,.09,.09,frame,24,.3);t.cyl(0,1.007,0,.27,.012,glow,24);t.cyl(0,1.014,0,.2,.012,frame,24)
  t.panel(0,monitor.y,0,monitor.w,monitor.h,surface('#ffffff',42))
  for(const side of [-1,1]){
    t.box(side*(monitor.w/2+.012),monitor.y,0,.01,monitor.h,.01,glow)
    for(const end of [-1,1])t.box(side*(monitor.w/2-.1),monitor.y+end*(monitor.h/2+.012),0,.22,.01,.01,glow)
  }
  book.write(t,0,2.33,0,1.46,.15,'F   /   DESIGNS','#06141c','#82efff','bold','',1.16,true)
}

// Both displays use this factory. A stage changes the shader, never the silhouette.
export function designMesh(ex,material,book){
  const sp=ex.species&&animalById(ex.species)
  let obj,scale=1
  if(ex.vehicle)obj=vehicleMesh({type:ex.vehicle,color:ex.color},material,book,true)
  else if(ex.beast){
    // Small ones are shown larger, or one would have to kneel.
    const spec=species[ex.beast];obj=new Group();obj.add(beastMesh({type:ex.beast,id:ex.beast,phase:0,breed:ex.breed,ridden:true,speed:1},spec,material));obj.children[0].userData.pose(0);obj.scale.setScalar(scale=clamp(.95/spec.tall,1,7))
  }else if(sp&&!sp.size)obj=beastMesh({type:sp.id,id:sp.id,phase:0},species[sp.id]||species.horse,material)
  else if(sp?.id==='eagle'){
    const b=new Batch(),bird=new PerchedEagle(material);snag(b.at(),.9);bird.position.y=.9;bird.watch(0,2.4)
    obj=new Group();obj.add(b.mesh(material),bird);obj.scale.setScalar(scale=2)
  }else{
    const b=new Batch()
    if(sp&&!sp.lizard)scale=2.6
    if(sp)drawBird(b.at(),{...sp,size:sp.size*2.6},true)
    else if(ex.landmark){const f=b.at();handmade.find(o=>o.name===ex.landmark).build(f,f)}
    else if(ex.spook)spooks[ex.spook].draw(b.at())
    else if(ex.shape)build(shapes.find(o=>o.id===ex.shape).recipe,b.at(),0)
    else if(ex.prop)drawProp(b,{x:0,z:0,...ex.prop},book,0)
    else if(ex.figure!=null)inflatable(b,{x:0,y:0,z:0,yaw:0,scale:1.14,sku:ex.sku},ex.figure,null,ex.sku)
    else if(ex.lamp==='signal')signal(b.at(.4),-1,0,0,true)
    else if(ex.lamp==='tree')lightTree(b.at(),1.18,0)
    else if(ex.lamp==='canes'){
      for(const side of [-1,1])for(let i=-1;i<2;i++)candyCane(b.at(side*.659,0,i*.77),0)
    }else b.at().model(models[ex.model])
    obj=b.mesh(material)
    if(b.fans)obj.userData.fans=b.fans
  }
  obj.userData.pose?.(0)
  obj.updateMatrixWorld(true)
  obj.traverse(o=>o.skeleton?.update())
  // The tree under the eagle does not count.
  const real=sp?.id==='eagle'?{Height:.78,Length:.95,Wingspan:2.2}:null
  let bounds=new Box3().setFromObject(obj,true)
  if(ex.shape||ex.landmark){
    // Large things stand as scale models, so one can walk around them.
    const {x,y,z}=bounds.getSize(new Vector3()),fit=Math.min(1,11/Math.hypot(x,z),8/y)
    if(fit<1){scale=fit;obj.scale.setScalar(fit);obj.updateMatrixWorld(true);bounds=new Box3().setFromObject(obj,true)}
  }
  const size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3())
  if(!ex.vehicle)obj.position.set(-center.x,-bounds.min.y,-center.z)
  const pivot=new Group()
  pivot.add(obj)
  pivot.userData.dimensions=size;pivot.userData.scale=scale;pivot.userData.real=real
  return pivot
}
