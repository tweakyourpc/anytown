import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare} from '../src/world.js'
import {crossings,paint,slivers,survey,walks} from '../src/curbs.js'
import {sidewalkPath,walkHeight} from '../src/roads.js'
import {forward} from '../src/math.js'
import {connect} from '../src/junctions.js'

function town(lines){
  const roads=lines.map(([points,width=10,over])=>({points:points.map(([x,z])=>({x,z})),width,kind:'secondary',name:'Street '+points[0],...over}))
  connect(roads)
  const world=prepare({id:'curbs',name:'Washington',osm:true,lat:38.91,lon:-77.03,center:{x:0,z:0},limit:{x0:-300,z0:-300,x1:300,z1:300},
    roads,buildings:[],signals:[],lots:[],aisles:[],rails:[],subways:[],addresses:[],exitRefs:[],pois:[],towns:[],wet:{areas:[],lines:[]}})
  // Streets without houses have no sidewalks. These are to have some.
  for(const s of world.segments)s.sidewalk=s.kind!=='service'
  return world
}
const street=(s,p)=>{const dx=p.x-s.a.x,dz=p.z-s.a.z;return {d:Math.abs(dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw)),t:dx*Math.sin(s.yaw)+dz*Math.cos(s.yaw)}}
// Every spot of every sidewalk, crosswalk and center line that lies on the asphalt of some other street.
function astray(world){
  const bad=[],hit=(p,own)=>world.segments.some(s=>{if(s===own)return false;const {d,t}=street(s,p);return d<s.width/2-.3&&t>.3&&t<s.len-.3})
  for(const s of world.segments){
    for(const side of [1,-1])for(const [a,b] of walks(world,s,side))for(let t=Math.max(a,0)+.2;t<Math.min(b,s.len)-.2;t+=.4)for(const x of [.3,1,1.7])
      if(hit(forward(s.a,s.yaw,t,side*(s.width/2+x)),s))bad.push('sidewalk')
    for(const [a,b] of paint(world,s))for(let t=a;t<b;t+=.5)if(hit(forward(s.a,s.yaw,t),s))bad.push('paint')
  }
  return bad
}
// An avenue across two streets at a slant, with turn lanes cutting the corners, as in Washington.
const skewed=()=>town([[[[-150,0],[0,0],[150,0]]],[[[0,-150],[0,0],[0,150]]],[[[-140,-90],[0,0],[140,90]],14],[[[40,0],[36,12],[31,20]],6,{oneway:1}],[[[-40,0],[-36,-12],[-31,-20]],6,{oneway:1}],[[[-12,-150],[-12,150]],3.6,{kind:'service'}]])

test('nothing of a street lies on another one where six arms and turn lanes meet at a slant',t=>{
  const world=skewed(),n=survey(world)
  t.diagnostic(JSON.stringify(n))
  assert.deepEqual([...new Set(astray(world))],[])
  assert.ok(n.repaired>3&&n.walksCut>8,JSON.stringify(n))
  for(const j of world.junctions)for(const c of crossings(world,j)){
    const w=c.seg.width/2-.4
    for(const x of [-w,0,w])for(const z of [.3,2])for(const s of world.segments){
      if(s===c.seg||s.a===c.seg.a||s.a===c.seg.b||s.b===c.seg.a||s.b===c.seg.b)if(s===c.seg||s.name===c.seg.name)continue
      if(s.width<4.9)continue
      const q=street(s,forward(c,c.yaw,z,x))
      assert.ok(!(q.d<s.width/2-.35&&q.t>.35&&q.t<s.len-.35),'a crosswalk lies on '+s.name)
    }
  }
})
test('a plain crossing has whole corners and four crosswalks, an alley has none',()=>{
  const world=town([[[[-100,0],[100,0]]],[[[0,-100],[0,100]]],[[[50,0],[50,60]],3.6,{kind:'service'}]])
  const [cross]=world.junctions.filter(j=>j.links.length===4),alley=world.junctions.find(j=>j.links.length===3)
  assert.equal(crossings(world,cross).length,4)
  assert.equal(crossings(world,alley).length,0)
  // The curb runs on to the corner, and one can stand there.
  for(const x of [-6,6])for(const z of [-6,6])assert.equal(walkHeight(world,{x,z}),.124,x+','+z)
  assert.equal(walkHeight(world,{x:50,z:6}),.026)
  for(const s of world.segments.filter(s=>s.sidewalk))for(const side of [1,-1]){
    const [a,b]=sidewalkPath(world,s,side)
    assert.equal(walkHeight(world,a),.124);assert.equal(walkHeight(world,b),.124)
  }
})
test('a traffic circle and a square keep their island and its sidewalk, a sliver between lanes is paved',()=>{
  const ring=r=>Array.from({length:17},(_,i)=>[r*Math.sin(i*Math.PI/8),r*Math.cos(i*Math.PI/8)]).map(([x,z])=>[+x.toFixed(2),+z.toFixed(2)])
  const circle=town([[ring(16),7,{oneway:1}],[[[0,16],[0,150]]],[[[16,0],[150,0]]],[[[-16,0],[-150,0]]]])
  assert.equal(circle.junctions.flatMap(j=>slivers(circle,j)).length,0)
  const inner=circle.segments.filter(s=>s.oneway),side=s=>Math.hypot(...Object.values(forward(s.a,s.yaw,s.len/2,1)))<Math.hypot(...Object.values(forward(s.a,s.yaw,s.len/2,-1)))?1:-1
  assert.ok(inner.every(s=>walks(circle,s,side(s)).length===1),'the island lost its sidewalk')
  assert.deepEqual(astray(circle),[])
  const square=town([[[[-20,-20],[20,-20],[20,20],[-20,20],[-20,-20]]],[[[20,20],[150,20]]],[[[-20,-20],[-150,-20]]],[[[20,-20],[20,-150]]]])
  assert.equal(square.junctions.flatMap(j=>slivers(square,j)).length,0)
  const thin=town([[[[-60,0],[0,0],[60,0]],8],[[[-20,0],[0,9.4],[20,0]],8,{oneway:1}],[[[0,9.4],[0,80]],8]])
  assert.ok(thin.junctions.flatMap(j=>slivers(thin,j)).length>0)
})
