import {Band} from './band.js'
import {rags} from './rags.js'
import {clamp,random} from './math.js'

// The music. Every instrument is worked out in code and every tune is original:
// plucked strings (Karplus-Strong), bass, brushes, strings, bells and a little room.
// `film` follows the chapters of the opening bar by bar, the others go on for ever.
export const barTime=2.4                    // seconds: four beats at 100 a minute
const D=[50,57,62,66],G=[43,55,59,62],Bm=[47,54,59,62],A=[45,52,57,61],Em=[40,52,55,59],DF=[42,57,62,66],C=[48,52,55,60],Am=[45,52,57,60],G4=[43,50,55,59]

// Tunes: per bar a list of [beat, note, beats].
const hook={
  0:[[0,69,1],[1,74,1],[2,76,.5],[2.5,78,1.5]],
  1:[[0,76,.5],[.5,74,.5],[1,71,2],[3,74,1]],
  2:[[0,74,1],[1,78,1],[2,81,1.5],[3.5,78,.5]],
  3:[[0,76,3],[3,73,1]],
  4:[[0,74,3]]
}
const calm={0:[[0,78,3],[3,76,1]],1:[[0,74,2],[2,71,2]],2:[[0,69,3],[3,74,1]],3:[[0,76,2],[2,73,2]],4:[[0,74,3],[3,76,1]]}
const wide={0:[[0,79,1.5],[1.5,78,.5],[2,76,1],[3,74,1]],1:[[0,78,2],[2,74,1],[3,69,1]],2:[[0,71,1],[1,76,1],[2,79,1.5],[3.5,78,.5]],3:[[0,78,3],[3,74,1]],
  4:[[0,79,1],[1,81,1],[2,83,1.5],[3.5,81,.5]],5:[[0,81,3],[3,78,1]],6:[[0,76,2],[2,73,2]]}
const playful={0:[[0,81,.5],[.5,78,.5],[1,74,.5],[1.5,78,.5],[2,81,1],[3,86,1]],1:[[0,83,.5],[.5,79,.5],[1,74,1],[2,83,1],[3,81,1]],
  2:[[0,78,.5],[.5,81,.5],[1,86,1],[2,81,.5],[2.5,78,.5],[3,74,1]],3:[[0,76,1],[1,73,1],[2,76,1],[3,81,1]]}
const home={0:hook[0],1:[[0,79,1],[1,83,1],[2,81,1],[3,79,1]],2:[[0,81,2],[2,76,1],[3,73,1]],3:[[0,74,4]]}
// The chapters of the opening: bars, chords, tune.
export const parts=[
  {id:'build',bars:6,chords:[D,D,G,G,Bm,A]},
  {id:'people',bars:5,chords:[D,G,Bm,A,D],tune:hook},
  {id:'sky',bars:5,chords:[Bm,G,D,A,G],tune:calm},
  {id:'country',bars:7,chords:[G,DF,Em,Bm,G,A,A],tune:wide},
  {id:'inside',bars:6,chords:[Bm,Bm,G,G,A,A]},
  {id:'learn',bars:6,chords:[D,G,D,A,D,A],tune:{...playful,4:playful[0],5:playful[3]}},
  {id:'radio',bars:4,chords:[D,Bm,G,A],tune:{0:hook[0],1:hook[2],2:hook[1],3:hook[3]}},
  {id:'arrive',bars:4,chords:[D,G,A,D],tune:home}
]
// The game's own radio stations. Each makes up song after song, and none ever goes off the air.
const major=[0,7,12,16],minor=[0,7,12,15],seven=[0,10,16,21],soft=[0,11,16,21],dark=[0,10,15,21]
export const stations={
  country:{name:'Country',about:'Twang, train beat, wide open road',beat:.536,per:4,scale:[0,2,4,7,9],home:43,cells:[[[0,.5],[.5,.5]],[[0,1]],[[0,.75],[.75,.25]],[[0,1]],[]],
    chords:[[0,major],[0,major],[5,major],[0,major],[0,major],[7,major],[5,major],[0,major]]},
  rock:{name:'Rock',about:'Loud guitars, big drums',beat:.47,per:4,scale:[0,3,5,7,10],home:40,cells:[[[0,.5],[.5,.5]],[[0,1]],[[.5,.5]],[[0,1]],[]],
    chords:[[0,major],[0,major],[10,major],[5,major],[0,major],[3,major],[5,major],[0,major]]},
  jazz:{name:'Jazz',about:'Walking bass, brushes, late night',beat:.46,per:4,scale:[0,2,4,5,7,9,11],home:36,cells:[[[0,.66],[.66,.34]],[[0,.66],[.66,.34]],[[.66,.34]],[[0,1]],[]],
    chords:[[2,dark],[7,seven],[0,soft],[9,seven],[2,dark],[7,seven],[0,soft],[0,soft]]},
  folk:{name:'Folk',about:'A waltz for fingers and fiddle',beat:.5,per:3,scale:[0,2,4,7,9],home:38,cells:[[[0,1]],[[0,1]],[[0,.5],[.5,.5]],[]],
    chords:[[0,major],[5,major],[0,major],[7,major],[9,minor],[5,major],[7,major],[0,major]]}
}
Object.assign(stations,{ragtime:{name:'Ragtime',about:'Scott Joplin on the parlor piano',beat:.6}})
const songBars=44
let bars=0
for(const p of parts){p.from=bars;bars+=p.bars}
export const filmBars=bars
export const partAt=bar=>parts.find(p=>bar<p.from+p.bars)||parts.at(-1)

