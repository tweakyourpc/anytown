import {voiceSettings} from './sound.js'

// Filler commentary for the Mall Trolley: played between pack cues so the
// ride never falls silent, and withheld near the Wall (quiet zone). Entries
// may carry a tag ('homes' | 'xmas') and only play in matching context
// (guide.scene, set by the caller).
export const FILLER=[
  {clip:'chat1',text:"Morning, folks, welcome aboard! Where is everybody from today? Shout it out — bonus points if you travelled further than the last group, and yes, we do keep score."},
  {clip:'chat2',text:"I see somebody taking notes back there. Don't worry, there will not be a quiz. We had a quiz once. It went badly."},
  {clip:'chat3',text:"Wave at the Monument as we pass. 169 metres of it. It waves back on clear days, mostly with its shadow."},
  {clip:'chat4',text:"This is the only traffic jam in Washington that isn't political. Everybody just look natural and enjoy the view."},
  {clip:'chat5',text:"If your ears pop on this trolley, you're sitting too close to the driver. That's not altitude, that's my voice."},
  "This is the National Mall, laid out in L'Enfant's 1791 plan — America's front yard: two miles of lawn, museums and arguments, all unsupervised.",
  "Constitution Avenue up ahead is lined with federal buildings, including the National Archives — the Declaration, the Constitution and the Bill of Rights live in there, when they're not out on tour themselves.",
  "The elms along here were planted in the thirties and they fight Dutch elm disease like it's a second job. So far the trees are winning.",
  {near:'obelisk',text:"See the colour change a third of the way up the Monument? Construction paused for the Civil War, and the new marble came from a different quarry. Even obelisks have seams."},
  "For over a century this ground is where Americans gather to be heard. In August 1963 a quarter of a million people filled this Mall for the March on Washington, listening to Dr King from the Lincoln steps.",
  "Along the Mall stands the Smithsonian row — natural history, air and space, American history — most of them free, and every one worth an afternoon.",
  {near:'lincoln-memorial',text:"The Lincoln Memorial has 87 steps from the plaza to the statue chamber. Inside, look for the Second Inaugural on the north wall and the Gettysburg Address on the south."},
  "That obelisk ahead is 555 feet tall with 896 steps inside, though there's an elevator — nobody has to earn the view. It was the tallest structure in the world when it was capped in 1884.",
  "Constitution Avenue up ahead is lined with federal buildings in the neoclassical style. The National Archives over there keeps the Declaration of Independence and the Constitution itself.",
  "The Reflecting Pool holds about six and three-quarter million gallons of water and was dug by hand and horse-drawn scoops between 1914 and 1920. It only looks effortless.",
  "The Lincoln Memorial's hall is ringed by 36 Doric columns, one for each state of 1922, with 48 state names carved around the frieze. The statue itself is 19 feet of Georgia marble.",
  {near:'wwii-memorial',text:"The World War II Memorial has 56 pillars, one for each state and territory of 1944, around a fountain pool. It opened in 2004 — sixty years after D-Day."},
  {near:'lincoln-memorial',text:"Just north of here is the Korean War Veterans Memorial: 19 stainless-steel soldiers on patrol through a field of juniper. A quiet place, worth the short walk after we pass."},
  {near:'capitol',text:"That dome is 288 feet of cast iron painted to look like stone, topped by the Statue of Freedom, 19 and a half feet of bronze. Congress still argues under it most days."},
  "Ahead on your right is the Smithsonian Castle in red sandstone, the oldest of the Mall museums. Nine museums and the National Zoo, most of them free.",
  {tag:'homes',text:"Those houses slipping by are real Washington now. A nice little row house around here will set you back about a million dollars. The lawn in front of it? Priceless. Literally — you cannot buy the Mall."},
  {tag:'homes',text:"See those homes? In this city a parking space costs more than some of the houses I grew up near. My advice: marry well, or inherit a rowhouse."},
  {tag:'xmas',text:"Somebody has been busy — look at those decorations. I rate every porch we pass, and yes, the inflatable Santa on the corner is currently winning by a landslide."},
  {tag:'xmas',text:"Christmas in the city! Half the houses we pass are in a friendly arms race of lights. My money is on the corner place with the tree on the roof."},
  {tag:'traffic',text:"Nice turn signal there, friend. Truly a rare antique in this city. Round of applause, please."},
  {tag:'traffic',text:"I love our fellow motorists. Fearless. Half of them haven't found the blinker since the Eisenhower administration."},
  {tag:'traffic',text:"Somebody's driving that car like they owe it money. Easy, friend, the monument isn't going anywhere."},
  {tag:'speed',text:"Who wants me to drive a little faster? ...Anybody? Going once. Hold on to your hats, folks."},
  {tag:'road',templates:[
    "We're heading {dir} down {road} now — nowhere prettier to be stuck in traffic, honestly.",
    "Next up on {road} — keep those cameras ready, folks. {dir} is definitely the scenic direction today.",
    "Rolling {dir} along {road}. If anybody sees a famous landmark coming, shout — I can't turn my head and drive at the same time.",
  ]},
  {tag:'news',make:n=>{
    if(!n)return null
    if(n.headline)return `Hot off the press, folks: ${n.headline} That's the news as of today — the trolley remains blissfully above it all.`
    if(n.event)return `On this date in history: ${n.event} Remember that next time somebody says nothing ever happens in Washington.`
    if(n.featured)return `The papers are full of ${n.featured} today. I'll spare you the details — you're on holiday.`
    return null
  }},
  {near:'lincoln-memorial',text:"And there it is, folks, the Lincoln Memorial — 36 columns, 87 steps, and one very thoughtful gentleman in Georgia marble. We'll stop right here; have a look inside if you like."},
  {near:'wwii-memorial',text:"The World War II Memorial is {side} — 56 granite pillars for the states and territories, around the Rainbow Pool. It opened in 2004, sixty years after the landings it honours."},
  {near:'obelisk',text:"The Washington Monument, folks — 555 feet of marble obelisk, the tallest masonry structure on Earth when it was capped in 1884."},
  {near:'smithsonian',text:"The Smithsonian station — if you're staying in Washington, this is your stop for the museums, security and lunch permitting."},
  {near:'vietnam-wall',text:"The Vietnam Veterans Memorial is just through the trees here. The guide will fall quiet for a bit — some stops are for looking, not talking."},
  {tag:'weather',lines:{
    clear:"Beautiful day for a trolley ride — the kind of Washington day that makes you forgive the traffic. Nearly.",
    rain:"Rainy day rules: slow down, look twice, and if you're on foot, congratulations on the free shower from that passing cab.",
    snow:"Snow day! Watch the driver ahead reconsider every life choice that led to being in a hurry today.",
    fog:"Foggy morning — Washington's favourite filter. Everything looks mysterious, including the traffic.",
    ice:"Icy roads today, folks, so we're taking it gentle. The trolley is many things, but a figure-skating act is not one of them.",
    wind:"Wind is up today. Hold on to your hats, and if a federal building gets blown over, I'll try to drive around it.",
    default:"Whatever the sky is doing today, this trolley has seen worse. Usually it's doing it back.",
  }},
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
    let first=Infinity
    if(ordered)for(const p of this.packs)if(p.order&&!this.seen.has(p.id))first=Math.min(first,p.order)
    const cue=this.packs.find(p=>!this.seen.has(p.id)&&(!ordered||p.order===first)&&
      (!p.mode||p.mode===mode||mode==='trolley'&&p.mode==='walk')&&
      distance(p)<=(mode==='trolley'?Math.max(p.radius,90):p.radius)&&
      (p.direction===undefined||Math.cos(yaw-p.direction*Math.PI/180)>.707))
    if(!cue){
      // Filler commentary between stops, silent near the Wall. Contextual
      // lines (decorations, homes, traffic) also play on foot or by car.
      if(this.filler?.length&&this.scene?.moving!==false&&(!this.quiet||Math.hypot(x-this.quiet.x,z-this.quiet.z)>280)){
        const contextual=f=>typeof f!=='string'&&f.tag&&['xmas','homes','traffic'].includes(f.tag)
        const pool=this.filler.filter(f=>{
          if(typeof f==='string'||!f.tag)return mode==='trolley'
          if(f.near)return mode==='trolley'&&this.scene?.nearId===f.near
          // Contextual lines play aboard the trolley only, never on foot or
          // in a private car (no guide chatter outside the tour).
          if(contextual(f))return mode==='trolley'&&(f.tag==='xmas'?this.scene?.christmas:f.tag==='homes'?this.scene?.houses:this.scene?.traffic)
          if(mode!=='trolley')return false
          return f.tag==='weather'||f.tag==='speed'||(f.tag==='road'&&this.scene?.road)||
            (f.tag==='news'&&this.scene?.news&&(this.scene.news.headline||this.scene.news.event||this.scene.news.featured))
        })
        // Landmark lines for wherever the trolley actually is take every
        // third filler slot; small talk fills the rest.
        const nearPool=pool.filter(f=>typeof f!=='string'&&f.near)
        const usePool=nearPool.length&&this.fillerIdx%3===0?nearPool:pool.filter(f=>!(typeof f!=='string'&&f.near))
        for(let tries=0;tries<usePool.length;tries++){
          const f=usePool[this.fillerIdx%usePool.length];this.fillerIdx++
          const e=typeof f==='string'?{text:f}:f
          let line=null
          if(e.make)line=e.make(this.scene?.news)
          else if(e.lines)line=e.lines[this.scene?.weather]||e.lines.default
          else if(e.templates)line=e.templates[this.fillerIdx%e.templates.length]
            .replace('{road}',this.scene?.road||'this road').replace('{dir}',this.scene?.direction||'along')
          else line=e.text
          if(line&&line.includes('{side}')){
            const pack=this.packs.find(p=>p.id===e.near)
            let side='ahead'
            if(pack){
              const b=Math.atan2(pack.x-x,pack.z-z)
              const d=((b-yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
              side=Math.abs(d)<.6?'straight ahead':Math.abs(d)>2.4?'behind you':d>0?'on your left':'on your right'
            }
            line=line.replace('{side}',side)
          }
          if(!line)continue
          this.active={id:'filler',text:{en:line},clipData:e.clipData||null,radius:1e9}
          this.until=time+30
          this.next=time+26
          this.onFiller?.(e.tag)
          this.replay()
          break
        }
      }
      return
    }
    this.active=cue
    this.seen.add(cue.id)
    this.until=time+20
    this.next=time+12
    this.replay()
  }
}
