import test from 'node:test'
import assert from 'node:assert/strict'
import {kinds,metaOf,places,regions,suggestUrl} from '../src/places.js'
import {american,flagOf} from '../src/nation.js'
import {nationIn} from '../src/nation-of.js'
import {coverAt,covers,flora,landOf,painter,sow} from '../src/wild.js'
import {K} from '../src/mesh.js'
import {wayside} from '../src/plaques.js'
import {vista} from '../src/land.js'
import {flagpoles} from '../src/roadside.js'
import {stateAt} from '../src/plates.js'
import {prepare} from '../src/world.js'

test('The catalog has all 64 national parks and every line is complete',()=>{
  const parks=places.filter(p=>p.kind==='park')
  assert.equal(parks.length,64);assert.equal(new Set(places.map(p=>p.name)).size,places.length)
  for(const p of places){
    assert.ok(regions.includes(p.region)&&kinds[p.kind]&&p.zone&&p.state&&[0,1,2].includes(p.stage),p.name)
    assert.ok(p.open||Number.isFinite(p.lat)&&Number.isFinite(p.lon),p.name)
    assert.doesNotThrow(()=>new Intl.DateTimeFormat('en',{timeZone:p.zone}),p.name)
    if(p.kind==='park')assert.match(p.wikipedia,/^en:.*National (Park|and State)/)
  }
})
test('Every place on the mainland lies in the state it names',()=>{
  for(const p of places){
    if(p.open||/Samoa|Virgin Islands|Washington, DC|Alaska|Hawaii/.test(p.state)||/Tortugas|Key West|Biscayne/.test(p.name))continue
    const found=stateAt(p.lat,p.lon)
    // The outlines are coarse; the Great Smoky Mountains arrival is on the state line itself.
    if(found&&!/Great Smoky Mountains|Kuwohi/.test(p.name))assert.equal(found,p.state,p.name)
  }
  assert.equal(metaOf(places.find(p=>p.short==='Zion')).park,'Zion National Park')
  assert.match(suggestUrl({place:'Zion'}),/template=place\.yml&place=Zion/)
})
test('A place is American only where America is',()=>{
  const here={osm:true,lat:40,lon:-100},paris={osm:true,lat:48.86,lon:2.35}
  assert.ok(american(here)&&american({country:'United States'})&&american({}))
  assert.ok(!american(paris)&&!american({country:'Canada'}))
  assert.equal(flagOf(here),'us');assert.equal(flagOf(paris),null);assert.equal(flagOf({...paris,country:'France',nation:'fr'}),'fr')
  assert.deepEqual(nationIn({address:{country:'Japan',country_code:'jp',state:'Kyoto'}}),{country:'Japan',nation:'jp',region:'Kyoto'})
  assert.equal(nationIn({error:'Unable to geocode'}),null)
})
test('Abroad, flags fly at official buildings whatever the language',()=>{
  const world=(more)=>({places:[],pois:[{x:0,z:0,name:'Mairie',trade:'townhall'},{x:200,z:0,name:'Boulangerie',trade:'bakery'}],segments:[],streets:{near:()=>[]},osm:true,lat:48.86,lon:2.35,...more})
  assert.equal(flagpoles(world({country:'France',nation:'fr'}),()=>false).length,1)
  assert.equal(flagpoles(world({}),()=>false).length,0,'unknown country, no flag')
})
const map=c=>({x0:-400,z0:-400,cell:8,w:101,h:101,data:new Uint8Array(101*101).fill(c)})
const place=(lat,lon,c,more={})=>({lat,lon,park:'Test',cover:map(c),land:{datum:1000},relief:()=>0,...more})
test('Ground and plants follow the map and the region',()=>{
  assert.equal(landOf({lat:37.25,lon:-112.95}).name,'canyon');assert.equal(landOf({lat:44.4,lon:-68.2}).name,'green')
  assert.equal(coverAt(map(1),0,0),1);assert.equal(coverAt(map(1),900,0),0)
  const kinds=(w)=>new Set([-2,-1,0,1,2].flatMap(i=>[-2,-1,0,1,2].flatMap(j=>sow(w,i,j,flora(w),()=>false))).map(p=>p.kind))
  assert.ok(kinds(place(41.36,-124.02,covers.wood,{park:'Redwood National Park'})).has('giant'))
  assert.ok(kinds(place(46.8,-121.7,covers.wood)).has('fir'));assert.ok(kinds(place(32.25,-111.2,0,{land:{datum:800}})).has('saguaro'))
  assert.equal(kinds(place(46.8,-121.7,covers.ice)).size,0)
  const w=place(46.8,-121.7,covers.wood),once=()=>JSON.stringify(sow(w,3,4,flora(w),()=>false));assert.equal(once(),once())
  const red=painter(place(37.25,-112.95,0))(0,0,50,.4),lawn=painter(place(44.35,-68.2,covers.grass))(0,0,0,1)
  assert.ok(red[0]>red[2]*1.3);assert.ok(lawn[1]>=lawn[0])
})
test('Gulf quartz stays pale on gentle slopes and darkens beside the surf',()=>{
  const beach=place(27.265,-82.553,covers.sand,{water:{sea:-1,wetAt:x=>x<0}})
  const paint=painter(beach),dry=paint(24,0,1,1)
  assert.equal(dry[3],K.quartz)
  assert.deepEqual(paint(24,0,1,.84),dry)
  assert.ok(dry[0]<255&&dry[0]>dry[2]&&dry[2]>230)
  assert.ok(paint(2,0,0,1)[0]<dry[0])
  beach.cover.data[50*beach.cover.w+50]=0
  assert.equal(paint(0,0,0,1)[3],K.quartz)
  assert.equal(paint(24,0,1,.5)[3],K.stone)
  assert.equal(painter(place(26,-80,covers.sand))(0,0,0,1)[3],K.dirt)
})
test('One arrives facing the mountain',()=>{
  const n=161,step=60,x0=-4800,v=new Float32Array(n*n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)v[j*n+i]=500+Math.max(0,900-Math.hypot(x0+i*step-2500,x0+j*step)*.8)
  const view=vista({land:{far:{v,n,x0,z0:x0,step},datum:500}},{x:0,z:0},2)
  assert.ok(Math.abs(view.heading-Math.PI/2)<.2&&view.rise>.2)
  assert.equal(vista({land:{far:{v:new Float32Array(n*n),n,x0,z0:x0,step},datum:0}},{x:0,z:0},2),null)
})
test('Plaques stand beside the road, on the side of what they describe',()=>{
  const world=prepare({id:'plaques',name:'Test',osm:true,lat:44,lon:-110,center:{x:0,z:0},limit:{x0:-600,z0:-600,x1:600,z1:600},wild:true,park:'Test National Park',signals:[],lots:[],pois:[],towns:[],addresses:[],exitRefs:[],
    surveyedAll:true,buildings:[],roads:[{points:[{x:-500,z:0},{x:500,z:0}],width:7,kind:'tertiary',name:'Park Road'}]})
  const list=wayside(world,[{name:'North Peak',x:50,z:-300,wikipedia:'en:North Peak'},{name:'South Lake',x:52,z:260,wikipedia:'en:South Lake'},{name:'List of lakes',x:0,z:0},{name:'Far away',x:0,z:9000}])
  assert.deepEqual(list.map(p=>p.title),['North Peak','South Lake'])
  assert.ok(list[0].z<-3.5&&list[1].z>3.5);assert.ok(Math.abs(list[0].reader.z)<Math.abs(list[0].z))
  assert.equal(world.props.filter(p=>p.type==='lamp').length,0,'no street lamps in a park')
})
