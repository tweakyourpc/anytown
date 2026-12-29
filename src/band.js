import {table,data} from './samples.js'

// The players. score.js says which note, when and how loud; this file turns it into sound.
// Each instrument is a handful of short recorded notes. The nearest one is played a little
// faster or slower for the keys in between.
const steps=Array.from({length:89},(_,i)=>Math.min(32767,Math.floor(7*1.1**i+.5))),move=[-1,-1,-1,-1,2,4,6,8]
let bytes

// Four bits per sample: each says how far it is to the next one.
export function unpack(first,length){
  bytes??=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  const out=new Float32Array(length)
  let guess=0,at=0
  for(let i=0;i<length;i++){
    const code=bytes[first+(i>>1)]>>(i&1)*4&15,q=code&7,d=Math.floor((2*q+1)*steps[at]/8)
    guess=Math.max(-32768,Math.min(32767,code&8?guess-d:guess+d))
    at=Math.max(0,Math.min(88,at+move[q]))
    out[i]=guess/32768
  }
  return out
}
const nearest=(name,midi)=>table[name].reduce((a,b)=>Math.abs(b[0]-midi)<Math.abs(a[0]-midi)?b:a)

export class Band{
  constructor(ctx){this.a=ctx;this.kept=new Map()}
  buffer(name,note){
    const id=name+note[0]
    let b=this.kept.get(id)
    if(!b){
      const [,rate,first,length]=note
      b=this.a.createBuffer(1,length,rate)
      b.getChannelData(0).set(unpack(first,length))
      this.kept.set(id,b)
    }
    return b
  }
  // One note. `length` 0 lets it ring out. Held instruments go round their loop until it is over.
  note(name,midi,t,{length=0,vol=.3,pan=0,attack=0,release=.06,cents=0}={}){
    const {a}=this,n=nearest(name,midi),[root,rate,,,loop]=n,s=a.createBufferSource(),g=a.createGain(),p=a.createStereoPanner()
    s.buffer=this.buffer(name,n)
    if(root)s.playbackRate.value=2**((midi-root+cents/100)/12)
    if(loop){s.loop=true;s.loopStart=loop/rate;s.loopEnd=s.buffer.duration;length||=1}
    p.pan.value=pan
    s.connect(g);g.connect(p);s.start(t)
    if(attack){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+attack)}
    else g.gain.setValueAtTime(vol,t)
    if(length){g.gain.setTargetAtTime(0,t+Math.max(attack,length),release);s.stop(t+Math.max(attack,length)+release*7)}
    return p
  }
}
