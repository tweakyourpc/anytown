const order=p=>p.endsWith('E')?parseInt(p):141-parseInt(p)
export function importWall(text){
  const [header,...lines]=text.trim().split(/\r?\n/)
  if(header!=='panel\trow\tslot\tslots\tname\tsymbol'||!lines.length)throw Error('Missing Wall columns or records')
  const seen=new Set(),counts=new Map()
  return lines.map((line,i)=>{
    const [panel,r,n,total,name,symbol,...extra]=line.split('\t')
    const row=Number(r),slot=Number(n),slots=Number(total),key=panel+'/'+row
    if(extra.length||!/^([1-9]|[1-6]\d|70)[EW]$/.test(panel)||!Number.isInteger(row)||row<1||row>137||
      ![5,6].includes(slots)||!Number.isInteger(slot)||slot<1||slot>slots||!name?.trim()||
      !['-','◆','+','◆+'].includes(symbol)||seen.has(key+'/'+slot)||counts.has(key)&&counts.get(key)!==slots)
      throw Error('Invalid Wall record at line '+(i+2))
    seen.add(key+'/'+slot);counts.set(key,slots)
    return {panel,row,slot,slots,name,symbol:symbol==='-'?'':symbol}
  }).sort((a,b)=>order(a.panel)-order(b.panel)||a.row-b.row||a.slot-b.slot)
}
export const roster=()=>importWall(__WALL__)
