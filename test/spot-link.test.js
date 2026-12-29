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
