// Pixel indices are fixed. Only the three eight-color ramps move.
export const width=240,height=128
const colors=[
  '19253b','23354b','314b58','48665e','748258','a8a65e','e6bb66','ffda87',
  'fff3b5','fcba72','ef8b67','dc6c61','a85252','863b41','572f41','352940',
  '504065','725678','a7697e','cb8186','ee9880','ffbb87','fbd5a1','ffebbc',
  '344362','53637c','88768b','bd8182','5a3d49','80514c','ac7353','d69963',
  '325875','43708a','56869a','79acb2','b2d9d1','f2ecd0','87bbbf','527e94',
  '23445d','2e5269','355b72','42708a','6791a3','568094','38667c','31536d',
  'a96e72','c47c71','e28c6f','ffae6d','ffdc8b','ffefa8','e59967','ad7472'
].map(c=>parseInt(c,16))
export const ramps=[['Falls',32,1],['Ripples',40,3],['Sunlight',48,5]]

export function millCreek(){
  const pixels=new Uint8Array(width*height)
  let seed=71
  const rnd=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296*n)|0
  function dot(x,y,c){
    if(x>=0&&x<width&&y>=0&&y<height)pixels[(y|0)*width+(x|0)]=c
  }
  function rect(x,y,w,h,c){
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)dot(x+i,y+j,c)
  }
  function oval(x,y,w,h,c){
    for(let j=-h;j<=h;j++){
      const half=Math.round(w*Math.sqrt(1-j*j/(h*h)))
      rect(x-half,y+j,half*2+1,1,c)
    }
  }
  function line(x,y,u,v,c){
    const n=Math.max(Math.abs(u-x),Math.abs(v-y),1)
    for(let i=0;i<=n;i++)dot(Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n),c)
  }
  function tree(x,y,h,shade){
    const r=Math.floor(h*.27)
    rect(x-1,y-h,2,h,0)
    for(let i=0;i<18;i++){
      const a=x+rnd(2*r)-r,b=y-h+rnd(r+2)
      oval(a,b,Math.max(2,rnd(r/2)+1),Math.max(2,rnd(r/2)+2),shade)
      if(i%3===0)oval(a-1,b-2,2,2,shade+1)
    }
  }
  for(let y=0;y<78;y++)for(let x=0;x<width;x++){
    const glow=Math.max(0,1-Math.hypot((x-161)*.52,y-50)/48)
    dot(x,y,Math.min(22,16+Math.floor(y/12+glow*2+((x+y)%2)*.34)))
  }
  oval(161,45,14,14,8)
  for(let n=0;n<30;n++){
    const x=rnd(width),y=4+rnd(38),w=9+rnd(39)
    if(Math.abs(x-155)<29)continue
    rect(x,y,w,1,20);rect(x+6,y-2,w-12,2,y<20?17:19)
  }
  for(let i=0;i<4;i++){
    const x=109+i*8,y=[32,28,27,32][i]
    line(x-2,y-1,x,y,15);line(x,y,x+2,y-1,15)
  }
  for(let k=0;k<3;k++)for(let x=0;x<width;x++){
    const y=Math.round(49+k*7+4*Math.sin(x*.062+k)+4*Math.sin(x*.027+2.8)-rnd(k+2))
    rect(x,y,1,78-y,[18,16,24][k])
  }
  for(let i=0;i<58;i++){
    const x=rnd(width)
    if(x<126||x>194)tree(x,74,6+rnd(13),2)
  }
  for(let y=70;y<height;y++){
    const jitter=rnd(8),sun=161+rnd(10)-5
    for(let x=0;x<width;x++){
      const band=(((x/5)|0)+jitter+y)&7
      const lit=Math.abs(x-sun)<5+rnd(5)+(y-70)*.26
      dot(x,y,lit&&rnd(8)>1?48+band:40+band)
    }
  }
  for(let i=0;i<80;i++){
    const x=rnd(width),y=70+rnd(11)
    rect(x,y,2+rnd(15),1,Math.abs(x-161)<23?21:25)
  }
  // The mill, its gable, lit windows and a timber flume.
  oval(34,80,55,9,1)
  rect(33,43,56,36,13);rect(33,43,25,36,12)
  for(let x=35;x<89;x+=4)rect(x,44,1,33,x<58?13:14)
  rect(76,22,5,18,14);rect(75,22,7,2,12)
  for(let j=0;j<19;j++){
    rect(46-j,26+j,32+j*2,1,15)
    rect(46-j,26+j,j*2+1,1,12)
    dot(46+j,26+j,6);dot(46-j,26+j,14)
  }
  line(45,25,78,25,30);rect(29,44,64,2,14)
  for(const x of [37,49,63,73,83])for(const y of [49,62]){
    rect(x-1,y-1,7,10,14);rect(x,y,5,7,7)
    rect(x+2,y,1,7,13);rect(x,y+3,5,1,13)
    rect(x-1,y+7,7,1,31)
  }
  rect(42,33,7,7,14);rect(43,34,5,5,6);rect(45,34,1,5,14)
  rect(30,75,69,5,28)
  for(let x=76;x<151;x+=13)rect(x,76,3,18,28)
  rect(70,74,75,4,29);rect(70,74,75,1,6)
  for(let x=74;x<147;x+=8)rect(x,69,1,6,28)
  rect(73,69,73,1,28)
  for(let x=0;x<130;x++){
    const top=82+rnd(3),bottom=101+Math.round(3*Math.sin(x*.12))+rnd(3)
    const phase=rnd(5)
    for(let y=top;y<=bottom;y++)dot(x,y,32+((y+phase)&7))
    rect(x,top-1,1,2,36)
    oval(x,bottom,2,1+rnd(3),rnd(2)?36:37)
    rect(x,bottom+rnd(7),rnd(6),1,35)
  }
  function rock(x,y,r){
    oval(x,y,r,Math.max(2,r>>1),0)
    oval(x-1,y-2,r-1,Math.max(1,(r>>1)-1),2)
    rect(x-(r>>1),y-(r>>1)-1,r,1,4)
  }
  for(let i=0;i<21;i++)rock(125+rnd(20),82+rnd(20),3+rnd(6))
  for(let i=0;i<15;i++)rock(rnd(42),93+rnd(27),4+rnd(8))
  oval(234,84,47,8,1);oval(237,80,44,6,3)
  for(let i=0;i<12;i++)tree(204+rnd(36),80,15+rnd(32),1)
  oval(10,87,29,7,1);oval(12,83,26,4,3)
  for(let i=0;i<10;i++)tree(rnd(25),85,30+rnd(41),1)
  for(let i=0;i<21;i++)oval(rnd(29),82+rnd(4),4,3,2+rnd(3))
  for(let i=0;i<17;i++)oval(204+rnd(37),80+rnd(4),5,3,2+rnd(2))
  for(let i=0;i<10;i++)rock(207+rnd(39),91+rnd(9),4+rnd(5))
  for(const side of [0,1]){
    for(let i=0;i<68;i++){
      const a=rnd(80),x=side?239-a:a,y=117+Math.floor(a*.15)+rnd(5)
      oval(x,y,8,5,0)
      line(x,y,x+rnd(9)-4,y-rnd(10),1)
      if(i%4===0)rect(x,y-rnd(6),2,2,6)
    }
  }
  return pixels
}

export function paletteAt(frame){
  const palette=colors.slice()
  for(const [,start,period] of ramps)for(let i=0;i<8;i++)
    palette[start+i]=colors[start+((i-Math.floor(frame/period))&7)]
  return palette
}

export function paintCreek(image,pixels,frame,mask=false){
  const palette=paletteAt(frame)
  for(let i=0;i<pixels.length;i++){
    const id=pixels[i],c=mask?(id<32?0x0e1b2b:id<40?0x7de5ee:id<48?0x477aad:0xffac54):palette[id]
    image.data[4*i]=c>>16
    image.data[4*i+1]=c>>8&255
    image.data[4*i+2]=c&255
    image.data[4*i+3]=255
  }
  return palette
}
