import {test} from 'node:test'
import assert from 'node:assert/strict'
import {countryside} from '../src/county.js'
import {prepare} from '../src/world.js'
import {Simulation} from '../src/simulation.js'
import {walk} from '../src/driving.js'
import {levelOf} from '../src/elevation.js'

test('silo ladders can be climbed to the top platform',()=>{
  const g=new Simulation(prepare(countryside()))
  assert.ok(g.world.ladders?.length>=3,'ladders registered '+g.world.ladders?.length)
  const lad=g.world.ladders[0]
  Object.assign(g.player,{x:lad.x,z:lad.z,speed:0,deck:0,vehicle:null})
  g.vehicle=null;g.riding=null
  const pr=g.prompt()
  assert.equal(pr.kind,'climb')
  g.interact(pr)
  assert.ok(g.climbing)
  const gy=levelOf(g.world,g.player)
  walk(g,{z:1,x:0,heading:lad.yaw},1)
  assert.ok(g.player.deck>1.5,'climbed up, deck='+g.player.deck)
  assert.ok(levelOf(g.world,g.player)>gy+1.5)
  // Keep climbing: eventually steps onto the top platform and exits climb.
  for(let i=0;i<30&&g.climbing;i++)walk(g,{z:1,x:0,heading:lad.yaw},.5)
  assert.equal(g.climbing,null)
  assert.ok(Math.abs(g.player.z-lad.pz)<.01&&Math.abs(g.player.x-lad.px)<.01,'on platform')
  assert.ok(levelOf(g.world,g.player)>=lad.topY-.01,'platform height '+levelOf(g.world,g.player)+' vs '+lad.topY)
  // Climb down again from the base prompt path.
  Object.assign(g.player,{x:lad.x,z:lad.z,deck:0})
  g.interact(g.prompt())
  assert.ok(g.climbing)
  walk(g,{z:-1,x:0,heading:lad.yaw},2)
  assert.equal(g.climbing,null,'stepped off at the bottom')
})
