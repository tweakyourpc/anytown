import {silhouette} from './silhouettes.js'
import {drawSign} from './signs.js'
import {DataTexture,RepeatWrapping,LinearMipmapLinearFilter,LinearFilter} from 'three'
import {random, mod, lerp} from './math.js'
import {surface,K} from './mesh.js'
import {context,wrap,fade,box} from './canvas.js'
import {drawRoom,hasRoom} from './displays.js'

function grain(c,strength,rng){
  const {width:w,height:h}=c.canvas
  const buffer=c.getImageData(0,0,w,h), pixels=buffer.data
  for(let i=0;i<pixels.length;i+=4){
    const v=(rng()+rng()-1)*strength
    for(let j=0;j<3;j++)pixels[i+j]+=v
  }
  c.putImageData(buffer,0,0)
}
export function noise(){
  const s=256,r=random(41),data=new Uint8Array(s*s*4),f=new Float32Array(s*s)
  for(let i=0;i<s*s;i++) f[i]=r()
  function layer(x,y,n){
    const a=Math.floor(x), b=Math.floor(y)
    const get=(i,j)=>f[mod(j,n)*s+mod(i,n)]
    const h=v=>v*v*(3-2*v)
    return lerp(lerp(get(a,b),get(a+1,b),h(x-a)),lerp(get(a,b+1),get(a+1,b+1),h(x-a)),h(y-b))
  }
  for(let i=0;i<s*s;i++){
    const x=i%s,y=Math.floor(i/s)
    data[i*4]=f[i]*255
    data[i*4+1]=r()*255
    let sum=0
    for(let k=1;k<=6;k++){
      const n=2**k
      sum+=layer(x/n,y/n,s/n)*[0,.058,.08,.109,.157,.235,.361][k]
      if(k===3)data[i*4+3]=sum*1000
    }
    data[i*4+2]=sum*255
  }
  const t=new DataTexture(data,s,s)
  t.wrapS=t.wrapT=RepeatWrapping;t.generateMipmaps=true
  t.minFilter=LinearMipmapLinearFilter;t.magFilter=LinearFilter;t.needsUpdate=true
  return t
}

export function masonry(){
  const c=context(512),r=random(912)
  box(c,0,0,512,512,'#bab5a9')
  for(let j=0;j<24;j++)for(let i=-1;i<8;i++){
    const x=i*64+(j%2)*32,y=j*512/24
    const m=r.int(146,211)
    const h=r.range(18,20)
    box(c,x,y,62,h+1,'#584f4b')
    box(c,x+1,y+2,60,h-2,'rgb('+m+','+(m+r.int(-17,6))+','+(m+r.int(-25,7))+')')
    for(let s=0;s<24;s++){
      box(c,x+r()*56,y+r()*16,r()*9,r()*4,r()<.5?'#38221121':'#ffeedd17')
    }
    box(c,x+1,y+h-1,60,1,'#f8d2ba73')
  }
  grain(c,44,r)
  return wrap(c)
}

