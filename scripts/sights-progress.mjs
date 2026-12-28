// Writes how far the park sights are, from the log of the shape queue and the models in src/engine/shapes:
//   node scripts/sights-progress.mjs < log.jsonl
// Only sights with a job sheet (sight: in scripts/shapes/jobs) are listed. One waits until somebody makes an attempt and is
// in progress until ROUND attempts are done. A model of GOOD or more is a good one. keep.mjs writes the quality into its file.
import {existsSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
const ROUND=4,GOOD=75,dir=new URL('shapes/jobs/',import.meta.url),tries={},building=[],waiting=[],good=[]
for(const l of readFileSync(0,'utf8').split('\n').filter(Boolean)){const {job}=JSON.parse(l);tries[job]=(tries[job]||0)+1}
for(const f of readdirSync(dir).sort()){
  const id=f.slice(0,-3),name=readFileSync(new URL(f,dir),'utf8').match(/^sight: (.+)$/m)?.[1],made=new URL('../src/engine/shapes/'+id+'.js',import.meta.url)
  if(!name)continue
  if(existsSync(made)){if(+readFileSync(made,'utf8').match(/^\/\/ Quality ([\d.]+)/)?.[1]>=GOOD)good.push(name)}
  else if(!tries[id])waiting.push(name)
  else if(tries[id]<ROUND)building.push(name)
}
const list=a=>'['+a.map(n=>'\n  '+JSON.stringify(n)).join(',')+(a.length?'\n':'')+']'
writeFileSync(new URL('../src/sights-progress.js',import.meta.url),`// Made by scripts/sights-progress.mjs. Do not edit.\nexport const building=${list(building)}\nexport const waiting=${list(waiting)}\nexport const good=${list(good)}\n`)
console.log(waiting.length+' coming soon, '+building.length+' in progress, '+good.length+' good models')
