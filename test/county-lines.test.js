import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {CountyLines,borders,countiesAround,middle} from '../src/county-lines.js'

const world={id:'w',osm:true,lat:41.77,lon:-91.13}
const box=(w,s,e,n)=>[[w,s],[e,s],[e,n],[w,n],[w,s]]
const counties=[{name:'Cedar County',rings:[box(-91.4,41.6,-90.9,41.95)]},{name:'Scott County',rings:[box(-90.9,41.6,-90.4,41.95)]}]
test('A border shared by two counties is drawn once',()=>{
  assert.equal(borders(world,counties).length/4,7)
})
test('The name stands in the middle of the county',()=>{
  const m=middle(counties[0].rings)
  assert.ok(Math.abs(m.lon+91.15)<.001&&Math.abs(m.lat-41.775)<.001)
})
test('Counties are asked for once per area, and a failed answer is no error for the player',async()=>{
  const seen=[],get=async url=>{seen.push(url);return {ok:true,json:async()=>({features:counties.map(c=>({attributes:{NAME:c.name},geometry:{rings:c.rings}}))})}}
  const list=await countiesAround(world,get)
  assert.deepEqual(list.map(c=>c.name),['Cedar County','Scott County']);assert.match(seen[0],/tigerweb\.geo\.census\.gov/)
  await assert.rejects(countiesAround(world,async()=>({ok:false})),/unavailable/)
  const lines=new CountyLines(new Scene(),async()=>({ok:false})),game={world:{...world,projection:{scale:1000,ox:0,oy:0}},drone:{x:0,z:0,y:900}}
  lines.update(game,true,1);await new Promise(r=>setTimeout(r,5))
  assert.equal(lines.busy,false);assert.ok(lines.retry>1);assert.equal(lines.root.visible,false)
  lines.update({...game,drone:null},true);lines.update(game,false);assert.equal(lines.root.visible,false)
})
