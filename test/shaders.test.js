import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'

// Direct3D has no such instruction in a vertex shader. Chrome on Windows then drops the
// WebGL context and the whole screen stays white, on every graphics card.
test('no vertex shader reads a shadow map',()=>{
  const dir=new URL('../src/',import.meta.url),found=[]
  let seen=0
  for(const name of readdirSync(dir,{recursive:true})){
    if(!/\.(js|vert)$/.test(name))continue
    const text=readFileSync(new URL(name,dir),'utf8')
    const shaders=name.endsWith('.vert')?[text]:[...text.matchAll(/vertexShader:\s*(['`])([\s\S]*?)\1/g)].map(m=>m[2])
    seen+=shaders.length
    if(shaders.some(s=>/sampler\w*Shadow/.test(s)))found.push(name)
  }
  assert.ok(seen>10,'the shaders were found')
  assert.deepEqual(found,[])
})
