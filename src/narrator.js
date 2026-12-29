import {clips} from './voice-over.js'

// The voice of the opening. Each clip belongs to a chapter and starts a little way into it.
// The pictures lead: a jump to another chapter takes the voice along.
export class Narrator{
  constructor(sound){this.sound=sound;this.ready=new Map()}
  load(){
    const {ctx}=this.sound
    if(!ctx||this.asked)return
    this.asked=true
    for(const c of clips)ctx.decodeAudioData(Uint8Array.from(atob(c.data),k=>k.charCodeAt(0)).buffer).then(b=>this.ready.set(c,b)).catch(()=>{})
  }
  get speaking(){return !!this.now}
  follow(id,t){
    const {ctx,enabled,voice,master}=this.sound
    if(!enabled||!ctx||voice===false)return this.stop()
    this.load()
    const clip=clips.find(c=>c.chapter===id&&t>=c.at&&t<c.at+c.length),at=clip&&t-clip.at
    if(clip&&clip===this.now&&Math.abs(ctx.currentTime-this.begun-at)<1.2)return
    if(!clip&&!this.now)return
    this.stop()
    const buffer=this.ready.get(clip)
    // Not unpacked yet, or all said. After a pause it goes on from the same word.
    if(!buffer||at>buffer.duration-.2)return
    const s=ctx.createBufferSource(),g=ctx.createGain()
    s.buffer=buffer;s.connect(g);g.connect(master)
    g.gain.setValueAtTime(0,ctx.currentTime);g.gain.linearRampToValueAtTime(2.4*this.sound.levels.voice,ctx.currentTime+.03)
    s.start(0,at)
    Object.assign(this,{now:clip,begun:ctx.currentTime-at,source:s,gain:g})
  }
  stop(){
    if(!this.now)return
    const t=this.sound.ctx.currentTime
    this.gain.gain.cancelScheduledValues(t);this.gain.gain.setTargetAtTime(0,t,.03)
    this.source.stop(t+.2)
    this.now=null
  }
}
