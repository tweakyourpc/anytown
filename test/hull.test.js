import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from '../src/engine/shapes/kit.js'

function make(recipe,level=0){
  const faces=[],kit=build(recipe,{face:(p,m,uv,n)=>faces.push({p,n})},level)
  const all=faces.flatMap(f=>f.p),box=[0,1,2].map(i=>[Math.min(...all.map(p=>p[i])),Math.max(...all.map(p=>p[i]))])
  return {kit,faces,box}
}
const near=(a,b,e=.002)=>assert.ok(Math.abs(a-b)<=e,`${a} is not ${b}`)
// The volume a closed skin holds is only right when every face looks outward.
const volume=faces=>faces.reduce((sum,{p})=>{
  for(let i=1;i<p.length-1;i++){
    const [a,b,c]=[p[0],p[i],p[i+1]]
    sum+=(a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6
  }
  return sum
},0)


// A 12 m boat with a raked bow and sides that stand above the deck.
const boat={stations:[[-6,1.6,1.2,1.5],[-2,1.9,1.2,1.75],[2,1.8,1.4,1.4],[4.5,1,1.7,.5],[5.2,.6,1.8,.02],[6,0,1.95,0,1.7]]}
const m={color:'#ffffff'}
test('A hull is closed, floats at height 0 and carries what stands on it',()=>{
  // A box-shaped barge has the volume of a box.
  near(volume(make(k=>k.hull({m,stations:[[-5,2,1,2],[0,2,1,2],[5,2,1,2]]})).faces),40,.01)
  for(const level of [0,1,2])for(const wall of [0,.4]){
    const {box,faces}=make(k=>k.hull({m,...boat,wall}),level)
    near(box[0][1],1.9,.01);near(box[1][0],0);near(box[1][1],1.95);near(box[2][0],-6);near(box[2][1],6)
    assert.ok(volume(faces)>16&&volume(faces)<50,'outward and closed: '+volume(faces));assert.ok(faces.every(f=>f.p.flat().every(Number.isFinite)))
  }
  const {kit}=make(k=>{
    const hull=k.hull({m,...boat,wall:.4});k.block({name:'cabin',to:hull,ahead:-1,sink:0,wide:2,tall:1,deep:3,m})
    k.turned({name:'port',to:hull,side:'right',ahead:0,height:.9,sink:0,profile:[[0,.1],[.02,.1]],m})
    k.storey({name:'roof',to:'cabin',hull,from:-3,until:3,inset:.3,tall:.1,nose:.8,sink:0,m});k.rail({hull,from:-6,until:6,tall:.9,posts:9,m})
  })
  assert.equal(kit.loose.length,0,JSON.stringify(kit.loose))
  const at=n=>kit.pieces.find(p=>p.name===n)
  assert.ok(at('cabin').c[1]>1.28&&at('cabin').c[1]<1.4,'on the deck, below the rim: '+at('cabin').c[1]);assert.ok(at('port').c[0]>1.75&&at('port').c[0]<1.95)
  near(at('roof').c[2],0,.01);assert.equal(kit.pieces.filter(p=>p.name==='rail').length,22)
})
test('Waves may bare the bottom of a hull, and mistakes are told in words',()=>{
  const faces=[];build(k=>k.hull({m,...boat}),{dip:.5,face:p=>faces.push(p)})
  near(Math.min(...faces.flat().map(p=>p[1])),-.5)
  assert.throws(()=>make(k=>k.hull({m,stations:[[2,1,1],[0,1,1],[-2,1,1]]})),/stern to the bow/)
  assert.throws(()=>make(k=>k.storey({hull:k.block({wide:1,tall:1,deep:1,m}),tall:1,m})),/k\.hull/)
})
