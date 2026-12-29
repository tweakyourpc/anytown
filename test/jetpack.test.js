import test from 'node:test'
import assert from 'node:assert/strict'
import {Simulation,newProfile} from '../src/simulation.js'
import {countryside} from '../src/county.js'
import {prepare,blocked} from '../src/world.js'
import {wear} from '../src/jetpack.js'

const start=()=>{
  const game=new Simulation(prepare(countryside('Anytown')),{...newProfile(),flags:{jetpack:true},jet:true})
  game.cars=[];game.people=[]
  return game
}
const run=(game,seconds,input={})=>{for(let i=0;i<seconds*30;i++)game.tick(1/30,{heading:0,...input})}
// A plain building with open ground on its south side.
const target=game=>game.world.buildings.find(b=>b.points&&!b.radius&&b.height>3&&b.height<14&&b.z1-b.z0>6&&!blocked(game.world,{x:(b.x0+b.x1)/2,z:b.z0-6},.4)&&!blocked(game.world,{x:(b.x0+b.x1)/2,z:b.z0-3},.4))

test('The jetpack climbs, stays up without running empty, and comes down',()=>{
  const game=start(),p=game.player
  run(game,3,{brake:true});const high=p.lift
  assert.ok(high>15,'up '+high)
  run(game,120)
  assert.ok(Math.abs(p.lift-high)<4,'hovers')
  run(game,30,{crouch:true})
  assert.ok(!p.lift);assert.ok(!p.flip)
  const x=p.x,z=p.z;run(game,2,{z:1});assert.ok(Math.hypot(p.x-x,p.z-z)>1,'walks on')
})
test('It stops at walls, flies over roofs and lands on them',()=>{
  const game=start(),p=game.player,b=target(game)
  assert.ok(b)
  Object.assign(p,{x:(b.x0+b.x1)/2,z:b.z0-6,deck:0,lift:1.2})
  run(game,3,{z:1})
  assert.ok(p.z<b.z0,'the wall holds')
  run(game,(b.height+(b.rise||0)+8)/8,{brake:true})
  for(let i=0;i<300&&p.z<(b.z0+b.z1)/2;i++)run(game,1/30,{z:1})
  run(game,1);run(game,8,{crouch:true})
  assert.ok(p.lift>=b.height-.1&&p.lift<=b.height+(b.rise||0)+.1,'stands on the roof at '+p.lift+' of '+b.height)
  wear(game);assert.ok(game.profile.jet,'not taken off up there')
})
test('Without the secret code there is no jetpack',()=>{
  const game=start();game.profile.flags={};game.profile.jet=false
  wear(game);run(game,2,{brake:true})
  assert.ok(!game.player.lift)
})
