// Lists every finished shape for the game and the Procedural Asset Foundry. The build runs it, so a new file is enough:
//   src/engine/shapes/bench.js   export const title='Park bench'; export default k=>{...}
// The line `group:` in its brief, scripts/shapes/jobs/bench.md, is its category in the Foundry. A shape that
// belongs to a park sight (`sight:` and `scale:`) is drawn there by sights.js. One that
// props.js draws is already listed there as that prop (`prop:` in the brief when the names differ).
import {readdir,readFile,writeFile} from 'node:fs/promises'

export async function listShapes(){
  const dir=new URL('../src/engine/shapes/',import.meta.url)
  const ids=(await readdir(dir)).filter(f=>f.endsWith('.js')&&f!=='kit.js'&&f!=='index.js').map(f=>f.slice(0,-3)).sort()
  const props=await readFile(new URL('../src/props.js',import.meta.url),'utf8'),about={}
  for(const id of ids){
    const brief=await readFile(new URL('shapes/jobs/'+id+'.md',import.meta.url),'utf8').catch(()=>''),line=key=>brief.split('\n---\n')[0].match(RegExp('^'+key+': (.+)$','m'))?.[1]
    about[id]=`group:'${line('group')||'Other objects'}'`+(props.includes(`shapes/${id}.js`)?`,prop:'${line('prop')||id}'`:'')+(line('sight')?`,sight:${JSON.stringify(line('sight'))},scale:${+line('scale')||1}`:'')
  }
  const name=id=>id.replace(/-(.)/g,(_,c)=>c.toUpperCase())
  const text='// Made by scripts/shapes-index.mjs from the files in this folder. Do not edit.\n'+ids.map(id=>`import * as ${name(id)} from './${id}.js'\n`).join('')+
    'export const shapes=['+ids.map(id=>`\n  {id:'${id}',title:${name(id)}.title,${about[id]},recipe:${name(id)}.default},`).join('')+'\n]\n'
  const file=new URL('index.js',dir)
  if(await readFile(file,'utf8').catch(()=>'')!==text)await writeFile(file,text)
}
if(process.argv[1]?.endsWith('shapes-index.mjs'))await listShapes()
