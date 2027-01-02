import test from 'node:test'
import assert from 'node:assert/strict'
import {loadBroadway,nowPlaying,readBroadway,snapshot} from '../src/broadway.js'
import {Headlines,readFeed} from '../src/news.js'
import {counts,plan} from '../src/adverts.js'
import {moodOf,setTitle,status} from '../src/posters.js'

const now=Date.parse('2026-12-25T18:00:00Z')
const row=(theater,title,opens,closes)=>`|-\n! [[${theater} (Broadway)|${theater}]]\n| W. 44th St. <small>(No. 1)</small> || 1645 || [[Owner|Owner Org]] || ''[[${title} (musical)|${title}]]''<ref name="a">x || y</ref> || Musical || <span style="display:none">${opens}</span>Some day || ${closes?`<span style="display:none">${closes}</span>Later*`:'Open-ended'}\n`
const table=n=>'==Broadway theaters and current productions==\n{| class="wikitable"\n'+Array.from({length:n},(_,i)=>row('Theatre '+i,i?'Show '+i:'Tom &amp; Co.','2026-01-0'+(1+i%9),i%2?'2027-01-0'+(1+i%9):'')).join('')+'|}\n===Upcoming productions===\n{|\n|-\n! No\n|}'
const store=()=>{const m={};return {getItem:k=>m[k]??null,setItem:(k,v)=>{m[k]=v}}}
const reply=text=>async()=>({ok:true,json:async()=>({parse:{wikitext:{'*':text}}}),text:async()=>text})

test('The theater table is read with titles, theaters and dates',()=>{
  const list=readBroadway(table(30))
  assert.equal(list.length,30)
  assert.deepEqual(list[0],{title:'Tom & Co.',theater:'Theatre 0',type:'musical',opens:'2026-01-01',closes:null})
  assert.equal(list[1].closes,'2027-01-02')
  assert.deepEqual(readBroadway('nothing here'),[])
})
test('Live listings replace the built-in ones, and a broken page does not',async()=>{
  const kept=store()
  assert.equal((await loadBroadway(reply(table(30)),now,kept)).length,30)
  assert.equal((await loadBroadway(async()=>{throw Error('offline')},now+3600e3,kept)).length,30)
  assert.equal(await loadBroadway(reply(table(3)),now,store()),snapshot)
  assert.equal(await loadBroadway(async()=>{throw Error('offline')},now,store()),snapshot)
})
test('Closed shows come down and coming ones say when they open',()=>{
  assert.equal(snapshot.length,41)
  assert.equal(nowPlaying(snapshot,now).length,41)
  const later=nowPlaying(snapshot,Date.parse('2027-01-20'))
  assert.ok(!later.some(s=>s.title==='Six')&&later.some(s=>s.title==='Wicked'))
  const say=t=>status(snapshot.find(s=>s.title===t),now)
  assert.equal(say('Purple Rain'),'OPENS APR 12');assert.equal(say('Six'),'THROUGH JAN 3');assert.equal(say('Hamilton'),'NOW ON BROADWAY')
})
test('The sheet is always full, whatever is playing',()=>{
  for(const shows of [snapshot,snapshot.slice(0,8),[...snapshot,...snapshot]]){
    const sheet=plan(shows,now)
    assert.deepEqual(sheet.map(l=>l.length),counts)
    assert.ok(sheet.flat().every(a=>typeof a==='function'))
  }
  for(const s of [...snapshot,{title:'Something New'}])assert.equal(moodOf(s.title).length,5)
})
test('Titles break into lines that fit',()=>{
  const c={measureText:t=>({width:t.length*60})}
  const {size,lines}=setTitle(c,'Harry Potter and the Cursed Child',220,200,{font:'x',weight:900})
  assert.ok(lines.length>2&&lines.join(' ')==='Harry Potter and the Cursed Child')
  assert.ok(size>20&&Math.max(...lines.map(l=>l.length))*.6*size<=221)
})
const item=(t,ago)=>`<item><title><![CDATA[ ${t} ]]></title><link>https://x.test</link><pubDate>${new Date(now-ago*36e5).toUTCString()}</pubDate></item>`
test('Headlines are clean, recent and never videos',()=>{
  const list=readFeed('<rss><title>Feed</title>'+item('City &amp; State Agree on &#8216;Budget&#x2019;',2)+item('WATCH:  A dog on a skateboard',1)+item('An old story from last week',200)+'</rss>',now)
  assert.deepEqual(list.map(o=>o.title),['City & State Agree on ‘Budget’'])
})
test('The ticker falls back to a second source, then to none, and waits between tries',async()=>{
  const five=n=>'<rss>'+[1,2,3,4,5].map(i=>item(n+' headline number '+i,1)).join('')+'</rss>'
  let asked=[],down=/nytimes/
  const news=new Headlines(async url=>{asked.push(url);if(down.test(url))throw Error('down');return {ok:true,text:async()=>five(url.includes('abc')?'ABC':url.includes('NYRegion')?'City':'World')}})
  assert.equal(await news.refresh(now),true);assert.equal(news.source.name,'ABC News')
  const n=asked.length;await news.refresh(now+6e4);assert.equal(asked.length,n)
  down=/none/;await news.refresh(now+6.1e5)
  assert.equal(news.source.name,'The New York Times');assert.deepEqual(news.list.slice(0,2),['City headline number 1','World headline number 1'])
  down=/./;await news.refresh(now+13e5);assert.equal(news.list.length,10)
  await news.refresh(now+2e7);assert.equal(news.list.length,0)
})

test('Quiet mode pauses the headline fetches and keeps what the ticker has',async()=>{
  let asked=0
  const news=new Headlines(async()=>{asked++;return {ok:false}})
  news.list=['A headline that stays'];news.paused=true
  assert.equal(await news.refresh(0),false)
  assert.equal(asked,0)
  assert.deepEqual(news.list,['A headline that stays'])
  news.paused=false;await news.refresh(0)
  assert.ok(asked>0)
})
