import test from 'node:test'
import assert from 'node:assert/strict'
import {lunarEclipse,planetPlaces} from '../src/heavens.js'
import {skyAt,utcOffset} from '../src/sky.js'
import {moments,nextEclipse,showerOn,wayTo} from '../src/moments.js'
import {Meteors} from '../src/meteors.js'

const near=(a,b,by,what)=>assert.ok(Math.abs(a-b)<=by,what+': '+a+' instead of '+b)
test('Totality comes within a minute of the real one',()=>{
  for(const [name,lat,lon,begin,seconds] of [['Dallas',32.7767,-96.797,'2024-04-08T18:40:43Z',231],['Indianapolis',39.7684,-86.1581,'2024-04-08T19:06:04Z',229],['Cleveland',41.4993,-81.6944,'2024-04-08T19:13:46Z',229]]){
    const t0=Date.parse(begin);let from=0,to=0
    for(let t=t0-300000;t<t0+600000;t+=1000)if(skyAt(t,lat,lon).eclipse.cover===1){from||=t;to=t}
    near(from,t0,60000,name+' begins');near((to-from)/1000,seconds,30,name+' lasts')
  }
  const tampa=skyAt(Date.parse('2024-04-08T19:00:00Z'),27.95,-82.46).eclipse.cover
  assert.ok(tampa>.5&&tampa<.65,'only a part in Tampa')
})
test('The moon turns red when the Earth stands before the sun',()=>{
  let from=0,to=0;const t0=Date.parse('2025-03-14T04:00:00Z')
  for(let t=t0;t<t0+18e6;t+=10000)if(lunarEclipse(t).cover===1){from||=t;to=t}
  near(from,Date.parse('2025-03-14T06:26:00Z'),120000,'begins');near(to,Date.parse('2025-03-14T07:31:30Z'),120000,'ends')
  assert.equal(lunarEclipse(Date.parse('2025-04-13T00:00:00Z')).cover,0,'not at every full moon')
})
test('Jupiter and Saturn met in December 2020',()=>{
  const p=planetPlaces(Date.parse('2020-12-21T18:20:00Z')),gap=Math.hypot(p[3].lon-p[4].lon,p[3].lat-p[4].lat)*3437.7
  near(gap,6.1,1.5,'minutes of arc')
})
test('Every moment shows what it promises, on the clock of its place',()=>{
  for(const m of moments){
    const way=m.look?wayTo(m.look,m.ms,m.lat,m.lon):null
    if(m.look&&m.name!=='Longest day')assert.ok(way[1]>.05,m.name+' is above the horizon')
    assert.notEqual(utcOffset(m.ms,{lon:0,zone:m.zone}),0,m.zone)
  }
  for(const m of moments.filter(m=>m.look==='sun'&&/lipse|Ring/.test(m.name))){
    let most=0;for(let t=m.ms;t<m.ms+1800000;t+=10000)most=Math.max(most,skyAt(t,m.lat,m.lon).eclipse.cover)
    assert.ok(/Ring/.test(m.name)?most>.85&&most<1:most===1,m.name+' '+most)
  }
})
test('The next eclipse is found from any place',()=>{
  const from=Date.parse('2024-01-01T00:00:00Z'),e=nextEclipse('sun',from,32.7767,-96.797)
  assert.equal(new Date(e.best).toISOString().slice(0,10),'2024-04-08');assert.equal(e.cover,1)
  const later=nextEclipse('moon',from,39.1,-94.58,.99);assert.equal(new Date(later.best).toISOString().slice(0,10),'2025-03-14')
})
test('Meteors come with their showers and never when the clock stands still',()=>{
  assert.equal(showerOn(Date.parse('2026-08-13T08:00:00Z')).name,'Perseids');assert.ok(showerOn(Date.parse('2026-03-10T08:00:00Z')).rate<1)
  const count=(iso,rate)=>{const m=new Meteors({add(){}});let n=0,seed=1;const dice=()=>(seed=seed*16807%2147483647)/2147483647
    for(let i=0,had=0;i<36000;i++){m.update({ms:Date.parse(iso)+i*100,time:i*.1,rate},{lat:37.6,lon:-112.2},true,dice);if(m.list.length>had)n++;had=m.list.length}return n}
  const rich=count('2026-08-13T10:00:00Z',1),poor=count('2026-03-10T08:00:00Z',1)
  assert.ok(rich>35&&rich<130,'an hour of Perseids: '+rich);assert.ok(poor<20,'an ordinary night: '+poor);assert.equal(count('2026-08-13T10:00:00Z',0),0)
})
