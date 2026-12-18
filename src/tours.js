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
    this.load([])
  }
  load(packs){
    this.stop()
    this.packs=packs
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
      const local=synth.getVoices().filter(v=>v.localService)
      const voice=local.find(v=>v.lang===lang)||local.find(v=>v.lang.split('-')[0]===lang.split('-')[0])
      if(!voice)return
      const u=new this.utterance(text[lang])
      this.voice=u
      u.voice=voice
      u.lang=voice.lang
      u.volume=audio.levels.voice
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
      (!p.mode||p.mode===mode)&&distance(p)<=p.radius&&
      (p.direction===undefined||Math.cos(yaw-p.direction*Math.PI/180)>.707))
    if(!cue)return
    this.active=cue
    this.seen.add(cue.id)
    this.until=time+20
    this.next=time+12
    this.replay()
  }
}
