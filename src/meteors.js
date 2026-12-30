import {AdditiveBlending,BufferAttribute,BufferGeometry,LineSegments,ShaderMaterial} from 'three'
import {starAt} from './sky.js'
import {showerOn} from './moments.js'

// Meteors as often as they really come: a handful an hour on any night, one a minute or more when a shower peaks.
const most=6
export class Meteors{
  constructor(scene){
    const g=new BufferGeometry()
    g.setAttribute('position',new BufferAttribute(new Float32Array(most*6),3))
    g.setAttribute('glow',new BufferAttribute(new Float32Array(most*2),1))
    this.mesh=new LineSegments(g,new ShaderMaterial({transparent:true,depthWrite:false,blending:AdditiveBlending,
      vertexShader:'attribute float glow;varying float power;void main(){power=glow;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position*470.,1.);}',
      fragmentShader:'varying float power;void main(){gl_FragColor=vec4(vec3(.86,.94,1.)*power,power);}'}))
    this.mesh.frustumCulled=false;this.mesh.visible=false
    scene.add(this.mesh)
    this.list=[]
  }
  // `chance` replaces the dice in tests.
  update({ms,time,rate},{lat,lon},dark,chance=Math.random){
    const dt=Math.min(.1,Math.max(0,time-(this.time??time)));this.time=time
    if(dark&&rate>0&&dt){
      const shower=showerOn(ms),from=starAt(ms,lat,lon,shower.ra,shower.dec),hourly=6+shower.rate*Math.max(0,from[1])
      if(chance()<hourly/3600*dt*Math.min(rate,60)&&this.list.length<most){
        const own=chance()*hourly>6,a=chance()*Math.PI*2,high=.25+.7*chance(),flat=Math.sqrt(1-high*high)
        const at=[flat*Math.cos(a),high,flat*Math.sin(a)]
        // Those of a shower fly away from its radiant, the others anywhere, mostly down.
        let way=own?at.map((v,i)=>v-from[i]):[chance()-.5,-.6,chance()-.5]
        const along=way.reduce((n,v,i)=>n+v*at[i],0);way=way.map((v,i)=>v-at[i]*along)
        const l=Math.hypot(...way)||1
        this.list.push({at,way:way.map(v=>v/l),t:0,last:.35+.5*chance(),fast:.35+.5*chance(),glow:.35+.65*chance()**2})
      }
    }
    for(const m of this.list)m.t+=dt
    this.list=this.list.filter(m=>m.t<m.last)
    const {position,glow}=this.mesh.geometry.attributes
    this.list.forEach((m,i)=>{
      const q=m.t/m.last,head=m.fast*m.t,tail=Math.max(0,head-.13*m.fast)
      position.setXYZ(i*2,...m.at.map((v,k)=>v+m.way[k]*tail));position.setXYZ(i*2+1,...m.at.map((v,k)=>v+m.way[k]*head))
      glow.setX(i*2,0);glow.setX(i*2+1,m.glow*Math.sin(Math.PI*Math.min(1,q*1.1+.05))**.5)
    })
    this.mesh.geometry.setDrawRange(0,this.list.length*2)
    this.mesh.visible=dark&&this.list.length>0
    if(this.list.length)position.needsUpdate=glow.needsUpdate=true
  }
}
