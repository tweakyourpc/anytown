import {stateAt} from './plates.js'

// Live pump prices: AAA state averages (regular/mid/premium/diesel), scraped
// daily to a static JSON API on GitHub Pages (CORS *). Fetched once per run
// (cached 36h in localStorage); the embedded snapshot is the offline floor.
const FALLBACK={regular:3.36,midGrade:3.90,premium:4.29,diesel:5.11}
export const gasPrices={date:null,stateCode:null,national:{...FALLBACK},states:{}}
const CODES={Alabama:'AL',Alaska:'AK',Arizona:'AZ',Arkansas:'AR',California:'CA',Colorado:'CO',Connecticut:'CT',Delaware:'DE','District of Columbia':'DC',Florida:'FL',Georgia:'GA',Hawaii:'HI',Idaho:'ID',Illinois:'IL',Indiana:'IN',Iowa:'IA',Kansas:'KS',Kentucky:'KY',Louisiana:'LA',Maine:'ME',Maryland:'MD',Massachusetts:'MA',Michigan:'MI',Minnesota:'MN',Mississippi:'MS',Missouri:'MO',Montana:'MT',Nebraska:'NE',Nevada:'NV','New Hampshire':'NH','New Jersey':'NJ','New Mexico':'NM','New York':'NY','North Carolina':'NC','North Dakota':'ND',Ohio:'OH',Oklahoma:'OK',Oregon:'OR',Pennsylvania:'PA','Rhode Island':'RI','South Carolina':'SC','South Dakota':'SD',Tennessee:'TN',Texas:'TX',Utah:'UT',Vermont:'VT',Virginia:'VA',Washington:'WA','West Virginia':'WV',Wisconsin:'WI',Wyoming:'WY'}
export function stateCodeAt(lat,lon){
  if(!Number.isFinite(lat)||!Number.isFinite(lon))return null
  const name=stateAt(lat,lon)
  return name?CODES[name]||null:null
}
export const pumpPrices=()=>gasPrices.states[gasPrices.stateCode]||gasPrices.national
function apply(d){
  gasPrices.date=d.date||null
  if(d.national)gasPrices.national=d.national
  if(d.states)gasPrices.states=d.states
}
export async function loadGasPrices(){
  const KEY='anytown-gasprices'
  try{
    const raw=localStorage.getItem(KEY)
    if(raw){const c=JSON.parse(raw);if(Date.now()-c.t<36*3600e3){apply(c);return false}}
  }catch{}
  try{
    const r=await fetch('https://jacobschulman.github.io/gas-tracker/api/v1/latest.json')
    if(!r.ok)throw new Error('prices '+r.status)
    const d=await r.json()
    if(!d?.national?.regular)throw new Error('prices shape')
    const data={t:Date.now(),date:d.date,national:d.national,states:d.states||{}}
    apply(data)
    try{localStorage.setItem(KEY,JSON.stringify(data))}catch{}
    return true
  }catch{return false}
}
