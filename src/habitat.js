import {Grid,direction,distance,forward,project,TAU} from './math.js'
import {blocked,onRoad} from './world.js'
import {facade,nearRect} from './lawns.js'
import {groundY} from './elevation.js'
import {coverAt} from './wild.js'

const empty={near:()=>[]}
export function terrain(world){
  const props=new Grid(),pools=[]
  for(const p of world.props||[]){
    if(p.type==='tree'||p.type==='lamp')props.add(p)
    if(p.type==='fence')props.add({...p,width:p.size,length:.18,yaw:p.yaw||0},p,p.size)
    if(p.type==='pool'&&p.legs)pools.push(p)
  }
  // Only the pools matter to landsAround. Don't scan every street lamp per cell.
  return {...world,props:pools,features:props,streets:world.streets||empty,
    solids:world.solids||empty,limit:world.limit||{},unmapped:!world.solids}
}
export function waterAt(w,p){
  if(Number.isFinite(w.water?.maskAt?.(p.x,p.z))||w.water?.stops?.(p))return true
  for(const pool of w.props){
    const x=p.x-pool.x,z=p.z-pool.z
    if(x<pool.legs[0][0]||x>pool.legs.at(-1)[0])continue
    const i=pool.legs.findIndex(q=>q[0]>=x)
    if(Math.abs(pool.legs[i][1]-z)<pool.width/2)return true
  }
  return false
}
// Animals keep out of airports: airfields are fenced and wildlife is chased off (the keep-clear grid marks them).
export const airport=(w,p)=>coverAt(w.landuse,p.x,p.z)===3
export function clear(w,p,r,swim=false,perch){
  if(airport(w,p))return false
  if(!swim&&waterAt(w,p)||blocked(swim?{...w,water:null}:w,p,r)||onRoad(w,p,r+.25))return false
  for(const q of w.features.near(p,r+1)){
    if(q!==perch&&(q.type==='fence'?nearRect(p,r,q):distance(p,q)<r+.16))return false
  }
  return true
}
export function nearest(list,p,range,accept){
  let best
  for(const q of list){
    if(!accept(q))continue
    const d=distance(p,q)
    if(d<range){
      best=q
      range=d
    }
  }
  return best
}
export const treeAt=(w,p,r)=>nearest(w.features.near(p,r),p,r,q=>q.type==='tree')

// Follow a ray back to the bank, so drinkers stop on the dry side.
export function bank(w,p,r){
  if(!w.water&&!w.props.length)return
  for(let i=0;i<12;i++){
    const yaw=TAU*i/12
    for(let d=3;d<=51;d+=6){
      if(!waterAt(w,forward(p,yaw,d)))continue
      for(let k=d-1;k>0;k--){
        const q=forward(p,yaw,k)
        if(clear(w,q,r))return q
      }
      break
    }
  }
}

export function yard(w,a,game){
  const house=nearest(w.solids.near(a,45),a,45,q=>q.points&&(q.role==='house'||q.kind===1))
  if(!house)return
  const front=facade(w,house)
  if(!front)return
  a.house=house
  const r=a.rng,cat=a.id==='cat'
  const home=forward(front,front.yaw,cat?1:3.6,cat?house.plan?.entry||0:r.range(-.32,.32)*front.w)
  if(cat){
    const wall=nearest(w.features.near(home,9),home,9,q=>q.type==='fence')
    if(wall&&r()<.55)return {x:wall.x,z:wall.z,wall,mode:'perch',height:1.01}
    const height=house.role==='house'?.47:house.look?.base||0
    return {...home,mode:height?'perch':'rest',height}
  }
  if(!a.sleeping&&r()<.45){
    const walker=nearest(game.people||[],home,20,p=>p.path&&!game.wildAnimals?.some(b=>b.walker===p))
    if(walker){
      const beside=forward(walker,walker.yaw,-.9,.55)
      if(clear(w,beside,a.radius)){
        a.walker=walker
        a.door=home
        return beside
      }
    }
  }
  if(!a.sleeping&&r()<.16){
    a.returnTo=home
    return forward(home,front.yaw,1,r.pick([-7,7]))
  }
  return home
}
export function crown(w,a){
  let best
  for(const q of w.features.near(a,70))if(q.type==='tree'&&q.size>7&&distance(q,a)<70&&!(best?.size>=q.size))best=q
  return best&&{x:best.x,z:best.z,y:groundY(w,best)+best.size*.955,mode:'perch'}
}
export function landing(w,a,near){
  const r=a.rng
  if(a.family==='percher'||a.sleeping&&a.spec.fly){
    const tree=treeAt(w,near,18)
    if(tree){
      const p=forward(tree,r()*TAU,.64)
      if(clear(w,p,a.radius))return {...p,y:groundY(w,tree)+(tree.size||6)*.55,mode:'perch'}
    }
  }
  const shore=a.spec.habitat==='water'&&bank(w,near,a.radius)
  const p=shore||near
  if(clear(w,p,a.radius))return {x:p.x,z:p.z,y:groundY(w,p),mode:shore||a.family==='wader'?'wade':'ground'}
}

// Cars get a swept path, including the next second of travel.
export function trafficRisk(a,car){
  if(car.animal||car.boat||car.deck>2)return false
  const speed=car.speed||0
  if(!speed)return distance(a,car)<2.6+a.radius
  const end=forward(car,car.yaw||0,speed+Math.sign(speed)*3)
  return project(a,car,end).d<3+a.radius
}
export function awayFromCar(a,car){
  const yaw=car.yaw||0
  return yaw+(Math.sin(direction(car,a)-yaw)<0?-1:1)*Math.PI/2
}
