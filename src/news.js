import {politeFetch} from './polite.js'

// Real headlines for the Times Square ticker, read by the player's own
// browser from public news feeds that allow it. Headlines run as written,
// with their source named, and the credits link to it.
const nyt='https://rss.nytimes.com/services/xml/rss/nyt/'
export const feeds=[
  {name:'The New York Times',link:'https://www.nytimes.com/',urls:[nyt+'NYRegion.xml',nyt+'HomePage.xml']},
  {name:'ABC News',link:'https://abcnews.go.com/',urls:['https://feeds.abcnews.com/abcnews/topstories']},
]
const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '}
const decode=s=>s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi,(m,h,d,n)=>h||d?String.fromCodePoint(Math.min(0x10ffff,parseInt(h||d,h?16:10))):named[n]??m)
const field=(item,tag)=>{const m=new RegExp('<'+tag+'(?:\\s[^>]*)?>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</'+tag+'>').exec(item);return m?decode(m[1]).replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim():''}
export function readFeed(xml,now=Date.now()){
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].map(([item])=>({title:field(item,'title'),at:Date.parse(field(item,'pubDate'))||0}))
    // Videos and streams make no sense on a ticker, and old news is not news.
    .filter(o=>o.title.length>12&&o.title.length<150&&!/^(watch|live|video|listen)\b\s*:/i.test(o.title)&&o.at>now-2.5*864e5&&o.at<now+36e5)
}
export class Headlines{
  constructor(request=politeFetch){this.request=request;this.list=[];this.source=null;this.next=0;this.busy=false}
  // Fresh headlines every ten minutes while the player is near a ticker.
  async refresh(now=Date.now()){
    // Quiet mode pauses it: the ticker keeps what it has.
    if(this.paused||this.busy||now<this.next||globalThis.navigator?.onLine===false)return false
    this.busy=true;this.next=now+18e4
    try{
      for(const feed of feeds){
        const got=await Promise.allSettled(feed.urls.map(async url=>{
          const r=await this.request(url,{signal:AbortSignal.timeout(12000)})
          if(!r.ok)throw Error('news '+r.status)
          return readFeed(await r.text(),now)
        })),lists=got.filter(r=>r.status==='fulfilled').map(r=>r.value),seen=new Set(),out=[]
        // City news and top stories take turns.
        for(let i=0;i<20;i++)for(const l of lists)if(l[i]&&!seen.has(l[i].title)){seen.add(l[i].title);out.push(l[i].title)}
        if(out.length<4)continue
        this.list=out;this.source=feed;this.at=now;this.next=now+6e5
        return true
      }
      // Rather no headlines than yesterday's.
      if(now-(this.at||0)>108e5){this.list=[];this.source=null}
      return false
    }finally{this.busy=false}
  }
}
