// Mementos left at the foot of the Wall. Only the kind of item and where it
// rests are kept: nothing typed by the player is shown or stored.
export const mementoKey='anytown-mementos-v1',mementoLimit=12
export const kinds=Object.freeze({
  flowers:'Flowers',
  flag:'A small flag',
  note:'A folded note',
  candle:'A candle'
})
// Items other visitors have left. Fixed, so every visit looks the same.
export const visitors=Object.freeze([
  {side:'E',s:6.4,kind:'flowers'},{side:'E',s:11.8,kind:'flag'},{side:'E',s:18.7,kind:'flowers'},
  {side:'E',s:21.5,kind:'note'},{side:'E',s:23.5,kind:'candle'},
  {side:'E',s:41.2,kind:'note'},{side:'E',s:58.6,kind:'flowers'},{side:'W',s:4.9,kind:'note'},
  {side:'W',s:13.3,kind:'flowers'},{side:'W',s:27.1,kind:'flag'},{side:'W',s:36.4,kind:'candle'},
  {side:'W',s:52.7,kind:'flowers'}
])
const valid=(m,length)=>m&&typeof m==='object'&&Object.hasOwn(kinds,m.kind)&&
  (m.side==='E'||m.side==='W')&&Number.isFinite(m.s)&&m.s>=0&&m.s<=length
export class Mementos{
  constructor(storage,length){
    Object.assign(this,{storage,length})
    let list=[]
    try{list=JSON.parse(storage?.getItem(mementoKey)||'[]')}catch{list=[]}
    this.list=(Array.isArray(list)?list:[]).filter(m=>valid(m,length)).slice(-mementoLimit)
      .map(({side,s,kind})=>({side,s,kind}))
  }
  // Returns whether it was stored; the item stays for this visit either way.
  leave(kind,spot){
    if(!Object.hasOwn(kinds,kind)||!valid({...spot,kind},this.length))return false
    this.list=[...this.list,{side:spot.side,s:spot.s,kind}].slice(-mementoLimit)
    try{
      if(!this.storage)return false
      this.storage.setItem(mementoKey,JSON.stringify(this.list))
      return true
    }catch{return false}
  }
}
