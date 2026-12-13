// Distill a game district to a small Blender-ready JSON scene.
//
//   node scripts/export-district.mjs [--pack washington|tipton] [--countryside]
//     [--center x,z] [--radius meters] [--step meters] [--out renders/district.json]
//
// Uses the game's own prepare() pipeline (same buildings/roads/props the
// browser draws), sampled into plain triangles-and-heights data that
// scripts/blender-distill.py rebuilds as a lit 3D scene at any camera angle.
// This is the "distill" step: gigabytes of source GIS/tile data become a
// few hundred KB of footprints, heights and road ribbons.

import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname} from 'node:path'
import {readPack} from '../src/maps.js'
import {prepare} from '../src/world.js'
import {countryside} from '../src/county.js'
import {groundY} from '../src/elevation.js'
import {hash} from '../src/math.js'

const args=process.argv.slice(2)
const opt=(name,d)=>{const i=args.indexOf(name);return i>=0&&args[i+1]!==undefined?args[i+1]:d}
const pack=opt('--pack','')
const out=opt('--out',pack?`renders/district-${pack}.json`:'renders/district-anytown.json')
const step=+(opt('--step',20))
const centerArg=opt('--center','')
const radius=+(opt('--radius',0))

const world=pack
  ?prepare(readPack(readFileSync(`maps/${pack}.osmcity`).buffer,{id:pack,name:pack}))
  :prepare(countryside())
const {x0,x1,z0,z1}=world.limit
const inside=(x,z)=>!radius||!centerArg||(Math.abs(x-centerArg.split(',')[0]*1)<=radius&&Math.abs(z-centerArg.split(',')[1]*1)<=radius)
const palette=['#b8a888','#a89a7e','#c2b49c','#8f8574','#b5a08a','#9c8f7a','#afa196','#c0a98a']
const buildings=[]
for(const b of world.buildings){
  if(!inside(b.x??0,b.z??0))continue
  const color=b.color||palette[hash((b.name||'')+Math.round(b.x)+','+Math.round(b.z))%palette.length]
  buildings.push({name:b.name||'',height:Math.round(b.height*10)/10,color,
    points:b.points.map(p=>[Math.round(p.x*10)/10,Math.round(p.z*10)/10])})
}
const roads=[]
for(const s of world.segments){
  if(!inside((s.a.x+s.b.x)/2,(s.a.z+s.b.z)/2))continue
  roads.push({a:[s.a.x,s.a.z],b:[s.b.x,s.b.z],width:s.width,kind:s.kind||'',name:s.name||''})
}
const trees=world.props.filter(p=>p.type==='tree'&&inside(p.x,p.z)).map(p=>({x:p.x,z:p.z,h:p.size||6}))
const heights={x0,z0,step,rows:[]}
for(let z=z0;z<=z1;z+=step){
  const row=[]
  for(let x=x0;x<=x1;x+=step)row.push(Math.round(groundY(world,{x,z})*100)/100)
  heights.rows.push(row)
}
const scene={
  source:pack?`maps/${pack}.osmcity (OSM contributors, ODbL)`:'Anytown countryside (procedural)',
  name:world.name,bounds:{x0,x1,z0,z1},heights,buildings,roads,trees,
  places:world.places.filter(p=>p.name).map(p=>({name:p.name,x:Math.round(p.x),z:Math.round(p.z)})),
}
mkdirSync(dirname(out),{recursive:true})
writeFileSync(out,JSON.stringify(scene))
console.log('wrote',out,'buildings',buildings.length,'roads',roads.length,'trees',trees.length,
  'bytes',JSON.stringify(scene).length)
