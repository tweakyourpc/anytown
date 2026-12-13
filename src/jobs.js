import {distance} from './math.js'
import {models} from './vehicles.js'

export const contracts=[
  {name:'Day Three',pay:300,vehicle:'pickup',pick:'Walt’s Supply',drop:'Hollow Grain Co.',
    start:'The board thinks you work for me. My red pickup is by the theater. Bring the feed to the mill.',
    end:'Three days out and already making an honest living. Think you can keep this up?'},
  {name:'Dale’s Wagon',pay:450,vehicle:'wagon',pick:'Spin Cycle',drop:'Dale’s Motors',
    start:'Dale left the green wagon by Spin Cycle. Bring it to his garage. The man still owes me for the tires.',
    end:'Dale says you scratched it. I told him the scratches are how you know it’s his.'},
  {name:'Spin Cycle',pay:600,pick:'Spin Cycle',drop:'Union Depot',
    start:'Pick up the clean sheets and drop them at the depot. Don’t ask about the extra pocket.',
    end:'Nice work, Cash. Even the money smells like lavender.'},
  {name:'Ears to the Ground',pay:800,pick:'Red Barn',vehicle:'combine',harvest:36,drop:'Red Barn',
    start:'Bring in thirty-six patches of corn with the combine. Field’s east of your house. Park at the red barn.',
    end:'Your uncle used to do that before his first cup of coffee.'},
  {name:'Last Picture Show',pay:1200,pick:'Rialto',drop:'Sunset Lodge',timer:110,
    start:'Pick up the last reel at the Rialto. Get to the lodge before they notice the picture’s gone.',
    end:'The mayor cried at the end. The parole board heard only good things.'}
]

export function workOffer(game){
  if(game.walking || game.world.osm || game.profile.jobs>=contracts.length)return null
  return contracts[game.profile.jobs]
}

function spot(world,name){return world.places.find(p=>p.name===name)}

export function beginJob(game,kind='story'){
  if(game.walking || game.job || game.drone)return
  if(kind==='story'){
    const contract=workOffer(game)
    if(!contract)return
    const target=spot(game.world,contract.pick)
    const vehicle=contract.vehicle && game.cars.filter(v=>v.type===contract.vehicle)
      .sort((a,b)=>distance(a,target)-distance(b,target))[0]
    if(contract.vehicle && !vehicle){game.message('That ride is unavailable. Return to the county to try again.');return}
    game.job={...contract,vehicle:vehicle?.id,kind,step:0,base:game.profile.harvest}
    game.setTarget(vehicle?{...vehicle,name:models[vehicle.type].name}:target)
    game.say('Walt',contract.start)
  }else{
    if(!game.vehicle || game.vehicle.animal){game.message('Get into a car to take a fare.');return}
    const choices=game.destinations().filter(p=>distance(p,game.body)>72)
    if(!choices.length){game.message('No nearby fares. Try another block.');return}
    const stop=game.rng.pick(choices)
    const pay=Math.round(35+distance(stop,game.body)*.29)
    game.job={kind,name:'County cab',vehicle:game.vehicle.id,step:1,pay,stop,end:'Thanks. Keep the change.'}
    game.setTarget(stop)
    game.say('Passenger','I need a ride to '+stop.name+'. I’ve got '+pay+' dollars.')
  }
}

export function jobLabel(game){
  const j=game.job
  if(!j)return ''
  if(j.kind==='survey')return game.drone?'Survey '+(j.step+1)+'/'+j.points.length+' · '+j.points[j.step].name:'Launch drone to resume survey'
  if(j.vehicle && j.vehicle!==game.vehicle?.id){
    const v=game.cars.find(v=>v.id===j.vehicle)
    return v?'Get in the '+models[v.type].name:'Find the car'
  }
  if(!j.step && j.harvest)return 'Harvest corn · '+Math.min(j.harvest,game.profile.harvest-j.base)+' / '+j.harvest
  if(!j.step)return 'Collect at '+j.pick
  if(game.heat)return 'Lose the sheriff'
  return 'Stop at '+(j.stop?.name||j.drop)
}

export function cancelJob(game,reason='Job canceled'){
  game.job=null
  game.setTarget(null)
  game.message(reason)
}

export function checkJob(game){
  const j=game.job
  if(!j||j.kind==='survey')return
  if(j.due && game.time>j.due){cancelJob(game,'Time’s up. Walt will let you try again.');return}
  if(j.vehicle && j.vehicle!==game.vehicle?.id)return
  if(!j.step){
    if(j.harvest && game.profile.harvest-j.base<j.harvest){
      if(!j.field){
        j.field=true
        game.setTarget({x:42,z:266,name:'East field'})
      }
      return
    }
    if(!j.vehicle && distance(game.body,spot(game.world,j.pick))>6.5)return
    j.step=1
    j.due=j.timer?game.time+j.timer:null
    game.setTarget(spot(game.world,j.drop))
    game.message('Next stop · '+j.drop)
    return
  }
  if(game.heat>0||Math.abs(game.body.speed)>1.6)return
  const p=j.stop||spot(game.world,j.drop)
  const end=game.path.at(-1)
  if(distance(p,game.body)>10 && (!end || distance(end,game.body)>6.7 || game.target?.name!==p.name))return
  if(j.kind==='story')game.profile.jobs++
  else if(j.kind==='errand')game.profile.flags[j.key]=1
  else game.profile.fares++
  game.profile.money+=j.pay
  game.setTarget(null)
  game.job=null
  game.say(j.kind==='story'?'Walt':j.contact||'Passenger',j.end)
  game.message(j.name+' complete   +$'+j.pay,5)
  game.emit('sound','success')
  game.emit('save')
  if(j.hot&&game.rng()<.3)game.crime('Anonymous tip about a package drop',1)
}
