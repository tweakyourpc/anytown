import test from 'node:test'
import assert from 'node:assert/strict'
import {NoonWhistle,strikes,whistleTown} from '../src/whistle.js'

const noon=432e5,small=size=>({ms:noon-1000,zoneOffset:0,body:{x:50,z:0},said:[],message(t){this.said.push(t)},
  world:{osm:true,towns:['Tipton','Mount Pleasant','Bedford','Galena'].map(name=>({name,size,x:0,z:0}))}})
test('Noon strikes once and not when the clock is set',()=>{
  assert.ok(strikes(noon-1000,noon))
  assert.ok(!strikes(noon,noon+1000))
  assert.ok(!strikes(noon-36e5,noon+36e5))
})
test('Small towns have a noon whistle and big cities do not',()=>{
  assert.ok(whistleTown(small('town')))
  assert.equal(whistleTown(small('city')),null)
  assert.equal(whistleTown({world:{id:'country'},body:{x:0,z:0}}).name,'Anytown')
  const game=small('village'),audio={enabled:true,count:0,wail(){this.count++}},whistle=new NoonWhistle()
  for(let i=0;i<4;i++){whistle.update(game,audio);game.ms+=600}
  assert.equal(audio.count,1);assert.equal(game.said.length,1)
})
