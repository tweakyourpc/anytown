import {Group,InstancedMesh,Matrix4} from 'three'
import {Batch,lit} from './mesh.js'
import {clamp,distance,forward} from './math.js'
import {beastMesh} from './beasts.js'
import {species} from './species.js'
import {Sculptor} from './sculptor.js'
import {BirdCrowd,FlyingBird} from './flying-bird.js'
import {FlyingEagle,PerchedEagle} from './eagle.js'
import {groundY} from './elevation.js'

function silhouette(a,mat){
  const b=new Batch(),f=b.at(),s=species[a.type]
  if(s){
    const t=s.tall,c=s.coat.main,z=s.tail.at[0],nose=s.head.at(-1)[0],h=s.poll[1]
    f.ball(0,t*.72,0,.23*t,.3*t,-z,c,7,4)
    f.tube([0,t*.76,-z*.57],[0,h,s.poll[0]],.22*t,c,6,.16*t)
    f.ball(0,h,(nose+s.poll[0])/2,t*.16,t*.18,(nose-s.poll[0])*.68,c,6,4)
    for(const side of [-1,1])for(const pair of [-1,1]){
      const x=t*.12*side
      f.tube([x,0,z*.69*pair],[x,t*.7,z*.64*pair],t*.045,c,4,t*.084)
    }
    f.tube([0,t*.75,z],[0,t*.31,z-s.tail.long*.44],t*.073,c,5,t*.046)
  }else if(a.id==='bat'){
    const c='#3f3028'
    const bat=new Group()
    f.ball(0,0,0,.024,.026,.072,c,6,4)
    f.ball(0,.008,.064,.023,.026,.024,c,6,4)
    for(const side of [-1,1]){
      f.tube([side*.014,.02,.062],[side*.015,.041,.054],.009,c,5,.001)
      const wing=new Batch(),w=wing.at()
      const tips=[[.01,.04],[.08,.085],[.18,.07],[.133,.012],[.116,-.033],[.073,-.015],[.06,-.06],[.024,-.038],[.01,-.066]]
      for(let i=1;i<tips.length;i++){
        const tri=[[.06,.024,.036],[tips[i-1][0],0,tips[i-1][1]],[tips[i][0],0,tips[i][1]]]
        w.face(tri,c)
        w.face(tri.reverse(),c)
      }
      const arm=wing.mesh(mat)
      arm.scale.x=side
      bat.add(arm)
    }
    bat.add(b.mesh(mat))
    return bat
  }else{
    const c=a.id==='jackrabbit'?'#ab9478':'#957254'
    f.ball(0,.124,0,.105,.126,.19,c,9,6)
    f.ball(0,.22,.15,.078,.084,.096,c,8,5)
    f.ball(0,.14,-.176,.046,.049,.045,'#eee6d4',6,4)
    for(const side of [-1,1]){
      const x=.06*side
      f.ball(x,.041,-.056,.049,.04,.123,c,7,4)
      f.ball(x,.24,.186,.015,.015,.015,'#21180e',6,4)
      f.tube([x*.5,.26,.14],[x,.415+(a.id==='jackrabbit'?.095:0),.087],.033,c,6,.016)
    }
  }
  return b.mesh(mat)
}

// The bald eagle has a body of its own, feather by feather.
function eagleModel(mat){
  const group=new Group(),bird=new FlyingEagle(mat)
  bird.position.y=.4
  group.add(new PerchedEagle(mat),bird)
  return group
}

function flightModel(spec,geo,mat){
  const group=new Group(),stand=geo.stand.clone()
  group.add(stand)
  if(geo.air){
    const bird=new FlyingBird(spec,geo.air,mat)
    bird.position.y=(spec.leg+.112)*spec.size
    group.add(bird)
  }
  return group
}

function leash(a,scene,mat,world){
  if(!a.lead){
    const b=new Batch()
    b.at().tube([0,0,0],[0,0,1],.012,'#ba4534',5)
    a.lead=b.mesh(mat)
    scene.add(a.lead)
  }
  const dog=forward(a,a.heading,a.tall*.51),hand=forward(a.walker,a.walker.yaw,0,.23)
  const y=groundY(world,hand)+.93
  a.lead.position.set(dog.x,a.y+a.tall*.9,dog.z)
  a.lead.lookAt(hand.x,y,hand.z)
  a.lead.scale.z=Math.hypot(distance(hand,dog),y-a.lead.position.y)
}

// A firefly is one light in a single draw call, with its own clock.
function lights(mat){
  const b=new Batch()
  b.at().ball(0,0,0,.028,.023,.028,lit('#d9ff78',2),5,3)
  const mesh=new InstancedMesh(b.geometry(),mat,512)
  mesh.frustumCulled=false
  return mesh
}

