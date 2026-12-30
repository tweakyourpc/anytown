import {renew} from './traffic.js'
import {prepare} from './world.js'
import {keepFacing} from './subway.js'
import {distance} from './math.js'
import {streetsBelow,within} from './drone.js'
import {reading} from './guide.js'
import {fetchEnergy} from './energy.js'

export const url=URL.createObjectURL(new Blob([__WORKER__],{type:'text/javascript'}))
export class Districts{
  constructor(place,half){
    this.half=half
    this.meta={...place,id:'map-'+place.lat+'-'+place.lon}
    this.worker=new Worker(url)
    this.next=0
  }
  stop(){this.worker.terminate();this.leading?.terminate()}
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
      fetchEnergy(data.world).then(energy=>{
        this.pending=false;this.failures=0
        data.world.energy=energy
        try{ready(data.world)}catch(e){done(e.message)}
      })
    }
    this.worker.postMessage({meta:this.meta,half:this.half,center})
  }
  repopulate(game,world){
    const at=this.at(game)
    this.lastCrowd={x:at.x,z:at.z};this.crowdAt=game.time
    renew(game,world)
  }
  // Whose surroundings are wanted: a traveller stepping through a portal, the train's
  // next stop, a drone low enough to see streets, or the player.
  at(game){
    const {drone}=game
    return game.crossing||game.transit?.run?.to.entry||(drone?{x:drone.x+(drone.vx||0)*3,z:drone.z+(drone.vz||0)*3}:game.focus)
  }
  // Work out the whole way to a far destination, once, and again when well under way.
  lead(game){
    const {target,world,guide}=game,from=game.focus
    if(!target?.town||!world.template||this.leading||performance.now()<(this.leadAfter||0)||within(world,target,0))return
    if(guide&&distance(guide.to,target)<1&&distance(guide.from,from)<guide.reach)return
    const to={x:target.x,z:target.z},worker=this.leading=new Worker(url),at={x:from.x,z:from.z}
    const done=()=>{worker.terminate();this.leading=null}
    worker.onerror=()=>{done();this.leadAfter=performance.now()+60000}
    worker.onmessage=({data})=>{
      done()
      if(!data.guide){this.leadAfter=performance.now()+60000;return}
      game.guide={to,from:at,reach:data.guide.reach,left:reading(data.guide)}
      if(game.target&&distance(game.target,to)<1)game.reroute()
    }
    worker.postMessage({guide:{projection:world.projection,template:world.template,from:at,to}})
  }
  follow(game,refresh,report){
    this.lead(game)
    if(this.nextCheck==null||game.time>=this.nextCheck){
      this.nextCheck=game.time+1
      const town=game.world.towns.find(p=>distance(p,game.focus)<680)
      if(!game.place&&town&&game.world.name.split(',')[0]!==town.name){
        game.world.name=town.name
        if(!game.drone)game.message('Entering '+town.name)
      }
    }
    // Also for whoever stands still: cars drive off, others come along.
    if((distance(this.at(game),this.lastCrowd||game.world.spawn)>100||game.time-(this.crowdAt??=game.time)>15)&&(!game.drone||streetsBelow(game))){
      this.repopulate(game,game.world)
    }
    if(this.pending||this.next>performance.now())return
    if(game.drone&&!game.crossing&&!streetsBelow(game))return
    const at=()=>this.at(game)
    const {x,z}=at(),c=game.world.center,h=this.half
    if(Math.max(Math.abs(x-c.x),Math.abs(z-c.z))<h*.53)return
    const center={x:Math.round(x/(h*.6))*h*.6,z:Math.round(z/(h*.6))*h*.6}
    if(this.barren===center.x+','+center.z&&!game.crossing)return
    report('Loading nearby streets…')
    this.request(center,n=>report('Nearby streets · '+n),data=>{
      report('')
      if(Math.max(Math.abs(at().x-center.x),Math.abs(at().z-center.z))>h*(game.drone?1.4:.88))return
      const world=keepFacing(game,()=>prepare(data))
      world.name=game.world.name
      if(!world.asked)for(const k of ['region','country','nation'])world[k]=game.world[k]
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
      game.arrive()
    },problem=>{
      report('')
      // Out at sea or over a wilderness there are simply no streets.
      if(game.drone&&/^No (streets|connected|safe)/.test(problem)){
        this.barren=center.x+','+center.z;this.next=0;this.failures=0
        if(game.crossing){game.crossing=null;game.message('No road near enough down there. Fly closer to land and try again.',6)}
        return
      }
      if(game.crossing){game.crossing=null;game.message('The streets down there would not load. Try the portal again in a moment.',6);return}
      game.message(problem+' Trying again in '+Math.round(this.wait/1000)+' seconds.',6)})
  }
}
