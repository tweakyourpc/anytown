import {Narrator} from './narrator.js'
import {chapters,chapterAt,lineAt,end,backdrop,wave,curb,Opening,CountryMap,drawStars} from './opening.js'

// The first screen. It stays until somebody picks something, and it is there after a refresh too,
// with the way back to the exact spot as the first choice.
export function titleScreen({game,act,save,canvas,panel,hud,reduced,audio,sound,cam,view,actors,fireworks,home,finish,back=null}){
  const {profile}=game,recent=profile.recent?.[0],own=game.cars.find(c=>c.id==='mazda')
  const town=game.world.id==='country'&&!game.walking&&!!own
  // Coming back, the world around the player is the picture. Otherwise Main Street is.
  const live=!!back||!town
  const root=document.createElement('section')
  root.id='title'
  root.setAttribute('aria-label','Anytown, USA')
  root.innerHTML=`
    <canvas class="country" aria-hidden="true" hidden></canvas>
    <div class="front">
      <h1>ANYTOWN<span>USA</span></h1>
      <nav aria-label="Start game"></nav>
      <p class="tagline">A whole country to drive, walk and fly. Made of code, in one web page.</p>
    </div>
    <div class="film" hidden>
      <div class="lines"><p class="say" role="status"></p><p class="how"></p></div>
      <div class="logo" aria-hidden="true" hidden><small>Welcome to</small>ANYTOWN<span>USA</span></div>
      <nav class="chapters" aria-label="Chapters"></nav>
      <div class="tools"><button class="pause">Pause</button><button class="skip">Skip to the game <kbd>Esc</kbd></button></div>
    </div>
    <button class="titleSound"></button>`
  const get=s=>root.querySelector(s)
  const front=get('.front'),nav=get('.front nav'),film=get('.film'),say=get('.say'),how=get('.how'),logo=get('.logo')
  const skip=get('.skip'),pause=get('.pause'),volume=get('.titleSound'),country=get('.country'),steps=[]
  front.prepend(hud.querySelector('.shield').cloneNode(true))
  root.classList.toggle('live',live)
  canvas.parentElement.append(root)
  hud.hidden=true
  canvas.inert=true
  let time=0,playing=false,paused=false,done=false,shown='',step=0,map=null,stillAt=''
  const place=town&&!back?curb(game,own):null
  const show=place&&new Opening({game,view,actors,own,place,fireworks})
  if(place){
    show.settle()
    cam.switch(game,'street')
    cam.heading=place.heading
    cam.cut=true
  }
  const narrator=new Narrator(audio)
  const events=new AbortController(),{signal}=events
  function leave(arrived=false){
    if(done)return
    done=true
    events.abort()
    narrator.stop()
    show?.settle()
    show?.strike()
    view.uniforms.draft.value.set(0,0,0,0)
    audio.cinema=null
    root.remove()
    hud.hidden=false
    canvas.inert=false
    canvas.focus({preventScroll:true})
    save()
    finish({arrived,back:!!back})
  }
  // The first press of a button is what lets a browser play sound at all.
  const wake=()=>{if(profile.sound!==false&&!audio.enabled){sound(true);label()}}
  function watch(from=0){
    if(!show)return home()
    wake()
    time=from
    step=0
    playing=true
    paused=false
    shown=''
    root.classList.add('rolling')
    front.hidden=true
    film.hidden=false
    pause.textContent='Pause'
    skip.focus({preventScroll:true})
    profile.openingSeen=true
    save()
    update(0)
  }
  // The whole show once. After that a ride into town is enough.
  const play=()=>{
    if(!show){wake();return leave()}
    watch(profile.openingSeen?chapters.at(-1).from:0)
  }
  function choice(text,fn){
    const b=document.createElement('button')
    b.textContent=text
    b.onclick=fn
    nav.append(b)
    return b
  }
  const primary=back?choice('Continue in '+back.name,()=>{if(profile.sound===true)wake();leave()}):choice('Play',play)
  if(!back&&recent)choice('Continue in '+recent.name,()=>act('continue'))
  if(back)choice('Start in Anytown',()=>home('play'))
  choice('Watch the opening',()=>show?watch(0):home('watch'))
  choice('Choose a place',()=>act('towns'))
  // Quiet mode sits on the title screen too, so a tired player never has to find it in a menu.
  const calm=choice('',()=>{act('quiet');calmLabel()})
  const calmLabel=()=>{const on=!!game.profile?.quiet;calm.textContent=on?'Quiet mode: on':'Quiet mode';calm.setAttribute('aria-pressed',String(on))}
  calmLabel()
  choice('Settings',()=>act('quick'))
  function label(){
    volume.textContent=audio.enabled?'Sound on':'Sound off'
    volume.setAttribute('aria-pressed',String(audio.enabled))
  }
  volume.onclick=()=>{
    act('sound')
    label()
  }
  label()
  const jump=i=>{
    const c=chapters[Math.max(0,Math.min(i,chapters.length-1))]
    time=c.from
    shown=''
    update(0)
  }
  for(const [i,c] of chapters.entries()){
    const b=document.createElement('button')
    b.innerHTML='<i></i><span></span>'
    b.lastChild.textContent=c.name
    b.setAttribute('aria-label','Chapter '+(i+1)+', '+c.name)
    b.onclick=()=>jump(i)
    get('.chapters').append(b)
    steps.push(b)
  }
  skip.onclick=()=>leave(true)
  const hold=()=>{paused=!paused;pause.textContent=paused?'Play':'Pause'}
  pause.onclick=hold
  window.addEventListener('keydown',e=>{
    if(panel.open)return
    e.stopImmediatePropagation()
    if(e.altKey||e.ctrlKey||e.metaKey||['Tab','Shift','Control','Alt','Meta','F1','F3','F5','F6','F7','F11','F12'].includes(e.key))return
    if((e.key==='Enter'||e.key===' ')&&e.target.tagName==='BUTTON')return
    const now=chapters.indexOf(chapterAt(time)),list=[...nav.children],at=list.indexOf(document.activeElement)
    if(e.repeat&&e.key!=='ArrowDown'&&e.key!=='ArrowUp')return
    if(e.code==='KeyN')volume.click()
    else if(playing){
      if(e.key==='Escape')leave(true)
      else if(e.key==='ArrowRight')now===chapters.length-1?leave(true):jump(now+1)
      else if(e.key==='ArrowLeft')jump(time-chapters[now].from>2?now:now-1)
      else if(/^[1-8]$/.test(e.key))jump(e.key-1)
      else if(e.key===' ')hold()
    }else if(e.key==='ArrowDown'||e.key==='ArrowUp')list[(at+(e.key==='ArrowDown'?1:list.length-1))%list.length].focus()
    else if(e.key==='Enter')primary.click()
    else return
    e.preventDefault()
  },{capture:true,signal})
  panel.addEventListener('close',()=>{
    if(panel.open||done)return
    ;(playing?skip:primary).focus({preventScroll:true})
    label()
    stillAt=''
  },{signal})
  window.addEventListener('resize',()=>{stillAt=''},{signal})
  primary.focus({preventScroll:true})

  function update(dt){
    step=paused?0:dt
    time+=step
    if(!playing){
      audio.cinema=live?null:{piece:'title',at:time}
      if(live&&!reduced)wave(Math.min(time,11),view.uniforms.draft.value)
      if(live&&view.uniforms.draft.value.w){
        const {x,z}=game.focus,d=view.uniforms.draft.value
        d.x=x;d.y=z
      }
      return
    }
    if(time>=end)return leave(true)
    const c=chapterAt(time),i=chapters.indexOf(c),t=time-c.from,line=lineAt(c,t)
    if(paused)narrator.stop();else narrator.follow(c.id,t)
    audio.cinema=paused?{quiet:true}:{piece:'film',at:time,voice:narrator.speaking}
    for(const [k,b] of steps.entries()){
      b.firstChild.style.setProperty('--done',k<i?1:k>i?0:t/c.length)
      if(k===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')
    }
    root.dataset.chapter=c.id
    const key=c.id+line[0]
    if(key!==shown){
      shown=key
      say.textContent=line[1]
      for(const el of [say,how]){el.classList.remove('in');void el.offsetWidth;el.classList.add('in')}
    }
    const small=typeof line[2]==='function'?line[2](show.facts):line[2]
    if(how.textContent!==small)how.textContent=small
    const welcome=c.id==='arrive'&&t>=2.7&&t<6.7
    if(logo.hidden===welcome)logo.hidden=!welcome
    const mapped=c.id==='country',starry=c.id==='sky'
    country.classList.toggle('clear',starry)
    if(country.hidden===(mapped||starry))country.hidden=!(mapped||starry)
    if(mapped)(map??=new CountryMap(country)).draw(t,reduced)
  }
  function draw(player){
    if(playing){
      const c=chapterAt(time)
      if(reduced){
        // One still per chapter, and one more for the last words of the opening.
        const key=c.id+shown
        if(key===stillAt&&c.id!=='inside')return
        if(key!==stillAt)canvas.animate([{opacity:0},{opacity:1}],{duration:650})
        stillAt=key
      }
      const seen=show.draw(c.id,time-c.from,player,{still:reduced,dt:step})
      if(c.id==='sky')drawStars(country,reduced?3.4:time-c.from,seen,show.sky.ms,game.world)
      return
    }
    if(reduced&&stillAt==='front')return
    stillAt='front'
    const camera=backdrop(reduced?6:time),{sky}=show
    if(reduced)view.uniforms.draft.value.set(0,0,0,0);else wave(time,view.uniforms.draft.value)
    show.light('title',0)
    actors.update(true,camera.focus,{cast:[],off:p=>!!p.type&&Math.hypot(p.x-camera.pos.x,p.z-camera.pos.z)<7})
    view.render(sky,camera)
  }
  return {update,draw,leave,watch,play,live}
}

// Leave time to try each control, and let game messages take priority.
export function firstHints(game){
  const phone=matchMedia('(pointer:coarse)').matches
  const tips=phone?['Drag to look around. Use the stick to walk.','Tap the action beside a person or car.','Tap the map for directions.','Tap the town name to choose a place.','Tap the clock to change the time and weather.']:
    ['Walk with WASD. Drag to look around.','Press F beside a person or car.','M opens the map. O gives a view from above.','Press F2 to choose a real place.','R is the radio. Click the clock to change time and weather.']
  let next=game.time
  return ()=>{
    if(game.time>=next&&!game.notice&&!game.subtitle){
      game.message(tips.shift(),4)
      next=game.time+7
    }
    return tips.length>0
  }
}
