import {voiceSettings} from './sound.js'

// Filler commentary for the Mall Trolley: played between pack cues so the
// ride never falls silent, and withheld near the Wall (quiet zone).
export const FILLER=[
  "This is the National Mall, laid out in Pierre L'Enfant's 1791 plan for the new capital. These open grounds between the Capitol and the Potomac have been America's front yard for over two centuries.",
  "In 1901 the McMillan Plan reshaped the Mall into the formal landscape you see today, clearing away clutter and aligning the memorials along one grand axis.",
  "The American elms lining the Mall were planted in the 1930s. Their high canopy shades the gravel walks, and the elms are lovingly treated against Dutch elm disease.",
  "Look closely at the Washington Monument and you can spot a slight colour change about a third of the way up. Construction paused for the Civil War, and the new marble came from a different quarry.",
  "For over a century this ground is where Americans gather to be heard. In August 1963, a quarter of a million people filled the Mall for the March on Washington, listening to Dr King from these very steps.",
  "Along the Mall stands the Smithsonian museums row, most of them free and all of them worth an afternoon of their own. The Castle, in red sandstone, is the oldest of them all.",
  "To your right are Constitution Gardens, a quieter park created in the 1970s around a small lake. The Vietnam Veterans Memorial lies in these gardens, ahead on the left.",
  "The Lincoln Memorial has 87 steps from the plaza to the statue chamber. Inside, look for the second inaugural address on the north wall and the Gettysburg Address on the south.",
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
    if(!audio.enabled||!audio.voice||!audio.levels.voice||!synth||synth.speaking||synth.pending)return
    try{
      const voices=synth.getVoices(),local=voices.filter(v=>v.localService)
      const settings=voiceSettings('Guide',voices,audio.tuning?.Guide||1)
      const voice=local.find(v=>v.lang===lang)||local.find(v=>v.lang.split('-')[0]===lang.split('-')[0])||settings.voice
      if(!voice)return
      const u=new this.utterance(text[lang])
      this.voice=u
      u.voice=voice
      u.lang=voice.lang
      u.volume=audio.levels.voice
      if(voice===settings.voice){u.pitch=settings.pitch;u.rate=settings.rate}
      u.onstart=()=>{if(this.voice===u)audio.duck(true)}
      u.onend=u.onerror=()=>{
        if(this.voice!==u)return
        this.voice=null
        clearTimeout(this.timer)
        audio.duck(false)
      }
      this.timer=setTimeout(()=>this.hush(),35000)
      synth.speak(u)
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
      if(distance(this.active)>this.active.radius+8||time>this.until&&!this.voice)this.stop()
      return
    }
    if(time<this.next)return
    this.next=time+.2
    let first=Infinity
    if(ordered)for(const p of this.packs)if(p.order&&!this.seen.has(p.id))first=Math.min(first,p.order)
    const cue=this.packs.find(p=>!this.seen.has(p.id)&&(!ordered||p.order===first)&&
      (!p.mode||p.mode===mode||mode==='trolley'&&p.mode==='walk')&&distance(p)<=p.radius&&
      (p.direction===undefined||Math.cos(yaw-p.direction*Math.PI/180)>.707))
    if(!cue){
      // Filler commentary between stops aboard the trolley, silent near the Wall.
      if(mode==='trolley'&&this.filler?.length&&
        (!this.quiet||Math.hypot(x-this.quiet.x,z-this.quiet.z)>280)){
        const f=this.filler[this.fillerIdx%this.filler.length];this.fillerIdx++
        this.active={id:'filler',text:{en:f},radius:1e9}
        this.until=time+30
        this.next=time+26
        this.replay()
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
