import {hung} from './bridge-kits.js'
import {bayDeck} from './sarasota-bridges.js'
import {K,metal,surface} from './mesh.js'
import {forward,project,random} from './math.js'
import {stopSign} from './world.js'
import {unlocked} from './community.js'
import {models} from './models.js'
import {bridgeWalk,crossSection,sidewalkWidth} from './lanes.js'
import {railed,railLine,railSpans} from './clearance.js'
import {deck} from './elevation.js'
import {crossings,mouth,paint,reach,slivers,taken,walks} from './curbs.js'

const asphalt=surface('#403f46',K.road), cream=surface('#efebd7',K.line)
const yellow=surface('#e8ad44',K.line), iron=metal('#343c3c')
const concrete=surface('#a69f92',K.stone)
const half=Math.PI/2

export function roadStrip(batch,r,world,lod){
  const w=r.width,hw=w/2
  const f=batch.at(r.a.x,0,r.a.z,r.yaw)
  const pad=r.len<1?.09:.35,[over,past]=reach(r)
  f.flat(0,.026,(r.len+(past-over)*hw)/2,w,r.len+Math.max(pad,(over+past)*hw),r.gravel?surface("#b99b76",32):asphalt)
  if(r.bay)return bayDeck(f,r,world,lod)
  if(r.kind==='motorway'||r.kind==='ramp'||r.bridge){
    freeway(f,r,lod,world)
    return
  }
  // A raised street stands on a bank of earth, never on air.
  if(r.graded){
    const wide=w+(r.sidewalk?sidewalkWidth(world,r)*2:1.2)
    const deep=Math.max(...r.rise)+.6
    f.box(0,-deep/2-.16,r.len/2,wide,deep,r.len,'#8d8a78')
    for(const side of [-1,1])guardrail(f,r,side,world)
  }
  for(const s of [-1,1]){
    const curb=r.sidewalk,sw=sidewalkWidth(world,r)
    if(!curb){
      f.flat(s*(hw+.5),.009,r.len/2,1.25,r.len,surface('#907554',K.dirt))
      if(!r.gravel&&w>5.1)for(const [a,b] of paint(world,r,s*(hw-.21)))f.flat(s*(hw-.21),.034,(a+b)/2,.102,b-a,cream)
    }
    for(const [a,b] of curb?walks(world,r,s):[[0,r.len]]){
      const z=(a+b)/2,length=b-a
      if(lod===0&&length>1.2&&w>=5){
        const edge=s*(hw-.19)
        const snow=surface('#ebeef3',31,1)
        // Curbside berm with a raised ridge and a tapered road edge.
        const ridge=(u,h,v,k)=>{
          f.face([[edge+s*u,.032,a],[edge+s*u,.032,b],[edge+s*v,.032,b],[edge+s*v,.032,a]],snow,
            [[0,h],[1,h],[1,k],[0,k]])
        }
        ridge(-.52,0,.02,1.12)
        ridge(.02,1.12,.39,.65)
        ridge(.39,.65,.54,0)
      }
      if(!curb)continue
      f.box(s*(hw+sw/2),.063,z,sw,.121,length,concrete,true)
      // Around the outside of a bend the curb is a little shorter than the sidewalk behind it.
      const c0=Math.max(a,-over*hw),c1=Math.min(b,r.len+past*hw)
      f.box(s*(hw+.086),.0834,(c0+c1)/2,.175,.15,c1-c0,surface('#d9d2bf',K.stone),true)
      if(!lod) {
        for(let n=.08;n<length;n+=2.08){
          f.flat(s*(hw+sw/2),.129,a+n,sw-.35,.018,'#675c4f')
          f.flat(s*(hw+.092),.163,a+n,.176,.021,'#877e70')
        }
        for(let n=4;n<length-1;n+=23.5){
          f.flat(s*(hw-.22),.036,a+n,.362,.784,iron)
          for(let j=0;j<8;j++)f.flat(s*(hw-.22),.042,a+n-.29+.084*j,.274,.05,'#171817')
        }
      }
    }
  }
  if(r.gravel)return
  const {lanes,parking}=crossSection(r)
  for(const [left,right] of paint(world,r)){
    const span=right-left
    if(w>=7.7&&!r.oneway){
      for(const s of [-1,1])f.flat(s*.109,.036,(left+right)/2,.097,span,yellow)
    }else if(w>5.8&&lanes>1){
      for(let n=left;n<right-2;n+=6.25) f.flat(0,.035,n+1.175,.104,2.35,r.oneway?cream:yellow)
    }
    if(lanes===4){
      for(let n=left;n<right-2.8;n+=10)for(const s of [-1,1])f.flat(s*w/4,.044,n+1.4,.12,2.8,cream)
    }
    if(!lod && parking){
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
}

export function signal(f,side,axis,phase,near){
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
  head.tube([0,0,.176],[0,0,.21],.124,surface('#ffb020',K.amber,axis*10+phase),10)
  if(near)head.box(0,.128,.238,.262,.033,.127,iron)
}

const pairOf=named=>[...new Set(named.map(e=>e.seg.name))].sort().join('|')
// A street-name sign goes where one street actually crosses or tees into another (not where a road just
// changes name), and only once per crossing even when a divided road splits it into several nodes.
export function nameSign(world,node,named){
  const names=new Set(named.map(e=>e.seg.name))
  if(names.size<2||world.open?.(node))return false
  const through=[...names].some(n=>named.filter(e=>e.seg.name===n).length>1)
  if(!through)return false
  const local=named.every(e=>/^(minor|residential|living_street|unclassified)$/.test(e.seg.kind||''))
  if(local&&named.length<4)return false
  const pair=pairOf(named)
  for(const s of world.streets.near(node,60))for(const other of [s.a,s.b]){
    if(other===node||other.links.length<3)continue
    if(Math.hypot(other.x-node.x,other.z-node.z)>60||other.id>=node.id)continue
    const on=other.links.filter(e=>e.seg.name&&!/^(service|ramp|motorway)$/.test(e.seg.kind||''))
    if(pairOf(on)===pair)return false
  }
  return true
}

// Crosswalks are downtown paint: signalised junctions, or dense blocks on an
// arterial. Everywhere else the stripes just become visual noise.
export function downtownCrossing(world,node){
  if(node.signal!==undefined)return true
  const arterial=node.links.some(e=>['primary','secondary','tertiary','trunk'].includes(e.seg.kind||''))
  if(!arterial)return false
  return [...(world.solids?.near(node,55)||[])].length>=12
}
export function intersection(batch,node,book,world,lod){
  if(node.links.length<3)return
  const f=batch.at(node.x,0,node.z)
  const town=world.osm||Math.max(Math.abs(node.x),Math.abs(node.z))<160
  if(!town)return
  // Flat patches, drawn in the far picture too.
  for(const points of slivers(world,node))batch.at().prism(points,.012,0,asphalt)
  if(lod===2)return
  const downtown=downtownCrossing(world,node)
  const rng=random(node.id)
  // Street-name blades ride on top of the stop sign where there is one, as in Florida; otherwise one post.
  const named=node.links.filter(e=>e.seg.name&&!/^(service|ramp|motorway)$/.test(e.seg.kind||''))
  const signed=!lod&&nameSign(world,node,named)
  const ok=e=>e.len>=node.radius+3.2&&e.seg.width>=4.9
  const carrier=signed?named.find(e=>ok(e)&&stopSign(world,node,e.seg)):null
  const poster=signed&&!carrier?named.filter(ok).reduce((a,b)=>!a||b.seg.width>a.seg.width?b:a,null):null
  for(const {x,z,yaw,seg,first} of downtown?crossings(world,node):[]){
    const p=batch.at(x,0,z,yaw),w=seg.width/2
    for(let i=-w+.44;i<w-.17;i+=.678)p.flat(i,.043,1.24,.394,2.08,cream)
    if(node.signal!==undefined||stopSign(world,node,first.seg))p.flat(w/2,.042,2.87,w-.24,.209,cream)
    if(!lod)p.flat(w+.545,.134,.984,.7,1.55,surface('#ce9552',K.stone))
  }
  const cross=seg=>node.links.find(e=>e.seg.name&&e.seg.name!==seg.name)?.seg.name
  for(const edge of node.links){
    const {seg,yaw}=edge
    if(edge.len<node.radius+3.2 || seg.width<4.9)continue
    const w=seg.width/2
    let p=f.at(0,0,0,yaw).at(0,0,node.radius)
    // At a skewed corner the usual spot for a post lies on the next street. Then it stands where this arm begins.
    if([-1,1].some(s=>taken(world,forward(node,yaw,node.radius+1.5,s*(w+.6)),seg))){
      const m=mouth(world,node,edge)
      if(!m)continue
      p=batch.at(m.x,0,m.z,m.yaw)
    }
    if(seg.sidewalk || node.signal!==undefined){
      if(!(seg.sidewalk&&downtown)&&(node.signal!==undefined||stopSign(world,node,seg)))p.flat(w/2,.042,2.87,w-.24,.209,cream)
      if(!lod){
        if(node.signal!==undefined){
          const axis=Math.abs(Math.sin(yaw))>.707?0:1
          signal(p.at(w,0,0),-1,axis,node.signal,!lod)
        }
      }
    }
    if(!lod && stopSign(world,node,seg)){
      const stop=p.at(w+.62,0,3.15),carry=edge===carrier
      if(unlocked('sculta-stop')){
        stop.model(models.stop)
        if(carry)stop.box(0,1.66,.03,.07,3.32,.07,metal('#9aa09d'))
      }else{
        stop.box(0,carry?1.66:1.08,0,.06,carry?3.32:2.16,.06,metal('#9aa09d'))
        book.stop(stop,0,2.08,.045,.76)
      }
      if(carry)blades(stop,book,seg.name,cross(seg))
    }
    if(!lod && !carrier && edge===poster){
      const post=p.at(-w-.54,0,rng.range(.4,1.195))
      post.cyl(0,1.64,0,.039,3.28,metal('#8d9491'),7)
      blades(post,book,seg.name,cross(seg))
    }
  }
}

function blades(post,book,name,other){
  for(const side of [-1,1]){
    const v=post.at(0,0,0,side*half)
    const crossing=post.at(0,0,0,side>0?0:Math.PI)
    v.box(0,2.843,0,1.84,.371,.062,'#144234')
    book.write(v,0,2.843,.041,1.799,.332,name,'#116042','#f3f4df','bold','',.51,true)
    if(other){
      crossing.box(0,3.236,0,1.85,.368,.061,'#144234')
      book.write(crossing,0,3.236,.042,1.79,.339,other,'#116042','#f3f4df','bold','',.51,true)
    }
  }
}

export function parking(batch,lot){
  const f=batch.at()
  f.prism(lot.points,.011,0,surface('#6b6968',K.road))
}

// Where a bridge stands on the ground: metres along the segment and height of the deck.
export function bridgeLegs(world,r){
  const legs=[],half=r.width/2
  if(r.famous||hung(world,{x:(r.a.x+r.b.x)/2,z:(r.a.z+r.b.z)/2}))return legs
  for(const [node,t] of [[r.a,1],[r.b,r.len-1]])
    if(!node.links.some(e=>e.seg!==r&&e.seg.bridge))legs.push({p:node,t,tall:node.rise||0})
  // Every 32 m along the bridge, counted from its nearer end.
  const [da,db]=r.reach||[0,0]
  if(r.graded)for(let d=32;d<Math.min(da,db)+r.len;d+=32)for(const t of new Set([d-da,r.len+db-d])){
    if(t<0||t>=r.len||Math.abs(Math.min(da+t,db+r.len-t)-d)>.01)continue
    const k=t/r.len,p={x:r.a.x+(r.b.x-r.a.x)*k,z:r.a.z+(r.b.z-r.a.z)*k}
    legs.push({p,t,tall:deck(r,k)})
  }
  // Legs reach the ground from any height, and never stand in a street below.
  return legs.filter(({p,tall})=>tall>=2.6&&![...world.streets.near(p,half+3)].some(s=>s!==r&&s.a!==p&&s.b!==p&&!s.bridge&&project(p,s.a,s.b).d<s.width/2+half*.6+1))
}
export function walkHeight(world,p){
  let floor=-.019
  for(const seg of world.streets.near(p,5)){
    const {a,yaw}=seg
    const dx=p.x-a.x,dz=p.z-a.z
    const t=dx*Math.sin(yaw)+dz*Math.cos(yaw)
    const d=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))-seg.width/2
    if(d<=0&&t>=0&&t<=seg.len)floor=.026
    const side=dx*Math.cos(yaw)-dz*Math.sin(yaw)>0?1:-1
    if(seg.bay&&t>=0&&t<=seg.len&&d>0&&d<bridgeWalk(seg,side))return .12
    if(d>0 && d<sidewalkWidth(world,seg) && walks(world,seg,side).some(([a,b])=>t>a&&t<b))return .124
  }
  return floor
}

