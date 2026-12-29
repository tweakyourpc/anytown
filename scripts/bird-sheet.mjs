// Pictures of the birds at rest and in the air: node scripts/bird-sheet.mjs FOLDER [SPECIES...]
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const [dir='renders/birds',...only]=process.argv.slice(2);mkdirSync(dir,{recursive:true})
const code=`import * as T from 'three'
import {birdMesh} from './src/birds.js'
import {ANIMALS} from './src/animals.js'
const W=300,H=230,r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,H);r.setClearColor('#a9c0cf')
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.85})
window.birds=ANIMALS.filter(a=>a.className==='Aves').map(a=>a.id)
window.sheet=ids=>{
  const out=document.createElement('canvas'),c=out.getContext('2d');out.width=W*6;out.height=H*ids.length
  ids.forEach((id,row)=>{
    const spec=ANIMALS.find(a=>a.id===id),s=spec.size,tall=(spec.leg+spec.neck+.35)*s,span=spec.wing*s
    const shot=(n,pose,from,at,d)=>{
      const m=birdMesh(spec,mat);m.traverse(o=>{if(o.geometry)o.geometry.setAttribute('color',o.geometry.attributes.pigment);o.frustumCulled=false});pose(m.userData)
      const S=new T.Scene();S.add(new T.HemisphereLight('#e4eefa','#8a8168',1.7));const sun=new T.DirectionalLight('#fff2dc',2.3);sun.position.set(3,6,4);S.add(sun,m)
      const cam=new T.PerspectiveCamera(24,W/H,.02,60),v=new T.Vector3(...from).normalize().multiplyScalar(d);cam.position.set(v.x+at[0],v.y+at[1],v.z+at[2]);cam.lookAt(...at);r.render(S,cam)
      c.drawImage(r.domElement,n*W,row*H);if(!n){c.fillStyle='#111';c.font='14px Arial';c.fillText(id,6,row*H+16)}
    }
    const mid=[0,tall*.5,0],near=Math.max(tall,s*.75)*2.9,up=[0,(spec.leg+.112)*s,0],far=Math.max(span*2,s)*2.6
    shot(0,u=>u.rest({}),[1,.12,.08],mid,near);shot(1,u=>u.rest({turn:.5}),[.75,.35,1],mid,near);shot(2,u=>u.rest({peck:1}),[1,.2,.4],mid,near)
    shot(3,u=>u.fly({beat:.28}),[.8,.35,1],up,far);shot(4,u=>u.fly({beat:.72}),[1,.2,.25],up,far*.8);shot(5,u=>u.fly({power:0}),[.05,-1,.25],up,far)
  })
  return out.toDataURL('image/jpeg',.9)
}`
const {outputFiles:[js]}=await build({stdin:{contents:code,resolveDir:resolve('.')},bundle:true,write:false,format:'iife'})
const b=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']}),p=await b.newPage();p.on('pageerror',e=>console.log('ERROR',e.message.slice(0,300)))
await p.setContent('<body></body>');await p.addScriptTag({content:js.text})
const all=only.length?only:await p.evaluate(()=>window.birds)
for(let i=0;i<all.length;i+=6)writeFileSync(dir+'/birds-'+(i/6+1)+'.jpg',Buffer.from((await p.evaluate(a=>window.sheet(a),all.slice(i,i+6))).split(',')[1],'base64'))
console.log(all.length+' birds');await b.close()
