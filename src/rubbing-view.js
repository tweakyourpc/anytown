import {Coverage,enough,random,seedOf} from './rubbing.js'

// Paper buffers are fixed size and reused for every rubbing. Only the stage
// canvas follows the screen, with its pixel ratio capped for phones.
const PW=960,PH=440,font=s=>s+'px Optima, Candara, "Gill Sans", "Segoe UI", sans-serif'
let paper,lead,mask,grain,sheet
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
function buffers(){
  if(paper)return
  paper=canvas(PW,PH);lead=canvas(PW,PH);mask=canvas(PW,PH)
  const c=paper.getContext('2d'),rand=random(7)
  c.fillStyle='#efe9dc';c.fillRect(0,0,PW,PH)
  const img=c.getImageData(0,0,PW,PH),d=img.data
  for(let i=0;i<d.length;i+=4){const n=(rand()-.5)*14;d[i]+=n;d[i+1]+=n;d[i+2]+=n*1.1}
  c.putImageData(img,0,0)
  c.lineWidth=.7
  for(let i=0;i<900;i++){
    const x=rand()*PW,y=rand()*PH,a=rand()*Math.PI
    c.strokeStyle=rand()<.5?'#d9d0bd55':'#ffffff66'
    c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*(4+rand()*9),y+Math.sin(a)*(4+rand()*9));c.stroke()
  }
  // Graphite catches the paper's tooth unevenly.
  const g=canvas(96,96),gc=g.getContext('2d'),gi=gc.createImageData(96,96)
  for(let i=0;i<gi.data.length;i+=4){
    const v=rand()
    gi.data.set([42,44,48,v<.12?0:70+v*185],i)
  }
  gc.putImageData(gi,0,0)
  grain=lead.getContext('2d').createPattern(g,'repeat')
}
// Incised letters keep the paper clean while the stone around them takes
// graphite, which is how the name comes through on a rubbing of the Wall.
function inscribe(c,entry,neighbours,cx,cy,k=1){
  c.textAlign='center';c.textBaseline='middle'
  if('letterSpacing' in c)c.letterSpacing=3*k+'px'
  c.font=font(100*k)
  const size=Math.min(112,100*k*PW*.8/Math.max(1,c.measureText(entry.name).width))*k
  c.font=font(size)
  c.fillText(entry.name,cx,cy)
  const w=c.measureText(entry.name).width
  // Recorded neighbours on the same row run off the paper's edges.
  for(const n of neighbours){
    const side=Math.sign(n.slot-entry.slot)
    c.fillText(n.name,cx+side*(w/2+size*.9+c.measureText(n.name).width/2),cy)
  }
  return {size:size/k,w:w/k}
}
function letters(entry,neighbours){
  const c=mask.getContext('2d')
  c.clearRect(0,0,PW,PH)
  c.fillStyle='#000'
  const {size,w}=inscribe(c,entry,neighbours,PW/2,PH/2)
  c.globalCompositeOperation='destination-in'
  c.fillStyle='#000000f0';c.fillRect(0,0,PW,PH)
  c.globalCompositeOperation='source-over'
  return {x0:Math.max(0,.5-w/2/PW),x1:Math.min(1,.5+w/2/PW),y0:.5-size*.42/PH,y1:.5+size*.42/PH}
}
// The broad side of the lead: several faint lines with a fixed tilt.
function scribble(c,a,b,rand,width,strength=1){
  c.strokeStyle=grain
  // One wide, soft pass, then a few harder streaks for uneven pressure.
  c.lineCap='round';c.globalAlpha=(.15+rand()*.08)*strength;c.lineWidth=width*(.8+rand()*.25)
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()
  c.lineCap='round'
  for(let i=0;i<4;i++){
    const o=(rand()-.5)*width*.85,jx=()=>(rand()-.5)*4
    c.globalAlpha=(.12+rand()*.16)*strength
    c.lineWidth=1.5+rand()*3.5
    c.beginPath()
    c.moveTo(a.x+jx(),a.y+o+jx())
    c.lineTo(b.x+jx(),b.y+o+jx())
    c.stroke()
  }
  c.globalAlpha=1
  const r=width/2+8,x=Math.max(0,Math.floor(Math.min(a.x,b.x)-r)),y=Math.max(0,Math.floor(Math.min(a.y,b.y)-r))
  const w=Math.min(PW,Math.ceil(Math.max(a.x,b.x)+r))-x,h=Math.min(PH,Math.ceil(Math.max(a.y,b.y)+r))-y
  if(w<=0||h<=0)return
  c.globalCompositeOperation='destination-out'
  c.drawImage(mask,x,y,w,h,x,y,w,h)
  c.globalCompositeOperation='source-over'
}
// Even zigzag passes over the whole sheet with a little wander.
function sweeps(rand,list=[]){
  for(let pass=0;pass<3;pass++)for(let y=PH*.16+pass*14;y<PH*.86;y+=40){
    let p={x:PW*(.04+rand()*.03),y:y+(rand()-.5)*12}
    while(p.x<PW*.94){
      const q={x:p.x+40+rand()*30,y:y+(rand()-.5)*16}
      list.push([p,q]);p=q
    }
  }
  return list
}
// A complete rubbing for a stored souvenir, drawn the same way every time.
export function rubFor(entry,neighbours=[]){
  buffers()
  letters(entry,neighbours)
  const c=lead.getContext('2d'),rand=random(seedOf(entry.panel+entry.row+entry.slot+entry.name))
  c.clearRect(0,0,PW,PH)
  for(const [a,b] of sweeps(rand))scribble(c,a,b,rand,PH*.13)
  return lead
}
// The finished sheet: paper background, the rubbing and a quiet caption.
export function renderSheet(target,lines,w=1500,h=1000){
  buffers()
  target.width=w;target.height=h
  const c=target.getContext('2d')
  c.fillStyle=c.createPattern(paper,'repeat');c.fillRect(0,0,w,h)
  const rw=w*.92,rh=rw*PH/PW,type=Math.max(w/52,h/40)
  c.drawImage(lead,(w-rw)/2,h*.42-rh/2,rw,rh)
  c.fillStyle='#6f685c';c.textAlign='center';c.textBaseline='alphabetic'
  lines.forEach((line,i)=>{
    c.font=Math.round(i<2?type:type*.74)+'px Georgia, "Times New Roman", serif'
    c.fillText(line,w/2,h*.8+i*type*1.5,w*.92)
  })
  return target
}
export const sheetCanvas=()=>sheet??=canvas(1500,1000)

