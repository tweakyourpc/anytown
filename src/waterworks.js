// Living water from map data. Pure math over an OSM water snapshot (see
// water-sources.js) and optional USGS heights: levels, flow, falls, ice, mist.
// Material tags: 44 falling sheet, 45 whitewater, 46 foam fan, 50 surface
// (uv = velocity m/s, param = whitewater), 51 sea (uv = metres to shore, exposure), 52 spray. The shader (river.frag)
// cycles fixed palettes over these coordinates, as in Falls Park.
import {ShapeUtils,Vector2} from 'three'
import {Batch,K,surface} from './mesh.js'
import {mapPoint} from './geography.js'
import {clamp,distance,Grid,inside,random,TAU} from './math.js'

const G=9.81,CFS=.0283168
const colors={ocean:'#2a5662',river:'#2f6f78',stream:'#3b7d84',canal:'#2b5e6a',lake:'#22566c',pond:'#2a6767',reservoir:'#245973',
  basin:'#2c6470',fountain:'#3c9fb0',pool:'#45aebf',oxbow:'#2a6767',lagoon:'#25607a',ditch:'#466e62',drain:'#466e62'}
const lineWidth={river:18,canal:10,stream:3,brook:2,ditch:1.4,drain:1.4,tidal_channel:6,fairway:30}
const defaultDrop={waterfall:4,weir:1.1,dam:3,lock_gate:2}
// Spring snowmelt high, late summer low (northern rivers). Multiplies estimates only.
const season=[.6,.6,1.1,1.7,1.4,1.1,.9,.7,.7,.8,.8,.7]

// Regulated falls. 1950 Niagara Treaty: at least 100,000 cfs over the falls by
// day in the tourist season (Apr 1-Sep 15 8am-10pm, Sep 16-Oct 31 8am-8pm),
// 50,000 cfs otherwise. About nine tenths goes over the Horseshoe.
const niagara=(ms)=>{
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'numeric',day:'numeric',hour:'numeric',hourCycle:'h23'})
    .formatToParts(ms).map(p=>[p.type,+p.value]))
  const {month:m,day:d,hour:h}=parts
  const late=m===10||m===9&&d>15
  const tourist=m>=4&&m<=10&&h>=8&&h<(late?20:22)
  return (tourist?100000:50000)*CFS
}
const regulated={Q1373778:ms=>niagara(ms)*.9,Q1320475:ms=>niagara(ms)*.085,Q511247:ms=>niagara(ms)*.015}

// Monthly mean air temperature guess from latitude alone: US interior, milder towards the
// tropics, and by the sea nearer to the yearly mean.
export function climateTemp(lat,ms,coast=false){
  const day=(ms/86400000)%365.25,a=Math.abs(lat),south=clamp((38-a)/12)
  return Math.min(27,27-.45*a+7*south)-.35*a*(1-.35*south)*(coast?.5:1)*Math.cos(TAU*(day-16)/365.25)*Math.sign(lat||1)
}
export function airTemp(world,ms,conditions={},weather=''){
  const t=Number.isFinite(conditions.temp)?conditions.temp:Number.isFinite(world.temp)?world.temp:climateTemp(world.lat||40,ms)
  return /Snow|Ice/.test(weather)?Math.min(t,weather==='Snow cover'?-3:-6):t
}
export const chillOf=(world,ms,conditions,weather)=>clamp(-airTemp(world,ms,conditions,weather)/14)

export function clipRing(ring,b){
  let out=ring
  for(const [axis,v,keep] of [['x',b.x0,1],['x',b.x1,-1],['z',b.z0,1],['z',b.z1,-1]]){
    const input=out;out=[]
    for(let i=0;i<input.length;i++){
      const p=input[i],q=input[(i+1)%input.length]
      const pi=(p[axis]-v)*keep>=0,qi=(q[axis]-v)*keep>=0
      if(pi)out.push(p)
      if(pi!==qi){
        const t=(v-p[axis])/(q[axis]-p[axis])
        out.push({x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t})
      }
    }
    if(out.length<3)return []
  }
  return out
}
export const area=r=>Math.abs(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p.x*q.z-q.x*p.z},0)/2)
const len=pts=>pts.reduce((s,p,i)=>i?s+distance(pts[i-1],p):0,0)
export function resample(pts,step){
  const out=[{...pts[0],s:0}]
  let s=0
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],d=distance(a,b)
    for(let k=1;k<=Math.ceil(d/step);k++){
      const t=k/Math.ceil(d/step)
      out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,s:s+d*t})
    }
    s+=d
  }
  for(let i=0;i<out.length;i++){
    const a=out[Math.max(0,i-1)],b=out[Math.min(out.length-1,i+1)],l=Math.hypot(b.x-a.x,b.z-a.z)||1
    out[i].dx=(b.x-a.x)/l;out[i].dz=(b.z-a.z)/l
  }
  return out
}

// Heights from the snapshot grid, metres relative to the world origin.
function heights(world,t){
  if(!t)return null
  const {w,h}=t,v=new Float32Array(w*h)
  let filled=0
  for(let i=0;i<w*h;i++){v[i]=t.dm[i]==null?NaN:t.dm[i]/10;if(!Number.isNaN(v[i]))filled++}
  if(filled<w*h*.05)return null
  for(let pass=0;pass<400&&filled<w*h;pass++){
    const prev=v.slice()
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const k=j*w+i
      if(!Number.isNaN(prev[k]))continue
      let s=0,n=0
      for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const a=i+di,b=j+dj
        if(a>=0&&b>=0&&a<w&&b<h&&!Number.isNaN(prev[b*w+a])){s+=prev[b*w+a];n++}
      }
      if(n){v[k]=s/n;filled++}
    }
  }
  const nw=mapPoint(world,{lat:t.north,lon:t.west}),se=mapPoint(world,{lat:t.south,lon:t.east})
  const sx=(w-1)/(se.x-nw.x),sz=(h-1)/(se.z-nw.z)
  const raw=(x,z)=>{
    const u=clamp((x-nw.x)*sx,0,w-1.001),q=clamp((z-nw.z)*sz,0,h-1.001),i=Math.floor(u),j=Math.floor(q),fu=u-i,fq=q-j,k=j*w+i
    return (v[k]*(1-fu)+v[k+1]*fu)*(1-fq)+(v[k+w]*(1-fu)+v[k+w+1]*fu)*fq
  }
  const datum=raw(0,0),fn=(x,z)=>raw(x,z)-datum
  fn.datum=datum
  return fn
}

