// Packs the age and type of housing in every US census tract into maps/us-homes.bin.
//   node scripts/homes-data.mjs DIR     DIR holds the four public files named below.
// www2.census.gov/programs-surveys/acs/summary_file/2022/table-based-SF/data/5YRData/
//   acsdt5y2022-b25034.dat (year built), acsdt5y2022-b25024.dat (units in structure)
// www2.census.gov/geo/docs/reference/cenpop2020/tract/CenPop2020_Mean_TR.txt
// Layout: u32 count, u16 lat[], u16 lon[], u8 state[], then ten shares (0-7) two per byte.
import {createReadStream,writeFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'

const dir=process.argv[2]
if(!dir)throw Error('Name the folder that holds the Census files.')
async function table(file,groups){
  const out=new Map();let head
  for await(const line of createInterface({input:createReadStream(join(dir,file))})){
    const row=line.split('|')
    if(!head){head=row;continue}
    if(!row[0].startsWith('1400000US'))continue
    const n=i=>Math.max(0,Number(row[head.findIndex(h=>h.endsWith('_E'+String(i).padStart(3,'0')))])||0)
    const total=n(1)
    out.set(row[0].slice(9),groups.map(g=>total?Math.round(7*g.reduce((s,i)=>s+n(i),0)/total):0))
  }
  return out
}
const [age,type]=await Promise.all([
  // Before 1940, 1940-59, 1960-79, 1980-99, 2000 on.
  table('acsdt5y2022-b25034.dat',[[11],[10,9],[8,7],[6,5],[4,3,2]]),
  // Detached, attached, two to four homes, five or more, mobile.
  table('acsdt5y2022-b25024.dat',[[2],[3],[4,5],[6,7,8,9],[10]])
])
const rows=[]
let first=true
for await(const line of createInterface({input:createReadStream(join(dir,'CenPop2020_Mean_TR.txt'))})){
  if(first){first=false;continue}
  const [state,county,tract,,lat,lon]=line.split(','),id=state+county+tract
  if(Number(state)>56||!age.get(id)?.some(Boolean)||Number(lon)>0)continue
  rows.push([Math.round((Number(lat)-17)/55*65535),Math.round((Number(lon)+180)/115*65535),Number(state),...age.get(id),...type.get(id)])
}
const n=rows.length,out=Buffer.alloc(4+n*10)
out.writeUInt32LE(n)
rows.forEach((r,i)=>{
  out.writeUInt16LE(r[0],4+i*2);out.writeUInt16LE(r[1],4+n*2+i*2);out[4+n*4+i]=r[2]
  for(let k=0;k<5;k++)out[4+n*(5+k)+i]=r[3+k*2]|r[4+k*2]<<4
})
writeFileSync('maps/us-homes.bin',out)
console.log(n,'tracts',out.length,'bytes',gzipSync(out,{level:9}).length,'packed')
