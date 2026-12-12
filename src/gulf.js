import {K,surface,tint} from './mesh.js'
import {TAU} from './math.js'

// Each frond bends in two places and folds down on both sides of the rib.
export function palm(f,h,r,lod){
  const bark=surface('#887055',K.bark),d=h*.027,lean=r.range(-.12,.12)*h
  const n=lod?6:9
  f.tube([0,0,0],[lean*.65,h*.65,0],d,bark,n,d*.65,false)
  f.tube([lean*.65,h*.65,0],[lean,h,0],d*.65,bark,n,d*.78,false)
  f.shade(0,0,2,1.9,.53)
  const width=Math.min(2.95,h*.47)
  if(!lod){
    for(let i=0;i<6;i++)f.cyl(lean*(1-.026*i),h-h*.026*i,0,d*1.04,.127,'#706043',7,d*.69,false)
  }
  const count=lod===2?8:lod?12:18
  const start=r()*TAU
  for(let i=0;i<count;i++){
    const p=f.at(lean,h,0,start+i*2.4)
    const l=width*r.range(.73,1.14),u=i/count,tip=u*1.64-.9
    const c=tint(u<.22?'#697033':u>.75?'#9da442':'#537731',r.range(.84,1.17))
    const end=l*(1-.66*u*u)
    const a=[0,0,0],b=[0,l*(.21+tip*.42),end*.47],e=[0,l*tip,end]
    for(const s of [-1,1]){
      const m=[s*l*(lod?.2:.138),b[1]-.14,b[2]]
      p.face([a,b,m],c)
      p.face([b,e,m],tint(c,.87))
      if(!lod)for(let j=0;j<5;j++){
        const t=j*.18,y=b[1]+(e[1]-b[1])*t,z=b[2]+(end-b[2])*t
        p.face([[0,y,z],[s*l*(.22-.14*t),y-l*.14,z+l*.17],[0,y+(e[1]-b[1])*.155,z+(end-b[2])*.155]],c)
      }
    }
  }
}
export function liveOak(f,h,r,lod){
  const trunk=surface('#62503c',K.bark)
  f.cyl(0,h*.21,0,h*.043,h*.42,trunk,7,h*.029)
  f.shade(0,0,h*1.23,h*1.22,.74)
  for(let i=0;i<(lod===2?4:7);i++){
    const p=f.at(0,0,0,i*2.4),t=i/7,d=h*(.43-.26*t),y=h*(.54+.38*t)
    if(lod!==2)p.tube([0,h*.31,0],[d*.95,y,0],h*.023,trunk,5,h*.009,false)
    const c=tint('#496533',r.range(.83,1.38))
    p.ball(d,y,0,h*.356,h*.203,h*.343,c,lod?5:7,lod?3:4,false)
    if(!lod)for(let k=0;k<6;k++){
      p.at(d+r.range(-.31,.31)*h,y-h*.09,r.range(-.26,.26)*h,k*1.3)
        .panel(0,0,0,h*.45,h*.37,surface(c,K.leaf,1))
    }
  }
}

export function shrub(f,x,z,w,h,lod){
  f.box(x,h*.57,z,w,h*.85,.72,'#416237',true)
  f.shade(x,z,w*1.22,1.1,.77)
  if(!lod)for(let i=0;i<w;i+=.54){
    const a=x-w/2+i+.18
    f.ball(a,h*.85,z,.46,h*.31,.458,'#587b36',5,3,false)
    f.panel(a,h*.57,z+.35,.8,h*1.14,surface('#537635',K.leaf,1))
  }
}