export function waterModel(world,snap){
  const pt=([lat,lon])=>mapPoint(world,{lat,lon})
  const L=world.limit,pad=60,clip={x0:L.x0-pad,x1:L.x1+pad,z0:L.z0-pad,z1:L.z1+pad}
  const dem=heights(world,snap.terrain)||world.field
  // Without a survey the water lies flat at the datum and the ground (seeded
  // hills, or level when walking) eases down to meet it.
  const hills=world.relief||(()=>0),base=()=>0
  // Tide: sea level at the opening moment, NOAA predictions in NAVD88 like the survey.
  const tideNow=snap.tide?.points?.length?interpolate(snap.tide.points,world.opening||Date.now()):0
  const tideHigh=snap.tide?.points?.length?Math.max(...snap.tide.points.map(p=>p[1])):1.5
  // Rock shelves: sandstone strata raised into slabs with channels between them.
  const shelves=(snap.features||[]).filter(f=>f.kind==='tidepools').map(f=>({...f,c:pt([f.lat,f.lon])}))
  const shelf=(x,z,g)=>{
    let add=0
    for(const s of shelves){
      const d=Math.hypot(x-s.c.x,z-s.c.z)
      if(d>s.radius||!dem||g>tideHigh-dem.datum+.6)continue
      const u=x*.82+z*.57,v=-x*.57+z*.82
      const slab=smoothstep(.42,.56,noise2(u/7,v/2.2))*.55+smoothstep(.5,.6,noise2(u/2.6,v/1.3))*.25+noise2(x*1.7,z*1.7)*.06
      add+=(slab-.3)*(s.strata||.35)/.35*.8*(1-smoothstep(s.radius*.75,s.radius,d))
    }
    return add
  }
  const surveyed=dem&&((x,z)=>{const g=dem(x,z);return g+(shelves.length?shelf(x,z,g):0)})
  const ground=surveyed||hills
  const demMin=dem&&((x,z)=>Math.min(surveyed(x,z),surveyed(x+2,z),surveyed(x-2,z),surveyed(x,z+2),surveyed(x,z-2)))
  // Water areas, clipped to the district.
  const areas=[]
  for(const a of snap.areas){
    const ring=clipRing(a.ring.map(pt),clip)
    if(ring.length<3||area(ring)<4)continue
    const holes=(a.holes||[]).map(h=>clipRing(h.map(pt),clip)).filter(h=>h.length>2)
    let level=0
    if(!dem){
      // A lake surface is flat: settle it at the lowest ground along its shore.
      level=Infinity
      for(const p of ring.filter((_,i)=>i%Math.ceil(ring.length/48)===0))level=Math.min(level,base(p.x,p.z))
      if(a.kind==='fountain'||a.kind==='pool')level+=.35
    }
    const b=ring.reduce((b,p)=>({x0:Math.min(b.x0,p.x),x1:Math.max(b.x1,p.x),z0:Math.min(b.z0,p.z),z1:Math.max(b.z1,p.z)}),{x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity})
    areas.push({...a,ring,holes,level,box:b,size:area(ring)})
  }
  // The sea: join coastline ways, clip to the district, close along the
  // district edge on the water side (right of the line's direction).
  const sea=(dem?-dem.datum:0)+tideNow,coastChains=[]
  for(const chain of joinChains((snap.coast||[]).map(c=>c.map(pt)))){
    const part=insideRun(chain,clip)
    if(!part||part.length<2)continue
    coastChains.push(part)
    const ring=closeAlongEdge(part,clip)
    if(ring)areas.push({kind:'ocean',name:'',ring,chain:part,holes:[],level:sea,fixed:true,size:area(ring),
      box:{x0:clip.x0,x1:clip.x1,z0:clip.z0,z1:clip.z1}})
  }
  const inArea=p=>areas.find(a=>p.x>=a.box.x0&&p.x<=a.box.x1&&p.z>=a.box.z0&&p.z<=a.box.z1&&inside(p,a.ring)&&!a.holes.some(h=>inside(p,h)))
  // Width across a channel: cast both ways to the shores of the area it runs in.
  function across(p,nx,nz){
    const a=inArea(p)
    if(!a)return null
    let total=0
    for(const sign of [1,-1]){
      let d=0
      while(d<400&&inArea({x:p.x+nx*sign*(d+2),z:p.z+nz*sign*(d+2)})===a)d+=2
      total+=d+1
    }
    return total
  }
  const month=new Date(world.opening||Date.now()).getUTCMonth()
  const flowOf=w=>Math.min(6000,(w/4.5)**2*season[month])
  // Waterways: stations every 3 m with level, direction, width, speed.
  const lines=[],stations=new Grid(24)
  for(const l of snap.lines){
    const pts=l.p.map(pt)
    if(pts.length<2||!pts.some(p=>p.x>clip.x0&&p.x<clip.x1&&p.z>clip.z0&&p.z<clip.z1))continue
    const st=resample(pts,3)
    let lowest=Infinity
    for(const s of st){
      s.inArea=!!inArea(s)
      const g=demMin?demMin(s.x,s.z):base(s.x,s.z)
      lowest=Math.min(lowest,g)                // water never runs uphill
      s.level=lowest
    }
    const measured=!['river','canal'].includes(l.kind)?[]:st.filter((_,i)=>i%5===2).map(s=>across(s,-s.dz,s.dx)).filter(Boolean).sort((a,b)=>a-b)
    const width=l.width||measured[measured.length>>1]||lineWidth[l.kind]||4
    const line={...l,st,width,flow:flowOf(width)*(l.intermittent?.3:1)}
    const n=.035
    for(let i=0;i<st.length;i++){
      const a=st[Math.max(0,i-4)],b=st[Math.min(st.length-1,i+4)]
      const slope=clamp((a.level-b.level)/Math.max(1,b.s-a.s),2e-4,.12)
      const depth=(line.flow*n/(width*Math.sqrt(slope)))**.6
      const s=st[i]
      s.speed=clamp(line.flow/(width*Math.max(.1,depth)),.03,7)
      s.white=clamp((s.speed/Math.sqrt(G*Math.max(.1,depth))-.55)/1.1)
      s.line=line
      stations.add(s,{x0:s.x-width/2,x1:s.x+width/2,z0:s.z-width/2,z1:s.z+width/2},width/2+40)
    }
    lines.push(line)
  }
  const nearest=(p,r=60)=>{
    let best=null,bd=r
    for(const s of stations.near(p,0)){const d=distance(p,s);if(d<bd){bd=d;best=s}}
    return best
  }
  const fixedAt=(x,z)=>areas.find(a=>a.fixed&&inside({x,z},a.ring))
  const levelAt=(x,z)=>{
    const o=fixedAt(x,z)
    if(o)return o.level
    if(demMin)return demMin(x,z)
    const a=inArea({x,z})
    if(a&&!['river','canal','stream'].includes(a.kind))return a.level
    return nearest({x,z},200)?.level??a?.level??base(x,z)
  }
  const velocityAt=(x,z)=>{
    if(fixedAt(x,z)){
      // Swell rolls toward the nearest shore and breaks as it shoals.
      let best=null
      for(const c of coastChains)for(let i=1;i<c.length;i++){
        const a=c[i-1],b=c[i],dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1))
        const px=a.x+dx*t,pz=a.z+dz*t,d=Math.hypot(px-x,pz-z)
        if(!best||d<best.d)best={d,ux:(px-x)/(d||1),uz:(pz-z)/(d||1)}
      }
      if(!best)return [0,0,0]
      return [best.ux*.9,best.uz*.9,clamp(1-best.d/70)*.95]
    }
    const s=nearest({x,z},120)
    return s?[s.dx*s.speed,s.dz*s.speed,s.white]:[0,0,0]
  }
  // Falls, weirs and dams: a crest line, a drop, a discharge.
  const falls=[]
  const autoFalls=[]
  if(dem)for(const l of lines)for(let i=0;i+4<l.st.length;i++){
    const a=l.st[i],b=l.st[i+4]
    if(a.level-b.level>Math.max(2.5,.15*l.width)&&!autoFalls.some(f=>distance(f,a)<60))autoFalls.push({x:a.x,z:a.z,line:l,i})
  }
  // Mapped crests first; a point repeating a fall (same Wikidata item or name) is skipped.
  const sources=snap.points.filter(p=>p.kind!=='fountain'&&p.kind!=='rapids').sort((a,b)=>(b.line?1:0)-(a.line?1:0))
  for(const p of sources){
    let crestPts=p.line?p.line.map(pt):null
    if(crestPts&&crestPts.length>3&&distance(crestPts[0],crestPts.at(-1))<.5)crestPts=dem?upperArc(crestPts.slice(0,-1),demMin):null
    const at=crestPts?crestPts[crestPts.length>>1]:p.line?pt(p.line[0]):pt(p.p)
    if(at.x<clip.x0||at.x>clip.x1||at.z<clip.z0||at.z>clip.z1)continue
    if(falls.some(f=>p.wikidata&&f.wikidata===p.wikidata||p.name&&f.name===p.name&&distance(f.mid,at)<400))continue
    falls.push(makeFall(p,crestPts,at))
  }
  // A sea well: a ring-shaped fall pouring inward, fed in surges by the swell.
  for(const w of snap.features||[])if(w.kind==='well'){
    const c=pt([w.lat,w.lon]),r=w.radius,N=Math.max(24,Math.round(TAU*r/.3))
    const crest=resample(Array.from({length:N+1},(_,i)=>({x:c.x+Math.cos(i*TAU/N)*r,z:c.z+Math.sin(i*TAU/N)*r})),.3)
    for(const p of crest){const l=Math.hypot(c.x-p.x,c.z-p.z)||1;p.nx=(c.x-p.x)/l;p.nz=(c.z-p.z)/l}
    const rim=dem?Array.from({length:12},(_,k)=>dem(c.x+Math.cos(k*TAU/12)*(r+3),c.z+Math.sin(k*TAU/12)*(r+3))).sort((a,b)=>a-b):[0]
    const top=rim[rim.length>>1]+.05
    const Q=w.flow||3,H=w.depth||4,q=Q/(TAU*r),v0=Math.sqrt(G*Math.cbrt(q*q/G)),T=Math.sqrt(2*H/G)
    falls.push({name:w.name||'',kind:'well',center:c,radius:r,crest,mid:crest[0],width:TAU*r,Q,H,top,toe:top-H,v0,T,
      throw:Math.min(v0*T,r*.8),impact:Math.hypot(v0,G*T),power:1000*G*Q*H,mist:.3,period:w.period||11,source:'site notes'})
  }
  // Survey drops count only well away from mapped falls (a ravine below a fall is not another fall).
  for(const a of autoFalls)if(a.line.flow>=.5&&!falls.some(f=>distance(f.mid,a)<150))falls.push(makeFall({kind:'waterfall',name:''},null,a))
  function makeFall(p,crestPts,at){
    let s=nearest(at,80)
    const facts=p.facts||{}
    // A mapped point is often a label near the fall: on a survey, move it to the
    // steepest drop along its waterway within 80 m.
    if(!crestPts&&dem&&s){
      const st=s.line.st
      let best=0
      for(let i=0;i+4<st.length;i++){
        if(distance(st[i],at)>80)continue
        const drop=st[i].level-st[i+4].level
        if(drop>best){best=drop;s=st[i+1]}
      }
      if(best>1)at={x:s.x,z:s.z}
    }
    let crest
    if(crestPts&&crestPts.length>1)crest=resample(crestPts,Math.max(1,len(crestPts)/400))
    else{
      const w=p.width||facts.width||s?.line.width||8,dx=s?-s.dz:1,dz=s?s.dx:0
      crest=resample([{x:at.x-dx*w/2,z:at.z-dz*w/2},{x:at.x+dx*w/2,z:at.z+dz*w/2}],Math.max(.6,w/60))
    }
    const width=len(crest)
    // Downstream normal: the side where the ground or the channel falls away.
    let vote=0
    if(!crestPts&&s)vote=Math.sign(crest[0].dz*s.dx-crest[0].dx*s.dz)||1
    else for(const c of crest){
      const nx=c.dz,nz=-c.dx
      if(dem)vote+=Math.sign(dem(c.x-nx*12,c.z-nz*12)-dem(c.x+nx*12,c.z+nz*12))
      else if(s)vote+=Math.sign(nx*s.dx+nz*s.dz)
    }
    const sign=vote<0?-1:1
    for(const c of crest){c.nx=c.dz*sign;c.nz=-c.dx*sign}
    const mid=crest[crest.length>>1]
    const Q=regulated[p.wikidata]?regulated[p.wikidata](world.opening||Date.now()):facts.discharge||s?.line.flow||flowOf(width)
    const told=p.height||facts.height||null
    let top,toe
    if(dem){
      top=Math.max(...crest.map(c=>demMin(c.x-c.nx*5,c.z-c.nz*5)))
      toe=Math.min(...crest.map(c=>demMin(c.x+c.nx*(8+(told||6)*.6),c.z+c.nz*(8+(told||6)*.6))))
      if(top-toe<.5)toe=top-(told||defaultDrop[p.kind]||3)
      // The survey's drop can run on down the slope below the pool: trust a tagged height.
      if(told&&top-toe>told*1.25)toe=top-told
    }else{
      top=(s?s.level:base(mid.x,mid.z))+.05
      toe=top-(told||defaultDrop[p.kind]||3)
    }
    const H=Math.max(.4,top-toe),q=Q/Math.max(1,width)
    const yc=Math.cbrt(q*q/G),v0=Math.max(s?.speed||0,Math.sqrt(G*yc))
    const T=Math.sqrt(2*H/G),power=1000*G*Q*H
    return {name:p.name||'',kind:p.kind,wikidata:p.wikidata,mapped:!!crestPts,crest,mid,width,Q,H,top,toe,
      v0,T,throw:v0*T,impact:Math.hypot(v0,G*T),thickness:q/Math.hypot(v0,G*T),power,
      mist:clamp(Math.log10(power/2e4)/4.6),
      source:regulated[p.wikidata]?'1950 Niagara Treaty schedule':facts.discharge?'Wikidata discharge':'estimated from channel width'}
  }
  // Fountains: a basin and jets.
  const fountains=snap.points.filter(p=>p.kind==='fountain').map(p=>pt(p.p))
    .concat(areas.filter(a=>a.kind==='fountain').map(a=>({x:a.box.x0/2+a.box.x1/2,z:a.box.z0/2+a.box.z1/2,r:Math.min(a.box.x1-a.box.x0,a.box.z1-a.box.z0)/2,basin:true})))
    .filter(f=>f.x>L.x0&&f.x<L.x1&&f.z>L.z0&&f.z<L.z1)
  for(const f of fountains)f.y=dem?dem(f.x,f.z):f.basin?inArea(f)?.level??0:0
  // Raster of water surface levels for terrain carving and the mirror.
  const cell=snap.terrain?1.5:3,x0=Math.floor(L.x0/cell)*cell,z0=Math.floor(L.z0/cell)*cell
  const W=Math.ceil((L.x1-x0)/cell)+1,Hh=Math.ceil((L.z1-z0)/cell)+1,mask=new Float32Array(W*Hh).fill(NaN)
  for(const a of areas){
    const edges=[a.ring,...a.holes]
    for(let j=Math.max(0,Math.floor((a.box.z0-z0)/cell));j<=Math.min(Hh-1,Math.ceil((a.box.z1-z0)/cell));j++){
      const z=z0+j*cell,xs=[]
      for(const r of edges)for(let i=0;i<r.length;i++){
        const p=r[i],q=r[(i+1)%r.length]
        if((p.z>z)!==(q.z>z))xs.push(p.x+(z-p.z)*(q.x-p.x)/(q.z-p.z))
      }
      xs.sort((a,b)=>a-b)
      for(let k=0;k+1<xs.length;k+=2)
        for(let i=Math.max(0,Math.ceil((xs[k]-x0)/cell));i<=Math.min(W-1,Math.floor((xs[k+1]-x0)/cell));i++)
          mask[j*W+i]=a.fixed?a.level:dem?demMin(x0+i*cell,z):a.kind==='river'||a.kind==='canal'?levelAt(x0+i*cell,z):a.level
    }
  }
  // Lidar flattens water, so on a survey the water spreads from each waterway
  // through flat ground at its level, even where OSM has no outline.
  const flood=new Uint8Array(W*Hh)
  let low=null
  if(dem&&!snap.quick&&lines.some(l=>l.kind==='river'||l.kind==='canal')){
    low=new Float32Array(W*Hh)
    for(let j=0;j<Hh;j++)for(let i=0;i<W;i++)low[j*W+i]=demMin(x0+i*cell,z0+j*cell)
  }
  if(low)for(const l of lines){
    if(l.kind!=='river'&&l.kind!=='canal')continue
    for(const s of l.st.filter((_,k)=>k%3===0)){
      const si=Math.round((s.x-x0)/cell),sj=Math.round((s.z-z0)/cell)
      if(si<0||sj<0||si>=W||sj>=Hh||!Number.isNaN(mask[sj*W+si]))continue
      const queue=[sj*W+si],seen=new Uint8Array(W*Hh)
      seen[sj*W+si]=1
      let count=0
      while(queue.length&&count++<90000){
        const k=queue.pop(),i=k%W,j=(k/W)|0,x=x0+i*cell,z=z0+j*cell,h=low[k]
        if(Math.abs(h-s.level)>.3||Math.hypot(x-s.x,z-s.z)>350)continue
        if(Number.isNaN(mask[k])){mask[k]=h;flood[k]=1}
        for(const q of [k+1,k-1,k+W,k-W])if(q>=0&&q<W*Hh&&!seen[q]&&Math.abs(low[q]-h)<.12){seen[q]=1;queue.push(q)}
      }
    }
  }
  for(const l of lines)for(const s of l.st){
    if(s.inArea)continue
    const r=l.width/2
    for(let j=Math.floor((s.z-r-z0)/cell);j<=Math.ceil((s.z+r-z0)/cell);j++)
      for(let i=Math.floor((s.x-r-x0)/cell);i<=Math.ceil((s.x+r-x0)/cell);i++){
        if(i<0||j<0||i>=W||j>=Hh)continue
        if(Math.hypot(x0+i*cell-s.x,z0+j*cell-s.z)<=r+cell*.5&&Number.isNaN(mask[j*W+i]))mask[j*W+i]=s.level
      }
  }
  for(const f of fountains){
    const r=(f.r||2.6)+1
    for(let j=Math.floor((f.z-r-z0)/cell);j<=Math.ceil((f.z+r-z0)/cell);j++)for(let i=Math.floor((f.x-r-x0)/cell);i<=Math.ceil((f.x+r-x0)/cell);i++)
      if(i>=0&&j>=0&&i<W&&j<Hh&&Math.hypot(x0+i*cell-f.x,z0+j*cell-f.z)<=r&&Number.isNaN(mask[j*W+i]))mask[j*W+i]=f.y+.38
  }
  // Distance to the nearest water and its level, for easing banks (two-pass chamfer).
  let far=null,near=null
  if(!dem){
    far=new Float32Array(W*Hh).fill(1e9);near=new Float32Array(W*Hh)
    for(let k=0;k<W*Hh;k++)if(!Number.isNaN(mask[k])){far[k]=0;near[k]=mask[k]}
    const relax=(k,n,d)=>{if(far[n]+d<far[k]){far[k]=far[n]+d;near[k]=near[n]}}
    for(let j=0;j<Hh;j++)for(let i=0;i<W;i++){const k=j*W+i
      if(i)relax(k,k-1,cell);if(j)relax(k,k-W,cell);if(i&&j)relax(k,k-W-1,cell*1.414);if(j&&i<W-1)relax(k,k-W+1,cell*1.414)}
    for(let j=Hh-1;j>=0;j--)for(let i=W-1;i>=0;i--){const k=j*W+i
      if(i<W-1)relax(k,k+1,cell);if(j<Hh-1)relax(k,k+W,cell);if(i<W-1&&j<Hh-1)relax(k,k+W+1,cell*1.414);if(j<Hh-1&&i)relax(k,k+W-1,cell*1.414)}
  }
  for(const f of falls)if(f.kind==='well'){
    const r=f.radius+2.4,c=f.center
    for(let j=Math.floor((c.z-r-z0)/cell);j<=Math.ceil((c.z+r-z0)/cell);j++)for(let i=Math.floor((c.x-r-x0)/cell);i<=Math.ceil((c.x+r-x0)/cell);i++)
      if(i>=0&&j>=0&&i<W&&j<Hh&&Math.hypot(x0+i*cell-c.x,z0+j*cell-c.z)<=r)mask[j*W+i]=f.toe+.3
  }
  // Tide pools: fill every hollow on the shelf to its spill point (priority flood).
  const pools=[]
  for(const s of shelves){
    const c=.75,n=Math.ceil(2*s.radius/c),e=new Float32Array(n*n),lvl=new Float32Array(n*n).fill(Infinity)
    const ox=s.c.x-s.radius,oz=s.c.z-s.radius,heap=[]
    for(let j=0;j<n;j++)for(let i=0;i<n;i++)e[j*n+i]=surveyed(ox+i*c,oz+j*c)
    const push=(k,v)=>{heap.push([v,k]);let a=heap.length-1;while(a){const b=(a-1)>>1;if(heap[b][0]<=heap[a][0])break;[heap[a],heap[b]]=[heap[b],heap[a]];a=b}}
    const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let a=0;for(;;){const l=2*a+1,r=l+1;let m=a
      if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===a)break;[heap[a],heap[m]]=[heap[m],heap[a]];a=m}}return top}
    for(let k=0;k<n*n;k++){const i=k%n,j=(k/n)|0
      if(i===0||j===0||i===n-1||j===n-1||e[k]<=sea){lvl[k]=Math.max(e[k],sea);push(k,lvl[k])}}
    while(heap.length){
      const [v,k]=pop()
      if(v>lvl[k])continue
      const i=k%n,j=(k/n)|0
      for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const a=i+di,b=j+dj
        if(a<0||b<0||a>=n||b>=n)continue
        const q=b*n+a,w=Math.max(e[q],v)
        if(w<lvl[q]){lvl[q]=w;push(q,w)}
      }
    }
    for(let k=0;k<n*n;k++){
      const depth=lvl[k]-e[k]
      if(depth>.03&&lvl[k]>sea+.04&&lvl[k]<tideHigh-(dem?dem.datum:0))
        pools.push({x:ox+(k%n)*c,z:oz+((k/n)|0)*c,level:lvl[k],depth,size:c})
    }
  }
  for(const p of pools){
    const i=Math.round((p.x-x0)/cell),j=Math.round((p.z-z0)/cell)
    if(i>=0&&j>=0&&i<W&&j<Hh&&Number.isNaN(mask[j*W+i]))mask[j*W+i]=p.level
  }
  const maskAt=(x,z)=>{
    const i=Math.round((x-x0)/cell),j=Math.round((z-z0)/cell)
    return i<0||j<0||i>=W||j>=Hh?NaN:mask[j*W+i]
  }
  // Ground follows the survey and sinks a riverbed under every water surface.
  const relief=(x,z)=>{
    const m=maskAt(x,z)
    if(!dem){
      if(!Number.isNaN(m))return m-.7
      const i=Math.round((x-x0)/cell),j=Math.round((z-z0)/cell)
      if(i<0||j<0||i>=W||j>=Hh)return hills(x,z)
      const k=j*W+i,t=clamp(far[k]/45),e=t*t*(3-2*t)
      return near[k]*(1-e)+hills(x,z)*e
    }
    const g=ground(x,z)
    return Number.isNaN(m)?g:Math.min(g,m-(shelves.length?.25:.7))
  }
  // Ground colour guessed from height above the tide, slope and texture.
  const rock=snap.rock?hex(snap.rock):[122,106,85]
  const tint=dem&&((x,z,y,ny)=>{
    const above=y-sea,k=noise2(x*.31,z*.31),fine=noise2(x*1.9,z*1.9)
    let col,kind=K.stone
    if(ny<.72)col=mix(rock,[176,150,112],.35+.3*k)
    else if(above<tideHigh-tideNow+.3)col=k>.55&&above>.2?mix([62,92,48],[92,120,58],fine):mix(rock,[70,64,58],.45+.3*fine)
    else if(above<6&&ny>.95&&fine>.2)col=mix([190,172,136],[166,150,118],k),kind=K.dirt
    else col=mix([88,104,60],[110,118,70],k),kind=K.grass
    return [col[0],col[1],col[2],kind]
  })
  function levelNear(p,r=70){
    for(let d=0;d<=r;d+=5)for(let k=0;k<(d?12:1);k++){
      const m=maskAt(p.x+d*Math.cos(k*TAU/12),p.z+d*Math.sin(k*TAU/12))
      if(!Number.isNaN(m))return m+.03
    }
    return null
  }
  const floodRuns=[]
  for(let j=0;j<Hh;j++){
    let start=-1,lv=0
    for(let i=0;i<=W;i++){
      const k=j*W+i,on=i<W&&flood[k]
      if(on&&start>=0&&Math.abs(mask[k]-lv)>.1){floodRuns.push({x:x0+start*cell,x1:x0+(i-1)*cell,z:z0+j*cell,level:lv});start=-1}
      if(on&&start<0){start=i;lv=mask[k]}
      if(!on&&start>=0){floodRuns.push({x:x0+start*cell,x1:x0+(i-1)*cell,z:z0+j*cell,level:lv});start=-1}
    }
  }
  const flooded=(x,z)=>{const i=Math.round((x-x0)/cell),j=Math.round((z-z0)/cell);return i>=0&&j>=0&&i<W&&j<Hh&&flood[j*W+i]===1}
  return {dem,areas,lines,falls,fountains,pools,floodRuns,flooded,cell,levelAt,velocityAt,maskAt,relief,levelNear,ground,tint,sea,tideNow}
}

