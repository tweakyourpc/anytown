// Keeps an approved attempt as a shape of the game: node scripts/shapes/keep.mjs ID [TITLE] [ATTEMPT] < log.jsonl
//   Without a title the one in its brief counts.
//   ATTEMPT is round and maker, like 2-a, without it the best score counts.
import {readFileSync,writeFileSync} from 'node:fs'
import {listShapes} from '../shapes-index.mjs'
import {recipeSource} from './recipe.mjs'
import {unsafe} from './safe.mjs'

const [id,name,attempt]=process.argv.slice(2)
const title=(name||readFileSync(new URL(`jobs/${id}.md`,import.meta.url),'utf8').match(/^title: (.+)$/m)?.[1]||'').replace(/['\\]/g,'')
const rows=readFileSync(0,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(r=>r.job===id&&r.score&&(!attempt||attempt===r.round+'-'+r.machine))
if(!title||!rows.length)throw Error('Usage: keep.mjs ID TITLE [ATTEMPT] < log.jsonl. No attempt found for '+id)
const best=rows.reduce((a,b)=>b.score>a.score?b:a)
const why=unsafe(best.body)
if(why)throw Error(id+' is not kept: '+why)
writeFileSync(new URL(`../../src/engine/shapes/${id}.js`,import.meta.url),`// Quality ${best.score}\nexport const title='${title}'\nexport default ${recipeSource(best.body)}\n`)
await listShapes()
console.log(id,best.round+'-'+best.machine,best.score,best.triangles)
