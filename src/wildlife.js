import {Ecology} from './ecology.js'
import {WildlifeModels} from './wildlife-models.js'
import {skyline} from './bird-life.js'
import {warmth} from './climate.js'
import {Group,Mesh} from 'three'
import {Batch,lit,surface} from './mesh.js'
import {groundY} from './elevation.js'
import {distance,hash,random,TAU} from './math.js'
import {standingBird} from './standing-bird.js'
import {BirdCrowd,flyingGeometry,formation,lookOf} from './flying-bird.js'
import {ANIMALS} from './animals.js'
import {PerchedEagle} from './eagle.js'
import {hasSubway} from './subway.js'

export const SPECIES=ANIMALS.filter(a=>a.status==='live'&&a.wm)
export function speciesFor(world,month){
  const lat=world.lat??40,gulf=!!world.gulf
  // New York's pigeons come in flocks of their own (src/pigeons.js).
  const flocks=hasSubway(world)
  return SPECIES.filter(s=>s.wm(lat,gulf)&&s.months.includes(month)&&!(flocks&&s.id==='pigeon'))
}

// A bird standing, or a lizard. src/flying-bird.js has them in the air.
export function drawBird(f,spec){
  if(!spec.lizard)return standingBird(f,spec)
  const s=spec.size||1,bodyM=surface(spec.body,34)
  f.ball(0,.045*s,0,.05*s,.032*s,.13*s,bodyM,7,4)
  f.ball(0,.05*s,.13*s,.042*s,.032*s,.05*s,bodyM,6,4)
  f.tube([0,.045*s,-.11*s],[0,.03*s,-.34*s],.02*s,surface(spec.wingCol,34),6,.004)
}
function birdGeometries(spec,mat){
  const b=new Batch()
  drawBird(b.at(),spec)
  return {stand:new Mesh(b.geometry(),mat),air:spec.fly>0?flyingGeometry(spec):null}
}

