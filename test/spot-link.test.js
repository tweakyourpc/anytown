import test from 'node:test'
import assert from 'node:assert/strict'
import {linkedSpot,spotLink} from '../src/spot-link.js'

const read=href=>linkedSpot(new URL(href).searchParams)
test('A link to a spot opens that spot again',()=>{
  const link=spotLink('https://example.org/anytown/?falls=1#x',{lat:40.967312,lon:-91.551234},'Mount Pleasant, Iowa'),spot=read(link)
  assert.equal(link,'https://example.org/anytown/?at=40.96731%2C-91.55123&name=Mount+Pleasant%2C+Iowa')
  assert.deepEqual([spot.how,spot.name,spot.place.lat,spot.place.lon],['map','Mount Pleasant, Iowa',40.96731,-91.55123])
})
test('From a file on disk the link leads to the public page',()=>assert.match(spotLink('file:///games/anytown.html',{lat:1,lon:2}),/^https:\/\/tweakyourpc\.github\.io\/anytown\/\?at=/))
test('A broken link is ignored',()=>{
  for(const q of ['','?at=','?at=hello','?at=95,10','?at=1,2,3'])assert.equal(read('https://example.org/'+q),null)
  assert.equal(read('https://example.org/?at=1,2&name=%3Cb%3EHi%3C/b%3E').name,'bHib')
})

test('A link can name a point to face, so it opens standing on the spot',()=>{
  const spot=read('https://example.org/?at=41.97531,-87.90509&look=41.97560,-87.90470&name=Gates')
  assert.deepEqual([spot.look.lat,spot.look.lon],[41.9756,-87.9047])
  assert.equal(read('https://example.org/?at=41.97531,-87.90509').look,undefined)
})
test('A link can carry the moment: the time to the minute and the weather',()=>{
  const ms=Date.UTC(2026,11,31,23,59,30)
  const link=spotLink('https://example.org/anytown/',{lat:40.758,lon:-73.9855},'Times Square',{ms,sky:'Snow'}),spot=read(link)
  assert.match(link,/when=2026-12-31T23%3A59Z&sky=Snow$/)
  assert.deepEqual(spot.moment,{ms:Date.UTC(2026,11,31,23,59),sky:'Snow'})
  assert.equal(read(spotLink('https://example.org/',{lat:1,lon:2},'x',{ms,sky:'<b>'})).moment.sky,undefined)
})
test('Without a moment a link stays as it was, and a broken moment is ignored',()=>{
  assert.equal(read(spotLink('https://example.org/',{lat:1,lon:2},'x')).moment,undefined)
  for(const q of ['&when=yesterday','&when=2026-13-99','&sky=','&sky=%3Cscript%3E'])assert.equal(read('https://example.org/?at=1,2'+q).moment,undefined)
})

test('A link can carry the way the sender faced, in whole degrees',()=>{
  const spot=read(spotLink('https://example.org/',{lat:1,lon:2},'x',null,-Math.PI/2))
  assert.equal(new URL(spotLink('https://example.org/',{lat:1,lon:2},'x',null,-Math.PI/2)).searchParams.get('face'),'270')
  assert.ok(Math.abs(spot.face-Math.PI*1.5)<1e-9)
  assert.equal(read('https://example.org/?at=1,2&face=400').face,undefined)
  assert.equal(read('https://example.org/?at=1,2&face=x').face,undefined)
})
