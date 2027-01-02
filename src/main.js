import {survey} from './curbs.js'
import {fallsPark,lookouts} from './falls.js'
import {bundledWater,districtWater,siteById,siteWorld,waterSites} from './water-sites.js'
import {waterModel} from './waterworks.js'
import {dry,loadHomes,shoreline} from './locale.js'
import {baseSpot,joint,ladderFor,length as wallLength,locationOf,nameHeight,nameSpot,title as wallTitle} from './wall.js'
import {roster} from './inscriptions.js'
import {Souvenirs,caption,fileName} from './rubbing.js'
import {renderSheet,rubFor,rubbingStage,sheetCanvas} from './rubbing-view.js'
import {Mementos,kinds,visitors} from './mementos.js'
import {NameIndex,placeOf} from './name-search.js'
import {closestStation,installMetro,startAtMetro,departures,facingTrain,requestService,toggleSeat} from './metro.js'
import {levelOf,groundY,poolRibbon,setRelief} from './elevation.js'
import {vista} from './land.js'
import {Vector3} from 'three'
import screenUI from './screen.html'
import {Renderer,lightings} from './render.js'
import {Actors,disposeObject} from './actors.js'
import {Wake} from './wake.js'
import {Corn} from './crops.js'
import {Crops} from './farm.js'
import {CameraRig} from './camera.js'
import {addWater,prepare,stopSign,closestRoad,route,clearSpot,blocked,onRoad} from './world.js'
import {nameSign} from './roads.js'
import {countryside} from './county.js'
import {titleScreen,firstHints} from './title.js'
import {stations as ownStations} from './score.js'
import {keep,note,recall,settle} from './resume.js'
import {linkedSpot,spotLink} from './spot-link.js'
import {NoonWhistle} from './whistle.js'
import {howTo,wear,wears} from './jetpack.js'
import {builtins,embeddedMap,readPack,fromOverpass,coordinates,mapDates} from './maps.js'
import {Simulation,newProfile,weather,styles,rentalPrice} from './simulation.js'
import {lowest} from './county-lines.js'
import {walkingMode,ride} from './traffic.js'
import {loadGasPrices,gasPrices,stateCodeAt} from './gasprices.js'
import {loadJackpots,lotteryAt} from './lotteries.js'
import {distanceSigns,jackpotBoards} from './roadside.js'
import {turbineAlongRay,turbineFacts,groundFar} from './energy.js'
import {fetchFlock,plateCard,plateFacts,plateLinks,cameraAlongRay} from './flock.js'
import {Guide,installTours,FILLER} from './tours.js'
import {Wildlife} from './wildlife.js'
import {Pigeons} from './pigeons.js'
import {Spectaculars} from './spectaculars.js'
import {Crowd} from './crowd.js'
import {Throng,cheer} from './throng.js'
import {Fireworks} from './fireworks.js'
import {Lightning} from './lightning.js'
import {PartySound} from './party-sound.js'
import {gathering,newYear} from './new-year.js'
import {Railroad} from './railroad.js'
import {skuFor,issueUrl} from './skus.js'
import {ANIMALS,REGIONS,animalById,regionOf} from './animals.js'
import {densify,buildSchedule,secondsToCue,CRUISE,sideWord} from './tour-route.js'
import tourData,{tourAudio} from './tour-data.js'
import {Sound} from './sound.js'
import {icon} from './icons.js'
import {RoadMap} from './map-view.js'
import {distance,clamp,inside,direction,turn,forward} from './math.js'

import {addressOf,recordedAddress} from './address.js'
import {Limits,Voice,nextStreet,placeLine,placeName} from './gps.js'
import {startSurvey,capture,rearView,guidance,nextTurn,parkingGuides,locatorLines,buildingAlongRay} from './instruments.js'
import {identifySky,utcOffset} from './sky.js'
import {moments,nextEclipse,wayTo} from './moments.js'
import {seasonDay} from './season.js'
import {setClockSign} from './clocksign.js'
import {autumn,leaves,setTreeSeason} from './props.js'
import {defaultAppearance} from './people.js'
import {Airspace,offset} from './aircraft.js'
import {Flags} from './flags.js'
import {departure} from './ramp.js'
import {cockpit} from './cockpit.js'
import {Districts} from './travel.js'
import {wikiKey,nearby,summary} from './wiki.js'
import {guideUrl,kinds as placeKinds,metaOf,places,regions,repository,suggestUrl} from './places.js'
import {installPlaques} from './plaques.js'
import {search,scan,km,position,mapPoint,decodePlace,formatLatLon,weatherAlerts} from './geography.js'

