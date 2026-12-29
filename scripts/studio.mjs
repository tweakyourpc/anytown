// A photo studio with the game's own light and surfaces: studio(code) runs `code` in a page that has look(object, options).
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const {chromium}=createRequire(process.env.PLAYWRIGHT_FROM||import.meta.url)('playwright')
const base=`import * as T from 'three'
import vert from './src/world.vert'
import frag from './src/world.frag'
import haze from './src/haze.frag'
import {noise} from './src/surfaces.js'
const u=o=>Object.fromEntries(Object.entries(o).map(([k,value])=>[k,{value}])),v=(...a)=>new T.Vector3(...a)
const flat=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1);flat.needsUpdate=true
const dark=new T.WebGLRenderTarget(4,4,{depthTexture:new T.DepthTexture(4,4)});dark.depthTexture.compareFunction=T.LessEqualCompare;dark.depthTexture.minFilter=dark.depthTexture.magFilter=T.LinearFilter
export const uniforms=u({waterLine:0,evening:0,flowClock:0,warehouse:new T.Vector4(0,0,0,0),sampleNight:0,bayLift:0,screenArt:flat,localHour:12,localFloor:-9,time:0,wind:0,daylight:1,dusk:0,wet:0,cloud:0,snow:0,ice:0,tyre:flat,tyreOrigin:new T.Vector2(),
  fog:0,mist:4000,hills:0,wild:0,reach:900,strata:v(1,0,0),aloft:0,sight:9000,gust:new T.Vector2(),cut:new T.Vector4(0,0,0,0),axes:new T.Vector4(0,0,0,0),draft:new T.Vector4(0,0,0,0),stairwell:new T.Vector4(0,0,0,0),wellHalf:1.89,lawnWind:new T.Vector2(),displayTime:0,
  horizon:v(.62,.71,.8),zenith:v(.3,.47,.73),lightDir:v(.55,.62,.55).normalize(),sunDir:v(.55,.62,.55).normalize(),center:new T.Vector2(900,900),shadeMatrix:new T.Matrix4(),puddleMatrix:new T.Matrix4(),carLight:v(),carDir:v(),
  bricks:flat,leaves:flat,grain:noise(),atlas:flat,lights:flat,mirrorTex:flat,reflection:0,shadowTex:dark.depthTexture,shadowStep:0,shadeBias:0,shadeLift:0,sunlit:1,sunGate:.72,golden:.25})
export const material=new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:haze+frag,side:T.DoubleSide})
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setClearColor('#93a9b8');r.setRenderTarget(dark);r.clear();r.setRenderTarget(null)
const floor=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshBasicMaterial({color:'#7f8a56'}));floor.rotation.x=-Math.PI/2
export function look(o,{w=420,h=340,from=[1,.2,.1],at=[0,.5,0],far=4,fov=26,ground=true}={}){
  r.setSize(w,h);const s=new T.Scene();s.add(o);if(ground)s.add(floor);o.traverse(q=>q.frustumCulled=false)
  const c=new T.PerspectiveCamera(fov,w/h,.02,90),d=v(...from).normalize().multiplyScalar(far);c.position.set(at[0]+d.x,at[1]+d.y,at[2]+d.z);c.lookAt(...at);r.render(s,c)
  return r.domElement
}
export function board(cols,rows,w,h){
  const e=document.createElement('canvas'),c=e.getContext('2d');e.width=cols*w;e.height=rows*h;let n=0
  return {add(img,label){const x=n%cols*w,y=Math.floor(n/cols)*h;c.drawImage(img,x,y);if(label){c.fillStyle='#111';c.font='15px Arial';c.fillText(label,x+8,y+18)}n++},url:()=>e.toDataURL('image/jpeg',.9)}
}
`
export async function studio(code,run){
  const {outputFiles:[js]}=await build({stdin:{contents:base+code,resolveDir:resolve('.')},bundle:true,write:false,format:'iife',loader:{'.frag':'text','.vert':'text'}})
  const args=process.env.GPU?['--use-angle=gl-egl','--ignore-gpu-blocklist','--enable-gpu']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
  const b=await chromium.launch({args}),p=await b.newPage(),seen=new Set()
  p.on('pageerror',e=>console.log('ERROR',e.message.slice(0,400)));p.on('console',m=>/error|warn/i.test(m.type())&&seen.size<4&&!seen.has(m.text().slice(-60))&&seen.add(m.text().slice(-60))&&console.log(m.text().slice(0,700)))
  await p.setContent('<body></body>');await p.addScriptTag({content:js.text})
  try{await run(p)}finally{await b.close()}
}
