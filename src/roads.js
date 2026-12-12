import {K,metal,surface} from './mesh.js'
import {forward,random} from './math.js'

const asphalt=surface('#403f46',K.road), cream=surface('#efebd7',K.line)
const yellow=surface('#e8ad44',K.line), iron=metal('#343c3c')
const concrete=surface('#a69f92',K.stone)
const half=Math.PI/2

function edgeTrim(node,width) {
  if(node.links.length<3)return 0
  return Math.max(width/2,node.radius)
}

export function roadStrip(batch,r,world,lod){
  const w=r.width,hw=w/2
  const f=batch.at(r.a.x,0,r.a.z,r.yaw)
  const pad=r.len<1?.09:.35
  f.flat(0,.026,r.len/2,w,r.len+pad,r.gravel?surface("#b99b76",32):asphalt)
  const start=edgeTrim(r.a,w),end=edgeTrim(r.b,w),length=r.len-start-end
  if(length<.15)return
  const z=start+length/2
  const curb=r.sidewalk
  for(const s of [-1,1]){
    if(lod===0&&length>1.2&&w>=5){
      const edge=s*(hw-.19)
      const snow=surface('#ebeef3',31,1)
      // Curbside berm with a raised ridge and a tapered road edge.
      const a=z-length/2,b=z+length/2
      const ridge=(u,h,v,k)=>{
        f.face([[edge+s*u,.032,a],[edge+s*u,.032,b],[edge+s*v,.032,b],[edge+s*v,.032,a]],snow,
          [[0,h],[1,h],[1,k],[0,k]])
      }
      ridge(-.52,0,.02,1.12)
      ridge(.02,1.12,.39,.65)
      ridge(.39,.65,.54,0)
    }
    if(curb){
      const sw=world.osm?1.95:4.07
      f.box(s*(hw+sw/2),.063,z,sw,.121,length,concrete,true)
      f.box(s*(hw+.086),.0834,z,.175,.15,length,surface('#d9d2bf',K.stone),true)
      if(!lod) {
        for(let n=.08;n<length;n+=2.08){
          f.flat(s*(hw+sw/2),.129,start+n,sw-.35,.018,'#675c4f')
          f.flat(s*(hw+.092),.163,start+n,.176,.021,'#877e70')
        }
        for(let n=4;n<length-1;n+=23.5){
          f.flat(s*(hw-.22),.036,start+n,.362,.784,iron)
          for(let j=0;j<8;j++)f.flat(s*(hw-.22),.042,start+n-.29+.084*j,.274,.05,'#171817')
        }
      }
    }else{
      f.flat(s*(hw+.5),.009,r.len/2,1.25,r.len,surface('#907554',K.dirt))
      if(!r.gravel&&w>5.1)f.flat(s*(hw-.21),.034,z,.102,length,cream)
    }
  }
  if(r.gravel)return
  const left=start+(start?3.2:0),right=r.len-end-(end?3.2:0), span=right-left
  if(span<=0)return
  if(w>=7.7&&!r.oneway){
    for(const s of [-1,1])f.flat(s*.109,.036,(left+right)/2,.097,span,yellow)
  }else if(w>5.8){
    for(let n=left;n<right-2;n+=6.25) f.flat(0,.035,n+1.175,.104,2.35,r.oneway?cream:yellow)
  }
  if(!lod && w>8.8 && curb){
    for(let n=left+2.5;n<right-.8;n+=6.4)
      for(const s of [-1,1]){
        f.flat(s*(hw-1.06),.035,n,1.63,.086,cream)
        f.flat(s*(hw-1.84),.035,n,.085,.702,cream)
      }
  }
  if(!lod && w>=6.4){
    for(let i=left+6;i<right;i+=35){
      const x=w*.243
      f.cyl(x,.032,i,.343,.015,metal('#46403b'),20)
      f.cyl(x,.043,i,.301,.01,metal('#292722'),20)
      for(let j=0;j<8;j++)f.at(x,0,i,j*Math.PI/4).flat(.2,.052,0,.126,.03,metal('#847866'))
    }
  }
}

