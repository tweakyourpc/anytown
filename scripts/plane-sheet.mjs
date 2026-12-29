// Pictures of the planes of src/airliner.js in every paint: node scripts/plane-sheet.mjs OUT.jpg [kind=narrow]
import {writeFileSync} from 'node:fs'
import {studio} from './studio.mjs'
const [,,out='planes.jpg',kind='narrow',list='']=process.argv
await studio(`import * as THREE from 'three'
import {kinds,liveries,plane} from './src/airliner.js'
window.sheet=(kind,list,close)=>{
  const names=list?list.split(','):liveries,k=kinds[kind],across=close?2:3,W=close?900:600,H=close?560:300,b=board(across,Math.ceil(names.length*(close?2:1)/across),W,H)
  for(const paint of names)for(const from of close?[[-1,.12,-.95],[-.5,-.5,-1]]:[[-1,.1,-.42]]){
    const g=new THREE.Group();g.add(plane({kind,paint},uniforms));b.add(look(g,{ground:false,w:W,h:H,from,at:[0,k.fin*.12,0],far:k.long*(close?1.05:1.62)}))
  }
  return b.url()
}`,async p=>{
  const url=await p.evaluate(([k,l,c])=>window.sheet(k,l,c),[kind,list,!!process.env.CLOSE]);writeFileSync(out,Buffer.from(url.split(',')[1],'base64'))
})