export function foliage(){
  const c=context(256),r=random(85)
  function twig(x,y,len,angle,n){
    const ex=x+Math.sin(angle)*len,ey=y-Math.cos(angle)*len
    c.lineCap='round';c.strokeStyle='#655f49';c.lineWidth=1+n*.46
    c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke()
    if(n>0){
      for(const s of [-1,0,1])twig(ex,ey,len*r.range(.45,.79),angle+s*r.range(.42,.98),n-1)
    }
    if(n>2)return
    for(let k=0;k<12;k++){
      const t=r(),side=k%2?1:-1
      c.save()
      c.translate(lerp(x,ex,t)+side*r.range(1,13),lerp(y,ey,t)+r.range(-8,8))
      c.rotate(angle+side*r.range(.34,1.5))
      c.scale(r.range(.64,1.35),r.range(.7,1.7))
      const l=r.int(87,233)
      c.fillStyle='rgb('+l+','+l+','+l+')'
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-8,-9,1,-15);c.quadraticCurveTo(7,-9,0,0);c.fill()
      c.restore()
    }
  }
  for(const a of [-.78,.2,.78])twig(128,214,64,a,2)
  return wrap(c)
}
function sign(c,w,h,label,bg,fg,font,sub){
  box(c,0,0,w,h,bg)
  // Letters cut into stone: no board, no rim, no shadow.
  if(font.startsWith('carved')){
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg;c.font='bold '+Math.round(h*.62)+'px Georgia, serif'
    c.fillText(label,w/2,h*.54,w*.96);return
  }
  const serif=/italic|serif/.test(font);font=font.replace('serif ','')
  box(c,0,0,w,h*.08,'#0003')
  const rim=h*.051
  c.lineWidth=2.1;c.strokeStyle=fg
  c.strokeRect(rim,rim,w-rim*2,h-rim*2)
  c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=fg
  c.font=font+' '+Math.round(h*(sub?.59:.66))+'px '+(serif?'Georgia, serif':'Arial, sans-serif')
  c.shadowColor='#120d0aaa';c.shadowOffsetY=3
  c.fillText(label,w/2,h*(sub?.413:.54),w*.9)
  if(sub){
    c.font='bold '+Math.floor(h*.17)+'px Arial, sans-serif'
    c.fillText(sub,w/2,h*.79,w*.86)
  }
}

function upstairs(c,w,h,seed){
  const r=random(seed)
  const lamp=seed%4!==0
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,lamp?'#76482b':'#233243');g.addColorStop(.7,lamp?'#f7bc79':'#47607a')
  g.addColorStop(1,'#241d18')
  box(c,0,0,w,h,g)
  if(lamp){
    const x=r.range(.23,.77)*w
    c.globalCompositeOperation='screen'
    fade(c,x,.73*h,100,'#ffe9b5')
    c.globalCompositeOperation='source-over'
    box(c,x,.7*h,3,.36*h,'#41271b')
    c.fillStyle='#fff5ce';c.beginPath()
    c.moveTo(x-11,.6*h);c.lineTo(x+11,.6*h);c.lineTo(x+19,.75*h);c.lineTo(x-19,.75*h);c.fill()
  }
  if(r()<.48){
    for(let x=0;x<w;x+=9){
      box(c,x,0,9,h,'rgba(66,29,14,'+(r()*.5+.2)+')')
      box(c,x,0,2.5,h,'#fdebce42')
    }
  }else{
    for(const x of [0,w-24])for(let k=0;k<24;k+=4)box(c,x+k,0,4,h,r.pick(['#431f14b3','#623428ab','#fae6c557']))
    const yMax=r()*h*.65
    for(let y=0;y<yMax;y+=6)box(c,0,y,w,5,'#32291eaa')
  }
  for(let k=0;k<11;k++){
    const x=r.range(-6,w+3)
    box(c,x,h-r()*17,16,24,'#150f10')
  }
  box(c,0,0,w,h*.14,'#100b0a54')
  box(c,0,0,w*.064,h,'#100b0a7a')
}
function display(c,w,h,style,seed){
  const r=random(seed)
  const palette=style==='books'?['#5b886f','#b5542b','#c38952','#713520','#edc283','#567c92']:
    ['#b06e3c','#a04022','#baa665','#5a7e5b','#e8c299','#e4c34c','#477d85']
  const diner=style==='diner'||style==='cafe'
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,'#482516');g.addColorStop(.38,'#dfa15c');g.addColorStop(1,'#53301b')
  box(c,0,0,w,h,g)
  for(let i=0;i<16;i++)box(c,i*w/16,0,3,h,'#281b0f44')
  box(c,0,30,w,120,'#512911')
  for(let j=0;j<(diner?2:4);j++){
    const y=63+45*j
    box(c,0,y-37,w,37,'#352014')
    box(c,0,y-37,w,3,'#ffe8a6')
    for(let x=0;x<w;){
      const height=r.range(16,34), width=style==='books'?r.range(5,12):r.range(12,28)
      const col=r.pick(palette)
      if(diner || style==='drugstore'){
        box(c,x+2,y-height*.63,width-4,height*.64,col)
        box(c,x+width*.36,y-height,width*.3,height,'#ece4d182')
        box(c,x+2,y-13,width-4,9,'#f5dda7b8')
      }else{
        box(c,x,y-height,width,height,col)
        box(c,x+2,y-height+3,width-3,3,'#fff6cf8f')
        box(c,x+2,y-5,width-3,2,'#ecd798')
      }
      box(c,x,y-height,2,height,'#fff2bc77')
      x+=width+2
    }
    box(c,0,y,w,6,'#a56537')
    box(c,0,y,w,2,'#edd5a7')
    for(let k=0;k<3;k++)box(c,w*(k+.1)/3,12,7,210,'#341908')
  }
  if(diner){
    box(c,0,124,w,22,'#f0ddae')
    for(let k=0;k<22;k++)for(let j=0;j<2;j++)box(c,k*24+j*12,124+j*11,12,11,'#442820')
    for(let i=0;i<5;i++){
      const x=i*115
      box(c,x,155,80,60,'#9e2e1c');box(c,x,154,80,4,'#ffc781')
      box(c,x+33,178,122,6,'#ffecca');box(c,x+79,184,8,60,'#18191a')
      box(c,x+53,158,12,20,'#ffebae')
    }
  }
  if(style==='cinema'){
    box(c,0,40,w,155,'#4b1521')
    for(let x=20;x<w-60;x+=128){
      box(c,x,52,99,127,'#ffda80')
      box(c,x+5,57,89,117,r.pick(['#174457','#b13e24','#972b39']))
      c.fillStyle='#ffb63a';c.beginPath();c.arc(x+46,105,34,0,7);c.fill()
      box(c,x+16,130,68,6,'#fff7c3');box(c,x+18,145,64,3,'#fad395')
    }
  }
  for(let i=0;i<3;i++){
    const x=68+i*185
    box(c,x,0,2,48,'#241508')
    box(c,x-22,47,44,9,'#eea558')
    box(c,x-18,55,36,8,'#fffdda')
    c.globalCompositeOperation='screen'
    fade(c,x,62,133,'#ffe2a1')
    fade(c,x,103,140,'#af6a2ca9')
    c.globalCompositeOperation='source-over'
  }
  box(c,0,226,w,30,'#301b12')
  for(let i=0;i<20;i++){
    const x=r()*w
    box(c,x,215-r()*9,r()*29,35,r.pick(palette))
  }
  box(c,0,0,w,16,'#160f0d86')
  box(c,0,0,12,h,'#20100c85')
  box(c,0,235,w,21,'#170c0898')
}

