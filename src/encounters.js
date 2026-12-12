import {distance,direction,forward,clamp,turn,hash} from './math.js'
import {blocked} from './world.js'
import {touchesVehicle} from './driving.js'
import {models} from './vehicles.js'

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
  const grumps=['What are you looking at?','Another fine day to be left alone.','Not interested, whatever it is.',
    'You’re the Calloway kid. Figures.','Parking tickets, potholes, and now you. Great.']
  let line=npc.kind==='grump'&&trust<=0?grumps[hash(npc.id+(npc.spoken||0))%grumps.length]:greeting
  if(injured||trust<0){
    line=injured?'I’m hurt. Can you call somebody?':'You’ve got a nerve coming back here, Cash.'
    reply(injured?'I’ll cover the clinic bill · $15':'I’m sorry. Let me make it right · $10',()=>{
      if(!game.spend(injured?15:10))return
      npc.health=1;npc.stun=0;profile.flags[key]=0
      say('Thank you. Let’s start over.')
    })
  }else{
    if(npc.id==='june'&&!game.heat){
      const state=profile.flags.june||'new'
      const respond=(next,text)=>{profile.flags.june=next;say(text)}
      if(state==='new'){
        line='Three days back and you still sit facing the door. Want some company, Cash?'
        reply('I saved you the window seat.',()=>respond('coffee','Give me ten minutes to close up. I was hoping you’d ask.'))
      }else if(state==='coffee'){
        line='I make coffee all day. Take me somewhere I don’t have to wash the cups?'
        reply('Coffee at the depot, just us · $12',()=>{
          if(!game.spend(12))return
          game.shiftHour(1)
          respond('movie','We missed two trains talking. Next time, let’s catch the late show.')
        })
      }else if(state==='movie'){
        line='The Rialto rents out the whole balcony on Tuesdays. Think we could swing it?'
        reply('Balcony seats and dinner for two · $120',()=>{
          if(!game.spend(120))return
          game.shiftHour(3)
          respond('steady','Cash, I liked the movie. I liked holding your hand through the scary parts even better.')
        })
        reply('I’m saving up. How about a walk?',()=>{game.shiftHour(1);say('You bring that old radio. I’ll bring a blanket.')})
      }else if(state==='steady'){
        line='There’s that smile. I’ve got the evening off. Want to split a pie by the lake?'
        reply('It’s a date · $18',()=>{if(game.spend(18)){game.shiftHour(2);say('Same time next week? You pick the music.')}})
      }else line='Hey, friend. I kept a slice of cherry pie back for you.'
      if(state!=='friends')reply('Let’s stay friends.',()=>respond('friends','Friends it is. Your window seat’s still yours.'))
      reply('Just the diner menu today.',()=>game.emit('place',world.places.find(p=>p.role==='diner')))
    }else if(npc.vendor){
      line=npc.vendor==='shop'?'Cash, you looking for work or just passing through?':'Grab a stool, Cash. The pie’s still warm.'
      reply(npc.vendor==='shop'?'What’s the job?':'Let’s see the menu.',()=>game.emit('place',world.places.find(p=>p.role===npc.vendor)))
    }else if(npc.kind==='shady'){
      const lines=['Keep walking, parolee. Unless you want to make some real money.','You’ve got the look of a man who needs cash, Cash.',
        'Deputies roll past here every twenty minutes. Make it quick.','I don’t know you. Let’s keep it that way.','Nice car. Be a shame if somebody noticed it.']
      line=lines[hash(npc.id+(npc.spoken||0))%lines.length]
      if(stop&&!game.job&&!game.heat){
        reply('No questions asked · $95 to '+stop.name,()=>{
          game.job={kind:'errand',hot:true,name:'Package for '+npc.name,contact:npc.name,key,pay:95,step:1,stop,
            end:'Pleasure doing business. You never met me.'}
          game.setTarget(stop)
          say('Don’t open it. Don’t speed. Don’t get pulled over.')
        })
      }
    }else if(stop&&!game.job&&!game.heat&&(npc.kind!=='grump'||trust>0)){
      line=trust?'You came through for me last time. Got time for another run?':greeting+' Can you drop off a parcel for me?'
      const pay=trust?48:30
      reply('I’ll take it to '+stop.name+' · $'+pay,()=>{
        game.job={kind:'errand',name:'Parcel for '+npc.name,contact:npc.name,key,pay,step:1,stop,end:'Got the delivery slip. I’ll put in a good word for you.'}
        game.setTarget(stop)
        say('Leave it at '+stop.name+'. I’ll pay when they sign for it.')
      })
    }
    if(stop&&!game.job)reply('Just directions to '+stop.name+', thanks.',()=>{
      game.setTarget(stop);say('Here, I’ve marked it on your map.')
    })
    reply('Get out of my way.',()=>{
      profile.flags[key]=-1
      npc.wait=0;npc.talk=0
      if(game.heat)game.crime('Witness report')
      else say('Fine. Don’t come asking me for favors.')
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
export function pulse(game,target){
  if(game.profile.mode!=='Action'||game.vehicle||game.drone||game.cooldown>game.time)return
  const player=game.player
  if(target===undefined){
    target=[...game.people,...game.cars].filter(p=>!p.animal&&!p.police&&Math.abs(turn(player.yaw,direction(player,p)))<.48)
      .sort((a,b)=>distance(a,player)-distance(b,player))[0]
  }
  game.cooldown=game.time+.42
  game.emit('sound','pulse')
  if(target&&!target.police&&!target.animal)player.yaw=player.wantedYaw=direction(player,target)
  const d=target?distance(player,target):Infinity
  let length=Math.min(26,d)
  for(let i=.5;i<length;i+=.45){
    if(blocked(game.world,forward(player,player.yaw,i),.08)){length=i;break}
  }
  game.emit('flash',forward(player,player.yaw,length))
  if(length<d||target.animal||target.police){game.message('Pulse missed',1);return}
  if(target.type){
    damageCar(target,.37)
    game.crime('Vehicle damage')
    game.message(models[target.type].name+' · '+Math.round(target.condition*100)+'% condition')
  }else{
    hurt(game,target,.52)
    game.felony=(game.felony||0)+1
    game.crime('Assault reported',2)
    game.message(target.name+(target.health?' is hurt':' needs help'))
  }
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
      // A low-speed brush knocks someone over; it takes real speed to be a hit and run.
      if(speed>6.5&&game.action){game.felony=(game.felony||0)+1;game.crime('Hit and run',3)}
      break
    }
  }else if(!v&&game.time>(game.hitUntil||0)&&!game.shield){
    for(const car of game.cars){
      if(!car.ai||car.speed<3||!touchesVehicle(game.player,car,.22))continue
      game.injure(car.speed*.047,'traffic')
      game.hitUntil=game.time+2
      car.speed=0
      game.emit('sound','bump')
      if(game.health>0)game.message('Hit by traffic · Rest, eat or see a doctor to recover')
      break
    }
  }
}
