// One menu shell for every page: the sections stay in sight, so switching
// pages never needs Back. main.js passes its helpers in as deps.

const SECTIONS=[
  {id:'quick',label:'Quick'},
  {id:'go',label:'Go'},
  {id:'you',label:'You'},
  {id:'world',label:'World'},
  {id:'settings',label:'Settings'},
  {id:'help',label:'Help'},
]
const PAGES=[
  {key:'quick',section:'quick',label:'Quick settings',act:'quick',ids:['quick']},
  {key:'towns',section:'go',label:'Search a town or address',act:'towns',ids:['towns']},
  {key:'explore',section:'go',label:'Places to explore',act:'explore',ids:['explore','place']},
  {key:'map',section:'go',label:'Map & directions',act:'map',ids:['map']},
  {key:'planner',section:'go',label:'Road trip',act:'planner',ids:['planner']},
  {key:'landmarks',section:'go',label:'Wikipedia landmarks',act:'landmarks',ids:['wiki','article']},
  {key:'tour',section:'go',label:'Playground tour',act:'tour',ids:['tour']},
  {key:'search',section:'go',label:'Search names',act:'search',ids:['namesearch']},
  {key:'metro',section:'go',label:'Metro map & trains',ids:['metro']},
  {key:'builder',section:'you',label:'Change your look',act:'builder',ids:['builder']},
  {key:'you',section:'you',label:'Play mode and traffic',ids:['you']},
  {key:'souvenirs',section:'you',label:'Souvenirs',act:'souvenirs',ids:['souvenirs']},
  {key:'sky',section:'world',label:'Sky & weather',act:'sky',ids:['sky']},
  {key:'flights',section:'world',label:'Flights',act:'flights',ids:['flights']},
  {key:'radio',section:'settings',label:'Sound & radio',act:'radio',ids:['radio','voices']},
  {key:'display',section:'settings',label:'Display & controls',act:'display',ids:['display']},
  {key:'welcome',section:'help',label:'What is Anytown?',act:'welcome',ids:['welcome']},
  {key:'fresh',section:'help',label:'Start a new game',act:'fresh',ids:['fresh']},
  {key:'help',section:'help',label:'Controls & credits',act:'help',ids:['help']},
  {key:'inside',section:'help',label:'How it works',act:'inside',ids:['inside']},
  {key:'contribute',section:'help',label:'Suggest or build a place',act:'contribute',ids:['contribute']},
]
const pageFor=id=>PAGES.find(p=>p.ids.includes(id))

// The page list shrinks in the special places, to what worked there before.
function available(page,ctx){
  if(ctx.deck)return false
  if(page.key==='tour')return ctx.anytown&&!ctx.transit
  if(page.key==='search')return ctx.wall&&!ctx.transit
  if(page.key==='metro')return ctx.transit
  if(ctx.transit)return ['quick','towns','you','sky','radio','display','help','inside'].includes(page.key)
  if(page.key==='planner'&&ctx.walking)return false
  return true
}

