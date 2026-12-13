import {distance,forward,clamp,hash} from './math.js'
import {blocked} from './world.js'
import {touchesVehicle} from './driving.js'

export function conversation(game,npc,greeting){
  const {profile,world}=game
  const key='neighbor-'+world.id+'-'+npc.id
  const trust=profile.flags[key]||0
  const injured=npc.health<1
  const places=game.destinations().filter(p=>{
    const d=distance(npc,p)
    return d>56&&d<480
  })
  const stop=places[hash(npc.name)%places.length]
  const choices=[]
  const reply=(label,run)=>choices.push({label,run})
  const say=line=>game.say(npc.name,line)
  const grumps=['What are you looking at?','Another fine day to be left alone.',
    'Not interested, whatever it is.','Morning. Roads are busy enough, thanks.']
  let line=npc.kind==='grump'&&trust<=0?grumps[hash(npc.id+(npc.spoken||0))%grumps.length]:greeting
  if(injured||trust<0){
    line=injured?'I’m hurt. Can you help me sit down?':'You’ve got a nerve coming back here.'
    reply(injured?'Let me help you.':'I’m sorry. Let me make it right.',()=>{
      npc.health=1;npc.stun=0;profile.flags[key]=0
      say('Thank you. Let’s start over.')
    })
  }else{
    if(npc.id==='june'){
      const state=profile.flags.june||'new'
      const respond=(next,text)=>{profile.flags.june=next;say(text)}
      if(state==='new'){
        line='You look like you could use coffee. The window seat is open.'
        reply('Coffee sounds good.',()=>respond('coffee','Coming right up. Sugar?'))
      }else if(state==='coffee'){
        line='The Rialto has a western on tonight. Care to join me?'
        reply('Dinner and the late show',()=>{
          if(!game.spend(24))return
          game.shiftHour(2)
          respond('movie','We missed half the film talking. Next time, let’s just stay for coffee.')
        })
      }else if(state==='movie'){
        line='You pick next time. Where to?'
        reply('A drive out to the county line',()=>{
          if(!game.spend(10))return
          game.shiftHour(1)
          respond('steady','Funny how the car radio always finds a good station out there.')
        })
        reply('How about a walk?',()=>{game.shiftHour(1);say('You bring the old radio. I’ll bring a blanket.')})
      }else if(state==='steady'){
        line='There’s that smile. I’ve got the evening off. Want to split a pie by the lake?'
        reply('It’s a date',()=>{game.shiftHour(2);say('Same time next week? You pick the music.')})
      }else line='Hey, friend. I kept a slice of cherry pie back for you.'
      if(state!=='friends')reply('Let’s stay friends.',()=>respond('friends','Friends it is. Your window seat’s still yours.'))
      reply('Just the diner menu today.',()=>game.emit('place',world.places.find(p=>p.role==='diner')))
    }else if(npc.vendor){
      line=npc.vendor==='shop'?'Morning. Just passing through, or looking for something?':'Grab a stool. The pie’s still warm.'
      reply(npc.vendor==='shop'?'What’s the job?':'Let’s see the menu.',()=>game.emit('place',world.places.find(p=>p.role===npc.vendor)))
    }else if(stop&&!game.job&&(npc.kind!=='grump'||trust>0)){
      line=trust?'You came through for me last time. Got time for another run?':greeting+' Can you drop off a parcel for me?'
      reply('I’ll take it to '+stop.name,()=>{
        game.job={kind:'errand',name:'Parcel for '+npc.name,contact:npc.name,key,step:1,stop,end:'Got the delivery slip. I’ll put in a good word for you.'}
        game.setTarget(stop)
        say('Leave it at '+stop.name+'. They’ll sign for it.')
      })
    }
    if(stop&&!game.job)reply('Just directions to '+stop.name+', thanks.',()=>{
      game.setTarget(stop);say('Here, I’ve marked it on your map.')
    })
    // Locals as guides: nearby sights worth the walk, with a bearing you can follow.
    if(npc.kind!=='grump'||trust>0){
      const dirs=['north','northeast','east','southeast','south','southwest','west','northwest']
      const fromNpc=p=>distance(npc,p)
      const sights=[...(world.landmarks||[]),...world.places.filter(p=>p.name&&p.role!=='house')]
        .filter(p=>fromNpc(p)>25&&fromNpc(p)<900)
        .sort((a,b)=>fromNpc(a)-fromNpc(b))
      const seen=new Set()
      let offered=0
      for(const s of sights){
        if(seen.has(s.name)||offered>=2)continue
        seen.add(s.name);offered++
        const metres=Math.round(distance(game.body,s))
        reply('Show me '+s.name+' · '+metres+' m',()=>{
          game.setTarget(s)
          const bearing=((Math.atan2(s.x-npc.x,-(s.z-npc.z))*180/Math.PI)+360)%360
          say('Head '+dirs[Math.round(bearing/45)%8]+' — '+s.name+' is about '+metres+' meters. Follow the orange line on your map.')
        })
      }
    }
    reply('Excuse me.',()=>{
      profile.flags[key]=-1
      npc.wait=0;npc.talk=0
      say('Fine. Don’t come asking me for favors.')
    })
  }
  reply('I should go.',()=>say(injured?'Somebody call for help!':'Take care out there.'))
  return {name:npc.name,line,choices}
}

export function damageCar(car,amount){
  car.condition=clamp(car.condition-amount)
  car.speed*=.52
  if(!car.condition){car.speed=0;car.ai=false}
}
function hurt(game,p,amount){
  p.health=clamp((p.health??1)-amount)
  p.stun=p.health?1.4:16
  p.talk=p.wait=p.speed=0
  game.profile.flags['neighbor-'+game.world.id+'-'+p.id]=-1
  game.emit('sound','bump')
  game.emit('save')
}
export function impacts(game,dt){
  for(const p of game.people){
    if(p.stun>0){
      p.stun=Math.max(0,p.stun-dt)
      if(!p.stun&&!p.health)p.health=.25
    }
  }
  if(game.drone)return
  const v=game.vehicle
  if(v&&!v.animal&&Math.abs(v.speed)>3){
    for(const p of game.people){
      if(p.stun||!touchesVehicle(p,v,.24))continue
      const speed=Math.abs(v.speed)
      hurt(game,p,clamp(speed*.055,.2,1))
      const n=forward(p,v.yaw,Math.sign(v.speed)*Math.min(1.6,speed*.14))
      if(!blocked(game.world,n,.35))Object.assign(p,n)
      damageCar(v,speed*.007)
      break
    }
  }else if(!v&&game.time>(game.hitUntil||0)){
    for(const car of game.cars){
      if(!car.ai||car.speed<3||!touchesVehicle(game.player,car,.22))continue
      game.hitUntil=game.time+2
      car.speed=0
      game.emit('sound','bump')
      game.message('Hit by traffic — watch the crossing!')
      break
    }
  }
}