function signal(f,side,axis,phase,near){
  const pole=f.at(side*-.76,0,0)
  pole.cyl(0,1.88,0,.059,3.76,iron,8,.054)
  pole.cyl(0,.29,0,.139,.54,iron)
  pole.tube([0,3.37,0],[side*1.14,3.37,0],.055,iron)
  const head=f.at(side*.42,3.26,0)
  head.box(0,0,0,.433,1.12,.31,'#b88530')
  head.box(0,0,.146,.387,1.063,.057,iron)
  for(const [i,tag] of [K.red,K.green].entries()){
    const y=.326-i*.652
    head.tube([0,y,.176],[0,y,.21],.124,surface(i?'#52f7aa':'#ff3625',tag,axis*10+phase),10)
    if(near)head.box(0,y+.128,.238,.262,.033,.127,iron)
  }
  head.ball(0,0,.202,.108,.108,.038,'#774418',7,4)
}

export function intersection(batch,node,book,world,lod){
  if(node.links.length<3)return
  const f=batch.at(node.x,0,node.z)
  const town=world.osm||Math.max(Math.abs(node.x),Math.abs(node.z))<160
  if(!town || lod===2)return
  const signs=new Set()
  const rng=random(node.id)
  for(const edge of node.links){
    const {seg,yaw}=edge
    if(edge.len<node.radius+3.2 || seg.width<4.9)continue
    const p=f.at(0,0,0,yaw).at(0,0,node.radius)
    const w=seg.width/2
    if(seg.sidewalk || node.signal!==undefined){
      for(let x=-w+.44;x<w-.17;x+=.678)p.flat(x,.043,1.24,.394,2.08,cream)
      p.flat(w/2,.042,2.87,w-.24,.209,cream)
      if(!lod){
        p.flat(w+.545,.134,.984,.7,1.55,surface('#ce9552',K.stone))
        if(node.signal!==undefined){
          const axis=Math.abs(Math.sin(yaw))>.707?0:1
          signal(p.at(w,0,0),-1,axis,node.signal,!lod)
        }
      }
    }
    const major=Math.max(...node.links.map(e=>e.seg.width))
    if(!lod && node.signal===undefined && seg.width<major-1.5 && seg.kind!=='ramp' && seg.kind!=='motorway'){
      const stop=p.at(w+.62,0,3.15)
      stop.box(0,1.12,0,.06,2.24,.06,metal('#9aa09d'))
      for(const [bw,bh] of [[.74,.31],[.31,.74],[.62,.62]])stop.box(0,2.08,0,bw,bh,.04,'#b3141c')
      book.write(stop,0,2.08,.05,.58,.16,'STOP','#b3141c','#ffffff','bold','',.6,true)
    }
    if(!lod && seg.name && !signs.has(seg.name)){
      signs.add(seg.name)
      const post=p.at(-w-.54,0,rng.range(.4,1.195))
      post.cyl(0,1.64,0,.039,3.28,metal('#8d9491'),7)
      const other=node.links.find(e=>e.seg.name && e.seg.name!==seg.name)
      for(const side of [-1,1]){
        const v=post.at(0,0,0,side*half)
        const crossing=post.at(0,0,0,side>0?0:Math.PI)
        v.box(0,2.843,0,1.84,.371,.062,'#144234')
        book.write(v,0,2.843,.041,1.799,.332,seg.name,'#116042','#f3f4df','bold','',.51,true)
        if(other){
          crossing.box(0,3.236,0,1.85,.368,.061,'#144234')
          book.write(crossing,0,3.236,.042,1.79,.339,other.seg.name,'#116042','#f3f4df','bold','',.51,true)
        }
      }
    }
  }
}

export function parking(batch,lot){
  const f=batch.at()
  f.prism(lot.points,.011,0,surface('#6b6968',K.road))
}

export function walkHeight(world,p){
  let floor=-.019
  for(const seg of world.streets.near(p,5)){
    const {a,yaw}=seg
    const dx=p.x-a.x,dz=p.z-a.z
    const t=dx*Math.sin(yaw)+dz*Math.cos(yaw)
    if(t<0 || t>seg.len)continue
    const d=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))-seg.width/2
    if(d<=0)floor=.026
    if(seg.sidewalk && d>0 && d<(world.osm?1.95:4.07) && t>edgeTrim(seg.a,seg.width)
      && t<seg.len-edgeTrim(seg.b,seg.width))return .124
  }
  return floor
}

export function sidewalkPath(seg,side,osm=false){
  const offset=side*(seg.width/2+(osm?1.12:1.96))
  return [forward(seg.a,seg.yaw,seg.a.radius+2.2,offset),
    forward(seg.b,seg.yaw,-seg.b.radius-2.2,offset)]
}
