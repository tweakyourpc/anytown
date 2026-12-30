import {InstancedMesh,Matrix4} from 'three'
import {Batch,K,surface} from './mesh.js'
import {groundFar,lamped,piece,rows,sight,tipSpeed,trackAngle} from './energy.js'
import {TAU,bounds,clamp,distance} from './math.js'

const white=p=>surface('#e6e8e6',K.turbine,p),steel=surface('#9aa1a4',K.turbine)
// What turns is marked for world.vert: 0 stands, 1 turns with the wind, 2 is the rotor, 3 the lamp, 4 a panel that follows the sun.
const [still,turns,spins,lamp,follows]=[0,1,2,3,4]

// The tower is one metre high and as thick as it is; it gets its height and width from its place.
function tower(near){
  const b=new Batch(),f=b.at(),n=near?20:7
  f.cyl(0,.5,0,1,1,white(still),n,.58,false)
  if(near){for(const y of [.33,.66])f.cyl(0,y,0,1.005-.42*y,.0012,surface('#c9cdcb',K.turbine),n,1.005-.42*y,false);f.box(0,.0135,.99,.42,.026,.06,surface('#8d9698',K.turbine));f.cyl(0,.0018,0,1.7,.0036,surface('#b9b4a8',K.turbine),n,1.7,true)}
  return b.geometry()
}
// The width of a blade by the distance from the hub, and its twist, for a blade one metre long.
const chord=r=>r<.05?.034:r<.2?.034+(.084-.034)*Math.sin((r-.05)/.15*Math.PI/2):.084*(1-(r-.2)/.8)**.82*.86+.0125,twist=r=>.36*(1-r)**2.2
export function blade(f,angle,near){
  const n=near?16:5,sides=near?8:4,s=Math.sin(angle),c=Math.cos(angle),rings=[]
  for(let i=0;i<=n;i++){
    const r=.018+(near?(i/n)**1.15:i/n)*.982,w=chord(r),t=twist(r),thick=r<.05?.034:w*(.34-.2*r)
    rings.push(Array.from({length:sides+1},(_,j)=>{
      const a=j/sides*TAU,u=Math.cos(a)*w*.5-(r<.05?0:w*.18),v=Math.sin(a)*thick*.5*(r<.05?1:.55+.45*Math.cos(a)),x=u*Math.cos(t)-v*Math.sin(t),z=u*Math.sin(t)+v*Math.cos(t)+.022+r*r*.03
      return [x*c+r*s,r*c-x*s,z]
    }))
  }
  for(let i=1;i<=n;i++)for(let j=0;j<sides;j++)f.face([rings[i-1][j],rings[i][j],rings[i][j+1],rings[i-1][j+1]],white(spins))
}
// Nacelle, hub and blades for a rotor with a radius of one metre. The wind comes from +z.
function head(near){
  const b=new Batch(),f=b.at(),n=near?14:6
  f.box(0,.006,-.055,.062,.066,.2,white(turns))
  if(near){f.box(0,.043,-.06,.05,.012,.16,white(turns));f.box(0,.052,-.135,.05,.02,.006,surface('#b8bdbd',K.turbine,turns))}
  const nose=[[.02,.036],[.05,.036],[.075,.026],[.09,.001]]
  for(let i=1;i<nose.length;i++)for(let j=0;j<n;j++){const p=(k,q)=>{const a=q/n*TAU;return [Math.sin(a)*nose[k][1],Math.cos(a)*nose[k][1],nose[k][0]+.012]};f.face([p(i-1,j+1),p(i-1,j),p(i,j),p(i,j+1)],white(spins))}
  for(let i=0;i<3;i++)blade(f,i*TAU/3,near)
  return b.geometry()
}
function lampShape(){
  const b=new Batch(),f=b.at()
  f.cyl(0,0,0,.012,.02,surface('#ff2a18',K.turbine,lamp),6,.008,true)
  return b.geometry()
}
// Panels on their posts, a piece of a row. A tracker turns on a tube along z, fixed panels lean toward +z.
function table(near,axis,tilt){
  const b=new Batch(),f=b.at(),half=piece/2-.35,cell=surface('#17233c',K.panel,axis?follows:still),back=surface('#aab0b2',K.turbine,axis?follows:still)
  const wide=axis?1.14:2.05,y=axis?1.5:.55+Math.sin(tilt)*wide,c=axis?1:Math.cos(tilt),s=axis?0:Math.sin(tilt)
  // Across the panel (-1 to 1) and along the row.
  const P=(u,v,lift=0)=>axis?[u*wide,y+lift,v]:[v,y-u*wide*s+lift*c,u*wide*c+lift*s]
  const uv=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>[u*(axis?2:4),v*piece/1.04])
  f.face(axis?[P(-1,half),P(1,half),P(1,-half),P(-1,-half)]:[P(1,-half),P(1,half),P(-1,half),P(-1,-half)],cell,axis?[uv[0],uv[1],uv[2],uv[3]]:[uv[1],uv[2],uv[3],uv[0]])
  if(near){
    f.face(axis?[P(1,half,-.045),P(-1,half,-.045),P(-1,-half,-.045),P(1,-half,-.045)]:[P(-1,-half,-.045),P(-1,half,-.045),P(1,half,-.045),P(1,-half,-.045)],back)
    for(const u of [-1,1])f.face([P(u,-half,-.045),P(u,half,-.045),P(u,half),P(u,-half)],back)
    if(axis){f.box(0,y-.13,0,.13,.13,piece,back);for(const z of [-8,0,8])f.box(0,y/2-.1,z,.12,y-.2,.16,steel)}
    else for(const x of [-8,0,8]){f.box(x,(y+wide*.5*s)/2-.06,-wide*.5*c,.1,y+wide*.5*s-.1,.1,steel);f.box(x,(y-wide*.5*s)/2-.06,wide*.5*c,.1,y-wide*.5*s-.1,.1,steel)}
  }
  return b.geometry()
}
const tileSize=300
export class EnergyView{
  constructor(scene,world,material){
    this.scene=scene;this.world=world;this.material=material;this.meshes=[];this.tiles=[]
    this.travel=0;this.last=null
    const {turbines=[],solar=[]}=world
    this.far=turbines.length?sight+1600:0
    if(turbines.length){
      for(const t of turbines){t.y=groundFar(world,t);t.lamp=lamped(t)}
      const add=(g,n)=>{const m=new InstancedMesh(g,material,n);m.frustumCulled=false;m.count=0;scene.add(m);this.meshes.push(m);return m}
      this.close=Math.min(60,turbines.length)
      this.wind={towers:[add(tower(true),this.close),add(tower(false),turbines.length)],heads:[add(head(true),this.close),add(head(false),turbines.length)],lamps:add(lampShape(),Math.max(1,turbines.filter(t=>t.lamp).length))}
    }
    const shapes=new Map(),shape=(near,axis,tilt)=>{const k=near+'|'+axis+'|'+tilt;if(!shapes.has(k))shapes.set(k,table(near,axis,tilt*Math.PI/180));return shapes.get(k)}
    this.shapes=shapes
    const m=new Matrix4()
    for(const farm of solar){
      const tilt=farm.axis?0:clamp(Math.round((farm.tilt||22)/5)*5,5,45),groups=new Map()
      for(const [x,z,yaw] of rows(world,farm)){const k=Math.floor(x/tileSize)+','+Math.floor(z/tileSize);if(!groups.has(k))groups.set(k,[]);groups.get(k).push([x,z,yaw])}
      for(const list of groups.values()){
        const near=new InstancedMesh(shape(true,farm.axis,tilt),material,list.length),far=new InstancedMesh(shape(false,farm.axis,tilt),material,list.length)
        list.forEach(([x,z,yaw],i)=>{
          const y=groundFar(world,{x,z}),reach=piece*.42,a=farm.axis?{x:Math.sin(yaw),z:Math.cos(yaw)}:{x:Math.cos(yaw),z:-Math.sin(yaw)}
          // Rows lie along a slope.
          const rise=clamp((groundFar(world,{x:x+a.x*reach,z:z+a.z*reach})-groundFar(world,{x:x-a.x*reach,z:z-a.z*reach}))/(2*reach),-.3,.3)
          m.makeRotationY(yaw);const e=m.elements,k=farm.axis?8:0;e[k+1]=rise;e[13]=y;e[12]=x;e[14]=z
          near.setMatrixAt(i,m)
        })
        far.instanceMatrix=near.instanceMatrix
        near.computeBoundingSphere();far.boundingSphere=near.boundingSphere
        const box=bounds(list.map(([x,z])=>({x,z})))
        scene.add(near,far);this.meshes.push(near,far);this.tiles.push({near,far,box})
      }
    }
  }
  place(eye){
    const {turbines}=this.world,{towers,heads,lamps}=this.wind,m=new Matrix4(),n=[0,0];let l=0
    const list=turbines.map(t=>[distance(t,eye),t]).sort((a,b)=>a[0]-b[0])
    for(const [d,t] of list){
      if(d>sight)break
      const near=d<1100&&n[0]<this.close?0:1,r=t.rotor/2,thick=clamp(t.hub*.026,.35,2.4)
      m.makeScale(thick,t.hub,thick).setPosition(t.x,t.y,t.z);towers[near].setMatrixAt(n[near],m)
      m.makeScale(r,r,r).setPosition(t.x,t.y+t.hub+r*.03,t.z);heads[near].setMatrixAt(n[near]++,m)
      if(t.lamp){m.setPosition(t.x,t.y+t.hub+r*.09,t.z);lamps.setMatrixAt(l++,m)}
    }
    for(const k of [0,1])for(const mesh of [towers[k],heads[k]]){mesh.count=n[k];mesh.instanceMatrix.needsUpdate=true}
    lamps.count=l;lamps.instanceMatrix.needsUpdate=true
  }
  update(game,eye,uniforms){
    const {conditions={},time}=game,dt=clamp(time-(this.time??time),0,.2);this.time=time
    uniforms.track.value=trackAngle(uniforms.sunDir.value.toArray())
    if(this.wind){
      // Rotors gain and lose speed slowly, and the machine turns into the wind.
      this.speed??=tipSpeed(conditions.wind||0);this.speed+=(tipSpeed(conditions.wind||0)-this.speed)*Math.min(1,dt*.25)
      this.travel+=this.speed*dt;uniforms.spin.value=this.travel
      const to=Math.atan2(-Math.sin(conditions.angle||0),Math.cos(conditions.angle||0))+Math.PI;this.yaw??=to
      this.yaw+=Math.atan2(Math.sin(to-this.yaw),Math.cos(to-this.yaw))*Math.min(1,dt*.05);uniforms.upwind.value=this.yaw
      if(!this.last||distance(eye,this.last)>90){this.last={x:eye.x,z:eye.z};this.place(eye)}
      this.wind.lamps.visible=uniforms.daylight.value<.55
    }
    for(const {near,far,box} of this.tiles){
      const d=Math.hypot(Math.max(box.x0-eye.x,0,eye.x-box.x1),Math.max(box.z0-eye.z,0,eye.z-box.z1)),close=Math.hypot(d,Math.max(0,eye.y-20))<130
      near.visible=close;far.visible=!close
    }
  }
  dispose(){for(const m of this.meshes){this.scene.remove(m);m.geometry.dispose();m.dispose()}}
}
