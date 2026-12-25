import {Scene} from 'three'
import {CSS3DObject,CSS3DRenderer} from 'three/addons/renderers/CSS3DRenderer.js'
import {deckDesigns,findDesigns} from './workshop.js'
import {BAY,inBay,monitor} from './foundry.js'
import {community,features,issueLink,repoLink,STOP} from './community.js'
import {samplePose} from './inflatables.js'
import {issueUrl} from './skus.js'

const groups=[...new Set(deckDesigns.map(d=>d.group))]

export function deckComputer(game,view,{node,button,options,canvas,clear,reduced,startSigns}){
  const room=game.world.foundry
  const renderer=new CSS3DRenderer(),scene=new Scene()
  const layer=renderer.domElement
  layer.id='terminalLayer'
  canvas.after(layer)
  const glass=document.createElement('section')
  glass.id='designTerminal'
  glass.setAttribute('aria-label','Design terminal')
  const face=new CSS3DObject(glass)
  face.scale.setScalar(monitor.w/480)
  face.position.set(BAY.x+monitor.x,monitor.y,BAY.z+monitor.z)
  scene.add(face)

  const head=node('div','',glass,'readout')
  const phase=node('strong','',head)
  phase.setAttribute('role','status')
  const walk=button('F / Designs',leave,false,head)
  const screen=node('div','',glass,'designScreen')
  const preview=node('canvas','',screen)
  preview.width=480
  preview.height=300
  preview.setAttribute('role','img')
  const name=node('strong','',screen),code=node('span','',screen)
  const library=node('div','',glass,'deckLibrary')
  const categories=node('div','',library,'categoryRow')
  const back=button('‹',()=>changeCategory(-1),false,categories)
  back.setAttribute('aria-label','Previous category')
  const category=options(categories,groups,()=>changeCategory(0),room.exhibit?.group||groups[0])
  category.setAttribute('aria-label','Category')
  const forward=button('›',()=>changeCategory(1),false,categories)
  forward.setAttribute('aria-label','Next category')
  const tabs=node('div','',library,'deckRow')
  const filters=['All','Current','Prototypes'].map(value=>button(value,()=>{
    filter=value
    filterList()
  },false,tabs))
  const search=node('input','',library)
  search.type='search'
  search.placeholder='Search by name or SKU'
  search.setAttribute('aria-label',search.placeholder)
  const pick=node('select','',library)
  pick.setAttribute('aria-label','Design')
  const row=node('div','',library,'deckRow')
  const prev=button('‹',()=>choose(-1),false,row)
  prev.setAttribute('aria-label','Previous design')
  const cycle=button('',()=>setCycle(!cycling),false,row)
  const next=button('›',()=>choose(1),false,row)
  next.setAttribute('aria-label','Next design')
  const details=node('div','',glass,'deckDetails')
  const demoPanel=node('div','',details,'fanControls')
  const modes=['Deflated','Inflate','Unlit','Lit','Wind','Deflate']
  const controls=modes.map((label,mode)=>button(label,()=>{
    const demo=room.exhibit.demo
    demo.mode=mode
    demo.elapsed=0
    if(mode===2||mode===3)demo.night=mode===3
    refresh()
  },false,demoPanel))
  const lighting=button('',()=>{
    const demo=room.exhibit.demo
    demo.night=!demo.night
    refresh()
  },false,demoPanel)
  const pressure=node('span','',demoPanel)
  function reflectDemo(demo){
    const {factor}=samplePose(demo.mode,demo.elapsed)
    const text=Math.round(factor*100)+'% full'
    if(pressure.textContent!==text)pressure.textContent=text
  }
  const note=node('p','',details)
  const credit=node('span','',details)
  function link(label,url,parent){
    const a=node('a',label,parent)
    a.href=url
    a.target='_blank'
    a.rel='noopener noreferrer'
    return a
  }
  const pull=link('','',details)
  const feedback=link('GitHub feedback ↗','',details)
  link('Submit a design PR ↗',repoLink+'/compare',details)
  const hint=node('small','',glass)
  const actions=node('div','',glass,'deckActions')
  const rotateButton=button('Rotate',()=>rotate(Math.PI/8),false,actions)
  const action=button('Materialize',()=>{
    const ex=room.exhibit
    if(ex?.stage===3){
      if(ex.vehicle)game.startTestDrive()
      else if(ex.feature===STOP){
        startSigns()
        refresh()
      }
    }else if(game.materialize()){
      setCycle(false)
      refresh()
    }
  },true,actions)
  const more=button('Browse more',()=>{
    if(game.clearFoundry())refresh()
  },false,actions)
  let filter='All',list=deckDesigns,cycling=false,elapsed=0,dirty=true,previousX=null
  let camera,lastItem,edition,lastWidth,lastHeight
  const locked=()=>!!game.scan||room.exhibit?.stage===3
  function setCycle(value){
    cycling=value&&!locked()&&list.length>1
    cycle.textContent=cycling?'Ⅱ Pause':'▶ Cycle'
    cycle.setAttribute('aria-label',cycling?'Pause cycling':'Cycle designs')
    elapsed=0
  }
  function refresh(){
    const ex=room.exhibit,busy=!!game.scan,solid=ex?.stage===3&&!busy
    const message=busy?game.scan.reverse?'Dematerializing':'Materializing':solid?'Materialized':ex?'Wireframe':'No matches'
    phase.textContent=message+(ex&&!locked()?'  ·  '+(list.findIndex(d=>d.sku===ex.sku)+1)+' / '+list.length:'')
    name.textContent=ex?.label||'No matches'
    library.hidden=locked()
    details.hidden=!solid
    edition=community.snapshot
    const trial=solid&&ex.feature===STOP&&!features.available(STOP)
    if(solid){
      const demo=ex.demo
      demoPanel.hidden=!demo
      note.hidden=!!demo
      if(demo){
        controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===demo.mode)))
        lighting.textContent=demo.night?'Day view':'Night view'
        reflectDemo(demo)
      }
      const record=edition.feedback[ex.sku]
      note.textContent=ex.vehicle?'Exit the car to return here.':trial?'Try these signs in town for five minutes.':
        ex.feature===STOP?'These signs are active in town.':'Step away to walk around this design.'
      credit.textContent=record?.contributor?'By @'+record.contributor:''
      pull.hidden=!record?.pr
      if(record?.pr){
        pull.href=repoLink+'/pull/'+record.pr
        pull.textContent='PR #'+record.pr+' ↗'
      }
      feedback.href=record?issueLink(ex.sku):issueUrl(ex.sku,ex.label,ex.prototype?'Prototype':'Current design','Procedural Asset Foundry')
      feedback.textContent=record?'GitHub #'+record.issue+(record.votes==null?'':' · '+record.votes+' votes')+' ↗':'GitHub feedback ↗'
    }
    action.hidden=solid&&!ex.vehicle&&!trial
    action.disabled=!ex||busy
    action.textContent=busy?message+'…':trial?'Try in town':solid?'Test drive':'Materialize'
    more.hidden=!solid
    walk.disabled=busy
    rotateButton.disabled=!ex
    hint.textContent=ex?solid&&ex.vehicle?'WASD to drive · Space to brake · F to exit':'Move the mouse over the grid or drag to rotate.':'Change your search or filters to try again.'
    prev.disabled=next.disabled=cycle.disabled=list.length<2
    pick.disabled=!ex
    pick.value=ex?.sku||''
    preview.hidden=!ex
    code.textContent=ex?ex.sku+' · '+(ex.prototype?'Prototype':'Current'):''
    for(const b of filters)b.setAttribute('aria-pressed',String(b.textContent===filter))
    if(ex&&preview.dataset.sku!==ex.sku){
      view.projection.preview(preview,ex,ex.vehicle?.92:.43)
      preview.dataset.sku=ex.sku
      preview.setAttribute('aria-label','Solid preview of '+ex.label)
    }
    dirty=true
  }
  function choose(step,automatic=false){
    if(locked()||!list.length)return
    if(!automatic)setCycle(false)
    const at=list.findIndex(d=>d.sku===room.exhibit?.sku)
    game.previewDesign(list[(at+step+list.length)%list.length].sku)
    elapsed=0
    refresh()
  }
  function changeCategory(step){
    const available=groups.filter(group=>findDesigns(filter,group,'').length)
    const at=available.indexOf(category.value)
    category.value=available[(at+step+available.length)%available.length]
    search.value=''
    filterList()
    setCycle(!reduced)
  }
  function filterList(){
    const matches=findDesigns(filter,null,search.value)
    for(const option of category.options){
      option.disabled=!findDesigns(filter,option.value,'').length
    }
    if(!matches.some(d=>d.group===category.value)&&matches.length)category.value=matches[0].group
    list=matches.filter(d=>d.group===category.value)
    pick.replaceChildren()
    for(const d of list)node('option',d.label,pick).value=d.sku
    if(!list.length)node('option','No matching designs',pick).value=''
    if(!locked()){
      setCycle(false)
      if(!list.some(d=>d.sku===room.exhibit?.sku))game.previewDesign(list[0]?.sku)
    }
    refresh()
  }
  function rotate(delta){
    if(!delta||!room.exhibit)return
    if(cycling)setCycle(false)
    game.rotateDesign(delta)
    dirty=true
  }
  for(const field of [pick,category,search])field.onfocus=()=>setCycle(false)
  search.oninput=filterList
  pick.onchange=()=>{
    setCycle(false)
    game.previewDesign(pick.value)
    refresh()
  }
  function move(e){
    if(!game.atComputer||e.target!==canvas){previousX=null;return}
    if(e.pointerType!=='mouse'&&!canvas.hasPointerCapture(e.pointerId))return
    if(previousX!==null)rotate((e.clientX-previousX)*.011)
    previousX=e.clientX
  }
  function key(e){
    if(e.key==='Escape'){
      e.preventDefault()
      if(!game.scan)leave()
      return
    }
    if(e.target===search||e.target.tagName==='SELECT')return
    if(!locked()&&(e.key==='PageDown'||e.key==='PageUp')){
      e.preventDefault()
      changeCategory(e.key==='PageDown'?1:-1)
      return
    }
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      const step=e.key==='ArrowRight'?1:-1
      if(locked()||e.shiftKey)rotate(step*Math.PI/12)
      else choose(step)
    }
    if(e.code==='KeyF'&&!e.repeat&&room.exhibit?.stage===3)game.startTestDrive()
  }
  function begin(){
    clear()
    game.atComputer=true
    document.body.classList.add('usingDeck')
    glass.classList.remove('idle')
    walk.textContent='Step away ×'
    for(const child of glass.children)child.inert=false
    dirty=true
    refresh()
    walk.focus({preventScroll:true})
  }
  function leave(){
    clear()
    game.atComputer=false
    document.body.classList.remove('usingDeck')
    idle()
    previousX=null
    canvas.focus({preventScroll:true})
    view.dirty=true
  }
  function dispose(){
    if(game.atComputer)leave()
    layer.remove()
    window.removeEventListener('pointermove',move)
  }
  function mount(){
    const {eye}=view
    layer.hidden=!game.atComputer&&(game.vehicle||game.drone||!inBay(game.player)||eye.position.z<=face.position.z||eye.position.z-face.position.z>8)
    if(!layer.hidden)renderer.render(scene,eye)
  }
  function update(dt){
    const w=window.innerWidth,h=window.innerHeight
    if(w!==lastWidth||h!==lastHeight){
      lastWidth=w;lastHeight=h
      renderer.setSize(w,h)
      camera=null
      dirty=true
    }
    if(game.scan){
      game.advanceFoundry(reduced?2:dt)
      dirty=true
      if(!game.scan){
        if(!room.exhibit){
          filter='All'
          search.value=''
          filterList()
          setCycle(!reduced)
        }else refresh()
        const focus=action.hidden?more:action
        focus.focus({preventScroll:true})
      }
    }else if(cycling&&(elapsed+=dt)>=6)choose(1,true)
    const demo=room.exhibit?.demo
    if(demo&&!game.scan&&(demo.mode===4&&!reduced||demo.mode===1&&demo.elapsed<8||demo.mode===5&&demo.elapsed<12)){
      demo.elapsed+=dt
      reflectDemo(demo)
      dirty=true
    }
    if(edition!==community.snapshot)refresh()
    if(!game.atComputer||!dirty&&view.loaded)return
    if(!camera||lastItem!==room.exhibit){
      lastItem=room.exhibit
      camera=view.projection.vantage(lastItem,w,h)
    }
    dirty=false
    return camera
  }
  window.addEventListener('pointermove',move)
  function idle(){
    glass.classList.add('idle')
    walk.textContent='F / Designs'
    for(const child of glass.children)child.inert=true
  }
  idle()
  glass.addEventListener('click',e=>{
    if(game.atComputer)return
    e.preventDefault()
    e.stopPropagation()
    begin()
  },true)
  filterList()
  setCycle(!reduced)
  return {begin,key,update,mount,dispose}
}
