// Name rubbings at the Wall. Pure rules shared by the overlay, the souvenir
// store and the tests. Names stay data: nothing here parses or runs them.
export const rubbingKey='anytown-rubbings-v1'
export const keepLimit=24

// A coarse grid records where the pencil has passed. The overlay tops up the
// rest once a modest share of the name band is covered, so a short rub works.
export class Coverage{
  constructor(cols=30,rows=12,band={x0:.06,x1:.94,y0:.3,y1:.7}){
    Object.assign(this,{cols,rows,band})
    this.cells=new Uint8Array(cols*rows)
    this.travel=0
  }
  reset(){this.cells.fill(0);this.travel=0}
  // x and y are 0..1 across the paper, radius is a share of paper height.
  mark(x,y,radius){
    const {cols,rows}=this,rx=radius*rows/2.18,ry=radius*rows
    const c0=Math.max(0,Math.floor(x*cols-rx)),c1=Math.min(cols-1,Math.floor(x*cols+rx))
    const r0=Math.max(0,Math.floor(y*rows-ry)),r1=Math.min(rows-1,Math.floor(y*rows+ry))
    for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++)this.cells[r*this.cols+c]=1
  }
  stroke(a,b,radius){
    const len=Math.hypot(b.x-a.x,b.y-a.y),steps=Math.max(1,Math.ceil(len*this.cols))
    for(let i=0;i<=steps;i++)this.mark(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps,radius)
    this.travel+=len
  }
  inBand(c,r){
    const {band,cols,rows}=this,x=(c+.5)/cols,y=(r+.5)/rows
    return x>=band.x0&&x<=band.x1&&y>=band.y0&&y<=band.y1
  }
  fraction(band=true){
    let n=0,hit=0
    for(let r=0;r<this.rows;r++)for(let c=0;c<this.cols;c++){
      if(band&&!this.inBand(c,r))continue
      n++;hit+=this.cells[r*this.cols+c]
    }
    return n?hit/n:0
  }
  // Uncovered cell centres, left to right, for the finishing pass.
  missing(){
    const list=[]
    for(let c=0;c<this.cols;c++)for(let r=0;r<this.rows;r++)
      if(!this.cells[r*this.cols+c])list.push({x:(c+.5)/this.cols,y:(r+.5)/this.rows})
    return list
  }
}
// Under half the name band, or one and a half widths of rubbing.
export const enough=cov=>cov.fraction()>=.45||cov.travel>=1.5

export function seedOf(text){
  let h=2166136261
  for(const ch of String(text))h=Math.imul(h^ch.codePointAt(0),16777619)
  return h>>>0
}
export function random(seed){
  let a=seed>>>0
  return ()=>{
    a=a+0x6D2B79F5|0
    let t=Math.imul(a^a>>>15,1|a)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}

export const place='Vietnam Veterans Memorial · Washington, DC'
export function caption(entry,date,locale){
  let day
  try{day=new Intl.DateTimeFormat(locale,{dateStyle:'long'}).format(date)}
  catch{day=date.toISOString().slice(0,10)}
  return [place,'Panel '+entry.panel+', Row '+entry.row+' · '+day]
}
export function fileName(entry){
  const slug=entry.name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,48)||'name'
  return 'rubbing-'+slug+'-'+entry.panel.toLowerCase()+'-row-'+entry.row+'.png'
}

// The store keeps locations and dates only. Each record must match a Wall
// entry exactly, so nothing from storage is shown unless the Wall holds it.
const same=(a,b)=>a.panel===b.panel&&a.row===b.row&&a.slot===b.slot
function read(storage,names){
  let list=[]
  try{list=JSON.parse(storage?.getItem(rubbingKey)||'[]')}catch{return []}
  if(!Array.isArray(list))return []
  const out=[]
  for(const item of list.slice(0,keepLimit)){
    if(!item||typeof item!=='object'||typeof item.date!=='string')continue
    const entry=names.find(e=>same(e,item)&&e.name===item.name)
    const date=new Date(item.date)
    if(entry&&!isNaN(date)&&!out.some(r=>same(r.entry,entry)))out.push({entry,date})
  }
  return out
}
export class Souvenirs{
  constructor(storage,names){
    Object.assign(this,{storage,names})
    this.list=read(storage,names)
  }
  keep(entry,date){
    this.list=[{entry,date},...this.list.filter(r=>!same(r.entry,entry))].slice(0,keepLimit)
    const data=this.list.map(({entry:{panel,row,slot,name},date})=>({panel,row,slot,name,date:date.toISOString()}))
    try{
      if(!this.storage)return false
      this.storage.setItem(rubbingKey,JSON.stringify(data))
      return true
    }catch{return false}
  }
}
