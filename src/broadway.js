import {politeFetch} from './polite.js'

// What is really playing on Broadway. Wikipedia keeps a table of every
// theater with its current show and dates; the game reads it live and keeps
// the list below for playing offline. Titles, theaters and dates only: the
// posters are the game's own designs.
const page='https://en.wikipedia.org/w/api.php?action=parse&page=Broadway_theatre&prop=wikitext&format=json&origin=*'
const key='anytown-broadway',day=864e5
// Checked December 25, 2026 against BroadwayWorld and Playbill.
export const snapshot=[
  ['Now You See Me Live','Al Hirschfeld Theatre','','2026-11-11','2027-01-03'],
  ['Chicago','Ambassador Theatre','musical','1996-11-14'],
  ['Paranormal Activity','August Wilson Theatre','play','2026-08-25','2027-02-28'],
  ['Maybe Happy Ending','Belasco Theatre','musical','2024-11-12'],
  ['The Outsiders','Bernard B. Jacobs Theatre','musical','2024-04-11'],
  ['Downstate','Booth Theatre','play','2026-11-15','2027-01-10'],
  ["It's a Wonderful Life: A Live Radio Play",'Broadhurst Theatre','play','2026-11-18','2027-01-03'],
  ['The Great Gatsby','Broadway Theatre','musical','2024-04-25'],
  ['Just in Time','Circle in the Square Theatre','musical','2025-04-26','2027-01-10'],
  ['Here There Are Blueberries','Ethel Barrymore Theatre','play','2026-11-09','2027-01-10'],
  ['The Book of Mormon',"Eugene O'Neill Theatre",'musical','2011-03-24'],
  ['Buena Vista Social Club','Gerald Schoenfeld Theatre','musical','2025-03-19','2027-01-17'],
  ['Wicked','Gershwin Theatre','musical','2003-10-30'],
  ['The Fantasticks','Hayes Theater','musical','2026-11-16','2027-02-07'],
  ['Other Desert Cities','Hudson Theatre','play','2026-10-18','2027-01-17'],
  ['860','Imperial Theatre','play','2026-10-21','2027-02-28'],
  ['Wanted: The Legend of the Sisters Clarke','James Earl Jones Theatre','musical','2026-11-08'],
  ['Operation Mincemeat','John Golden Theatre','musical','2025-03-20'],
  ['Six','Lena Horne Theatre','musical','2021-10-03','2027-01-03'],
  ['Three Days of Rain','Longacre Theatre','play','2027-03-01','2027-05-23'],
  ['Blue Man Group: A New Holiday Surprise','Lunt-Fontanne Theatre','','2026-11-17','2027-01-03'],
  ['Oh, Mary!','Lyceum Theatre','play','2024-07-11'],
  ['Harry Potter and the Cursed Child','Lyric Theatre','play','2018-04-22'],
  ['Purple Rain','Majestic Theatre','musical','2027-04-12'],
  ['Stranger Things: The First Shadow','Marquis Theatre','play','2025-04-22','2027-01-03'],
  ['The Lion King','Minskoff Theatre','musical','1997-11-13'],
  ['Inter Alia','Music Box Theatre','play','2026-12-01','2027-02-21'],
  ['Schmigadoon!','Nederlander Theatre','musical','2026-04-20','2027-06-13'],
  ['MJ the Musical','Neil Simon Theatre','musical','2022-02-01'],
  ['Aladdin','New Amsterdam Theatre','musical','2014-03-20'],
  ['The Lost Boys','Palace Theatre','musical','2026-04-26'],
  ['Hamilton','Richard Rodgers Theatre','musical','2015-08-06'],
  ['Dolly: A True Original Musical','St. James Theatre','musical','2027-01-18'],
  ['Awake and Sing!','Samuel J. Friedman Theatre','play','2027-01-07','2027-02-07'],
  ['Galileo','Shubert Theatre','musical','2026-12-06','2027-01-24'],
  ['& Juliet','Stephen Sondheim Theatre','musical','2022-11-17','2027-01-03'],
  ['The Rocky Horror Show','Studio 54','musical','2026-04-23','2027-05-30'],
  ['Mix and Master','Todd Haimes Theatre','play','2027-01-27','2027-02-28'],
  ['A Few Good Men','Vivian Beaumont Theater','play','2026-10-29','2027-01-10'],
  ['Hadestown','Walter Kerr Theatre','musical','2019-04-17'],
  ['Much Ado About Nothing','Winter Garden Theatre','play','2026-11-19','2027-01-10'],
].map(([title,theater,type,opens,closes=null])=>({title,theater,type,opens,closes}))
const plain=s=>s.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>|<!--[\s\S]*?-->/g,'').replace(/<span style="display:none">[^<]*<\/span>/g,'')
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/\[https?:\S+ ([^\]]*)\]/g,'$1').replace(/\{\{[^}]*\}\}/g,'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/'{2,}/g,'').replace(/\s+/g,' ').trim()
const date=s=>/display:none">(\d{4}-\d\d-\d\d)</.exec(s)?.[1]||null
export function readBroadway(text){
  const start=text.search(/==\s*Broadway theat(?:er|re)s and current productions/i)
  if(start<0)return []
  const open=text.indexOf('{|',start),close=text.indexOf('\n|}',open),out=[]
  for(const row of text.slice(open,close<0?undefined:close).split(/\n\|-[^\n]*/)){
    const head=/\n!\s*([^\n]+)/.exec(row)
    if(!head)continue
    const cells=row.slice(head.index+head[0].length).replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g,'').split(/\|\||\n\|/).map(c=>c.trim()).filter((c,i)=>i||c)
    if(cells.length<7)continue
    const [,,,title,type,opens,closes]=cells,name=plain(title),theater=plain(head[1])
    if(!name||name.length>64||theater.length>48||!date(opens))continue
    out.push({title:name,theater,type:/music/i.test(type)?'musical':/play/i.test(type)?'play':'',opens:date(opens),closes:date(closes)})
  }
  return out
}
// Shows on the boards on a given day, and those with an opening date ahead.
export function nowPlaying(list,now=Date.now()){
  return list.filter(s=>!s.closes||Date.parse(s.closes)+day*1.3>now)
}
export async function loadBroadway(request=politeFetch,now=Date.now(),store=globalThis.localStorage){
  let saved=null
  try{saved=JSON.parse(store.getItem(key))}catch{}
  if(saved?.list?.length&&now-saved.t<day/2)return saved.list
  try{
    const r=await request(page,{signal:AbortSignal.timeout(15000)})
    if(!r.ok)throw Error('theaters '+r.status)
    const list=readBroadway((await r.json())?.parse?.wikitext?.['*']||'')
    // A half-edited or vandalized page falls short of the usual forty theaters.
    if(list.length<25)throw Error('theaters shape')
    try{store.setItem(key,JSON.stringify({t:now,list}))}catch{}
    return list
  }catch{return saved?.list?.length&&now-saved.t<day*21?saved.list:snapshot}
}
