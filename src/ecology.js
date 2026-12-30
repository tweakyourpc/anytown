import {ANIMALS,animalById} from './animals.js'
import {fauna} from './fauna.js'
import {fieldAt} from './farm.js'
import {awake,density,landsAround,lives,regionOf,seasonal} from './fauna-life.js'
import {warmth} from './climate.js'
import {groundY} from './elevation.js'
import {direction,distance,forward,random,TAU} from './math.js'
import {hasSubway} from './subway.js'
import {species} from './species.js'
import {distances,habits} from './habits.js'
import {clear,landing,terrain,treeAt,yard,crown} from './habitat.js'
import {roomFor} from './herd.js'
import {live} from './animal-life.js'
import {fly} from './bird-life.js'

const side=200,area=(side/1000)**2
const breeds=['beagle','shepherd','labrador']
export const drawable=new Set([...ANIMALS.filter(s=>s.status==='live'&&!breeds.includes(s.id)).map(s=>s.id==='deer'?'whitetail':s.id),
  'dog','bat','firefly','cottontail','jackrabbit',...fauna.filter(f=>species[f.id]&&!breeds.includes(f.id)).map(f=>f.id)])
const residents=fauna.filter(f=>drawable.has(f.id))
const spring=new Set(['whitetail','bison','horse','cow','sheep','goat','goose','mallard','raccoon','redfox','cottontail'])
export function individual(id,key,point,land,when,index=0){
  const f=residents.find(q=>q.id===id),rng=random(key)
  const type=id==='dog'?rng.pick(breeds):id==='whitetail'?'deer':id
  const spec=animalById(type)||f,body=species[type],family=habits[id].family
  const young=index>0&&spring.has(id)&&when.month>=3&&when.month<=5&&rng()<.38
  const scale=young?.63:1,tall=(body?.tall||spec.size*.55||.28)*scale
  const radius=Math.max(.1,body?body.head.at(-1)[0]*scale:tall*.68)
  return {id,key,type,f,spec,family,rng,land,index,scale,tall,radius,...point,...distances(id,land,spec.flush),
    home:point,heading:rng()*TAU,phase:rng()*TAU,timer:rng.range(3,14),speed:0,odo:0,mode:'rest',
    sleeping:awake(f,when.hour)<.1,pitch:0,roll:0,fear:0}
}

function settle(w,a,game,others){
  const r=a.rng,pet=a.family==='pet',bird=a.spec.fly>0
  let base=pet?yard(w,a,game):a.home
  if(!base)return false
  if(a.sleeping&&!pet&&!bird){
    const tree=treeAt(w,base,15)
    if(tree)base=forward(tree,a.heading,a.radius+.35)
  }
  for(let i=0;i<10;i++){
    const p=i?forward(base,r()*TAU,r.range(.5,pet?2:9)):base
    const spot=bird?landing(w,a,p):p
    if(!spot)continue
    if(!bird&&!clear(w,spot,a.radius,false,spot.wall))continue
    // Cattle, horses and sheep graze. Nobody lets them into the corn.
    if(a.f.group==='farm animals'&&!/^(hay)?$/.test(fieldAt(w,spot.x,spot.z)?.crop||''))continue
    if(!roomFor(a,spot,others)||game.cars?.some(v=>distance(v,spot)<a.radius+(v.animal?1:3)))continue
    a.x=spot.x
    a.z=spot.z
    a.y=spot.y??groundY(w,spot)+(spot.height||0)
    a.home={x:a.x,z:a.z,y:a.y}
    if(spot.wall)a.heading=spot.wall.yaw+Math.PI/2
    a.mode=spot.mode||(a.sleeping?'sleep':'rest')
    if(bird){
      a.tx=a.x
      a.tz=a.z
      a.ty=a.y
      a.spot=spot
      const top=a.id==='eagle'&&!a.sleeping&&r()<.4&&crown(w,a)
      if(top){
        // An eagle takes the tallest tree around and sits on top of it.
        Object.assign(a,top)
        a.home=top
      }else if(a.family==='soarer'&&!a.sleeping){
        a.mode='fly'
        a.airborne=true
        a.y+=42
        a.ty=a.y
      }
    }
    return true
  }
  return false
}

// When the hour changes under a stationary observer, newcomers approach
// their feeding grounds from outside the near circle.
function arrive(pop,a,focus){
  if(a.sleeping||a.family==='pet')return false
  const w=pop.map
  const p=forward(focus,direction(focus,a),a.spec.fly?Math.max(72,a.f.sight+2):72)
  if(!clear(w,p,a.radius)||!roomFor(a,p,pop.agents))return false
  a.heading=direction(p,a)
  a.x=p.x
  a.z=p.z
  a.y=groundY(w,p)
  if(a.spec.fly>0){
    a.mode='fly'
    a.y+=22
    a.ty=a.y
  }else a.arriving=true
  return true
}

