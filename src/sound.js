import {hash,clamp} from './math.js'
import {railCenter} from './metro.js'
import {models} from './vehicles.js'
import {Score,stations} from './score.js'

// Outside a train, use the nearest moving car rather than the station centre.
// A point alongside a stopped train should be quiet again.
export function railSound(t){
  let speed=0,level=0
  if(t)for(const train of t.train?[t.train]:t.trains){
    const x=Math.max(0,Math.abs(train.x-t.x)-29)
    const distance=Math.hypot(x,railCenter(train.side)-t.d)
    const volume=Math.sqrt(train.speed/26)*(t.train?1:.92/(1+distance*.12))
    if(volume>level){speed=train.speed;level=volume}
  }
  return {speed,level}
}
export function voiceSettings(name,voices=[],pitch=1){
  const seed=hash(name)
  const pool=voices.filter(v=>/^en[-_]|^en$/i.test(v.lang))
  const enhanced=pool.filter(v=>/natural|premium|enhanced|google|online/i.test(v.name))
  const cast=enhanced.length>=2?enhanced:pool
  const base=({Marv:.79,June:1.17,Guide:1.06,TrolleyDriver:.9,Computer:1.12})[name]||.82+(seed%37)*.01
  const voice=name==='Computer'
    ? (pool.find(v=>/female|samantha|zira|aria|jenny|serena|fiona|moira|tessa|veena|karen|catherine|alice|amelie/i.test(v.name))||cast[seed%cast.length])
    : cast[seed%cast.length]
  return {voice,pitch:clamp(base*pitch,.55,1.55),rate:name==='Computer'?.96:.89+(seed%16)/100}
}
export class Sound {
  constructor(){
    this.enabled=false;this.voice=true;this.tuning={}
    this.stream=typeof Audio!=='undefined'?new Audio():{paused:true,pause(){}}
    this.levels={voice:.9,ambience:.9,music:.85,radio:1}
  }
  setStatic(amount){
    this.staticAmt=clamp(amount,0,1)
    if(this.ctx&&this.staticGain)this.staticGain.gain.setTargetAtTime(this.staticAmt*.2,this.ctx.currentTime,.18)
  }
  setLevel(name,value){
    this.levels[name]=clamp(value,0,1)
    if(this.ctx&&name==='ambience'&&this.ambGain)this.ambGain.gain.value=this.levels.ambience
    if(this.ctx&&name==='music'&&this.musicGain)this.musicGain.gain.value=this.levels.music
  }
  enable(on){
    if(on&&!this.ctx){
      const a=this.ctx=new AudioContext(),node=this.master=a.createGain()
      node.gain.value=.37;node.connect(a.destination)
      // Shape a short noise loop differently for tires, train wheels and radio.
      const skid=a.createBuffer(1,a.sampleRate*3,a.sampleRate)
      const ch=skid.getChannelData(0)
      let k=0
      for(let i=0;i<ch.length;i++){k=k*.96+Math.random()*.08-.04;ch[i]=k}
      const loop=a.createBufferSource()
      loop.buffer=skid;loop.loop=true
      this.engine=a.createOscillator();this.engine.type='triangle'
      this.ambGain=a.createGain();this.ambGain.gain.value=this.levels.ambience;this.ambGain.connect(node)
      this.musicGain=a.createGain();this.musicGain.gain.value=this.levels.music;this.musicGain.connect(node)
      this.volume=a.createGain();this.engine.connect(this.volume);this.volume.connect(this.ambGain)
      this.volume.gain.value=0;this.engine.start()
      this.chirp=1
      this.score=a.createGain();this.score.gain.value=0;this.score.connect(this.musicGain)
      // The jetpack: the same noise, low and wide.
      const roar=a.createBiquadFilter();roar.type='lowpass';roar.frequency.value=520
      this.jet=a.createGain();this.jet.gain.value=0;loop.connect(roar);roar.connect(this.jet);this.jet.connect(this.ambGain)
      this.siren=a.createOscillator()
      this.alert=a.createGain();this.alert.gain.value=0
      this.siren.connect(this.alert);this.alert.connect(this.ambGain);this.siren.start()
      this.gravel=a.createGain();this.gravel.gain.value=0
      loop.connect(this.gravel);this.gravel.connect(this.ambGain);loop.start()
      this.railFilter=a.createBiquadFilter()
      this.railFilter.type='lowpass'
      this.railGain=a.createGain();this.railGain.gain.value=0
      loop.connect(this.railFilter);this.railFilter.connect(this.railGain);this.railGain.connect(this.ambGain)
      const chips=a.createBuffer(1,a.sampleRate,a.sampleRate),samples=chips.getChannelData(0)
      for(let i=0;i<410;i++){
        const start=Math.floor(Math.random()*(samples.length-320))
        for(let j=0;j<320;j++)samples[start+j]+=(Math.random()-.5)*Math.exp(-j/46)
      }
      this.stones=a.createBufferSource();this.stones.buffer=chips;this.stones.loop=true
      this.crunch=a.createGain();this.crunch.gain.value=0
      this.stones.connect(this.crunch);this.crunch.connect(this.ambGain);this.stones.start()
      // Radio static: a noise bed whose level follows reception fade.
      this.staticGain=a.createGain();this.staticGain.gain.value=0;this.staticGain.connect(this.ambGain)
      const hush=a.createBufferSource();hush.buffer=skid;hush.loop=true;hush.connect(this.staticGain);hush.start()
    }
    this.enabled=on
    if(on){this.ctx.resume();this.play('step')}
    else{this.ctx?.suspend();this.stream.pause();window.speechSynthesis?.cancel()}
  }
  reception(volume){
    this.radioBase=volume
    this.stream.volume=volume*(this.ducked?.24:1)
  }
  duck(on){
    this.ducked=on
    if(this.radioBase!==undefined)this.reception(this.radioBase)
  }
  quiet(){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    for(const node of [this.volume,this.gravel,this.crunch,this.alert,this.score,this.staticGain,this.railGain]){
      node.gain.cancelScheduledValues(t)
      node.gain.setTargetAtTime(0,t,.012)
    }
  }
  tone(from,to,length,vol=.17,delay=0){
    if(!this.enabled)return
    const a=this.ctx,t=a.currentTime+delay,o=a.createOscillator(),g=a.createGain()
    o.connect(g);g.connect(this.ambGain||this.master)
    o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+length)
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+length)
    o.start(t);o.stop(t+length)
  }
  play(key){
    if(key==='shutter'){this.tone(925,83,.075,.27);this.tone(461,78,.15)}
    else if(key==='pulse'){this.tone(1200,94,.23,.34);this.tone(703,66,.19)}
    else if(key==='bump'){this.tone(136,26,.45,.54);this.tone(490,36,.14,.28)}
    else if(key==='blip')this.tone(1180,1560,.045,.05)
    else if(key==='scan'){this.tone(210,940,.5,.08);this.tone(1320,1760,.09,.05,.42)}
    else if(key==='door'){this.tone(158,41,.23,.35);this.tone(710,260,.06)}
    else if(key==='doorsOpen'||key==='doorsClose'){
      const [a,b]=key==='doorsOpen'?[554,740]:[784,523]
      this.tone(a,a,.62,.171)
      this.tone(b,b,.87,.16,.243)
      this.tone(b*2,b*2,.51,.029,.243)
    }
    else if(key==='success'){this.tone(420,840,.44);this.tone(620,1240,.4)}
    else if(key==='horn'){this.tone(330,329,.6,.3);this.tone(412,409,.57,.27)}
    else this.tone(key==='step'?113:215,35,.17,key==='step'?.067:.25)
  }
  // Pigeons taking off: a clatter of quick wing claps that thins out.
  wings(amount,vol){
    if(!this.enabled||!this.ctx||vol<.03)return
    const a=this.ctx,t=a.currentTime
    if(!this.clap){
      const n=Math.floor(a.sampleRate*.045),buf=this.clap=a.createBuffer(1,n,a.sampleRate),d=buf.getChannelData(0)
      for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**2.2
    }
    const claps=Math.round(9+amount*24)
    for(let i=0;i<claps;i++){
      const s=a.createBufferSource(),band=a.createBiquadFilter(),g=a.createGain(),at=t+(i/claps)**1.35*1.5+Math.random()*.05
      s.buffer=this.clap;s.playbackRate.value=.75+Math.random()*.6
      band.type='bandpass';band.frequency.value=700+Math.random()*1300;band.Q.value=.8
      g.gain.value=vol*.42*(1-.75*i/claps)
      s.connect(band);band.connect(g);g.connect(this.ambGain||this.master);s.start(at)
    }
  }
  // A low, rolling coo in three swells.
  coo(vol){
    if(!this.enabled||!this.ctx||vol<.05)return
    const a=this.ctx
    for(const [delay,len,high] of [[0,.3,395],[.36,.62,452],[1.04,.36,380]]){
      const t=a.currentTime+delay,o=a.createOscillator(),g=a.createGain(),purr=a.createOscillator(),depth=a.createGain()
      o.type='triangle';o.frequency.setValueAtTime(high*.86,t);o.frequency.linearRampToValueAtTime(high,t+len*.4);o.frequency.linearRampToValueAtTime(high*.82,t+len)
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05*vol,t+len*.35);g.gain.linearRampToValueAtTime(0,t+len)
      purr.frequency.value=24;depth.gain.value=.016*vol
      purr.connect(depth);depth.connect(g.gain);o.connect(g);g.connect(this.ambGain||this.master)
      for(const n of [o,purr]){n.start(t);n.stop(t+len)}
    }
  }
  // Crossing bell strike: inharmonic partials of a struck steel bell.
  bell(vol=1){
    if(!this.enabled||!this.ctx||vol<.02)return
    const a=this.ctx,t=a.currentTime
    for(const [ratio,g,l] of [[1,.16,.5],[2.74,.07,.28],[5.43,.035,.14],[8.21,.015,.07]]){
      const o=a.createOscillator(),gn=a.createGain()
      o.type='sine';o.frequency.value=1175*ratio
      gn.gain.setValueAtTime(g*vol,t);gn.gain.exponentialRampToValueAtTime(.0001,t+l)
      o.connect(gn);gn.connect(this.ambGain||this.master);o.start(t);o.stop(t+l+.02)
    }
  }
  // A siren on a roof, heard across town: two notes wind up, hold and run down.
  wail(vol=1){
    if(!this.enabled||!this.ctx||vol<.02)return
    const a=this.ctx,t=a.currentTime,g=a.createGain(),lp=a.createBiquadFilter()
    lp.type='lowpass';lp.frequency.value=700+1500*vol;lp.connect(g);g.connect(this.ambGain||this.master)
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.13*vol,t+3.5);g.gain.setValueAtTime(.13*vol,t+10);g.gain.linearRampToValueAtTime(0,t+21)
    for(const [ratio,level] of [[1,.6],[1.2,.45]]){
      const o=a.createOscillator(),part=a.createGain()
      o.type='sawtooth';part.gain.value=level
      o.frequency.setValueAtTime(70*ratio,t);o.frequency.setTargetAtTime(465*ratio,t,1.5);o.frequency.setTargetAtTime(90*ratio,t+10,4.5)
      o.connect(part);part.connect(lp);o.start(t);o.stop(t+21.1)
    }
  }
  // Train horn: a low sawtooth chord through a lowpass, ~1.2 s blast.
  horn(vol=1){
    if(!this.enabled||!this.ctx||vol<.02)return
    const a=this.ctx,t=a.currentTime
    const lp=a.createBiquadFilter();lp.type='lowpass';lp.frequency.value=850;lp.connect(this.ambGain||this.master)
    const g=a.createGain()
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.15*vol,t+.09)
    g.gain.setValueAtTime(.15*vol,t+.85);g.gain.linearRampToValueAtTime(0,t+1.2)
    g.connect(lp)
    for(const fr of [233,294,466]){
      const o=a.createOscillator();o.type='sawtooth';o.frequency.value=fr
      o.connect(g);o.start(t);o.stop(t+1.3)
    }
  }
  // Play a decoded buffer through a PA-style chain: band-limited telephone
  // EQ, soft clipping, compression and a slap-back echo tap.
  pa(buffer){
    const a=this.ctx;if(!a||!this.master)return null
    const src=a.createBufferSource();src.buffer=buffer
    const hp=a.createBiquadFilter();hp.type='highpass';hp.frequency.value=340
    const lp=a.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2600;lp.Q.value=.4
    const shaper=a.createWaveShaper()
    if(!this._paCurve){const curve=new Float32Array(512);for(let i=0;i<512;i++){const x=i/256-1;curve[i]=Math.tanh(1.6*x)}this._paCurve=curve}
    shaper.curve=this._paCurve
    const comp=a.createDynamicsCompressor()
    comp.threshold.value=-18;comp.ratio.value=6;comp.attack.value=.004;comp.release.value=.18
    const out=a.createGain();out.gain.value=.95
    src.connect(hp);hp.connect(lp);lp.connect(shaper);shaper.connect(comp);comp.connect(out);out.connect(this.master)
    const wet=a.createGain();wet.gain.value=.14
    const dly=a.createDelay(.5);dly.delayTime.value=.09
    const fb=a.createGain();fb.gain.value=.18
    comp.connect(dly);dly.connect(fb);fb.connect(dly);dly.connect(wet);wet.connect(out)
    src.start()
    return src
  }
  speak({name,line},preview=false){
    this.beforeSpeech?.()
    if(this.enabled && !this.cinema && (preview||this.voice) && window.speechSynthesis){
      const u=new SpeechSynthesisUtterance(line)
      const voices=window.speechSynthesis.getVoices()
      const {voice,pitch,rate}=voiceSettings(name,voices,this.tuning[name]||1)
      const chosen=voices.find(v=>v.voiceURI===this.cast?.[name])||voice
      if(chosen)u.voice=chosen
      u.lang=chosen?.lang||'en-US';u.pitch=pitch;u.rate=rate;u.volume=this.levels.voice
      window.speechSynthesis.cancel();window.speechSynthesis.speak(u)
    }
  }
  // The opening sets `cinema` to its own clock. In town the hour and the rain choose the piece.
  musicStep(g,t){
    const film=this.cinema,playing=film||this.music&&this.stream.paused
    // The town keeps quiet during the opening: no train bell, no horns, no engines.
    this.ambGain.gain.setTargetAtTime(film?0:this.levels.ambience,t,film?.05:.6)
    this.score.gain.setTargetAtTime(playing?film?film.voice?.5:1:g.transit?.14:this.tune?.66:.46:0,t,.24)
    if(!playing){this.tunes?.stop();return}
    const tunes=this.tunes??=new Score(this.ctx,this.score)
    if(film?.quiet)tunes.stop()
    else if(film){
      if(tunes.name!==film.piece||Math.abs(tunes.at-film.at)>.2)tunes.cue(film.piece,film.at)
    }else{
      const hour=new Date(g.ms+g.zoneOffset).getUTCHours()
      const mood=stations[this.tune]?this.tune:hour>=21||hour<6?'night':g.rain>.45||hour>=17?'evening':'day'
      if(tunes.name!==mood)tunes.cue(mood,0,g.world.seed||g.world.name)
    }
    tunes.step()
  }
  update(g){
    if(!this.enabled)return
    const t=this.ctx.currentTime
    this.musicStep(g,t)
    const v=g.vehicle
    const slip=v&&!v.animal?clamp(Math.abs(v.speed)*(v.braking?.058:Math.abs(v.steer)*.12)-.4):0
    const rolling=g.gravel&&v&&!v.animal?clamp(Math.abs(v.speed)/12):0
    this.stones.playbackRate.setTargetAtTime(.4+rolling*.87,t,.08)
    this.crunch.gain.setTargetAtTime(rolling*(1-clamp(g.conditions.depth*7))*.62,t,.066)
    this.gravel.gain.setTargetAtTime(slip*.68,t,.043)
    const {level,speed}=railSound(g.transit)
    this.railFilter.frequency.setTargetAtTime(160+speed*22,t,.1)
    this.railGain.gain.setTargetAtTime(level*1.43,t,.16)
    this.volume.gain.setTargetAtTime(g.drone?.026:v&&!v.animal&&!models[v.type]?.paddle?.145:level*.083,t,.06)
    this.engine.frequency.setTargetAtTime(g.drone?148+Math.sin(t*4)*6:level?38+speed*3.76:42+Math.abs(v?.speed||0)*4.26,t,.08)
    const run=g.transit?.run
    const joint=run&&Math.floor(run.metres/15)
    if(joint&&joint!==this.joint){
      this.tone(103,46,.12,level*.142)
      this.tone(84,43,.14,level*.109,Math.min(.24,2.02/speed))
    }
    this.joint=joint
    this.jet.gain.setTargetAtTime(g.player.jet?(g.jet?.fire||0)*1.5:0,t,.07)
    if(g.time>this.chirp){
      this.chirp=g.time+3.3+Math.random()*6.3
      if(!v&&!g.transit)this.tone(1700,2600,.184,.044)
    }
  }
}
