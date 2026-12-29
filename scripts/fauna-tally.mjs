// The table of animals as a page and as data for the spreadsheet, and a check of its numbers.
//   node scripts/fauna-tally.mjs [--check] [--write] [--json FILE]
// --check adds up density times land over the whole country and compares it with the published total.
import {readFileSync,writeFileSync} from 'node:fs'
import {fauna} from '../src/fauna.js'
import {density,meets,regionNames} from '../src/fauna-life.js'

const read=f=>readFileSync(new URL('./fauna/'+f,import.meta.url),'utf8')
const habits=Object.fromEntries(read('habits.txt').split('\n').filter(l=>l&&l[0]!=='#').map(l=>{const [id,moves,does,home]=l.split('|');return [id,{moves,does,home}]}))
const checked=JSON.parse(read('checked.json'))
// Million square kilometers of each region, and roughly how its land is divided.
const area={NE:.5,SO:1.85,FL:.25,MP:2.1,RM:1.3,SW:1,PC:.82,AK:1.5,HI:.017}
const land={
  NE:{woods:.6,farm:.14,yard:.12,grass:.04,wet:.04,lake:.03,city:.01,park:.02,coast:.005,high:.02},SO:{woods:.45,farm:.18,grass:.16,yard:.08,wet:.05,lake:.02,scrub:.04,city:.005,park:.01,coast:.002,high:.01},
  FL:{woods:.35,wet:.25,yard:.14,farm:.1,grass:.06,lake:.06,coast:.02,scrub:.02,city:.01,park:.02},MP:{farm:.58,grass:.2,woods:.12,yard:.04,wet:.03,lake:.02,city:.003,park:.005},
  RM:{grass:.3,scrub:.25,woods:.22,high:.12,farm:.06,rock:.03,lake:.01,yard:.01,city:.001,park:.002},SW:{scrub:.68,grass:.12,woods:.1,rock:.05,high:.03,farm:.01,yard:.01,lake:.003,city:.002,park:.002},
  PC:{woods:.4,scrub:.18,grass:.13,farm:.1,high:.09,yard:.05,rock:.02,lake:.015,coast:.004,wet:.01,city:.004,park:.005},AK:{scrub:.35,woods:.28,grass:.12,high:.12,wet:.06,lake:.04,ice:.03,coast:.01,rock:.05,yard:.0003},HI:{woods:.35,grass:.25,scrub:.15,yard:.08,farm:.08,coast:.03,high:.05,city:.005}}
