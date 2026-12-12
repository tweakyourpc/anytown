import {InstancedMesh,Matrix4} from 'three'
import {Batch,K,surface} from './mesh.js'
import {random} from './math.js'

export class Corn {
  constructor(view){
    this.view=view
    const b=new Batch(),r=random(778)
    for(let k=0;k<2;k++){
      const f=b.at(k*.51-.25,0,.176-k*.35,r()*6)
      f.tube([0,0,0],[0,1.9,0],.039,surface('#999238',K.crop),3,.018,false)
      for(let i=0;i<6;i++){
        const p=f.at(0,.42+i*.247,0,i*2.399)
        p.face([[0,0,0],[.22,.33,.107],[.529,.157,0],[.22,.4,-.106]],surface(r.pick(['#859e3e','#a5ae4b','#738344']),K.crop))
      }
    }
    this.mesh=new InstancedMesh(b.geometry(),view.mat,3900)
    this.mesh.frustumCulled=false;this.mesh.count=0
    view.scene.add(this.mesh)
  }
  update(p){
    const m=this.mesh,t=new Matrix4()
    let n=0
    for(const f of this.view.world.terrain.near(p,33)){
      if(f.crop!=='corn')continue
      const x=f.x-f.w/2,z=f.z-f.d/2
      for(let i=Math.max(0,Math.floor(p.x-x-30));i<Math.min(f.w,p.x-x+30);i++){
        for(let j=Math.max(0,Math.floor(p.z-z-30));j<Math.min(f.d,p.z-z+30);j++){
          if(n>=3900 || f.cut.has(i+j*256))continue
          t.makeScale(1,.884+.226*Math.abs(Math.sin(i*3.757+j*91.12)),1)
          t.setPosition(x+i+.5,0,z+j+.5)
          m.setMatrixAt(n++,t)
        }
      }
    }
    m.count=n;m.instanceMatrix.needsUpdate=true
  }
  dispose(){
    this.mesh.parent.remove(this.mesh);this.mesh.geometry.dispose();this.mesh.dispose()
  }
}
