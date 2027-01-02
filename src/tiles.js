import {fieldPaint} from './farm.js'
import {fitMesh} from './elevation.js'
import {PlaneGeometry} from 'three'
import {yardObjects} from './streetscape.js'
import {StreetObjects} from './street-objects.js'
import {Batch,surface,K} from './mesh.js'
import {drawBuilding} from './buildings.js'
import {drawAirfield} from './airfield.js'
import {Ramp} from './ramp.js'
import {drawProp} from './props.js'
import {intersection,parking,roadStrip} from './roads.js'
import {drawBay} from './bays.js'
import {painter} from './wild.js'
import {groundColor} from './vegetation.js'
import {bounds,clamp,distance,project,random,TAU} from './math.js'

const tileSize=world=>world.osm?34:46
function bucketize(world){
  const tiles=new Map(),size=tileSize(world)
  function add(type,p,at=p,r=0){
    const i=Math.floor((at.x+size/2)/size),j=Math.floor((at.z+size/2)/size)
    const id=i+','+j
    if(!tiles.has(id))tiles.set(id,{x:i*size,z:j*size,id,items:[],versions:new Map(),extra:0})
    const tile=tiles.get(id)
    tile.items.push({p,type})
    tile.extra=Math.max(tile.extra,r)
    return tile
  }
  for(const b of world.buildings)add('block',b,b,Math.max(b.z1-b.z0,b.x1-b.x0)*.5)
  for(const p of world.props){
    if(p.verge||p.type==='flag'&&p.detailed)continue
    const tile=add('prop',p,p,p.reach||0)
    // Hero monuments stay resident at far LOD across the district so the Mall
    // sightline (Lincoln steps -> Reflecting Pool -> Washington Monument) holds.
    if(['hero','lincoln','obelisk','whitehouse','pool','distancesign'].includes(p.type))tile.hero=true
    if(p.type==='lincoln')tile.lincoln=true
  }
  for(const l of world.lots)add('lot',l,bounds(l.points))
  for(const f of world.airfield||[]){
    const mid=f.points[f.points.length>>1],len=f.points.reduce((s,p,i)=>i?s+Math.hypot(p.x-f.points[i-1].x,p.z-f.points[i-1].z):0,0)
    add('airfield',f,mid,len/2)
  }
  for(const ring of world.aprons||[]){
    const q=bounds(ring)
    add('airfield',{apron:ring},{x:(q.x0+q.x1)/2,z:(q.z0+q.z1)/2},Math.hypot(q.x1-q.x0,q.z1-q.z0)/2)
  }
  for(const b of world.bays||[])add('bay',b)
  for(const r of world.segments)add('road',r,r,r.len*.5)
  for(const n of world.junctions)add('junction',n)
  return [...tiles.values()]
}