for(const l of Object.values(land))l.barn=.004,l.sea=.02
const words={million:1e6,billion:1e9}
export function number(total){
  const m=/([\d.,]+)(?:(?: to | and )([\d.,]+))?\s*(million|billion)?/.exec(total)
  if(!m||/not counted|nests|hives|return|with Canada.*x/.test(total))return null
  const v=s=>Number(s.replace(/,/g,''))*(words[m[3]]||1)
  return m[2]?(v(m[1])+v(m[2]))/2:v(m[1])
}
const implied=f=>Object.entries(area).reduce((sum,[r,a])=>sum+Object.entries(land[r]).reduce((s,[h,share])=>s+density(f,r,h)*share*a*1e6,0),0)
const round=v=>v>=100?Math.round(v):Number(v.toPrecision(2))
if(process.argv.includes('--check'))for(const f of fauna){
  const n=number(f.total);if(!n)continue
  const i=implied(f),k=n/i;if(k>2||k<.5)console.log(f.id.padEnd(15),'published',n.toExponential(1),'table',i.toExponential(1),'factor',k.toFixed(2),'km2',f.km2,'->',round(f.km2*k))
}
const lands={woods:'woods',grass:'grassland',farm:'farmland',scrub:'brush and desert',wet:'marsh and swamp',rock:'cliffs and rock',sand:'sand',high:'mountains',lake:'lakes and rivers',coast:'coast',sea:'open sea',yard:'yards and suburbs',park:'parks',city:'city streets',barn:'around barns',ice:'sea ice'}
const much=['','few','some','many'],times={day:'day',dawn:'dawn and dusk',night:'night',any:'day and night'}
const season=f=>f.season==='all'?'all year':f.season.includes('>')?'summer '+f.season.split('>')[0].split(' ').map(r=>regionNames[r]).join(', ')+'; winter '+f.season.split('>')[1].split(' ').map(r=>regionNames[r]).join(', '):f.season.replace('-',' to ').replace(/\b[a-z]{3}\b/g,m=>m[0].toUpperCase()+m.slice(1)).replace(' To ',' to ')
export const rows=fauna.map(f=>({id:f.id,group:f.group,name:f.name,latin:f.latin,regions:Object.fromEntries(Object.entries(regionNames).map(([k])=>[k,much[f.regions[k]||0]])),
  land:Object.entries(f.habitat).sort((a,b)=>b[1]-a[1]).map(([h,n])=>lands[h]+(n>2?'':n>1?' (some)':' (few)')).join(', '),...habits[f.id],active:times[f.active],season:season(f),
  herd:f.herd[0]===f.herd[1]?String(f.herd[0]):f.herd.join(' to '),km2:f.km2,seen:f.seen,sight:f.sight,total:f.total,number:number(f.total),checked:checked[f.id]?.[0]||'',source:checked[f.id]?.[1]||'',body:f.body}))
const samples=[['A suburb of Columbus, Ohio','yard',{lat:39.96,lon:-83.2},{month:5,hour:18}],['A front yard in Tampa','yard',{lat:27.95,lon:-82.4},{month:0,hour:10}],['A ranch road in Wyoming','grass',{lat:43,lon:-107},{month:9,hour:18}],
  ['The river at Homer, Alaska','lake',{lat:59.65,lon:-151.5},{month:6,hour:12}],['A night street in Atlanta','yard',{lat:33.75,lon:-84.4},{month:6,hour:23}],['The desert at Tucson','scrub',{lat:32.2,lon:-111},{month:3,hour:18}]]
export const scenes=samples.map(([title,l,p,when])=>({title,when,animals:meets(p,l,when).filter(m=>m.visible>.004).slice(0,14).map(m=>[m.name,round(m.visible)])}))
if(process.argv.includes('--json'))writeFileSync(process.argv[process.argv.indexOf('--json')+1],JSON.stringify({rows,scenes,regionNames}))
if(process.argv.includes('--scenes'))for(const s of scenes)console.log(s.title,'\n  ',s.animals.map(a=>a.join(' ')).join(', '))
if(process.argv.includes('--write')){
  const cell=v=>String(v??'').replace(/\|/g,'/'),groups=[...new Set(rows.map(r=>r.group))]
  writeFileSync(new URL('../docs/wildlife.md',import.meta.url),`# Wildlife

${rows.length} kinds of animals and where one meets them. \`src/fauna.js\` holds the numbers the game uses, \`scripts/fauna\` the habits and sources. \`node scripts/fauna-tally.mjs --write\` renews this page.
Totals without a source are estimates.
${groups.map(g=>`
## ${g[0].toUpperCase()+g.slice(1)}

| Animal | Regions | Where it lives | Home, trees and plants | How it moves | What it does | Awake | Season | Together | In the United States |
|---|---|---|---|---|---|---|---|---|---|
${rows.filter(r=>r.group===g).map(r=>`| **${r.name}**<br>*${r.latin}* | ${Object.entries(r.regions).filter(x=>x[1]).map(([k,n])=>regionNames[k]+' ('+n+')').join(', ')} | ${[r.land,r.home,r.moves,r.does,r.active,r.season,r.herd].map(cell).join(' | ')} | ${cell(r.total)}${r.source?` ([source](${r.source}))`:''} |`).join('\n')}
`).join('')}`)
}
