import {groundY} from './elevation.js'
import {BufferAttribute,BufferGeometry,Mesh,Sphere} from 'three'
import {K} from './mesh.js'
import {clamp,distance,hash} from './math.js'
import {flagOf} from './nation.js'

const NU=14,NV=8,COUNT=(NU+1)*(NV+1),MAX=64

function drawFlag(c,w,h){
  const stripe=h/13
  for(let i=0;i<13;i++){c.fillStyle=i%2?'#f4f1ea':'#b22234';c.fillRect(0,i*stripe,w,stripe+.5)}
  const cw=w*.4,ch=stripe*7
  c.fillStyle='#3c3b6e';c.fillRect(0,0,cw,ch)
  c.fillStyle='#f4f1ea'
  for(let row=0;row<9;row++)for(let col=0;col<(row%2?5:6);col++){
    const x=cw*(row%2?.166+col*.166:.083+col*.166),y=ch*(.054+row*.1083)
    c.beginPath()
    for(let k=0;k<10;k++){
      const r=k%2?1.1:2.75,a=-Math.PI/2+k*Math.PI/5
      c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)
    }
    c.fill()
  }
}

const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}

// Where a flag's cloth sits this frame: limp folds in calm air, straight out and rippling in wind.
export function cloth(out,state,wind,angle,t){
  const {x,z,top,length:L,height:H,seed}=state
  const g=Math.max(0,wind*(1+.22*Math.sin(.9*t+seed)+.14*Math.sin(2.7*t+seed*2)))
  const e=smooth(.8,7.5,g),phi=(1-e)*1.2
  const target=Math.atan2(-Math.sin(angle),Math.cos(angle))
  const theta=state.heading+(1-e)*.35*Math.sin(.37*t+seed)
  const fx=Math.sin(theta)*Math.cos(phi),fy=-Math.sin(phi),fz=Math.cos(theta)*Math.cos(phi)
  const nx=Math.cos(theta),nz=-Math.sin(theta)
  const w=1.2+1.1*g,k=Math.PI*2*(.9+.4*e)
  for(let j=0;j<=NV;j++)for(let i=0;i<=NU;i++){
    const u=i/NU,v=j/NV,p=k*u-w*t+seed+.6*v
    const side=L*u*(.05+.07*(1-e))*Math.sin(p),lift=.02*L*u*e*Math.sin(p*1.7)
    const n=(j*(NU+1)+i)*3
    out[n]=x+fx*u*L+nx*side
    out[n+1]=top-v*H+fy*u*L+lift
    out[n+2]=z+fz*u*L+nz*side
  }
  return target
}

