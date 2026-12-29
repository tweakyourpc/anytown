import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshBasicMaterial} from 'three'
import {beastMesh,grazing} from '../src/beasts.js'
import {footAt,strideAt} from '../src/gait.js'
import {species} from '../src/species.js'
import {models} from '../src/vehicles.js'
import {countryside} from '../src/county.js'
import {prepare} from '../src/world.js'
import {Simulation} from '../src/simulation.js'
import {distance} from '../src/math.js'
import {inspect} from '../scripts/beast-check.mjs'

test('A foot on the ground does not slide, at any speed',()=>{
  for(const leg of [.3,.6,1])for(const speed of [.5,1.5,3,6,12]){
    const g=strideAt(speed,leg),step=.01
    for(let t=.01;t+step<g.down;t+=step){
      const moved=footAt(t,g,leg,1).ahead-footAt(t+step,g,leg,1).ahead
      assert.ok(Math.abs(moved-step*g.long)<1e-9)
      assert.equal(footAt(t,g,leg,1).up,0)
    }
    assert.ok(footAt(0,g,leg,1).ahead<=leg*.63,'within reach of the leg')
    assert.ok(footAt((1+g.down)/2,g,leg,1).up>leg*.05,'and it lifts on the way back')
  }
})
test('They walk in four beats, trot in pairs and gallop with all feet in the air',()=>{
  const beats=s=>new Set(strideAt(s,1).land.map(t=>Math.round(t%1*20))).size
  assert.equal(beats(1.2),4);assert.equal(beats(3.4),2)
  const g=strideAt(12,1)
  assert.ok(Array.from({length:100},(_,i)=>g.land.every(l=>(i/100-l+3)%1>g.down)).some(Boolean))
})
test('Every animal is a whole, sound skin that can reach the grass',()=>{
  for(const [id,spec] of Object.entries(species)){
    const v={id,type:id,phase:1,odo:0,speed:0},mesh=beastMesh(v,spec,new MeshBasicMaterial()),far=beastMesh(v,spec,new MeshBasicMaterial(),false)
    const {position,normal,skinWeight}=mesh.geometry.attributes
    assert.ok(mesh.geometry.index.count/3<80000&&far.geometry.index.count<mesh.geometry.index.count*.6,id+' is light: '+mesh.geometry.index.count/3+' triangles, far '+far.geometry.index.count/3)
    for(let i=0;i<position.count;i++){
      assert.ok(Number.isFinite(position.getX(i)+position.getY(i)+position.getZ(i)+normal.getX(i)),id)
      assert.ok(skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i)>.97,id+' has skin without a bone')
    }
    for(const [speed,time] of [[0,1],[1,2],[4,3],[9,4],[-1,5]]){v.speed=speed;v.odo+=.7;mesh.userData.pose(time);for(const b of mesh.skeleton.bones)assert.ok(Number.isFinite(b.rotation.x+b.position.y),id)}
    const [neck,mid]=grazing(spec);assert.ok(neck>=0&&neck+mid<2,id+' bends its neck by '+(neck+mid))
  }
})
test('Farm animals wander and stay near home, and only horses and cows take riders',()=>{
  const g=new Simulation(prepare(countryside())),all=g.cars.filter(c=>c.animal)
  assert.deepEqual([...new Set(all.map(a=>a.type))].sort(),['bison','cow','deer','goat','horse','pig','sheep'])
  Object.assign(g.player,{x:-50,z:225})
  const was=new Map(all.map(a=>[a,{x:a.x,z:a.z}]))
  for(let t=0;t<60*60;t++)g.tick(1/60)
  const here=all.filter(a=>distance(a,{x:-50,z:250})<40)
  assert.ok(here.filter(a=>distance(a,was.get(a))>1).length>=here.length/3,'some have moved')
  for(const a of all)assert.ok(distance(a,a.home)<9,a.type+' left home')
  const sheep=all.find(a=>a.type==='sheep')
  Object.assign(g.player,{x:sheep.x+1,z:sheep.z});for(const c of g.cars)if(c!==sheep)c.lift=9
  assert.notEqual(g.prompt()?.object,sheep)
  assert.ok(models.sheep.wild&&!models.horse.wild)
})
test('Joints stay in their range, feet do not slip and the skin does not tear',()=>{
  for(const id of ['horse','deer','bison']){const r=inspect(species[id]);assert.ok(r.good,id+' '+JSON.stringify(r))}
})