export class Score{
  constructor(a,to){
    this.a=a
    this.to=to
    this.kept=new Map()
    this.name=null
    this.band=new Band(a)
    // Nobody plays exactly on the grid, or every note equally loud.
    this.hand=random('hands')
    this.room=a.createConvolver()
    this.room.buffer=this.sample('room',2.1,(t,r)=>(r()*2-1)*Math.exp(-t*3.1)*(t<.012?t/.012:1),2)
    this.wet=a.createGain()
    this.wet.gain.value=.3
    this.room.connect(this.wet)
    // A small speaker for the radio chapter, wide open the rest of the time.
    this.low=a.createBiquadFilter();this.low.type='highpass';this.low.frequency.value=20
    this.high=a.createBiquadFilter();this.high.type='lowpass';this.high.frequency.value=19000
    this.glue=a.createDynamicsCompressor()
    this.glue.threshold.value=-15;this.glue.ratio.value=3;this.glue.attack.value=.012;this.glue.release.value=.22
    this.wet.connect(this.low);this.low.connect(this.high);this.high.connect(this.glue)
    // Nothing may clip, however many instruments come in at once.
    const limit=a.createDynamicsCompressor(),level=a.createGain()
    limit.threshold.value=-8;limit.knee.value=4;limit.ratio.value=20;limit.attack.value=.001;limit.release.value=.12;level.gain.value=.72
    this.glue.connect(level);level.connect(limit);limit.connect(to)
  }
  // ---- instruments ----
  hit(name,midi,t,o,send=.2){
    const p=this.band.note(name,midi,Math.max(t+(this.hand()-.5)*.012,this.a.currentTime),{...o,vol:o.vol*(.9+this.hand()*.2)})
    p.connect(this.out)
    if(send)this.reverb(p,send)
  }
  reverb(node,amount){
    const g=this.a.createGain()
    g.gain.value=amount
    node.connect(g);g.connect(this.hall)
  }
  sample(key,seconds,fn,channels=1){
    let b=this.kept.get(key)
    if(b)return b
    const {a}=this,rate=a.sampleRate,n=Math.floor(seconds*rate),r=random('anytown '+key)
    b=a.createBuffer(channels,n,rate)
    for(let c=0;c<channels;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=fn(i/rate,r)}
    this.kept.set(key,b)
    return b
  }
  guitar(midi,t,vol,pan=-.25,length=0){this.hit('steel',midi,t,{vol,pan,length,release:.09},.2)}
  bass(midi,t,beats,vol){
    if(!vol)return
    while(midi<28)midi+=12
    const plugged=['film','title','rock'].includes(this.name)
    this.hit(plugged?'electric':'upright',midi,t,{vol:vol*(plugged?.88:.7),length:beats*.95,release:.05},.03)
  }
  piano(midi,t,length,vol,pan=0,send=.22){this.hit('piano',midi,t,{vol,pan,length,release:.12},send)}
  // A section of strings, spread from left to right.
  strings(chord,t,length,vol){
    for(const [i,midi] of chord.entries())this.hit('ensemble',midi,t,{vol:vol*2.5,length:length*.94,attack:Math.min(.5,length*.22),release:.24,pan:(i/(chord.length-1||1)-.5)*.9},.4)
  }
  // Whoever carries the tune.
  lead(midi,t,length,vol,who='fiddle'){
    const held=['fiddle','sax','harmonica','drive'].includes(who),gain={fiddle:2.1,sax:2.1,harmonica:1.9,piano:2.6,vibes:1.9,steel:2.6,banjo:2.6}[who]||1
    this.hit(who,midi,t,{vol:vol*gain,length:held?length*.95:Math.max(length,.7),attack:held?.03:0,release:held?.06:.2,pan:.14},.34)
  }
  bell(midi,t,vol,pan=.3){
    while(midi>100)midi-=12
    this.hit(midi<80?'vibes':'glock',midi,t,{vol:vol*1.7,pan},.45)
  }
  drum(kind,t,vol){
    const pan={hat:.28,open:.28,shaker:-.34,clap:.08,crash:.2,ride:.34,tom:-.2}[kind]||0
    this.hit(kind,0,t,{vol:vol*({hat:2.4,shaker:2.4,kick:1.05,snare:1.7,brush:2.4,tap:2.3,ride:2.6,clap:1.8,tom:1.5,crash:1.5}[kind]||1),pan},{kick:.03,hat:.06,shaker:.08,ride:.12}[kind]??.2)
  }
  // Wind that climbs into the next bar.
  rise(t,length,vol){
    const {a}=this,s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain()
    s.buffer=this.sample('wind',3,(x,r)=>r()*2-1);s.loop=true
    f.type='bandpass';f.Q.value=1.6;f.frequency.setValueAtTime(260,t);f.frequency.exponentialRampToValueAtTime(5200,t+length)
    g.gain.setValueAtTime(.0005,t);g.gain.exponentialRampToValueAtTime(vol,t+length);g.gain.linearRampToValueAtTime(0,t+length+.06)
    s.connect(f);f.connect(g);g.connect(this.out);this.reverb(g,.3)
    s.start(t);s.stop(t+length+.1)
  }
  // ---- the player ----
  // Starts a piece so that `at` seconds of it have passed now.
  cue(name,at=0,seed=''){
    this.stop()
    const {a}=this,out=this.out=a.createGain(),hall=this.hall=a.createGain()
    out.gain.value={rock:.7,jazz:1,folk:1.1,country:1,ragtime:1.1}[name]||1
    out.connect(this.low);hall.connect(this.room)
    this.name=name
    this.beatTime={film:barTime/4,title:barTime/4,day:.62,evening:.71,night:.86}[name]||stations[name].beat
    this.per=stations[name]?.per||4;this.songAt=-1
    this.start=a.currentTime+.03-at
    this.beat=Math.max(0,Math.ceil(at/this.beatTime-.02))
    this.luck=random('tune '+name+seed);this.seed=seed
    this.rag=null
    this.speaker(name==='film'&&partAt(Math.floor(this.beat/4)).id==='radio')
  }
  stop(){
    if(!this.out)return
    const t=this.a.currentTime
    for(const node of [this.out,this.hall]){
      node.gain.setTargetAtTime(0,t,.09)
      window.setTimeout(()=>node.disconnect(),900)
    }
    this.out=this.hall=this.name=null
  }
  speaker(on,t=this.a.currentTime,slow=.02){
    this.low.frequency.setTargetAtTime(on?430:20,t,slow)
    this.high.frequency.setTargetAtTime(on?2700:19000,t,slow)
  }
  // Seconds into the piece, to compare with the picture.
  get at(){return this.a.currentTime-this.start}
  step(ahead=.3){
    if(!this.name)return
    const now=this.a.currentTime
    // After a pause the missed beats are left out.
    if(this.start+this.beat*this.beatTime<now-.05)this.beat=Math.ceil((now-this.start)/this.beatTime)
    while(this.start+this.beat*this.beatTime<now+ahead){
      const t=this.start+this.beat*this.beatTime,bar=Math.floor(this.beat/this.per),n=this.beat%this.per
      if(this.name==='film'){if(bar<filmBars)this.film(bar,n,t)}
      else if(this.name==='title')this.title(bar,n,t)
      else if(this.name==='ragtime')this.parlor(t,t+this.beatTime)
      else if(stations[this.name])this.station(bar,n,t)
      else this.town(bar,n,t)
      this.beat++
    }
  }
  sing(tune,n,t,fn){for(const [at,midi,length] of tune||[])if(Math.floor(at)===n)fn(midi,t+(at-n)*this.beatTime,length*this.beatTime)}
  // Fingers on six strings: thumb on the beat, the rest in between.
  pick(chord,n,t,vol){
    const b=this.beatTime
    this.guitar(chord[n%2?1:0]+(chord[0]<45?12:0),t,vol)
    this.guitar(chord[2+n%2]+(n===3?12:0),t+b/2,vol*.72,-.12)
    if(n===1)this.guitar(chord[3]+12,t+b*.75,vol*.42,.1)
  }
  strum(chord,t,vol,up=false){
    const notes=[chord[0]+12,...chord.slice(1),chord[1]+12]
    for(const [i,m] of (up?notes.reverse():notes).entries())this.guitar(m,t+i*.011,vol*(up?.6:1),.3,this.beatTime*1.1)
  }
  title(bar,n,t){
    const chord=[D,G,Bm,A,D,G,A,D][bar%8],pass=Math.floor(bar/8)%2
    this.pick(chord,n,t,.3)
    if(!n){this.strings(chord.slice(1).map(m=>m+12),t,barTime,.05);this.bass(chord[0],t,2*this.beatTime,.3)}
    if(n%2)this.drum('shaker',t,.07)
    if(pass)this.sing({...hook,4:null}[bar%8],n,t,(m,at,l)=>this.lead(m,at,l,.09))
    else if(n===0&&bar%2)this.bell(chord[3]+24,t,.05)
  }
  film(bar,n,t){
    const p=partAt(bar),i=bar-p.from,chord=p.chords[i],b=this.beatTime,last=i===p.bars-1
    const tune=p.tune?.[i],high=chord.slice(1).map(m=>m+12)
    if(!n&&!i&&bar)this.drum('crash',t,p.id==='radio'?.05:.2)
    if(p.id==='build'){
      if(!n)this.strings(high,t,barTime,.05+.012*i)
      if(i<2){if(n%2===0)this.bell(chord[n?3:2]+24,t,.09,n?.4:-.4)}
      else this.pick(chord,n,t,.26+.03*i)
      if(i>1){this.drum('kick',t,.34+.06*i);if(i>3)this.drum('shaker',t+b/2,.13)}
      if(!n&&i>1)this.bass(chord[0],t,3*b,.4)
      if(i===4&&!n)this.rise(t,barTime*2-.05,.2)
      if(last)for(let k=0;k<(n>1?4:2);k++)this.drum('tom',t+k*b/(n>1?4:2),.18+.07*n)
    }else if(p.id==='people'||p.id==='country'){
      const big=p.id==='country'
      this.pick(chord,n,t,.27)
      this.strum(chord,t,n%2?.17:.1);this.strum(chord,t+b/2,.1,true)
      if(n%2===0)this.drum('kick',t,.62)
      if(n===2||n===3)this.drum('kick',t+b/2,n===2?.42:0)
      if(n%2)this.drum('snare',t,big?.36:.27)
      for(const k of [0,.5])this.drum('hat',t+k*b,k?.13:.08)
      this.bass(chord[0],t,b,.5);if(n===2)this.bass(chord[1],t+b/2,b/2,.32)
      if(!n)this.strings(high,t,barTime,big?.11:.05)
      this.sing(tune,n,t,(m,at,l)=>{this.lead(m,at,l,big?.2:.17);if(big)this.lead(m-12,at,l,.1);else this.guitar(m,at,.26,.2)})
      if(big&&i===5&&!n)this.rise(t,barTime*2-.05,.17)
      if(big&&last&&n>1)for(let k=0;k<4;k++)this.drum('snare',t+k*b/4,.12+.05*k)
    }else if(p.id==='sky'){
      if(!n){this.strings(high,t,barTime,.12);this.bass(chord[0],t,3.6*b,.42);this.drum('kick',t,.4)}
      if(n===2)this.drum('tom',t,.24)
      this.bell(chord[1+n%3]+24,t+b/2,.055,n%2?.5:-.5)
      this.guitar(chord[1+n%3]+12,t,.17)
      this.sing(tune,n,t,(m,at,l)=>this.lead(m,at,l,.16))
      if(last&&n===2)this.rise(t,2*b-.04,.16)
    }else if(p.id==='inside'){
      // Machines take over: a fast line of plucks over a straight kick.
      const line=[0,2,3,1,2,3,1,2]
      for(let k=0;k<4;k++){
        const m=chord[line[(n*4+k)%8]]+(k%2?24:12)
        this.hit('muted',m,t+k*b/4,{vol:.3+(k?0:.12),pan:k%2?.5:-.5},.25)
      }
      this.drum('kick',t,.66);this.drum('hat',t+b/2,.17)
      if(n%2)this.drum('clap',t,.27)
      this.bass(chord[0],t,b*.45,.46);this.bass(chord[0]+12,t+b/2,b*.4,.3)
      if(!n)this.strings(high,t,barTime,.05+.012*i)
      if(last&&n===2)this.rise(t,2*b-.04,.18)
    }else if(p.id==='learn'){
      if(n%2)this.strum(chord,t,.12);else this.bass(chord[0],t,b*.8,.42)
      if(n%2)this.drum('clap',t,.14)
      this.drum('shaker',t,.12);this.drum('shaker',t+b/2,.17)
      this.sing(tune,n,t,(m,at)=>{this.bell(m,at,.1,.25);this.guitar(m-12,at,.3,-.2,b*.5)})
      if(!n)this.strings(high,t,barTime,.04)
    }else{
      const radio=p.id==='radio',end=last&&!radio
      if(radio){
        if(!i&&!n)this.speaker(true,t)
        if(i===3&&!n){this.speaker(false,t,.6);this.rise(t,barTime-.05,.17)}
      }else if(!i&&!n)this.speaker(false,t)
      if(end){
        if(!n){
          this.strings([62,66,69,74,78],t,barTime*1.5,.13);this.bass(38,t,barTime,.6);this.strum(D,t,.3);this.drum('kick',t,.7);this.drum('crash',t,.22)
          this.lead(74,t,barTime*1.2,.17);this.lead(66,t,barTime*1.2,.09)
          for(const [k,m] of [74,78,81,86,90].entries())this.bell(m,t+k*b*.5,.09,k/5-.4)
        }
        return
      }
      this.pick(chord,n,t,.27)
      this.strum(chord,t,n%2?.17:.1);this.strum(chord,t+b/2,.1,true)
      if(n%2===0)this.drum('kick',t,.6);else this.drum('snare',t,.29)
      this.drum('hat',t+b/2,.13)
      this.bass(chord[0],t,b,.5)
      if(!n&&!radio)this.strings(high,t,barTime,.11)
      this.sing(tune,n,t,(m,at,l)=>{this.lead(m,at,l,.19);if(!radio)this.lead(m+12,at,l,.05)})
    }
  }
  // In town: quieter, slower at night, and never twice the same. The tune rests as much as it plays.
  town(bar,n,t){
    const b=this.beatTime,night=this.name==='night',day=this.name==='day',r=this.luck
    const chords=night?[Em,C,G4,D,Em,C,Am,D]:day?[G4,C,D,Em,G4,C,D,G4]:[G4,Em,C,D,Em,C,Am,D]
    const chord=chords[bar%8],phrase=Math.floor(bar/2),sings=phrase%(night?4:3)!==1&&bar>1
    if(night){
      if(!n){this.strings(chord.slice(1).map(m=>m+12),t,4*b,.05);this.bass(chord[0],t,3*b,.28)}
      this.piano(chord[1+(n*2+bar)%3]+12,t,b*2.4,.24,n%2?.25:-.25,.45)
      if(n===2)this.drum('brush',t,.07)
    }else{
      this.pick(chord,n,t,day?.27:.22)
      if(!n){this.bass(chord[0],t,1.8*b,.32);this.strings(chord.slice(1).map(m=>m+12),t,4*b,.032)}
      if(n===2)this.bass(chord[1],t,b,.22)
      if(n%2)this.drum('brush',t,day?.14:.1)
      if(day)this.drum('shaker',t+b/2,.06)
    }
    if(!sings)return
    // Notes of the chord on the strong beats, neighbors from the five-note scale in between.
    const scale=[67,69,71,74,76,79,81,83],strong=n%2===0
    if(r()<(strong?.8:.45)){
      const near=scale.filter(m=>Math.abs(m-(this.last||74))<=5&&(!strong||chord.some(c=>(m-c)%12===0)))
      const m=this.last=near.length?r.pick(near):74,at=t+(strong?0:b/2*Number(r()<.4)),vol=clamp(.75+r()*.35)
      if(night)this.piano(m,at,b*3,.3*vol,.2,.4);else this.lead(m,at,b*1.5,.15*vol,day?'steel':'piano')
      if(!night&&r()<.22)this.guitar(m+(r()<.5?2:-2),at+b/2,.2*vol,.22)
    }
  }  // A song: two phrases of its own, played A A B A, with an intro, a break and an ending.
  write(k){
    const {luck:r}=this,{scale,cells,per}=stations[this.name],phrase=()=>{
      const notes=[];let step=r.int(2,5)
      for(let beat=0;beat<per*2-1;beat++)for(const [at,length] of r.pick(cells)){
        step=clamp(step+r.pick([-2,-1,-1,0,1,1,2]),0,scale.length+3)
        notes.push([beat+at,step,length])
      }
      const last=notes.at(-1)
      if(last)last[2]=Math.max(last[2],1.4)
      return notes
    }
    const a=phrase(),b=phrase()
    this.songAt=k
    this.song={form:[a,a.map(([at,s,l],i)=>[at,i>a.length-3?Math.max(0,s-1):s,l]),b,a],key:r.pick([-2,0,0,2,3]),who:r.pick({country:['fiddle','steel','harmonica','banjo'],jazz:['sax','vibes','piano'],folk:['fiddle','harmonica','steel'],rock:['drive']}[this.name])}
  }
  // The same chord twice, once on each side.
  power(midi,t,length,vol){
    for(const m of [midi,midi+7,midi+12])for(const side of [-1,1])this.hit('drive',m,t,{vol:vol*.36,length:length*.94,release:.025,pan:side*.6,cents:side*5},.1)
  }
  // Joplin wrote these down more than a hundred years ago, so they are played as written.
  parlor(from,to){
    let {rag}=this
    if(!rag||rag.at>=rag.notes.length&&from>rag.time+3){
      const k=rag?(rag.k+1)%rags.length:this.luck.int(0,rags.length-1),{notes,beat}=rags[k]
      rag=this.rag={k,notes,at:0,tick:Math.min(beat,.8)/24,time:from+.1,q:0}
    }
    while(rag.at<rag.notes.length){
      const [gap,key,length]=rag.notes.slice(rag.at,rag.at+3),when=rag.time+gap*rag.tick
      if(when>=to)break
      rag.time=when;rag.at+=3;rag.q+=gap
      this.piano(key,when,length*rag.tick,(key>=62?.36:.25)*(rag.q%24?.92:1.06),(key-60)/90,.16)
    }
  }
  station(bar,n,t){
    const kind=this.name,{chords,scale,home,per}=stations[kind],k=Math.floor(bar/songBars),i=bar%songBars,b=this.beatTime
    if(k!==this.songAt)this.write(k)
    const {form,key,who}=this.song,[root,shape]=chords[i%8],low=home+key+root-(root>7?12:0),chord=shape.map(m=>low+m),end=i>=songBars-2
    const intro=i<4,rest=i>=20&&i<28,strong=n%2===0
    if(end){
      // The last chord rings, then a breath before the next song.
      if(i===songBars-2&&!n){
        const tonic=home+key,last=(kind==='jazz'?soft:major).map(m=>tonic+m)
        if(kind==='rock'){this.power(tonic,t,b*4,.5);this.drum('crash',t,.3)}
        else for(const [j,m] of last.entries())this.guitar(m+12,t+j*.045,.34)
        this.bass(tonic,t,b*3,.5);this.drum('kick',t,.5)
      }
      return
    }
    const voice=(at,step,length)=>{
      const base=home+key+(kind==='rock'?24:kind==='jazz'?36:24),full=base+scale[step%scale.length]+12*Math.floor(step/scale.length)
      let m=full
      // On the strong beats the tune lands on a note of the chord.
      if(at%2===0)for(const d of [0,-1,1,-2,2])if(chord.some(c=>(m+d-c)%12===0)){m+=d;break}
      const when=t+(at-Math.floor(at))*b,l=length*b
      if(kind==='rock')for(const side of [-1,1])this.hit('drive',m+12,when,{vol:.34,length:l*.95,release:.05,pan:side*.15,cents:side*4},.3)
      else{
        const low=who==='sax'&&m>72?12:0
        this.lead(m-low,when,l,.19,who)
        // Long notes in country get a harmony on top.
        if(kind==='country'&&length>=1&&who!=='harmonica')this.lead(m+(chord.some(c=>(m+4-c)%12===0)?4:3),when,l,.08,who)
      }
    }
    if(!intro&&!rest)for(const [at,step,length] of form[Math.floor(i/2)%4]){const beat=at-(i%2)*per;if(Math.floor(beat)===n)voice(beat,step,length)}
    if(kind==='country'){
      this.bass(strong&&n===2?chord[1]-12:low,t,b*.9,strong?.55:0)
      if(n%2)this.strum(chord,t,.24)
      this.strum(chord,t+b/2,.1,true)
      // The train beat, and a banjo rolling over it.
      for(let j=0;j<4;j++)this.drum('tap',t+j*b/4,j===2?.17:n%2&&!j?.27:.07)
      if(strong)this.drum('kick',t,.5)
      const roll=[1,2,3,1,2,3,2,1]
      if(who!=='banjo'&&(i>=8||intro))for(let j=0;j<4;j++)this.hit('banjo',chord[roll[(n*4+j)%8]]+12,t+j*b/4,{vol:rest?.34:.2,pan:.42},.14)
      if((i%4===3||rest)&&n>1&&who!=='fiddle')this.lead(chord[2]+12+(n===3?2:0),t,b*.95,.1)
    }else if(kind==='rock'){
      if(!(intro&&i<2))for(const at of rest?[0]:[0,.5])this.power(low,t+at*b,b*(rest?.9:.42),at?.34:.46)
      this.bass(low,t,b*.48,.5);this.bass(low,t+b/2,b*.45,.42)
      if(strong)this.drum('kick',t,.8);if(n===2)this.drum('kick',t+b/2,.6)
      if(n%2)this.drum('snare',t,.5)
      for(const at of [0,.5])this.drum('hat',t+at*b,.17)
      if(!n&&i%8===0)this.drum('crash',t,.22)
      if(i%8===7&&n===3)for(let j=0;j<4;j++)this.drum(j<2?'snare':'tom',t+j*b/4,.4)
      if(rest&&this.luck()<.85)this.hit('drive',home+key+36+scale[this.luck.int(0,4)],t+b/2*this.luck.int(0,1),{vol:.44,length:b*.6,release:.05},.32)
    }else if(kind==='jazz'){
      // Four to the bar, stepping toward the next chord.
      const next=chords[(i+1)%8][0],walk=[low,chord[0]+shape[2]-12,chord[1]>low+8?low+7:low+5,home+key+next-(next>7?12:0)+(this.luck()<.5?1:-1)]
      this.bass(walk[n]<30?walk[n]+12:walk[n],t,b*.95,.52)
      this.drum('ride',t,n%2?.2:.15);if(n%2){this.drum('ride',t+b*.66,.11);this.drum('hat',t,.16)}
      this.drum('brush',t,.1)
      if(n===0&&this.luck()<.75||n===2&&this.luck()<.35)for(const m of chord.slice(1))this.piano(m+12,t+(n?b*.66:0),b*(n?.5:1.4),.3,-.3)
      if(rest&&this.luck()<.6)this.lead(home+key+36+scale[this.luck.int(0,6)],t+(this.luck()<.5?0:b*.66),b*.6,.15,who==='piano'?'vibes':'piano')
    }else{
      if(!n)this.bass(low,t,b*1.6,.44)
      this.guitar(chord[1+n]+(n?12:0),t,.28);this.guitar(chord[3-n]+12,t+b/2,.19,.05)
      if(!n)this.strings(chord.slice(1).map(m=>m+12),t,b*3,intro?.03:.045)
      if(n)this.drum('brush',t,.06)
      if(rest)this.guitar(home+key+36+scale[this.luck.int(0,4)],t+b/2*this.luck.int(0,1),.26,.25)
    }
  }
}