const MENU_CSS=`
#panelTitle:focus{outline:none}
#menuNav{display:none}
#panel.menuOpen[open]{display:grid}
#panel.menuOpen{grid-template-columns:248px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"head head" "nav contents" "foot foot";width:min(1040px,96vw);max-height:94dvh;overflow:hidden;padding:0}
#panel.map.menuOpen{width:min(1180px,97vw)}
#panel.metro.menuOpen{width:min(1220px,97vw)}
#panel.menuOpen .panelhead{grid-area:head;padding:18px 22px 0;margin-bottom:12px}
#panel.menuOpen #contents{grid-area:contents;overflow-y:auto;min-height:0;padding:6px 22px 18px;align-content:start}
#panel.menuOpen #feedback{grid-area:foot;margin:0 22px 12px}
#panel.menuOpen #menuNav{display:flex;flex-direction:column;gap:12px;grid-area:nav;min-height:0;overflow-y:auto;border-right:1px solid #ffffff24;background:#0d1319;padding:18px 14px}
#menuNav button{min-height:44px;border-radius:11px;padding:9px 13px;border:1px solid #ffffff30;background-color:#222f38;text-align:left;font-weight:600;justify-content:flex-start;color:#fff9e8}
#menuNav button:hover{background:#354953}
#menuNav button.primary{background:var(--orange);color:#12181d;border-color:#ffd08e}
#menuNav button.primary:hover{background:#ffc675}
#menuNav .menuTop{display:grid;gap:10px}
#menuNav .menuPlace{margin:0;color:#ffc173;font-weight:700;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#menuNav .menuResume{display:grid;gap:8px}
#menuNav .menuSections{display:grid;gap:2px}
#menuNav .menuPage{font-size:15px}
#menuNav .menuSection{min-height:38px;background:transparent;border-color:transparent;text-transform:uppercase;font-style:italic;font-weight:950;letter-spacing:-.02em;font-size:15px;color:#f4f4eb}
#menuNav .menuSection:hover{background:#ffffff14}
#menuNav .menuSection.current{color:#ffc173;box-shadow:inset 4px 0 0 var(--orange);background:#ffffff12}
#menuNav .menuPages{display:grid;gap:10px;min-width:0}
#panel.menuOpen input::placeholder{color:#bec9ce}
#panel.menuOpen #contents form+label{flex-wrap:wrap;gap:10px}
#panel.menuOpen #contents form+label select{flex:1;min-width:9rem}
@media(min-width:761px){
 #panel.menuOpen{height:min(800px,94dvh)}
 #menuNav .menuPages{overflow-y:auto;padding:5px;margin:-5px}
 #menuNav .menuTop,#menuNav .menuSections{flex:none}
}
@media(min-width:761px) and (max-height:640px){
 #panel.menuOpen #menuNav{gap:8px;padding:10px}
 #menuNav .menuSections{grid-template-columns:1fr 1fr}
 #menuNav .menuSection{padding:5px 9px;min-height:32px;font-size:14px}
 #menuNav .menuPlace{display:none}
}
#menuNav .menuGroup{display:grid;gap:6px;align-content:start}
#menuNav .menuGroup[hidden]{display:none}
#menuNav .menuPage[aria-current="page"]{background:var(--orange);color:#12181d;border-color:#ffd08e}
#menuNav .quiet{opacity:.72;font-size:13px;min-height:38px;background:transparent}
#menuNav .quiet:hover{opacity:1}
@media(max-width:760px){
#panel.menuOpen{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto auto;grid-template-areas:"head" "contents" "nav" "foot";width:96vw;height:94dvh}
#panel.map.menuOpen,#panel.metro.menuOpen{width:96vw}
#panel.menuOpen .panelhead{padding:14px 16px 0;margin-bottom:10px}
#panel.menuOpen #contents{padding:6px 16px 12px}
#panel.menuOpen #menuNav{border-right:0;border-top:1px solid #ffffff2a;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));overflow:visible}
#menuNav .menuTop{display:flex;align-items:center;gap:10px}
#menuNav .menuPlace{flex:1}
#menuNav .menuResume{display:flex;flex:none}
#menuNav .menuSections{display:flex;gap:6px}
#menuNav .menuSection{flex:1;justify-content:center;padding:9px 4px;font-size:13px;border:1px solid #ffffff30;background-color:#222f38}
#menuNav .menuSection.current{box-shadow:inset 0 -4px 0 var(--orange)}
#menuNav .menuGroup{display:flex;gap:6px;overflow-x:auto;padding:4px;scroll-padding:4px}
#menuNav .menuPage{flex:0 0 auto;width:max-content;white-space:nowrap}
}
@media(max-width:760px) and (max-height:480px){
 #panel.menuOpen .panelhead{padding:4px 12px;margin:0}
 #panel.menuOpen #menuNav{gap:2px;padding:4px 10px}
 #menuNav .menuPlace{display:none}
 #menuNav .menuTop{position:absolute;right:68px;top:5px}
 #menuNav .menuSection,#menuNav .menuPage{min-height:34px;padding:5px 8px}
}
`

