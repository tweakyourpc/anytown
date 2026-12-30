import {deckDesigns,findDesigns} from './workshop.js'
import {community,features,issueLink,repoLink,STOP} from './community.js'
import {samplePose} from './inflatables.js'
import {issueUrl} from './skus.js'
import {clamp,lerp} from './math.js'
import {drawHud,factsOf,glyphs} from './deck-hud.js'

const groups=['All',...new Set(deckDesigns.map(d=>d.group))].sort((a,b)=>Number(b==='All')-Number(a==='All')||a.localeCompare(b))
const arc={x:66,bend:1.5}

// The design terminal: the hologram stands in the middle and everything else floats around it.
export function deckComputer(game,view,{node,button,canvas,clear,reduced,startSigns}){
  const room=game.world.foundry,sound=key=>game.emit('sound',key)
  const deck=document.createElement('section')
  deck.id='deck';deck.hidden=true;deck.setAttribute('aria-label','Design terminal');canvas.after(deck)
  const lines=node('canvas','',deck,'deckLines'),pen=lines.getContext('2d')
  lines.setAttribute('aria-hidden','true')

  const top=node('header','',deck,'deckTop'),brand=node('div','',top,'deckBrand')
  node('strong','Foundry',brand)
  const phase=node('span','',brand);phase.setAttribute('role','status')
  const search=node('input','',top)
  search.type='search';search.placeholder='Type to find anything';search.setAttribute('aria-label','Find a design by name or SKU')
  const tabs=node('div','',top,'deckTabs')
  const filters=['All','Current','Prototypes'].map(value=>button(value,()=>{filter=value;filterList()},false,tabs))
  const walk=button('Step away',leave,false,top)

  const wheel=node('nav','',deck,'deckArc');wheel.setAttribute('aria-label','Categories')
  const spokes=groups.map(name=>{
    const b=button('',()=>{chooseGroup(name)},false,wheel)
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(glyphs[name]||glyphs.other)+'"/></svg>'
    node('span',name==='All'?'All designs':name,b);b.tally=node('em','',b)
    return b
  })

  const side=node('aside','',deck,'deckSide'),text=node('div','',side,'deckText'),name=node('h2','',text),code=node('p','',text,'deckCode'),facts=node('dl','',text),about=node('p','',text,'deckAbout')
  const details=node('div','',text,'deckDetails'),demoPanel=node('div','',details,'fanControls')
  const modes=['Deflated','Inflate','Unlit','Lit','Wind','Deflate']
  const controls=modes.map((label,mode)=>button(label,()=>{
    const demo=room.exhibit.demo
    demo.mode=mode;demo.elapsed=0
    if(mode===2||mode===3)demo.night=mode===3
    refresh()
  },false,demoPanel))
  const lighting=button('',()=>{const demo=room.exhibit.demo;demo.night=!demo.night;refresh()},false,demoPanel)
  const pressure=node('span','',demoPanel)
  function reflectDemo(demo){
    const text=Math.round(samplePose(demo.mode,demo.elapsed).factor*100)+'% full'
    if(pressure.textContent!==text)pressure.textContent=text
  }
  const note=node('p','',details),credit=node('span','',details)
  function link(label,url,parent){
    const a=node('a',label,parent)
    a.href=url;a.target='_blank';a.rel='noopener noreferrer'
    return a
  }
  const pull=link('','',details),feedback=link('GitHub feedback ↗','',details)
  link('Submit a design PR ↗',repoLink+'/compare',details)
  const action=button('Materialize',()=>{
    const ex=room.exhibit
    if(ex?.stage===3){
      if(ex.vehicle)game.startTestDrive()
      else if(ex.feature===STOP){startSigns();refresh()}
    }else if(game.materialize()){sound('scan');showWall(false);refresh()}
  },true,side)
  action.classList.add('deckGo')
  const more=button('Back to the designs',()=>{if(game.clearFoundry()){sound('scan');refresh()}},false,side)

  const shelf=node('div','',deck,'deckShelf'),shelfTop=node('div','',shelf,'deckShelfTop'),count=node('span','',shelfTop)
  const wallButton=button('See them all',()=>showWall(!wall),false,shelfTop)
  const ribbon=node('div','',shelf,'deckRibbon');ribbon.setAttribute('role','group');ribbon.setAttribute('aria-label','Designs')
  const hint=node('small','Drag to turn  ·  ← → designs  ·  ↑ ↓ categories  ·  Enter materializes  ·  just type to search',shelf)

  let filter='All',group='All',list=deckDesigns,wall=false,dirty=true,previousX=null,still=0,time=0,edition,free,size,width,height,ratio,step,measured
  const locked=()=>!!game.scan||room.exhibit?.stage===3

  // Small pictures are made one at a time, when their card comes into sight, and kept.
  const pictures=new Map(),wanted=new Set(),cards=new Map()
  const watcher=new window.IntersectionObserver(seen=>{for(const e of seen)wanted[e.isIntersecting?'add':'delete'](e.target.design)},{root:ribbon,rootMargin:'120px'})
  function picture(){
    for(const d of wanted){
      wanted.delete(d)
      if(pictures.get(d.sku).done)continue
      pictures.get(d.sku).done=true;view.projection.preview(d,d.vehicle?.92:.55,pictures.get(d.sku))
      return
    }
  }
  function fill(){
    watcher.disconnect();wanted.clear();cards.clear();ribbon.replaceChildren()
    let last=''
    for(const d of [...list].sort((a,b)=>group==='All'?groups.indexOf(a.group)-groups.indexOf(b.group):0)){
      if(group==='All'&&d.group!==last)node('h3',last=d.group,ribbon)
      const card=button('',()=>{showWall(false);pick(d.sku)},false,ribbon)
      if(!pictures.has(d.sku)){const p=document.createElement('canvas');p.width=240;p.height=160;pictures.set(d.sku,p)}
      card.append(pictures.get(d.sku));node('span',d.label,card);card.design=d;cards.set(d.sku,card);watcher.observe(card)
      if(d.prototype)card.classList.add('prototype')
    }
    if(!list.length)node('p','Nothing found. Try another word.',ribbon)
    list=[...cards.values()].map(c=>c.design)
  }
  // The shelf bends around the viewer.
  function bend(){
    const mid=ribbon.scrollLeft+ribbon.clientWidth/2,half=ribbon.clientWidth/2||1
    for(const c of cards.values()){
      const d=(c.offsetLeft+c.offsetWidth/2-mid)/half
      c.style.transform=wall||Math.abs(d)>1.4?'':'perspective(900px) translateY('+(-24*d*d).toFixed(1)+'px) rotateY('+(-34*d).toFixed(1)+'deg)'
    }
  }
  function centre(now){
    const card=cards.get(room.exhibit?.sku)
    for(const c of cards.values())c.setAttribute('aria-pressed',String(c===card))
    if(card&&!wall)ribbon.scrollTo({left:card.offsetLeft+card.offsetWidth/2-ribbon.clientWidth/2,behavior:now||reduced?'instant':'smooth'})
    bend()
  }
  function showWall(value){
    if(wall===value)return
    wall=value&&!locked();deck.classList.toggle('wall',wall);wallButton.textContent=wall?'Close':'See them all'
    ribbon.scrollTop=0;centre(true);dirty=true
    if(wall)cards.get(room.exhibit?.sku)?.scrollIntoView({block:'center'})
  }
  function refresh(){
    const ex=room.exhibit,busy=!!game.scan,solid=ex?.stage===3&&!busy
    phase.textContent=busy?game.scan.reverse?'Dematerializing':'Materializing':solid?'Materialized':ex?'Hologram ready':'No matches'
    deck.classList.toggle('solid',!!solid);deck.classList.toggle('busy',busy)
    name.textContent=ex?.label||'Nothing found'
    edition=community.snapshot
    const trial=solid&&ex.feature===STOP&&!features.available(STOP)
    details.hidden=!solid
    if(ex&&measured!==ex.sku){
      const obj=view.projection.display(ex)
      let triangles=0;obj.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index||o.geometry.attributes.position).count/3})
      const known=factsOf(ex,obj.userData,triangles)
      code.textContent=(known.latin?known.latin+'  ·  ':'')+ex.sku+(ex.prototype?'  ·  Prototype':'')
      facts.replaceChildren();for(const [k,v] of known.rows){node('dt',k,facts);node('dd',v,facts)}
      about.textContent=known.about;text.scrollTop=0;measured=ex.sku
    }
    if(solid){
      const demo=ex.demo
      demoPanel.hidden=!demo;note.hidden=!!demo
      if(demo){
        controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===demo.mode)))
        lighting.textContent=demo.night?'Day view':'Night view';reflectDemo(demo)
      }
      const record=edition.feedback[ex.sku]
      note.textContent=ex.vehicle?'Exit the car to return here.':trial?'Try these signs in town for five minutes.':
        ex.feature===STOP?'These signs are active in town.':'Step away to walk around this design.'
      credit.textContent=record?.contributor?'By @'+record.contributor:''
      pull.hidden=!record?.pr
      if(record?.pr){pull.href=repoLink+'/pull/'+record.pr;pull.textContent='PR #'+record.pr+' ↗'}
      feedback.href=record?issueLink(ex.sku):issueUrl(ex.sku,ex.label,ex.prototype?'Prototype':'Current design','Procedural Asset Foundry')
      feedback.textContent=record?'GitHub #'+record.issue+(record.votes==null?'':' · '+record.votes+' votes')+' ↗':'GitHub feedback ↗'
    }
    action.hidden=solid&&!ex.vehicle&&!trial
    action.disabled=!ex||busy
    action.textContent=busy?phase.textContent:trial?'Try in town':solid?'Test drive':'Materialize'
    more.hidden=!solid
    walk.disabled=busy
    for(const part of [wheel,shelf,search,tabs])part.inert=locked()
    const at=list.findIndex(d=>d.sku===ex?.sku)
    count.textContent=(group==='All'?search.value?'Found':'All designs':group)+'   '+(at<0?0:at+1)+' / '+list.length
    for(const b of filters)b.setAttribute('aria-pressed',String(b.textContent===filter))
    dirty=true
  }
  function pick(sku){
    if(locked()||room.exhibit?.sku===sku)return
    game.previewDesign(sku);sound('blip');refresh();centre()
  }
  function choose(step){
    if(!list.length)return
    const at=list.findIndex(d=>d.sku===room.exhibit?.sku)
    pick(list[(at+step+list.length)%list.length].sku)
  }
  function chooseGroup(name){
    if(locked())return
    group=name;sound('blip');filterList()
  }
  function changeGroup(step){
    const open=groups.filter((g,i)=>!spokes[i].disabled)
    chooseGroup(open[(open.indexOf(group)+step+open.length)%open.length])
  }
  function filterList(){
    const matches=findDesigns(filter,null,search.value)
    if(!matches.some(d=>d.group===group))group='All'
    list=group==='All'?matches:matches.filter(d=>d.group===group)
    const active=groups.indexOf(group)
    // They turn like a wheel, so the last one is next to the first.
    spokes.forEach((b,i)=>{
      const n=i?matches.filter(d=>d.group===groups[i]).length:matches.length
      b.tally.textContent=n;b.disabled=!n;b.setAttribute('aria-pressed',String(i===active));let k=(i-active+groups.length)%groups.length;if(k>groups.length/2)k-=groups.length;b.style.setProperty('--k',k)
    })
    fill()
    if(!locked()&&!list.some(d=>d.sku===room.exhibit?.sku))game.previewDesign(list[0]?.sku)
    refresh();centre(true)
    if(!wide())spokes[active].scrollIntoView({inline:'center',block:'nearest'})
  }
  function rotate(delta){
    if(!delta||!room.exhibit)return
    game.rotateDesign(delta);still=4;dirty=true
  }
  search.oninput=()=>{group='All';filterList()}
  ribbon.onscroll=bend
  ribbon.addEventListener('wheel',e=>{if(!wall&&!e.deltaX){e.preventDefault();ribbon.scrollLeft+=e.deltaY}},{passive:false})
  // After a click the keys go back to the hologram, so Enter materializes it.
  deck.addEventListener('click',e=>{if(e.detail&&game.atComputer&&e.target.closest('button'))canvas.focus({preventScroll:true})})
  let turned=0
  wheel.addEventListener('wheel',e=>{e.preventDefault();if(performance.now()-turned>110&&e.deltaY){turned=performance.now();changeGroup(Math.sign(e.deltaY))}},{passive:false})
  function move(e){
    if(!game.atComputer||e.target!==canvas||!canvas.hasPointerCapture(e.pointerId)){previousX=null;return}
    if(previousX!==null)rotate((e.clientX-previousX)*.011)
    previousX=e.clientX
  }
  function key(e){
    if(e.key==='Escape'){
      e.preventDefault()
      if(game.scan)return
      if(wall)showWall(false)
      else if(search.value&&!locked()){search.value='';filterList();search.blur()}
      else leave()
      return
    }
    const typing=e.target===search,step={ArrowRight:1,ArrowDown:1,PageDown:1}[e.key]||-1
    if(/^(ArrowLeft|ArrowRight)$/.test(e.key)&&!(typing&&search.value)){
      e.preventDefault()
      if(locked()||e.shiftKey)rotate(step*Math.PI/12)
      else choose(step)
    }else if(/^(ArrowUp|ArrowDown|PageUp|PageDown)$/.test(e.key)&&!wall&&!locked()){e.preventDefault();changeGroup(step)}
    else if(e.key==='Enter'&&(typing||e.target===canvas||e.target===document.body)&&!action.hidden&&!action.disabled){e.preventDefault();search.blur();showWall(false);action.click()}
    else if(e.code==='KeyF'&&!e.repeat&&room.exhibit?.stage===3)game.startTestDrive()
    else if(!typing&&!locked()&&!e.repeat&&/^[a-z0-9]$/i.test(e.key))search.focus({preventScroll:true})
  }
  const wide=()=>window.innerWidth>=900&&window.innerHeight>=520
  function begin(){
    clear()
    game.atComputer=true;document.body.classList.add('usingDeck');deck.hidden=false
    deck.classList.remove('open');void deck.offsetWidth;deck.classList.add('open')
    free=size=width=null;dirty=true;sound('scan')
    refresh();centre(true);canvas.focus({preventScroll:true})
  }
  function leave(){
    clear();showWall(false)
    game.atComputer=false;document.body.classList.remove('usingDeck');deck.hidden=true;previousX=null
    if(room.exhibit)view.projection.preview(room.exhibit,room.exhibit.vehicle?.92:.43)
    canvas.focus({preventScroll:true});view.dirty=true
  }
  function dispose(){
    if(game.atComputer)leave()
    watcher.disconnect();deck.remove();window.removeEventListener('pointermove',move)
  }
  // Where nothing covers the hologram, in screen points: left, top, right, bottom.
  function space(){
    const w=width,h=height,solid=locked()
    return wide()?[arc.x+190,70,w-350,h-(solid?40:190)]:[0,118,w,h-(solid?270:352)]
  }
  function mount(){
    if(!game.atComputer||!size)return
    const ex=room.exhibit,obj=ex&&view.projection.display(ex),t=game.projection,box=side.getBoundingClientRect()
    pen.setTransform(ratio,0,0,ratio,0,0)
    drawHud(pen,{w:width,h:height,eye:view.eye,size:ex&&obj.userData.dimensions,scale:obj?.userData.scale||1,measure:!obj?.userData.real,angle:ex?.angle||0,time,solid:ex?.stage===3&&!game.scan,
      scan:game.scan?clamp((t-.76)/2.24):-1,title:ex&&!wall&&wide()?[box.left+4,box.top+26]:null,arc:wide()&&!locked()?{...arc,step,y:height*.46,span:groups.length}:null})
    if(game.scan)action.style.setProperty('--done',Math.round(clamp((t-.76)/2.24)*100)+'%')
  }
  function update(dt){
    const w=window.innerWidth,h=window.innerHeight
    if(w!==width||h!==height){
      width=w;height=h;ratio=Math.min(2,window.devicePixelRatio||1);step=Math.min(47,(h-270)/groups.length);wheel.style.setProperty('--step',step+'px');lines.width=w*ratio;lines.height=h*ratio;free=size=null;dirty=true;centre(true)
    }
    time+=reduced?0:dt;picture()
    if(game.scan){
      game.advanceFoundry(reduced?2:dt);dirty=true
      if(!game.scan){
        if(!room.exhibit)filterList()
        else refresh()
        const focus=action.hidden?more:action
        focus.focus({preventScroll:true})
      }
    }
    still=Math.max(0,still-dt)
    // It turns slowly by itself until someone takes hold of it.
    if(!reduced&&!still&&!game.scan&&previousX===null&&room.exhibit)game.rotateDesign(dt*.22)
    const demo=room.exhibit?.demo
    if(demo&&!game.scan&&(demo.mode===4&&!reduced||demo.mode===1&&demo.elapsed<8||demo.mode===5&&demo.elapsed<12)){demo.elapsed+=dt;reflectDemo(demo);dirty=true}
    if(edition!==community.snapshot)refresh()
    if(reduced&&!dirty&&view.loaded)return
    dirty=false
    // The view glides from one design to the next.
    const goal=space(),d=room.exhibit?view.projection.display(room.exhibit).userData.dimensions:{x:2,y:1.7,z:4},big=[Math.max(.8,Math.hypot(d.x,d.z)),d.y],k=reduced||!size?1:1-Math.exp(-dt*7)
    free=(free||goal).map((v,i)=>lerp(v,goal[i],k));size=(size||big).map((v,i)=>lerp(v,big[i],k))
    return view.projection.vantage(size,w,h,free)
  }
  window.addEventListener('pointermove',move)
  hint.hidden=!matchMedia('(pointer:fine)').matches
  // The bird of this world is the first thing one sees here.
  if(!room.exhibit)game.previewDesign(deckDesigns.find(d=>d.species==='eagle').sku)
  filterList()
  if(room.exhibit)view.projection.preview(room.exhibit,.92)
  return {begin,key,update,mount,dispose}
}
