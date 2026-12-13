// Export a game character (the same seeded procedural people.js builds in the
// browser) to glTF + pose keyframes for Blender.
//
//   node scripts/export-character.mjs [--id town7] [--build 1.1] [--kind shady]
//     [--speed 1.1] [--wave] [--samples 24] [--out characters/town7]
//
// Writes <out>.glb (skinned mesh, rest pose, vertex colors) and <out>.pose.json
// (per-bone rotations sampled from the game's own gait/pose function, one
// stride cycle when --speed > 0). In Blender: import the .glb, then either
// pose the armature by hand or run scripts/apply-pose.py with the pose JSON.
//
// Deterministic: the same --id always generates the same person (skin, hair,
// clothes, build) as in-game, because personMesh seeds from the character id.

import {mkdir,writeFile} from 'node:fs/promises'
import {dirname} from 'node:path'
import {Float32BufferAttribute,MeshBasicMaterial} from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'

// GLTFExporter's binary path reads blobs via the browser FileReader API.
globalThis.FileReader=class{
  readAsArrayBuffer(blob){blob.arrayBuffer().then(ab=>{this.result=ab;this.onloadend?.()})}
  readAsText(blob){blob.text().then(t=>{this.result=t;this.onloadend?.()})}
}
import {personMesh} from '../src/people.js'

const args=process.argv.slice(2)
const opt=(name,d)=>{const i=args.indexOf(name);return i>=0&&args[i+1]!==undefined?args[i+1]:d}
const flag=name=>args.includes(name)
const id=opt('--id','player')
const speed=Number(opt('--speed',0))||0
const samples=Math.max(1,Number(opt('--samples',24))||24)
const out=opt('--out',`characters/${id}`)
const p={
  id,
  player:id==='player',
  kind:opt('--kind',''),
  build:+(opt('--build',1)),
  speed,
  stride:0,
  phase:1.3,
  crouch:false,
  riding:null,
  wave:flag('--wave'),
  look:0,
}
const mesh=personMesh(p,new MeshBasicMaterial({vertexColors:true}),true)
const geo=mesh.geometry
const data=geo.getAttribute('pigment')
if(data){
  // Batch packs r,g,b,style per vertex; COLOR_0 wants plain rgb triples.
  const rgb=new Float32Array(data.count*3)
  let peak=0
  for(let i=0;i<data.count;i++){rgb[i*3]=data.array[i*4];rgb[i*3+1]=data.array[i*4+1];rgb[i*3+2]=data.array[i*4+2];peak=Math.max(peak,rgb[i*3],rgb[i*3+1],rgb[i*3+2])}
  if(peak>1.01)for(let i=0;i<rgb.length;i++)rgb[i]/=255 // Batch pigment is 0-255; glTF COLOR_0 is 0-1
  geo.setAttribute('color',new Float32BufferAttribute(rgb,3))
}
mesh.updateMatrixWorld(true)

// Sample the game's pose function into Blender-ready keyframes.
const frames=[]
for(let s=0;s<samples;s++){
  const phase=speed>0?(s/samples)*Math.PI*2:0
  p.stride=phase
  mesh.userData.pose(phase*.45)
  mesh.updateMatrixWorld(true)
  const bones={}
  for(const bone of mesh.skeleton.bones){
    bones[bone.name||'bone']={
      r:[bone.rotation.x,bone.rotation.y,bone.rotation.z],
      p:[bone.position.x,bone.position.y,bone.position.z],
    }
  }
  frames.push({frame:s,bones})
}
mesh.userData.pose(0)
mesh.updateMatrixWorld(true)

await mkdir(dirname(out),{recursive:true})
const glb=await new GLTFExporter().parseAsync(mesh,{binary:true})
await writeFile(out+'.glb',Buffer.from(glb))
await writeFile(out+'.pose.json',JSON.stringify({id,speed,frames},null,1))
console.log('wrote',out+'.glb',glb.byteLength,'bytes;',out+'.pose.json','frames:',frames.length)
console.log('bones:',Object.keys(frames[0].bones).join(', '))