function mothGeometries(mat){
  const bodyM=surface('#cfc4a8',34),wingM=lit('#efe6c8',.55)
  const bb=new Batch(),bf=bb.at()
  bf.tube([0,0,-.09],[0,.012,.1],.022,bodyM,5)
  bf.ball(0,.015,.115,.03,.028,.03,bodyM,6,4)
  const body=new Mesh(bb.geometry(),mat)
  const wing=side=>{
    const b=new Batch(),f=b.at(0,0,0,side>0?0:Math.PI)
    const P=(x,y,z)=>[x,y,side>0?z:-z]
    const rootF=P(0,0,.07),rootB=P(0,0,-.08),tip=P(.26,.01,-.03),mid=P(.15,.015,-.01)
    for(const tri of [[rootF,tip,mid],[rootF,mid,rootB]]){
      f.face(tri,wingM)
      f.face([tri[0],tri[2],tri[1]],wingM)
    }
    return new Mesh(b.geometry(),mat)
  }
  return {body,wl:wing(-1),wr:wing(1)}
}
export class Wildlife{
  constructor(scene,mat){
    this.scene=scene
    this.mat=mat
    this.agents=[]
    this.geos=new Map()
    this.t=0
    this.next=0
    this.population=new Ecology()
    this.models=new WildlifeModels(this)
    this.moths=[]
    this.captive=[]
    this.mothGeo=null
    this.crossing=null
    this.crowds=new Map()
  }
  // Moths around lit streetlights on warm nights: lamps within cull range,
  // a deterministic minority of them, nearest first. Nowhere near every lamp.
  lampHead(world,p){
    const yaw=p.yaw||0
    return {x:p.x+Math.sin(yaw)*1.38,y:groundY(world,p)+5.55,z:p.z+Math.cos(yaw)*1.38}
  }
  makeMoth(game,lamp,head,i){
    const rng=random([this.population.seed,lamp.x,lamp.z,i])
    if(!this.mothGeo)this.mothGeo=mothGeometries(this.mat)
    const group=new Group()
    group.add(this.mothGeo.body.clone())
    const wl=this.mothGeo.wl.clone(),wr=this.mothGeo.wr.clone()
    wl.position.set(-.02,0,.02)
    wr.position.set(.02,0,.02)
    group.add(wl,wr)
    group.position.set(head.x,head.y,head.z)
    group.scale.setScalar(1.5)
    this.scene.add(group)
    return {group,wl,wr,head,lamp,world:game.world,seed:rng()*100,
      speed:2.2+rng()*2.6,r:.35+rng()*1.05,phase:rng()*TAU}
  }
  stepMoths(){
    for(const m of this.moths){
      const t=this.t*m.speed+m.seed
      m.group.position.set(
        m.head.x+Math.sin(t*1.7+m.phase)*m.r+Math.sin(t*4.3)*.13,
        Math.max(.4,m.head.y+Math.sin(t*2.3+m.seed)*.45+Math.sin(t*7.1)*.08),
        m.head.z+Math.cos(t*1.3+m.phase)*m.r+Math.cos(t*3.7)*.13)
      m.group.rotation.y=t*1.7
      const flap=Math.sin(this.t*46+m.seed*7)*.95
      m.wl.rotation.z=flap
      m.wr.rotation.z=-flap
    }
  }
  geometry(spec){
    if(!this.geos.has(spec.id))this.geos.set(spec.id,birdGeometries(spec,this.mat))
    return this.geos.get(spec.id)
  }
  // The eagle of the zoo lives on its dead tree.
  residents(game){
    const homes=(game.world.props||[]).filter(p=>p.type==='birdmodel'&&p.species==='eagle'&&distance(p,game.focus)<200)
    this.captive=this.captive.filter(e=>{
      const keep=homes.includes(e.home)
      if(!keep)this.scene.remove(e)
      return keep
    })
    for(const p of homes){
      if(this.captive.some(e=>e.home===p))continue
      const e=new PerchedEagle(this.mat)
      e.home=p
      e.position.set(p.x,groundY(game.world,p)+1.6,p.z)
      e.rotation.y=p.yaw||0
      this.scene.add(e)
      this.captive.push(e)
    }
  }
  update(game,dt){
    this.t+=dt
    const pop=this.population
    this.agents=pop.update(game,dt)
    this.models.draw(pop,game)
    const {hour,month}=pop.when,focus=game.focus
    if(this.t>=this.next){
      this.next=this.t+1
      this.residents(game)
      const warmNight=(hour<6||hour>20)&&warmth(game)>10
      this.moths=this.moths.filter(m=>{
        const keep=warmNight&&m.world===game.world&&distance(m.head,focus)<190
        if(!keep)this.scene.remove(m.group)
        return keep
      })
      if(warmNight&&this.moths.length<36){
        const lamps=[...pop.map.features.near(focus,140)]
          .filter(p=>p.type==='lamp'&&distance(p,focus)<140&&(hash(p.x+':'+p.z)%100)<35)
          .sort((a,b)=>distance(a,focus)-distance(b,focus))
        for(const lamp of lamps.slice(0,3)){
          if(this.moths.some(m=>m.lamp===lamp))continue
          const head=this.lampHead(game.world,lamp),count=5+hash(lamp.x+':'+lamp.z)%7
          for(let i=0;i<count&&this.moths.length<36;i++)this.moths.push(this.makeMoth(game,lamp,head,i))
        }
      }
    }
    for(const e of this.captive)e.watch(this.t,3.7)
    this.stepMoths()
    if(this.crossing)this.cross(game,month,dt)
  }
  identify(pos,ray){
    let best
    for(const a of [...this.agents,...this.population.far]){
      if(!a.visible)continue
      const x=a.x-pos.x,y=a.y+a.tall*.58-pos.y,z=a.z-pos.z
      const t=x*ray[0]+y*ray[1]+z*ray[2]
      if(t<=0||best&&best.t<=t)continue
      if(Math.hypot(x-ray[0]*t,y-ray[1]*t,z-ray[2]*t)<a.radius+t*.007)
        best={t,name:a.spec.common||a.f.name}
    }
    return best
  }
  // Scripted flyovers use the same wings as birds from the resident population.
  cross(game,_month,dt){
    const focus=game.focus,world=game.world,c=this.crossing
    if(c){
      c.x+=Math.sin(c.heading)*c.speed*dt
      c.z+=Math.cos(c.heading)*c.speed*dt
      c.left-=c.speed*dt
      const k=Math.cos(c.heading),n=Math.sin(c.heading)
      for(const b of c.birds){
        // Each bird drifts a little in its place, so the flock breathes.
        const drift=c.wide*.22,x=b.at[0]+Math.sin(this.t*.5+b.phase*9)*drift,z=b.at[2]+Math.sin(this.t*.37+b.phase*5)*drift
        Object.assign(b,{x:c.x+k*x+n*z,y:c.y+b.at[1]+Math.sin(this.t*.6+b.phase*7)*drift*.6,z:c.z-n*x+k*z,heading:c.heading,roll:Math.cos(this.t*.5+b.phase*9)*-.1})
      }
      c.crowd.draw(c.birds,this.t)
      if(c.left<0||c.world!==world||Math.hypot(c.x-focus.x,c.z-focus.z)>420){
        for(const m of c.crowd.meshes)this.scene.remove(m)
        this.crossing=null
      }
      return
    }
  }
  startCrossing(game,spec,month){
    const rng=random([this.population.seed,spec.id,month])
    const [few,many,form,height]=lookOf(spec).group,{world,focus}=game,far=260
    // Geese and ducks go south in fall and north in spring. Others go anywhere.
    const way=form!=='V'?null:month>7?0:month>1&&month<5?Math.PI:null
    for(let tries=0;tries<5;tries++){
      const heading=way===null?rng()*TAU:way+(rng()-.5),side=(rng()-.5)*110
      const mid={x:focus.x+Math.cos(heading)*side,z:focus.z-Math.sin(heading)*side}
      const at=d=>({x:mid.x+Math.sin(heading)*d,z:mid.z+Math.cos(heading)*d}),a=at(-far),b=at(far)
      const roofs=skyline(world,a,b,18)
      if(roofs>70)continue
      const wide=spec.size*lookOf(spec).half*2,n=few+Math.floor(rng()*(many-few+1))
      if(!this.crowds.has(spec.id))this.crowds.set(spec.id,new BirdCrowd(spec,this.geometry(spec).air,this.mat,many))
      const crowd=this.crowds.get(spec.id)
      this.crossing={world,spec,crowd,heading,wide,...a,y:Math.max(groundY(world,a),groundY(world,mid),groundY(world,b))+Math.max(height*(.85+rng()*.3),roofs+8),
        speed:spec.fly*1.05,left:far*2,birds:Array.from({length:n},(_,i)=>({at:formation(form,i,wide,rng),phase:rng()}))}
      for(const m of crowd.meshes)this.scene.add(m)
      return this.crossing
    }
    return null
  }
}
