import {distance,forward,Grid,hash,polygonDistance} from './math.js'
import {K,metal,surface} from './mesh.js'
import {american} from './nation.js'

// Parking bays: white lines on every lot, and near each building the accessible
// ones, with a sign on a post and a striped aisle beside them to get out into.
export const BAY=2.75
const white='#e4e2da',blue='#1f63b5',reach=45

// `rows` holds the bays of a lot in the order they lie next to each other.
// Every bay looks away from the driving aisle, which is where its sign goes.
export function reserve(world,rows,free){
  const groups=new Map()
  for(const row of rows)row.forEach((bay,i)=>{
    Object.assign(bay,{row,i,last:!row[i+1]||distance(bay,row[i+1])>BAY+.2})
    let near=null,best=reach
    for(const b of world.solids.near(bay,reach)){
      if(!b.points||b.kind==null||b.kind===1||b.role==='house'||b.parked)continue
      const {d}=polygonDistance(bay,b.points)
      if(d<best){best=d;near=b}
    }
    if(!near)return
    bay.d=best
    if(!groups.has(near))groups.set(near,[])
    groups.get(near).push(bay)
  })
  const beside=(a,b)=>b&&!b.kind&&Math.abs(distance(a,b)-BAY)<.2?b:null
  const signs=[]
  for(const list of groups.values()){
    if(list.length<4)continue
    // One for every 25 bays, as in the federal rules.
    let need=Math.min(6,Math.ceil(list.length/25))
    list.sort((a,b)=>a.d-b.d)
    for(const bay of list){
      if(!need)break
      if(bay.kind)continue
      const {row,i}=bay,post=forward(bay,bay.yaw,2.62)
      if(!free(post))continue
      const side=[1,-1].find(s=>beside(bay,row[i+s]))
      if(!side)continue
      const aisle=row[i+side],other=need>1&&beside(aisle,row[i+2*side])
      bay.kind='access';aisle.kind='aisle';need--
      signs.push({...post,yaw:bay.yaw+Math.PI,type:'access',size:1,plain:!american(world)})
      const far=other&&forward(other,other.yaw,2.62)
      if(far&&free(far)){other.kind='access';need--;signs.push({...far,yaw:other.yaw+Math.PI,type:'access',size:1,plain:!american(world)})}
    }
  }
  return signs
}
// Cars stay off the striped aisles. Some of the accessible bays are in use.
export function clearBays(cars,rows){
  const kept=new Grid(12)
  for(const b of rows.flat())if(b.kind==='aisle'||b.kind==='access'&&hash(b.x+','+b.z)%100>=30)kept.add(b)
  return cars.filter(c=>![...kept.near(c,4)].some(b=>distance(b,c)<1.9))
}

function symbol(c,size,ground=blue){
  c.fillStyle=ground;c.fillRect(0,0,size,size)
  c.save();c.scale(size/100,size/100)
  c.fillStyle=c.strokeStyle='#fff';c.lineCap=c.lineJoin='round';c.lineWidth=7
  c.beginPath();c.arc(43,17,6.5,0,Math.PI*2);c.fill()
  c.beginPath();c.moveTo(43,31);c.lineTo(45,55);c.lineTo(64,55);c.lineTo(73,76);c.lineTo(81,73);c.stroke()
  c.lineWidth=5.5;c.beginPath();c.moveTo(44,41);c.lineTo(60,41);c.stroke()
  c.lineWidth=6.5;c.beginPath();c.arc(47,66,20,-Math.PI*.72,Math.PI*.2,true);c.stroke()
  c.restore()
}
// Painted on the ground. The bay looks along +z, and the driver reads the symbol on the way in.
export function drawBay(f,bay,book,wide=BAY){
  const access=bay.kind==='access',aisle=bay.kind==='aisle',tint=access||aisle?blue:white,half=wide/2
  f.flat(-half,.024,0,.1,4.9,tint)
  if(bay.last||access||aisle)f.flat(half,.024,0,.1,4.9,tint)
  if(aisle)for(let i=0;i<5;i++)f.at(0,0,-1.8+i*.9,.62).flat(0,.026,0,wide+.2,.13,blue)
  if(!access)return
  const uv=book.tile('access-ground',128,128,(c,w)=>{symbol(c,w);c.strokeStyle='#fff';c.lineWidth=4;c.strokeRect(4,4,w-8,w-8)})
  f.at(0,0,-.55,Math.PI).flat(0,.028,0,1.5,1.5,surface('#ffffff',K.sign,.12),uv)
}
export function accessSign(f,o,book){
  f.box(0,1.08,0,.055,2.16,.055,metal('#9aa09d'))
  const h=o.plain?.42:.62,y=2.1-h/2+.06
  f.box(0,y,.035,.44,h+.02,.02,metal('#c9cdca'))
  const uv=o.plain?book.tile('access-plain',128,128,(c,w)=>symbol(c,w)):book.tile('access-sign',128,184,(c,w,h)=>{
    c.fillStyle='#f6f6f1';c.fillRect(0,0,w,h)
    c.strokeStyle='#11683c';c.lineWidth=3;c.strokeRect(5,5,w-10,h-10)
    c.fillStyle='#11683c';c.textAlign='center';c.textBaseline='middle';c.font='bold 21px Arial, sans-serif'
    c.fillText('RESERVED',w/2,26,w-20);c.fillText('PARKING',w/2,50,w-20)
    c.save();c.translate(w/2-40,68);c.beginPath();c.rect(0,0,80,80);c.clip();symbol(c,80);c.restore()
    c.font='bold 13px Arial, sans-serif';c.fillText('VAN ACCESSIBLE',w/2,164,w-20)
  })
  f.panel(0,y,.048,.42,h,surface('#ffffff',K.sign,.5),uv)
}