// One run-time atlas, including imported street names. Tiny gutters keep mip levels apart.
// Every sign in the loaded streets shares this sheet, so a busy district needs
// room: tiles go on the shelf that fits them best.
const sheetWidth=4096,sheetHeight=4096
export class FacadeBook {
  constructor(){
    this.c=context(sheetWidth,sheetHeight,{willReadFrequently:true})
    this.texture=wrap(this.c)
    this.items=new Map()
    this.panels=new Map()
    this.shelves=[];this.used=0;this.dirty=[]
    this.tile('blank',128,64,()=>{})
    for(let i=0;i<12;i++)this.window(i)
    for(const type of ['diner','shop','books','market','cinema','drugstore','inn'])this.shop(type)
  }
  repaint(key,lines,draw){
    const uv=this.items.get(key),stamp=JSON.stringify(lines)
    if(!uv||this.panels.get(key)===stamp)return
    this.panels.set(key,stamp)
    const [[a,u],[b],,[,v]]=uv
    const x=Math.round(a*sheetWidth)-2,y=Math.round((1-v)*sheetHeight)-2,w=Math.round((b-a)*sheetWidth)+4,h=Math.round((v-u)*sheetHeight)+4
    const c=this.c
    c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip()
    draw(c,w,h)
    c.restore()
    this.dirty.push([x,y,w,h])
  }
  tile(key,w,h,draw){
    if(this.items.has(key))return this.items.get(key)
    h=Math.ceil(h)
    let shelf
    for(const s of this.shelves)if(s.h>=h&&s.x+w<=sheetWidth&&(!shelf||s.h<shelf.h))shelf=s
    // A much taller shelf is only used once there is no room for a new one.
    if((!shelf||shelf.h>h*1.3)&&this.used+h<=sheetHeight){
      this.shelves.push(shelf={x:0,y:this.used,h});this.used+=h
    }
    if(!shelf){this.missed=(this.missed||0)+1;return this.items.get('blank')}
    const {c}=this,{x,y}=shelf
    c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip()
    draw(c,w,h)
    c.restore()
    const a=(x+2)/sheetWidth,b=(x+w-2)/sheetWidth,u=1-(y+h-2)/sheetHeight,v=1-(y+2)/sheetHeight
    const uv=[[a,u],[b,u],[b,v],[a,v]]
    this.items.set(key,uv);shelf.x+=w
    this.dirty.push([x,y,w,h])
    return uv
  }
  window(id){return this.tile('room'+id,128,192,(c,w,h)=>upstairs(c,w,h,id))}
  shop(role){
    if(hasRoom(role))return this.tile('room-'+role,512,256,(c,w,h)=>drawRoom(c,w,h,role))
    const key=({cafe:'diner',bank:'inn',garage:'shop',mapped:'shop'})[role]||role
    return this.tile('store'+key,512,256,(c,w,h)=>display(c,w,h,key,key))
  }
  text(label,bg='#263638',fg='#ffeac4',style='bold',sub='',small=false){
    const width=small?256:512
    return this.tile([label,bg,fg,style,sub,small].join('|'),width,width/4,
      (c,w,h)=>sign(c,w,h,label,bg,fg,style,sub))
  }
  write(f,x,y,z,w,h,text,bg,fg,style='bold',sub='',strength=.6,small=false){
    if(!text)return
    f.panel(x,y,z,w,h,surface(0xffffff,K.sign,strength),this.text(text,bg,fg,style,sub,small))
  }
  limit(f,x,y,z,w,h,speed,metric){
    const uv=this.tile('limit|'+speed+'|'+metric,128,metric?128:160,(c,cw,ch)=>{
      c.fillStyle='#f3f3ee';c.fillRect(0,0,cw,ch)
      c.textAlign='center';c.textBaseline='middle';c.fillStyle='#16181a'
      if(metric){
        c.strokeStyle='#c3232b';c.lineWidth=17;c.beginPath();c.arc(64,64,54,0,Math.PI*2);c.stroke()
        c.font='bold 54px Arial, sans-serif';c.fillText(speed,64,67,84)
      }else{
        c.strokeStyle='#16181a';c.lineWidth=5;c.strokeRect(6,6,cw-12,ch-12)
        c.font='bold 25px Arial, sans-serif';c.fillText('SPEED',64,33);c.fillText('LIMIT',64,60)
        c.font='bold 72px Arial, sans-serif';c.fillText(speed,64,112,108)
      }
    })
    f.panel(x,y,z,w,h,surface(0xffffff,K.sign,.6),uv)
  }
  // A yellow warning sign with a black animal: a square on its corner, so the picture is turned back.
  warning(f,y,z,size,animal){
    const uv=this.tile('warning|'+animal,160,160,c=>{
      c.fillStyle='#f3c013';c.fillRect(0,0,160,160);c.strokeStyle='#16181a';c.lineWidth=4;c.strokeRect(6,6,148,148)
      c.save();c.translate(80,80);c.rotate(Math.PI/4);c.fillStyle='#16181a';silhouette(c,animal,-59,-57,114);c.restore()
    }),r=size*Math.SQRT1_2
    f.face([[0,y-r,z],[r,y,z],[0,y+r,z],[-r,y,z]],surface(0xffffff,K.sign,.6),uv)
  }
  brand(f,x,y,z,w,h,b,strength=.95){
    const uv=this.tile('brand|'+b.key,512,128,c=>drawSign(c,b))
    f.panel(x,y,z,w,h,surface(0xffffff,K.sign,strength),uv)
  }
  digits(f,x,y,z,h,number,bg,fg,strength=.3){
    const [[a,u],[b],,[,v]]=this.tile('digits|'+bg+'|'+fg,400,64,(c,w,ch)=>{
      c.fillStyle=bg;c.fillRect(0,0,w,ch)
      c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font='bold 54px Arial, sans-serif'
      for(let i=0;i<10;i++)c.fillText(String(i),i*40+20,35,36)
    })
    const w=h*.6,step=(b-a)/10,m=surface(0xffffff,K.sign,strength)
    ;[...number].forEach((d,i)=>{
      const l=a+step*Number(d)+step*.04,r=l+step*.92
      f.panel(x+(i-(number.length-1)/2)*w,y,z,w,h,m,[[l,u],[r,u],[r,v],[l,v]])
    })
  }
  // A subway route: a letter or number in a coloured disc on black.
  route(f,x,y,z,d,line){
    const uv=this.tile('route|'+line.name+line.colour,72,72,(c,w,h)=>{
      c.fillStyle='#121315';c.fillRect(0,0,w,h)
      c.fillStyle=line.colour;c.beginPath();c.arc(w/2,h/2,w/2-3,0,Math.PI*2);c.fill()
      c.fillStyle=line.ink;c.textAlign='center';c.textBaseline='middle';c.font='bold 48px Arial, Helvetica, sans-serif'
      c.fillText(line.name[0],w/2,h/2+3)
    })
    f.panel(x,y,z,d,d,surface(0xffffff,K.sign,.75),uv)
  }
  stop(f,x,y,z,d){
    const [[a,u],[b],,[,v]]=this.tile('stop',256,256,(c,w,h)=>{
      const ring=(r,color)=>{
        c.beginPath()
        for(let i=0;i<8;i++){const t=Math.PI/8+i*Math.PI/4;c.lineTo(w/2+Math.cos(t)*r,h/2+Math.sin(t)*r)}
        c.fillStyle=color;c.fill()
      }
      const R=w/2/Math.cos(Math.PI/8)
      ring(R,'#f4f2ec');ring(R*.9,'#b5121b')
      c.fillStyle='#f7f5ef';c.textAlign='center';c.textBaseline='middle'
      c.font='bold 92px Arial, Helvetica, sans-serif';c.fillText('STOP',w/2,h/2+6,200)
    })
    const R=d/2/Math.cos(Math.PI/8),corner=[]
    for(let i=0;i<8;i++){const t=Math.PI/8+i*Math.PI/4;corner.push([Math.cos(t)*R,Math.sin(t)*R])}
    const m=surface(0xffffff,K.sign,.45)
    const at=([px,py])=>[a+(px/d+.5)*(b-a),u+(py/d+.5)*(v-u)]
    for(const q of [[0,1,2,3],[0,3,4,7],[4,5,6,7]]){
      f.face(q.map(i=>[x+corner[i][0],y+corner[i][1],z]),m,q.map(i=>at(corner[i])))
      f.face([...q].reverse().map(i=>[x+corner[i][0],y+corner[i][1],z-.012]),'#8d918f')
    }
  }
  flush(renderer){
    if(!this.dirty.length)return
    const t=this.texture,done=renderer.properties.get(t)
    if(!done.__webglTexture||done.__version!==t.version){t.needsUpdate=true;this.dirty=[];return}
    const gl=renderer.getContext()
    renderer.state.bindTexture(gl.TEXTURE_2D,done.__webglTexture)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,t.flipY)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,t.premultiplyAlpha)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,t.unpackAlignment)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
    for(const [x,y,w,h] of this.dirty)
      gl.texSubImage2D(gl.TEXTURE_2D,0,x,sheetHeight-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,this.c.getImageData(x,y,w,h))
    if(t.generateMipmaps)gl.generateMipmap(gl.TEXTURE_2D)
    this.dirty=[]
  }
  dispose(){this.texture.dispose()}
}
