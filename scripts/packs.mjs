import {readFileSync,readdirSync,lstatSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const slug=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(s)
const range=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max
const line=s=>typeof s==='string'&&s.trim()&&s.length<=280
const fields=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.split(' ').includes(k))
function check(ok,msg){if(!ok)throw Error(msg)}
function mesh({vertices,faces},scale){
  check(Array.isArray(vertices)&&vertices.length<=512&&Array.isArray(faces)&&faces.length&&faces.length<=512,'mesh budget')
  for(const v of vertices)check(Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n*scale)<=40),'vertex')
  for(const f of faces){
    check(Array.isArray(f)&&f.length===3&&f.every(i=>Number.isInteger(i)&&range(i,0,vertices.length-1)),'triangle indices')
    const [a,b,c]=f.map(i=>vertices[i])
    const [x,y,z]=b.map((n,i)=>n-a[i]),[u,v,w]=c.map((n,i)=>n-a[i])
    check(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)*scale*scale>1e-6,'degenerate triangle')
  }
}
export function validate(p){
  check(fields(p,'version city id x z radius mode direction order priority text references author license visual')&&p.version===1&&p.city==='washington'&&slug(p.id),'identity')
  check(range(p.x,-2300,2300)&&range(p.z,-2300,2300)&&range(p.radius,2,150),'coordinates or radius')
  check(line(p.author)&&line(p.license)&&Array.isArray(p.references)&&p.references.length&&p.references.every(s=>line(s)&&(s==='original'||new URL(s).protocol==='https:')),'credits')
  check([undefined,'walk','drive','trolley','transit'].includes(p.mode)&&
    (p.direction===undefined||range(p.direction,0,359.999))&&range(p.priority??0,0,10),'context')
  check(p.visual||p.text,'empty pack')
  if(p.order!==undefined)check(p.text&&Number.isInteger(p.order)&&p.order>0,'order')
  if(p.text!==undefined){
    check(line(p.text?.en)&&Object.entries(p.text).every(([k,v])=>/^[a-z]{2}(-[A-Z]{2})?$/.test(k)&&line(v)),'script')
    check(p.references.some(s=>s!=='original'),'source required')
    check(Math.hypot(p.x+1743,p.z+118)>p.radius+210,'memorial quiet zone')
  }
  if(p.visual!==undefined){
    const v=p.visual
    check(fields(v,'vertices faces yaw scale offset color')&&range(v.yaw,-360,360)&&range(v.scale,.01,10)&&range(v.offset,-2,5)&&/^#[a-f\d]{6}$/i.test(v.color)&&typeof v.color==='string','transform')
    mesh(v,v.scale)
  }
}
function read(dir){
  const path=dir+'/manifest.json'
  check(!lstatSync(dir).isSymbolicLink()&&['manifest.json','audio.mp3,manifest.json'].includes(readdirSync(dir).join()),'expected manifest.json and optional audio.mp3')
  const s=lstatSync(path)
  check(s.isFile()&&!(s.mode&0o111)&&s.size<=16384,'file type or size')
  return JSON.parse(readFileSync(path,'utf8'))
}
export function discover(root='attractions',demo=false){
  check(lstatSync(root).isDirectory(),'unsafe root')
  const packs=[]
  for(const city of readdirSync(root).sort()){
    const base=root+'/'+city
    check(city==='washington'&&lstatSync(base).isDirectory(),'city')
    for(const id of readdirSync(base).sort()){
      check(slug(id),'unsafe id')
      try{
        const p=read(base+'/'+id)
        check(p.id===id&&p.city===city,'duplicate or misplaced identity')
        packs.push(p)
      }catch(e){throw Error(id+' - '+e.message)}
    }
  }
  if(demo)packs.push(read('examples/marker'))
  validateCity(packs)
  return packs
}
export function validateCity(packs){
  check(packs.length<=64&&Buffer.byteLength(JSON.stringify(packs))<=131072,'city budget')
  const seen=new Set()
  for(const p of packs){
    try{validate(p)}catch(e){throw Error(p.id+' - '+e.message)}
    check(!seen.has(p.id)&&!seen.has(p.order),'duplicate id or order')
    seen.add(p.id)
    if(p.order)seen.add(p.order)
  }
}
export function convert(obj){
  const vertices=[],faces=[]
  for(const row of obj.split('\n')){
    const [kind,...parts]=row.trim().split(/\s+/)
    if(kind==='v')vertices.push(parts.map(Number))
    else if(kind==='f')faces.push(parts.map(s=>Number(s.split('/')[0])-1))
    else check(!kind||kind.startsWith('#')||['o','g','s','vn','vt'].includes(kind),'export without materials or curves')
  }
  return {vertices,faces}
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
  const [cmd,id,file]=process.argv.slice(2)
  if(cmd){
    check(slug(id),'unsafe id')
    const dir='attractions/washington/'+id
    check(lstatSync('attractions').isDirectory()&&lstatSync('attractions/washington').isDirectory(),'city')
    const p=cmd==='new'?read('examples/marker'):read(dir)
    if(cmd==='new'){
      p.id=id
      check(line(file),'provide your author name')
      p.author=file
    }else{
      check(cmd==='import'&&p.visual,'use new or import with a visual')
      Object.assign(p.visual,convert(readFileSync(file,'utf8')))
    }
    validate(p)
    const data=JSON.stringify(p)+'\n'
    check(Buffer.byteLength(data)<=16384,'file size')
    if(cmd==='new')mkdirSync(dir)
    writeFileSync(dir+'/manifest.json',data)
  }
  for(const p of discover())console.log(p.id,Buffer.byteLength(JSON.stringify(p)),'compact bytes',p.visual?.faces.length||0,'triangles')
}