// From end to end of the longest piece of sidewalk on one side. Both ends are the same spot where there is none.
export function sidewalkPath(world,seg,side){
  const offset=side*(seg.width/2+(world.osm?1.12:1.96))
  const [a,b]=walks(world,seg,side).reduce((x,y)=>y[1]-y[0]>x[1]-x[0]?y:x,[0,0])
  const from=Math.max(a,0)+1.2,to=Math.max(from,Math.min(b,seg.len)-1.2)
  return [from,to].map(t=>forward(seg.a,seg.yaw,t,offset))
}

function guardrail(f,r,side,world){
  if(!railed(r,side)||r.famous===true&&side!==(r.oneway<0?-1:1))return
  const x=side*railLine(world,r)
  for(const [from,to] of railSpans(world,r,side)){
    const at=(from+to)/2,len=to-from
    if(r.bridge){
      f.box(x,.46,at,.41,.91,len+.08,concrete)
      f.box(x,.96,at,.29,.16,len+.08,'#cec7b6')
    }else{
      f.box(x,.73,at,.15,.27,len,metal('#959999'))
      for(let t=from+Math.min(1,len/2);t<to;t+=4)f.box(x,.36,t,.12,.71,.13,iron)
    }
  }
}
// One carriageway per mapped one-way line. Preserve lane paint across tile
// seams, and keep the outside shoulder open at ramp junctions.
function freeway(f,r,lod,world){
  const half=r.width/2,mid=r.len/2,sign=r.oneway<0?-1:1
  const {lanes,paved,lane,shift:inset}=crossSection(r)
  const shift=inset*sign
  for(const side of [-1,1]){
    const inside=r.oneway&&side===sign
    f.flat(shift+side*paved/2,.045,mid,.155,r.len,inside?yellow:cream)
    if(r.bridge||r.graded||!lod)guardrail(f,r,side,world)
  }
  for(let i=1;i<lanes;i++)for(let t=0;t<r.len;t+=12.2){
    const l=Math.min(3.05,r.len-t)
    f.flat(shift+i*lane-paved/2,.043,t+l/2,.147,l,!r.oneway&&i===lanes/2?yellow:cream)
  }
  if(r.bridge){
    f.box(0,-.38,mid,r.width,.79,r.len+.09,'#ada89d')
    for(let x=-half+1;x<half;x+=2.34)f.box(x,-.99,mid,.51,.62,r.len+.1,'#7e807c')
    for(const {t,tall} of bridgeLegs(world,r)){
      f.box(0,-1.57,t,r.width-.34,.7,1.43,'#b2aca0')
      for(const x of [-half*.58,half*.58])f.cyl(x,-(tall+1.6)/2-.8,t,.81,tall,concrete,8)
    }
  }else if(r.graded){
    const deep=Math.max(...r.rise)+.6
    f.box(0,-deep/2-.16,mid,r.width,deep,r.len,'#9e9989')
  }
}
