// Run the sculptor in a worker using the same bundled code as the game.
// A worker never loads the map tables, UI or renderer.
import {beastMesh} from './beasts.js'

if(typeof document==='undefined'){
  globalThis.onmessage=({data:{type,kind}})=>{
    const g=beastMesh({id:type},kind,null).geometry
    const parts={...g.attributes,index:g.index}
    const attributes=Object.entries(parts).map(([key,{array,itemSize,normalized}])=>[key,array,itemSize,normalized])
    globalThis.postMessage({type,attributes},attributes.map(q=>q[1].buffer))
  }
}else import('./main.js')
