// Writes which park sights somebody is building and which wait, from the log of the shape queue:
//   node scripts/sights-progress.mjs < log.jsonl
// A sight waits when it has a job sheet (sight: in scripts/shapes/jobs) and nobody has made an attempt yet.
import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
const dir=new URL('shapes/jobs/',import.meta.url),tried=new Set(readFileSync(0,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l).job)),building=[],waiting=[]
for(const f of readdirSync(dir).sort()){const name=readFileSync(new URL(f,dir),'utf8').match(/^sight: (.+)$/m)?.[1];if(name)(tried.has(f.slice(0,-3))?building:waiting).push(name)}
const list=a=>'['+a.map(n=>'\n  '+JSON.stringify(n)).join(',')+'\n]'
writeFileSync(new URL('../src/sights-progress.js',import.meta.url),`// Made by scripts/sights-progress.mjs. Do not edit.\nexport const building=${list(building)}\nexport const waiting=${list(waiting)}\n`)
console.log(building.length+' in progress, '+waiting.length+' coming soon')
