import {Group} from 'three'
import {Batch,lit,metal,surface} from './mesh.js'
import {clamp} from './math.js'

// Grade-crossing gates for the Anytown line (z=112). Each crossing has a
// gate on the right shoulder of EACH approach lane; arms reach only to the
// centreline. Gates lower as a train approaches (about 25 s out) and rise
// after it clears; the bell rings while any gate is active. Gate meshes are
// dynamic (the static crossinggate prop in props.js is the workshop
// display version of the same machine).
export const CROSSINGS=[
  {x:16,w:8.6},{x:-60,w:6.6},{x:-172,w:6.6},
]
const TRACK_Z=112
// Heard only at the crossing: full at the gates, silent two car lengths from the tracks.
export const bellVolume=d=>clamp(1-(d-4)/6)
// Meters from the road and rails of a crossing. Up in a drone it is quiet too.
const away=(c,p)=>Math.hypot(Math.max(0,Math.abs(c.x-p.x)-c.w/2),Math.max(0,Math.abs(TRACK_Z-p.z)-.8),p.y||0)

function gateMeshes(mat,span){
  const steelM=metal('#5a6068'),darkM=metal('#2b2e33'),white=surface('#f2efe6',8)
  const b=new Batch(),f=b.at()
  f.box(0,.35,0,.55,.7,.55,darkM)
  f.cyl(0,1.9,0,.06,3.8,steelM,8)
  f.ball(0,3.85,0,.09,.09,.09,metal('#c9a640'),6,4)
  for(const ang of [.6,-.6]){
    const c=Math.cos(ang),sn=Math.sin(ang),L=.62,W=.11,pts=[[-L,-W],[L,-W],[L,W],[-L,W]].map(([x,y])=>[x*c-y*sn,3.78+x*sn+y*c,.06])
    f.face(pts,white);f.face([pts[0],pts[2],pts[1],pts[3]],white)
  }
  for(const sx of [-1,1]){
    f.box(sx*.22,3.32,.1,.3,.42,.12,darkM)
    f.tube([sx*.22,3.32,.16],[sx*.22,3.32,.24],.085,lit('#ff3b30',1.5),10)
  }
  f.tube([-1.1,3.45,.22],[1.1,3.45,.22],.03,steelM,6)
  const mast=new Group();mast.add(b.mesh(mat))
  const ab=new Batch(),af=ab.at()
  const segs=5,segL=span/segs
  for(let i=0;i<segs;i++)af.box(-.3-segL*(i+.5),0,0,segL,.16,.06,i%2?white:surface('#c22e24',8))
  af.box(-.3-span,0,0,.1,.2,.1,lit('#ff3b30',1.4))
  af.box(.3,0,0,.35,.3,.3,darkM)
  const arm=new Group();arm.position.set(0,1.05,0);arm.add(ab.mesh(mat))
  const group=new Group();group.add(mast,arm)
  return {group,arm}
}

export class Railroad{
  constructor(scene,mat,onBell){
    this.onBell=onBell;this.t=0;this.bellT=0;this.gates=[]
    for(const c of CROSSINGS){
      const off=c.w/2+1.2,span=c.w/2+.9
      for(const [x,z,yaw] of [[c.x+off,TRACK_Z+3.4,0],[c.x-off,TRACK_Z-3.4,Math.PI]]){
        const {group,arm}=gateMeshes(mat,span)
        group.position.set(x,0,z);group.rotation.y=yaw
        arm.rotation.z=-1.25
        scene.add(group)
        this.gates.push({crossing:c,arm,group,angle:-1.25})
      }
    }
  }
  update(game,dt){
    const active=game.world?.id==='country'
    if(active!==this.visible){
      this.visible=active
      for(const g of this.gates)g.group.visible=active
    }
    if(!active)return
    this.t+=dt
    const focus=game.focus||{x:0,z:0}
    const train=game.cars?.find(c=>c.type==='train')
    let anyActive=false,nearest=Infinity
    for(const g of this.gates){
      const cx=g.crossing.x
      let active=false
      if(train){
        const dx=train.x-cx,speed=train.speed||0
        const toward=(speed>1&&dx<0)||(speed<-1&&dx>0)
        active=(toward&&Math.abs(dx)<clamp(Math.abs(speed)*26,70,330))||Math.abs(dx)<32
      }
      const target=active?0:-1.25
      g.angle+=clamp(target-g.angle,-dt/2.6,dt/2.6)
      g.arm.rotation.z=g.angle
      if(active)nearest=Math.min(nearest,away(g.crossing,focus))
      anyActive||=active
    }
    if(anyActive){
      this.bellT-=dt
      if(this.bellT<=0){this.bellT=.95;this.onBell?.(bellVolume(nearest))}
    }else this.bellT=0
  }
}
