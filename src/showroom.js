import {community,features,issueLink,LIGHTS,shareURL,STOP,suggestLink} from './community.js'
import {catalog,ranked,WORKSHOP} from './workshop.js'
import {collection,samples,samplePose} from './inflatables.js'
import {lightStop} from './lawns.js'
import {lightsDay,seasonDay} from './season.js'
import {forward} from './math.js'
import {clearSpot} from './world.js'

const product=sku=>catalog.find(c=>c.sku===sku)
const day=g=>seasonDay(g.ms,g.zoneOffset)
const countdown=s=>Math.floor(s/60)+':'+String(Math.ceil(s)%60).padStart(2,'0')

// A showroom uses a camera on the actual store floor. While its controls are
// open only the sample clock runs. Neither the player nor the world is moved.
export function showroom(g,view,cam,ui,online){
  const {$,node,show,button,close,options}=ui
  const panel=$('panel')
  let signs=features.available(STOP)
  function startSigns(){
    features.start(STOP,day(g))
    updateSigns()
    view.dirty=true
  }
  function updateSigns(){
    const active=features.available(STOP)
    if(signs===active)return
    signs=active
    view.district.refresh((type,p)=>type==='junction'||type==='prop'&&p.sku==='AT-RS-001')
    view.loaded=false
  }
  async function sync(){
    if(!online)return
    const label=community.label
    const changed=await community.refresh(location.href)
    if(changed)updateSigns()
    if(!changed&&label===community.label)return
    if(panel.open&&$('bulletin'))news($('bulletin'))
    const a=$('itemFeedback')
    if(a)setIssue(a)
  }
  function setIssue(a){
    const {sku}=a.dataset
    a.href=issueLink(sku)
    a.textContent=community.snapshot.feedback[sku]?'Discuss on GitHub':'Find feedback on GitHub'
  }
  function links(item){
    const row=node('div','',undefined,'row')
    button('Copy link',async()=>{
      const url=shareURL(item)
      try{
        await navigator.clipboard.writeText(url)
        $('feedback').hidden=false
        $('feedback').textContent='Product link copied.'
      }catch{
        const field=row.querySelector('input')||node('input','',row)
        field.setAttribute('aria-label','Product link')
        field.value=url;field.readOnly=true;field.select()
      }
    },false,row)
    const a=node('a','',row)
    a.id='itemFeedback';a.dataset.sku=item.sku;a.target='_blank';a.rel='noopener noreferrer'
    setIssue(a)
  }
  function standAt(p,yaw,alt,zoom){
    const spot=clearSpot(g.world,p,.42,5)
    if(!spot)return
    Object.assign(g.player,spot,{yaw,wantedYaw:yaw,speed:0})
    cam.switch(g,'first')
    cam.alt=alt;cam.zoom=window.innerWidth<window.innerHeight?1.15:zoom;cam.cut=true
    view.dirty=true
  }
  function tour(visit){
    close()
    const stop=visit&&!g.vehicle&&!g.drone&&lightStop(g.world)
    if(stop){
      const verge=forward(stop,stop.yaw,-4.62)
      standAt(verge,stop.yaw,-.096,.783)
      // Widen portrait framing from the same curb, clear of the cornfield.
      if(window.innerWidth<window.innerHeight)cam.zoom=Math.min(1.62,1.685*Math.atan(.654*window.innerHeight/window.innerWidth))
    }
    features.start(LIGHTS,day(g))
    g.lightTour=true
    g.message(stop?'Anytown Lights · '+stop.street:'Anytown Lights · Evening preview',4)
  }
  function endTour(){
    features.demos.delete(LIGHTS)
    g.lightTour=false
    g.message('Tour over. Explore town or try another free demonstration at the Workshop.',6)
  }
  function sample(item){
    show(item.label,'sample')
    const spec=g.world.exhibits.find(o=>o.sku===item.sku)
    const demo=g.exhibit={...spec,mode:2,elapsed:0,night:false}
    node('small',item.department+'   /   '+item.sku,undefined,'sku')
    const selector=options(node('label','Display model'),collection,label=>sample(catalog.find(c=>c.figure===collection.indexOf(label))),item.label)
    selector.id='modelChoice'
    const grid=node('div','',undefined,'samples')
    const controls=samples.map((label,i)=>button(label,()=>{
      demo.mode=i;demo.elapsed=0
      if(i===3)demo.night=true
      if(i===2)demo.night=false
      reflect()
    },false,grid))
    const status=node('small','',undefined,'sampleState')
    status.id='sampleState'
    const light=button('',()=>{demo.night=!demo.night;reflect()})
    function reflect(){
      controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===demo.mode)))
      light.textContent=demo.night?'View in daylight':'View after dark'
    }
    reflect()
    links(item)
    $('hud').hidden=true
    view.dirty=true
    renderSample(0)
  }
  function renderSample(dt){
    const d=g.exhibit
    d.elapsed+=dt
    const pose=samplePose(d.mode,d.elapsed)
    const percent=Math.round(pose.factor*100)+'% full'
    const label=[d.night?'Night':'Day',percent,d.mode===4?'Wind test':d.mode===3?'Lamp on':'Lamp off'].join('  ·  ')
    const text=$('sampleState')
    if(text.textContent!==label)text.textContent=label
    const narrow=window.innerWidth<750
    const focus={x:d.x,z:d.z}
    const pos={x:d.x+.34,z:d.z+4.24,y:1.98-pose.factor*.29}
    const target={x:d.x,y:1.305,z:d.z}
    view.render(g,{pos,target,focus,fov:narrow?79:51,sample:true})
  }
  function detail(item){
    if(item.figure!=null)return sample(item)
    show(item.label,'product')
    node('small',item.department+'   /   '+item.sku,undefined,'sku')
    if(item.feature===LIGHTS){
      node('p','Because sometimes December is simply too far away.')
      const unlimited=features.permanent.has(LIGHTS)||features.developer||lightsDay(day(g))
      node('p','The whole town celebrates on December 24 and 25. '+
        (unlimited?'Stay as long as you like.':'Try a free five-minute evening tour any time. The timer pauses with the game.'))
      if(!g.vehicle&&!g.drone&&lightStop(g.world))button('Visit the lights',()=>tour(true),true)
      button('Preview on this street',()=>tour(false))
      if(g.lightTour)button('End tour',()=>{close();endTour()})
    }else if(item.feature===STOP){
      node('p','Solid Sculta stop signs replace the painted signs at intersections.')
      if(features.permanent.has(STOP)||features.developer)node('p','Released in town.')
      else button('Try for five minutes',()=>{
        startSigns();close()
        g.message('Sculta signs are up. Explore the intersections for five minutes.',5)
      },true)
    }else{
      node('p',item.status==='Planned'?'On the roadmap. What details would make this feel right in your town?':item.status)
      const spot=g.world.products.find(p=>p.sku===item.sku)
      if(spot)button('Show on map',()=>{close();g.setTarget(spot)},true)
    }
    links(item)
    button('Browse the Workshop',counter)
  }
  function news(feed){
    feed.replaceChildren()
    node('h3','Workshop news',feed)
    node('small',community.label+' · Edition '+community.snapshot.revision,feed)
    for(const a of community.snapshot.announcements)node('p',a.title+' · '+a.text,feed)
    node('h3','Most Wanted',feed)
    const votes=ranked().filter(c=>c.votes!=null).slice(0,10)
    if(!votes.length)node('small','Vote totals unavailable. Browse the catalog for individual feedback links.',feed)
    for(const c of votes)button(c.label+' · '+c.votes+(c.votes===1?' vote':' votes'),()=>detail(c),false,feed)
  }
  function counter(){
    show('Customer Service','catalog')
    node('small','ANYTOWN WORKSHOP   /   BELL & MILL',undefined,'sku')
    node('p','Try a display for free. Each product has a SKU you can share or look up on GitHub. Feedback helps us decide what to build next.')
    button('Try the holiday inflatables',()=>detail(product('AT-SL-001')),true)
    button('Anytown Lights · Year-round Edition',()=>detail(product('AT-EX-001')))
    button('Test Sculta stop signs',()=>detail(product('AT-RS-001')))
    const feed=node('div','',undefined,'stack')
    feed.id='bulletin'
    news(feed)
    sync()
    node('h3','Product catalog')
    for(const dept of new Set(catalog.map(p=>p.department))){
      const fold=node('details')
      node('summary',dept,fold)
      const list=node('div','',fold,'stack')
      for(const item of catalog.filter(p=>p.department===dept)){
        const status=item.feature&&features.permanent.has(item.feature)?'Released':item.status
        button(item.sku+' · '+item.label+' · '+status,()=>detail(item),false,list)
      }
    }
    const a=node('a','Suggest a product on GitHub')
    a.href=suggestLink;a.rel='noopener noreferrer';a.target='_blank'
  }
  function visit(link){
    if(link.event)return tour(true)
    const item=product(link.sku||(link.preview?'AT-SL-001':''))
    const stand=item&&g.world.products.find(p=>p.sku===item.sku)
    if(stand)standAt({...stand,z:stand.z+1.99},Math.PI,.109,.89)
    else standAt({x:WORKSHOP.x,z:WORKSHOP.z+11.3},Math.PI,-.226,.84)
    if(item)detail(item)
    else g.message('Anytown Workshop · Bell & Mill',5)
  }
  function update(dt,guest){
    const date=day(g),stops=features.demos.has(STOP)
    features.advance(dt,date,panel.open,document.hidden)
    if(stops&&!features.available(STOP)){
      updateSigns();g.message('Sign test complete. Visit the Workshop for another drive.',5)
    }
    if(g.lightTour&&!features.available(LIGHTS,date))endTour()
    const badge=$('trial'),remaining=features.demos.get(g.lightTour?LIGHTS:STOP)
    badge.hidden=!(guest||g.lightTour||remaining)
    if(!badge.hidden){
      const label=g.lightTour?'Anytown Lights':remaining?'Sculta signs':'Explore Anytown'
      const text=label+(remaining?' · '+countdown(Math.ceil(remaining)):'')+(g.lightTour?' · End':'')
      if(badge.textContent!==text)badge.textContent=text
    }
  }
  return {update,visit,counter,sync,startSigns,detail:sku=>detail(product(sku)),renderSample,endTour}
}
