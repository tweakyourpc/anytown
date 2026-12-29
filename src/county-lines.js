// Counties seen from the air: pale see-through walls along the real borders, a fainter grid on the ground plan, and the name in the middle of each.
import {BufferAttribute,BufferGeometry,CanvasTexture,DoubleSide,Group,LineSegments,Mesh,ShaderMaterial,Sprite,SpriteMaterial} from 'three'
import {mapPoint,position} from './geography.js'
import {stateCodeAt} from './gasprices.js'
import {politeFetch} from './polite.js'
import {clamp} from './math.js'

const service='https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/1/query?'
// Drawn from this height up. `reach` in degrees around the drone, asked again when it nears the edge.
export const lowest=120
const reach=.95,again=.4
export async function countiesAround({lat,lon},get=politeFetch){
  const wide=reach/Math.cos(lat*Math.PI/180),query=new URLSearchParams({geometry:[lon-wide,lat-reach,lon+wide,lat+reach].map(v=>v.toFixed(3)).join(),geometryType:'esriGeometryEnvelope',
    inSR:4326,outSR:4326,spatialRel:'esriSpatialRelIntersects',outFields:'NAME',geometryPrecision:4,maxAllowableOffset:.0008,f:'json'})
  const res=await get(service+query,{signal:AbortSignal.timeout(25000)}),data=res.ok&&await res.json()
  if(!data?.features?.length)throw Error('County borders are unavailable.')
  return data.features.filter(f=>f.geometry?.rings).map(f=>({name:f.attributes.NAME,rings:f.geometry.rings}))
}
// Every border once, although two counties share it, as pairs of points in the world.
export function borders(world,counties){
  const seen=new Set(),out=[]
  for(const {rings} of counties)for(const ring of rings)for(let i=1;i<ring.length;i++){
    const [a,b]=[ring[i-1],ring[i]].map(p=>p.map(v=>Math.round(v*1500)).join()),key=a<b?a+'|'+b:b+'|'+a
    if(a===b||seen.has(key))continue
    seen.add(key)
    const [p,q]=[ring[i-1],ring[i]].map(([lon,lat])=>mapPoint(world,{lat,lon}))
    out.push(p.x,p.z,q.x,q.z)
  }
  return out
}
// The middle of the largest ring.
export function middle(rings){
  let best=null,most=0
  for(const r of rings){
    let area=0,x=0,z=0
    for(let i=1;i<r.length;i++){const k=r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1];area+=k;x+=(r[i-1][0]+r[i][0])*k;z+=(r[i-1][1]+r[i][1])*k}
    if(Math.abs(area)>most){most=Math.abs(area);best={lon:x/(3*area),lat:z/(3*area)}}
  }
  return best
}
const vertexShader=`attribute vec2 way;attribute vec2 off;uniform float top,low,wide;varying float up,faint;varying vec3 at;varying float flat_;
void main(){up=way.x;flat_=step(.01,dot(off,off));faint=way.y;vec4 p=modelMatrix*vec4(position.x,mix(low,top*mix(1.,.35,faint),up),position.z,1.);p.xz+=off*wide;at=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`
const fragmentShader=`uniform float strong,edge,far;varying float up,faint;varying vec3 at;varying float flat_;
void main(){float d=distance(at,cameraPosition);float a=mix(edge>.5?.85:flat_>.5?.5:.05+.2*up*up,edge>.5?.24:.0,faint)*strong*(1.-smoothstep(far*.55,far,d));if(a<.004)discard;gl_FragColor=vec4(vec3(.86,.89,.92),a);}`