// A falls outline: its crest is the longest run of points on the high side.
function upperArc(ring,height){
  const h=ring.map(p=>height(p.x,p.z)),cut=(Math.max(...h)+Math.min(...h))/2,n=ring.length
  let best=[],run=[]
  for(let k=0;k<2*n;k++){
    if(h[k%n]>=cut){run.push(ring[k%n]);if(run.length>best.length&&run.length<=n)best=run.slice()}
    else run=[]
  }
  return best.length>1?best:null
}
function interpolate(pts,t){
  if(t<=pts[0][0])return pts[0][1]
  for(let i=1;i<pts.length;i++)if(t<=pts[i][0]){const [a,u]=pts[i-1],[b,v]=pts[i];return u+(v-u)*(t-a)/(b-a)}
  return pts.at(-1)[1]
}
const smoothstep=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*clamp(t)))
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))
function lattice(i,j){let h=Math.imul(i,374761393)+Math.imul(j,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296}
function noise2(x,z){
  const i=Math.floor(x),j=Math.floor(z);let u=x-i,v=z-j;u=u*u*(3-2*u);v=v*v*(3-2*v)
  const a=lattice(i,j),b=lattice(i+1,j),c=lattice(i,j+1),d=lattice(i+1,j+1)
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v
}
function joinChains(ways){
  const open=ways.map(w=>w.slice()),out=[],same=(a,b)=>Math.abs(a.x-b.x)<.01&&Math.abs(a.z-b.z)<.01
  while(open.length){
    let c=open.shift(),grew=true
    while(grew){
      grew=false
      for(let i=0;i<open.length;i++){
        if(same(c.at(-1),open[i][0])){c=c.concat(open[i].slice(1));open.splice(i,1);grew=true;break}
        if(same(open[i].at(-1),c[0])){c=open[i].concat(c.slice(1));open.splice(i,1);grew=true;break}
      }
    }
    out.push(c)
  }
  return out
}
const within=(p,b)=>p.x>=b.x0&&p.x<=b.x1&&p.z>=b.z0&&p.z<=b.z1
function edgeHit(a,b,box){
  let lo=0,hi=1
  const dx=b.x-a.x,dz=b.z-a.z
  for(const [p,q] of [[-dx,a.x-box.x0],[dx,box.x1-a.x],[-dz,a.z-box.z0],[dz,box.z1-a.z]]){
    if(p===0)continue
    const t=q/p
    if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t)
  }
  return [{x:a.x+dx*lo,z:a.z+dz*lo},{x:a.x+dx*hi,z:a.z+dz*hi}]
}
// The longest run of a chain inside the box, with exact entry and exit points.
function insideRun(c,box){
  let best=null,run=null
  for(let i=0;i<c.length;i++){
    const inn=within(c[i],box)
    if(inn&&!run){run=i?[edgeHit(c[i-1],c[i],box)[0]]:[];}
    if(inn)run.push(c[i])
    if(!inn&&run){run.push(edgeHit(c[i-1],c[i],box)[1]);if(!best||run.length>best.length)best=run;run=null}
  }
  if(run&&(!best||run.length>best.length))best=run
  return best
}
function closeAlongEdge(chain,b){
  const per=p=>{
    const w=b.x1-b.x0,h=b.z1-b.z0
    if(Math.abs(p.z-b.z0)<.5)return p.x-b.x0
    if(Math.abs(p.x-b.x1)<.5)return w+p.z-b.z0
    if(Math.abs(p.z-b.z1)<.5)return w+h+b.x1-p.x
    return 2*w+h+b.z1-p.z
  }
  const A=chain[0],B=chain.at(-1),total=2*(b.x1-b.x0+b.z1-b.z0)
  const corners=[{x:b.x0,z:b.z0},{x:b.x1,z:b.z0},{x:b.x1,z:b.z1},{x:b.x0,z:b.z1}].map(c=>({...c,t:per(c)}))
  const walk=dir=>{
    const ta=per(A),tb=per(B),pts=[]
    const ahead=t=>dir>0?((t-tb)%total+total)%total:((tb-t)%total+total)%total
    for(const c of [...corners].sort((p,q)=>ahead(p.t)-ahead(q.t)))if(ahead(c.t)>0&&ahead(c.t)<ahead(ta))pts.push(c)
    return chain.concat(pts)
  }
  const m=chain[chain.length>>1],n=chain[Math.min(chain.length-1,(chain.length>>1)+1)]
  const dx=n.x-m.x,dz=n.z-m.z,l=Math.hypot(dx,dz)||1
  const probe={x:(m.x+n.x)/2-dz/l*2,z:(m.z+n.z)/2+dx/l*2}
  for(const dir of [1,-1]){const ring=walk(dir);if(inside(probe,ring))return ring}
  return null
}
// Subdivide a triangle until no edge is longer than e.
function split(a,b,c,e,out){
  const ab=distance(a,b),bc=distance(b,c),ca=distance(c,a),m=Math.max(ab,bc,ca)
  if(m<=e||out.length>400000){out.push([a,b,c]);return}
  const mid=(p,q)=>({x:(p.x+q.x)/2,z:(p.z+q.z)/2})
  if(m===ab){const d=mid(a,b);split(a,d,c,e,out);split(d,b,c,e,out)}
  else if(m===bc){const d=mid(b,c);split(a,b,d,e,out);split(a,d,c,e,out)}
  else{const d=mid(c,a);split(a,b,d,e,out);split(d,b,c,e,out)}
}
const UP=[[0,1,0],[0,1,0],[0,1,0]]