const ease=t=>1-(1-Math.min(1,Math.max(0,t)))**3
// The overlay: the character raises the sheet, presses it flat over the name
// and rubs. Only pointer input, the short intro and the finishing pass draw.
export function rubbingStage({stage,hint,entry,neighbours,skin,sleeve,reduced,signal,onReady,onFull,steps=0,onClimbed=()=>{}}){
  buffers()
  const band=letters(entry,neighbours)
  const cov=new Coverage(30,12,{x0:band.x0,x1:band.x1,y0:Math.max(.2,band.y0),y1:Math.min(.8,band.y1)})
  const c=lead.getContext('2d'),ctx=stage.getContext('2d'),rand=random(seedOf(entry.name)+Date.now())
  c.clearRect(0,0,PW,PH)
  let w=0,h=0,dpr=1,raf=0,start=0,pen=null,last=null,down=false,queue=[],full=false,stone=null,shown=false
  // For a high name the character first climbs a short step ladder.
  let climb=reduced?0:steps*.5+.2,ladder=steps>0,now0=0,climbed=!steps
  const brush=PH*.24
  function resize(){
    w=stage.clientWidth;h=stage.clientHeight
    dpr=Math.min(devicePixelRatio||1,2)
    while(w*h*dpr*dpr>2.2e6&&dpr>1)dpr-=.25
    stage.width=Math.max(1,Math.round(w*dpr));stage.height=Math.max(1,Math.round(h*dpr))
    stone=null
    request()
  }
  const geometry=()=>{
    const pw=Math.min(w*.9,h*.6*PW/PH),ph=pw*PH/PW
    return {pw,ph,px:(w-pw)/2,py:h*.43-ph/2}
  }
  function granite(){
    // Polished stone with the same name engraved, cached per stage size.
    stone=canvas(stage.width,stage.height)
    const s=stone.getContext('2d'),r=random(3)
    s.scale(dpr,dpr)
    const g=s.createLinearGradient(0,0,w*.3,h)
    g.addColorStop(0,'#1c2228');g.addColorStop(.55,'#0d1115');g.addColorStop(1,'#151a1f')
    s.fillStyle=g;s.fillRect(0,0,w,h)
    for(let i=0;i<w*h/90;i++){s.fillStyle=r()<.5?'#ffffff0d':'#0000001f';s.fillRect(r()*w,r()*h,1.2,1.2)}
    const {pw,ph,px,py}=geometry()
    s.fillStyle='#00000099'
    inscribe(s,entry,neighbours,px+pw/2,py+ph/2+1,pw/PW)
    s.fillStyle='#b9b7ad8c'
    inscribe(s,entry,neighbours,px+pw/2,py+ph/2,pw/PW)
  }
  // Hands and pencil scale with the paper so a phone keeps them in proportion.
  const size=()=>Math.min(1,Math.max(.5,geometry().pw/820))
  function hand(x,y,a,grip){
    ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(size(),size())
    ctx.fillStyle=sleeve;ctx.fillRect(-26,30,52,h*2)
    ctx.fillStyle=skin;ctx.strokeStyle='#0000002e';ctx.lineWidth=1.5
    ctx.beginPath();ctx.ellipse(0,8,24,30,0,0,7);ctx.fill();ctx.stroke()
    for(let i=0;i<4;i++){
      ctx.beginPath()
      ctx.roundRect(-21+i*11.5,grip?-22:-40,10,grip?28:36,5)
      ctx.fill();ctx.stroke()
    }
    ctx.beginPath();ctx.ellipse(24,10,8,17,-.7,0,7);ctx.fill();ctx.stroke()
    ctx.restore()
  }
  function pencil(x,y){
    const k=size()
    ctx.save();ctx.translate(x,y);ctx.rotate(2.5);ctx.scale(k,k)
    ctx.fillStyle='#2f3033';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(9,-26);ctx.lineTo(-9,-26);ctx.fill()
    ctx.fillStyle='#d8b98a';ctx.beginPath();ctx.moveTo(-9,-26);ctx.lineTo(9,-26);ctx.lineTo(10,-38);ctx.lineTo(-10,-38);ctx.fill()
    ctx.fillStyle='#3d5a48';ctx.fillRect(-10,-150,20,113)
    ctx.fillStyle='#ffffff26';ctx.fillRect(-10,-150,6,113)
    ctx.restore()
    hand(x+60*k,y+82*k,-.5,true)
  }
  function draw(now){
    raf=0
    if(signal.aborted)return
    if(!start)start=now
    now0=now
    const all=(now-start)/1000,t=reduced?99:all-climb
    const raise=ease(t/.7),press=ease((t-.7)/.35),{pw,ph,px,py}=geometry()
    if(!stone)granite()
    // Each step lifts the view, so the stone slides down into place.
    const p=climb>0?Math.min(1,all/climb)*steps:steps,rung=Math.min(steps,Math.floor(p)+ease((p%1)*1.4))
    const rise=steps&&!reduced?(1-rung/steps)*h*.3:0
    ctx.setTransform(1,0,0,1,0,0)
    if(rise){ctx.fillStyle='#0f1317';ctx.fillRect(0,0,stage.width,stage.height)}
    ctx.drawImage(stone,0,-rise*dpr)
    ctx.setTransform(dpr,0,0,dpr,0,0)
    if(ladder)rungs(rise)
    if(!climbed&&t>=0){climbed=true;onClimbed()}
    if(t<0){request();return}
    const lift=(1-raise)*(h-py+20),tilt=(1-raise)*-.07,scale=1+.03*(1-press)
    ctx.save()
    ctx.translate(px+pw/2,py+ph/2+lift);ctx.rotate(tilt);ctx.scale(scale,scale)
    ctx.shadowColor='#000a';ctx.shadowBlur=4+16*(1-press);ctx.shadowOffsetY=2+8*(1-press)
    ctx.drawImage(paper,-pw/2,-ph/2,pw,ph)
    ctx.shadowColor='transparent'
    ctx.drawImage(lead,-pw/2,-ph/2,pw,ph)
    ctx.restore()
    // Holding hands at the lower corners, then one presses the top corner.
    const k=size()
    if(press<1)hand(px+18*k,py+ph-6*k+lift,-.15,true)
    if(press<1)hand(px+pw-18*k,py+ph-6*k+lift,.15,true)
    else hand(px+16*k,py+14*k,.45,false)
    let busy=t<1.05
    if(t>=1.05&&!shown){shown=true;onReady()}
    if(queue.length){
      const n=Math.max(1,Math.ceil(queue.length/24))
      for(const [a,b] of queue.splice(0,n)){scribble(c,a,b,rand,PH*.14,.8);pen=toScreen(b)}
      if(!queue.length)finished()
      busy=true
    }
    // The right hand holds the sheet until it is pressed, then takes the pencil.
    if(press>=1)pencil(...(pen?[pen.x,pen.y]:[px+pw*.92,py+ph*.95]))
    if(busy)request()
  }
  // The top of the step ladder below the sheet, aluminium in the game's palette.
  function rungs(rise){
    const k=size(),y=h-62*k-rise*1.2
    ctx.strokeStyle='#a9aeb1';ctx.lineWidth=10*k;ctx.lineCap='round'
    ctx.beginPath();ctx.moveTo(w*.3,h+20);ctx.lineTo(w*.39,y);ctx.moveTo(w*.7,h+20);ctx.lineTo(w*.61,y);ctx.stroke()
    ctx.fillStyle='#7c8285';ctx.fillRect(w*.37,y-10*k,w*.26,18*k)
    ctx.fillStyle='#ffffff33';ctx.fillRect(w*.37,y-10*k,w*.26,4*k)
    for(let i=1;i<3;i++){const ry=y+i*(h-y)/3;ctx.fillStyle='#8e9497';ctx.fillRect(w*(.39-i*.03),ry,w*(.22+i*.06),9*k)}
  }
  // Skip the ladder: the climb ends and the sheet goes straight up.
  function skipLadder(){
    if(!ladder)return
    ladder=false;climbed=true
    climb=start?Math.min(climb,(now0-start)/1000):0
    steps=0
    request()
  }
  function request(){if(!raf&&!signal.aborted)raf=requestAnimationFrame(draw)}
  const toPaper=e=>{
    const r=stage.getBoundingClientRect(),{pw,ph,px,py}=geometry()
    return {x:(e.clientX-r.left-px)/pw*PW,y:(e.clientY-r.top-py)/ph*PH}
  }
  const toScreen=p=>{const {pw,ph,px,py}=geometry();return {x:px+p.x/PW*pw,y:py+p.y/PH*ph}}
  function rub(a,b){
    scribble(c,a,b,rand,brush)
    cov.stroke({x:a.x/PW,y:a.y/PH},{x:b.x/PW,y:b.y/PH},brush/PH/2)
    if(!full&&!queue.length&&enough(cov))finish(false)
  }
  function finished(){
    if(full)return
    full=true;onFull()
  }
  // Tops up the sheet. Instant for Done and reduced motion.
  function finish(now){
    if(full)return
    if(!queue.length)queue=sweeps(rand)
    if(now||reduced){
      for(const [a,b] of queue)scribble(c,a,b,rand,PH*.14,.8)
      queue=[];finished()
    }
    request()
  }
  const opts={signal}
  stage.addEventListener('pointerdown',e=>{
    e.preventDefault()
    stage.setPointerCapture(e.pointerId)
    down=true;last=toPaper(e);pen={x:e.clientX-stage.getBoundingClientRect().left,y:e.clientY-stage.getBoundingClientRect().top}
    request()
  },opts)
  stage.addEventListener('pointermove',e=>{
    const r=stage.getBoundingClientRect()
    pen={x:e.clientX-r.left,y:e.clientY-r.top}
    if(down&&!queue.length){const p=toPaper(e);rub(last,p);last=p}
    request()
  },opts)
  for(const type of ['pointerup','pointercancel'])stage.addEventListener(type,()=>{down=false},opts)
  // Keyboard: each Enter or Space rubs one pass across the name.
  stage.addEventListener('keydown',e=>{
    if(e.key!=='Enter'&&e.key!==' ')return
    e.preventDefault()
    const y=PH*(.32+rand()*.36)
    for(let x=PW*.08;x<PW*.92;x+=60)rub({x,y},{x:x+60,y:y+(rand()-.5)*30})
    pen=toScreen({x:PW*.9,y})
    request()
  },opts)
  window.addEventListener('resize',resize,opts)
  signal.addEventListener('abort',()=>{cancelAnimationFrame(raf);raf=0;queue=[]})
  resize()
  hint.textContent=reduced?'':steps?'Stepping onto the ladder…':'Raising the paper…'
  return {finish,skipLadder,get full(){return full},get climbing(){return !climbed},coverage:cov}
}