import {marine} from './sea.js'
import {LiveWeather,defaultUnits,units,weather as skies} from './climate.js'
import {community,features,workshopLink,STOP} from './community.js'
import {catalog,deckDesigns} from './workshop.js'
import {BAY,inBay,monitor,welcome} from './foundry.js'
import {deckComputer} from './deck-computer.js'
import {showroom} from './showroom.js'
import {createMenu} from './menu.js'
const liveWeather=new LiveWeather()
let seaRequest
// A friend's link set the time and weather; live weather waits until the player changes it or goes somewhere else.
let sentMoment=false
let trip,abort,loading,air,wake,flags,wildlife,pigeons,spectaculars,crowd,throng,fireworks,lightning,partySound,railroad,kiosk,deck
function cancelPanel(){
  abort?.abort()
  loading?.stop()
  loading=null
  abort=new AbortController()
}
const $=id=>document.getElementById(id)
const canvas=$('game'),status=$('status')
canvas.insertAdjacentHTML('afterend',screenUI)
const panel=$('panel'),box=$('contents')
for(const el of document.querySelectorAll('[data-i]'))el.innerHTML=icon(el.dataset.i)
const params=new URLSearchParams(location.search),qa=params.has('qa')
const previewPoint=params.has('coords')?document.createElement('output'):null
if(previewPoint){
  previewPoint.className='pill'
  previewPoint.style.cssText='position:absolute;left:12px;top:45%;padding:0 12px;pointer-events:none'
  $('hud').append(previewPoint)
}
const visit=workshopLink(params,catalog)
const directWarehouse=params.has('foundry')||location.pathname.endsWith('/Anytown-Foundry.html')
community.load([...catalog,...deckDesigns])
features.developer=qa&&params.has('unlock')
const audio=new Sound(),keys=new Set(),touch={x:0,z:0}
let profile=newProfile(),game,view,actors,cam,map,corn,crops,last=0,radar=0,then=0,seq='',panelPage='',lastCam=null,lastFlyHud=0,downAt=null
const held=key=>keys.has(key)
let opening,tips,startTitle=false
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const storageKey='anytown-v1'
try{profile={...profile,...JSON.parse(localStorage.getItem(storageKey)||'{}')}}catch{ /* Local file storage can be unavailable. */ }
if(params.get('walk')==='1')profile.mode=walkingMode
profile.units??=defaultUnits(navigator.language)
if(!profile.liveDefaults)Object.assign(profile,{liveWeather:location.protocol!=='file:',liveClock:true,liveDefaults:1})
// Product links open a guest session. Existing saves and live providers are
// left alone when somebody just wants to see a sample.
if(visit)profile.liveWeather=false
let fmt=units(profile.units)
function unitPicker(){
  options(node('label','Units'),['Metric','Imperial'],v=>{
    profile.units=v;fmt=units(v);save()
    if(panelPage==='sky')sky()
    else if(panelPage==='display')display()
    else if(panelPage==='quick')quick()
  },profile.units)
}
audio.music=profile.music??true
audio.tune=profile.tune
if(profile.volumes)Object.assign(audio.levels,profile.volumes)
audio.cast=profile.cast||={}
audio.tuning=profile.tuning||={}
audio.voice=profile.voice??true
let guideSession=false
const guide=new Guide(audio,text=>{
  $('tour').hidden=!text
  $('cue').textContent=text
},window.speechSynthesis,window.SpeechSynthesisUtterance,navigator.language)
const PACK_NAMES={smithsonian:'Smithsonian station',obelisk:'Washington Monument','wwii-memorial':'World War II Memorial','reflecting-pool':'Reflecting Pool','lincoln-memorial':'Lincoln Memorial','vietnam-wall':'Vietnam Veterans Memorial','white-house':'White House',capitol:'U.S. Capitol','library-congress':'Library of Congress','supreme-court':'Supreme Court'}
audio.beforeSpeech=()=>guide.stop()
guide.onFiller=tag=>{if(tag==='speed'&&game?.riding&&game.trolley)game.trolley.tour.boostUntil=game.time+18}
// Live news for the trolley driver, fetched once when first boarding (date
// only, no coordinates): Wikipedia current-events headline, on-this-day
// event and featured article. Offline it simply stays silent.
let newsTried=false
async function fetchNews(){
  if(newsTried)return;newsTried=true
  try{
    const d=new Date(),mm=String(d.getMonth()+1).padStart(2,'0'),dd=String(d.getDate()).padStart(2,'0')
    const settled=await Promise.allSettled([
      fetch(`https://en.wikipedia.org/api/rest_v1/feed/on-this-day/${d.getMonth()+1}/${d.getDate()}`).then(r=>r.json()),
      fetch(`https://en.wikipedia.org/api/rest_v1/feed/featured/${d.getFullYear()}/${mm}/${dd}`).then(r=>r.json()),
      fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&titles=${encodeURIComponent(`Portal:Current events/${d.getFullYear()} ${d.toLocaleString('en-US',{month:'long'})} ${d.getDate()}`)}&format=json&origin=*`).then(r=>r.json()),
    ])
    const val=i=>settled[i].status==='fulfilled'?settled[i].value:null
    const page=val(2)?.query?.pages&&Object.values(val(2).query.pages)[0]
    const line=page?.extract?.split('\n').find(l=>l.trim().length>40&&!/^\(|edit/i.test(l.trim()))
    const feat=val(1)?.tfa
    guide.newsInfo={
      headline:line?line.replace(/^[•\-*]\s*/,'').trim().slice(0,180):null,
      event:val(0)?.events?.[0]?.text||null,
      featured:feat?.title?`${feat.title} — ${String(feat.extract||'').split('. ')[0]}`:null,
    }
  }catch{}
}
function toggleGuide(){
  profile.guide=!profile.guide
  if(!profile.guide)guide.stop()
  save()
  game.message(profile.guide?'Tour Guide on'+(audio.enabled?'':' · N for sound'):'Tour Guide off')
}
$('replay').onclick=()=>guide.replay()
$('skip').onclick=()=>guide.stop()
$('offGuide').onclick=toggleGuide
function save(){if(visit)return;try{localStorage.setItem(storageKey,JSON.stringify(profile))}catch{game?.message('Progress will last for this tab only.')}}
function emit(key,value){
  if(key==='trolleyBoard'){guideSession=true;sound(true);fetchNews();guide.stop();guide.resetTour((game.trolley?.tour?.schedule||[]).flatMap(e=>[e.id,e.packId].filter(Boolean)))}
  if(key==='trolleyCue')guide.playCue(value)
  if(key==='rent')rentPage(value)
  if(key==='trainInfo')trainInfoPage(value)
  if(key==='trainHorn'){
    const tr=game.cars.find(c=>c.type==='train')
    const d=tr?Math.hypot(tr.x-game.focus.x,tr.z-game.focus.z):9999
    audio.horn(Math.max(0,Math.min(1,1-(d-140)/650)))
  }
  if(key==='trolleyChoice')trolleyChoice()
  if(key==='trolleyOff'){guideSession=false;guide.stop()}
  if(key==='directory')directory()
  if(key==='inscription')inscription(value)
  if(key==='rubbing')rubbing(value)
  if(key==='memento')mementoPage(value)
  if(key==='scenery')scenery()
  if(key==='driveScene'){
    close()
    game=value
    then=0
    scenery()
    document.body.classList.toggle('testDriving',!!game.returnToDeck)
    if(game.returnToDeck){
      cam.switch(game,'first')
      cam.lookUntil=0
      cam.cut=true
      frame(0)
    }else{
      standAtTerminal()
      instruments()
      hud()
      useTerminal()
    }
  }
  if(key==='metroView'){
    cam.switch(game,'first')
    cam.heading=value
    cam.aim=null
    cam.alt=.076
    cam.lookUntil=0
  }
  if(key==='metroAisle'||key==='metroDoors')cam.trainView(game.transit,key==='metroAisle'?'aisle':'doors')
  if(key==='metroTurn'){
    cam.heading+=value
    if(cam.aim!=null)cam.aim+=value
  }
  if(key==='metroMap')metroPanel()
  if(key==='portal'){
    guide.stop()
    // Look back at the ring, with the traveller in front of it.
    if(value.arrived){cam.heading=game.body.yaw+2.55;cam.lookUntil=game.time+3.5;cam.cut=true}
    const portal=$('portal');portal.classList.remove('on');void portal.offsetWidth;portal.classList.add('on')
    if(value.kind==='district'){
      loading?.stop()
      const worker=loading=new Districts(value.meta,1600)
      worker.request({x:0,z:0},()=>{},world=>{
        if(worker!==loading)return
        load(world,worker)
        game.message('Stepped through to '+value.name,6)
      },message=>game.message(message,5))
    }
  }
  if(key==='sound')audio.play(value)
  if(key==='step')audio.play('step')
  if(key==='save')save()
  if(key==='say'){audio.speak(value);$('live').textContent=value.name+' · '+value.line}
  if(key==='message')$('live').textContent=value
  if(key==='camera')cam.switch(game,value==='return'?null:value==='reset'?'block':value)
  if(key==='card'){
    const card=$('card'),[title,...rows]=card.children
    title.textContent=value.title
    rows.forEach((row,i)=>{row.textContent=value.lines[i]||''})
    card.hidden=false;card.style.animation='none';void card.offsetWidth;card.style.animation=''
    clearTimeout(card.timer);card.timer=setTimeout(()=>{card.hidden=true},6000)
    $('live').textContent=value.title+' · '+value.lines.join(' · ')
  }
  if(key==='talk'){
    show(value.name,'chat')
    node('p',value.line)
    replies(value.choices)
  }
  if(key==='place')place(value)
}
// Memorial directory
async function visitWall(){
  // The Mall water loads before the new player and Wall are ready.
  await load(await embeddedMap('washington'))
  const {approach,arms}=game.world.wall
  const yaw=direction(approach,arms[0].point(2,1.7))
  Object.assign(game.player,approach,{yaw,wantedYaw:yaw,speed:0,deck:0})
  cam.switch(game,'first')
  cam.heading=yaw
  cam.alt=.13
  guide.nextContext=0
  frame(0)
}
function trainInfoPage(v){
  show('Local train','traininfo')
  const state=v.state||'dwell'
  const what=state==='dwell'?'At the platform — departs back west when ready. You arrived on this train; it is the end of the line here.'
    :state==='depart'?'Departing west, out of town.'
    :state==='arrive'?'Arriving from the west — gates will drop and the bell ring at each crossing.'
    :'Away down the line — it will be back.'
  node('p',what)
  node('p','Crossing bells are struck live in your browser (procedural audio), and the gates on the right shoulder of each approach lane drop as the train nears, rising after it clears.')
  go('Back to the street',()=>{},false)
}
function rentPage(v){
  show('Rent a car','rent')
  node('p',`The ${v?.type} — $${rentalPrice(v)}/day, prototype terms: drive it anywhere, leaving the car returns it to the rental lot. No deposit, no paperwork, no stealing (this is Anytown).`)
  node('p','In real towns, mapped rental companies (Enterprise, Hertz, Avis, Budget, National, U-Haul moving trucks) stock their own cars to rent.')
  go('Rent & drive',()=>game.rentVehicle(v),true)
  go('Not just now',()=>{},false)
}
function trolleyChoice(){
  show('Mall Trolley','trolley')
  node('p','Where to, folks? Pick a route — the driver narrates along the way.')
  for(const t of game.trolley?.toursList||[])button(t.label,()=>{close();game.boardTrolley(t.id)},true,box)
  button('Not just now',()=>close(),false,box)
}
function directory(){
  show('Find a Name','directory')
  const entries=roster()
  node('p','Partial directory · '+entries.length+' inscriptions on '+new Set(entries.map(e=>e.panel)).size+' of 140 numbered panels. Unverified names and symbols are left blank.')
  const link=node('a','Search all names at the Vietnam Veterans Memorial Fund')
  link.href='https://www.vvmf.org/Wall-of-Faces/'
  link.target='_blank';link.rel='noopener'
  const input=node('input')
  input.type='search';input.placeholder='Name or panel'
  input.setAttribute('aria-label',input.placeholder)
  const status=node('p');status.setAttribute('role','status')
  const list=node('div','',box,'stack')
  const refresh=()=>{
    list.replaceChildren()
    const q=input.value.trim().toUpperCase()
    const hits=entries.filter(e=>e.name.toUpperCase().includes(q)||e.panel===q)
    status.textContent=hits.length?hits.length+(hits.length===1?' match':' matches')+' · Select an inscription for walking directions.':'No local match. Check the full directory above.'
    for(const e of hits)button(e.name+' · '+e.panel+' · Row '+e.row,()=>{
      const dest={...locationOf(game.world.wall,e),entry:e}
      game.setTarget(dest)
      const next=game.path[1]
      cam.switch(game,'first')
      cam.heading=direction(game.player,next);cam.alt=.12
      close()
    },false,list)
  }
  input.oninput=refresh;refresh();input.focus()
}
function inscription(e){
  show('Panel '+e.panel+' · Row '+e.row,'directory')
  node('p',e.name+(e.symbol?' '+e.symbol:''),box,'engraving')
  node('p','Position '+e.slot+' of '+e.slots+' from the left. Rows count from the top.')
  node('small','Partial transcription · Only verified details are shown.')
  button('Make a rubbing',()=>rubbing(e),true)
  const base=baseSpot(game.world.wall,game.player)
  if(base)button('Leave a memento',()=>mementoPage(base))
  button('Find another name',directory)
  button('Return to the Wall',close)
}
// Name rubbings. The roster is parsed once; entries are only ever text.
let names,keepsakes
const wallNames=()=>names??=roster()
function souvenirStore(){
  if(!keepsakes){
    let storage=null
    try{if(!visit)storage=localStorage}catch{ /* Storage can be unavailable. */ }
    keepsakes=new Souvenirs(storage,wallNames())
  }
  return keepsakes
}
const neighbours=e=>wallNames().filter(n=>n!==e&&n.panel===e.panel&&n.row===e.row&&Math.abs(n.slot-e.slot)===1)
// A step ladder stands at a high name while the player is close to it.
let ladder=null,raised=false
function rubbing(e){
  const wall=game.world.wall
  ladder=null
  if(wall){
    const spot=nameSpot(wall,e)
    ladder=ladderFor(wall,e)
    if(ladder)Object.assign(game.player,{x:ladder.x,z:ladder.z})
    game.player.speed=0
    game.player.yaw=game.player.wantedYaw=direction(game.player,spot)
    cam.switch(game,'first')
    cam.heading=game.player.yaw
  }
  show('Rubbing · '+e.panel+', Row '+e.row,'rubbing')
  const stage=node('canvas','',node('div','',box,'rubstage'))
  stage.tabIndex=0
  stage.setAttribute('aria-label','Paper held against panel '+e.panel+' over '+e.name+'. Drag or swipe across the paper to rub. Enter rubs one pass.')
  const hint=node('p','',box,'rubhint');hint.setAttribute('role','status')
  const row=node('div','',box,'row')
  const ready='Rub across the paper. Short strokes are enough; the name comes through as you go.'
  const rub=rubbingStage({stage,hint,entry:e,neighbours:neighbours(e),reduced,signal:abort.signal,steps:ladder?.steps||0,
    skin:profile.appearance?.skin||'#d39767',sleeve:profile.appearance?.jacket||'#c47834',
    onClimbed:()=>{if(!rub?.full)hint.textContent=reduced?'':'Raising the paper…'},
    onReady:()=>{if(!rub?.full)hint.textContent=ready;stage.focus({preventScroll:true})},
    onFull:()=>{hint.textContent='The name has come through. Select Done to see the rubbing.';done.classList.add('primary')}})
  const done=button('Done',()=>{rub.finish(true);rubbed(e,new Date(),true)},false,row)
  // The ladder is optional: the choice stays available for the whole rubbing.
  const skip=ladder?button('Skip the ladder',()=>{
    const climbing=rub.climbing
    rub.skipLadder();ladder=null;skip.remove()
    if(climbing&&!rub.full)hint.textContent='Raising the paper…'
  },false,row):null
  button('Cancel',close,false,row)
}
function rubbed(e,date,fresh){
  if(!fresh)rubFor(e,neighbours(e))
  const lines=[...caption(e,date,navigator.language),'Rubbing made in Anytown, USA']
  show('Rubbing · '+e.name,'souvenir')
  const tall=window.innerHeight>window.innerWidth
  const sheet=renderSheet(sheetCanvas(),lines,tall?1000:1500,tall?1300:1000)
  sheet.setAttribute('role','img')
  sheet.setAttribute('aria-label','Pencil rubbing of '+e.name+'. '+lines.join('. '))
  node('div','',box,'sheet').append(sheet)
  const status=node('p','',box,'sheetnote');status.setAttribute('role','status')
  if(fresh)status.textContent=souvenirStore().keep(e,date)?'Kept in Souvenirs on this device.':'Kept in Souvenirs for this visit only. This browser is not saving data.'
  const row=node('div','',box,'row')
  button('Save as PNG',()=>new Promise((resolve,reject)=>sheet.toBlob(blob=>{
    if(!blob){reject(Error('This browser could not make the image.'));return}
    const url=URL.createObjectURL(blob),a=document.createElement('a')
    a.href=url;a.download=fileName(e);document.body.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(url),5000)
    status.textContent='Saved as '+a.download+'.'
    resolve()
  },'image/png')),true,row)
  button('Souvenirs',souvenirPage,false,row)
  button(game.world.wall?'Return to the Wall':'Return to the game',close,false,row)
}
// Mementos: a short chooser, and only the kind of item is kept.
let tokens
function mementoStore(){
  if(!tokens){
    let storage=null
    try{if(!visit)storage=localStorage}catch{ /* Storage can be unavailable. */ }
    tokens=new Mementos(storage,wallLength)
  }
  return tokens
}
function mementoPage(spot){
  show('Leave a memento','memento')
  node('p','Choose something to leave at the foot of the Wall, in front of panel '+Math.max(1,Math.ceil(spot.s/(wallLength/74)))+spot.side+'. It stays on this device; the twelve most recent remain.')
  const grid=node('div','',box,'stack')
  for(const [kind,label] of Object.entries(kinds))button(label,()=>{
    const kept=mementoStore().leave(kind,spot)
    close()
    game.message(label+' left at the Wall'+(kept?'':' for this visit'),4)
  },false,grid)
  button('Not now',close)
}
// Name search: the index is built the first time the panel opens.
let droneTold=false,nameIndex,searchTimer,glide=null,pendingGlow=null
const atWall=()=>game?.world?.wall&&distance(game.body,game.world.wall.origin)<350
function searchPage(){
  if(!atWall()){game.message('Search names is at the Vietnam Veterans Memorial Wall');return}
  show('Search names','namesearch')
  nameIndex??=new NameIndex(wallNames())
  node('p','Search the '+nameIndex.entries.length+' names recorded in this game. It holds only part of the Wall. Choosing a name takes you to it.')
  const input=node('input')
  input.type='search';input.placeholder='Name or panel, such as 28W'
  input.setAttribute('aria-label','Search names on the Wall')
  input.autocomplete='off';input.spellcheck=false;input.enterKeyHint='search'
  const status=node('p');status.setAttribute('role','status')
  const list=node('div','',box,'stack results')
  const signal=abort.signal
  const run=()=>{
    if(signal.aborted)return
    const {hits,total,query}=nameIndex.find(input.value)
    list.replaceChildren()
    if(!query)status.textContent='Type part of a name. Case, accents and extra spaces do not matter.'
    else if(!total)status.textContent='No name here matches “'+input.value.trim()+'”.'
    else status.textContent=total>hits.length?'Showing the first '+hits.length+' of '+total+'. Keep typing to narrow the list.':
      total+(total===1?' name':' names')+' · Select one to go to it.'
    for(const e of hits){
      const b=button('',()=>jumpTo(e),false,list)
      b.classList.add('result')
      node('strong',e.name,b);node('small',placeOf(e),b)
    }
  }
  input.oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(run,140)}
  input.onkeydown=ev=>{
    if(ev.key!=='Enter')return
    clearTimeout(searchTimer);run()
    list.querySelector('button')?.focus()
  }
  signal.addEventListener('abort',()=>clearTimeout(searchTimer))
  run();input.focus()
}
async function jumpTo(e){
  close()
  const near=game.world.wall&&!game.transit&&!game.vehicle&&!game.drone&&distance(game.body,game.world.wall.origin)<180
  if(!near)await visitWall()
  // Glide only along the walk: from anywhere else, start at the east approach.
  const wall=game.world.wall
  const onWalk=wall.arms.some(a=>{const {s,d}=a.local(game.player);return d>=0&&d<=3.6&&s>=joint*d-.3&&s<=wallLength+2})
  if(!onWalk)Object.assign(game.player,wall.approach,{speed:0})
  const dest={...locationOf(wall,e),entry:e}
  game.setTarget(dest)
  const path=(game.wallPath||[game.player,dest]).map(({x,z})=>({x,z}))
  path[0]={x:game.player.x,z:game.player.z}
  let len=0
  for(let i=1;i<path.length;i++)len+=distance(path[i-1],path[i])
  glide={path,len,d:0,entry:e,speed:Math.max(5,len/2.6)}
  cam.switch(game,'first');cam.alt=.13
  if(reduced)arrive()
}
function glideStep(dt){
  glide.d=Math.min(glide.len,glide.d+dt*glide.speed)
  let d=glide.d,i=1
  while(i<glide.path.length-1&&d>distance(glide.path[i-1],glide.path[i])){d-=distance(glide.path[i-1],glide.path[i]);i++}
  const a=glide.path[i-1],b=glide.path[i],f=Math.min(1,d/(distance(a,b)||1))
  const yaw=direction(a,b)
  Object.assign(game.player,{x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,speed:0,yaw,wantedYaw:yaw})
  cam.heading=yaw
  if(glide.d>=glide.len)arrive()
}
function arrive(){
  const e=glide.entry,wall=game.world.wall
  glide=null
  const dest=locationOf(wall,e),spot=nameSpot(wall,e),yaw=direction(dest,spot)
  Object.assign(game.player,{x:dest.x,z:dest.z,speed:0,yaw,wantedYaw:yaw})
  cam.switch(game,'first');cam.heading=yaw;cam.aim=null
  // Look up or down at the name from eye height (positive alt looks down).
  cam.alt=clamp(-.8*Math.atan2(nameHeight(wall,e)-1.6,1.45),-.6,.5)
  pendingGlow=e
  ladder=ladderFor(wall,e)
  game.message(e.name+' · '+placeOf(e)+(ladderFor(wall,e)?' · A step ladder is ready':''),7)
}
function souvenirPage(){
  show('Souvenirs','souvenirs')
  const list=souvenirStore().list
  node('p',list.length?'Name rubbings from the Wall, kept on this device. Select one to view or save it.':'No rubbings yet. At the Vietnam Veterans Memorial Wall, stand by a recorded name and choose Make a rubbing.')
  const grid=node('div','',box,'stack keepsakes')
  const signal=abort.signal
  // Thumbnails redraw from the stored location, one per task.
  list.forEach(({entry,date},i)=>{
    const b=button('',()=>rubbed(entry,date,false),false,grid)
    const thumb=document.createElement('canvas');thumb.width=300;thumb.height=200
    b.append(thumb,node('span',entry.name+' · '+caption(entry,date,navigator.language)[1],b))
    setTimeout(()=>{
      if(signal.aborted)return
      rubFor(entry,neighbours(entry))
      renderSheet(thumb,[],300,200)
    },i*30)
  })
  if(game.world.wall)button('Return to the Wall',close)
}
function scenery(){
  deck?.dispose()
  deck=null
  actors?.dispose();corn?.dispose();crops?.dispose()
  view.setWorld(game.world)
  game.ramp=view.district.ramp
  actors=new Actors(view,game)
  corn=new Corn(view);crops=new Crops(view)
  map=new RoadMap(game.world)
  radar=0
}
async function openSite(site){
  status.hidden=false
  try{load(await siteWorld(site,step=>{status.textContent=site.name+' · '+step+'…'}))}
  catch(e){status.textContent='Could not gather '+site.name+'. '+e.message}
}
// Bundled water for a district goes in before the ground is shaped.
function load(data,stream=null,metroStart=null){
  const site=!data.waters&&!data.falls&&!data.waterChecked&&waterSites.find(s=>s.district&&s.district===data.id)
  if(site){
    data.waterChecked=true
    return bundledWater(site.id).then(w=>{if(w)data.waters=w;load(data,stream,metroStart)})
  }
  return loadWorld(data,stream,metroStart)
}
// Anywhere else, water is asked for once the town is up and drawn on arrival.
function waterOnArrival(world){
  if(world.waters||world.falls||!world.osm||!navigator.onLine)return
  const mapped=world.water?.tiles
  districtWater(world).then(snap=>{
    if(!snap||game?.world!==world||!snap.lines.length&&!snap.areas.length&&!snap.points.length&&!snap.coast?.length&&!snap.marks?.length)return
    // The tiles already brought the water itself; add falls, fountains and marks.
    if(mapped){
      if(!snap.points.length&&!snap.marks?.length)return
      world.marks=snap.marks
      const {falls,fountains}=waterModel(world,{...snap,areas:[],coast:[],quick:true})
      Object.assign(world.water,{falls,fountains});view.setWater(world)
      return
    }
    world.waters=snap
    if(world.field){
      const level=!world.relief
      setRelief(world,undefined);addWater(world)
      const wet=world.terrainHeight
      world.relief=undefined
      if(!level)setRelief(world,wet)
    }else world.water=waterModel(world,snap)
    if(dry(world)||world.field){
      view.setWorld(world)
      game.ramp=view.district.ramp
    }else view.setWater(world)
  }).catch(()=>{})
}
function updateSea(world){
  const water=world.water
  if(!water?.offshore||water.waiting||Date.now()<(water.nextSea||0))return
  water.waves=null
  if(!navigator.onLine)return
  seaRequest?.abort()
  seaRequest=new AbortController()
  water.waiting=true
  marine(position(world,water.offshore),seaRequest.signal).then(report=>{
    water.waiting=false
    water.waves=report
    water.nextSea=Date.now()+(report?900000:60000)
  })
}
// License plate cameras, on the first map and on every piece that rolls in while driving.
function plateCameras(world){
  world.plateCams=world.props.filter(p=>p.type==='flockcam')
  fetchFlock(world).then(list=>{
    if(!list.length)return
    world.props.push(...list);world.plateCams.push(...list)
    if(view.district?.world===world)view.district.add(list)
  }).catch(()=>{})
}
function loadWorld(data,stream=null,metroStart=null){
  const world=prepare(data)
  gasPrices.stateCode=stateCodeAt(world.lat,world.lon)
  loadGasPrices().then(ok=>{if(ok)view.district?.refresh((type,p)=>type==='block'||(type==='prop'&&p.type==='gas'))})
  loadJackpots().then(ok=>{if(ok){view.district?.refresh((type,p)=>type==='prop'&&p.type==='lotteryboard');spectaculars?.bill(undefined,true)}})
  plateCameras(world)
  if(world.id==='washington')installMetro(world,JSON.parse(__DCMETRO__))
  guideSession=false
  const tourPacks=installTours(world,world.id==='washington'?tourData():[])
  const clips=tourAudio()
  guide.load(tourPacks,FILLER.map(f=>typeof f==='string'?f:{...f,clipData:clips[f.clip]||null}),world.wall?.origin||null)
  if(!world.falls&&!returning&&(!qa||params.has('live')))realSky()
  const next=new Simulation(world,profile,emit)
  if(world.wall)next.names=wallNames()
  ladder=null;glide=null;raised=false
  liveWeather.stop()
  sentMoment=false
  seaRequest?.abort()
  if(!world.falls&&profile.liveWeather&&navigator.onLine)liveWeather.update(next,true)
  trip?.stop()
  if(air.active){air.stop();air.refresh(next)}
  else if(air.mode==='simulated')air.simulated=null
  trip=stream
  loading=null
  const firstLaunch=!game
  opening?.leave()
  tips=null
  features.demos.clear()
  $('trial').hidden=true
  game=next
  // Where the map streams in, the drone can fly on for ever.
  game.roams=!!trip&&!!world.osm&&!!world.projection
  game.country=p=>view.aerial.height(p)
  if(world.id==='washington'){
    try{
      const heroes=JSON.parse(__DCMONUMENTS__||'{}').heroes||[]
      const polys=[],centres={}
      for(const hero of heroes){
        if(world.wall&&hero.name==='Vietnam Veterans Memorial')continue
        const pts=hero.footprint.map(([lon,lat])=>mapPoint(world,{lat,lon}))
        const cx=pts.reduce((s,p)=>s+p.x,0)/pts.length,cz=pts.reduce((s,p)=>s+p.z,0)/pts.length
        polys.push(pts);centres[hero.name]={x:cx,z:cz}
        if(hero.name==='Lincoln Memorial'){
          // High-fidelity packed model (src/props.js drawLincoln); the prism data
          // rides along as the far-LOD fallback. Collision: cella walls with the
          // east doorway gap, and the statue pedestal. Game offsets from model
          // axes (x=north, z=east): dx=model z, dz=-model x.
          world.props.push({type:'lincoln',x:cx,z:cz,yaw:Math.PI/2,name:hero.name,wikipedia:hero.wiki||'',color:hero.color,segments:hero.segments,columns:hero.columns,
            footprint:pts.map(p=>[p.x-cx,p.z-cz])})
          const solid=(dx0,dx1,dz0,dz1)=>{const item={points:[[cx+dx0,cz+dz0],[cx+dx1,cz+dz0],[cx+dx1,cz+dz1],[cx+dx0,cz+dz1]],x0:cx+dx0,x1:cx+dx1,z0:cz+dz0,z1:cz+dz1,height:20}
            world.solids.add(item,item)}
          solid(-13,13,-22.3,-20.75);solid(-13,13,20.75,22.3)
          solid(-13,-11.65,-22.3,22.3)
          solid(11.65,13,4,22.3);solid(11.65,13,-22.3,-4)
          solid(-9.8,-5.2,-1.8,1.8)
          // Terrace retaining edges (gap at the east stair, dz -18..18).
          solid(-25.8,-25,-52,52);solid(-25,41,-52.8,-52);solid(-25,41,52,52.8)
          solid(41,45.2,-52,-18);solid(41,45.2,18,52)
          // Walkable floors: plaza is street level; stylobate +4.27, interior
          // floor +6.71 (see floorAt in src/elevation.js). Rects in game axes
          // (dx = model z east, dz = -model x north).
          const base=groundY(world,{x:cx,z:cz}),stylob=base+4.27,floorY=base+6.71
          world.floors=[...(world.floors||[]),
            {x0:cx-25,x1:cx+42,z0:cz-52,z1:cz+52,y:stylob},
            {x0:cx-11.65,x1:cx+11.65,z0:cz-20.75,z1:cz+20.75,y:floorY},
            {x0:cx+41,x1:cx+62,z0:cz-18,z1:cz+18,y0:stylob,y1:base},
            {x0:cx+11.65,x1:cx+20.2,z0:cz-4,z1:cz+4,y0:floorY,y1:stylob},
          ]
        }else if(hero.name==='Washington Monument'){
          world.props.push({type:'obelisk',x:cx,z:cz,yaw:0,name:hero.name,wikipedia:hero.wiki||'',color:hero.color,
            footprint:pts.map(p=>[p.x-cx,p.z-cz])})
          // Fifty U.S. flags ring the monument (one per state) on 25-ft
          // poles: circle 240 ft (73 m) across since the 2004-05 grounds
          // restoration. Cloth is animated by src/flags.js from live wind.
          for(let i=0;i<50;i++){
            const a=i/50*Math.PI*2+Math.PI/50
            world.props.push({type:'flag',x:cx+Math.cos(a)*36.5,z:cz+Math.sin(a)*36.5,yaw:0,size:1.2,name:'Washington Monument flag'})
          }
          const item={points:[[cx-6,cz-6],[cx+6,cz-6],[cx+6,cz+6],[cx-6,cz+6]],x0:cx-6,x1:cx+6,z0:cz-6,z1:cz+6,height:20}
          world.solids.add(item,item)
          // The mapped shaft building pokes out around the real obelisk base.
          const gone=new Set(world.buildings.filter(b=>b.x1>cx-13&&b.x0<cx+13&&b.z1>cz-13&&b.z0<cz+13))
          if(gone.size){
            world.buildings=world.buildings.filter(b=>!gone.has(b))
            for(const [key,items] of world.solids.cells)world.solids.cells.set(key,items.filter(it=>!gone.has(it)))
          }
        }else if(hero.name==='White House'){
          // Measured residence (src/whitehouse.js via props.js drawWhiteHouse):
          // bounds centre, mirrored from the studio's north-facing model.
          // DC terrain/roads/trees carry the grounds; no grounds boxes here.
          const bx=(Math.min(...pts.map(p=>p.x))+Math.max(...pts.map(p=>p.x)))/2
          const bz=(Math.min(...pts.map(p=>p.z))+Math.max(...pts.map(p=>p.z)))/2
          world.props.push({type:'whitehouse',x:bx,z:bz,yaw:0,name:hero.name,wikipedia:hero.wiki||'',height:19,
            footprint:pts.map(p=>[p.x-bx,p.z-bz])})
          const solid=(x0,x1,z0,z1,height)=>{const item={points:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],x0,x1,z0,z1,height};world.solids.add(item,item)}
          solid(bx-27,bx+27,bz-24,bz+24,19)
          solid(bx-52,bx-25.5,bz-4,bz+4,5);solid(bx+25.5,bx+52,bz-4,bz+4,5)
          solid(bx-63,bx-49,bz+1.5,bz+23.5,5.2)
          // Pack buildings inside the residence/terrace core would sit on top
          // of the measured model (a mapped pavilion blocks the north portico;
          // the pack's placeholder State Ballroom mass overlaps the east
          // terrace). Remove those and their solids; the ballroom under
          // construction is excluded, per the study.
          const gone=new Set(world.buildings.filter(b=>
            b.name==='State Ballroom'||(b.x1>bx-70&&b.x0<bx+70&&b.z1>bz-32&&b.z0<bz+32)))
          if(gone.size){
            world.buildings=world.buildings.filter(b=>!gone.has(b))
            for(const [key,items] of world.solids.cells)world.solids.cells.set(key,items.filter(it=>!gone.has(it)))
          }
        }else world.props.push({type:'hero',x:cx,z:cz,yaw:0,name:hero.name,wikipedia:hero.wiki||'',color:hero.color,segments:hero.segments,columns:hero.columns,
          footprint:pts.map(p=>[p.x-cx,p.z-cz])})
      }
      if(polys.length)world.buildings=world.buildings.filter(b=>!polys.some(poly=>inside(b,poly)))
      // Keep the Mall axis open: mapped slabs and estimated infill homes along
      // the Reflecting Pool strip would sit between the memorials. Remove the
      // buildings and their collision solids; museums off-axis are untouched.
      {
        const lin=centres['Lincoln Memorial'],mon=centres['Washington Monument']
        const zc=(lin.z+mon.z)/2
        const strip={x0:Math.min(lin.x,mon.x)-60,x1:Math.max(lin.x,mon.x)+180,z0:zc-42,z1:zc+42}
        const inStrip=b=>b.x1>strip.x0&&b.x0<strip.x1&&b.z1>strip.z0&&b.z0<strip.z1
        // Only unnamed slabs and estimated infill go: named mapped structures
        // (Freedom Wall, museum buildings) stay exactly as OSM mapped them.
        const removed=new Set(world.buildings.filter(b=>inStrip(b)&&(!b.name||b.estimated)))
        if(removed.size){
          world.buildings=world.buildings.filter(b=>!removed.has(b))
          for(const [key,items] of world.solids.cells)world.solids.cells.set(key,items.filter(item=>!removed.has(item)))
        }
      }
      // Reflecting Pool: water ribbon on the Mall axis, Lincoln steps to WWII.
      {
        // Where the pool is mapped, its water is already there and only needs
        // the stone edge around its real outline.
        const mapped=world.water?.areas.find(a=>a.name==='Reflecting Pool')
        const end=side=>{
          const near=mapped.ring.filter(p=>Math.abs(p.x-mapped.box[side])<12).map(p=>p.z)
          return {x:mapped.box[side],z:(Math.min(...near)+Math.max(...near))/2,half:(Math.max(...near)-Math.min(...near))/2}
        }
        const west=mapped?end('x0'):mapPoint(world,{lat:38.88932,lon:-77.0493}),east=mapped?end('x1'):mapPoint(world,{lat:38.88932,lon:-77.0424})
        const half=mapped?Math.max(west.half,east.half):29
        world.props.push({type:'pool',...poolRibbon(world,west,east,half),yaw:0,name:'Reflecting Pool',wikipedia:'en:National Mall',width:half*2,filled:!!mapped})
      }
      // Tidal Basin cherries: along the mapped bank, pink in season
      // (species/bloom windows in src/props.js).
      shoreline(world,'Tidal Basin',34,5.5).forEach((p,i)=>{
        if(blocked(world,p,1.5)||onRoad(world,p,1.2))return
        world.props.push({type:'tree',species:'cherry',...p,size:7+(i%3),yaw:i})
      })
      dry(world)
      // Mall Trolley: chauffeured loop on a distance-timed itinerary.
      // Waypoints are road-snapped pack points in travel order; the route
      // between them follows real roads (route()), densified and shifted
      // into the right-hand lane. Each stop's narration is scheduled by
      // arc length so it finishes as the trolley arrives (tour-route.js);
      // src/simulation.js fires cues from that schedule. Waits at the
      // Smithsonian stop until boarded, then drives the loop.
      if(tourPacks.length&&world.wall){
        const byId=id=>tourPacks.find(p=>p.id===id)
        // Snap a landmark to a drivable road: prefer a proper street
        // (width >= 7) within 320m — tiny service fragments around big
        // buildings are often disconnected from the road graph, which
        // truncated routes and sent the trolley across the grass.
        const roadPoint=p=>{
          let wide=null,wd=Infinity,any={x:p.x,z:p.z},ad=Infinity
          for(const s of world.streets.near(p,350)){
            const dx=s.b.x-s.a.x,dz=s.b.z-s.a.z,l2=dx*dx+dz*dz||1
            const t=Math.min(1,Math.max(0,((p.x-s.a.x)*dx+(p.z-s.a.z)*dz)/l2))
            const qx=s.a.x+dx*t,qz=s.a.z+dz*t,d=Math.hypot(p.x-qx,p.z-qz)
            if(d<ad){ad=d;any={x:qx,z:qz}}
            if(s.width>=7&&d<wd){wd=d;wide={x:qx,z:qz}}
          }
          if(wide&&wd<=320)return wide
          return ad<=Math.max(p.radius||60,90)?any:{x:p.x,z:p.z}
        }
        // Each stop carries road (where the trolley stops) and x/z (the
        // landmark itself, for accurate {side} wording at narration time).
        const at=(id,text,dwell)=>{const pack=byId(id);if(!pack)throw new Error('no pack '+id);return {id,packId:id,label:PACK_NAMES[id],road:roadPoint(pack),x:pack.x,z:pack.z,text,dwell}}
        const start=byId('smithsonian')
        const smithsonianStop=(text)=>({id:'smithsonian',packId:'smithsonian',label:'Smithsonian station',road:roadPoint(start),x:start.x,z:start.z,text,dwell:0})
        const homeStop=(text)=>({id:'home',label:'Smithsonian station',road:roadPoint(start),x:start.x,z:start.z,text,dwell:0})
        // A landmark cue placed part-way between two anchored stops.
        const betweenCue=(id,lm,from,to,frac,text)=>{const pack=byId(lm);if(!pack)throw new Error('no lm pack '+lm);return {id,between:[from,to],frac,x:pack.x,z:pack.z,text,dwell:0}}
        const closing=`And we're back where we started, folks. Thanks for riding the Mall Trolley — enjoy your stay in ${world.name}. Mind the step on your way out.`
        const dest=(id,text,dwell)=>at(id,text,dwell)
        const tourDefs=[
          {id:'mall',label:'The Mall & Memorials',stops:[
            smithsonianStop("Welcome aboard the Mall Trolley, folks! We're heading west along the National Mall — the Monument first, then the memorials, the Reflecting Pool and the Lincoln Memorial. Cameras ready, questions welcome."),
            betweenCue('mall-museums','smithsonian','smithsonian','obelisk',.45,"We're on the National Mall now. The Smithsonian museums line it from here to the Capitol — most of them free, and the red sandstone Castle is the oldest of the lot."),
            dest('obelisk',"The Washington Monument is {side} — 555 feet of marble, the tallest masonry structure on Earth when it was capped in 1884. See the colour change a third of the way up? Building paused for the Civil War, and the new marble came from a different quarry.",12),
            dest('wwii-memorial',"The World War II Memorial is {side} — 56 granite pillars, one for each state and territory of 1944, around the Rainbow Pool. It opened in 2004, sixty years after the landings it honours. From here the Reflecting Pool runs 618 metres west to the Lincoln Memorial — six and three-quarter million gallons, dug by hand and horse-drawn scoops.",15),
            betweenCue('mall-pool','lincoln-memorial','wwii-memorial','lincoln-memorial',.35,"The Lincoln Memorial is {side}, at the far end of the Reflecting Pool. We're skirting the water on {road} to reach it."),
            dest('lincoln-memorial',"And there it is, folks, the Lincoln Memorial — 36 Doric columns, 87 steps up to the chamber, and one very thoughtful gentleman in Georgia marble. We'll stop here a while; climb up and look inside if you like.",25),
            betweenCue('mall-constitution-gardens','vietnam-wall','lincoln-memorial','vietnam-wall',.5,"Through the trees {side} is the Vietnam Veterans Memorial, in Constitution Gardens. I'll fall quiet once we're at the Wall itself."),
            {id:'vietnam-wall',packId:'vietnam-wall',label:'Vietnam Veterans Memorial',road:{x:world.wall.approach.x,z:world.wall.approach.z},x:world.wall.origin.x,z:world.wall.origin.z,dwell:25,
              text:"Next stop, the Vietnam Veterans Memorial. If you'd like to walk the Wall, this is your stop — the path begins just here. The trolley will pick you up again at the far, west end. For a little while now, I'll let the place speak for itself."},
            {id:'vietnam-west',label:'Vietnam Veterans Memorial (west end)',road:world.wall.arms[1].point(78,2),x:world.wall.arms[1].point(78,2).x,z:world.wall.arms[1].point(78,2).z,dwell:30,
              text:"West end of the Wall — anyone walking the memorial, back aboard, mind the step. We'll roll on quietly from here until we're clear of the grounds."},
            betweenCue('mall-return-roads','vietnam-wall','vietnam-west','home',.3,"We're heading {dir} back on {road}. The Vietnam Veterans Memorial is {side} behind the trees."),
            betweenCue('mall-return-museums','smithsonian','vietnam-west','home',.68,"The Smithsonian museums are {side} as we come back up to the Mall — nearly back where we started."),
            homeStop(closing),
          ]},
          {id:'whitehouse',label:'White House & Pennsylvania Avenue',stops:[
            smithsonianStop("Welcome aboard, folks! This route takes Pennsylvania Avenue up to the White House, then swings back past the Monument. We're rolling — cameras ready."),
            betweenCue('wh-approach','white-house','smithsonian','white-house',.5,"We're rolling {dir} on {road} toward downtown. The White House is {side} — the Pennsylvania Avenue end of the route."),
            dest('white-house',"Up ahead is the White House at 1600 Pennsylvania Avenue, home to every president since John Adams. We're passing its east lawn on 15th Street; the north front, the famous one, faces Lafayette Park. The Oval Office sits on the south lawn side.",15),
            betweenCue('wh-monument','obelisk','white-house','obelisk',.5,"The Washington Monument is {side} from here — we'll pass its base on the way back."),
            dest('obelisk',"And back to the Washington Monument, {side} — 555 feet of it. From here it's a short roll back to the Smithsonian to finish the loop.",12),
            homeStop(closing),
          ]},
          {id:'capitol',label:'Capitol & Constitution Avenue',stops:[
            smithsonianStop("Welcome aboard, folks! We're heading east along the Mall to the Capitol, then past the Library of Congress and the Supreme Court. Cameras ready."),
            betweenCue('capitol-mall-east','capitol','smithsonian','capitol',.4,"We're heading {dir} on {road} past the east end of the Mall. The Capitol is {side}."),
            betweenCue('capitol-hill','library-congress','smithsonian','capitol',.78,"This is Capitol Hill. The Library of Congress is {side}, and the Supreme Court just beyond it."),
            dest('capitol',"The United States Capitol is {side} — that dome is 288 feet of cast iron painted to look like stone, topped by the Statue of Freedom. We're approaching the west front, where presidents are inaugurated.",15),
            dest('library-congress',"Next door is the Library of Congress, the largest library in the world with over 170 million items. Thomas Jefferson's own books started the collection after the British burned the Capitol in 1814.",12),
            dest('supreme-court',"And right beside it, the Supreme Court, where nine justices decide what the Constitution means this week. Marble steps, famous columns, famously hard to get into.",12),
            betweenCue('capitol-return','capitol','supreme-court','home',.45,"We're heading {dir} back on {road}, with the Capitol {side}."),
            homeStop(closing),
          ]},
        ]
        const buildTour=def=>{
          const routeStops=def.stops.filter(s2=>!s2.driveBy&&!s2.between)
          const centre=[],waypointAt=[0]
          for(let i=0;i<routeStops.length-1;i++){
            const leg=route(world,{x:routeStops[i].road.x,z:routeStops[i].road.z,yaw:0,speed:0},routeStops[i+1].road)
            for(const q of leg)if(!centre.length||distance(centre.at(-1),q)>2)centre.push(q)
            waypointAt.push(centre.length-1)
          }
          if(centre.length<3)return null
          const dense=densify(centre,10)
          // Right-hand lane, like the game's own automatic driving
          // (src/driving.js lanes()): offset along the travel direction.
          const path=dense.points.map((p,i)=>{
            const a=dense.points[Math.max(0,i-1)],b=dense.points[Math.min(dense.points.length-1,i+1)]
            const yaw=direction(a,b)
            const seg=closestRoad(world,p,20)?.road
            return forward(p,yaw,0,-(seg?.laneOffset??1.3))
          })
          let routeIdx=-1
          const sched=buildSchedule({points:path,cum:dense.cum,length:dense.length},
            def.stops.map(s2=>(s2.driveBy||s2.between)?{...s2}:{...s2,idx:dense.anchors[waypointAt[++routeIdx]]}))
          const stopsByIdx=new Map(sched.stops.map(e=>[e.idx,e]))
          return {path,cum:dense.cum,seg:0,s:0,stops:new Set(stopsByIdx.keys()),stopsByIdx,
            schedule:sched.stops,home:path.length-1,state:'wait',dwell:0,
            length:dense.length,label:def.label,id:def.id}
        }
        const tours={},toursList=[]
        for(const def of tourDefs){
          const routeObj=buildTour(def)
          if(routeObj)tours[def.id]=routeObj,toursList.push({id:def.id,label:def.label})
        }
        if(tours.mall){
          const s=tours.mall.path[0]
          const yaw0=direction(tours.mall.path[0],tours.mall.path[Math.min(5,tours.mall.path.length-1)])
          const trolley=ride('trolley',{x:s.x,z:s.z,yaw:yaw0},'mall-trolley','#7a1f1f',true)
          trolley.trolley=true
          trolley.tours=tours;trolley.toursList=toursList
          trolley.tour=tours.mall
          trolley.tour.curb={x:s.x,z:s.z,yaw:yaw0}
          // Keep the trolley's waiting spot clear of parked traffic.
          for(const c of game.cars){
            if(Math.hypot(c.x-s.x,c.z-s.z)<12){
              const spot=clearSpot(world,{x:c.x+9,z:c.z+9},1.3,24)
              if(spot)Object.assign(c,{x:spot.x,z:spot.z})
            }
          }
          game.cars.push(trolley);game.trolley=trolley
        }
      }
    }catch{ /* Hero monuments are garnish; plain footprints still draw */ }
    try{
      const statues=JSON.parse(__DCSTATUES__||'{}').statues||[]
      for(const st of statues){
        const p=mapPoint(world,st)
        if(p.x<world.limit.x0||p.x>world.limit.x1||p.z<world.limit.z0||p.z>world.limit.z1)continue
        if([...world.solids.near(p,30)].some(q=>q.points&&inside(p,q.points)))continue
        world.props.push({type:'statue',x:p.x,z:p.z,yaw:((st.name.length*37)%628)/100,kind:st.kind,height:st.height,name:st.name})
      }
    }catch{ /* Statues are garnish too */ }
  }
  // Lottery jackpot billboards, in participating states. Around Times Square
  // the jackpots are on a digital sign instead.
  const square=world.timesSquare?.centre
  if(world.osm)world.props.push(...jackpotBoards(world,blocked,p=>lotteryAt(world,p)&&!(square&&distance(p,square)<450)))
  // Green distance signs to the nearest towns along the bigger roads.
  if(world.towns?.length)world.props.push(...distanceSigns(world,blocked,fmt))
  // Rockefeller Center Christmas Tree when the district covers the plaza
  // (drawn only in season; see src/props.js drawRockTree).
  if(world.osm){
    const rp=mapPoint(world,{lat:40.7587,lon:-73.9787})
    if(rp.x>world.limit.x0&&rp.x<world.limit.x1&&rp.z>world.limit.z0&&rp.z<world.limit.z1)
      world.props.push({type:'rocktree',x:rp.x,z:rp.z,yaw:0,name:'Rockefeller Center Christmas Tree'})
  }
  if(world.freeway&&!game.walking)game.enter(game.cars[0])
  if(profile.liveClock&&!world.falls)game.setHour('live')
  if(world.survey)game.message('Sarasota County GIS · Buildings and traffic are stylized',5)
  else if(world.estimatedHomes>150)game.message('Homes estimated where OpenStreetMap has no building outlines',5)
  cam=new CameraRig()
  if(metroStart!==null)startAtMetro(game,metroStart)
  if(world.freeway||game.walking||metroStart!==null)cam.switch(game,'first')
  // A landmark far from any road: one starts on foot, right in front of it.
  // The map may know a park sight a little beside the listed spot.
  else if(world.handmade?.some(o=>o.stand&&distance(o.stand,world.center)<(o.of.near||(o.of.park?350:60)))){
    const o=world.handmade.filter(o=>o.stand).sort((a,b)=>distance(a.stand,world.center)-distance(b.stand,world.center))[0]
    Object.assign(game.player,{...o.stand,yaw:direction(o.stand,o),deck:0,speed:0})
    cam.switch(game,'first');cam.heading=game.player.yaw
    // High sights are looked up to, a pool is looked down on.
    const high=p=>world.relief?.(p.x,p.z)||0,{size,kind}=o.of
    cam.alt=size&&kind!=='view'?-clamp(Math.atan2(high(o)+(size.high||0)*.45-high(o.stand)-1.7,distance(o,o.stand)),-.3,.8):-.24;cam.lookUntil=game.time+8
  }
  // In open country one arrives looking at the view.
  else if(world.wild&&world.land&&world.relief){
    const at=game.body,view=vista(world,at,groundY(world,at)+2)
    cam.switch(game,'street')
    const car=game.vehicle?null:game.cars[0]
    if(car&&distance(car,at)<3&&Math.cos(direction(at,car)-(view?.heading??cam.heading))<0){
      // On the camera's side of the car, so that more than a head shows above its roof.
      const near={...at,x:2*car.x-at.x,z:2*car.z-at.z}
      if(!blocked(world,near,.4))Object.assign(game.player,{x:near.x,z:near.z})
    }
    if(view){cam.heading=view.heading;cam.alt=clamp(.1-view.rise*.45,-.12,.16);cam.lookUntil=game.time+8}
  }
  if(metroStart!==null)cam.alt=.133
  if(game.walking&&!world.falls&&metroStart===null)game.message('Walk & drone · WASD to move · Y to fly · T to walk below',5)
  scenery()
  $('edge').hidden=true
  $('providers').hidden=!stream
  $('osm').hidden=!world.osm
  last=radar=0
  close()
  kiosk=world.products?showroom(game,view,cam,{$,node,button,options,show,close},!qa||params.has('community')):null
  setupFalls()
  if(world.falls)standAtFalls(0)
  else if(firstLaunch&&directWarehouse&&world.foundry)enterWarehouse()
  else if(firstLaunch&&visit)kiosk.visit(visit)
  else if(firstLaunch&&startTitle)openTitle()
  else if(!firstLaunch)arrived(world)
  if(world.water&&world.falls)for(const f of world.water.falls.slice(0,2))
    game.message(`${f.name||'Falls'} · ${Math.round(f.H)} m drop · ${Math.round(f.Q)} m³/s (${f.source})`,7)
  waterOnArrival(world)
  lastPark=null
  plaquesOnArrival(world)
  frame(0)
  status.hidden=true
  document.body.dataset.ready='true'
  kiosk?.sync()
}
// The title screen. `back` is the place a refresh came back to.
function openTitle(back=null){
  opening=titleScreen({game,act,save,canvas,panel,hud:$('hud'),reduced,audio,sound,cam,view,actors,fireworks,back,
    home(then){
      opening.leave()
      load(countryside(profile.seed))
      tips=null
      openTitle()
      if(then==='watch')opening.watch(0)
      else if(then==='play')opening.play()
    },
    finish({arrived:shown}){
      opening=null
      last=0
      if(!shown)return
      if(!profile.welcomed){
        profile.welcomed=true;save()
        welcomePage()
      }
      tips=firstHints(game)
    }})
}
// Every place opens on its own real time and weather, whatever was simulated at the last one.
const canLive=location.protocol!=='file:'
function realSky(){
  profile.liveClock=true
  profile.liveWeather=canLive;sentMoment=false
}
let ahead=null
function arrived(world){
  if(world.falls||game.returnToDeck)return
  const m=ahead;ahead=null
  if(m&&Math.abs(m.lat-world.lat)+Math.abs(m.lon-world.lon)<.3){watch(m);return}
  const until=game.time+5
  tips=()=>{
    if(game.time<until||game.notice||game.subtitle)return true
    game.message('It is '+game.timeText+' in '+world.name+', the real local time. '+(touchScreen()?'Tap':'Click')+' the clock to simulate another time or weather.',7)
    return false
  }
}
// Set the clock to a moment, clear the sky and look up at it.
function watch({ms,look,name,note}){
  game.setMoment(ms);profile.liveClock=false;profile.liveWeather=false;liveWeather.stop();game.changeWeather('Clear')
  const at=wayTo(look,ms,game.world.lat,game.world.lon)
  if(at&&!game.transit&&!game.drone){
    cam.switch(game,'first');cam.heading=Math.atan2(at[0],at[2]);cam.alt=-Math.asin(Math.min(.98,at[1]))+(look==='sun'?.16:.1);cam.lookUntil=game.time+900;cam.cut=true
  }
  save();game.say(name,note)
}
const touchScreen=()=>matchMedia('(pointer:coarse)').matches
function sound(on){
  if(!on)guide.hush()
  audio.enable(on)
  if(!on&&station)stopRadio()
  const button=document.querySelector('[data-act=sound]')
  button.innerHTML=icon(on?'sound':'mute')
  button.title=on?'Mute sound (N)':'Turn on sound (N)'
  button.setAttribute('aria-label',button.title)
}
function clear(){
  keys.clear();touch.x=touch.z=0
  document.querySelector('#stick i').style.transform=''
}
function clearSample(){
  if(!game?.exhibit)return
  game.exhibit=null
  $('hud').hidden=false
  view.dirty=true
}
function close(){
  clearSample()
  cancelPanel()
  clear()
  if(panel.open)panel.close()
  panelPage='';last=0
  canvas.focus({preventScroll:true})
}
let menuShell
function show(title,id){
  clearSample()
  guide.hush()
  audio.quiet()
  cancelPanel()
  clear()
  panelPage=id
  $('feedback').hidden=true
  $('close').setAttribute('aria-label',opening?'Back to title':'Return to game')
  $('panelTitle').textContent=title
  $('back').hidden=id==='menu'
  panel.className=id
  box.replaceChildren()
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
  if(!menuShell?.sync(id))$('close').focus({preventScroll:true})
}
function node(tag,text='',parent=box,cls=''){
  const el=document.createElement(tag)
  el.textContent=text;el.className=cls;parent.append(el)
  return el
}
function error(text){$('feedback').hidden=false;$('feedback').textContent=text}
function button(label,fn,primary=false,parent=box){
  const b=node('button',label,parent,primary?'primary':'')
  b.onclick=async()=>{
    try{await fn()}catch(e){error(e.message)}
  }
  return b
}
function go(label,fn,primary=false,parent=box){
  return button(label,()=>{close();fn();save()},primary,parent)
}
function options(parent,list,fn,value){
  const s=node('select','',parent)
  if(parent.tagName==='LABEL')s.setAttribute('aria-label',parent.firstChild.textContent)
  for(const item of list)node('option',item,s)
  s.value=value;s.onchange=()=>fn(s.value)
  return s
}
menuShell=createMenu({
  panel,box,$,node,button,go,options,show,close,act,metroPanel,enterWarehouse,standAtFalls,walkingMode,
  game:()=>game,profile:()=>profile,kiosk:()=>kiosk,atWall:()=>atWall(),shelf:()=>shelf,onTitle:()=>!!opening,
  restoreSunset:()=>{
    game.restoreSunset()
    view.dirty=true
  }
})
const hilly=()=>game.world.field?'Real hills':'USGS elevation'
function display(){
  show('Display & controls','display')
  if(game.world.terrainHeight)options(node('label','Terrain'),['Level',hilly()],v=>{
    profile.terrain=v
    setRelief(game.world,v==='Level'?undefined:game.world.terrainHeight)
    scenery();save()
  },game.world.relief?hilly():'Level')
  if(!game.walking)options(node('label','Driving'),['Assisted','Classic'],v=>{profile.driving=v;save()},profile.driving||'Assisted')
  options(node('label','Mouse look'),['Standard','Invert Y','Invert X','Invert both'],v=>{profile.look=v;save()},profile.look||'Standard')
  unitPicker()
  const look=node('label','View filter')
  options(look,styles,v=>{game.styleIndex=styles.indexOf(v)},styles[game.styleIndex])
  const l=node('label','Graphics')
  options(l,['auto','low','medium','high'],v=>setGraphics(v),view.quality)
  options(node('label','Lighting'),lightings,v=>{profile.lighting=v;view.setLighting(v);save()},view.lightingMode)
  go('Back',menu,true)
}
// Save or send the spot you stand on. Used by the towns page and by Quick settings.
function shareSpot(parent){
  const at=position(game.world,game.body)
  const row=node('div','',parent,'row')
  button('Save this spot',()=>{
    const nearPlace=[...game.world.places].sort((a,b)=>distance(a,game.body)-distance(b,game.body))[0]
    const saved={name:(nearPlace?.name||game.world.name)+' bookmark',lat:+at.lat.toFixed(5),lon:+at.lon.toFixed(5),country:game.world.country,nation:game.world.nation,region:game.world.region,zone:game.world.zone}
    profile.savedPlaces=[saved,...(profile.savedPlaces||[]).filter(p=>Math.abs(p.lat-saved.lat)>1e-5||Math.abs(p.lon-saved.lon)>1e-5)].slice(0,12)
    save();told.textContent='Saved. You find it under Go, Search a town or address, Recent and saved.'
  },false,row)
  const copy=button('Copy a link to this spot',()=>{
    const moment=keep.checked?{ms:game.ms,sky:game.weather}:null,link=spotLink(location.href,at,game.world.name,moment,cam.heading)
    const when=moment?' at '+game.timeText+', '+game.weather.toLowerCase():''
    const shown=()=>{told.textContent='Copy this link: '+link}
    navigator.clipboard?navigator.clipboard.writeText(link).then(()=>{told.textContent='Link copied. Whoever opens it starts right here'+when+'.'},shown):shown()
  },true,row)
  const withMoment=node('label','Send my time and weather too',parent,'check')
  const keep=document.createElement('input');keep.type='checkbox';keep.checked=profile.sendMoment!==false;withMoment.prepend(keep)
  keep.onchange=()=>{profile.sendMoment=keep.checked;save()}
  const told=node('p','',parent);told.setAttribute('role','status')
  return copy
}
// Quick settings: what people change most, on one screen, each group with its own colour and always its own words.
// Colours come from Palette Forge ramps of the game's orange; each passes 4.5:1 on the panel and stays apart for deuteranopia.
const quickColors={quiet:'#C2AEFF',look:'#FFAB48',sound:'#4BA652',sky:'#318ADB',share:'#E6F3FF'}
function quickGroup(title,color,about=''){
  const group=node('section','',box,'qgroup');group.style.setProperty('--accent',color)
  const id='q-'+title.toLowerCase().replace(/[^a-z]+/g,'-')
  const h=node('h3',title,group);h.id=id;group.setAttribute('aria-labelledby',id)
  if(about)node('small',about,group)
  return group
}
function toggle(parent,label,on,fn,key=''){
  const b=button('',fn,false,parent);b.classList.add('qtoggle');b.setAttribute('aria-pressed',String(!!on))
  node('span',label,b);node('span',on?'On':'Off',b,'qstate')
  if(key)node('kbd',key,b)
  return b
}
function choice(parent,legend,values,current,fn){
  const set=node('fieldset','',parent,'qchoice');node('legend',legend,set)
  const name='q'+legend.replace(/\W/g,'')
  for(const [value,text] of values){
    const l=node('label','',set),input=document.createElement('input')
    input.type='radio';input.name=name;input.value=value;input.checked=value===current
    input.onchange=()=>{if(input.checked)fn(value)}
    l.append(input);node('span',text,l)
  }
  return set
}
function setGraphics(v){view.configure(v);profile.quality=v;save()}
function quietMode(on){
  if(on){
    profile.quietBefore={quality:view.quality,liveWeather:profile.liveWeather,clean:!!profile.clean,music:profile.music,tune:profile.tune}
    setGraphics('low');liveWeather.stop();profile.liveWeather=false;profile.clean=true
    if(station)stopRadio()
    tuneIn('off')
    if(spectaculars)spectaculars.news.paused=true
  }else{
    const b=profile.quietBefore||{}
    setGraphics(b.quality||'auto');profile.liveWeather=!!b.liveWeather;profile.clean=!!b.clean
    if(b.music!==false)tuneIn(b.tune||'mood')
    if(profile.liveWeather&&navigator.onLine)liveWeather.update(game,true)
    if(spectaculars)spectaculars.news.paused=false
  }
  profile.quiet=on;save()
}
function quick(){
  show('Quick settings','quick')
  node('p','The things people change most, in one place. Everything here is remembered on this device.')
  const said=node('p','',box,'qsaid');said.setAttribute('role','status')
  const again=text=>{quick();$('contents').querySelector('.qsaid').textContent=text}
  const grid=node('div','',box,'qgrid')
  const place=g=>{grid.append(g);return g}

  const calm=place(quickGroup('Quiet mode',quickColors.quiet,'One press for a calm visit: Low graphics, the weather holds still, the buttons hide, the music and radio stop and the Times Square headlines stop fetching. Press again to put it all back.'))
  toggle(calm,'Quiet mode',profile.quiet,()=>{quietMode(!profile.quiet);again(profile.quiet?'Quiet mode is on. The round button in the corner, or X, brings the buttons back.':'Quiet mode is off. Everything is as it was.')})

  const look=place(quickGroup('Look & controls',quickColors.look))
  choice(look,'Graphics',[['auto','Auto'],['low','Low'],['medium','Medium'],['high','High']],view.quality,v=>{setGraphics(v);said.textContent='Graphics: '+v+'. Remembered for next time.'})
  node('small',view.quality==='low'?'Low: fewer pixels, no shadows or reflections, the coolest and quietest for a laptop.':'Low is the coolest and quietest for a laptop or Chromebook.',look)
  toggle(look,'Buttons on screen',!profile.clean,()=>{act('clean');again(profile.clean?'Buttons hidden. The round button in the corner, or X, brings them back.':'Buttons are back.')},'X')

  const hear=place(quickGroup('Sound',quickColors.sound))
  toggle(hear,'Sound',audio.enabled,()=>{act('sound');again(audio.enabled?'Sound is on.':'Sound is off.')},'N')
  go(station?'Radio: '+station.name:'Music and radio…',radio,false,hear)

  const sky=place(quickGroup('Time & weather',quickColors.sky,'Now: '+game.timeText+', '+game.weather.toLowerCase()+(game.liveClock?' (live time)':'')))
  const hours=node('div','',sky,'row')
  button('An hour earlier',()=>{game.shiftHour(-1);profile.liveClock=false;save();again('Time: '+game.timeText+'.')},false,hours)
  button('An hour later',()=>{game.shiftHour(1);profile.liveClock=false;save();again('Time: '+game.timeText+'.')},false,hours)
  if(!game.liveClock&&!game.world.falls)button('Back to live time',()=>{game.setHour('live');profile.liveClock=true;save();again('Live time: '+game.timeText+'.')},false,hours)
  const canLive=navigator.onLine&&location.protocol!=='file:'
  const kinds=[...(canLive?[['live','Live']]:[]),['Clear','Clear'],['Rain','Rain'],['Snow','Snow'],['Fog','Fog']]
  // The weather of the moment is always one of the choices, so one is always marked.
  if(!(profile.liveWeather&&canLive)&&!kinds.some(([k])=>k===game.weather))kinds.push([game.weather,game.weather])
  choice(sky,'Weather',kinds,profile.liveWeather&&canLive?'live':game.weather,v=>{
    liveWeather.stop();sentMoment=false
    if(v==='live'){profile.liveWeather=true;save();liveWeather.update(game,true);said.textContent='Live weather for '+game.world.name+'.';return}
    profile.liveWeather=false;game.changeWeather(v);save();said.textContent='Weather: '+v.toLowerCase()+'.'
  })
  go('More in Sky & weather…',sky_,false,sky)

  if(trip){
    const share=place(quickGroup('Share this spot',quickColors.share,'Send a friend exactly where you are standing.'))
    shareSpot(share)
  }
  go('All settings: Display & controls…',display,false,box)
}
const sky_=()=>act('sky')
function menu(){
  menuShell.openLast()
}
function replies(choices){
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
  const buttons=choices.map(({label,run},i)=>go((Recognition?(i+1)+' · ':'')+label,run,!i))
  if(!Recognition)return
  const {signal}=abort
  const mic=button('Speak a reply number',()=>{
    const listener=new Recognition()
    listener.lang='en-US'
    mic.disabled=true
    window.speechSynthesis?.cancel()
    mic.textContent='Listening…'
    listener.onresult=e=>{
      if(signal.aborted)return
      const phrase=e.results[0][0].transcript.toLowerCase().replace(/[^a-z0-9 ]/g,'').trim()
      const choice=phrase.replace(/^number /,'')
      const n=Number(choice)||['one','two','three','four','five'].indexOf(choice)+1
      if(n>0&&n<=buttons.length)buttons[n-1].click()
      else error('I didn’t catch a reply number. Try again or select a line.')
    }
    listener.onerror=()=>{if(!signal.aborted)error('Speech input unavailable. Select a reply instead.')}
    listener.onend=()=>{mic.disabled=false;mic.textContent='Speak a reply number'}
    signal.addEventListener('abort',()=>listener.abort(),{once:true})
    try{listener.start()}catch{listener.onend();listener.onerror()}
  })
  node('small','Your browser may send microphone audio to its speech service when you use this option.')
}
const BUILDER={
  presentation:[['Female appearance','female'],['Male appearance','male']],
  build:[['Slender',.85],['Standard',1],['Heavy',1.28],['Heavier',1.42]],
  skin:[['Fair','#f0bc92'],['Light','#d9a074'],['Medium','#d39767'],['Tan','#ae6d49'],['Brown','#924e31'],['Deep','#78432b'],['Rich','#5d3620']],
  hair:[['Black','#1b1511'],['Dark brown','#38231a'],['Brown','#725137'],['Auburn','#9f552e'],['Blond','#bd8b56'],['Grey','#aba08d'],['White','#e8e4da']],
  hairStyle:[['Short','short'],['Swept back','swept'],['Long','long'],['Bun','bun'],['Bald','bald'],['Cap','cap']],
  eye:[['Brown','#3b2314'],['Blue','#2c4f7c'],['Green','#3f6b4f'],['Hazel','#7a5a2e'],['Grey','#6b7280']],
  jacket:[['Black','#1d1f24'],['Rust','#c47834'],['Denim','#2c4f7c'],['Sage','#7d8264'],['Charcoal','#33363d'],['Burgundy','#70465a'],['Mustard','#cc9b46'],['Olive','#5a6142'],['Navy','#2c3a55']],
  trousers:[['Navy','#22354b'],['Charcoal','#33363d'],['Khaki','#a38b69'],['Black','#23252e'],['Stone','#b8b0a0'],['Denim','#394f68']],
}
// What this is and what one can do here. Shown once after the opening, and under Help.
function welcomePage(){
  show('Welcome','welcome')
  node('p','Anytown is a whole country to wander in. There is no score, no timer and no way to lose. Go where you like, look at things, and see what is around the next corner.')
  const list=node('div','',box,'doors')
  const door=(title,text,fn)=>{
    const b=button('',fn,false,list)
    node('strong',title,b);node('span',text,b)
  }
  if(!game.walking&&game.world.id==='country')door('Take the car',touchScreen()?'It is parked right beside you. The stick on the screen drives it.':'It is parked right beside you. WASD drives, F gets in and out.',()=>{close();const v=game.cars.find(c=>c.id==='mazda');if(v&&!game.vehicle)game.enter(v)})
  door('Visit a real place','Your own street, a national park, Times Square. Real streets load around you.',()=>act('explore'))
  door('Fly',touchScreen()?'Send up a drone and climb until the whole town fits below you.':'Y sends up a drone. Climb with Space until the whole town fits below you. Yes, in national parks too.',()=>{close();act('drone')})
  door('Put some music on','Country, rock, jazz, folk or ragtime, or a real station near you.',radio)
  node('h3','Good to know')
  const facts=node('ul')
  for(const text of ['Every place opens on its own local time and live weather. '+(touchScreen()?'Tap':'Click')+' the clock to simulate any hour, season or storm.',
    'Look things up as you go. Plaques, landmarks, birds, stars and planes all have a story, and most link to Wikipedia.',
    'Made for the whole family, to explore together at your own pace.',
    'A refresh keeps your place.'])node('li',text,facts)
  const row=node('div','',box,'row')
  button('Look around',close,true,row)
  button('How it works inside',insidePage,false,row)
}
// For the curious: what draws all this.
function insidePage(){
  show('How it works','inside')
  node('p','One web page draws all of this on your graphics card. There is no game engine to install and no folder full of 3D models.')
  const {triangles,draws}=view.stats||{},n=v=>Math.round(v||0).toLocaleString()
  node('p','Right now: '+n(triangles)+' triangles in '+n(draws)+' draw calls, with your '+(view.software?'processor doing the drawing.':'graphics card.'),box,'live')
  for(const [title,text] of [
    ['Buildings','Rules, not models. Region, year and size choose a style. Then code cuts the windows, lays the bricks and adds the porch. The same seed always gives the same house.'],
    ['People','A number decides face, build, clothes and walk. Each figure is one small skeleton, and its feet are solved so that they do not slide.'],
    ['Sky','The positions of the sun, the moon and the stars are calculated for the place and the minute. Clouds, fog, wet streets and snow follow the weather there.'],
    ['Streets','OpenStreetMap, cut into tiles and turned into roads, curbs, signals and bridges in the background while you travel. Hills come from Mapterhorn, homes from Overture Maps, the Census Bureau and FEMA.'],
    ['Water, trees and brick','Small programs called shaders work out every pixel. Nothing here is a photograph of a wall.'],
    ['Music and sound','The game writes its own songs while you listen, and hands the notes to a band: thirteen instruments and a drum kit, each a few short recorded notes. Ragtime is the exception. Scott Joplin wrote that.'],
    ['Built with','Three.js, WebGL 2, GLSL, esbuild and a lot of open data.']]){
    node('h3',title);node('p',text)
  }
  node('p','The code is open under the MIT license. Read it, change it, or build your own town with it.')
  const a=node('a','See the code on GitHub');a.href=repository;a.target='_blank';a.rel='noopener'
}
function playOpening(){
  close()
  if(game.vehicle)game.leave()
  if(game.world.id!=='country'||game.walking||!game.cars.some(c=>c.id==='mazda')){
    if(game.walking){game.message('The opening needs a car. Choose Explore under You first.',5);return}
    load(countryside(profile.seed))
  }
  tips=null
  openTitle()
  opening.watch(0)
}
// The first screen again, over the place the player is in.
function titleAgain(){
  close()
  if(opening||game.returnToDeck)return
  tips=null
  openTitle({name:game.world.name})
}
// A new game: the opening from the start, and a new traveler. Asks first, because the old one is gone after it.
function freshPage(){
  show('Start a new game','fresh')
  node('p','You see the opening again and begin on Main Street as a new traveler.')
  node('p','This clears your character, your places and what you have collected on this device. It cannot be undone. Sound, display and unit settings stay, and so do your museum rubbings.')
  const row=node('div','',box,'row')
  button('Start a new game',()=>{
    const kept={}
    for(const k of ['units','lighting','volumes','voice','music','tune','sound','flyovers','cast','tuning','liveDefaults','noAsk'])if(k in profile)kept[k]=profile[k]
    close()
    opening?.leave()
    profile={...newProfile(),...kept}
    audio.cast=profile.cast||={}
    audio.tuning=profile.tuning||={}
    save()
    load(countryside(profile.seed))
    tips=null
    openTitle()
    opening.watch(0)
  },false,row).classList.add('danger')
  button('Keep playing',close,true,row)
}
// Whether the player has something in their ears: a station, real or made here.
const listening=()=>audio.enabled&&(!!station||audio.music&&!!ownStations[profile.tune])
function tuneIn(id){
  if(station)stopRadio()
  profile.tune=audio.tune=id==='mood'?undefined:id
  profile.music=audio.music=id!=='off'
  if(id==='off')profile.tune=audio.tune=undefined
  else{sound(true);profile.sound=true}
  save()
}
// The first drive with nothing on: a friendly question, once in a while, never in the way.
let asked=false
function askRadio(){
  if(asked||qa&&!params.has('ask')||opening||panel.open||!game.vehicle||game.vehicle.animal||game.vehicle.boat||game.returnToDeck||station||ownStations[profile.tune]||profile.noAsk)return
  asked=true
  const ask=$('ask'),done=()=>{ask.hidden=true;canvas.focus({preventScroll:true})}
  ask.replaceChildren()
  node('p',navigator.onLine?'Some music for the road? There may be a real station near '+game.world.name+'.':'Some music for the road?',ask)
  const row=node('div','',ask,'row')
  if(navigator.onLine)button('Find a local station',()=>{done();radio()},true,row)
  for(const [id,{name}] of Object.entries(ownStations))button(name,()=>{done();tuneIn(id);game.message('Anytown '+name+' · made up as you listen. R changes the station.',5)},false,row)
  button('Not now',done,false,row)
  button('Don’t ask again',()=>{profile.noAsk=true;save();done()},false,row)
  ask.hidden=false
}
function builder(){
  show('Your look','builder')
  const A=profile.appearance||(profile.appearance=defaultAppearance())
  node('p','You are the traveler who just stepped off the train into Anytown. Make them yours — this look travels with you to every town, and locals will use your name.')
  node('p',"Chris's own look: short brown hair, stubble, blue eyes and a black T-shirt. One tap applies the lot:")
  go("Use Chris's look",()=>{Object.assign(A,defaultAppearance());save();builder()},true)
  const nameRow=node('label','Name')
  const nameInput=node('input','',nameRow);nameInput.value=A.name||'';nameInput.maxLength=24
  nameInput.setAttribute('aria-label','Character name')
  const pick=(label,list,key,current,convert=v=>v)=>{
    const row=node('label',label)
    const found=list.find(x=>x[1]===current)
    const sel=options(row,list.map(x=>x[0]),()=>{A[key]=convert(list[sel.selectedIndex][1])},found?found[0]:list[0][0])
    return sel
  }
  pick('Appearance',BUILDER.presentation,'presentation',A.presentation)
  pick('Build',BUILDER.build,'buildG',A.buildG,v=>+v)
  pick('Skin',BUILDER.skin,'skin',A.skin)
  pick('Hair colour',BUILDER.hair,'hair',A.hair)
  pick('Hair style',BUILDER.hairStyle,'hairStyle',A.hairStyle)
  pick('Beard',[['Full beard','full'],['Stubble','stubble'],['Clean-shaven','none']],'beard',A.beard?(A.beardStyle||'full'):'none',v=>{A.beardStyle=v==='full'?'full':'stubble';return v!=='none'})
  pick('Eyes',BUILDER.eye,'eye',A.eye)
  pick('Glasses',[['Sunglasses','sun'],['None','none']],'glasses',A.glasses||'sun')
  pick('Top',[['Dress for the weather','auto'],['T-shirt','tee'],['Jacket','jacket']],'top',A.top||'auto')
  pick('Color of the top',BUILDER.jacket,'jacket',A.jacket)
  pick('Trousers',BUILDER.trousers,'trousers',A.trousers)
  go('Apply look',()=>{
    A.name=nameInput.value.trim()||'Traveler'
    profile.appearance=A
    if(game.player)game.player.name=A.name
    save();scenery()
    game.message('Look applied · '+A.name,4)
  },true)
  go('Back',menu,false)
}
// The real town where the city limits are known, else the name the district was opened with.
const whistle=new NoonWhistle()
const limits=new Limits(),spoken=new Voice(),gps={next:null,turning:null,time:-1}
function townOf(p){
  const w=game.world,place=w.osm?limits.at(position(w,p)):null
  return place?placeName(place):/^-?\d+\.\d+, *-?\d/.test(w.name)?'':w.name
}
function navigate(g){
  if(g.time>=gps.time&&g.time<gps.time+.25)return
  gps.time=g.time
  const w=g.world,spot=w.osm&&!g.transit?position(w,g.focus):null
  if(spot)limits.load(spot)
  const was=g.place;g.place=spot?limits.at(spot):null
  if(was?.town&&g.place?.town&&was.town!==g.place.town){w.name=g.place.town;g.message('Entering '+placeName(g.place),4)}
  const driving=g.vehicle&&!g.vehicle.boat&&!g.drone
  gps.next=driving?nextStreet(w,g.body):null
  gps.turning=driving?nextTurn(g):null
  if(!driving||g.riding||profile.gpsVoice===false||!gps.turning?.side)return
  const line=spoken.cue(gps.turning,Math.abs(g.vehicle.speed),profile.units==='Metric')
  if(line)audio.speak({name:'GPS',line})
}
function buildingPanel(b){
  const place=game.world.places.find(p=>p.building===b)||(b.name?game.world.places.find(p=>p.name===b.name):null)
  let address=addressOf(game.world,b)
  const named=b.name||place?.name,name=named||address.text||'Building'
  show(name,'building')
  const where=node('p'),source=node('small')
  const label=()=>{
    where.textContent=[named?address.text:b.kind===1?'House':'',[townOf(b),address.zip].filter(Boolean).join(' ')].filter(Boolean).join(named?' · ':' in ')
    where.hidden=!where.textContent
    if(!named&&address.text)$('panelTitle').textContent=address.text
  }
  const estimate=()=>address.sure?'Address recorded in OpenStreetMap.':address.number?'Probable street, worked out from the house numbers nearby.':address.street?'The map has no house number here.':''
  label()
  source.textContent=address.sure||!game.world.osm?estimate():'Looking up the recorded address…'
  if(!address.sure&&game.world.osm)recordedAddress(game.world,b).then(mail=>{
    if(!source.isConnected)return
    if(mail){address=mail;label()}
    source.textContent=estimate()
  })
  const facts=[]
  if(b.height)facts.push(Math.round(b.height)+' m tall')
  if(b.floors)facts.push(b.floors+' floors')
  if(facts.length)node('p',facts.join(' · '))
  const sku=skuFor(b)
  node('p',`SKU ${sku} · ${b.role||b.type||'building'}`)
  go('Report this (GitHub issue)',()=>window.open(issueUrl(sku,named||address.text||'Building',address.text,`district "${game.world.name}" near ${Math.round(b.x)}, ${Math.round(b.z)}`),'_blank','noopener'))
  const lm=[...(game.world.landmarks||[])].sort((a,c)=>distance(b,a)-distance(b,c)).find(p=>distance(b,p)<80)
  const wiki=(place&&wikiKey(place))?place:(b.wikipedia||b.wikidata)?{...b,wikipedia:b.wikipedia,wikidata:b.wikidata,x:b.x,z:b.z}:null
  if(wiki)go('Read on Wikipedia',()=>article(place||wiki),true)
  else if(lm){
    node('p',lm.extract||'')
    go('Read the full article',()=>article({...lm}),true)
  }else node('p','No Wikipedia article is linked to this building yet.')
  go('Directions',()=>{game.setTarget({x:b.x,z:b.z,name:named||address.text||'Building'});close()},false)
  go('Nearby landmarks',()=>landmarks({x:b.x,z:b.z,name:named||address.text||'Building'}),false)
}
// License plate cameras: what they do, what the map knows about this one, and where that comes from.
function platePanel(c){
  show(plateCard.title,'building')
  node('p',plateCard.text)
  const facts=plateFacts(c)
  if(facts.length)node('p',facts.join(' · '))
  const source=node('div','',box,'stack')
  for(const [label,url] of plateLinks(c)){
    const link=node('a',label,source);link.href=url;link.target='_blank';link.rel='noopener'
  }
  node('small',c.id?'Location and details recorded by OpenStreetMap contributors.':'This one belongs to the game. Real towns show the cameras people have mapped.',source)
}
function turbinePanel(t){
  show('Wind turbine','building')
  for(const line of turbineFacts(t,lengthText))node('p',line)
  const source=node('div','',box,'stack'),link=node('a','U.S. Wind Turbine Database · USGS',source)
  link.href='https://energy.usgs.gov/uswtdb/';link.target='_blank';link.rel='noopener'
}
function flightPanel(spot){
  const a=departure(spot,game.ms+game.zoneOffset)
  show(a.airline+' · '+a.flight,'building')
  node('h3',a.from+' → '+a.to)
  node('p','Departure · '+a.time+' local')
  node('strong',a.status)
  node('p',a.aircraft+' · '+a.registration)
}
function metroPanel(){
  const t=game.transit
  if(!t)return
  const train=facingTrain(t)
  const {metro}=game.world,brand=metro.name||'Metro',nyc=metro.style==='nyc'
  show(brand+' · '+t.stop.name,'metro')
  const left=node('div','',box,'stack')
  const diagram=node('canvas','',left,'railMap')
  diagram.setAttribute('aria-label',(metro.title||'DC Metro')+' tracks and stations. Your position is marked in gold.')
  const area=node('div','',box,'stack')
  const legend=node('div','',left,'row lines')
  for(const line of nyc?t.stop.routes:metro.lines){
    const badge=node('small',line.name.replace(' Line',''),legend)
    badge.style.setProperty('--line',line.colour)
  }
  node('small',nyc?'Gold marks your position. Only underground stations are open: trains pass the elevated ones and turn back where a line stays above ground.':'Gold marks your position. Trains turn back at the edge of the playable district.',left)
  if(t.train){
    node('p',train.line.name+' toward '+train.end,area)
    const list=node('ol','',area,'stationList')
    list.style.setProperty('--line',train.line.colour)
    const stops=[...train.line.stations]
    if(train.dir<0)stops.reverse()
    for(const key of stops){
      const stop=metro.byName.get(key),row=node('li',stop.name,list)
      if(stop===t.stop)row.className='here'
      if(key===train.to)row.append('  ·  Next')
      const transfer=(stop.routes||stop.lines).filter(l=>nyc?l.name!==train.line.name:l.track!==train.line.track)
      if(transfer.length)node('small','Change for '+transfer.map(l=>l.name.replace(/ Line| train/,'')).join(', '),row)
    }
    node('small','Walk through an open door to step off. Press F during the ride to leave at the next stop.',area)
    const views=node('div','',area,'row')
    go('Look down aisle',()=>cam.trainView(t,'aisle'),false,views)
    go('Face doors',()=>cam.trainView(t,'doors'),false,views)
  }else{
    node('p','Choose a train for this side of the platform. Walk aboard when its doors open.',area)
    for(const route of departures(t.stop)){
      const on=route.line===train.line&&route.dir===train.dir
      const queued=route.line===train.queued?.line&&route.dir===train.queued.dir
      const b=go('',()=>requestService(game,route),false,area)
      b.className='service'
      b.style.setProperty('--line',route.line.colour)
      node('span',route.line.name+' → '+route.end,b)
      node('small',(queued?'Requested  ·  ':on?'Current train  ·  ':'')+'Next stop  ·  '+route.next,b)
    }
    node('small','Walk around the base of the stairs to reach the other track.',area)
  }
  map.render(diagram,game,cam,false)
}
function place(o){
  if(o.type==='flockcam')return platePanel(o)
  if(o.role==='zoo')return zooPage(o.species)
  if(o.role==='foundry')return useTerminal()
  if(o.role==='community')return communityPage()
  if(o.role==='workshop'||o.role==='counter')return kiosk.counter()
  if(o.role==='product')return kiosk.detail(o.sku)
  if(o.role==='station'){
    const s=o.metro
    emit('metroView',Math.atan2(s.entry.x-game.player.x,s.entry.z-game.player.z))
    game.message('Walk between the rails and down the stairs.',4)
    return
  }
  if(wikiKey(o))return article(o)
  if(o.role==='mapped')return landmarks(o)
  show(o.name,'visit')
  const atHome=o.role==='house'
  if(atHome){
    go('Rest until morning',()=>{game.setHour(8)})
  }
  if(atHome||o.role==='cinema'){
    go('Watch Last Train West',()=>{
      if(!profile.unlocked.includes('roadster'))profile.unlocked.push('roadster')
      game.shiftHour(2)
      game.say('Guide','Two hours of train whistles, and that red roadster by the curb. It’ll be here next time you come to town.')
    },true)
  }
  if(['diner','cafe','inn'].includes(o.role)&&!game.world.osm){
    go('Have a meal',()=>{game.say('Cook','Just like Sunday dinner. Except edible.')})
  }
  go('Back to the street',()=>{})
}
function lengthText(n){return fmt.length(n)}
function planner(){
  if(!trip){
    towns()
    node('p','Start a road trip by searching for your first town. Once there, open M and select Road trip to add more stops.').className='lead'
    box.prepend(box.lastElementChild)
    return
  }
  show('Road trip','planner')
  const {signal}=abort
  const stops=game.itinerary.slice()
  const plan=node('div','',box,'stack')
  const form=node('form','',box,'search')
  const query=node('input','',form)
  query.placeholder='Next town'
  query.setAttribute('aria-label','Next town')
  node('button','Find',form,'primary')
  const info=node('small','Choose towns in driving order. The line on the map follows local roads toward each stop. Distances are straight-line estimates.')
  info.setAttribute('role','status')
  const results=node('div','',box,'stack')
  function draw(){
    plan.replaceChildren()
    node('p','From '+game.world.name,plan)
    for(const [i,p] of stops.entries()){
      const row=node('div','',plan,'waypoint')
      node('span',(i+1)+'. '+p.name+' · '+lengthText(distance(stops[i-1]||game.body,p)),row)
      button('Remove',()=>{stops.splice(i,1);draw()},false,row)
    }
    if(stops.length)button('Follow route',()=>{
      if(game.job)throw Error('Finish or cancel your current job first.')
      game.roadTrip(stops)
      close()
      game.message('First stop · '+stops[0].name)
    },true,plan)
    if(game.itinerary.length)go('End road trip',()=>game.roadTrip([]),false,plan)
  }
  draw()
  function choices(rows){
    results.replaceChildren()
    const start=stops.at(-1)||game.body
    for(const place of rows){
      const p={...place,...mapPoint(game.world,place),town:true}
      const d=distance(start,p)
      if(d<260||d>250000)continue
      button('Add '+p.name+' · '+lengthText(d),()=>{
        stops.push(p)
        query.value=''
        results.replaceChildren()
        info.textContent='Add another stop or follow your route.'
        draw()
        panel.scrollTop=0
        query.focus({preventScroll:true})
      },false,results)
    }
    if(!results.childElementCount)info.textContent='Try a town between '+lengthText(260)+' and '+lengthText(250000)+' from your last stop.'
  }
  let serial=0
  form.onsubmit=async e=>{
    e.preventDefault()
    const id=++serial
    info.textContent='Finding towns…'
    try{
      const rows=await search(query.value.trim(),signal)
      if(signal.aborted||id!==serial)return
      info.textContent='Choose a stop. Distances are straight-line estimates.'
      choices(rows)
    }catch{info.textContent='Try a city name or latitude, longitude.'}
  }
  query.focus({preventScroll:true})
}
function landmarks(at=game.body){
  const localName=at===game.body?game.world.name:at.name
  if(!game.world.osm){
    show('Wikipedia landmarks','wiki')
    node('p','Anytown is fictional — learn the ropes here, then choose a real town and press L for nearby articles.')
    button('Choose a town',towns,true)
    return
  }
  show('Wikipedia landmarks','wiki')
  const {signal}=abort
  const info=node('p','Finding articles near '+(localName||game.world.name)+'…')
  info.setAttribute('role','status')
  const list=node('div','',box,'stack')
  const tagged=game.world.places.filter(p=>wikiKey(p)&&distance(at,p)<1500).sort((a,b)=>distance(a,at)-distance(b,at))
  const seen=new Set()
  function add(p){
    if(seen.has(p.name)||seen.size>=36)return
    seen.add(p.name)
    button(p.name+' · '+lengthText(distance(p,game.body)),()=>article(p),false,list)
  }
  tagged.slice(0,6).forEach(add)
  nearby(game.world,at,signal).then(rows=>{
    if(signal.aborted)return
    rows.forEach(add)
    info.textContent=seen.size?'Near '+(localName||game.world.name)+' · Select a place to read or get directions.':'No articles nearby. Try another district.'
  }).catch(()=>{
    if(signal.aborted)return
    info.textContent=seen.size?'Linked places on this map':'Wikipedia is unavailable. Check your connection or try again later.'
    button('Try again',()=>landmarks(at))
  })
}
function article(p){
  show('Local history','article')
  const {signal}=abort
  const title=node('h3',p.name)
  const intro=node('p','Loading Wikipedia preview…')
  const source=node('div','',box,'stack')
  button('Directions · '+lengthText(distance(game.body,p)),()=>{
    if(game.job)throw Error('Finish or cancel your current job first.')
    if(trip)game.roadTrip([{name:p.name,x:p.x,z:p.z,town:true,landmark:true}])
    else game.setTarget(p)
    close()
  },true)
  button('Nearby landmarks',()=>landmarks())
  if(p.extract){
    intro.textContent=p.extract
    for(const [label,url] of [['Read on Wikipedia · Article contributors',p.url],['Excerpt · CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/']]){
      const link=node('a',label,source);link.href=url;link.target='_blank';link.rel='noopener'
    }
    node('small','Offline pack copy · may lag the current article.',source)
    if(window.speechSynthesis)button('Read aloud',()=>{sound(true);audio.speak({name:'Guide',line:p.extract},true)},false,source)
    return
  }
  summary(wikiKey(p),signal).then(a=>{
    if(signal.aborted)return
    title.textContent=a.title
    intro.textContent=a.text
    for(const [label,url] of [['Read on Wikipedia · Article contributors',a.url],['Excerpt · CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/']]){
      const link=node('a',label,source);link.href=url;link.target='_blank';link.rel='noopener'
    }
    if(window.speechSynthesis)button('Read aloud',()=>{sound(true);audio.speak({name:'Guide',line:a.text},true)},false,source)
  }).catch(()=>{if(!signal.aborted)intro.textContent='No Wikipedia preview available. Directions still work.'})
}
// Guided first visit: Anytown is the procedural playground — a walkable
// version of the repo where every system is prototyped in miniature.
const TOUR_STOPS=[
  {name:'Union Depot station',x:57,z:103,yaw:0,text:"You stepped off the train — this is your arrival in Anytown, the fictional prototype town. Everything in the real game is rehearsed here first, in miniature, before it spreads to real mapped towns."},
  {name:'Showcase houses',x:150,z:-2,yaw:Math.PI,text:"Six house types in a row: gabled and hip roofs, shingle and metal, wood, brick and stone. Every downloaded town draws its homes from the same families."},
  {name:'Chase bank and the sign cluster',x:228,z:-2,yaw:Math.PI,text:"A real Chase branch with a live LED clock/temp sign, beside speed-limit, distance, lottery, exit and camera signs — each one a tracked SKU you can click and report."},
  {name:"Dale's gas and rentals",x:34,z:-3,yaw:0,text:"Live Iowa gas prices on the pumps and the big LED pylon. Next door, Dale's Rentals: rent a car by walking up and pressing F — no stealing cars in Anytown. Mapped rental companies in real towns stock cars the same way."},
  {name:'Showcase Park pond',x:165,z:24,yaw:0,text:"Pond on a gentle bank swell with coping, paths, a chain fence and lit flags. Watch the grass — ducks, robins and pigeons live hereabouts, and they flush if you walk right up."},
  {name:'Anytown Zoo',x:230,z:44,yaw:-Math.PI/2,text:"Regional exhibit grounds: wetlands at the pond, a Florida aviary garden, woodland for interior birds, a prototype aviary, a reptile garden and the farm paddock. Every sign opens the species case — taxonomy, range, migration, and whether it lives wild in-game yet. Habitats carry SKUs like everything else."},
  {name:'Anytown Workshop',x:158,z:140,yaw:Math.PI,text:"The procedural supercenter: departments of candidate assets with SKUs, votes and try-before-you-ship displays. This is where new props earn their way into the game."},
  {name:'Community Center & Library',x:103,z:38,yaw:-Math.PI/2,text:"Public computers inside: the project's GitHub, discussions, roadmap and the maintainer's other projects — the real pages, one click away. Meet the community, file via SKU, or propose your own redesign."},
  {name:'Silo climb',x:-99,z:-36,yaw:Math.PI,text:"The grain silos have working ladders (W/S to climb). Climb one — the same mechanic can carry to water towers, signs and buildings in real cities."},
]
function tourPage(i){
  const stop=TOUR_STOPS[i]
  show('Playground tour · '+(i+1)+' of '+TOUR_STOPS.length,'tour')
  node('p',stop.text)
  if(i===0)go('Start at the station',()=>gotoTourStop(0),true)
  else if(i<TOUR_STOPS.length-1)go('Next stop: '+TOUR_STOPS[i+1].name,()=>gotoTourStop(i+1),true)
  else go('Finish the tour',()=>{close()},true)
  if(i>0)go('Back: '+TOUR_STOPS[i-1].name,()=>tourPage(i-1),false)
  if(i>0)go('Free explore',()=>{close()},false)
}
function gotoTourStop(i){
  opening?.leave()
  const stop=TOUR_STOPS[i]
  if(game.vehicle)game.leave()
  Object.assign(game.player,{x:stop.x,z:stop.z,yaw:stop.yaw,wantedYaw:stop.yaw,speed:0,deck:0})
  game.setTarget({x:stop.x,z:stop.z,name:stop.name})
  tourPage(i)
}
function zooPage(id){
  const a=animalById(id)
  if(!a){
    show('Anytown Zoo','zoo')
    node('p','Regional exhibit grounds east of Showcase Park. Every habitat carries a SKU; click a sign to open the species case — taxonomy, range, migration, and how the animal lives (or will live) in the game. Live species also appear wild across real towns in their proper regions and seasons.')
    for(const r of REGIONS){
      node('h3',r.name)
      node('p',r.blurb)
      for(const sp of ANIMALS.filter(x=>regionOf(x)===r.id))
        go(`${sp.sku} · ${sp.common}${sp.status==='prototype'?' (prototype)':''}`,()=>zooPage(sp.id),false)
    }
    go('Back to the street',()=>{},false)
    return
  }
  show(a.common,'zoo')
  node('p',`${a.sku} · ${a.scientific} · ${a.conservation}`)
  node('p',`Classification: Animalia › Chordata › ${a.className} › ${a.order} › ${a.family} › ${a.scientific}`)
  node('p','Range: '+a.regions)
  node('p','Migration: '+a.migration)
  node('p','Habitat: '+a.home)
  node('p','Diet: '+a.diet)
  node('p',`In Anytown: ${a.game} Status: ${a.status==='live'?'lives wild in-game now':a.status==='prototype'?'prototype display — not yet wild':'planned'}. Where: ${a.where||a.regions}`)
  go('Report / propose on GitHub',()=>window.open(issueUrl(a.sku,a.common,a.scientific,`Anytown Zoo exhibit`,'sku,area:wildlife,prototype'),'_blank','noopener'))
  go('Zoo index',()=>zooPage(),false)
  go('Back to the street',()=>{},false)
}
const spots=()=>game.world.lookouts?.length?game.world.lookouts:lookouts
function standAtFalls(index){
  const {x,z,yaw,alt,zoom}=spots()[index]
  cam.switch(game,'first')
  Object.assign(game.player,{x,z,yaw,wantedYaw:yaw,speed:0,deck:0,crouch:false})
  const portrait=index===0&&!game.world.water&&window.innerWidth<window.innerHeight
  if(portrait)game.player.yaw=game.player.wantedYaw=-1.12
  Object.assign(cam,{heading:game.player.yaw,aim:null,lookUntil:0,zoom:portrait?1.14:zoom,alt,cut:true})
  view.dirty=true
  $('riverView').selectedIndex=index
  clear()
}
function setupFalls(){
  const enabled=!!game.world.falls
  $('hud').classList.toggle('atFalls',enabled)
  document.querySelector('#district strong').textContent=enabled?game.world.river||'Big Sioux River':'Anytown, USA'
  $('riverTools')?.remove()
  if(!enabled)return
  game.flowPaused=reduced
  const row=node('div','',$('hud'))
  row.id='riverTools'
  const point=options(row,spots().map(p=>p.name),()=>standAtFalls(point.selectedIndex),spots()[0].name)
  point.id='riverView'
  point.setAttribute('aria-label','Move to viewpoint')
  const timeLabel=node('label','Sun',row)
  const time=node('input','',timeLabel)
  time.id='riverTime'
  time.type='range'
  const [from,to]=game.world.sunRange||[15,20]
  time.min=from*60;time.max=to*60;time.step=1
  time.setAttribute('aria-label','Afternoon and sunset, local time')
  time.oninput=()=>{
    game.setHour(Number(time.value)/60)
    game.rate=0
    view.dirty=true
  }
  const detail=options(row,['Fine water','Pixel water'],v=>{game.fallsPitch=v==='Fine water'?.012:.19},'Fine water')
  detail.setAttribute('aria-label','Water detail')
  const motion=button('',()=>{game.flowPaused=!game.flowPaused;label()},false,row)
  function label(){motion.textContent=game.flowPaused?'Play water':'Pause water'}
  label()
  row.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','Enter'].includes(e.code))e.stopPropagation()
  }
}
function enterWarehouse(){
  if(game.vehicle||game.transit||game.climbing){
    error('Step out on foot to visit the warehouse.')
    return
  }
  if(game.drone)cam.switch(game,'first')
  opening?.leave()
  close()
  standAtTerminal()
  frame(0)
}
function standAtTerminal(){
  const narrow=window.innerWidth<window.innerHeight
  const x=BAY.x+(narrow?6:4.8),z=BAY.z+monitor.z+(narrow?3.95:3.7)
  const yaw=Math.PI+.19
  Object.assign(game.player,{x,z,yaw,wantedYaw:yaw,speed:0,lift:0,crouch:false,deck:0})
  cam.switch(game,'first')
  Object.assign(cam,{heading:yaw,aim:null,alt:.06,cut:true})
  view.dirty=true
}
function terminal(){
  deck??=deckComputer(game,view,{node,button,canvas,clear,reduced,startSigns:kiosk.startSigns})
  return deck
}
function useTerminal(){
  guide.hush()
  terminal().begin()
  frame(0)
}
function communityPage(){
  show('Community Center & Library','community')
  node('p',"Public computer — welcome, maker. Anytown is crowd-built: people bring ideas, photos, references and taste; AI tools help with the structural components under human direction. Every object in town carries an SKU — click it, read the number, and take the conversation to GitHub where it can become a fix or a pull request.")
  const open=(label,url)=>go(label,()=>window.open(url,'_blank','noopener'))
  open('Project discussions (meet the community)','https://github.com/tweakyourpc/anytown/discussions')
  open('Roadmap and milestones','https://github.com/tweakyourpc/anytown/milestones')
  open('File an issue / propose a change','https://github.com/tweakyourpc/anytown/issues/new/choose')
  open('Feature canon (FEATURES.md)','https://github.com/tweakyourpc/anytown/blob/main/FEATURES.md')
  mapFile()
  open("The maintainer's other GitHub projects",'https://github.com/tweakyourpc?tab=repositories')
  open('Follow the project','https://github.com/tweakyourpc')
  go('Back to the street',()=>{},false)
}
function mapPage(){
  if(game.transit)return metroPanel()
  show('County map','map')
  const big=node('canvas');big.id='bigmap';big.setAttribute('aria-label','Select a point for directions or use the destination list.')
  const area=node('div','',box,'stack')
  node('p',game.world.name+' · Pick a stop or tap the map.',area)
  const list=game.destinations()
  const search=node('input','',area)
  search.placeholder='Search local streets and places'
  search.setAttribute('aria-label',search.placeholder)
  const select=node('select','',area)
  select.setAttribute('aria-label','Destination')
  const info=node('p','',area)
  if(game.world.metro){
    const s=closestStation(game.world,game.focus)
    const brand=game.world.metro.name||'Metro',entrance=s&&{name:brand+' · '+s.name,x:s.x,z:s.z,role:'station'}
    if(s)button('Nearest '+brand+' · '+s.name+' · '+lengthText(distance(s,game.focus)),()=>{
      game.setTarget(entrance)
      map.zoom=2
      map.pan=s
      draw()
    },false,area)
  }
  const portalBtn=document.createElement('button')
  portalBtn.type='button';portalBtn.className='pill'
  area.appendChild(portalBtn)
  portalBtn.onclick=()=>{
    if(!game.target)return
    const road=closestRoad(game.world,game.target,30)
    game.openPortal({kind:'local',x:game.target.x,z:game.target.z,yaw:road?.yaw??game.body.yaw,
      name:game.target.name||formatLatLon(position(game.world,game.target))})
    close()
  }
  const famous=[...(game.world.landmarks||[]),...game.world.places.filter(p=>p.name&&p.role!=='station'&&p.role!=='zoo')]
    .sort((a,b)=>distance(game.focus,a)-distance(game.focus,b)).slice(0,3)
  if(famous.length){
    node('small','Famous nearby — tap to pin a portal:',area)
    for(const p of famous)button('◎ '+p.name+' · '+lengthText(distance(game.focus,p)),()=>{game.setTarget({x:p.x,z:p.z,name:p.name});draw()},false,area)
  }
  function draw(){
    map.render(big,game,cam,false)
    info.textContent=game.target?game.target.name+' · '+lengthText(distance(game.focus,game.target))+' away':game.walking?'Choose a destination to walk or fly to.':'M marks your Mazda.'
    portalBtn.disabled=!game.target
    portalBtn.textContent=game.target?'◎ Open portal at '+game.target.name:'Tap the map to pin a portal destination'
  }
  function refresh(){
    select.replaceChildren()
    const q=search.value.trim().toLowerCase()
    const matches=list.filter(p=>p.name.toLowerCase().includes(q)||p.role==='memorial'&&['the wall','vietnam wall','vietnam memorial'].includes(q))
    node('option',matches.length?'Select destination':'No matching stops',select)
    for(const p of matches)node('option',p.name,select)
    select.onchange=()=>{if(select.selectedIndex>0){game.setTarget(matches[select.selectedIndex-1]);draw()}}
  }
  search.oninput=refresh;refresh()
  const tools=node('div','',area,'row')
  const points=new Map()
  let drag=false
  const center=()=>[big.clientWidth/2,big.clientHeight/2]
  function shift(x,y,dx,dy,factor){
    const before=map.point(x,y)
    map.zoom=clamp((map.zoom||1)*factor,1,16)
    const [cx,cy]=center(),a=map.area
    const scale=Math.min(big.clientWidth/a.w,big.clientHeight/a.h)*.961*map.zoom
    map.pan={x:clamp(before.x-(x+dx-cx)/scale,a.x0,a.x0+a.w),z:clamp(before.z-(y+dy-cy)/scale,a.z0,a.z0+a.h)}
    draw()
  }
  button('−',()=>shift(...center(),0,0,.67),false,tools).ariaLabel='Zoom out'
  button('+',()=>shift(...center(),0,0,1.5),false,tools).ariaLabel='Zoom in'
  button('Reset map',()=>{map.pan=null;map.zoom=1;draw()},false,tools)
  big.onwheel=e=>{e.preventDefault();shift(e.offsetX,e.offsetY,0,0,Math.exp(-e.deltaY*.0016))}
  big.onpointerdown=e=>{
    if(!points.size)drag=false
    else drag=true
    big.setPointerCapture(e.pointerId)
    points.set(e.pointerId,[e.offsetX,e.offsetY])
  }
  big.onpointermove=e=>{
    const old=points.get(e.pointerId)
    if(!old)return
    const [x,y]=old,dx=e.offsetX-x,dy=e.offsetY-y
    if(!drag&&Math.hypot(dx,dy)<5)return
    drag=true
    const other=[...points.values()].find(p=>p!==old)
    if(other){
      const [u,v]=other
      shift((x+u)/2,(y+v)/2,dx/2,dy/2,Math.hypot(e.offsetX-u,e.offsetY-v)/Math.max(1,Math.hypot(x-u,y-v)))
    }else shift(x,y,dx,dy,1)
    points.set(e.pointerId,[e.offsetX,e.offsetY])
  }
  big.onpointercancel=e=>{drag=true;points.delete(e.pointerId)}
  big.onpointerup=e=>{
    if(points.delete(e.pointerId)&&!drag){
      const p=map.point(e.offsetX,e.offsetY)
      const s=game.world.metro?.stations.find(stop=>Math.min(distance(stop,p),distance(stop.point,p))*map.scale<10)
      game.setTarget(s?{x:s.x,z:s.z,name:(game.world.metro.name||'Metro')+' · '+s.name}:p)
      draw()
    }
  }
  draw()
  button(game.autopilot?'Stop autopilot':game.drone||game.walking?'Fly route':'Start driverless',()=>{
    if(game.autopilot){game.endTrip(false);close();return}
    if(game.walking&&game.target&&!game.drone)act('drone')
    const problem=game.startTrip()
    if(problem)error(problem)
    else close()
  },true,area)
  go('Follow on my own',()=>{},false,area)
  if(!game.walking)button('Road trip',planner,false,area)
  button('Wikipedia landmarks',()=>landmarks(),false,area)
  go('Clear route',()=>game.roadTrip([]),false,area)
  button('Drone survey',()=>act('survey'),false,area)
  button('Choose a town',towns,false,area)
  node('small',game.walking?'Fly to a pin, then press T to walk there.':'Autopilot stops at the nearest mapped road. Steer to take over.',area)
}
// Places to explore: regions, then kinds of place, then the place itself (places.js).
let shelf=null
const stageMark=(p,parent)=>node('span',p.label,parent,'stage s'+p.stage)
const parkHere=()=>game.world.park&&places.find(p=>p.kind==='park'&&('en:'+game.world.park===p.wikipedia||p.name===game.world.park||game.world.name.startsWith(p.name)))
function openLink(label,url,parent=box,cls='wide'){
  const a=node('a',label,parent,cls);a.href=url;a.target='_blank';a.rel='noopener'
  return a
}
function explore(){
  show('Places to explore','explore')
  const here=parkHere()
  if(here){
    const b=button('You are in '+here.name,()=>placePage(here),true)
    node('small','Plaques nearby and more about the park',b)
  }
  node('p','Pick a part of the country. No place is finished yet. The labels show which ones have more detail so far.')
  const list=node('div','',box,'stack regions')
  regions.forEach((region,i)=>{
    const all=places.filter(p=>p.region===region),parks=all.filter(p=>p.kind==='park').length,rest=all.length-parks
    const b=button(region,()=>regionPage(i),false,list)
    node('small',[parks&&parks+' national park'+(parks>1?'s':''),rest&&rest+(parks?' more':'')+' place'+(rest>1?'s':'')].filter(Boolean).join(' · '),b)
  })
  button('Any other town or address',towns)
  makeBetter()
}
function makeBetter(place){
  node('h3','Make a place better')
  node('p',place?'Know '+place.short+' well? Tell us what is missing, or build it. The guide has every step.':'Something missing or wrong? Suggest a place, or build it yourself. The guide shows how the Golden Gate Bridge, Times Square and the National Mall were made.')
  const row=node('div','',box,'stack two')
  openLink(place?'Suggest a change':'Suggest a place',suggestUrl(place?{title:'Place: '+place.name,place:place.name,where:place.lat!=null?place.lat+', '+place.lon:place.state}:{}),row)
  openLink('How to build a place',guideUrl,row)
}
function regionPage(i,only='Everything'){
  shelf=()=>regionPage(i,only)
  show(regions[i],'explore')
  const all=places.filter(p=>p.region===regions[i]),choices=['Everything','More detail so far','Early versions']
  options(node('label','Show'),choices,v=>regionPage(i,v),only)
  const list=all.filter(p=>only===choices[0]||(only===choices[1]?p.stage>0:p.stage===0))
  if(!list.length)node('p',only===choices[2]?'Every place in this region has some extra detail already.':'Every place in this region is still an early version.')
  const groups=Object.entries(placeKinds).map(([kind,title])=>[title,list.filter(p=>p.kind===kind)]).filter(g=>g[1].length)
  for(const [title,rows] of groups){
    const d=node('details');d.open=groups.length===1||rows.length<6||title===placeKinds.park
    node('summary',title+' · '+rows.length,d)
    const box=node('div','',d,'stack')
    for(const p of rows){
      const b=button(p.short,()=>placePage(p),false,box)
      node('small',p.state,b);stageMark(p,b)
    }
  }
  button('All regions',explore)
}
async function openPlace(p,status){
  if(!p.open)return travelTo(metaOf(p),status)
  const [how,id]=p.open.split(':')
  if(how==='site')return openSite(siteById(id))
  if(how==='falls')return load(fallsPark())
  if(how==='home')return load(countryside('Anytown'))
  if(how==='wall')return visitWall()
  if(how==='metro')return load(await embeddedMap('washington'),null,'smithsonian')
  return load(await embeddedMap(id))
}
function placePage(p){
  const back=shelf
  show(p.name,'place');shelf=back
  const {signal}=abort,here=parkHere()===p
  const line=node('p',p.state+' ',box,'where');stageMark(p,line)
  const intro=node('p',p.wikipedia?'Loading Wikipedia preview…':'The fictional home town where every part of the game is tried out first.')
  if(p.note)node('p',p.note)
  const status=node('p','',box,'state');status.setAttribute('role','status')
  if(here){
    node('h3','Plaques nearby')
    const list=node('div','',box,'stack'),signs=(game.world.plaques||[]).map(a=>({...a,d:distance(a.reader,game.body)})).sort((a,b)=>a.d-b.d).slice(0,8)
    if(!signs.length)node('p','None on the map around you. Drive on and more will appear.',list)
    for(const a of signs){
      const b=button(a.title,()=>{if(game.job)throw Error('Finish or cancel your current job first.');game.setTarget({x:a.reader.x,z:a.reader.z,name:a.title});close()},false,list)
      node('small',lengthText(a.d)+' · Show the way',b)
    }
    button('All articles nearby',()=>landmarks())
  }
  button(here?'Go back to the start':'Go there',()=>openPlace(p,status),!here)
  if(!p.open&&!here)button('◎ Open a portal here',()=>{close();game.openPortal({kind:'district',meta:metaOf(p),name:p.name})})
  const source=node('div','',box,'stack')
  makeBetter(p)
  if(p.wikipedia)summary(wikiKey(p),signal).then(a=>{
    if(signal.aborted)return
    intro.textContent=a.text
    openLink('Read on Wikipedia · Article contributors',a.url,source,'')
    openLink('Excerpt · CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/',source,'')
    if(window.speechSynthesis)button('Read aloud',()=>{sound(true);audio.speak({name:'Guide',line:a.text},true)},false,source)
  }).catch(()=>{if(!signal.aborted)intro.textContent='No Wikipedia preview right now. You can still go there.'})
}
// Downloads a place and steps into it; what happens meanwhile is told in `status`.
function travelTo(place,status,half=1600){
  const {signal}=abort
  loading?.stop()
  const worker=loading=new Districts(place,half)
  status.textContent='Downloading '+place.name+'…'
  status.scrollIntoView({block:'nearest'})
  worker.request({x:0,z:0},n=>status.textContent='Downloading map · '+n,world=>{
    if(signal.aborted||worker!==loading)return
    load(world,worker)
    profile.recent=[place,...(profile.recent||[]).filter(p=>p.name!==place.name)].slice(0,3)
    save()
  },message=>{worker.stop();status.textContent=message})
}
// National parks get their reading panels once the map is up, and again as the streets roll on.
let lastPark=null
function plaquesOnArrival(world){
  const fresh=world.park!==lastPark;lastPark=world.park
  if(!world.park||!world.osm||!navigator.onLine)return
  const at=game.body,mark=places.find(p=>p.kind==='park'&&p.name===world.park)
  nearby(world,at).then(rows=>{
    if(game?.world!==world||world.plaques)return
    const self=wikiKey(mark)?.slice(5)||world.park
    rows=rows.filter(a=>a.name!==self&&a.name!==world.park)
    if(fresh)rows.unshift({name:world.park,wikipedia:'en:'+self,note:'Welcome',park:true,...forward(at,at.yaw||0,16)})
    installPlaques(world,rows,lengthText)
    view.dirty=true
  }).catch(()=>{})
}
function towns(recent=false){
  show('Choose a town','towns')
  const {signal}=abort
  const form=node('form','',box,'search')
  const query=node('input','',form)
  query.placeholder='City or coordinates'
  query.setAttribute('aria-label','City or latitude, longitude')
  query.focus({preventScroll:true})
  query.maxLength=100
  node('button','Search',form,'primary')
  const widths=[3200,4800,1600].map(n=>lengthText(n)+' across')
  const size=options(node('label','Area around you'),widths,()=>{},widths[0])
  const status=node('p','New streets download as you travel. Switching towns ends the current trip.')
  status.setAttribute('role','status')
  const results=node('div','',box,'stack')
  if(trip&&!game.walking)button('Drive to another town',planner)
  const loadPlace=place=>travelTo(place,status,[1600,2400,800][size.selectedIndex])
  function choose(place,container=results){
    button(place.name,()=>loadPlace(place),false,container)
    if(place.lat!==undefined)button('◎ Portal to '+place.name,()=>{
      close()
      game.openPortal({kind:'district',meta:{...place},name:place.name})
    },false,container)
  }
  let request=0
  form.onsubmit=async e=>{
    e.preventDefault()
    loading?.stop()
    results.replaceChildren()
    const q=query.value.trim(),id=++request
    if(/^(wall|the wall|vietnam( veterans)?( memorial)?( wall)?)$/i.test(q)){button(wallTitle,visitWall,false,results);status.textContent='Washington, DC · East approach';return}
    // Place codes of earlier versions still work here.
    const coded=/^\w{5}-\w{5}-\d$/.test(q)&&decodePlace(q)
    if(coded){choose({name:formatLatLon(coded),lat:coded.lat,lon:coded.lon});status.textContent='Choose how to get there.';return}
    const named=q.length>3&&!coordinates(q)?places.filter(p=>p.name.toLowerCase().includes(q.toLowerCase().replace(/^the /,''))):[]
    if(/^tipton$/i.test(q))button('Tipton · Iowa · Offline',async()=>load(await embeddedMap('tipton')),false,results)
    for(const p of named.slice(0,4))p.open?button(p.name,()=>placePage(p),false,results):choose(metaOf(p))
    if(named.length===1&&named[0].name.toLowerCase().startsWith(q.toLowerCase().replace(/^the /,''))){status.textContent='Choose how to get there.';return}
    status.textContent='Searching for towns…'
    try{
      const places=await search(q,signal)
      if(signal.aborted||id!==request)return
      places.forEach(place=>choose(place))
      status.textContent=places.length?'Choose a city to download its map.':'No matches. Try the city name alone.'
    }catch(e){if(id===request)status.textContent=e.message==='Failed to fetch'?'The search does not answer. The towns at the bottom of this page open without internet.':e.message}
  }
  node('small','City search by Open-Meteo and GeoNames · Maps by OpenFreeMap · Buildings by Overture Maps · Heights by Mapterhorn')
  const dests=[...(profile.recent||[]),...(profile.savedPlaces||[])]
  if(dests.length){
    const pickOne=options(node('label','Recent and saved'),dests.map(p=>p.name),()=>{},dests[0].name)
    button('Go',()=>loadPlace(dests[pickOne.selectedIndex]),true)
  }
  if(recent&&profile.recent?.length)loadPlace(profile.recent[0])
  // Anytown itself is made up, so only a spot in a real place can be saved or sent.
  if(trip){
    node('h3','This spot')
    shareSpot(box)
  }
  node('h3','Without internet')
  node('p','These towns are built into the game and open with no connection.')
  for(const [id,{name}] of Object.entries(builtins))button(name,async()=>load(await embeddedMap(id)))
  node('small','Map data © OpenStreetMap contributors · ODbL')
}
function flights(){
  show('Flights','flights')
  const liveBlocked=location.hostname.endsWith('github.io')
  node('p','Planes cross the sky everywhere. They are made up: real airports and routes, but no real flights. Real traffic needs the local game server.')
  const state=node('p','',box)
  state.setAttribute('role','status')
  const list=node('div','',box,'stack')
  function lookup(a){
    const {x,y,z}=offset(game,a)
    if(!game.drone)cam.switch(game,'first')
    cam.heading=Math.atan2(x,z)
    cam.alt=-Math.atan2(y,Math.hypot(x,z))
    cam.zoom=.55;cam.lookUntil=game.time+15
    game.message(a.name+' · '+lengthText(Math.hypot(x,z))+' · '+fmt.altitude(a.alt)+' · '+({projected:'Projected',simulated:'Simulated'}[air.mode]||'Estimated position'),9)
  }
  function rowsNow(){
    return air.current(game)
  }
  function drawRows(){
    list.replaceChildren()
    let shown=0
    for(const a of rowsNow()){
      if(air.mode==='live'&&Date.now()-a.time>95000)continue
      const o=offset(game,a);go(a.name+' · '+lengthText(Math.hypot(o.x,o.z))+' · '+fmt.altitude(a.alt)+' altitude',()=>lookup(a),false,list)
      shown++
    }
    return shown
  }
  if(air.mode==='simulated'){
    if(!drawRows())node('small','No plane within 45 km right now. Look again in a minute.',list)
    go('Turn off simulated flights',()=>{air.stop();profile.flyovers='off';save();flights()},false,list)
  }else if(air.mode==='off')go('Turn on simulated flights',()=>{air.simulate();profile.flyovers='simulated';save();flights()},true)
  if(air.mode==='projected'){
    node('p',air.pack?.notice||'Projected traffic — recorded flight paths replayed by time of day. Not live data.',list)
    if(!drawRows())node('small','No projected flights near this time of day in the recording window.',list)
    go('Turn off projected traffic',()=>{air.setProjected(false);flights()},true)
  }else{
    go('Recorded traffic near Sarasota',async()=>{
      state.textContent='Loading projected pack…'
      try{await air.loadPack();air.setProjected(true);state.textContent=air.pack.notice||'';flights()}
      catch{state.textContent='No projected pack here yet. Record one with scripts/record-flights.mjs (see README).'}
    },true)
  }
  if(liveBlocked){
    node('p','Live flyovers need the local game server — GitHub Pages is static. Projected traffic above works everywhere.',list)
    const a=node('a','Get the local edition',list)
    a.href='https://github.com/tweakyourpc/anytown#local-play'
  }else if(air.active&&air.mode==='live'){
    node('p','Real aircraft above '+game.world.name+'. The game server checks adsb.lol every 45 seconds using a rounded map position.',list)
    if(!drawRows())node('small','No recent airborne positions within 47 km.',list)
    go('Turn off live flyovers',()=>{air.stop();flights()},false,list)
    if(!air.rows.length)go('Check again',async()=>{await air.refresh(game);flights()},false,list)
  }else if(air.mode!=='projected'){
    go('Turn on live flyovers',async()=>{
      state.textContent='Checking the sky…'
      await air.refresh(game)
      flights()
    },false,list)
  }
  node('small','Aircraft appear enlarged for visibility. Live positions are estimated between reports; recorded positions replay a typical day; simulated flights are invented. For play only.',list)
  const link=node('a','Flight data © adsb.lol · ODbL 1.0',list)
  link.href='https://www.adsb.lol/';link.target='_blank';link.rel='noopener'
}
function sky(){
  show('Sky & weather','sky')
  const {signal}=abort
  const where=game.world.name,liveWeatherOn=profile.liveWeather&&(!game.world.falls||game.fallsLiveWeather),allLive=game.liveClock&&liveWeatherOn
  const now=Date.now(),realTime=new Date(now+utcOffset(now,game.world)).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit',timeZone:'UTC'})
  node('p',allLive?'You see '+where+' as it is right now: '+game.timeText+', '+(game.conditions.label||game.weather).toLowerCase()+'.'
    :'You are simulating '+[!game.liveClock&&'the time',!liveWeatherOn&&'the weather'].filter(Boolean).join(' and ')+' in '+where+'. It is really '+realTime+' there.',box,'mode')
  if(!allLive&&!game.world.falls)button('Back to the real time and weather',async()=>{
    realSky();game.setHour('live');save()
    const request=profile.liveWeather?liveWeather.update(game,true):null
    sky();await request
    if(panelPage==='sky')sky()
  },true)
  node('small','Whatever you choose here stays with this place. The next one opens on its own local time and weather again.')
  node('h3','Time')
  node('p',game.timeText+(game.liveClock?' · Real local time':' · Simulated')+' · '+game.rate+'× clock')
  const date=node('input','',node('label','Local date',box))
  date.type='date';date.value=game.dateText
  date.onchange=()=>{
    if(!date.validity.valid||!game.setDate(date.value)){date.value=game.dateText;return}
    profile.liveClock=false;save()
    dateStatus.textContent='Game date set. Real local time brings back today.'
  }
  const clock=node('input','',node('label','Local time',box))
  clock.type='time';clock.step=1;clock.value=game.clockText
  clock.onchange=()=>{
    const [h,m,sec=0]=clock.value.split(':').map(Number)
    if(!clock.value){clock.value=game.clockText;return}
    game.setHour(h+m/60+sec/3600);profile.liveClock=false;save()
    dateStatus.textContent='Clock set to '+game.timeText+', '+game.dateText+'.'
  }
  const steps=node('div','',box,'row')
  for(const [label,by] of [['−1 day',-86400000],['−1 hour',-3600000],['−1 min',-60000],['+1 min',60000],['+1 hour',3600000],['+1 day',86400000]])button(label,()=>{
    game.setMoment(game.ms+by);profile.liveClock=false;save();date.value=game.dateText;clock.value=game.clockText
    dateStatus.textContent='It is '+game.timeText+', '+game.dateText+'.'
  },false,steps)
  const dateStatus=node('small','Any year works. Sun, moon, planets, eclipses, seasons and holidays follow the date.')
  dateStatus.setAttribute('role','status')
  const row=node('div','',box,'row')
  for(const [label,t] of [['Dawn','dawn'],['Noon',12],['Dusk','dusk'],['Evening',20],['Night',23],['Real local time','live']]){
    go(label,()=>{game.setHour(t);profile.liveClock=t==='live';save()},false,row)
  }
  if(game.world.water?.tiles&&!game.drone&&!game.transit)for(const [label,dawn] of [['Sunrise on the water',true],['Sunset on the water',false]])button(label,()=>{
    if(!game.watchSun(dawn)){game.message('No open water with a clear view of the sun near here. Try a bay or a beach.',6);return}
    profile.liveClock=false;save();cam.switch(game,'street');cam.heading=game.vehicle.yaw;cam.cut=true;close()
  })
  if(game.world.timesSquare)button('New Year’s Eve, 11:58 PM',()=>{
    game.setDate(new Date(game.ms+game.zoneOffset).getUTCFullYear()+'-12-31');game.setHour(23+58/60);profile.liveClock=false;save()
    date.value=game.dateText;game.message('Two minutes to midnight. Watch the ball on One Times Square.',6)
  })
  if(!game.world.falls){
    node('h3','Moments worth seeing')
    const day=ms=>new Date(ms).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'})
    const about=m=>m.where+', '+day(m.ms+utcOffset(m.ms,m))+'. '+m.note
    let pick=moments[0]
    options(node('label','Moment'),moments.map(m=>m.name),v=>{pick=moments.find(m=>m.name===v);told.textContent=about(pick)},pick.name)
    const told=node('small',about(pick)),pair=node('div','',box,'row'),status=node('small');status.setAttribute('role','status')
    button('Go there',()=>{
      if(!navigator.onLine){status.textContent='Going there needs the internet.';return}
      ahead=pick;travelTo({name:pick.where,lat:pick.lat,lon:pick.lon,zone:pick.zone},status)
    },true,pair)
    go('Watch from here',()=>watch(pick),false,pair)
    const own=node('div','',box,'row')
    for(const [label,kind] of [['Next solar eclipse here','sun'],['Next lunar eclipse here','moon']])button(label,()=>{
      const e=nextEclipse(kind,game.ms+7200000,game.world.lat,game.world.lon)
      if(!e){status.textContent='None in the next hundred years.';return}
      const part=e.cover>=1?'total':Math.round(e.cover*100)+' percent covered',when=new Date(e.best+utcOffset(e.best,game.world)).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit',timeZone:'UTC'})
      close();watch({ms:e.ms,look:kind,name:kind==='sun'?'Solar eclipse':'Lunar eclipse',note:day(e.best+utcOffset(e.best,game.world))+', '+part+' at '+when+'.'})
    },false,own)
  }
  button('Live flyovers',flights)
  const current=game.conditions
  unitPicker()
  const info=node('p')
  info.setAttribute('role','status')
  const report=()=>{
    const c=game.conditions
    const details=[c.label||c.kind,fmt.speed(c.wind)+' wind']
    if(game.report)details.push(fmt.temp(c.temp))
    if(c.missingDepth)details.push('Snow depth unavailable')
    else if(c.depth)details.push(fmt.snow(c.depth)+' on ground')
    if(c.ice>.6)details.push('Icy roads')
    info.textContent=(liveWeather.pending?'Checking weather… ':liveWeather.failed&&profile.liveWeather?'Update failed · ':'')+details.join(' · ')
  }
  report()
  const useLive=profile.liveWeather&&(!game.world.falls||game.fallsLiveWeather)
  node('h3','Weather')
  const mode=node('label','Weather source')
  options(mode,['Manual','Live at game location'],async v=>{
    liveWeather.stop();sentMoment=false
    profile.liveWeather=v!=='Manual'
    if(game.world.falls)game.fallsLiveWeather=profile.liveWeather
    save()
    if(!profile.liveWeather){game.changeWeather(game.weather);sky();return}
    const request=liveWeather.update(game,true)
    sky()
    await request
    if(panelPage==='sky')sky()
    else if(panelPage==='display')display()
  },useLive?'Live at game location':'Manual')
  if(useLive){
    node('small','Open-Meteo model estimates for '+game.world.name+'. Updates every 15 minutes or after '+lengthText(5000)+' of travel. Road ice is simulated.')
    button('Refresh weather',async()=>{const request=liveWeather.update(game,true);report();await request;if(panelPage==='sky')sky()})
  }else{
    options(node('label','Conditions'),Object.keys(weather),v=>{game.changeWeather(v);sky()},game.weather)
    if(['Snow','Snow cover'].includes(current.kind)){
      const depths=[.0254,.0762,.1524,.3048,.4572,.6096,.9144]
      const labels=depths.map(fmt.snow)
      options(node('label','Snow depth'),labels,v=>{
        profile.snowDepth=depths[labels.indexOf(v)]
        game.changeWeather(game.weather);save();sky()
      },fmt.snow(current.depth))
    }
  }
  node('h3','Weather alerts')
  const alertsBox=node('div','',box,'stack')
  node('small','Live from the National Weather Service for where you are now.',alertsBox)
  const checkAlerts=()=>weatherAlerts(position(game.world,game.body),signal).then(list=>{
    if(signal.aborted)return
    if(!list.length)node('small','No active alerts here right now.',alertsBox)
    for(const a of list){node('p',a.headline,alertsBox);node('small',a.description,alertsBox)}
  }).catch(()=>{if(!signal.aborted)node('small','Weather alerts unavailable here (US only).',alertsBox)})
  if(profile.liveWeather&&navigator.onLine)checkAlerts()
  else{
    const check=button('Check local alerts',()=>{check.remove();return checkAlerts()},false,alertsBox)
  }
  button('Clock speed · '+game.rate+'×',()=>{game.changeSpeed();profile.liveClock=false;save();sky()})
}
let station,stationList=[]
function stopRadio(){
  station=null
  audio.stream.pause();audio.stream.removeAttribute('src');audio.stream.load()
  audio.setStatic(0)
  $('station').hidden=true
}
function reception(){
  if(!station)return
  const here=position(game.world,game.body),d=km(here,station),range=profile.radius||100
  if(d>range){
    // Out of range: hiss up, then auto-pick the next station in reach (road-trip style).
    audio.setStatic(1)
    const next=stationList.map(s=>({s,d:km(here,s)})).filter(x=>x.s!==station&&x.d<=range).sort((a,b)=>a.d-b.d)[0]
    if(next&&next.s.url!==station.url){
      const from=station
      station=next.s
      audio.stream.src=station.url
      audio.stream.play().catch(()=>stopRadio())
      profile.lastStation=station;save()
      game.message('Losing '+from.name+' — picking up '+station.name+'.',4)
      return
    }
    stopRadio();audio.setStatic(0)
    game.message('Out of radio range. Press R to scan again.')
    return
  }
  const fade=clamp((1-d/range)*3,.04,1)
  audio.reception(.48*fade*audio.levels.radio)
  audio.setStatic((1-fade)*.9)
  $('station').hidden=!audio.enabled
  $('station').textContent=station.name+' · '+lengthText(1000*d)
}
function radio(){
  show('Sound & radio','radio')
  const {signal}=abort
  const here=position(game.world,game.body)
  const range=profile.radius||100
  const row=node('div','',box,'row')
  button(audio.enabled?'Mute sound':'Turn on sound',()=>{sound(!audio.enabled);radio()},false,row)
  if(station)button('Stop '+station.name,()=>{stopRadio();radio()},false,row)
  button('Tour Guide · '+(profile.guide?'On':'Off')+' (J)',()=>{toggleGuide();radio()},false,row)
    .setAttribute('aria-pressed',String(!!profile.guide))
  if(game.world.id==='washington'){
    options(node('label','Tour stops'),['Explore freely','Smithsonian to the Wall'],v=>{
      profile.ordered=v!=='Explore freely'
      guide.stop()
      save()
    },profile.ordered?'Smithsonian to the Wall':'Explore freely')
    node('small','Start at Smithsonian on foot. Local voices follow dialogue settings. Captions work without sound.')
  }
  button('Dialogue voices',voices,false,row)
  node('h3','Volume')
  for(const [key,label] of [['voice','Dialogue voice'],['ambience','Ambience & effects'],['music','Music made by the game'],['radio','Real radio']]){
    const row=node('label',label+' · '+Math.round(audio.levels[key]*100)+'%')
    const input=node('input','',row)
    input.type='range';input.min=0;input.max=100;input.value=Math.round(audio.levels[key]*100)
    input.setAttribute('aria-label',label+' volume')
    input.oninput=()=>{
      audio.setLevel(key,input.value/100)
      if(key==='radio'&&station)reception()
      profile.volumes={...audio.levels};save()
      row.firstChild.textContent=label+' · '+input.value+'%'
    }
  }
  node('h3','Anytown’s own stations')
  node('small','Made up by the game while you listen, so they are always on the air, even without internet.')
  const own=node('div','',box,'stations'),current=station?'':!audio.music?'off':profile.tune||'mood'
  for(const [id,name,about] of [...Object.entries(ownStations).map(([id,o])=>[id,o.name,o.about]),['mood','Mood','Follows the hour and the weather'],['off','No music','Only the sounds of the place']]){
    const b=button('',()=>{tuneIn(id);radio()},false,own)
    node('strong',name,b);node('span',about,b)
    b.setAttribute('aria-pressed',String(current===id))
  }
  node('h3','Real stations near '+game.world.name)
  const radius=node('label','Station radius from '+game.world.name)
  const ranges=[25,50,100,150,300],labels=ranges.map(r=>lengthText(1000*r))
  options(radius,labels,value=>{
    profile.radius=ranges[labels.indexOf(value)];save();reception();radio()
  },lengthText(range*1000))
  node('small','Live broadcasts from the Radio Browser directory, found by where you are in the game. They fade into static as you drive away.')
  const info=node('p','Scanning within '+lengthText(range*1000)+'…')
  info.setAttribute('role','status')
  const list=node('div','',box,'stack')
  const tune=async s=>{
    stopRadio()
    station=s
    sound(true)
    audio.stream.src=s.url
    reception()
    info.textContent='Tuning '+s.name+'…'
    try{
      await audio.stream.play()
      if(station!==s)return
      profile.lastStation=s;save()
      if(!signal.aborted)close()
    }catch{
      if(station!==s)return
      stopRadio()
      info.textContent='Station unavailable. Try another frequency.'
      if(signal.aborted)game.message(info.textContent)
    }
  }
  const primer=node('details');node('summary','New to the radio? The short version',primer)
  const steps=node('ol','',primer)
  for(const text of ['Press R anywhere, in the car or on foot, to open this page.','Pick one of Anytown’s own stations, or a real one from the list. Nearest come first.',
    'Drive far enough and a real station fades. The next one in reach takes over by itself.','On foot you wear headphones.','N turns all sound off and on.'])node('li',text,steps)
  const saved=profile.lastStation
  if(saved&&km(here,saved)<=range&&/^https:\/\//i.test(saved.url))button('Last station · '+saved.name,()=>tune(saved),false,list)
  scan(here,range,signal).then(rows=>{
    stationList=rows
    if(signal.aborted)return
    info.textContent=rows.length?rows.length+' stations · nearest first':'No stations found. Increase the radius or try another town.'
    for(const s of rows)button(s.name+' · '+lengthText(s.d*1000),()=>tune(s),false,list)
  }).catch(e=>{if(!signal.aborted){info.textContent=e.message;button('Scan again',radio,false,list)}})
}
function voices(){
  show('Dialogue voices','voices')
  node('p','Turn on sound with N to hear dialogue. Captions stay on. Each speaker has a different pitch and pace.')
  const synth=window.speechSynthesis
  if(!synth){node('p','Speech synthesis is unavailable in this browser.');return}
  button(audio.voice?'Turn off spoken dialogue':'Read dialogue aloud',()=>{
    profile.voice=audio.voice=!audio.voice
    if(audio.voice)sound(true)
    else synth.cancel()
    save();voices()
  })
  button(profile.gpsVoice===false?'Speak GPS directions':'Turn off spoken GPS directions',()=>{
    profile.gpsVoice=profile.gpsVoice===false
    save();voices()
  })
  const character=options(node('label','Speaker'),[...new Set(['Guide','June','Marv',...game.people.map(p=>p.name)])],refresh,'Guide')
  const slot=node('div','',box,'stack')
  function refresh(){
    slot.replaceChildren()
    const list=synth.getVoices().filter(v=>v.lang.startsWith('en'))
    const select=options(node('label','Voice for '+character.value,slot),['Automatic',...list.map(v=>v.name)],()=>{
      audio.cast[character.value]=list[select.selectedIndex-1]?.voiceURI
      save()
    },list.find(v=>v.voiceURI===audio.cast[character.value])?.name||'Automatic')
    options(node('label','Pitch for '+character.value,slot),['0.75','0.85','1','1.15','1.25'],v=>{
      audio.tuning[character.value]=Number(v);save()
    },String(audio.tuning[character.value]||1))
    if(!list.length)node('small','No English voices reported. The browser will try its default voice.',slot)
  }
  refresh()
  synth.addEventListener('voiceschanged',refresh,{signal:abort.signal})
  button('Preview voice',()=>{
    sound(true)
    const old=audio.voice
    audio.voice=true;audio.speak({name:character.value,line:'Meet me by the water tower at sundown.'});audio.voice=old
  },true)
  button('Back to radio',radio)
}
// For people who make maps. Players choose a town and never need a file.
function mapFile(){
  const {signal}=abort,details=node('details')
  node('summary','For map makers: open your own map file',details)
  const extra=node('div','',details,'stack')
  node('p','Export an area from overpass-turbo.eu as raw JSON and open it here. Files ending in .osmcity work too. That is the small format of the built-in towns. For a large area, say where its middle is.',extra)
  const center=node('input','',extra);center.placeholder='Middle as latitude, longitude (optional)';center.setAttribute('aria-label',center.placeholder)
  const file=node('input','',extra);file.type='file';file.accept='.osmcity,.json';file.setAttribute('aria-label','Map file')
  button('Open map file',async()=>{
    const f=file.files[0]
    if(!f)throw Error('Choose a file first.')
    if(f.size>32*1024*1024)throw Error('Choose a map up to 32 MB.')
    const at=coordinates(center.value)
    if(center.value.trim()&&!at)throw Error('Use latitude, longitude.')
    const meta={id:f.name,name:f.name.replace(/\.[^.]+$/,'')}
    const data=f.name.toLowerCase().endsWith('.json')?fromOverpass(JSON.parse(await f.text()),{...meta,...at}):readPack(await f.arrayBuffer(),meta,at)
    if(!signal.aborted)load(data)
  },false,extra)
}
function contributePage(){
  show('Suggest or build a place','contribute')
  makeBetter()
  node('h3','Everything else')
  node('p',"Anytown is built by people, with AI tools doing structural legwork under human direction. Ideas, photos, references and taste come from players — you. Found something off? Walk up to it, click it, and use its SKU to file an issue, or propose the change yourself as a pull request. Complaints become contributions here.")
  node('p',"Every object has a SKU (shown on its panel). Reference it and the maintainers can find the exact thing you mean. Start small: a photo, a dimension, a colour. Good first tasks are labelled in the repo.")
  const open=(label,url)=>go(label,()=>window.open(url,'_blank','noopener'))
  open('Open the GitHub repo','https://github.com/tweakyourpc/anytown')
  open('File an issue / propose a change','https://github.com/tweakyourpc/anytown/issues/new/choose')
  open('Roadmap (milestones)','https://github.com/tweakyourpc/anytown/milestones')
  open('Feature canon (FEATURES.md)','https://github.com/tweakyourpc/anytown/blob/main/FEATURES.md')
  go('Back',menu,false)
}
function help(){
  show('Controls','help')
  for(const text of [
    'Welcome to Anytown, USA. There is no score to chase and no clock running out — learn the ropes here, then open the map and explore the real country. Talk to Marv outside the hardware store, or open Work for a first gig.',
    'Choose Walk & drone under You for car-free streets. Y launches the drone. T starts walking below it.',
    'WASD moves or drives. Shift runs. Space brakes. F enters a car, talks or uses the nearest shop. H sounds the horn.',
    'F talks to people. Neighbors may ask a small favor and drone surveys record sites along the way — nobody pays anybody in Anytown, and nothing is required.',
    'Drag to look around, scroll to zoom, V changes camera. Y flies a drone. Space climbs and C descends. O rises to Orbit — a top-down God’s-eye view; WASD pans, Space/C change height.',
    'M opens the map. Choose a stop and start driverless in your car. Steer to take over. R opens radio. N toggles sound.',
    'Press F2, search for Washington Metro and choose Go there. Walk down the stairs, then through open doors. M shows lines and stops. E takes a window seat or stands up. V looks down the car or toward the doors. Press F while moving to get off at the next stop.',
    'In the Mazda, the rear camera appears on the navigation screen in reverse. B pins it there. Select Driver to look over the dashboard.',
    'X hides all buttons and the map for a clear view, and brings them back. Every key keeps working.',
    'Launch the drone with Y. V switches between the phone and the first-person feed. G starts a survey and records each site. Follow the distance and altitude prompts.',
    'Click a star, the Moon, a plane — or any building — to identify it. P opens flyovers; R opens radio, music and voices.',
    'On a downloaded map use M for multi-town trips. Press L for nearby Wikipedia articles. Read the preview, open the source or get directions.',
    'On a downloaded map the drone has no limits: the higher it climbs, the faster it flies. O looks down from higher and higher. T opens a portal on the nearest road below and brings you and your car through.',
    'I changes weather, Z changes the view filter, F4 changes clock speed, [ and ] shift the hour. Esc pauses. F2 chooses another town.',
    'Anytown, USA · Christopher Davis. Instruments from MuseScore General by S. Christian Collins, FluidR3 by Frank Wen and FluidR3Mono by Michael Cowgill. Rags by Scott Joplin from the Mutopia Project. Built with Three.js, Mapbox Vector Tile and Point Geometry, pbf and esbuild. Vertex City and open-source license notices are included in this file.',
    'Radio Browser · Open-Meteo · GeoNames · Nominatim · Flagpedia · OpenFreeMap · Overture Maps Foundation · Mapterhorn · OpenMapTiles · U.S. Census Bureau · FEMA USA Structures · Wikipedia contributors · Wikidata']){
    node('p',text)
  }
  const edits=node('details'),dates=mapDates(game.world.template),day=d=>d.toLocaleDateString(undefined,{dateStyle:'long',timeZone:'UTC'})
  node('summary','Did you make a recent OpenStreetMap edit?',edits)
  node('p',dates?'The map you are on has edits up to about '+day(dates.edits)+'. It was made on '+day(dates.built)+'.'
    :'This place is built into the game, so new edits do not show here. Towns you download do get them.',edits)
  node('p','Historically, an edit can show up within 2 to 4 weeks. Anytown looks for a new map by itself: load the town again to get it.',edits)
  for(const [name,href] of [['GeoNames · CC BY 4.0','https://www.geonames.org/'],['Open-Meteo','https://open-meteo.com/'],['Radio Browser','https://www.radio-browser.info/'],
    ['Times Square headlines · The New York Times','https://www.nytimes.com/'],['Times Square headlines · ABC News','https://abcnews.go.com/'],['Broadway listings · Wikipedia · CC BY-SA 4.0','https://en.wikipedia.org/wiki/Broadway_theatre']]){
    const a=node('a',name);a.href=href;a.target='_blank';a.rel='noopener'
  }
  node('p','Shows, news outlets and tools named on the Times Square screens belong to their owners, who have not endorsed this game. The posters are the game’s own designs.')
  node('p','New York subway stations, entrances and routes: MTA open data. Not affiliated with or endorsed by the MTA.')
  const a=node('a','© OpenStreetMap contributors · ODbL');a.href='https://www.openstreetmap.org/copyright';a.target='_blank';a.rel='noopener'
}
function act(k){
  if(game.jumpseat){
    if(k==='menu'||k==='interact')return game.interact()
    if(['seat','drone','orbit','land','survey','cycle','block','first','street','jetpack','planner','feed'].includes(k))return
  }
  if(game.returnToDeck&&!['interact','menu','cycle','street','block','first','horn','sound','full','clean'].includes(k))return
  if(glide&&(k==='interact'||k==='skipglide')){arrive();return}
  if(k==='seat'){
    const name=!game.transit&&game.rubbing()
    if(name)rubbing(name.entry);else toggleSeat(game)
    return
  }
  if(game.transit?.train&&k==='cycle'){cam.cycle(game);return}
  if(game.transit&&['drone','orbit','land','survey','cycle','block','first','street','planner','landmarks','flights'].includes(k)){
    game.message('Use the stairs to return to street level.')
    return
  }
  if(k==='land'&&game.walking&&game.drone){
    game.walkHere(cam.heading)
    if(!game.drone)cam.switch(game,'first')
    return
  }
  if(k==='land'&&game.drone){game.summon();return}
  if(k==='orbit'){cam.godsEye(game);return}
  if(['block','first','street','drone'].includes(k)){
    cam.switch(game,k==='drone'&&game.drone?null:k)
    if(k==='drone'&&game.drone&&game.roams&&!game.walking&&!droneTold){droneTold=true;game.message('No limits up here: climb with Space, and the higher you are, the faster you fly. T opens a portal down to the nearest road for you and your car.',9)}
    return
  }
  if(k==='flyhud'){profile.flyHud=!profile.flyHud;save();game.message('Locator '+(profile.flyHud?'on':'off'),2);return}
  if(k==='counties'){
    if(!game.drone)return
    profile.counties=!profile.counties;save()
    game.message(!profile.counties?'County lines off':game.drone.y>lowest?'County lines on':'County lines on. Climb with Space to see them.',3)
    return
  }
  if(k==='clean'){
    profile.clean=!profile.clean;save();canvas.focus({preventScroll:true})
    game.message(profile.clean?'Buttons hidden. X brings them back.':'Buttons are back.',3)
    return
  }
  if(k==='telescope'){
    cam.zoom=cam.zoom<.5?1:.37
    game.message(cam.zoom<.5?'Telescope on — click a star, the Moon, or a plane to identify it.':'Telescope off',3)
    return
  }
  if(k==='rear'&&game.vehicle?.id==='mazda'){game.vehicle.rear=!game.vehicle.rear;return}
  if(k==='survey'){
    if(game.job?.kind==='survey')capture(game)
    else startSurvey(game)
    return
  }
  if(k==='continue')return towns(true)
  const actions={explore,contribute:contributePage,tour:()=>{if(game.world.id!=='country'){game.message('The playground tour is in Anytown — open it via Choose a town');return}tourPage(0)},guide:toggleGuide,souvenirs:souvenirPage,search:searchPage,menu,feed:()=>cam.cycle(game),flights,planner,landmarks,help,sky,radio,display,builder,map:mapPage,towns,interact:()=>game.interact(),sound:()=>{sound(!audio.enabled);profile.sound=audio.enabled;save()},welcome:welcomePage,inside:insidePage,quick,quiet:()=>{quietMode(!profile.quiet);game.message(profile.quiet?'Quiet mode is on: Low graphics, still weather, no buttons, no music. X brings the buttons back.':'Quiet mode is off. Everything is as it was.',6)},opening:playOpening,front:titleAgain,fresh:freshPage,
    full:()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.(),
    weather:()=>{liveWeather.stop();game.nextWeather();save()},time:()=>game.changeSpeed(),prev:()=>game.shiftHour(-1),next:()=>game.shiftHour(1),
    jetpack:()=>{wear(game);save()},cycle:()=>cam.cycle(game),horn:()=>{if(!game.walking){game.honked=game.time;audio.play('horn');pigeons.startle(game,game.focus)}},filter:()=>{game.styleIndex=(game.styleIndex+1)%styles.length;game.message(styles[game.styleIndex])}}
  actions[k]?.()
}


function screenPoint(p){
  const v=new Vector3(p.x,levelOf(game.world,p)+1.04+(p.lift||0),p.z).project(view.eye)
  return {x:(v.x+1)*canvas.clientWidth/2,y:(1-v.y)*canvas.clientHeight/2,visible:Math.abs(v.z)<1}
}
function identifyAt(cx,cy){
  if(!lastCam||!game||game.transit)return
  const w=canvas.clientWidth,h=canvas.clientHeight,{pos,target,fov}=lastCam
  const sub=(a,b)=>[a.x-b.x,a.y-b.y,a.z-b.z]
  const norm=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n)}
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const fwd=norm(sub(target,pos))
  let right=cross(fwd,[0,1,0])
  if(Math.hypot(...right)<.01)right=[1,0,0];else right=norm(right)
  const upv=cross(right,fwd),tan=Math.tan(fov*Math.PI/360)
  const ray=norm(fwd.map((v,i)=>v+right[i]*((2*cx/w-1)*tan*w/h)+upv[i]*((1-2*cy/h)*tan)))
  const hit=!game.jumpseat&&game.ramp?.identify(view.eye,2*cx/w-1,1-2*cy/h)
  if(hit&&!buildingAlongRay(game.world,pos,ray,hit.t))return flightPanel(hit.spot)
  const animal=wildlife?.identify(pos,ray)
  if(animal&&!buildingAlongRay(game.world,pos,ray,animal.t)){
    game.message(animal.name,4)
    return
  }
  const plate=cameraAlongRay(game.world.plateCams,pos,ray,c=>groundY(game.world,c))
  if(plate&&!buildingAlongRay(game.world,pos,ray,plate.t)){platePanel(plate.camera);return}
  const mill=turbineAlongRay(game.world,pos,ray,t=>groundFar(game.world,t))
  if(mill&&!buildingAlongRay(game.world,pos,ray,Math.min(1500,mill.t))){turbinePanel(mill.turbine);return}
  let best=null
  const skyId=view.lighting?identifySky(view.lighting,ray):null
  if(skyId)best={angle:skyId.angle,text:`${skyId.name} — ${skyId.detail}`}
  const rows=air.current(game)
  for(const a of rows){
    if(air.mode==='live'&&Date.now()-a.time>95000)continue
    const o=offset(game,a),focus=game.focus
    const v=norm([focus.x+o.x-pos.x,(focus.y||0)+o.y-pos.y,focus.z+o.z-pos.z])
    const angle=Math.acos(Math.max(-1,Math.min(1,v[0]*ray[0]+v[1]*ray[1]+v[2]*ray[2])))
    if(angle<.05&&(!best||angle<best.angle))best={angle,text:`${a.name}${a.type?' · '+a.type:''} — ${fmt.altitude(a.alt)} · ${lengthText(Math.hypot(o.x,o.z))} away · ${{projected:'projected path',simulated:'simulated flight'}[air.mode]||'live estimate'}`}
  }
  if(best){game.say('Telescope',best.text);game.message(best.text,5);return}
  // Hero monuments are props, not buildings, so buildingAlongRay misses
  // them: raycast their axes too and open the same Wikipedia panel.
  const heroSpecs={obelisk:[9,172],lincoln:[30,34],hero:[18,80],whitehouse:[32,20]}
  let heroProp=null,heroT=Infinity
  for(const pr of game.world.props){
    const spec=heroSpecs[pr.type];if(!spec)continue
    const [r,hh]=spec,den=ray[0]*ray[0]+ray[2]*ray[2]
    if(den<1e-4)continue
    const t=-((pos.x-pr.x)*ray[0]+(pos.z-pr.z)*ray[2])/den
    if(t<0||t>heroT)continue
    const px=pos.x+ray[0]*t,pz=pos.z+ray[2]*t,py=pos.y+ray[1]*t
    if(Math.hypot(px-pr.x,pz-pr.z)<=r&&py>=-2&&py<=hh){heroT=t;heroProp=pr}
  }
  if(heroProp){buildingPanel(heroProp);return}
  if(ray[1]<.35){
    const b=buildingAlongRay(game.world,pos,ray)
    if(b){buildingPanel(b);return}
  }
  game.message('Nothing catalogued that way — try a bright star, the Moon, a plane, or a building.',3)
}
function controls(){
  $('back').onclick=()=>['sample','product'].includes(panelPage)?kiosk.counter():panelPage==='place'?(shelf||explore)():panelPage==='explore'&&$('panelTitle').textContent!=='Places to explore'?explore():menu()
  $('close').onclick=close
  $('trial').onclick=()=>{
    if(game.lightTour)kiosk.endTour()
    else if(features.demos.has(STOP))kiosk.detail('AT-RS-001')
    else if(visit){
      const url=new URL(location.href)
      for(const key of ['workshop','sku','event','preview'])url.searchParams.delete(key)
      location.replace(url)
    }
  }
  panel.oncancel=e=>{e.preventDefault();close()}
  document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>act(b.dataset.act))
  document.querySelector('[data-act=full]').hidden=!document.fullscreenEnabled
  let ctrlTold=false
  // Never a key the browser needs: F1, F3, F5, F6, F7, F11, F12 and everything with Ctrl stay with it.
  const hotkeys={Escape:'menu',KeyF:'interact',KeyE:'seat',KeyM:'map',KeyB:'rear',KeyG:'survey',KeyL:'landmarks',KeyP:'flights',KeyU:'flyhud',KeyJ:'guide',KeyR:'radio',KeyV:'cycle',KeyN:'sound',KeyH:'horn',KeyX:'clean',Digit1:'counties',Slash:'help',
    KeyT:'land',KeyK:'search',KeyO:'orbit',F2:'towns',KeyI:'weather',F4:'time',KeyY:'drone',KeyQ:'jetpack',KeyZ:'filter',BracketLeft:'prev',BracketRight:'next'}
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||panel.open||!game)return
    if(e.ctrlKey&&e.key!=='Control')return
    if(game.atComputer)return deck.key(e)
    if(e.code==='Space'&&e.target.tagName==='BUTTON')return
    keys.add(e.code)
    if(hotkeys[e.code]||e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault()
    if(e.repeat)return
    if(e.key==='Control'&&game.drone&&!ctrlTold){ctrlTold=true;game.message('C flies down. Ctrl is not used, because Ctrl+W closes the browser tab.',5)}
    seq=(seq+({ArrowUp:'u',ArrowDown:'d',ArrowLeft:'l',ArrowRight:'r'}[e.code]||e.key.toLowerCase())).slice(-10)
    if(seq==='uuddlrlrba'){
      seq=''
      profile.flags={...profile.flags,jetpack:true};profile.jet=true;save()
      game.message('Unlocked! '+howTo,9)
      game.honked=game.time
      audio.play('horn')
    }
    if(hotkeys[e.code])act(hotkeys[e.code])
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  // Browsers keep Ctrl+W for themselves. In the middle of a move it is a slip, so
  // have the browser ask before the tab goes.
  window.addEventListener('beforeunload',e=>{
    if(!['ControlLeft','ControlRight','KeyW','KeyA','KeyS','KeyD','KeyC','Space'].some(k=>keys.has(k)))return
    e.preventDefault();e.returnValue=true;clear()
  })
  window.addEventListener('blur',clear)
  window.addEventListener('pagehide',()=>{save();remember()})
  // A crash or a phone that drops the tab gives no warning.
  window.setInterval(remember,3000)
  window.addEventListener('resize',()=>{view.resize();if(panelPage==='map'||panelPage==='metro')mapPage()})
  document.addEventListener('visibilitychange',()=>{clear();last=0;if(document.hidden){guide.stop();audio.quiet()}})
  canvas.onpointerdown=e=>{downAt=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);canvas.focus()}
    canvas.onpointerup=e=>{
    if(!game.atComputer&&downAt&&Math.hypot(e.clientX-downAt[0],e.clientY-downAt[1])<6)identifyAt(e.clientX,e.clientY)
    downAt=null
  }
  canvas.onpointermove=e=>{
    if(game.atComputer||!canvas.hasPointerCapture(e.pointerId))return
    const x=['Invert X','Invert both'].includes(profile.look)?1:-1
    const y=['Invert Y','Invert both'].includes(profile.look)?-1:1
    cam.orbit(x*e.movementX,y*e.movementY,game)
  }
  canvas.onwheel=e=>{e.preventDefault();if(!game.atComputer)cam.wheel(e.deltaY)}
  $('touch').hidden=!matchMedia('(pointer:coarse)').matches
  const stick=$('stick')
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
  stick.onpointermove=e=>{
    if(!stick.hasPointerCapture(e.pointerId))return
    const r=stick.getBoundingClientRect()
    touch.x=clamp((e.clientX-r.left-52)/38,-1,1)
    touch.z=clamp((r.top+52-e.clientY)/38,-1,1)
    stick.firstElementChild.style.transform='translate('+touch.x*30+'px,'+(-touch.z*30)+'px)'
  }
  stick.onlostpointercapture=()=>{touch.x=touch.z=0;stick.firstElementChild.style.transform=''}
  for(const b of document.querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)}
    b.onlostpointercapture=()=>keys.delete(b.dataset.key)
  }
}
function instruments(){
  const g=game,v=g.vehicle,d=g.drone
  navigate(g)
  const rear=rearView(g),mazda=v?.id==='mazda'&&!d,phone=!!(d&&cam.phone&&!profile.clean)
  const cockpit=(mazda||!!g.returnToDeck)&&cam.mode==='first'
  document.body.classList.toggle('clean',!!profile.clean)
  $('show').hidden=!profile.clean
  document.body.classList.toggle('phone',phone)
  document.body.classList.toggle('backing',rear)
  document.body.classList.toggle('mazda',mazda)
  document.body.classList.toggle('cockpit',cockpit)
  $('controller').hidden=!phone
  $('dronebar').hidden=!d
  $('land').hidden=!d
  $('rear').hidden=!mazda
  $('nav').hidden=!v||!!d||!!v.boat
  if(v&&!d){
    const next=gps.next&&gps.next.name!==gps.turning?.name?'Next: '+gps.next.name+' · '+fmt.length(gps.next.away):''
    const rows=rear?[v.speed<-.27?'R  ·  Reverse':'Rear view']:g.target?[guidance(g,gps.turning),next]:[next||guidance(g,null)]
    rows[2]=rear?'':[g.street,placeLine(g.place)||townOf(g.focus)].filter(Boolean).join(' · ')
    $('nav').childNodes.forEach((el,i)=>{const text=rows[i]||'';if(el.textContent!==text)el.textContent=text})
  }
  if(!mazda&&!cockpit)return
  $('rear').textContent=v.rear?'Auto cam · B':'Rear cam · B'
  if(cockpit){
    const speed=Math.abs(v.speed),[digits,unit]=fmt.speed(speed).split(' ')
    $('gear').textContent=v.speed<-.27?'R':'D'
    $('dashSpeed').textContent=digits
    $('dashUnit').textContent=unit.toUpperCase()
    $('rpmNeedle').setAttribute('transform','rotate('+(-110+Math.min(214,5*speed))+')')
    $('speedNeedle').setAttribute('transform','rotate('+(-135+Math.min(270,6*speed))+')')
    $('wheel').setAttribute('transform','rotate('+(-v.steer*110)+' 310 308)')
  }
  if(!rear||profile.clean&&!cockpit)return
  const lines=parkingGuides(v.steer)
  const path=points=>'M'+points.map(([x,y])=>Math.round(x)+' '+Math.round(y)).join('L')
  $('guides').setAttribute('d',lines.map(path).join(''))
  $('nearGuide').setAttribute('d',path(lines.map(l=>l[0])))
  $('farGuide').setAttribute('d',path(lines.map(l=>l[13])))
  const rect=$('reverse').getBoundingClientRect()
  if(cockpit){
    $('dashboard').style.maskPosition='0 0,'+rect.left+'px '+rect.top+'px'
    $('dashboard').style.maskSize='100% 100%,'+rect.width+'px '+rect.height+'px'
  }
  return rect
}
function metroHud(t){
  $('rail').hidden=!t
  $('views').hidden=!!t
  $('seat').hidden=!t?.train||!!t.guide
  $('trainLook').hidden=!t?.train
  document.body.classList.toggle('underground',!!t)
  if(!t)return
  $('seat').querySelector('span').textContent=t.seated?'Stand up':'Sit by window'
  const train=facingTrain(t),line=train.line
  const {phase,queued}=train
  $('rail').style.setProperty('--line',line.colour)
  $('routeBadge').textContent=line.name[0]
  $('routeBadge').style.color=line.ink||(['Y','S'].includes(line.name[0])?'#10171e':'white')
  const name=line.name+' · '+train.end
  const time=Math.ceil(train.t)+'s'
  let title=name,detail=''
  if(t.run){
    title='Next · '+train.next
    detail=line.name+'  ·  '+fmt.speed(train.speed)+'  ·  '+Math.ceil(t.run.profile.duration-train.t)+'s'
  }else if(t.atExit){
    title=t.stop.name
    detail='Walk upstairs to street level'
  }else if(t.stairs){
    title=t.stop.name
    detail=Math.cos(cam.heading-t.stop.yaw)<0?'Street exit ↑':'Trains ahead  ·  M for departures'
  }else if(phase==='open'){
    title=t.train?t.stop.name:name
    detail=(t.train?'Step off or stay aboard':'Walk through an open door')+'  ·  '+time
  }else if(phase==='closing')detail='Doors closing'
  else if(phase==='opening')detail='Doors opening'
  else if(phase==='approach')detail='Arriving in '+time+'  ·  Next stop '+train.next
  else if(phase==='leaving')detail='Departing  ·  Another train will follow'
  else detail='Train approaching'
  if(queued&&!t.train)detail='Waiting for '+queued.line.name+' to '+queued.end
  $('railTitle').textContent=title
  $('railDetail').textContent=detail
  $('railProgress').style.transform='scaleX('+(t.run?t.run.metres/t.run.segment.length:0)+')'
}
function hud(){
  const g=game,v=g.vehicle,d=g.drone
  const rear=rearView(g),phone=!!(d&&cam.phone&&!profile.clean)
  if(d){
    $('feed').textContent=phone?'V · Full feed':'V · Phone'
    $('land').textContent=g.walking?'T · Walk here':g.crossing?'Opening…':'T · Portal here'
    $('survey').textContent=g.job?.kind==='survey'?'G · Record site':'G · Start survey'
    $('telemetry').textContent='● LIVE   /   '+fmt.altitude(d.y)+' ALT   /   '+lengthText(distance(d,g.body))+' HOME'
  }
  const flyEl=$('flyhud')
  if(d&&profile.flyHud){
    flyEl.hidden=false
    if(g.time>lastFlyHud+.25){
      lastFlyHud=g.time
      flyEl.replaceChildren(...locatorLines(g,cam.heading).map(line=>{const div=document.createElement('div');div.textContent=line;return div}))
    }
  }else flyEl.hidden=true
  const insideDeck=g.world.foundry&&!d&&inBay(g.focus)
  $('hud').classList.toggle('inWarehouse',!!insideDeck&&!v)
  const prompt=g.prompt()
  const rub=!glide&&prompt?.kind!=='rubbing'&&g.rubbing()
  $('actions').hidden=!prompt&&!rub&&!glide
  $('action').hidden=!prompt||!!glide
  $('rub').hidden=!rub
  $('glide').hidden=!glide
  document.querySelector('#action span').textContent=prompt?.label||''
  const nearbyMetro=prompt?.object?.metro
  if(g.world.falls){
    const time=$('riverTime')
    const minute=Math.floor(((g.ms+g.zoneOffset)%86400000)/60000)
    if(time.dataset.minute!==String(minute)){
      time.dataset.minute=String(minute)
      time.value=minute
      time.setAttribute('aria-valuetext',g.timeText)
      time.title='Drag to change the sunlight · '+g.timeText
    }
  }
  $('location').textContent=g.world.falls?g.world.name:insideDeck?'Procedural Asset Foundry':g.transit?g.transit.stop.name+' · '+(g.world.metro.title||'DC Metro'):
    [nearbyMetro?.name||g.street||(g.world.osm?'Local streets':'Countryside'),townOf(g.focus)].filter(Boolean).join(' · ')
  metroHud(g.transit)
  $('clock').textContent=g.lightTour?'Tour · 8 PM':g.timeText
  const real=g.liveClock&&profile.liveWeather
  if($('skyMode').dataset.real!==String(real)){
    $('skyMode').dataset.real=real
    $('skyMode').textContent=real?'Live':'Simulated'
    document.querySelector('.vitals').title=real?'Real local time and weather. Click to simulate others.':'Simulated time or weather. Click to change it.'
  }
  $('firstLabel').textContent=v?'Driver':'First person'
  $('move').textContent=d?'Fly':v?.boat?'Steer':v?'Drive':'Move'
  $('brake').textContent=d||wears(g)?'Up':'Stop'
  $('lower').textContent=d||g.player.lift>0?'Down':'Duck'
  $('run').textContent=v||d||g.player.lift>0?'Boost':'Run'
  for(const el of document.querySelectorAll('#views button'))el.setAttribute('aria-pressed',String(cam.mode===el.dataset.act))
  const msg=(id,t)=>{$(id).hidden=!t;$(id).textContent=t||''}
  msg('notice',g.notice?.text)
  if(g.wallPath&&g.target&&!g.job){
    const path=g.wallPath
    while(path.length>2&&distance(g.body,path[1])<2)path.shift()
    const angle=turn(cam.heading,direction(g.body,path[1]))
    const cue=Math.abs(angle)<.18?'↑':Math.abs(angle)>2.7?'↓':angle>0?'←':'→'
    const label=path.length===2?g.target.name:g.reading?'Via the apex':'Across the Mall'
    msg('objective',cue+' '+label+' · '+lengthText(distance(g.body,path[1])))
  }else msg('objective',g.objective?g.objective+(g.target?'  ·  '+lengthText(distance(g.target,g.focus)):''):'')
  $('hazard').hidden=!v?.hazards
  $('filterBtn').title='View filter: '+styles[g.styleIndex]+' (Z)'
  msg('meter',d?fmt.altitude(d.y):v?fmt.speed(Math.abs(v.speed)):'')
  $('dialogue').hidden=!g.subtitle
  if(g.subtitle){
    document.querySelector('#dialogue b').textContent=g.subtitle.name
    document.querySelector('#dialogue span').textContent=g.subtitle.line
  }
  const pos=new Vector3(g.body.x,v?2.53:2.15,g.body.z).project(view.eye)
  $('mark').hidden=cam.mode!=='block'||pos.z>1
  $('mark').style.left=(50+pos.x*50)+'%';$('mark').style.top=(50-pos.y*50)+'%'
  if(v&&!d&&!g.riding&&!g.autopilot&&g.target&&g.time>(g.routeCheck||0)){
    g.routeCheck=g.time+2
    if(nextTurn(g)?.lost)g.setTarget(g.target)
  }
  if(!rear&&(g.time>=radar||!last)){map.render($('radar'),g,cam,true);radar=g.time+.085}
}
// Ladder height, mementos and a search highlight, only while the Wall is drawn.
function wallExtras(){
  const wv=view.wallView
  if(ladder&&(!game.world.wall||distance(game.player,ladder)>5))ladder=null
  // Standing on the ladder raises the character; stepping off returns to the walk.
  if(ladder&&!game.transit&&distance(game.player,ladder)<.4){game.player.deck=ladder.rise;raised=true}
  else if(raised){game.player.deck=0;raised=false}
  if(!wv)return
  wv.ladder(ladder)
  const mine=mementoStore().list
  if(wv.listed!==mine){wv.listed=mine;wv.mementos([...visitors,...mine])}
  if(pendingGlow){wv.highlight(pendingGlow,4500);pendingGlow=null}
}
function follow(){
  const dark=game.bore?game.dark:0
  if(dark!==shade)$('dark').style.opacity=shade=dark
  trip?.follow(game,()=>{scenery();plaquesOnArrival(game.world);plateCameras(game.world)},text=>{$('edge').hidden=!text;$('edge').textContent=text})
}
let shade=0
let seated,cabin
function changeSeat(next){
  if(cabin){
    disposeObject(cabin)
    cabin=null
    if(seated.spot.mesh)seated.spot.mesh.visible=true
  }
  seated=next
  if(next){
    next.spot.mesh.visible=false
    cabin=cockpit(next.eye,view.mat)
    view.scene.add(cabin)
  }
}
function frame(dt,elapsed=dt){
  if(opening&&!opening.live&&(game.portal||game.drone||game.exhibit||game.lightTour||game.autopilot))opening.leave()
  opening?.update(elapsed)
  if(opening&&reduced)dt=0
  if(game.atComputer){
    const camera=deck.update(dt)
    if(camera){
      actors.update(true)
      railroad.update(game,0)
      view.render(game,camera)
      deck.mount()
    }
    return
  }
  if(game.exhibit)return kiosk.renderSample(document.hidden?0:dt)
  if(dt>0){
    const input={x:touch.x+Number(held('KeyD'))-Number(held('KeyA')),z:touch.z+Number(held('KeyW'))-Number(held('KeyS')),
      sprint:held('ShiftLeft')||held('sprint'),brake:held('Space')||held('brake'),crouch:held('KeyC')||held('crouch'),heading:cam.heading,keysSteer:held('KeyA')||held('KeyD')||held('ArrowLeft')||held('ArrowRight')}
    if(held('ArrowRight')||held('ArrowLeft'))cam.orbit((held('ArrowRight')?-1:1)*dt*292,0,game)
    if(glide)glideStep(dt)
    then+=dt
    while(then>=1/60){game.tick(1/60,input);then-=1/60}
  }
  if(game.world.foundry&&!game.vehicle&&!game.drone&&!game.transit){
    const inside=inBay(game.player)
    if(inside){
      if(!game.wasInBay)game.say('Computer',welcome)
      terminal().update(dt)
    }
    game.wasInBay=inside
  }
  wallExtras()
  if(!sentMoment&&!game.returnToDeck&&(!game.world.falls||game.fallsLiveWeather)&&profile.liveWeather&&!liveWeather.pending&&game.time>=(game.weatherCheck||0)){
    if(navigator.onLine)liveWeather.update(game)
    updateSea(game.world)
    game.weatherCheck=game.time+4
  }
  askRadio()
  follow()
  if(!game.returnToDeck)kiosk?.update(elapsed,!!visit)
  else $('trial').hidden=true
  if(game.jumpseat!==seated)changeSeat(game.jumpseat)
  const camera=cam.frame(game,dt||.016,reduced);lastCam=camera
  if(opening&&!opening.live){
    audio.update(game)
    railroad.update(game,dt)
    return opening.draw(camera)
  }
  game.player.phones=!game.vehicle&&listening()
  if(!game.transit||game.transit.stairs&&game.transit.d<=12){
    actors.update(camera.hide);corn.update(game.focus);crops.update(game,game.focus)
    air.draw(game,camera,view.uniforms.daylight.value,view.eye.far)
    flags.update(game,view,dt||.016)
    wildlife.update(game,dt||.016)
    pigeons.update(game,reduced)
    crowd.update(game,reduced)
    throng.update(game,camera,reduced);fireworks.update(game,camera,reduced);lightning.update(game,dt||.016,reduced,!dt,view.lighting?.sun.alt)
    partySound.update(newYear(game),game.world.timesSquare?gathering(game)*cheer(game)*clamp((190-game.world.timesSquare.street(game.focus))/130):0)
    spectaculars.update(game,reduced)
    railroad.update(game,dt||.016)
    wake.update(game,view.uniforms.daylight.value)
  }
  if(tips&&!tips())tips=null
  const mode=!game.returnToDeck&&(profile.guide||guideSession)&&!game.transit&&!game.drone&&!game.subtitle&&!document.hidden
    ?game.riding?'trolley':game.vehicle?'drive':'walk':null
  if(game.time>=(guide.nextContext||0)){
    guide.nextContext=game.time+2
    const searchBtn=document.querySelector('[data-act="search"]')
    if(searchBtn)searchBtn.hidden=!atWall()
    const day=seasonDay(game.ms,game.zoneOffset)
    setTreeSeason(day)
    setClockSign(game.timeText,Number.isFinite(game.conditions?.temp)?fmt.temp(game.conditions.temp):'')
    const leaf=leaves(day),bloomKey=`${leaf>=104&&leaf<=140}:${leaf>=115&&leaf<=150}:${leaf>=95&&leaf<=135}:${autumn(day)}`
    if(guide.bloomKey!==bloomKey){guide.bloomKey=bloomKey;view.district?.refresh((type,p)=>type==='prop'&&p.type==='tree')}
    const wk=game.conditions?.kind||'',fy=game.body.yaw||0
    const dirs=['north','northeast','east','southeast','south','southwest','west','northwest']
    const activeTour=game.riding&&game.trolley?.tour?.schedule?game.trolley.tour:null
    // Live landmarks for scene filler: next labelled stop, the stop just
    // passed, and the nearest tour landmark — distances and sides computed
    // from the trolley's actual position and heading.
    let nextStop=null,passedStop=null,landmark=null
    if(activeTour){
      const sNow=activeTour.s||0
      const nx=activeTour.schedule.find(e=>e.label&&e.s>sNow+5)
      if(nx)nextStop={name:nx.label,dist:nx.s-sNow}
      const pv=[...activeTour.schedule].reverse().find(e=>e.label&&e.s<sNow-5)
      if(pv&&sNow-pv.s<450)passedStop={name:pv.label,dist:sNow-pv.s,side:sideWord(game.body,{x:pv.x,z:pv.z})}
    }
    for(const pk of guide.packs||[]){
      const d=Math.hypot(pk.x-game.body.x,pk.z-game.body.z)
      if(d<320&&(!landmark||d<landmark.dist))landmark={name:PACK_NAMES[pk.id]||pk.id,dist:d,side:sideWord(game.body,pk),id:pk.id}
    }
    guide.scene={news:guide.newsInfo||null,nearId:null,nextStop,passed:passedStop,landmark,
      nextCueIn:activeTour?secondsToCue(activeTour.schedule,activeTour.s||0,Math.max(Math.abs(game.body.speed||0),CRUISE*.6)):Infinity,
      moving:Math.abs(game.body.speed||0)>.5,christmas:day>=-2&&day<=38,
      houses:[...game.world.terrain.near(game.body,45)].some(b=>b.kind===1),
      weather:/snow/i.test(wk)?'snow':/rain|storm/i.test(wk)?'rain':/fog/i.test(wk)?'fog':/ice/i.test(wk)?'ice':/wind/i.test(wk)?'wind':'clear',
      traffic:game.cars.some(c=>c!==game.trolley&&c!==game.vehicle&&Math.abs(c.speed||0)>2&&Math.hypot(c.x-game.body.x,c.z-game.body.z)<22),
      road:[...game.world.streets.near(game.body,24)].find(s=>s.name)?.name||null,
      direction:dirs[((Math.round(Math.atan2(Math.sin(fy),-Math.cos(fy))/(Math.PI/4))%8)+8)%8]}
  }
  if(profile.guide||guideSession||guide.active)guide.update(game.body,mode,game.time,game.riding?false:profile.ordered)
  if(previewPoint)previewPoint.textContent='x '+Math.round(game.body.x)+' · z '+Math.round(game.body.z)
  whistle.update(game,audio)
  audio.update(game)
  view.render(game,camera,instruments())
  deck?.mount()
  reception()
  hud()
}
function loop(now){
  if((!panel.open||game.exhibit)&&!document.hidden){
    const elapsed=last?Math.max(0,(now-last)/1000):0
    // A slow software renderer can spend several simulation ticks drawing
    // the vault. Keep the train clock moving, still colliding at 60 Hz.
    const metro=game.transit||game.world.metro&&!game.vehicle&&!game.drone&&closestStation(game.world,game.player,9)
    frame(last?Math.min(elapsed,metro?.5:.12):.016,elapsed)
    last=now
  }else last=0
  window.requestAnimationFrame(loop)
}
// Where the player is, for a refresh. A guest visit is not remembered, nor a world that stands in for a town that would not load.
const tab=()=>window.sessionStorage
let standIn=null
// True while a refresh brings a place back, with the time and weather it had.
let returning=false
function remember(){
  if(visit||directWarehouse||!game||standIn===game.world||opening&&!opening.live)return
  keep(note(game,cam,trip,Object.keys(builtins)),tab)
}
function reopen(here){
  if(here.how==='home')return load(countryside(here.seed))
  if(here.how==='pack')return embeddedMap(here.id).then(data=>load(data))
  if(here.how==='falls')return siteById(here.id)?siteWorld(siteById(here.id),()=>{}).then(data=>load(data)):load(fallsPark())
  return new Promise((done,fail)=>{
    const worker=loading=new Districts(here.place,here.half),late=setTimeout(()=>{worker.stop();fail(Error('The map took too long.'))},60000)
    worker.request(here.center,n=>{status.textContent=(here.linked?'Opening ':'Back to ')+here.name+' · '+n},world=>{
      clearTimeout(late);world.name=here.name
      Promise.resolve(load(world,worker)).then(done,fail)
    },message=>{clearTimeout(late);worker.stop();fail(Error(message))})
  })
}
async function resume(here){
  returning=true
  status.textContent='Back to '+here.name+'…'
  try{
    await reopen(here)
    settle(game,here)
    if(here.drone){cam.switch(game,'drone');Object.assign(game.drone,here.drone)}
    else if(here.view.mode)cam.switch(game,here.view.mode)
    for(const k of ['heading','alt'])if(Number.isFinite(here.view[k]))cam[k]=here.view[k]
    cam.lookUntil=0;cam.cut=true
    game.message('Back where you were · '+here.name,4)
    frame(0)
  }catch(e){
    returning=false
    loading=null
    load(countryside(profile.seed));standIn=game.world
    game.message('Could not open '+here.name+' again. Refresh to try once more. '+e.message,9)
  }
  returning=false
}
// Opens the spot of a link. Without a connection it is Anytown instead, with a word about why.
// A link that names a place to look at puts the walker exactly at its spot, unless that is inside something.
function standAt(g,at,look){
  const spot=blocked(g.world,at,.4)?clearSpot(g.world,at,.4,14):at
  if(!spot)return
  Object.assign(g.player,{x:spot.x,z:spot.z,yaw:Math.atan2(look.x-spot.x,look.z-spot.z),deck:0})
}
async function openSpot(spot){
  status.textContent='Opening '+spot.name+'…'
  try{await reopen(spot)}
  catch(e){loading=null;load(countryside(profile.seed));game.message('Could not open '+spot.name+'. '+e.message,9);return}
  if(spot.look&&!game.vehicle)standAt(game,mapPoint(game.world,spot.place),mapPoint(game.world,spot.look))
  // Face the way the sender faced.
  if(Number.isFinite(spot.face)){cam.heading=spot.face;if(game.body)game.body.yaw=spot.face;cam.cut=true}
  const {ms,sky}=spot.moment||{}
  if(ms===undefined&&!skies[sky]){game.message('Sent to you: '+spot.name+'. You are standing where the link points'+(Number.isFinite(spot.face)?', facing the way your friend faced.':'.'),8);return}
  // Hold the sent moment for this visit only: the visitor's own live-weather setting stays as it was.
  const own=profile.liveWeather
  if(ms!==undefined)game.setMoment(ms)
  if(skies[sky]){liveWeather.stop();game.changeWeather(sky)}
  profile.liveWeather=own
  sentMoment=true
  game.message('Sent to you: '+spot.name+' at '+game.timeText+', '+game.weather.toLowerCase()+', as your friend saw it. The clock menu brings back your own time and weather.',10)
}
async function boot(){
  await loadHomes().catch(()=>{})
  view=new Renderer(canvas,params.get('quality')||profile.quality||'auto',{classic:'Classic',sunlit:'Sunlit'}[params.get('light')]||profile.lighting)
  air=new Airspace(view.scene,view.uniforms);wake=new Wake(view.scene)
  if(profile.flyovers==='off')air.stop()
  flags=new Flags(view.scene,view.mat)
  railroad=new Railroad(view.scene,view.mat,volume=>audio.bell(volume))
  wildlife=new Wildlife(view.scene,view.mat);wildlife.view=view
  pigeons=new Pigeons(view.scene,view.mat,audio)
  partySound=new PartySound(audio);throng=new Throng(view.scene,view.mat);fireworks=new Fireworks(view.scene,view.uniforms,partySound);lightning=new Lightning(view.scene,view.uniforms,partySound)
  crowd=new Crowd(view.scene,view.mat);spectaculars=new Spectaculars(view.scene,view.uniforms,{scale:()=>view.settings.pixels<2e6?.5:1});spectaculars.news.paused=!!profile.quiet
  controls();sound(false)
  // A link to a certain place opens that place; only a refresh of it goes on where the player was.
  const spot=linkedSpot(params),linked=!!spot||['falls','water','metro'].some(k=>params.has(k)),again=window.performance.getEntriesByType('navigation')[0]?.type==='reload'
  const here=!visit&&!directWarehouse&&(!linked||again)&&recall(tab)
  startTitle=!visit&&!directWarehouse&&!linked&&!params.has('walk')&&!here&&(!qa||params.has('title'))
  if(here){
    await resume(here)
    if(standIn!==game.world&&(!qa||params.has('title')))openTitle({name:here.name})
  }
  else if(!visit&&spot)await openSpot(spot)
  else if(!visit&&params.has('falls'))load(fallsPark())
  else if(!visit&&siteById(params.get('water')))await openSite(siteById(params.get('water')))
  else if(!visit&&params.has('metro'))load(await embeddedMap('washington'),null,params.get('metro'))
  else load(countryside(profile.seed))
  if(qa)window.CountyQA={designs:deckDesigns,curbs:()=>survey(game.world),get lightning(){return lightning},get actors(){return actors},view,air,get flags(){return flags},audio,screenPoint,follow,get pending(){return trip?.pending},get game(){return game},get cam(){return cam},get wildlife(){return wildlife},get pigeons(){return pigeons},get crowd(){return crowd},get throng(){return throng},get fireworks(){return fireworks},get spectaculars(){return spectaculars},get railroad(){return railroad},frame,act,rules:{nameSign,stopSign}}
  else window.requestAnimationFrame(loop)
}
boot().catch(e=>{
  status.textContent='Could not open Anytown, USA. Enable WebGL 2 and reload. '+e.message
  console.error(e)
})