// Throw once for a group. The mean group size cancels when counting individuals.
// Sight only selects cells to visit and which of their inhabitants to draw.
function groups(cell,rates){
  const result=[]
  for(const {f,land,mean} of rates){
    if(cell.edge>f.sight+65)continue
    const key=cell.key+'/'+f.id,r=random(key)
    for(let n=Math.floor(mean+r());n>0;n--){
      const p={x:cell.x+side*(r()-.5),z:cell.z+side*(r()-.5)}
      const count=r.int(...f.herd),gap=species[f.id]?.tall||1
      const members=[]
      for(let j=0;j<count;j++){
        const at=j?forward(p,j*2.4,Math.sqrt(j)*(f.id==='firefly'?1.6:Math.max(1.1,gap*2.8))):p
        members.push({at,key:key+'/'+n+'/'+j,index:j})
      }
      result.push({f,land,members,heading:r()*TAU,flight:r()})
    }
  }
  return result
}

export class Ecology{
  constructor(){
    this.agents=[]
    this.swarms=[]
    this.far=[]
    this.cells=new Map()
    this.time=0
  }
  season(game,stamp){
    const {world}=game
    const when=this.when={hour:(stamp%24+24)%24,month:new Date(stamp*3600000).getUTCMonth()}
    const warm=warmth(game)>=12
    const place={lat:world.lat??40,lon:world.lon??-91.5}
    this.place=place
    const region=regionOf(place),subway=hasSubway(world)
    this.seed=[place.lat,place.lon,world.seed,stamp].join(':')
    this.stamp=stamp
    this.cells.clear()
    this.rates=new Map()
    // Nobody keeps cattle in a national park or in the wilderness. There the big animals
    // are out in the open, see ratesFor.
    const wild=world.park||world.wild
    this.available=residents.filter(f=>lives(f,place)&&!(wild&&f.group==='farm animals')&&seasonal(f,region,when.month)&&
      !(subway&&f.id==='pigeon')&&(f.id!=='firefly'||warm&&(when.hour>=19||when.hour<6)))
      .map(f=>({f,shown:f.seen*awake(f,when.hour)*seasonal(f,region,when.month),region,
        meet:wild&&/^(big game|predators)$/.test(f.group)?.5*awake(f,when.hour)*seasonal(f,region,when.month):0}))
    this.reach=Math.max(0,...this.available.map(q=>q.f.sight))
  }
  // Why an animal is not around: the first rule that keeps it away.
  explain(id){
    const f=fauna.find(f=>f.id===id)
    if(!f)return [id+'.table: needs a line in fauna.js']
    if(!drawable.has(id))return [id+'.model: needs a model in the game']
    const q=this.available.find(q=>q.f===f),region=regionOf(this.place)
    if(!q)return [!lives(f,this.place)?`${id}.region: does not live here (${region})`:!seasonal(f,region,this.when.month)?`${id}.season: away in this month, needs ${f.season}`:`${id}.never: kept out of this place`]
    const kinds=[...new Set([...this.cells.values()].flatMap(c=>c.lands))],good=kinds.filter(k=>density(f,region,k))
    if(!good.length)return [`${id}.habitat: found ${kinds.join(', ')}, needs ${Object.keys(f.habitat).join(', ')}`]
    if(awake(f,this.when.hour)<.1)return [`${id}.hour: asleep, needs ${f.active}`]
    const mean=[...this.cells.values()].reduce((n,c)=>n+(this.ratesFor(c.lands).find(q=>q.f===f)?.mean||0),0)
    return [`${id}.luck: may be here, ${mean.toFixed(2)} groups expected in sight`]
  }
  ratesFor(lands){
    const key=lands.join()
    if(!this.rates.has(key)){
      const rates=[]
      for(const {f,shown,region,meet} of this.available){
        let land,best=0
        for(const kind of lands){
          const d=density(f,region,kind)
          if(d>best){
            best=d
            land=kind
          }
        }
        // The table counts animals per square kilometre of a whole region. In a park every second lookout
        // over good land has a herd of each kind in sight.
        const lookout=area/(Math.PI*(f.sight/1000)**2)
        if(best)rates.push({f,land,mean:Math.max(area*best*shown*2/(f.herd[0]+f.herd[1]),lookout*meet*best/f.km2)})
      }
      this.rates.set(key,rates)
    }
    return this.rates.get(key)
  }
  scan(game,first,changed){
    const {focus}=game,w=this.map
    const ix=Math.round(focus.x/side),iz=Math.round(focus.z/side),reach=Math.ceil((this.reach+75)/side)
    const before=this.cells,next=new Map(),choices=[]
    for(let i=ix-reach;i<=ix+reach;i++)for(let j=iz-reach;j<=iz+reach;j++){
      const x=i*side,z=j*side,key=i+','+j
      const edge=Math.hypot(Math.max(0,Math.abs(x-focus.x)-100),Math.max(0,Math.abs(z-focus.z)-100))
      if(edge>this.reach+65)continue
      let cell=before.get(key)
      if(!cell||edge<cell.edge){
        // Generate another ring only when a smaller kind could come into range.
        const bound=Math.max(0,Math.floor(edge/100)*100)
        const lands=cell?.lands||landsAround(w.unmapped?game.world:w,{x,z})
        const old=cell?.groups||[]
        cell={x,z,key:this.seed+'/'+key,edge:bound,lands}
        cell.groups=old.concat(groups(cell,this.ratesFor(lands).filter(q=>!old.some(g=>g.f===q.f))))
      }
      next.set(key,cell)
      for(const group of cell.groups){
        const range=Math.max(90,group.f.sight+16)
        if(edge>range+55)continue
        for(const slot of group.members){
          if(slot.used)continue
          const d=distance(slot.at,focus)
          if(d<=range)choices.push({slot,group,d})
        }
      }
    }
    this.cells=next
    const keep=a=>distance(a,focus)<=65||a.stamp===this.stamp&&distance(a,focus)<Math.max(105,a.f.sight+26)
    // A distant pasture costs one instanced draw. Only nearby animals need steering.
    const saved=[...this.agents,...this.far]
    this.agents=[]
    game.wildAnimals=this.agents
    this.far=[]
    for(const a of saved){
      if(a.stamp!==this.stamp){
        a.sleeping=awake(a.f,this.when.hour)<.1
        a.checked=false
        if(a.sleeping&&a.id==='bat')a.airborne=false
      }
      if(!keep(a)){
        if(!a.depart)a.slot.used=false
      }else if(a.family==='grazer'&&distance(a,focus)>110)this.far.push(a)
      else this.agents.push(a)
    }
    while(this.agents.length>40){
      const far=this.agents.reduce((a,b)=>distance(a,focus)>distance(b,focus)?a:b)
      this.agents.splice(this.agents.indexOf(far),1)
      if(far.family==='grazer')this.far.push(far)
      else far.slot.used=false
    }
    this.swarms=this.swarms.filter(s=>{
      if(distance(s,focus)<65||s.stamp===this.stamp&&distance(s,focus)<105)return true
      s.slot.used=false
      return false
    })
    const active=new Set(saved.map(a=>a.key))
    choices.sort((a,b)=>a.d-b.d)
    for(const {slot,group,d} of choices){
      const {f,land}=group
      if(f.id==='firefly'){
        slot.used=true
        if(!first&&d<65&&this.swarms.some(s=>s.stamp!==this.stamp))continue
        if(clear(w,slot.at,.04))this.swarms.push({...slot.at,slot,key:slot.key,stamp:this.stamp,
          y:groundY(w,slot.at),phase:random(slot.key)()*TAU,glow:first?1:0})
        continue
      }
      const distant=habits[f.id].family==='grazer'&&d>110
      if(!distant&&this.agents.length>=40){
        const far=this.agents.reduce((a,b)=>distance(a,focus)>distance(b,focus)?a:b)
        if(distance(far,focus)<Math.max(65,d+10))continue
        this.agents.splice(this.agents.indexOf(far),1)
        far.slot.used=false
      }
      slot.used=true
      if(active.has(slot.key))continue
      const a=individual(f.id,slot.key,slot.at,land,this.when,slot.index)
      const herd=distant?this.far:this.agents
      if(!settle(w,a,game,herd))continue
      if(!first&&distance(a,focus)<64&&(!changed||!arrive(this,a,focus)))continue
      Object.assign(a,{slot,group,stamp:this.stamp})
      herd.push(a)
    }
    this.last={x:focus.x,z:focus.z}
  }
  update(game,dt){
    const {world,focus}=game,stamp=Math.floor(((game.ms??0)+(game.zoneOffset||0))/3600000)
    const fresh=this.world!==world,changed=this.stamp!==stamp
    const first=!this.last||distance(focus,this.last)>160||fresh&&this.world?.id!==world.id
    if(fresh){
      this.world=world
      this.map=terrain(world)
      if(first){
        this.agents=[]
        this.far=[]
        this.swarms=[]
      }
    }
    if(fresh||changed||distance(this.last,focus)>9){
      if(fresh||changed)this.season(game,stamp)
      this.scan(game,first,changed)
    }
    this.time+=dt
    const warmNight=this.available.some(q=>q.f.id==='firefly')
    for(const s of this.swarms)s.glow=Math.max(0,Math.min(1,s.glow+(warmNight?dt:-dt)))
    for(const a of this.far){
      a.range=distance(a,focus)
      a.visible=a.range<a.f.sight
    }
    game.wildAnimals=this.agents
    for(const a of this.agents){
      a.range=distance(a,focus)
      a.visible=a.range<a.f.sight
      if(a.spec.fly>0)fly(this,game,a,dt)
      else if(a.range<110||a.arriving)live(this,game,a,dt)
      a.range=distance(a,focus)
      a.visible=a.range<a.f.sight&&!a.hidden
    }
    return this.agents
  }
}
