import {voiceSettings} from './sound.js'
import {estimateSeconds,sideWord} from './tour-route.js'

const contextualTag=f=>typeof f!=='string'&&f.tag&&['xmas','homes','traffic'].includes(f.tag)

// Filler commentary for the Mall Trolley: played between pack cues so the
// ride never falls silent, and withheld near the Wall (quiet zone). Entries
// may carry a tag ('homes' | 'xmas') and only play in matching context
// (guide.scene, set by the caller).
export const FILLER=[
  // Between-cue commentary is computed from the live scene (next stop,
  // nearest landmark, road, direction — set in src/main.js), so the driver
  // talks about what is actually around the trolley. Place-specific timed
  // lines live on the itinerary in src/main.js.
  {tag:'scene',make:s=>s?.nextStop?`Next stop is the ${s.nextStop.name}, about ${Math.max(10,Math.round(s.nextStop.dist/10)*10)} metres ahead.`:null},
  {tag:'scene',make:s=>{const l=s?.landmark;return l?`The ${l.name} is ${l.side}, about ${Math.max(10,Math.round(l.dist/10)*10)} metres away.`:null}},
  {tag:'scene',make:s=>{const l=s?.passed;return l?`That was the ${l.name} — it is ${l.side} now as we leave it behind.`:null}},
  {tag:'road',templates:[
    "We're heading {dir} on {road} now.",
    "Rolling {dir} along {road} toward the next stop.",
  ]},
  {tag:'weather',lines:{
    clear:"Clear skies over the capital today — good light for photographs.",
    rain:"Rain today, so the roads are wet and we're taking extra care.",
    snow:"Snow on the ground today — the Mall looks quiet in white.",
    fog:"Fog today — landmarks are appearing out of it one by one.",
    ice:"Icy patches today, so we're keeping the speed gentle.",
    wind:"It's windy today — hold on to hats and loose paper.",
    default:"We'll keep rolling whatever the sky is doing.",
  }},
  {tag:'news',make:n=>{
    if(!n)return null
    if(n.headline)return `From today's news: ${n.headline}`
    if(n.event)return `On this date in history: ${n.event}`
    return null
  }},
  {tag:'xmas',text:"Homes along this stretch are dressed for the season — keep an eye out for the best-lit porch."},
  {tag:'homes',text:"We're passing through a residential stretch now — row houses like these are typical Washington."},
  {tag:'traffic',text:"There's traffic around us here; we're keeping to the tour pace."},
  "Keep your cameras ready — the next landmark is coming up on the route.",
]

// The city owns the data. The district owns and evicts the resulting batches.
export function installTours(world,packs){
  for(const {x,z,visual} of packs)if(visual){
    world.props.push({type:'attraction',x,z,yaw:visual.yaw*Math.PI/180,visual})
  }
  return packs.filter(p=>p.text).sort((a,b)=>(b.priority||0)-(a.priority||0))
}

