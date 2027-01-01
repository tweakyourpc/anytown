import {bounds,Grid,inside} from './math.js'
import {specimen} from './vegetation.js'

// Keep the ocean separate from lakes, even when their levels coincide.
export function shoreOf(world){
  const water=world.water,coast=new Grid(48)
  for(const a of water?.areas||[])if(a.kind==='ocean')coast.add(a,a.box||bounds(a.ring))
  const sea=(x,z)=>{
    const p={x,z}
    for(const a of coast.near(p,0))if(inside(p,a.ring)&&!a.holes?.some(h=>inside(p,h)))return true
    return false
  }
  const seen=new Map()
  const shore=(x,z,y)=>{
    if(!water)return
    const low=y+(world.land?.datum||0)<3.5
    let fresh=false
    for(const [dx,dz] of [[5,0],[-5,0],[0,5],[0,-5],[9,9],[-9,9],[9,-9],[-9,-9]]){
      const p={x:x+dx,z:z+dz}
      const wet=Number.isFinite(water.maskAt?.(p.x,p.z))
      if(water.maskAt&&!wet)continue
      if(low)for(const a of coast.near(p,0)){
        if(inside(p,a.ring)&&!a.holes?.some(h=>inside(p,h)))return 'salt'
      }
      if(Math.abs(dx)<=5&&wet)fresh=true
    }
    return fresh?'fresh':null
  }
  // A beach looks out on open water: in some direction it is sea as far as 1.2 km. Bays and waterways have a far bank.
  shore.open=(x,z)=>{
    const key=Math.round(x/60)+','+Math.round(z/60)
    if(!seen.has(key))seen.set(key,[...Array(8).keys()].some(i=>{
      const dx=Math.cos(i*Math.PI/4),dz=Math.sin(i*Math.PI/4)
      // A ray along a straight canal bank can graze the polygon for its whole length.
      return sea(x+dx*60,z+dz*60)&&sea(x+dx*300-dz*12,z+dz*300+dx*12)&&
        sea(x+dx*300+dz*12,z+dz*300-dx*12)&&[600,900,1200].every(d=>sea(x+dx*d,z+dz*d))
    }))
    return seen.get(key)
  }
  return shore
}

export function marsh(zone,x,z,shore,warm,a,b,c){
  if(shore==='salt'&&warm&&zone==='florida'&&a<.39)return specimen('mangrove',.65+c*.64)
  if(shore!=='salt'&&zone==='florida'&&Math.sin(x*.073)+Math.cos(z*.091)>1.34&&a<.36)
    return specimen('cypress',.65+c*.58)
  const kind=shore==='salt'?'cordgrass':shore&&a<.47?'pickerelweed':b<.29?'cattail':'sawgrass'
  const [height,color]={
    cordgrass:[1,0x98954d],pickerelweed:[.85,0x578343],cattail:[2,0x827f3d],sawgrass:[1.55,0x8e974b]
  }[kind]
  return {kind,type:'reeds',color,size:height*(.74+.48*c),width:3.8/height}
}