export class Flags{
  constructor(scene,material){
    this.scene=scene;this.material=material;this.t=0;this.next=0;this.meshes=[];this.active=[]
    const idx=[]
    for(let j=0;j<NV;j++)for(let i=0;i<NU;i++){
      const a=j*(NU+1)+i,b=a+1,c=a+NU+1,d=c+1
      idx.push(a,c,b,b,c,d)
    }
    this.index=idx
  }
  build(){
    for(const m of this.meshes){this.scene.remove(m);m.geometry.dispose()}
    this.meshes=[];this.active=[]
    for(let n=0;n<MAX;n++){
      const g=new BufferGeometry()
      const uv=new Float32Array(COUNT*2),pig=new Uint8Array(COUNT*4),param=new Float32Array(COUNT).fill(.03)
      for(let j=0;j<=NV;j++)for(let i=0;i<=NU;i++){
        const q=j*(NU+1)+i
        pig.set([255,255,255,K.sign],q*4)
      }
      g.setAttribute('position',new BufferAttribute(new Float32Array(COUNT*3),3))
      g.setAttribute('normal',new BufferAttribute(new Int8Array(COUNT*3),3,true))
      g.setAttribute('pigment',new BufferAttribute(pig,4,true))
      g.setAttribute('uv',new BufferAttribute(uv,2))
      g.setAttribute('parameter',new BufferAttribute(param,1))
      g.setIndex(this.index)
      g.boundingSphere=new Sphere()
      const mesh=new Mesh(g,this.material)
      mesh.visible=false
      this.scene.add(mesh);this.meshes.push(mesh)
    }
    this.ready=null
  }
  // Every other country's flag comes from Flagpedia the first time it is needed, a kilobyte
  // or so. Until it is here, and offline, its poles stay bare.
  hoist(code){
    if(this.ready===code||this.wanted===code)return
    this.ready=null;this.wanted=code
    const show=(key,w,h,draw)=>{
      const [[a,u],[b],[,v]]=this.book.tile(key,w,h,draw)
      for(const {geometry:{attributes:{uv}}} of this.meshes){
        for(let j=0;j<=NV;j++)for(let i=0;i<=NU;i++)uv.setXY(j*(NU+1)+i,a+(b-a)*i/NU,v+(u-v)*j/NV)
        uv.needsUpdate=true
      }
      // Cloths of about equal area, each in its own proportions.
      this.high=code==='us'?1.08:Math.sqrt(2.2*h/w);this.long=code==='us'?2.04:this.high*w/h
      this.ready=code;this.world=null
    }
    if(code==='us'){show('us-flag',256,136,drawFlag);this.wanted=null}
    if(code==='us'||!code)return
    const image=new Image(),{book}=this
    image.crossOrigin='anonymous'
    image.onload=()=>{
      if(this.wanted!==code||this.book!==book)return
      this.wanted=null
      show('flag-'+code,256,Math.round(256*image.height/image.width),(c,w,h)=>c.drawImage(image,0,0,w,h))
    }
    image.src='https://flagcdn.com/w320/'+code+'.png'
  }
  update(game,view,dt){
    if(view.book!==this.book){this.book=view.book;this.build();this.world=this.wanted=null}
    this.hoist(flagOf(game.world))
    this.t+=Math.min(dt,.1)
    const c=game.conditions||{},wind=c.wind||0,angle=c.angle||0
    if(game.world!==this.world||this.t>=this.next){
      this.world=game.world;this.next=this.t+1
      const focus=game.focus,old=this.active
      const near=(this.ready?game.world.props:[]).filter(p=>p.type==='flag'&&distance(p,focus)<320)
        .sort((p,q)=>distance(p,focus)-distance(q,focus)).slice(0,MAX)
      this.active=near.map(p=>old.find(s=>s.prop===p&&s.flag===this.ready)||{prop:p,flag:this.ready,x:p.x,z:p.z,top:groundY(game.world,p)+8.77*(p.size||1),length:this.long*(p.size||1),
        height:this.high*(p.size||1),seed:(hash(p.x+','+p.z)%1000)/159,heading:Math.atan2(-Math.sin(angle),Math.cos(angle))})
    }
    this.meshes.forEach((mesh,n)=>{
      const s=this.active[n]
      mesh.visible=!!s
      if(!s)return
      const pos=mesh.geometry.attributes.position,norm=mesh.geometry.attributes.normal
      const target=cloth(pos.array,s,wind,angle,this.t)
      const turn=Math.atan2(Math.sin(target-s.heading),Math.cos(target-s.heading))
      s.heading+=turn*Math.min(1,dt*1.6*clamp(wind/2,.15,1))
      normals(pos.array,norm.array)
      pos.needsUpdate=norm.needsUpdate=true
      mesh.geometry.boundingSphere.set(mesh.geometry.boundingSphere.center.set(s.x,s.top-1,s.z),s.length+1.5)
    })
  }
}

function normals(p,out){
  for(let j=0;j<=NV;j++)for(let i=0;i<=NU;i++){
    const q=j*(NU+1)+i
    const i0=Math.max(0,i-1),i1=Math.min(NU,i+1),j0=Math.max(0,j-1),j1=Math.min(NV,j+1)
    const a=(j*(NU+1)+i1)*3,b=(j*(NU+1)+i0)*3,c=(j1*(NU+1)+i)*3,d=(j0*(NU+1)+i)*3
    const ux=p[a]-p[b],uy=p[a+1]-p[b+1],uz=p[a+2]-p[b+2]
    const vx=p[c]-p[d],vy=p[c+1]-p[d+1],vz=p[c+2]-p[d+2]
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
    const l=Math.hypot(nx,ny,nz)||1
    nx/=l;ny/=l;nz/=l
    out[q*3]=Math.round(nx*127);out[q*3+1]=Math.round(ny*127);out[q*3+2]=Math.round(nz*127)
  }
}
