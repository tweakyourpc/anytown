import bundled from '../docs/community.json' with {type:'json'}
import {politeFetch} from './polite.js'
import {lightsDay} from './season.js'

export const REPO='tweakyourpc/anytown'
export const repoLink='https://github.com/'+REPO
export const suggestLink=repoLink+'/issues/new?template=suggest-a-product.yml'
export const LIGHTS='anytown-lights', STOP='sculta-stop'
export const TIERS=[
  {tier:'Silver',key:'silver-marigold',name:'Silver Marigold',color:'#c3c7cb'},
  {tier:'Gold',key:'gold-marigold',name:'Gold Marigold',color:'#e3b23c'},
  {tier:'Platinum',key:'platinum-marigold',name:'Platinum Marigold',color:'#e9e6df'}
]
const shipped=['holiday-inflatables',...TIERS.map(t=>t.key)]
const experiments=[LIGHTS,STOP]
const known=new Set([...shipped,...experiments])

// Availability is public policy plus local session state. Feedback is never
// consulted. There is deliberately no subtractive operation for releases.
export class Features{
  constructor(){
    this.permanent=new Set(shipped)
    this.demos=new Map()
    this.developer=false
  }
  release(keys){
    for(const key of keys)if(known.has(key)){
      this.permanent.add(key)
      this.demos.delete(key)
    }
  }
  available(key,day){
    return known.has(key)&&(this.permanent.has(key)||this.developer||
      key===LIGHTS&&lightsDay(day)||this.demos.has(key))
  }
  start(key,day){
    if(!experiments.includes(key))return
    if(this.permanent.has(key)||this.developer||key===LIGHTS&&lightsDay(day))this.demos.delete(key)
    else this.demos.set(key,300)
  }
  advance(seconds,day,paused,hidden){
    if(paused||hidden||!Number.isFinite(seconds)||seconds<0)return
    for(const [key,left] of this.demos){
      if(left<=seconds||key===LIGHTS&&lightsDay(day))this.demos.delete(key)
      else this.demos.set(key,left-seconds)
    }
  }
}
export const features=new Features()
export const unlocked=key=>features.available(key)

const KEY='anytown-community-v1'
export const cacheInterval=6*3600000
const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)
const validText=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max&&!/[<>\u0000-\u001f]/.test(value)
const validKeys=keys=>Array.isArray(keys)&&keys.length<=known.size&&keys.every(k=>known.has(k))&&new Set(keys).size===keys.length

export function validSnapshot(s,skus){
  return record(s)&&s.version===1&&Number.isSafeInteger(s.revision)&&s.revision>=1&&
    validKeys(s.releases)&&Array.isArray(s.announcements)&&s.announcements.length<=8&&
    s.announcements.every(a=>record(a)&&validText(a.title,36)&&validText(a.text,108))&&
    record(s.feedback)&&Object.entries(s.feedback).every(([id,v])=>skus.has(id)&&record(v)&&
      Number.isSafeInteger(v.issue)&&v.issue>0&&
      (v.votes===undefined||Number.isSafeInteger(v.votes)&&v.votes>=0)&&
      (v.pr===undefined||Number.isSafeInteger(v.pr)&&v.pr>0)&&
      (v.contributor===undefined||typeof v.contributor==='string'&&/^[a-z0-9][a-z0-9-]{0,38}$/i.test(v.contributor)))
}

export function communityURL(href){
  const base=new URL(href)
  if(!['http:','https:'].includes(base.protocol))return
  if(base.pathname.endsWith('/anytown'))base.pathname+='/'
  return new URL('community.json',base).href
}

export class Bulletin{
  constructor(access){
    this.access=access
    this.source='Bundled'
    this.snapshot=bundled
    this.at=0
  }
  load(catalog,storage,now=Date.now()){
    this.skus=new Set(catalog.map(c=>c.sku))
    if(!validSnapshot(bundled,this.skus))throw Error('Invalid bundled community snapshot')
    this.access.release(bundled.releases)
    try{
      this.storage=storage??globalThis.localStorage
      const cached=JSON.parse(this.storage?.getItem(KEY)||'null')
      if(!cached||!validSnapshot(cached.snapshot,this.skus))return
      if(validKeys(cached.releases))this.access.release(cached.releases)
      this.access.release(cached.snapshot.releases)
      if(cached.snapshot.revision>=bundled.revision&&Number.isSafeInteger(cached.at)&&cached.at>0&&cached.at<=now){
        this.snapshot=cached.snapshot
        this.at=cached.at
        this.source='Cached'
      }
    }catch{ /* Offline files and private tabs can deny storage. */ }
  }
  get label(){
    const date=this.at?' · '+new Date(this.at).toLocaleDateString():''
    return this.source+date+(this.failed?' · Update unavailable':'')
  }
  async refresh(href,now=Date.now(),request=politeFetch){
    const url=communityURL(href)
    if(!url||this.pending||now<this.retry||this.at&&now>=this.at&&now-this.at<cacheInterval)return false
    this.pending=true
    try{
      const res=await request(url,{signal:AbortSignal.timeout(6500),redirect:'error',referrerPolicy:'no-referrer',cache:'no-cache'})
      if(!res.ok||Number(res.headers.get('content-length'))>32768)throw Error()
      const text=await res.text()
      if(text.length>32768)throw Error()
      const next=JSON.parse(text)
      if(!validSnapshot(next,this.skus)||next.revision<this.snapshot.revision)throw Error()
      this.access.release(next.releases)
      this.snapshot=next
      this.source='Current';this.at=now;this.failed=false
      try{
        const releases=[...this.access.permanent]
        this.storage?.setItem(KEY,JSON.stringify({snapshot:next,at:now,releases}))
      }catch{ /* The verified copy remains usable in memory. */ }
      return true
    }catch{
      if(this.at)this.source='Cached'
      this.failed=true
      this.retry=now+900000
      return false
    }finally{this.pending=false}
  }
}
export const community=new Bulletin(features)
export const votesFor=sku=>community.snapshot.feedback[sku]?.votes??null
export function issueLink(sku){
  const issue=community.snapshot.feedback[sku]?.issue
  return repoLink+'/issues'+(issue?'/'+issue:'?q='+encodeURIComponent(sku))
}

export function workshopLink(params,catalog){
  const item=catalog.find(p=>p.sku===params.get('sku'))
  if(item)return {sku:item.sku}
  if(params.get('event')===LIGHTS)return {event:LIGHTS}
  if(params.get('preview')==='holiday-inflatables')return {preview:'holiday-inflatables'}
  if(params.get('workshop')==='1')return {workshop:'1'}
}

export function shareURL(item){
  // Never copy saved places, hostnames, local filenames or other query fields.
  const url=new URL('https://tweakyourpc.github.io/anytown/')
  url.searchParams.set('sku',item.sku)
  return url.href
}
