import {clamp} from './math.js'

// New Year's Eve, made from filtered noise and plain tones like every other
// sound here: shells, a crowd, ten shouted seconds and Auld Lang Syne.
// The tune is traditional. Notes are [midi, beats].
const song=[[60,1],[65,1.5],[65,.5],[65,1],[69,1],[67,1.5],[65,.5],[67,1],[69,1],[65,1.5],[65,.5],[69,1],[72,1],[74,3],
  [74,1],[72,1.5],[69,.5],[69,1],[65,1],[67,1.5],[65,.5],[67,1],[69,1],[65,1.5],[62,.5],[62,1],[60,1],[65,3]]
export class PartySound{
  constructor(sound){this.sound=sound}
  ready(){
    const {ctx:a,enabled,ambGain}=this.sound
    if(!enabled||!a)return null
    if(!this.noise){
      this.noise=a.createBuffer(1,a.sampleRate*4,a.sampleRate)
      const d=this.noise.getChannelData(0);let k=0
      for(let i=0;i<d.length;i++){k=k*.6+(Math.random()*2-1)*.4;d[i]=k}
      // Many voices: two vowel-like bands over one loop, always slightly moving.
      this.roar=a.createGain();this.roar.gain.value=0;this.roar.connect(ambGain)
      const s=a.createBufferSource();s.buffer=this.noise;s.loop=true
      for(const [f,q,g] of [[560,1.1,1],[1180,1.5,.62],[2500,1,.16]]){const b=a.createBiquadFilter(),v=a.createGain();b.type='bandpass';b.frequency.value=f;b.Q.value=q;v.gain.value=g;s.connect(b);b.connect(v);v.connect(this.roar)}
      s.start()
    }
    return a
  }
  burst(at,len,from,to,vol,type='lowpass'){
    const a=this.sound.ctx,s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain()
    s.buffer=this.noise;f.type=type;f.frequency.setValueAtTime(from,at);f.frequency.exponentialRampToValueAtTime(to,at+len)
    g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(vol,at+.012);g.gain.exponentialRampToValueAtTime(.0005,at+len)
    s.connect(f);f.connect(g);g.connect(this.sound.ambGain);s.start(at,Math.random()*2);s.stop(at+len+.05)
  }
  boom(vol,delay=0,crackle=false){
    const a=this.ready();if(!a||vol<.03)return
    const t=a.currentTime+delay
    this.burst(t,1.5,900,60,vol*1.5);this.burst(t+.28,1.7,320,50,vol*.55)
    if(crackle)for(let i=0;i<16;i++)this.burst(t+.8+Math.random()*1.3,.05,4200,1800,vol*.3,'highpass')
  }
  // Every part of the channel cracks at once, but its sound arrives one after the other. That is the rumble.
  thunder(list,delay=0,force=1){
    const a=this.ready();if(!a||!list.length)return
    const t=a.currentTime+delay,[near]=list
    if(force>=1&&near.high>1600)for(let i=0;i<5;i++)this.burst(t+near.delay+i*.035+Math.random()*.03,.09,7000,1500,near.vol*(.9-i*.13),'highpass')
    for(const {delay:d,vol,high,long} of list)this.burst(t+d+Math.random()*.09,long,high,42,vol*1.5*force)
    // The echo that rolls on after the last piece.
    const last=list.at(-1);this.burst(t+last.delay+.2,4+last.long,120,38,last.vol*1.6*force)
  }
  // Everyone counting: one swell on the beat, higher for the last three.
  shout(n){
    const a=this.ready();if(!a)return
    const t=a.currentTime,g=a.createGain(),f=a.createBiquadFilter()
    f.type='bandpass';f.frequency.value=n<4?980:820;f.Q.value=.7;f.connect(g);g.connect(this.sound.ambGain)
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.2,t+.05);g.gain.setValueAtTime(.2,t+.28);g.gain.linearRampToValueAtTime(0,t+.55)
    for(let i=0;i<9;i++){const o=a.createOscillator(),p=(i%3?205:122)*(.9+i*.026)*(n<4?1.1:1);o.type='sawtooth';o.frequency.setValueAtTime(p*1.08,t);o.frequency.linearRampToValueAtTime(p*.9,t+.5);o.connect(f);o.start(t+Math.random()*.03);o.stop(t+.6)}
  }
  sing(){
    const a=this.ready();if(!a)return
    let t=a.currentTime+4.5
    for(const [key,beats] of song){
      const len=beats*.62
      for(const [shift,vol,wave] of [[0,.075,'triangle'],[-12,.05,'sine'],[.06,.03,'sawtooth']]){
        const o=a.createOscillator(),g=a.createGain();o.type=wave;o.frequency.value=440*2**((key+shift-69)/12)
        g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.05);g.gain.setValueAtTime(vol,t+len*.7);g.gain.linearRampToValueAtTime(0,t+len*1.05)
        o.connect(g);g.connect(this.sound.ambGain);o.start(t);o.stop(t+len*1.1)
      }
      t+=len
    }
  }
  // `crowd` is how loud everyone is, from 0 to 1, where the player stands.
  update({left,since},crowd){
    if(crowd<=0&&!this.roar)return
    const a=this.ready();if(!a)return
    this.roar.gain.setTargetAtTime(clamp(crowd)*.55,a.currentTime,.35)
    const n=Math.ceil(left)
    if(crowd>0&&n<=10&&n!==this.said)this.shout(n)
    this.said=n
    if(crowd>0&&since<2&&!this.sung){this.sung=true;this.sing()}
    if(since>60)this.sung=false
  }
}