export class District {
  constructor(world,scene,book,material){
    this.tiles=bucketize(world)
    this.objects=new StreetObjects(scene,material,world)
    this.ramp=new Ramp(world,scene,material?.uniforms)
    this.scene=scene
    this.book=book
    this.world=world
    this.material=material
    this.active=[]
    this.tick=0
    this.resident=0
  }
  build(tile,lod){
    const {world,book}=this
    const batch=new Batch()
    if(!lod){
      batch.world=world
      batch.details=tile.details=[]
    }
    if(world.field&&lod<2)batch.step=3
    for(const {type,p} of tile.items){
      const start=batch.pos.length,glows=batch.glows.length
      batch.conform=type==='road'&&(p.graded||world.relief)||(type==='lot'||type==='bay')&&!!world.field||type==='airfield'&&!!world.relief
      if(type==='prop'){
        if(lod>1 && !['tree','tower','silo','pole','windmill','sign','exit','pylon','train','crossinggate','crosspanel','bufferstop','hero','lincoln','obelisk','whitehouse','pool','distancesign','statue','portal','tunnel','workshop','foundry','footway','metroEntry','subwayEntry','plaza','redsteps','ballmast','bronze'].includes(p.type))continue
        if(lod>0 && ['bike','bin','mail','mailbox','board','hydrant','produce','bench','vent','access'].includes(p.type))continue
        drawProp(batch,p,book,lod)
      }
      if(type==='block'){
        drawBuilding(batch,p,book,world,lod)
        if(!lod&&p.plan)yardObjects(world,batch.details,p)
      }
      if(type==='lot')parking(batch,p)
      if(type==='airfield')drawAirfield(batch,p,world,lod)
      if(type==='bay'){
        if(lod)continue
        drawBay(batch.at(p.x,0,p.z,p.yaw),p,book)
      }
      if(type==='road')roadStrip(batch,p,world,lod)
      if(type==='junction')intersection(batch,p,book,world,lod)
      fitMesh(batch,world,start,glows,type,p)
      // Keep the paint clear of paving that was cut in other places.
      if((type==='junction'||type==='bay')&&world.field)for(let i=start+1;i<batch.pos.length;i+=3)batch.pos[i]+=.03
    }
    if(!batch.indices.length)return null
    const obj=batch.mesh(this.material)
    obj.userData.count=batch.pos.length/3
    this.resident+=obj.userData.count
    return obj
  }
  update(point,range,high,flush=false){
    const frame=++this.tick,targets=[]
    this.active.length=0
    for(const t of this.tiles){
      const depth=distance(point,t)
      const distanceToTile=depth-t.extra
      if(!t.hero&&distanceToTile>range+38){
        if(t.mesh)this.scene.remove(t.mesh)
        t.mesh=null;t.lod=null
        continue
      }
      const near=high?56:39,mid=high?116:77
      let lod=depth<near+(t.lod===0?7:0)?0:depth<mid+(t.lod===1?10:0)?1:2
      if(t.extra>22 && distanceToTile<near)lod=Math.min(lod,1)
      // The packed Memorial model is the hero of the district: keep it at full
      // detail across the Reflecting Pool approaches, prism only beyond 340 m.
      if(t.lincoln)lod=depth<170?0:depth<340?1:2
      t.frame=frame
      targets.push({t,depth,lod})
    }
    targets.sort((a,b)=>a.depth-b.depth)
    let used=0
    for(const {t,depth,lod} of targets){
      if(lod!==t.lod){
        if(!t.versions.has(lod) && (flush || used<2 || depth<32 || t.hero)){
          t.versions.set(lod,this.build(t,lod))
          used++
        }
        if(t.versions.has(lod)){
          if(t.mesh)this.scene.remove(t.mesh)
          t.mesh=t.versions.get(lod)
          if(t.mesh)this.scene.add(t.mesh)
          t.lod=lod
        }
      }
      if(t.mesh && depth<112)this.active.push(t.mesh.userData)
    }
    if(this.resident>1300000 || frame%30===0){
      for(const t of this.tiles){
        if(frame-t.frame<22 && this.resident<1300000)continue
        for(const [n,o] of t.versions){
          if(o && o!==t.mesh){
            this.resident-=o.userData.count
            o.geometry.dispose();t.versions.delete(n)
            if(!n)t.details=null
          }
        }
      }
    }
    this.ramp.update(point,range)
    this.objects.update(point,targets.flatMap(({t})=>t.lod===0?t.details:[]))
    return used===0
  }
  // Things that arrive after the streets are up, such as cameras from a map service.
  // Without this they would be in the world but never in the picture.
  add(props){
    const size=tileSize(this.world),late=new Set(props)
    for(const p of props){
      const i=Math.floor((p.x+size/2)/size),j=Math.floor((p.z+size/2)/size),id=i+','+j
      let tile=this.tiles.find(t=>t.id===id)
      if(!tile)this.tiles.push(tile={x:i*size,z:j*size,id,items:[],versions:new Map(),extra:0})
      tile.items.push({p,type:'prop'})
    }
    this.refresh((type,p)=>late.has(p))
  }
  refresh(test){
    for(const t of this.tiles){
      if(!t.items.some(i=>test(i.type,i.p)))continue
      if(t.mesh)this.scene.remove(t.mesh)
      for(const o of t.versions.values())if(o){this.resident-=o.userData.count;o.geometry.dispose()}
      t.versions.clear();t.mesh=null;t.lod=null
    }
  }
  dispose(){
    this.objects.dispose()
    this.ramp.dispose()
    for(const t of this.tiles){
      if(t.mesh)this.scene.remove(t.mesh)
      for(const obj of t.versions.values())obj?.geometry.dispose()
    }
  }
}

