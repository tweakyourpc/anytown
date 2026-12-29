import {random, rect, forward, distance, hash} from './math.js'
import {placeWorkshop} from './workshop.js'
import {animalById} from './animals.js'

const S = Math.PI/2
const NEAR = [
  [-47.5,9,2,'laundry','Spin Cycle','#7b4940'],
  [-38.2,9.6,3,'inn','The Finch','#A07853'],
  [-28.2,10.4,2,'books','Prairie Books','#934f3c'],
  [-17.4,11.2,2,'cinema','Rialto','#b18960'],
  [-6.6,10.4,3,'shop','Hardware Store','#824332'],
  [4.2,11.2,2,'diner','June’s Diner','#9b513b']
]

export function countryside(seed='Anytown'){
  const world={id:'country',name:'Anytown',seed:seed.trim().slice(0,40)||'Anytown',
    // Co-located with Mount Pleasant, IA in a parallel dimension (see FEATURES.md).
    zone:'America/Chicago',lat:40.978,lon:-91.551,osm:false,limit:{x0:-585,z0:-585,x1:585,z1:585},
    roads:[],buildings:[],lots:[],signals:[],fields:[],props:[],groves:[],places:[],rides:[],
    spawn:{x:47,z:104,yaw:0},startCar:{x:44,z:104,yaw:-S}}
  const rng=random(world.seed)
  const street=(name,width,points,sidewalk=false)=>world.roads.push({
    name,width,gravel:['Old Quarry Road','Depot Street','West Fork Road','Limestone Road','Larkspur Drive'].includes(name),points:points.map(([x,z])=>({x,z})),sidewalk,oneway:0
  })
  function building(x,z,yaw,w,d,h,role,name,color,rise=0,extra={}){
    const b={x,z,w,d,height:h,yaw,role,name,color,rise,points:rect(x,z,w,d,yaw),...extra}
    world.buildings.push(b)
    if(name) world.places.push({name,role,...forward(b,yaw,d/2+1),building:b})
    return b
  }
  const prop=(type,x,z,yaw=0,size=1,extra={})=>world.props.push({type,x,z,yaw,size,...extra})
  const ride=(type,x,z,yaw,color,owned=false,extra={})=>world.rides.push({type,x,z,yaw,color,owned,...extra})
  const tree=(x,z,h=5)=>prop('tree',x,z,0,h)
  const xs=[-480,-302,-172,-60,16,100,216,342,481]
  const zs=[-475,-286,-168,-65,0,79,158,290,467]
  const streets=['Old Quarry Road','Orchard Lane','Silo Road','Maple Street','Main Street',
    'Court Street','Mill Road','Depot Street','West Fork Road']
  const avenues=['Limestone Road','Alder Road','Depot Road','Pine Street','County 16',
    'Chestnut Street','Bell Road','Ridge Road','Larkspur Drive']
  const left=[-480,-172,-302,-172,-480,-172,-302,-480,-480]
  const right=[481,342,216,216,481,216,342,481,481]
  const top=[-475,-168,-286,-168,-475,-168,-286,-286,-475]
  const bottom=[467,290,158,158,467,158,290,290,467]
  for(const [j,z] of zs.entries()){
    const points=xs.filter((x,i)=>x>=left[j]&&x<=right[j]&&z>=top[i]&&z<=bottom[i]).map(x=>[x,z])
    street(streets[j],j===4?10.4:6.6,points,j>=3 && j<=5)
  }
  for(const [i,x] of xs.entries()){
    const points=zs.filter((z,j)=>z>=top[i]&&z<=bottom[i]&&x>=left[j]&&x<=right[j]).map(z=>[x,z])
    street(avenues[i],i===4?8.6:6.6,points,i>=3 && i<=5)
  }
  world.signals.push({x:16,z:0,phase:0},{x:-60,z:0,phase:7},{x:100,z:0,phase:3})

  for(const [x,w,floors,role,name,color] of NEAR){
    const d=rng.range(13,16)
    building(x,-9.25-d/2,0,w-.06,d,4.55+(floors-1)*3.28,role,name,color,0,{floors})
  }
  building(30,-17.5,0,14,16,10.9,'drugstore','Hale Pharmacy','#8b4933',0,{floors:3})
  building(43,-16.25,0,12,14,7.7,'cafe','The Grain Bin','#c89b69',0,{floors:2})
  building(56,-16.3,0,14,14,7.55,'bank','County Trust','#877968',0,{floors:2})
  // Showcase street: Anytown is the prototype block. One of everything the
  // game maintains lives along east Main Street so features debut here
  // before they spread (see FEATURES.md, the canon reference).
  const showcaseStyles=['g--11','h--11','h--21','g--01','g-w01','g--21']
  const showcaseCols=['#e9dfc7','#c8c9be','#b9d3cd','#dacbb7','#dcdfce','#eedfc7']
  for(let i=0;i<6;i++)
    building(92+i*21,-17.5,0,13,15,i%2?5.7:8.1,'house','',showcaseCols[i],2.25,{style:showcaseStyles[i]})
  building(228,-17.5,0,14,16,7.7,'bank','Chase','#d9d6d0',0,{floors:2})
  prop('limit',221,-6.5,Math.PI/2,1,{speed:35})
  prop('distancesign',224,9.4,-Math.PI/2,1,{rows:[['Iowa City','55'],['Cedar Rapids','75'],['Des Moines','135']]})
  prop('lotteryboard',208,9,Math.PI,1)
  prop('gore',240,-6,Math.PI/2,1,{exit:'16'})
  prop('flockcam',214,-8,2.6,1)
  const showcaseCars=[['compact','#7a4a8c'],['sedan','#3f6fb5'],['pickup','#b43b25'],['wagon','#536844'],['van','#cebe98'],['taxi','#e8c832'],['roadster','#9c3b54']]
  showcaseCars.forEach(([type,color],i)=>ride(type,98+i*9,-4.1,-S,color))
  { // Park across the road: pond on a gentle bank swell, benches, lamps,
    // lit flags and trees. Legs follow the drawPool format.
    const legs=[]
    for(let i=0;i<=20;i++){
      const t=i/20
      legs.push([-15+t*30,0,.05,.22*Math.sin(t*Math.PI)])
    }
    world.props.push({type:'pool',x:165,z:38,yaw:0,name:'Showcase Park Pond',legs,width:14})
  }
  for(const [x,z,yaw] of [[150,52,Math.PI],[180,52,Math.PI],[165,26,0]])prop('bench',x,z,yaw)
  for(const [x,z] of [[148,30],[182,30],[148,47],[182,47]])prop('lamp',x,z,0)
  building(112,38,-S,18,13,6.5,'community','Community Center & Library','#8a6f4d')
  prop('bench',103,34,S);prop('lamp',103,42,0)
  prop('board',150,24,Math.PI,1,{text:'IDEAS WANTED'})
  prop('flag',140,38,0,1.4)
  prop('flag',190,38,0,1.4)
  // Union Depot station: the end of the line. Rails come in from the west
  // (out of town, across the avenues at signalled crossings) and terminate
  // at a buffer stop just east of the depot — how the traveler arrived.
  for(let x=-578;x<=94;x+=7)prop('model',x,112,0,1,{model:'track',dy:-.34})
  prop('drive',-242,112,S,5,{length:680})
  prop('bufferstop',95.5,112,Math.PI,1)
  prop('board',97,107,Math.PI,1,{text:'END OF LINE'})
  // Grade crossings: flush panels over the rails, and a gate on the right
  // shoulder of EACH approach lane, arm stopping at the centreline.
  for(const [cx,rw] of [[-172,6.6],[-60,6.6],[16,8.6]]){
    prop('crosspanel',cx,112,0,1,{w:rw+3})
    // gates themselves are dynamic (src/railroad.js): arms drop as the
    // train approaches and the bell rings while they are down.
  }
  ride('train',47,112,S,'#274435',false)
  prop('drive',59,104,S,8,{length:64})
  prop('drive',46,104,S,7,{length:14})
  prop('sign',68,100.5,0,1,{text:'ANYTOWN'})
  prop('bench',52,106,0);prop('bench',66,106,0)
  prop('lamp',48,107,0);prop('lamp',70,107,0)
  // Dale's Rentals: three rental cars by the gas station, board by the road.
  prop('board',20,7,Math.PI,1,{text:'RENTALS'})
  ride('compact',19,11.5,S,'#5287a3',false,{rental:true})
  ride('pickup',22.6,11.5,S,'#b43b25',false,{rental:true})
  ride('van',26.4,11.5,S,'#cebe98',false,{rental:true})
  tree(138,26,7);tree(192,26,8);tree(138,50,6);tree(192,50,7);tree(165,56,8)
  // Anytown Zoo: regional exhibit grounds east of the park pond. Signs are
  // clickable places (role 'zoo') opening the species case in the registry
  // (src/animals.js); habitats carry SKUs like everything else.
  const zooSign=(species,x,z,yaw)=>{
    const a=animalById(species)
    world.places.push({name:a.common,role:'zoo',species,x,z})
    prop('board',x,z,yaw,1,{text:a.common.split(' ').at(-1).toUpperCase().slice(0,10)})
  }
  const fenceRect=(cx,cz,w,d)=>{
    for(let x=cx-w/2;x<cx+w/2;x+=4){prop('fence',x,cz-d/2,0,4);prop('fence',x,cz+d/2,0,4)}
    for(let z=cz-d/2;z<cz+d/2;z+=4){prop('fence',cx-w/2,z,S,4);prop('fence',cx+w/2,z,S,4)}
  }
  prop('drive',280,44,S,4.5,{length:104})
  prop('board',226,44,-S,1,{text:'ANYTOWN ZOO'})
  // (The holodeck lives in the Workshop warehouse — see workshop.js.)
  zooSign('egret',152,28,Math.PI);zooSign('heron',178,28,Math.PI)
  zooSign('spoonbill',152,50,0);zooSign('mallard',178,50,0);zooSign('goose',196,38,S)
  fenceRect(238,24,20,14)
  tree(232,20,5);tree(244,28,6)
  prop('birdmodel',236,26,.4,1,{species:'parakeet'})
  prop('birdmodel',241,22,2.2,1,{species:'grackle'})
  zooSign('parakeet',234,33,Math.PI);zooSign('grackle',242,33,Math.PI)
  tree(262,20,7);tree(272,26,6)
  zooSign('cardinal',266,31,Math.PI);zooSign('robin',272,33,Math.PI);zooSign('crow',260,35,Math.PI)
  fenceRect(238,66,22,14)
  prop('birdmodel',232,64,0,1,{species:'stork'})
  prop('birdmodel',238,68,.6,1,{species:'flamingo'})
  prop('birdmodel',244,64,-.6,1,{species:'osprey'})
  prop('birdmodel',240,70,1.4,1,{species:'eagle'})
  prop('board',238,57,Math.PI,1,{text:'PROTOTYPES'})
  zooSign('stork',232,58,0);zooSign('flamingo',238,58,0);zooSign('osprey',244,58,0);zooSign('eagle',240,58,0)
  fenceRect(268,66,18,12)
  prop('birdmodel',268,66,.5,1,{species:'anole'})
  zooSign('anole',268,61,0)
  fenceRect(302,44,26,18)
  ride('horse',296,40,1,'#935437',true)
  ride('cow',308,48,2,'#e8dfcb',true)
  zooSign('horse',296,54,Math.PI);zooSign('cow',308,54,Math.PI)
  prop('board',302,53.5,Math.PI,1,{text:'FARM ANIMALS'})
  // A second paddock with the two that nobody keeps on a farm.
  fenceRect(302,74,26,18)
  ride('deer',296,76,1,'#8a6f55');ride('bison',307,72,2.4,'#5b4331')
  zooSign('deer',296,63.6,0);zooSign('bison',308,63.6,0)
  building(37,21,Math.PI,19,14,5.6,'garage','Dale’s Motors','#b9956b')
  building(-42,22,Math.PI,15,11,5.1,'market','Vale Market','#a8704e')
  building(-87,-27,0,21,18,6.5,'mill','Hollow Grain Co.','#b49065',2)
  building(59,92,0,22,14,8.5,'depot','Union Depot','#964e39',3)
  building(-30,-50,Math.PI,19,13,8.5,'court','County Hall','#b89065',2)
  building(-140,49,S,11,22,11,'church','Pine Chapel','#e6d9b1',4)
  building(-1,262,0,14,11,6.1,'house','Anytown Farm','#e5d4ab',2.4)
  building(-22,256,0,20,18,10.2,'barn','Red Barn','#a13e2c',3.7)
  building(357,-249,S,14,22,9,'barn','Orchard Farm','#a74730',3.4)
  building(-310,325,0,14,15,6.8,'house','West Fork Ranch','#bcc9c6',2.5)
  building(455,35,-S,12,16,7.9,'inn','Sunset Lodge','#8b6351',0,{floors:2})
  building(-441,-18,0,21,15,6,'garage','Quarry Garage','#876e53')
  for(const x of [-107,-99,-91]) prop('silo',x,-43,0,1)
  prop('silo',-39,249,0,1.04);prop('silo',-47,249,0,.88)
  prop('windmill',-1,234,0,1.25)
  prop('tower',-8,-37,0,1)
  prop('tower',-360,183,1,1)
  prop('gas',37,9,Math.PI)
  prop('pylon',28.8,7.6,S,1)
  prop('sign',-8,277,.16,1,{text:'ANYTOWN FARM'})
  prop('sign',167,-7,-.5,1,{text:'ANYTOWN'})
  prop('sign',-196,7,2.68,1,{text:'ANYTOWN'})
  prop('drive',-1,279,0,6,{length:22})
  prop('drive',-22,278,0,8,{length:26})
  prop('mailbox',-5,284,-.1)
  for(let i=-6;i<6;i++) {
    const x=i*4-9
    if(x<-5 || x>3) prop('fence',x,284,0,4)
  }
  for(const x of [-81, -77, -73, -69, -65, -61, -57, -53, -49, -45, -41, -37]){
    prop('fence',x,275,0,4)
    prop('fence',x,217,0,4)
  }
  for(let z=219;z<275;z+=4) prop('fence',-83,z,S,4)
  for(const [x,z,h] of [[-49,-6.7,6],[-35,-6.55,5.2],[-23.3,-6.6,4.63],[-11.6,-6.48,4.2],
    [9,-6.47,5.6],[24,-6.4,5.5],[39,-6.7,6.4],[55,-6.48,5.4],[-21,9,8],[-10,15,6.6],
    [-10,267,9],[8,266,8],[27,256,11],[3,241,9],[-35,267,7],[-50,234,7],[-70,230,8],
    [-14,-35,8],[6,-28,7],[27,-33,8],[-57,26,8],[-99,20,10],[-115,-12,11]]) tree(x,z,h)
  for(const x of [-53,-39,-26,-13.3,-.3,10.8,22,34,47,60,74,90]){
    prop('lamp',x,-5.85,0)
    if(x<-27 || x>20) prop('lamp',x,5.84,Math.PI)
  }
  for(const x of [-48,-19,6.6,28,52]) prop('bench',x,-6.12,Math.PI)
  for(const x of [-31,-4.8,10.05,30]) prop('bin',x,-5.87)
  prop('bike',-8.9,-6.45,.11)
  prop('mail',2.54,-6.09)
  prop('hydrant',10.4,-6.47)
  prop('hydrant',-28.9,-5.87)
  prop('board',-3.2,-7.7,-.19,1,{text:'HELP WANTED'})
  prop('board',1.15,-7.7,.16,1,{text:'PIE  $3'})
  prop('produce',-9.3,-8.2)
  // Each pole strings wire to the next pole in its line, so a line's last pole carries none.
  const poles=(stops,place)=>stops.forEach((v,i)=>place(v,stops[i+1]-v===stops[1]-stops[0]?stops[1]-stops[0]:0))
  const run=(from,to,step,keep=()=>true)=>{const out=[];for(let v=from;v<to;v+=step)if(keep(v))out.push(v);return out}
  poles(run(-51,101,33),(x,span)=>prop('pole',x,-27,0,span))
  poles(run(-445,450,34,z=>Math.abs(z)>95),(z,span)=>prop('pole',23,z,-S,span))
  poles(run(-439,455,33,x=>Math.abs(x)>142),(x,span)=>prop('pole',x,-7,0,span))
  // Keep the full sweep of all three flags on the lawn west of County Hall.
  for(let i=0;i<3;i++)prop('flag',-43-i*4.25,-56,Math.PI)
  for(const [x,z,yaw] of [[-95,-56,Math.PI],[-93,68,0],[69,-55,Math.PI],[71,68,0],
    [128,-11,0],[127,12,Math.PI],[-42,93,Math.PI],[106,113,S],[-77,145,0],[-31,-79,0],
    [57,-78,0],[34,146,0],[156,-51,Math.PI],[157,70,0],[-14,61,0]]){
    const colors=['#e3cca0','#9aab9d','#96a5ae','#ca8164','#e9e1c7','#afbaad']
    for(let i=0;i<3;i++){
      const p=forward({x,z},yaw,0,(i-1)*17)
      const d=rng.range(8,12),w=rng.range(9,13)
      if(world.buildings.some(b=>distance(p,b)<17) || xs.some(xx=>Math.abs(xx-p.x)<10)) continue
      building(p.x,p.z,yaw,w,d,rng.pick([5.7,8.1]),'house','',rng.pick(colors),2.25)
      const t=forward(p,yaw,5,7)
      tree(t.x,t.z,rng.range(4.5,8.4))
    }
  }
  // The farm stays in the same county. A seed changes its plots, trees, houses and population.
  const nearTown=(x,z)=>Math.abs(x)<198 && z>-160 && z<152
  for(let i=1;i<xs.length;i++){
    for(let j=1;j<zs.length;j++){
      const x=(xs[i]+xs[i-1])/2,z=(zs[j]+zs[j-1])/2
      if(nearTown(x,z) || (j===7&&i===4) || (i===8 && (j===2||j===5)) || (i===2 && j===8)) continue
      const w=xs[i]-xs[i-1]-18, d=zs[j]-zs[j-1]-18
      const hitsBuilding=world.buildings.some(b=>b.name&&Math.abs(b.x-x)<w/2+Math.max(b.w,b.d)/2+3&&Math.abs(b.z-z)<d/2+Math.max(b.w,b.d)/2+3)
      if(hitsBuilding)continue
      const crop=(i===5 && j===7)?'corn':rng.pick(['corn','corn','wheat','pasture','tilled'])
      world.fields.push({x,z,w,d,crop,seed:hash(world.seed+':'+i+','+j)})
      if(crop==='pasture') for(let b=0;b<6;b++)prop('bale',x+(rng()-.5)*w,z+(rng()-.5)*d,rng()*Math.PI)
      for(let b=0;b<6;b++){
        if(rng()<.56) tree(x+(rng()-.5)*w,z+d/2+1.8,rng.range(4,9))
      }
    }
  }
  for(let k=0;k<165;k++){
    const t=k/165*Math.PI*2,r=550+rng()*40
    const x=Math.sin(t)*r,z=Math.cos(t)*r
    if(Math.max(Math.abs(x),Math.abs(z))>490) tree(x,z,rng.range(8,17))
  }
  for(const [x,z] of [[-22,94],[31,-97],[64,-38],[-135,-88],[-128,129],[26,46],[-276,-226],[-114,-193]]){
    for(let i=0;i<12;i++){
      const px=x+rng.range(-9,9),pz=z+rng.range(-9,9)
      if(!world.buildings.some(b=>distance(b,{x:px,z:pz})<14)) tree(px,pz,rng.range(5,11))
    }
  }
  ride('pickup',-15.5,-4.08,-S,'#b43b25',true)
  ride('wagon',-40,-4.08,-S,'#536844')
  ride('sedan',6.6,-4.03,-S,'#e4bf81')
  ride('van',-25,4.05,S,'#cebe98')
  ride('compact',31,-4.06,-S,'#5287a3')
  ride('pickup',47.5,11.5,-S,'#8f382d')
  ride('tractor',-12.4,272,1.2,'#bf3424',true)
  ride('combine',30,277,2.5,'#d19828',true)
  ride('tractor',-73,-12,-S,'#3f864f')
  ride('wagon',-37,9,1,'#627947')
  ride('horse',-12,267,2,'#935437',true)
  ride('cow',-32,272,1,'#e8dfcb',true)
  for(let i=0;i<10;i++)ride(i%3?'cow':'horse',-54+rng.range(-19,14),rng.range(236,269),rng()*6,
    rng.pick(['#e7dec3','#925939','#b77140']),true)
  for(const [type,n,x,z] of [['sheep',5,-60,246],['goat',2,-46,243],['pig',3,-38,262]])for(let i=0;i<n;i++)
    ride(type,x+rng.range(-5,5),z+rng.range(-5,5),rng()*6,'#d8cfbc',true)
  placeWorkshop(world)
  return world
}
