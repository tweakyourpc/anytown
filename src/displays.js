import {random} from './math.js'
import {box,fade} from './canvas.js'

// What stands behind the glass of each kind of shop: back wall, floor and lamp color, then its goods.
// Drawn once per kind into the shared sheet, 512 x 256, with the floor line at 206.
const floor=206,dark='#17130f'
const disc=(c,x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
const shape=(c,color,points)=>{c.fillStyle=color;c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.fill()}
function shelves(c,rows,x0,x1,color,item){
  for(const y of rows){item(y,x0,x1);box(c,x0,y,x1-x0,5,color);box(c,x0,y+5,x1-x0,4,'#0005')}
}
const goods=(c,r,colors,low,high,thin,wide)=>(y,x0,x1)=>{
  for(let x=x0+3;x<x1-thin;){
    const w=r.range(thin,wide),h=r.range(low,high)
    box(c,x,y-h,w,h,r.pick(colors));box(c,x,y-h,2,h,'#fff4');x+=w+r.range(1,4)
  }
}
function bottle(c,x,y,h,color){
  box(c,x,y-h*.62,h*.27,h*.62,color);box(c,x+h*.085,y-h,h*.1,h*.42,color);box(c,x+1,y-h*.42,h*.25,h*.2,'#efe6cdcc');box(c,x+2,y-h*.6,2,h*.55,'#fff5')
}
function figure(c,x,y,h,cloth,legs,dress){
  const w=h*.24
  disc(c,x,y-h*.93,h*.06,'#d9cfc0');box(c,x-3,y-h*.88,6,h*.06,'#d9cfc0')
  shape(c,cloth,dress?[[x-w*.5,y-h*.83],[x+w*.5,y-h*.83],[x+w*.3,y-h*.56],[x+w*.85,y-h*.24],[x-w*.85,y-h*.24],[x-w*.3,y-h*.56]]:
    [[x-w*.6,y-h*.83],[x+w*.6,y-h*.83],[x+w*.75,y-h*.45],[x+w*.45,y-h*.45],[x-w*.45,y-h*.45],[x-w*.75,y-h*.45]])
  if(dress){box(c,x-6,y-h*.24,4,h*.24,'#d9cfc0');box(c,x+2,y-h*.24,4,h*.24,'#d9cfc0')}
  else for(const s of [-1,1])box(c,x+(s<0?-w*.42:w*.04),y-h*.46,w*.38,h*.46,legs)
  box(c,x-w*.8,y-2,w*1.6,4,'#8b8479')
}
function picture(c,r,x,y,w,h){
  box(c,x-4,y-4,w+8,h+8,r.pick(['#2a221b','#c8a968','#f2efe8']));const colors=r.pick([['#36566b','#c98b4a','#efe2c4'],['#7c2f2a','#e0b95a','#2f4a3a'],['#4b3f63','#d9a5a0','#e8dcc0']])
  box(c,x,y,w,h,colors[2]);box(c,x,y+h*r.range(.45,.7),w,h*.3,colors[0]);disc(c,x+w*r.range(.25,.75),y+h*.36,h*.17,colors[1])
}
const wall=(c,w,top,low,ground)=>{
  const g=c.createLinearGradient(0,0,0,floor);g.addColorStop(0,top);g.addColorStop(1,low)
  box(c,0,0,w,floor,g);box(c,0,floor,w,50,ground);box(c,0,floor,w,4,'#0004')
}
const rooms={
  clothes(c,w,r){
    wall(c,w,'#8f8577','#c9bda8','#7a5c40')
    for(const x of [18,300]){box(c,x,78,190,4,'#3b342c');for(let i=0;i<15;i++){const h=r.range(52,74);box(c,x+4+i*12,82,11,h,r.pick(['#36566b','#b8584a','#d9cdb4','#4a5a44','#2b2b30','#c98b4a']));box(c,x+4+i*12,82,2,h,'#fff3')}}
    ;[[62,'#8f3b36','',1],[150,'#36566b','#2b2b30',0],[256,'#d7b45a','',1],[352,'#e9e2d2','#4a5a6a',0],[446,'#3f5148','',1]].forEach(([x,a,b,d])=>figure(c,x,232,172,a,b,d))
  },
  salon(c,w,r){
    wall(c,w,'#b9b0a6','#ddd3c6','#8d8b86')
    for(let i=0;i<4;i++){
      const x=30+i*124
      box(c,x,46,74,96,'#4a3c30');box(c,x+5,51,64,86,'#a9bcc4');shape(c,'#dfeaee88',[[x+10,137],[x+34,51],[x+48,51],[x+24,137]])
      box(c,x-6,146,86,7,'#5b4737');goods(c,r,['#c86a7b','#e9e2d2','#3f7d86','#2b2b30'],8,18,4,8)(146,x-4,x+78)
      box(c,x+20,164,36,34,dark);box(c,x+14,190,50,14,'#2b2422');box(c,x+36,204,7,22,'#a8adb0');box(c,x+22,224,34,5,'#8b9094')
    }
  },
  bar(c,w,r){
    wall(c,w,'#2a1a12','#4b2c1b','#23160f')
    for(const y of [74,116]){for(let x=30;x<484;x+=15)bottle(c,x,y,r.range(26,36),r.pick(['#6a3a17','#2f5a3a','#a8752a','#8a2f24','#d9c9a0']));box(c,20,y,472,5,'#8a5a2b');fade(c,130,y,120,'#ffb45a55');fade(c,380,y,120,'#ffb45a55')}
    box(c,0,158,w,12,'#9a6234');box(c,0,170,w,44,'#4a2a18');for(let i=0;i<9;i++){box(c,22+i*56,178,40,28,'#3a2012')}
    for(let i=0;i<6;i++){box(c,46+i*82,190,34,8,'#7c2f2a');box(c,54+i*82,198,4,40,dark);box(c,68+i*82,198,4,40,dark)}
  },
  bottles(c,w,r){
    wall(c,w,'#6a5a48','#93805f','#5a4634')
    for(const y of [58,102,146,190]){for(let x=8;x<500;x+=12)bottle(c,x,y,r.range(29,37),r.pick(['#23412b','#5a1f22','#a8752a','#d8cfae','#2f3f5a','#7a3a17']));box(c,0,y,w,6,'#7a5230')}
    for(let i=0;i<5;i++){box(c,30+i*100,206,64,40,r.pick(['#c9a46a','#8f3b36','#e0c890']));box(c,30+i*100,224,64,4,'#0003')}
  },
  office(c,w,r){
    wall(c,w,'#c9c7bf','#dcd8cd','#8a8274')
    for(let i=0;i<3;i++)picture(c,r,40+i*180,56,54,40)
    for(let i=0;i<3;i++){
      const x=26+i*170
      box(c,x,160,122,9,'#8a5f3a');box(c,x+4,169,8,48,'#5d3f27');box(c,x+110,169,8,48,'#5d3f27')
      box(c,x+58,126,42,28,'#23272b');box(c,x+61,129,36,22,'#7fa3b8');box(c,x+76,154,6,6,'#23272b');box(c,x+20,150,24,10,'#f2efe8')
      box(c,x+34,138,34,46,'#39424a')
    }
    for(const x of [4,480]){box(c,x+4,196,22,30,'#a8674a');for(let k=0;k<9;k++)shape(c,r.pick(['#4a6a3f','#5f8050']),[[x+15,200],[x+r.range(-14,44),r.range(120,170)],[x+20,196]])}
    // Blinds, half drawn.
    for(let y=0;y<44;y+=6)box(c,0,y,w,4,'#efece4e0')
  },
  gallery(c,w,r){wall(c,w,'#e7e4dc','#f3f0e9','#a39d92');for(const [x,a,b] of [[34,96,76],[160,64,92],[256,120,82],[410,70,70]])picture(c,r,x,104-b/2,a,b);box(c,214,160,34,58,'#f7f5ef');disc(c,231,146,14,'#4b4f55')},
  flowers(c,w,r){
    wall(c,w,'#6f7d66','#a5ad92','#6a6258')
    shelves(c,[112,176],10,502,'#8a7358',(y,x0,x1)=>{for(let x=x0+14;x<x1-10;x+=36){box(c,x-9,y-22,20,22,r.pick(['#8b9094','#c9b99b','#a8674a']));bunch(c,r,x,y-24,20)}})
    for(let x=24;x<500;x+=54){box(c,x-14,212,30,34,'#7e858a');bunch(c,r,x,206,30)}
  },
  cakes(c,w,r){
    wall(c,w,'#e6cfae','#f1dfc2','#8a6a4a')
    shelves(c,[70,112],20,492,'#9a7148',(y,x0,x1)=>{for(let x=x0+8;x<x1-26;x+=32){c.fillStyle=r.pick(['#b9773a','#c98b4a','#a3602a']);c.beginPath();c.ellipse(x+13,y-8,14,9,0,0,7);c.fill()}})
    box(c,0,138,w,8,'#f4efe4');box(c,0,146,w,66,'#cfe0e2aa');box(c,0,178,w,3,'#ffffffaa');box(c,0,212,w,34,'#b98a62')
    for(const y of [177,211])for(let x=14;x<490;x+=44){const k=r.pick(['#f0dfe0','#6a3f2a','#e9b9bd','#f3e6bf']);box(c,x,y-18,30,18,k);box(c,x,y-9,30,2,'#fff8');disc(c,x+15,y-20,4,'#b3262e')}
  },
  jewelry(c,w,r){
    wall(c,w,'#3a3a4a','#565469','#2b2a33')
    for(let i=0;i<4;i++){const x=20+i*124;box(c,x,132,104,5,'#c8a968');box(c,x,60,104,72,'#e9ecef30');box(c,x,137,104,76,'#ece4d4');for(let k=0;k<3;k++){const p=x+20+k*32;shape(c,'#f4efe6',[[p-12,131],[p+12,131],[p+7,92],[p-7,92]]);c.strokeStyle=r.pick(['#e6c65a','#dfe6ea']);c.lineWidth=2;c.beginPath();c.arc(p,104,9,0,3.2);c.stroke();disc(c,p,115,3,'#bfe6f2')}}
  },
  phones(c,w,r){
    wall(c,w,'#d5dade','#eceff0','#9a9c9c')
    for(let i=0;i<3;i++){const x=26+i*164;box(c,x,50,132,64,r.pick(['#2f6f9a','#c23b4f','#2b2b30']));box(c,x+48,56,36,52,'#12161a');box(c,x+51,60,30,44,'#8fc3d8');box(c,x,164,132,8,'#b98a62');box(c,x+58,172,16,46,'#d5d2ca');for(let k=0;k<5;k++)box(c,x+10+k*24,146,10,18,'#1c2024')}
  },
  furniture(c,w,r){
    wall(c,w,'#bfb29a','#d8ccb4','#8a5f3a')
    picture(c,r,96,48,90,52);picture(c,r,330,56,60,44);box(c,30,212,460,20,'#8f3b3688')
    const cloth='#5f7a78';box(c,44,146,196,42,cloth);box(c,34,158,26,56,cloth);box(c,224,158,26,56,cloth);box(c,58,176,168,26,'#6d8b88');box(c,64,150,38,30,'#d7b45a')
    box(c,300,130,8,92,'#3b342c');shape(c,'#fff1c9',[[282,132],[326,132],[316,98],[292,98]]);fade(c,304,120,70,'#ffe2a188')
    box(c,360,140,84,48,'#a8674a');box(c,352,160,18,48,'#a8674a');box(c,434,160,18,48,'#a8674a')
  },
  sports(c,w,r){
    wall(c,w,'#7f8a8c','#b8bdb8','#6a6258')
    shelves(c,[84],20,492,'#4a4f52',goods(c,r,['#c23b36','#2f6f9a','#e3a02f','#f0ede4','#2b2b30'],16,34,14,30))
    c.lineWidth=5
    for(const [x,color] of [[90,'#b3262e'],[262,'#23466a'],[430,'#3a5b35']]){
      c.strokeStyle='#1c1e20';for(const s of [-40,40]){c.beginPath();c.arc(x+s,194,29,0,7);c.stroke()}
      c.strokeStyle=color;c.beginPath();c.moveTo(x-40,194);c.lineTo(x-16,150);c.lineTo(x+26,150);c.lineTo(x+40,194);c.moveTo(x+26,150);c.lineTo(x-4,194);c.lineTo(x-40,194);c.moveTo(x-4,194);c.lineTo(x-20,140);c.stroke()
      box(c,x-30,136,22,6,'#1c1e20')
    }
  },
  laundry(c,w){
    wall(c,w,'#b9cdd0','#dbe5e3','#8f9590')
    for(const y of [40,122])for(let i=0;i<7;i++){const x=8+i*72;box(c,x,y,66,80,'#eceeed');box(c,x,y,66,14,'#a9b4b8');disc(c,x+33,y+48,25,'#8b9498');disc(c,x+33,y+48,19,'#26343c');shape(c,'#ffffff30',[[x+20,y+58],[x+38,y+32],[x+44,y+36],[x+28,y+62]])}
    box(c,60,212,390,8,'#d07a3a')
  },
  restaurant(c,w,r){
    // Set tables under low lamps, a wine rack and pictures on a dark wall.
    wall(c,w,'#5b2f26','#8a4a36','#4a2f20')
    box(c,0,118,w,88,'#4b2c1c');for(let x=0;x<w;x+=32)box(c,x,118,2,88,'#0003')
    picture(c,r,34,50,60,44);picture(c,r,418,50,60,44)
    for(const y of [66,88,110]){for(let x=196;x<316;x+=14)disc(c,x+7,y-7,5,r.pick(['#3a1518','#23412b','#6a3a17']));box(c,190,y,132,4,'#8a5a2b')}
    for(const x of [86,256,426]){
      box(c,x-1,0,2,70,dark);shape(c,'#d9a441',[[x-22,86],[x+22,86],[x+9,68],[x-9,68]]);fade(c,x,96,80,'#ffd08a88')
      for(const s of [-1,1]){box(c,x+s*62-9,150,18,62,'#2f1c12');box(c,x+s*62-(s<0?9:25),186,34,8,'#2f1c12');box(c,x+s*62+s*-22,194,4,38,'#2f1c12')}
      shape(c,'#f4efe4',[[x-42,168],[x+42,168],[x+46,214],[x-46,214]]);box(c,x-42,166,84,4,'#ffffff')
      box(c,x-3,146,6,20,'#efe6cd');disc(c,x,143,4,'#ffd98a');for(const s of [-1,1]){disc(c,x+s*24,153,6,'#dfe8ea88');box(c,x+s*24-1,157,2,9,'#dfe8ea88')}
    }
  },
  fastfood(c,w,r){
    // Bright menu boards over a counter with tills, and fixed tables in front.
    wall(c,w,'#e9e2d2','#f4efe4','#a8a296')
    for(let x=0;x<w;x+=16)for(let k=0;k<2;k++)box(c,x+(k?8:0),120+k*8,8,8,'#b3262e')
    for(let i=0;i<4;i++){
      const x=20+i*122;box(c,x,34,108,58,'#1c1e20');box(c,x+4,38,100,14,r.pick(['#c23b36','#e3a02f','#2f5a3f']))
      disc(c,x+24,71,12,'#c98b4a');box(c,x+12,70,24,4,'#4a7a35');box(c,x+12,74,24,4,'#6a3420');box(c,x+13,78,22,5,'#d9a15c')
      for(let k=0;k<4;k++){box(c,x+46,58+k*8,34,3,'#f4efe4');box(c,x+86,58+k*8,12,3,'#f1c84b')}
    }
    box(c,0,150,w,8,'#d5d2ca');box(c,0,158,w,40,'#b3262e');box(c,0,170,w,5,'#f1c84b')
    for(const x of [90,250,410]){box(c,x-15,128,30,20,'#23272b');box(c,x-11,131,22,13,'#8fc3d8');box(c,x+24,136,9,14,'#f4efe4');box(c,x+24,140,9,4,'#c23b36')}
    for(const x of [66,256,446]){box(c,x-34,200,68,6,'#f1c84b');box(c,x-3,206,6,36,'#5d6468');for(const s of [-1,1]){box(c,x+s*50-12,212,24,6,'#b3262e');box(c,x+s*50-2,218,4,26,'#5d6468')}}
  },
  coffee(c,w,r){
    // A chalkboard menu, the machine on a wooden counter, and stools along the glass.
    wall(c,w,'#4f5f58','#7b8a7e','#8a6a4a')
    box(c,30,36,200,72,'#8a5f3a');box(c,35,41,190,62,'#22282a');for(let k=0;k<5;k++)for(const x of [46,142]){box(c,x,50+k*10,r.range(30,52),3,'#e9e4d8');box(c,x+62,50+k*10,12,3,'#d9b45a')}
    shelves(c,[72,106],270,490,'#9a7148',(y,x0,x1)=>{for(let x=x0+6;x<x1-14;x+=20){const jar=r()<.4;box(c,x,y-(jar?20:12),jar?12:13,jar?20:12,jar?'#6a3f2a':r.pick(['#f4efe4','#c98b4a','#3f7d86']));if(!jar)box(c,x+13,y-9,3,5,'#f4efe4')}})
    box(c,0,150,w,8,'#b98a62');box(c,0,158,w,50,'#6a4a30');for(let x=0;x<w;x+=26)box(c,x,158,2,50,'#0003')
    box(c,70,112,92,38,'#b9c0c4');box(c,70,112,92,7,'#5d6468');for(const x of [92,138]){box(c,x-6,128,12,5,dark);box(c,x-4,140,9,9,'#f4efe4')}
    box(c,300,112,130,38,'#dfeaee66');box(c,300,112,130,3,'#f4efe4');for(let x=308;x<424;x+=19){disc(c,x+7,142,7,r.pick(['#b9773a','#6a3f2a','#e9b9bd']))}
    for(const x of [100,190,280,370]){box(c,x-16,196,32,7,'#3a2a1e');box(c,x-10,203,3,42,dark);box(c,x+7,203,3,42,dark);box(c,x-10,226,20,3,dark)}
    for(const x of [54,256,458]){box(c,x-1,0,2,20,dark);disc(c,x,24,8,'#ffe2a1');fade(c,x,28,60,'#ffe2a166')}
  },
  garage(c,w,r){
    wall(c,w,'#7d8386','#9da2a2','#5d5f60')
    for(const y of [84,130])for(let i=0;i<11;i++){disc(c,30+i*46,y-22,21,'#1c1e20');disc(c,30+i*46,y-22,11,'#8b9094')}
    box(c,30,150,120,68,'#a3262a');for(let k=0;k<5;k++)box(c,36,156+k*12,108,3,'#e8e4da')
    shelves(c,[186],190,490,'#4a4f52',goods(c,r,['#23466a','#c23b36','#e3a02f','#1c1e20'],18,34,12,18))
  }
}
function bunch(c,r,x,y,size){
  for(let k=0;k<9;k++)shape(c,r.pick(['#3f5f38','#54784a']),[[x,y],[x+r.range(-size,size),y-r.range(.3,1)*size],[x+3,y]])
  const color=r.pick(['#d8485a','#f1c84b','#f2eee6','#c76fb0','#e98a3c']);for(let k=0;k<10;k++)disc(c,x+r.range(-.8,.8)*size,y-r.range(.35,1.15)*size,size*.15,color)
}
export const hasRoom=key=>Object.hasOwn(rooms,key)
export function drawRoom(c,w,h,key){
  const r=random('room'+key)
  rooms[key](c,w,r)
  c.globalCompositeOperation='screen'
  for(let i=0;i<4;i++)fade(c,64+i*128,18,120,key==='bar'?'#c9803a66':'#ffe9c466')
  c.globalCompositeOperation='source-over'
  for(let i=0;i<4;i++)box(c,48+i*128,10,32,5,'#fffbe6')
  // By day a shop is darker than the street, and the glass holds some of the sky.
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#1a2630a0');g.addColorStop(.5,'#1a263058');g.addColorStop(1,'#14100c88');box(c,0,0,w,h,g)
  box(c,0,0,w,8,'#0006');box(c,0,h-12,w,12,'#0005')
}