function soil(world){
  const paint=painter(world),field=fieldPaint(world)
  return field?(x,z,y,up)=>field(x,z)||paint(x,z,y,up):paint
}
export function ground(world,mat){
  const b=new Batch(),f=b.at()
  const {x0,x1,z0,z1}=world.limit
  f.flat((x0+x1)/2,-.019,(z0+z1)/2,x1-x0+1200,z1-z0+1200,surface(groundColor(world),K.grass,-99))
  for(const field of world.fields){
    const {x,z,w,d,crop}=field
    const color={wheat:'#c4a251',corn:'#737d31',pasture:'#91a357',tilled:'#825639'}[crop]
    f.flat(x,.002,z,w,d,surface(color,K.grain,crop==='pasture'?0:1))
  }
  if(!world.osm){
    const r=random(world.seed)
    for(let i=0;i<96;i++){
      const a=i*TAU/96
      f.ball(751*Math.cos(a),-38,751*Math.sin(a),167,r.range(64,112),136,'#586540',9,5,false)
    }
  }
  const obj=b.mesh(mat)
  if(world.relief){
    const {field}=world,[span,segs]=field?[960,320]:world.waters?.ground||(world.water?.dem?[720,360]:[960,80]),plane=new PlaneGeometry(span,span,segs,segs)
    plane.rotateX(-Math.PI/2)
    const p=plane.attributes.position,color=obj.geometry.attributes.pigment
    obj.userData.follow=focus=>{
      const x=Math.round(focus.x/96)*96,z=Math.round(focus.z/96)*96
      if(obj.userData.centered&&obj.position.x===x&&obj.position.z===z)return
      obj.userData.centered=true
      obj.position.set(x,0,z)
      for(let i=0;i<p.count;i++){
        const wx=x+p.getX(i),wz=z+p.getZ(i)
        let y=world.relief(wx,wz)-.058
        // Surveyed ground already meets its streets. Keep it just below the paving.
        if(field){p.setY(i,y-field.under(wx,wz));continue}
        // The ground meets the road: near a street that is not a real deck,
        // blend terrain to the road's own height (cut/fill shoulders), so
        // roads sit in the landscape instead of floating over dips as fake
        // overpasses. Graded bridge decks keep the terrain below them.
        let nearRoad=null,nearD=Infinity
        for(const seg of world.streets.near({x:wx,z:wz},22)){
          if(seg.graded)continue
          const hit=project({x:wx,z:wz},seg.a,seg.b)
          if(hit.d<nearD){nearD=hit.d;nearRoad={hit,seg}}
        }
        if(nearRoad){
          const band=nearRoad.seg.width/2+2.5
          if(nearD<band+7){
            const t=clamp((nearD-band)/7),w=1-t*t*(3-2*t)
            const roadY=world.relief(nearRoad.hit.x,nearRoad.hit.z)-.058
            y+=(roadY-y)*w
          }
        }
        p.setY(i,y)
      }
      p.needsUpdate=true
      plane.computeVertexNormals()
      const tint=field?soil(world):world.water?.tint||soil(world)
      if(tint){
        const n=plane.attributes.normal,c=plane.attributes.pigment
        for(let i=0;i<p.count;i++)c.array.set(tint(x+p.getX(i),z+p.getZ(i),p.getY(i),n.getY(i)),i*4)
        c.needsUpdate=true
      }
    }
    const colors=new Uint8Array(p.count*4)
    for(let i=0;i<p.count;i++)colors.set(color.array.subarray(0,4),i*4)
    plane.setAttribute('pigment',new color.constructor(colors,4,true))
    plane.setAttribute('parameter',new color.constructor(new Float32Array(p.count).fill(-99),1))
    obj.geometry.dispose();obj.geometry=plane
  }
  obj.frustumCulled=false
  return obj
}
