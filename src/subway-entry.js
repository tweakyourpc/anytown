import {K,lit,metal,surface} from './mesh.js'

// A New York subway entrance at street level: green railings around the stairs,
// a globe lamp on each side and black signs with the routes. Drawn with the
// street, so every entrance is there; the real stairs open at the nearest one.
export const wellHalf=1.15,wellEnd=6.6
const green=metal('#1f5138'),stone=surface('#a7a297',K.stone),black='#121315'
export function drawSubwayEntry(f,o,book,lod){
  const {name,routes}=o.station,side=wellHalf+.13
  f.box(0,.077,.95,3.1,.155,1.9,stone,true)
  // The nearest entrance cuts this cover away and shows its stairs.
  f.flat(0,.2,-wellEnd/2,wellHalf*2,wellEnd,'#0a0b0c')
  const fence=(q,w)=>{
    q.box(0,.17,0,w,.34,.2,stone,true)
    q.box(0,1.2,0,w,.07,.07,green);q.box(0,.46,0,w,.045,.045,green)
    const step=lod?.62:.155,n=Math.floor(w/step)
    if(lod<2)for(let i=1;i<n;i++)q.box((i/n-.5)*w,.82,0,lod?.05:.026,.74,.026,green)
    for(const s of [-1,1])q.box(s*(w/2-.05),.72,0,.12,1.24,.12,green,true)
  }
  for(const s of [-1,1])fence(f.at(s*side,0,-wellEnd/2-.05,Math.PI/2),wellEnd+.1)
  fence(f.at(0,0,-wellEnd-.12),side*2)
  for(const s of [-1,1]){
    f.cyl(s*side,1.5,.02,.055,3,green,lod?6:10)
    f.cyl(s*side,3.02,.02,.13,.09,green,lod?6:10)
    f.ball(s*side,3.26,.02,.23,.23,.23,lit('#58d58c',1.15),lod?7:14,lod?4:9)
    if(!lod)f.box(s*side,3.25,.02,.475,.035,.475,green)
    f.pool(s*side,1.2,4.6,'#a5ffc4',.6)
    f.glow(s*side,3.26,.02,'#7df0ad',1.7,.5)
  }
  if(lod>1)return
  const sign=(q,w,h)=>{
    q.box(0,0,0,w,h,.09,black);q.box(0,h/2-.035,.047,w-.05,.02,.004,'#f4f4f0')
    book.write(q,0,h*.17,.052,w-.16,h*.42,name,black,'#f7f7f3','bold','',.75)
    const n=Math.min(routes.length,11),d=Math.min(h*.34,(w-.2)/n)
    for(let i=0;i<n;i++)book.route(q,(i-(n-1)/2)*d*1.12,-h*.27,.052,d,routes[i])
  }
  const over=f.at(0,2.4,.02)
  sign(over,side*2-.1,.62)
  if(lod)return
  sign(over.at(0,0,0,Math.PI),side*2-.1,.62)
  for(const s of [-1,1])sign(f.at(s*(side+.12),.8,-1.75,s*Math.PI/2),2.5,.6)
  sign(f.at(0,.8,-wellEnd-.25,Math.PI),2.1,.56)
}