export function createMenu(deps){
  let nav,placeEl,resumeBtn,exitBtn,sectionsEl,pagesEl
  const groups={},pageBtns={},sectionBtns={}
  let quietFoundry,quietWorkshop,currentId='',lastKey=''

  function contextOf(){
    const g=deps.game()
    if(!g)return {}
    return {transit:!!g.transit,falls:!!g.world.falls,walking:!!g.walking,deck:!!g.returnToDeck,
      wall:!!deps.atWall(),anytown:g.world.id==='country',foundry:!!g.world.foundry,workshop:!!deps.kiosk(),place:g.world.name||''}
  }
  function youPage(){
    deps.show('You','you')
    const g=deps.game(),p=deps.profile()
    if(g.returnToDeck)return
    if(g.transit){
      deps.go('Return to starting point',()=>g.recover('Back at street level'),true)
      return
    }
    deps.go('Change your look',()=>deps.act('builder'))
    if(p.flags?.jetpack)deps.go(p.jet?'Take off the jetpack':'Put on the jetpack',()=>{deps.act('jetpack');youPage()})
    if(g.world.falls){
      deps.go(g.world.water?'Return to the first viewpoint':'Return to the footbridge',()=>deps.standAtFalls(0))
      deps.go('Restore sunset',()=>deps.restoreSunset())
    }else{
      const mode=deps.node('label','Play mode')
      deps.options(mode,[deps.walkingMode,'Explore'],v=>{
        g.configurePlay(v)
        youPage()
      },p.mode||'Explore')
    }
    if(g.walking){
      deps.node('small','No cars. Walk with WASD, fly with Y and press T to walk below the drone.')
      deps.go(g.drone?'Return to walker':'Launch drone',()=>deps.act('drone'))
    }else{
      deps.node('small','Explore a living town, drive, walk and fly. Choose Walk & drone for car-free streets.')
      deps.options(deps.node('label','Traffic'),['Off','Light','Busy'],v=>g.configurePlay(p.mode||'Explore',v),p.traffic||'Light')
    }
    if(g.walking)deps.go('Return to starting point',()=>g.recover('Back at the starting point',false))
    else deps.go('Return to starting car',()=>g.recover('Back at the car'))
  }
  function openSection(id){
    if(id==='you'){
      const {transit,falls,deck}=contextOf()
      return transit||falls||deck?youPage():deps.act('builder')
    }
    if(id==='quick')return deps.act('quick')
    if(id==='go')return contextOf().transit?deps.metroPanel():deps.act('towns')
    if(id==='world')return deps.act('sky')
    if(id==='settings')return deps.act('radio')
    return deps.act('help')
  }
  function openPage(page){
    if(page.key==='you')return youPage()
    if(page.key==='metro')return deps.metroPanel()
    if(page.key==='explore'&&currentId==='place'){
      const back=deps.shelf()
      if(back)return back()
    }
    return deps.act(page.act)
  }
  function buildNav(){
    if(nav)return
    const style=document.createElement('style')
    style.textContent=MENU_CSS
    document.head.append(style)
    deps.$('panelTitle').tabIndex=-1
    nav=deps.node('nav','',deps.panel)
    nav.id='menuNav'
    nav.setAttribute('aria-label','Menu')
    const top=deps.node('div','',nav,'menuTop')
    placeEl=deps.node('p','',top,'menuPlace')
    const resumeWrap=deps.node('div','',top,'menuResume')
    resumeBtn=deps.button('Resume',()=>deps.close(),true,resumeWrap)
    exitBtn=deps.go('Exit test drive',()=>deps.game().leave(),false,resumeWrap)
    exitBtn.hidden=true
    sectionsEl=deps.node('div','',nav,'menuSections')
    sectionsEl.setAttribute('role','group')
    sectionsEl.setAttribute('aria-label','Menu sections')
    for(const section of SECTIONS){
      const b=deps.button(section.label,()=>openSection(section.id),false,sectionsEl)
      b.className='menuSection'
      b.dataset.menuSection=section.id
      sectionBtns[section.id]=b
    }
    pagesEl=deps.node('div','',nav,'menuPages')
    for(const section of SECTIONS){
      const group=deps.node('div','',pagesEl,'menuGroup')
      group.dataset.menuGroup=section.id
      group.setAttribute('role','group')
      group.setAttribute('aria-label',section.label+' pages')
      groups[section.id]=group
    }
    for(const page of PAGES){
      const b=deps.button(page.label,()=>openPage(page),false,groups[page.section])
      b.className='menuPage'
      b.dataset.menuPage=page.key
      pageBtns[page.key]=b
    }
    const film=deps.button('Watch the opening',()=>deps.act('opening'),false,groups.help)
    film.className='menuPage quiet'
    film.dataset.menuPage='opening'
    const front=deps.button('Title screen',()=>deps.act('front'),false,groups.help)
    front.className='menuPage quiet'
    front.dataset.menuPage='front'
    quietFoundry=deps.button('Procedural Asset Foundry',()=>deps.enterWarehouse(),false,groups.help)
    quietFoundry.className='menuPage quiet'
    quietFoundry.dataset.menuPage='foundry'
    quietWorkshop=deps.button('Anytown Workshop',()=>deps.kiosk()?.counter(),false,groups.help)
    quietWorkshop.className='menuPage quiet'
    quietWorkshop.dataset.menuPage='workshop'
    deps.panel.insertBefore(nav,deps.box)
  }
  // After a page builds: point its Back button at its section, and land focus
  // on the title unless the page or the rail already has it.
  function afterShow(page){
    if(!deps.panel.open||!deps.panel.classList.contains('menuOpen'))return
    for(const b of deps.box.querySelectorAll('button')){
      if(b.textContent.trim()!=='Back')continue
      b.classList.remove('primary')
      b.onclick=()=>openSection(page.section)
    }
    const active=document.activeElement
    if(deps.box.contains(active)||nav.contains(active))return
    deps.$('panelTitle').focus({preventScroll:true})
  }
  function sync(id){
    buildNav()
    if(currentId!==id||id==='explore')deps.box.scrollTop=0
    currentId=id
    const page=pageFor(id)
    if(!page){
      deps.panel.classList.remove('menuOpen')
      return false
    }
    const ctx=contextOf()
    deps.panel.classList.add('menuOpen')
    deps.$('back').hidden=true
    placeEl.textContent=ctx.place||''
    placeEl.hidden=!ctx.place
    resumeBtn.textContent=deps.onTitle()?'Title screen':'Resume'
    exitBtn.hidden=!ctx.deck
    sectionsEl.hidden=ctx.deck
    pagesEl.hidden=ctx.deck
    nav.dataset.section=page.section
    lastKey=page.key
    for(const section of SECTIONS){
      const on=section.id===page.section
      sectionBtns[section.id].classList.toggle('current',on)
      if(on)sectionBtns[section.id].setAttribute('aria-current','true')
      else sectionBtns[section.id].removeAttribute('aria-current')
      // A section with one page needs no page list: its tab already opens it.
      groups[section.id].hidden=section.id!==page.section||PAGES.filter(p=>p.section===section.id).length<2
    }
    for(const def of PAGES){
      const b=pageBtns[def.key]
      b.hidden=!available(def,ctx)
      if(def.key===page.key)b.setAttribute('aria-current','page')
      else b.removeAttribute('aria-current')
    }
    quietFoundry.hidden=!(ctx.foundry&&!ctx.transit&&!ctx.deck)
    quietWorkshop.hidden=!(ctx.workshop&&!ctx.transit&&!ctx.deck)
    if(!ctx.deck)pageBtns[page.key].scrollIntoView({block:'nearest',inline:'nearest'})
    Promise.resolve().then(()=>afterShow(page))
    return true
  }
  function openLast(){
    const ctx=contextOf()
    if(ctx.deck)return youPage()
    const page=PAGES.find(p=>p.key===(lastKey||'quick'))
    if(page&&available(page,ctx))return openPage(page)
    youPage()
  }
  return {sync,openLast,youPage}
}
