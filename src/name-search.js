// Search over the names the Wall already holds. The index is built on first
// use and keeps one folded string per name; names stay data throughout.
export const resultLimit=50
export const fold=text=>String(text).normalize('NFKD').replace(/[̀-ͯ]/g,'')
  .toLowerCase().replace(/\s+/g,' ').trim()
export class NameIndex{
  constructor(entries){
    this.entries=entries
    this.keys=entries.map(e=>fold(e.name))
  }
  // Every word must appear in the name, or name the panel such as 28w.
  find(query,limit=resultLimit){
    const q=fold(query),hits=[]
    let total=0
    if(!q)return {query:q,hits,total}
    const words=q.split(' ')
    for(let i=0;i<this.entries.length;i++){
      const key=this.keys[i],panel=this.entries[i].panel.toLowerCase()
      if(!words.every(w=>key.includes(w)||w===panel))continue
      total++
      if(hits.length<limit)hits.push(this.entries[i])
    }
    return {query:q,hits,total}
  }
}
const ordinal=n=>n+(n%10===1&&n%100!==11?'st':n%10===2&&n%100!==12?'nd':n%10===3&&n%100!==13?'rd':'th')
export const placeOf=e=>'Panel '+e.panel+' · Row '+e.row+' · '+ordinal(e.slot)+' from the left'
