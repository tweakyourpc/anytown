// Keeps an approved attempt as a shape of the game: node scripts/shapes/keep.mjs ID [TITLE] [ATTEMPT] < log.jsonl
//   Without a title the one in its brief counts.
//   ATTEMPT is like 2-macbook, without it the best score counts.
import {readFileSync,writeFileSync} from 'node:fs'
import {transformSync} from 'esbuild'
import {listShapes} from '../shapes-index.mjs'
import {unsafe} from './safe.mjs'

const [id,name,attempt]=process.argv.slice(2)
const title=(name||readFileSync(new URL(`jobs/${id}.md`,import.meta.url),'utf8').match(/^title: (.+)$/m)?.[1]||'').replace(/['\\]/g,'')
const rows=readFileSync(0,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(r=>r.job===id&&r.score&&(!attempt||attempt===r.round+'-'+r.machine))
if(!title||!rows.length)throw Error('Usage: keep.mjs ID TITLE [ATTEMPT] < log.jsonl. No attempt found for '+id)
const best=rows.reduce((a,b)=>b.score>a.score?b:a)
const why=unsafe(best.body)
if(why)throw Error(id+' is not kept: '+why)
const body=transformSync(best.body,{minifyWhitespace:true,minifySyntax:true,target:'es2022'}).code
const inside=body.slice(body.indexOf('{')+1,body.lastIndexOf('}')).trim().replace(/;$/,'')
let depth=0,quote='',text=''
for(const c of inside){
  if(quote){if(c===quote)quote=''}else if(c==='"'||c==="'")quote=c
  else if('([{'.includes(c))depth++
  else if(')]}'.includes(c))depth--
  text+=c===';'&&!depth&&!quote?'\n  ':c
}
writeFileSync(new URL(`../../src/engine/shapes/${id}.js`,import.meta.url),`// Quality ${best.score}\nexport const title='${title}'\nexport default k=>{\n  ${text.replace(/"/g,"'")}\n}\n`)
await listShapes()
console.log(id,best.round+'-'+best.machine,best.score,best.triangles)