export function waterGeometry(model,seed='water',beach=null){
  model=model.now?.()||model
  const water=new Batch(),solid=new Batch(),f=water.at(),g=solid.at(),r=random(seed)
  const {levelAt,velocityAt}=model
  const vertex=p=>{const v=velocityAt(p.x,p.z);return {y:levelAt(p.x,p.z)+.03,uv:[v[0],v[1]],white:v[2]}}
  const total=model.areas.reduce((s,a)=>s+a.size,0)
  const edge=model.edge||clamp(Math.sqrt(total)/140,1.6,7)
  for(const a of model.areas){
    const tris=[],contour=a.ring.map(p=>new Vector2(p.x,p.z)),holes=a.holes.map(h=>h.map(p=>new Vector2(p.x,p.z)))
    const all=[...a.ring,...a.holes.flat()]
    for(const [i,j,k] of ShapeUtils.triangulateShape(contour,holes))split(all[i],all[j],all[k],edge,tris)
    const ocean=a.kind==='ocean'&&beach
    const mat=c=>surface(colors[a.kind]||colors.lake,ocean?51:50,c)
    const sample=p=>{
      const {x,z}=p
      if(!a.at&&!ocean)return vertex(p)
      const y=(a.at?a.at(x,z):levelAt(x,z))+.03
      if(ocean)return {y,uv:beach(p),white:0}
      const q=a.kind==='river'?velocityAt(x,z):[.02,.01,0]
      return {y,uv:[q[0],q[1]],white:q[2]}
    }
    for(const t of tris){
      const v=t.map(sample)
      if(!a.at&&model.dem&&Math.max(...v.map(q=>q.y))-Math.min(...v.map(q=>q.y))>1.1)continue
      f.face(t.map((p,i)=>[p.x,v[i].y,p.z]),mat(Math.max(...v.map(q=>q.white))),v.map(q=>q.uv),UP)
    }
  }
  for(const l of model.lines){
    const m=surface(colors[l.kind]||colors.stream,50,0)
    for(let i=1;i<l.st.length;i++){
      const a=l.st[i-1],b=l.st[i]
      if(a.inArea&&b.inArea||model.flooded?.(a.x,a.z)&&model.flooded(b.x,b.z))continue
      if(model.dem&&a.level-b.level>1.1)continue
      const w=l.width/2,c=[[a,-1],[a,1],[b,1],[b,-1]].map(([s,k])=>[s.x-s.dz*w*k,s.level+.03,s.z+s.dx*w*k])
      m.p=Math.max(a.white,b.white)
      f.face(c,m,[a,a,b,b].map(s=>[s.dx*s.speed,s.dz*s.speed]),[[0,1,0],[0,1,0],[0,1,0],[0,1,0]])
    }
  }
  let seedN=0
  for(const fall of model.falls)sheet(fall,++seedN)
  function sheet(fall,seedValue){
    const {crest,top,toe,v0,T,H}=fall,J=10,resist=clamp(Math.log10(fall.Q+1)/3.6),well=fall.kind==='well'
    // Blue channel flags surge timing for the shader: c0 steady, 1e draining well.
    const tint=`#${Math.round(resist*255).toString(16).padStart(2,'0')}${Math.round(fall.mist*255).toString(16).padStart(2,'0')}${well?'1e':'c0'}`
    const m=surface(tint,44,seedValue)
    const at=(c,u)=>{
      const t=u*T,a=seedValue+c.s*2.4
      const out=v0*t+.04*Math.sin(a+u*5)*Math.min(H,8)
      return [c.x+c.nx*out+.05*Math.sin(a*2.1),top-G*t*t/2+.06*Math.sin(a*2.12)*(1-u),c.z+c.nz*out+.05*Math.cos(a*1.7)]
    }
    for(let i=1;i<crest.length;i++){
      const a=crest[i-1],b=crest[i]
      for(let j=0;j<J;j++){
        const u0=j/J,u1=(j+1)/J
        f.face([at(a,u0),at(a,u1),at(b,u1),at(b,u0)],m,[[a.s,u0*T],[a.s,u1*T],[b.s,u1*T],[b.s,u0*T]])
      }
      const lip=[[a.x-a.nx*1.2,top,a.z-a.nz*1.2],[b.x-b.nx*1.2,top,b.z-b.nz*1.2]]
      f.face([lip[0],lip[1],at(b,0),at(a,0)],m,[[a.s,-.26],[b.s,-.26],[b.s,0],[a.s,0]])
    }
    // Whitewater where the sheet lands, a foam fan, and spray scaled by power.
    const froth=surface('#d3e3dc',45,seedValue),fan=surface('#c0e0da',46,seedValue),spray=surface(tint,52,fall.mist)
    const reach=fall.throw,count=Math.min(900,fall.width*1.5)
    for(let i=0;i<count;i++){
      const c=crest[Math.floor(r()*crest.length)],size=r.range(.24,.83)*clamp(H/6,1,3.2),out=reach+r.range(-.3,.9)*clamp(H/8,1,4)
      f.ball(c.x+c.nx*out,toe+.04,c.z+c.nz*out,size,size*r.range(.23,.65),size*1.13,froth,7,4)
    }
    if(well){seaWell(fall,seedValue);return}
    const fanLen=clamp(4+H*.4,4,40),cloud=clamp(H*(.4+fall.mist*1.1),2,90)
    for(let i=1;i<crest.length;i++){
      const a=crest[i-1],b=crest[i],o=k=>[[a,k],[b,k]]
      const ring=(k,y)=>o(k).map(([c,k2])=>[c.x+c.nx*k2,y,c.z+c.nz*k2])
      const [p,q]=ring(reach+.5,toe+.035),[p2,q2]=ring(reach+.5+fanLen,toe+.035)
      f.face([p,q,q2,p2],fan,[[a.s/fall.width,0],[b.s/fall.width,0],[b.s/fall.width,1],[a.s/fall.width,1]])
      if(fall.mist<.05||i%2)continue
      for(const [k,lean] of [[reach+1.5,4],[reach+5+H*.15,9]]){
        const [p,q]=ring(k,toe),[p2,q2]=ring(k+lean,toe+cloud)
        f.face([p,q,q2,p2],spray,[[a.s,0],[b.s,0],[b.s,1],[a.s,1]])
      }
    }
    if(!model.dem){
      // No survey: give the drop a rock lip and a plunge basin.
      for(let i=0;i<crest.length;i+=Math.max(1,Math.floor(crest.length/40))){
        const c=crest[i]
        g.box(c.x-c.nx*.9,(top+toe)/2-.1,c.z-c.nz*.9,1.9,H+.2,1.9,surface('#7c6f66',K.stone))
      }
    }
  }
  function seaWell(fall,seedValue){
    const {center:c,radius:rad,top,toe}=fall,basalt=surface('#2f2c2b',K.stone),wet=surface('#45403c',K.stone),N=48
    const ring=(rad,y)=>Array.from({length:N},(_,i)=>[c.x+Math.cos(i*TAU/N)*rad,y,c.z+Math.sin(i*TAU/N)*rad])
    const lip=ring(rad,top),outer=ring(rad+2.7,top-.05),floor=ring(rad*.98,toe-.2)
    for(let i=0;i<N;i++){
      const j=(i+1)%N
      g.face([outer[i],outer[j],lip[j],lip[i]],i%3?basalt:wet)
      g.face([lip[i],lip[j],floor[j],floor[i]],wet)
    }
    // A churning pool at the bottom, turning around the hole.
    const swirl=surface('#2d6a72',50,.95)
    for(let i=0;i<N;i++){
      const j=(i+1)%N,p=ring(rad*.97,toe+.3)
      const t=k=>{const a=k*TAU/N;return [-Math.sin(a)*2.2,Math.cos(a)*2.2]}
      f.face([[c.x,toe+.3,c.z],p[j],p[i]],swirl,[[0,0],t(j),t(i)],UP)
    }
    const froth=surface('#d8e6e0',45,seedValue)
    for(let i=0;i<40;i++){const a=r()*TAU,d=r.range(.2,rad*.85),s=r.range(.3,.8);f.ball(c.x+Math.cos(a)*d,toe+.35,c.z+Math.sin(a)*d,s,s*.4,s,froth,7,4)}
    // The spout at the top of each surge (blue channel 40 in the shader).
    const jet=surface('#203040',44,seedValue+7),apex=2.6
    for(let k=0;k<10;k++){
      const ang=k*TAU/10+r()*.3,land=rad+r.range(.6,1.8),vy=Math.sqrt(2*G*(top-toe+apex)),Tt=(vy+Math.sqrt(2*G*apex))/G,vx=land/Tt
      const p=(t,side)=>{const h=vx*t;return [c.x+Math.cos(ang)*h-Math.sin(ang)*side,toe+.3+vy*t-G*t*t/2,c.z+Math.sin(ang)*h+Math.cos(ang)*side]}
      for(let j=0;j<14;j++){const t0=j/14*Tt,t1=(j+1)/14*Tt;f.face([p(t0,-.35),p(t1,-.35),p(t1,.35),p(t0,.35)],jet,[[0,t0],[0,t1],[.7,t1],[.7,t0]])}
    }
    // Seawater washing across the shelf toward the hole.
    const tris=[],R=rad+14,M=40
    const disc=Array.from({length:M},(_,i)=>({x:c.x+Math.cos(i*TAU/M)*R,z:c.z+Math.sin(i*TAU/M)*R}))
    for(let i=0;i<M;i++)split({x:c.x,z:c.z},disc[i],disc[(i+1)%M],1.2,tris)
    const film=surface('#3d6f73',50,.7)
    for(const t of tris){
      if(t.some(p=>Math.hypot(p.x-c.x,p.z-c.z)<rad+2.6))continue
      const v=t.map(p=>{const d=Math.hypot(p.x-c.x,p.z-c.z)||1,s=1.6*clamp(1.4-d/R);return [(c.x-p.x)/d*s,(c.z-p.z)/d*s]})
      f.face(t.map(p=>[p.x,(model.ground(p.x,p.z)||0)+.05,p.z]),film,v,UP)
    }
  }
  // Water grown from the survey: one quad per level run of cells.
  for(const run of model.floodRuns||[]){
    const h=model.cell*.75,y=run.level+.03,v=velocityAt((run.x+run.x1)/2,run.z)
    f.face([[run.x-h,y,run.z+h],[run.x1+h,y,run.z+h],[run.x1+h,y,run.z-h],[run.x-h,y,run.z-h]],surface(colors.river,50,v[2]),
      [[v[0],v[1]],[v[0],v[1]],[v[0],v[1]],[v[0],v[1]]],[[0,1,0],[0,1,0],[0,1,0],[0,1,0]])
  }
  // Still tide pools and their anemones.
  const still=surface('#2c5a5e',50,0)
  for(const p of model.pools){
    const h=p.size*.75,y=p.level+.01
    f.face([[p.x-h,y,p.z+h],[p.x+h,y,p.z+h],[p.x+h,y,p.z-h],[p.x-h,y,p.z-h]],still,[[0,0],[0,0],[0,0],[0,0]],[[0,1,0],[0,1,0],[0,1,0],[0,1,0]])
  }
  const deep=model.pools.filter(p=>p.depth>.12)
  for(let i=0;i<Math.min(160,deep.length/3);i++){
    const p=deep[Math.floor(r()*deep.length)],x=p.x+r.range(-.3,.3),z=p.z+r.range(-.3,.3),y=p.level-p.depth+.02,s=r.range(.07,.13)
    const green=surface('#7ee0a8',K.paint),tip=surface('#a8f0c4',K.paint)
    g.ball(x,y,z,s,s*.5,s,surface('#5aa27a',K.paint),6,3)
    for(let k=0;k<12;k++){const a=k*TAU/12;g.ball(x+Math.cos(a)*s*1.05,y+s*.35,z+Math.sin(a)*s*1.05,s*.32,s*.22,s*.32,k%2?green:tip,5,3)}
    if(r()<.3)g.ball(x+r.range(-.6,.6),y+.02,z+r.range(-.6,.6),.12,.03,.12,surface(r.pick(['#c98a8f','#d26b3a','#7b3f86']),K.paint),6,3)
  }
  for(const fn of model.fountains)fountain(fn)
  function fountain({x,z,y,r:radius=2.6}){
    const rad=clamp(radius,1.6,14),stone=surface('#c9c1b0',K.stone),m=surface('#3c9fb0',50,0)
    g.cyl(x,y+.22,z,rad+.25,.44,stone,24)
    const disc=Array.from({length:24},(_,i)=>[x+Math.cos(i*TAU/24)*rad,y+.38,z+Math.sin(i*TAU/24)*rad])
    for(let i=0;i<24;i++)f.face([[x,y+.38,z],disc[(i+1)%24],disc[i]],m,[[0,0],[0,0],[0,0]],UP)
    const jet=surface('#9ad7e0',44,r.int(1,99)),apex=clamp(rad*.9,1.2,6),vy=Math.sqrt(2*G*apex),Tt=2*vy/G
    for(let k=0;k<8;k++){
      const ang=k*TAU/8,land=rad*.78,vx=land/Tt,N=12,wid=.07+rad*.01
      const p=(t,side)=>{
        const h=vx*t
        return [x+Math.cos(ang)*h-Math.sin(ang)*side,y+.5+vy*t-G*t*t/2,z+Math.sin(ang)*h+Math.cos(ang)*side]
      }
      for(let j=0;j<N;j++){
        const t0=j/N*Tt,t1=(j+1)/N*Tt
        f.face([p(t0,-wid),p(t1,-wid),p(t1,wid),p(t0,wid)],jet,[[0,t0],[0,t1],[wid*2,t1],[wid*2,t0]])
      }
    }
  }
  return {water,solid}
}

