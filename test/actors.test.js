import test from 'node:test'
import assert from 'node:assert/strict'
import {showsPlayer} from '../src/actors.js'
import {models} from '../src/vehicles.js'

test('No head comes through the roof: the player is drawn on foot, on a horse and in a boat, never in a car',()=>{
  assert.equal(showsPlayer(null),true)
  // As the game makes them: a car carries neither flag.
  for(const [type,{animal,boat}] of Object.entries(models))assert.equal(showsPlayer({type,...(animal&&{animal}),...(boat&&{boat})}),!!(animal||boat),type)
})