export class WildlifeModels{
  constructor(owner){
    this.owner=owner
    this.sculptor=new Sculptor()
    this.pool=[]
    this.inUse=new Set()
    this.matrix=new Matrix4()
    this.pastures=new Map()
    this.flocks=new Map()
  }
  release(a){
    if(a.lead){
      a.lead.removeFromParent()
      a.lead.geometry.dispose()
      a.lead=null
    }
    if(!a.groupMesh)return
    a.groupMesh.removeFromParent()
    this.pool.push({code:a.code,mesh:a.groupMesh})
    a.groupMesh=null
    this.inUse.delete(a)
  }
  take(a,code,skin){
    const {mat,scene}=this.owner
    const i=this.pool.findIndex(q=>q.code===code)
    let mesh
    if(i>=0)mesh=this.pool.splice(i,1)[0].mesh
    else if(skin){
      const body={id:a.type}
      mesh=beastMesh(body,species[a.type],mat,true,skin)
      mesh.userData.body=body
    }else if(a.id==='eagle')mesh=eagleModel(mat)
    else if(a.spec.wm)mesh=flightModel(a.spec,this.owner.geometry(a.spec),mat)
    else mesh=silhouette(a,mat)
    scene.add(mesh)
    a.code=code
    a.groupMesh=mesh
    this.inUse.add(a)
    return mesh
  }
  pasture(pop){
    const {mat,scene}=this.owner
    for(const mesh of this.pastures.values())mesh.count=0
    for(const a of pop.far){
      if(!a.visible)continue
      if(!this.pastures.has(a.type)){
        const mesh=new InstancedMesh(silhouette(a,mat).geometry,mat,256)
        mesh.count=0
        mesh.frustumCulled=false
        this.pastures.set(a.type,mesh)
        scene.add(mesh)
      }
      const mesh=this.pastures.get(a.type)
      if(mesh.count>=256)continue
      const k=a.scale*clamp((a.f.sight-a.range)/20)
      const matrix=this.matrix.makeRotationY(a.heading).scale({x:k,y:k,z:k})
      mesh.setMatrixAt(mesh.count++,matrix.setPosition(a.x,a.y,a.z))
    }
    for(const mesh of this.pastures.values()){
      mesh.visible=mesh.count>0
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  // Keep distant wings beating without a draw call per joint per bird.
  flock(a){
    const {mat,scene}=this.owner
    if(!this.flocks.has(a.type)){
      const crowd=new BirdCrowd(a.spec,this.owner.geometry(a.spec).air,mat,40)
      for(const m of crowd.meshes)scene.add(m)
      this.flocks.set(a.type,{crowd,birds:[]})
    }
    this.flocks.get(a.type).birds.push(a)
  }
  draw(pop,game){
    this.pasture(pop)
    const {mat,scene,t}=this.owner
    const active=[]
    for(const a of pop.agents)if(a.visible){
      if(a.spec.fly&&a.airborne&&a.range>65&&a.id!=='eagle')this.flock(a)
      else active.push(a)
    }
    for(const {crowd,birds} of this.flocks.values()){
      if(birds.length||crowd.meshes[0].visible)crowd.draw(birds,t)
      birds.length=0
    }
    active.sort((a,b)=>a.range-b.range)
    let bones=0
    for(const a of active){
      a.skin=null
      if(species[a.type]&&a.range<65){
        this.sculptor.prepare(a.type)
        if(a.range<38&&bones<12){
          a.skin=this.sculptor.skins.get(a.type)
          if(a.skin)bones++
        }
      }
      a.nextCode=a.type+(a.skin?'*':'')
    }
    for(const a of this.inUse)if(!active.includes(a)||a.code!==a.nextCode)this.release(a)
    for(const a of active){
      const m=a.groupMesh||this.take(a,a.nextCode,a.skin)
      let lift=0,pitch=a.pitch
      if(a.skin){
        Object.assign(m.userData.body,{odo:a.odo,speed:a.speed,mode:a.mode,sleeping:a.sleeping,
          alerted:a.alerted||a.fear>0,flag:a.type==='deer'&&a.fear>0})
        m.userData.pose(t+a.phase)
      }else if(a.spec.fly>0){
        const [stand,bird]=m.children
        stand.visible=!a.airborne
        bird.visible=a.airborne
        if(a.airborne){
          const pose=bird.fly(t,a.phase,{hard:a.mode==='takeoff'||a.brake>.3,brake:a.brake||0,soar:a.family==='soarer'})
          lift=pose.lift
          pitch+=pose.pitch*.5
        }else stand.watch?.(t,a.phase,a.alerted||a.fear>0?1:0)
      }
      m.position.set(a.x,a.y+lift,a.z)
      m.rotation.set(pitch,a.heading,a.roll,'YXZ')
      m.scale.setScalar(a.scale*clamp((a.f.sight-a.range)/Math.min(8,a.f.sight*.12)))
      if(a.id==='bat'){
        const beat=a.sleeping?1.42:.8*Math.sin(t*49+a.phase)
        m.children[0].rotation.z=beat
        m.children[1].rotation.z=-beat
      }
      if(a.walker&&distance(game.focus,a.walker)<64)leash(a,scene,mat,game.world)
      else if(a.lead){
        a.lead.removeFromParent()
        a.lead.geometry.dispose()
        a.lead=null
      }
    }
    let saved=12-bones
    this.pool=this.pool.filter(({mesh},i)=>{
      if(i<40&&(!mesh.skeleton||saved>0)){
        if(mesh.skeleton)saved--
        return true
      }
      mesh.skeleton?.dispose()
      if(!mesh.skeleton){
        mesh.geometry?.dispose()
        if(mesh.children.length===3)for(const part of mesh.children)part.geometry.dispose()
      }
      return false
    })
    if(!this.flies&&!pop.swarms.length)return
    if(!this.flies){
      this.flies=lights(mat)
      scene.add(this.flies)
    }
    let count=0
    for(const p of pop.swarms){
      const d=distance(game.focus,p)
      if(d>=60||count===512)continue
      const u=t+p.phase,k=p.glow*clamp((60-d)/6)*(.09+Math.max(0,Math.sin(u*3))**6)
      const matrix=this.matrix.makeScale(k,k,k).setPosition(p.x,p.y+.94+.44*Math.sin(u*1.7),p.z)
      this.flies.setMatrixAt(count++,matrix)
    }
    this.flies.count=count
    this.flies.visible=count>0
    this.flies.instanceMatrix.needsUpdate=true
  }
}
