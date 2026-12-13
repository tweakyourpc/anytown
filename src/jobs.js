// No work board, no pay: neighbors sometimes ask a small favor (an errand to
// walk or drive somewhere), and drone surveys record sites. Completion is its
// own reward — a note in your journal of favors done, nothing wallet-shaped.
import {distance} from './math.js'

export function jobLabel(game){
  const j=game.job
  if(!j)return ''
  if(j.kind==='survey')return game.drone?'Survey '+(j.step+1)+'/'+j.points.length+' · '+j.points[j.step].name:'Launch drone to resume survey'
  return 'Stop at '+(j.stop?.name||'')
}

export function cancelJob(game,reason='Favor canceled'){
  game.job=null
  game.setTarget(null)
  game.message(reason)
}

export function checkJob(game){
  const j=game.job
  if(!j||j.kind==='survey')return
  if(Math.abs(game.body.speed)>1.6)return
  const p=j.stop
  if(!p)return
  const end=game.path.at(-1)
  if(distance(p,game.body)>10 && (!end || distance(end,game.body)>6.7 || game.target?.name!==p.name))return
  if(j.kind==='errand')game.profile.flags[j.key]=1
  game.setTarget(null)
  game.job=null
  game.say(j.contact||'Guide',j.end)
  game.message(j.name+' complete',5)
  game.emit('sound','success')
  game.emit('save')
}
