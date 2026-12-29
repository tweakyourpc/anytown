// Vector sign shop. All dimensions are in the atlas tile's 512 × 128 space.
// Shapes and lettering share one cached tile per chain across all storefronts.
export function drawSign(c,b){
  const {ink,text}=b,key=b.emblem===false?'':b.key
  const fill=color=>{c.fillStyle=color}
  const rect=(x,y,w,h,color)=>{fill(color);c.fillRect(x,y,w,h)}
  const disc=(x,y,r,color)=>{fill(color);c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()}
  const path=(d,color,width=0)=>{
    const line=new Path2D(d)
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke(line)}
    else{fill(color);c.fill(line)}
  }
  const label=(s,x,y,w,h,color=ink,font='900',family='Arial, sans-serif')=>{
    fill(color);c.font=font+' '+h+'px '+family;c.fillText(s,x,y,w)
  }
  const white='#fffdf7'
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineCap='round'
  rect(0,0,512,128,b.plate||white)
  if(key==='publix'){
    const green='#14833d'
    // Heavy round counters, continuous stems, square ends on the x.
    c.lineCap='butt'
    path('M69 109V24H105C147 24 147 78 105 78H92M156 45V76Q156 105 184 105T212 76V45 M243 13V77C243 116 301 116 301 76C301 44 271 40 256 55 M330 14V108 M367 44V108 M393 46L447 106 M447 46L393 106',green,18)
    disc(367,23,10,green)
  }else if(key==='walmart'){
    rect(0,0,512,128,'#0865bd')
    label('Walmart',198,69,365,96,white)
    for(let i=0;i<6;i++){
      c.save();c.translate(443,64);c.rotate(i*Math.PI/3)
      path('M-5 -23L-8 -48Q0 -57 8 -48L5 -23Q0 -18 -5 -23','#ffc220');c.restore()
    }
  }else if(key==='target'){
    for(const [r,col] of [[52,ink],[35,white],[18,ink]])disc(81,64,r,col)
    label('TARGET',315,69,324,85)
  }else if(key==='cvs'){
    path('M64 108L11 55L11 34L30 15H47L64 32L81 15H98L117 34V55Z',ink)
    label('CVS',214,68,188,94)
    label('pharmacy',402,79,182,43,ink,'bold')
  }else if(key==='mcdonalds'){
    c.lineCap='butt'
    path('M17 110C17 -8 73 -24 73 96C73 -24 129 -8 129 110',ink,16)
    label(text,325,68,340,72,white)
  }else if(key==='burgerking'){
    rect(0,0,512,128,'#f8ecd7')
    for(const x of [98,414]){
      c.save();c.translate(x,64)
      path('M-54 -20Q-51 -53 0 -53Q51 -53 54 -20Z M-54 20Q-50 53 0 53Q50 53 54 20Z','#f39829')
      label('BK',0,2,93,45);c.restore()
    }
    label('BURGER',256,40,190,61)
    label('KING',256,94,177,64)
  }else if(key==='winndixie'){
    label('WINN',128,69,221,93)
    label('DIXIE',387,69,220,93)
    rect(242,61,27,12,'#272424')
  }else if(key==='lowes'){
    rect(0,0,512,128,white)
    path('M50 118V35H156L256 6L356 35H462V118Z','#06447f')
    label(text,256,80,382,83)
  }else if(key==='homedepot'){
    c.translate(256,64);c.rotate(-.125)
    label(text,0,4,461,60,white,'900','Georgia,serif')
  }else if(key==='dunkin'){
    label('DUNK',211,70,331,111)
    label("IN'",418,70,126,111,'#e1137e')
  }else if(key==='starbucks'){
    disc(68,64,53,white);disc(68,64,48,'#00704a')
    path('M33 49L55 62L68 34L81 62L103 49L92 82H44Z',white)
    for(const y of [90,98])path('M49 '+y+'H87',white,4)
    label(text,313,67,362,68)
  }else if(key==='walgreens'){
    c.transform(1,0,-.2,1,10,0)
    path('M30 53C9 10 91 10 80 39L62 87Q93 77 114 32L91 90C144 74 167 4 136 26',ink,11)
    label('algreens',304,62,361,91,ink,'italic bold','Georgia,serif')
    path('M141 109Q315 83 474 107Q317 96 141 113Z',ink)
  }else if(key==='chickfila'){
    for(let j=0;j<3;j++)disc(32+j*22,20-Math.sin(j*1.5)*7,9,ink)
    path('M88 47C65 9 17 37 22 79Q36 125 85 83',ink,13)
    disc(64,54,5,ink)
    label('hick-fil-A',281,67,397,95,ink,'italic bold','Georgia,serif')
  }else if(key==='wawa'){
    path('M144 13Q212 7 248 27Q293 4 361 12L266 32L242 41Z','#ba8a25')
    label(text,256,82,371,88,ink,'italic 900','Georgia,serif')
  }else if(key==='racetrac'){
    path('M0 92L512 119V128H0Z','#ffbf20')
    label(text,256,60,451,92,ink,'italic 900')
  }else{
    const script=b.font==='script'
    if(b.band&&b.plate)rect(0,115,512,13,b.band)
    label(text,256,65,471,script?89:83,ink,script?'italic bold':'900',
      script||b.font==='serif'?'Georgia,serif':'Arial,sans-serif')
    if(key==='wendys')path('M66 92Q231 125 432 94Q247 139 66 92',ink)
  }
}
