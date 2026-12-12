import {clamp,distance} from './math.js'

function routeLine(c,points,width,color){
  if(!points.length)return
  c.beginPath();c.moveTo(points[0].x,points[0].z)
  for(let i=1;i<points.length;i++)c.lineTo(points[i].x,points[i].z)
  c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
function dot(c,x,y,r,color,stroke='#151e25',line=1.8){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
  c.strokeStyle=stroke;c.lineWidth=line;c.stroke()
}
function label(c,text,x,y,color='#f5efe1',font='600 12px Arial'){
  c.font=font;c.textAlign='center';c.textBaseline='middle'
  c.fillStyle=color;c.strokeStyle='#131a1d';c.lineWidth=3.3
  c.strokeText(text,x,y);c.fillText(text,x,y)
}

const special={house:'H',shop:'W',cinema:'R',diner:'J',garage:'D',barn:'B'}
export class RoadMap {
  constructor(world){
    this.world=world
    const {x0,z0,x1,z1}=world.limit
    const scale=clamp(1870/Math.max(x1-x0,z1-z0),.49,3.7)
    this.sheet=document.createElement('canvas')
    this.sheet.width=Math.ceil((x1-x0)*scale)
    this.sheet.height=Math.ceil((z1-z0)*scale)
    this.area={x0,z0,w:x1-x0,h:z1-z0}
    const c=this.sheet.getContext('2d')
    c.scale(scale,scale);c.translate(-x0,-z0)
    c.fillStyle=world.osm?'#313a3c':'#344437'
    c.fillRect(x0,z0,x1-x0,z1-z0)
    for(const f of world.fields){
      c.fillStyle={pasture:'#4a5741',corn:'#556041',wheat:'#756538',tilled:'#584739'}[f.crop]
      c.fillRect(f.x-f.w/2,f.z-f.d/2,f.w,f.d)
    }
    if(!world.osm){
      c.fillStyle='#30393a';c.fillRect(-143,-114,303,271)
    }
    c.fillStyle='#212a2d'
    for(const b of world.buildings){
      c.beginPath();for(const p of b.points)c.lineTo(p.x,p.z);c.closePath();c.fill()
      c.lineWidth=.47;c.strokeStyle='#566060';c.stroke()
    }
    c.lineJoin='round';c.lineCap='round'
    for(const s of world.roads)routeLine(c,s.points,s.width+2.7,'#131a20')
    for(const s of world.roads)routeLine(c,s.points,s.width,s.width>=8?'#b1aa8c':'#737d80')
  }
  render(canvas,game,cam,mini){
    const size=canvas.clientWidth||120,height=canvas.clientHeight||size
    const ratio=Math.min(2,Math.max(1.4,window.devicePixelRatio))
    if(canvas.width!==Math.round(size*ratio)||canvas.height!==Math.round(height*ratio)){
      canvas.width=Math.round(size*ratio);canvas.height=Math.round(height*ratio)
    }
    const c=canvas.getContext('2d'),{area,world}=this
    const center=mini?game.focus:this.pan||{x:area.x0+area.w/2,z:area.z0+area.h/2}
    const angle=mini?cam.heading+Math.PI:0
    const k=mini?size/(game.drone?259:game.vehicle?192:139):Math.min(size/area.w,height/area.h)*.961*(this.zoom||1)
    const unit=1/k
    c.setTransform(ratio,0,0,ratio,0,0)
    c.fillStyle='#141c20';c.fillRect(0,0,size,height)
    c.translate(size/2,height/2);c.rotate(angle);c.scale(k,k);c.translate(-center.x,-center.z)
    c.drawImage(this.sheet,area.x0,area.z0,area.w,area.h)
    c.lineJoin='round';c.lineCap='round'
    if(!mini){
      this.scale=k
      this.point=(x,y)=>({x:(x-size/2)/k+center.x,z:(y-height/2)/k+center.z})
      const used=[]
      for(const s of world.segments){
        if(!s.name||s.len*k<Math.max(69,s.name.length*5.9))continue
        if(used.some(p=>distance(p,s)*k<56 || (p.name===s.name&&distance(p,s)*k<218))) continue
        used.push(s)
        c.save();c.translate(s.x,s.z);c.scale(unit,unit)
        const a=Math.PI/2-s.yaw
        c.rotate(Math.cos(a)<0?a+Math.PI:a)
        label(c,s.name,0,0,'#d7dbce','500 11px Arial');c.restore()
      }
    }
    if(game.path.length){
      const route=game.autopilot?[game.focus,...game.path.slice(game.next)]:game.path
      routeLine(c,route,6*unit,'#362411');routeLine(c,route,3.16*unit,'#ffa82e')
      c.setLineDash([4*unit,4*unit])
      routeLine(c,[game.path.at(-1),game.target],2.6*unit,'#ffc158')
      c.setLineDash([])
    }
    function mark(p,r,color,text,caption){
      if(mini && distance(p,center)*k>size*.51)return
      c.save();c.translate(p.x,p.z);c.scale(unit,unit);c.rotate(-angle)
      dot(c,0,0,r,color)
      if(text)label(c,text,0,.36,'#ffffff','bold '+Math.round(r*1.31)+'px Arial')
      if(caption)label(c,caption,0,r+10)
      c.restore()
    }
    const tags=[]
    for(const place of world.places){
      const s=special[place.role]
      const primary=s && !tags.some(p=>distance(place,p)*k<(mini?15:84))
      if(primary)tags.push(place)
      if(primary||!mini) mark(place,primary?8.4:2.41,s?'#b76e29':'#ddd4b0',primary?s:'',
        primary&&!mini&&size>360?place.name:'')
    }
    for(const car of game.cars){
      if(car===game.vehicle)continue
      if(car.police)mark(car,6,'#ff5743','!')
      else if(car.id==='mazda' || car.id==='secret' || (!mini&&['tractor','combine','horse','pickup'].includes(car.type) && car.owned)){
        if(car.animal && car.id!=='park10')continue
        mark(car,6.7,'#43b8bf',car.type==='combine'?'C':car.type==='pickup'?'P':car.type==='horse'?'H':car.type==='tractor'?'T':car.id==='secret'?'I':'M')
      }
    }
    if(game.tornado)mark(game.tornado,8.5,'#be3724','!')
    if(game.target){
      const target=game.target
      if(mini && distance(center,target)*k>size*.411){
        const t=size*.402*unit/distance(center,target)
        mark({x:center.x+t*(target.x-center.x),z:center.z+t*(target.z-center.z)},6.7,'#ffae34')
      }else mark(target,8.8,'#ffb039','•')
    }
    if(game.drone)mark(game.body,5,'#9a88f8')
    c.save();c.translate(game.focus.x,game.focus.z);c.scale(unit,unit)
    c.rotate(Math.PI-(game.drone?cam.heading:game.body.yaw))
    c.beginPath();c.moveTo(0,-10);c.lineTo(7,7);c.lineTo(0,4);c.lineTo(-7,7);c.closePath()
    c.lineWidth=2;c.strokeStyle='#12191f';c.stroke();c.fillStyle='#fff';c.fill();c.restore()
    c.translate(center.x,center.z);c.scale(unit,unit)
    if(mini)c.translate(0,-size*.391)
    else c.translate(size*.431,-height*.414)
    c.rotate(-angle)
    label(c,'N',0,0,'#fff','bold 12px Arial')
  }
}
