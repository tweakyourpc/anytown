import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readPack} from '../src/maps.js'
import {blocked,onRoad,prepare} from '../src/world.js'
import {localeOf,readHomes,shoreline,wet} from '../src/locale.js'
import {autumn,leaves} from '../src/props.js'
import {seasonDay} from '../src/season.js'
import {drawLook} from '../src/styles.js'
import {Batch} from '../src/mesh.js'

const homes=readFileSync('maps/us-homes.bin')
readHomes(homes.buffer.slice(homes.byteOffset,homes.byteOffset+homes.length))
const dc=readPack(readFileSync('maps/washington.osmcity').buffer,{id:'washington',center:{x:0,z:0}})
dc.waters=JSON.parse(readFileSync('maps/water/national-mall.json'))
const world=prepare(dc)

test('Regions follow the map',()=>{
  for(const [lat,lon,want] of [[39.95,-75.16,'midatlantic'],[33.45,-112.07,'southwest'],[29.96,-90.05,'gulf'],[41.94,-87.71,'chicago'],
    [40.96,-91.55,'midwest'],[42.33,-71.05,'newengland'],[37.76,-122.43,'bayarea'],[35.68,-105.94,'pueblo'],[47.67,-122.34,'northwest'],[38.89,-77.03,'capital']])
    assert.equal(localeOf({lat,lon}).region,want,lat+','+lon)
})
test('Nothing planted, posted or lived in stands in the Tidal Basin',()=>{
  assert.deepEqual(world.props.filter(p=>/^(tree|lamp|mailbox|sign|exit)$/.test(p.type)&&wet(world,p)).map(p=>p.type),[])
  assert.equal(world.buildings.filter(b=>b.look?.type==='house'&&wet(world,b)&&b.points.every(p=>wet(world,p))).length,0)
  const bank=shoreline(world,'Tidal Basin',34,5.5).filter(p=>!blocked(world,p,1.5)&&!onRoad(world,p,1.2))
  assert.ok(bank.length>60&&bank.every(p=>!wet(world,p)))
})
test('Washington homes are mostly row houses, and every home has a style and a height',()=>{
  const list=world.buildings.filter(b=>b.look?.type==='house'),count={}
  for(const b of list){
    assert.ok(b.look.style&&b.look.floors>=1&&b.height>2.4&&b.height<26,JSON.stringify(b.look))
    count[b.look.style]=(count[b.look.style]||0)+1
  }
  assert.ok(count.dcrow>1500&&!count.adobe&&!count.stuccotile&&!count.shotgun)
})
test('Every style draws finite geometry at all three distances',()=>{
  const seen=new Set(),book={window:()=>[[0,0],[1,0],[1,1],[0,1]],shop:()=>[[0,0],[1,0],[1,1],[0,1]],write(){},digits(){}}
  for(const b of world.buildings){
    const key=b.look&&(b.look.style||b.look.type)
    if(!key||seen.has(key))continue
    seen.add(key)
    for(const lod of [0,1,2]){
      const f=new Batch()
      drawLook(f.at(),b,book,lod,world)
      assert.ok(f.pos.length>0&&f.pos.every(Number.isFinite),key+' '+lod)
    }
  }
  assert.ok(seen.size>=15,[...seen].join())
})
test('Trees bloom in spring and turn in autumn',()=>{
  const day=(m,d)=>seasonDay(Date.UTC(2026,m-1,d),0)
  assert.ok(leaves(day(3,28))>=104&&leaves(day(3,28))<=140)
  assert.ok(autumn(day(10,25))&&!autumn(day(6,12))&&!autumn(day(1,10))&&!autumn(day(4,10)))
})
