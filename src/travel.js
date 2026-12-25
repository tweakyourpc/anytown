import {population,trafficCap} from './traffic.js'
import {prepare} from './world.js'
import {keepFacing} from './subway.js'
import {distance} from './math.js'

const url=URL.createObjectURL(new Blob([__WORKER__],{type:'text/javascript'}))
export class Districts{
  constructor(place,half){
    this.half=half
    this.meta={...place,id:'map-'+place.lat+'-'+place.lon}
    this.worker=new Worker(url)
    this.next=0
  }
  stop(){this.worker.terminate()}
  request(center,report,ready,fail){
    this.pending=true
    const done=error=>{
      this.pending=false
      this.failures=(this.failures||0)+1
      this.wait=Math.min(600000,15000*2**(this.failures-1))
      this.next=performance.now()+this.wait
      fail(error)
    }
    this.worker.onerror=()=>done('Unable to start the map reader.')
    this.worker.onmessage=({data})=>{
      if(data.error)return done(data.error==='Failed to fetch'?'Map download failed. Check your connection or try an offline town.':data.error)
      if(data.progress)return report(data.progress)
      this.pending=false;this.failures=0
      try{ready(data.world)}catch(e){done(e.message)}
    }
    this.worker.postMessage({meta:this.meta,half:this.half,center})
  }
  repopulate(game,world){
    this.lastCrowd={x:game.body.x,z:game.body.z}
    const {cars,people}=population(world,game.profile,game.body)
    const keep=game.cars.filter(v=>v===game.vehicle||v.owned||v.id===game.job?.vehicle||
      (distance(v,game.body)<85&&(!v.ai||game.world===world)))
    for(const v of keep){
      if(!v.ai)v.edge=v.previous=null
      if(world!==game.world){v.route=[];v.refresh=0}
    }
    let room=trafficCap(game.profile)-keep.filter(v=>v.ai).length
    const fresh=cars.filter(v=>!v.owned&&!keep.some(k=>distance(k,v)<5)&&distance(v,game.body)>7&&(!v.ai||room-->0))
    for(const car of fresh)car.id+='-'+Math.floor(game.time)
    game.cars=keep.concat(fresh)
    const locals=game.people.filter(p=>distance(p,game.body)<55)
    game.people=locals.concat(people.filter(p=>distance(p,game.body)>6&&!locals.some(k=>distance(k,p)<2)))
  }
  follow(game,refresh,report){
    if(game.drone)return
    if(this.nextCheck==null||game.time>=this.nextCheck){
      this.nextCheck=game.time+1
      const town=game.world.towns.find(p=>distance(p,game.body)<680)
      if(town&&game.world.name.split(',')[0]!==town.name){
        game.world.name=town.name
        game.message('Entering '+town.name)
      }
    }
    if(distance(game.body,this.lastCrowd||game.world.spawn)>100){
      this.repopulate(game,game.world)
    }
    if(this.pending||this.next>performance.now())return
    // On a train, load the streets around the next stop instead of the tunnel.
    const at=()=>game.transit?.run?.to.entry||(game.drone?game.focus:game.body)
    const {x,z}=at(),c=game.world.center,h=this.half
    if(Math.max(Math.abs(x-c.x),Math.abs(z-c.z))<h*.53)return
    const center={x:Math.round(x/(h*.6))*h*.6,z:Math.round(z/(h*.6))*h*.6}
    report('Loading nearby streets…')
    this.request(center,n=>report('Nearby streets · '+n),data=>{
      report('')
      if(game.drone||Math.max(Math.abs(at().x-center.x),Math.abs(at().z-center.z))>h*.88)return
      const world=keepFacing(game,()=>prepare(data))
      world.name=game.world.name
      world.region=game.world.region
      world.country=game.world.country
      world.zone=game.world.zone
      this.repopulate(game,world)
      game.world=world
      game.stops=null
      game.cruiseHeight=world.buildings.reduce((h,b)=>Math.max(h,b.height+9),39)
      if(game.target?.town&&game.autopilot){
        const problem=game.startTrip()
        if(problem){game.endTrip(false);game.message(problem)}
      }else if(game.target&&!game.autopilot)game.setTarget(game.target)
      refresh()
    },problem=>{report('');game.message(problem+' Trying again in '+Math.round(this.wait/1000)+' seconds.',6)})
  }
}