// Viewpoints worked out from the water itself: facing each fall from dry
// ground downstream, and at its brink. Empty when there are no falls.
export function lookouts(world,model){
  const out=[],dry=p=>Number.isNaN(model.maskAt(p.x,p.z))
  const yawTo=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
  const L=world.limit,within=p=>p.x>L.x0+10&&p.x<L.x1-10&&p.z>L.z0+10&&p.z<L.z1-10
  // The terrain must stay below the sight line from eye height to the middle of the fall.
  const clear=(p,f)=>{
    const m=f.mid,tx=m.x+m.nx*f.throw*.5,tz=m.z+m.nz*f.throw*.5,ty=(f.top+f.toe)/2,ey=model.relief(p.x,p.z)+1.7
    for(let t=.08;t<.72;t+=.04){
      const x=p.x+(tx-p.x)*t,z=p.z+(tz-p.z)*t
      if(model.relief(x,z)>ey+(ty-ey)*t-.2)return false
    }
    return true
  }
  const named=model.falls.filter(f=>f.name)
  for(const f of [...(named.length?named:model.falls)].sort((a,b)=>b.power-a.power).slice(0,3)){
    const m=f.mid,label=f.name||'the falls'
    // Face the fall from dry ground downstream, as close to the pool's level as possible.
    const dist=f.kind==='well'?f.radius+7:clamp(1.5*f.H+.3*f.width,25,300)
    let spot=null,score=Infinity
    for(let d=dist*.6;d<=dist*2.2;d+=dist*.2)for(let side=0;side<=160;side+=4)for(const k of side?[1,-1]:[1]){
      const p={x:m.x+m.nx*d-m.nz*side*k,z:m.z+m.nz*d+m.nx*side*k}
      if(!within(p)||!dry(p))continue
      const cost=Math.abs(model.relief(p.x,p.z)-(f.kind==='well'?f.top:f.toe+1.5))*3+side*.15+Math.abs(d-dist)*.1+(clear(p,f)?0:500)
      if(cost<score){score=cost;spot=p}
    }
    if(spot)out.push({name:'Facing '+label,x:spot.x,z:spot.z,yaw:yawTo(spot,{x:m.x+m.nx*f.throw,z:m.z+m.nz*f.throw}),alt:.04,zoom:.82})
    // Brink: dry ground beside a crest end, near crest height, looking across the drop.
    let brink=null
    for(const end of [f.crest[0],f.crest.at(-1)])for(let d=3;d<90&&!brink;d+=3)for(const up of [1,4,8,14]){
      const p={x:end.x+end.dx*(end===f.crest[0]?-d:d)-end.nx*up,z:end.z+end.dz*(end===f.crest[0]?-d:d)-end.nz*up}
      if(within(p)&&dry(p)&&model.relief(p.x,p.z)>f.top-4&&clear(p,f)){brink=p;break}
    }
    if(brink)out.push({name:'Brink of '+label,x:brink.x,z:brink.z,yaw:yawTo(brink,{x:m.x+m.nx*f.throw,z:m.z+m.nz*f.throw}),alt:-.03,zoom:.86})
  }
  return out.slice(0,4)
}