export class Guide {
  constructor(audio,caption,synth,utterance,language){
    Object.assign(this,{audio,caption,synth,utterance,language})
    this.seen=new Set()
    // Voices often arrive asynchronously; retry speech once they land so a
    // cue that starts silent (trolley boarding) still gets read aloud.
    synth?.addEventListener?.('voiceschanged',()=>{if(this.active&&!this.voice)this.replay()})
    this.load([])
  }
  load(packs,filler=FILLER,quiet=null){
    this.stop()
    this.now=0;this.pos={x:0,z:0,yaw:0}
    this.packs=packs
    this.filler=filler
    this.quiet=quiet
    this.fillerIdx=0
    this.next=0
  }
  hush(){
    if(this.voice?.stop){try{this.voice.stop()}catch{}}
    if(!this.voice)return
    this.voice=null
    clearTimeout(this.timer)
    this.audio.duck(false)
    this.synth.cancel()
  }
  stop(){
    this.hush()
    this.active=null
    this.caption('')
  }
  // Play a distance-timed trolley cue now (src/simulation.js fires these
  // when the route schedule says so). Pre-empts filler. {side} in the text
  // is resolved against the trolley's actual heading and the stop point.
  playCue(entry){
    if(!entry?.text)return
    let text=entry.text
    if(text.includes('{side}')&&Number.isFinite(entry.x))text=text.replaceAll('{side}',sideWord(this.pos,entry))
    if(text.includes('{road}'))text=text.replaceAll('{road}',this.scene?.road||'this road')
    if(text.includes('{dir}'))text=text.replaceAll('{dir}',this.scene?.direction||'along')
    this.hush()
    // Claim trolley mode now: the boarding frame fires the first cue from
    // the simulator before Guide.update sees the mode change, and that
    // change would otherwise stop the cue it just started.
    this.mode='trolley'
    this.active={id:'cue:'+entry.id,text:{en:text},radius:1e9}
    if(entry.packId)this.seen.add(entry.packId)
    const est=estimateSeconds(text)
    this.until=this.now+est+6
    this.next=this.now+est+2
    this.replay()
  }
  resetTour(ids=[]){
    for(const id of ids)this.seen.delete(id)
  }
  replay(){
    this.hush()
    if(!this.active)return
    const {text}=this.active
    const lang=[this.language,this.language.split('-')[0],'en'].find(k=>text[k])
    this.caption(text[lang])
    const {audio,synth}=this
    if(!audio.enabled||!audio.voice||!audio.levels.voice)return
    const clipData=this.active.clipData||this.active.audio
    if(clipData&&audio.ctx&&audio.pa){
      const bytes=Uint8Array.from(atob(clipData),c=>c.charCodeAt(0))
      this.clipCache??=new Map()
      let pending=this.clipCache.get(clipData)
      if(!pending){pending=audio.ctx.decodeAudioData(bytes.buffer.slice(0));this.clipCache.set(clipData,pending)}
      pending.then(buffer=>{
        if(!this.active||(this.active.clipData||this.active.audio)!==clipData)return
        const src=audio.pa(buffer);if(!src)return
        this.voice=src;audio.duck(true)
        src.onended=()=>{if(this.voice===src){this.voice=null;audio.duck(false)}}
      }).catch(()=>{})
      return
    }
    if(!synth||synth.speaking||synth.pending)return
    try{
      const voices=synth.getVoices(),local=voices.filter(v=>v.localService)
      const persona=this.mode==='trolley'?'TrolleyDriver':'Guide'
      const settings=voiceSettings(persona,voices,audio.tuning?.[persona]||1)
      const us=voices.filter(v=>/^en[-_]US/i.test(v.lang))
      const voice=us.find(v=>/natural|premium|enhanced|google|online/i.test(v.name))||
        us.find(v=>/rhvoice|alan|bdl|slt/i.test(v.name))||us.find(v=>v.localService)||us[0]||
        local.find(v=>v.lang===lang)||local.find(v=>v.lang.split('-')[0]===lang.split('-')[0])||settings.voice
      if(!voice)return
      // Speak sentence by sentence: some engines (espeak via speech-dispatcher)
      // truncate or drop long utterances, which sounded like cut-off speech.
      const sentences=text[lang].length>180?(text[lang].match(/[^.!?]+[.!?]+["']?\s*|[^.!?]+$/g)||[text[lang]]):[text[lang]]
      const speakNext=i=>{
        if(!this.active||i>=sentences.length)return
        const u=new this.utterance(sentences[i])
        this.voice=u
        u.voice=voice
        u.lang=voice.lang
        u.volume=audio.levels.voice
        if(voice===settings.voice){u.pitch=settings.pitch;u.rate=settings.rate*(persona==='TrolleyDriver'?.94:1)}
        u.onstart=()=>{if(this.voice===u)audio.duck(true)}
        u.onend=u.onerror=()=>{
          if(this.voice!==u)return
          if(i+1<sentences.length)speakNext(i+1)
          else{this.voice=null;clearTimeout(this.timer);audio.duck(false)}
        }
        synth.speak(u)
      }
      this.timer=setTimeout(()=>this.hush(),35000)
      speakNext(0)
    }catch{this.hush()}
  }
  update({x,z,yaw},mode,time,ordered){
    const distance=p=>Math.hypot(x-p.x,z-p.z)
    this.now=time;this.pos={x,z,yaw}
    if(!mode||this.mode!==mode){
      this.mode=mode
      if(this.active)this.stop()
      if(!mode)return
    }
    if(this.active){
      // Aboard the trolley a cue plays to the end of its text even as the
      // trolley drives out of the pack radius; on foot, leaving range stops it.
      if((mode!=='trolley'&&distance(this.active)>this.active.radius+8)||time>this.until&&!this.voice)this.stop()
      return
    }
    if(time<this.next)return
    this.next=time+.2
    // Aboard the trolley, narration is distance-timed by the itinerary
    // (playCue, fired from src/simulation.js) — never proximity. Proximity
    // packs are the on-foot walk tour only.
    let cue=null
    if(mode!=='trolley'){
      let first=Infinity
      if(ordered)for(const p of this.packs)if(p.order&&!this.seen.has(p.id))first=Math.min(first,p.order)
      cue=this.packs.find(p=>!this.seen.has(p.id)&&(!ordered||p.order===first)&&
        (!p.mode||p.mode===mode)&&
        distance(p)<=p.radius&&
        (p.direction===undefined||Math.cos(yaw-p.direction*Math.PI/180)>.707))
    }
    if(!cue){
      // Filler small talk between timed cues, silent near the Wall. A line
      // only starts if it can finish well before the next scheduled cue
      // (scene.nextCueIn, seconds, set by the caller from the itinerary).
      if(this.filler?.length&&this.scene?.moving!==false&&(!this.quiet||Math.hypot(x-this.quiet.x,z-this.quiet.z)>280)){
        const pool=this.filler.filter(f=>{
          if(typeof f==='string'||!f.tag)return mode==='trolley'
          if(contextualTag(f))return mode==='trolley'&&(f.tag==='xmas'?this.scene?.christmas:f.tag==='homes'?this.scene?.houses:this.scene?.traffic)
          if(mode!=='trolley')return false
          return f.tag==='scene'?(this.scene?.nextStop||this.scene?.landmark||this.scene?.passed):f.tag==='weather'||(f.tag==='road'&&this.scene?.road)||
            (f.tag==='news'&&this.scene?.news&&(this.scene.news.headline||this.scene.news.event||this.scene.news.featured))
        })
        const nextCueIn=this.scene?.nextCueIn
        for(let tries=0;tries<pool.length;tries++){
          const f=pool[this.fillerIdx%pool.length];this.fillerIdx++
          const e=typeof f==='string'?{text:f}:f
          let line=null
          if(e.make)line=e.make(f.tag==='scene'?this.scene:this.scene?.news)
          else if(e.lines)line=e.lines[this.scene?.weather]||e.lines.default
          else if(e.templates)line=e.templates[this.fillerIdx%e.templates.length]
            .replace('{road}',this.scene?.road||'this road').replace('{dir}',this.scene?.direction||'along')
          else line=e.text
          if(!line||(line===this.lastFiller&&pool.length>1))continue
          const est=estimateSeconds(line)
          if(mode==='trolley'&&Number.isFinite(nextCueIn)&&est+8>=nextCueIn)continue
          this.lastFiller=line
          this.active={id:'filler',text:{en:line},clipData:e.clipData||null,radius:1e9}
          this.until=time+est+6
          this.next=time+est+5
          this.onFiller?.(e.tag)
          this.replay()
          break
        }
      }
      return
    }
    this.active=cue
    this.seen.add(cue.id)
    const est=estimateSeconds(cue.text.en||'')
    this.until=time+est+8
    this.next=time+est+2
    this.replay()
  }
}
