/* global wildlifeBundle */
import {BufferAttribute,BufferGeometry} from 'three'
import {species} from './species.js'
import {beastMesh} from './beasts.js'

export class Sculptor{
  constructor(){
    this.skins=new Map()
  }
  prepare(type){
    if(this.skins.has(type))return
    const kind=species[type]
    if(typeof wildlifeBundle==='undefined'){
      this.skins.set(type,beastMesh({id:type},kind,null).geometry)
      return
    }
    if(!this.worker){
      const url=URL.createObjectURL(new Blob(['(',wildlifeBundle.toString(),')()'],{type:'text/javascript'}))
      this.worker=new Worker(url)
      URL.revokeObjectURL(url)
      this.worker.onmessage=({data})=>{
        const g=new BufferGeometry()
        for(const [key,array,n,norm] of data.attributes){
          const attr=new BufferAttribute(array,n,norm)
          if(key==='index')g.setIndex(attr)
          else g.setAttribute(key,attr)
        }
        this.skins.set(data.type,g)
      }
    }
    this.skins.set(type,null)
    this.worker.postMessage({type,kind})
  }
}