function label(name){
  const c=document.createElement('canvas'),q=c.getContext('2d'),font='600 40px Arial'
  q.font=font;c.width=Math.ceil(q.measureText(name).width)+36;c.height=64
  q.font=font;q.textAlign='center';q.textBaseline='middle';q.lineWidth=7;q.lineJoin='round'
  q.strokeStyle='rgba(20,26,32,.62)';q.strokeText(name,c.width/2,33);q.fillStyle='#e9edf1';q.fillText(name,c.width/2,33)
  const s=new Sprite(new SpriteMaterial({map:new CanvasTexture(c),transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:false}))
  s.scale.set(c.width/c.height*.06,.06,1);s.renderOrder=9
  return s
}
export class CountyLines{
  constructor(scene,get){this.root=new Group();this.root.visible=false;scene.add(this.root);this.get=get;this.labels=[];this.retry=0}
  material(edge){
    return new ShaderMaterial({uniforms:{top:{value:400},low:{value:-400},strong:{value:1},far:{value:9e4},wide:{value:20},edge:{value:edge}},vertexShader,fragmentShader,transparent:true,depthWrite:false,side:DoubleSide})
  }
  clear(){
    for(const o of [...this.root.children]){this.root.remove(o);if(!o.isSprite)o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}
    this.labels=[];this.sheets=[]
  }
  build(world,counties,here){
    this.clear()
    const pairs=borders(world,counties),n=pairs.length/4,cells=[]
    // The grid follows the compass: one line every 0.1 degrees, some seven miles.
    const wide=reach/Math.cos(here.lat*Math.PI/180),s=.1
    for(let lat=Math.ceil((here.lat-reach)/s)*s;lat<here.lat+reach;lat+=s)cells.push([{lat,lon:here.lon-wide},{lat,lon:here.lon+wide}])
    for(let lon=Math.ceil((here.lon-wide)/s)*s;lon<here.lon+wide;lon+=s)cells.push([{lat:here.lat-reach,lon},{lat:here.lat+reach,lon}])
    for(const [a,b] of cells){const p=mapPoint(world,a),q=mapPoint(world,b);pairs.push(p.x,p.z,q.x,q.z)}
    const wall=[],way=[],off=[],line=[],lineWay=[],index=[]
    for(let i=0;i<pairs.length/4;i++){
      const [x0,z0,x1,z1]=pairs.slice(i*4,i*4+4),grid=i<n?0:1
      line.push(x0,0,z0,x1,0,z1);lineWay.push(1,grid,1,grid)
      if(grid)continue
      const k=wall.length/3
      wall.push(x0,0,z0,x1,0,z1,x0,0,z0,x1,0,z1);way.push(0,0,0,0,1,0,1,0);index.push(k,k+1,k+2,k+2,k+1,k+3);off.push(0,0,0,0,0,0,0,0)
      // A flat band along the top, so a border also shows from straight above.
      const l=Math.hypot(x1-x0,z1-z0)||1,u=(z1-z0)/l,v=-(x1-x0)/l
      wall.push(x0,0,z0,x1,0,z1,x0,0,z0,x1,0,z1);way.push(1,0,1,0,1,0,1,0);off.push(-u,-v,-u,-v,u,v,u,v);index.push(k+4,k+5,k+6,k+6,k+5,k+7)
    }
    const geometry=(p,w)=>new BufferGeometry().setAttribute('position',new BufferAttribute(new Float32Array(p),3)).setAttribute('way',new BufferAttribute(new Float32Array(w),2))
    const walls=geometry(wall,way);walls.setAttribute('off',new BufferAttribute(new Float32Array(off),2));walls.setIndex(new BufferAttribute(new Uint32Array(index),1))
    this.sheets=[new Mesh(walls,this.material(0)),new LineSegments(geometry(line,lineWay),this.material(1))]
    for(const o of this.sheets){o.frustumCulled=false;o.renderOrder=8;this.root.add(o)}
    for(const c of counties){
      const m=middle(c.rings)
      if(!m)continue
      const p=mapPoint(world,m),l=label([c.name,stateCodeAt(m.lat,m.lon)].filter(Boolean).join(', '))
      l.position.set(p.x,0,p.z);this.labels.push(l);this.root.add(l)
    }
    this.world=world.id;this.here=here
  }
  update(game,on,now=performance.now()){
    const {world,drone}=game,show=!!(on&&drone&&drone.y>lowest&&world.osm&&world.projection)
    this.root.visible=show&&this.world===world.id
    if(!show)return
    const here=position(world,drone)
    if((this.world!==world.id||Math.max(Math.abs(here.lat-this.here.lat),Math.abs(here.lon-this.here.lon))>again)&&!this.busy&&now>this.retry){
      this.busy=true
      countiesAround(here,this.get).then(list=>{this.failed='';if(game.world.id===world.id)this.build(world,list,here)}).catch(e=>{this.failed=e.message;this.retry=now+45000}).finally(()=>{this.busy=false})
    }
    if(!this.root.visible)return
    const y=drone.y,base=game.country?.(drone)||0,top=base+clamp(y*.16,60,1600),far=clamp(24000+y*22,24000,150000)
    for(const {material:{uniforms:u}} of this.sheets){u.top.value=top;u.low.value=base-700;u.strong.value=clamp((y-lowest)/160);u.far.value=far;u.wide.value=y*.0021}
    for(const l of this.labels){
      const d=Math.hypot(l.position.x-drone.x,l.position.z-drone.z)
      l.position.y=top*1.08;l.material.opacity=clamp((far*.7-d)/(far*.2))*clamp((y-lowest)/160);l.visible=l.material.opacity>.02
    }
  }
}
