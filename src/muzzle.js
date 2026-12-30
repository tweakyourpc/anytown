import {Vector3} from 'three'
import {K} from './mesh.js'
import {TAU,lerp} from './math.js'
import {blend,denser,rgb} from './skin.js'

// What makes a dog's face: a nose of its own, a mouth that opens and pants, and ears that fold over and hang.
export function muzzle(s,face,coat,head){
  const on=()=>[[head,1]],flat=color=>()=>rgb(color),jaw=rgb(coat.jaw||coat.under||coat.main),lip=rgb('#1e1514')
  const {nose,mouth}=face,nostril=nose.at(-2)
  s.tube(nose,14,14,(p,t,j,n)=>blend(rgb('#171414'),rgb('#37302f'),n[1]>60?.8:0),on,0,.86,{kind:K.paint})
  for(const side of [-1,1])s.ball(side*nostril[2]*.62,nostril[1]-nostril[4]*.05,nostril[0]+.001,nostril[2]*.25,'#050404',head,0,8)
  if(!mouth)return
  s.tube(mouth.inside,10,12,flat('#2a1214'),on)
  // The lower jaw has a dark lip all around its upper edge.
  s.tube(mouth.jaw,16,14,(p,t,j,n)=>blend(jaw,lip,n[1]>18?1:0),on,0,.9,{kind:K.fur,plain:true})
  s.tube(mouth.tongue,22,10,(p,t)=>blend(blend(rgb('#e58d97'),rgb('#c9626f'),1-t),rgb('#b9525f'),Math.abs(p[0])<.0016?.7:0),on,0,.8,{kind:K.paint})
}
// The line of an ear: [side, y, z, half width] from its root to its tip.
export function hangingEar(s,rows,bone,side,outer,inner){
  const line=denser(rows,11),v=(a,b)=>new Vector3(side*(b[0]-a[0]),b[1]-a[1],b[2]-a[2]).normalize()
  const leaf=line.map(([x,y,z,w],i)=>{
    // It is turned a little, so that one sees it from the front, too.
    const up=v(line[Math.max(0,i-1)],line[Math.min(10,i+1)]),across=new Vector3(-side*.62,0,.78)
    across.addScaledVector(up,-up.dot(across)).normalize()
    const deep=up.clone().cross(across),thick=lerp(.0065,.003,i/10)
    return Array.from({length:12},(_,j)=>{const a=TAU*j/12,e=Math.sin(a)*w,o=Math.cos(a)*thick-side*.12*w*Math.sin(a)**2;return [side*x+across.x*e+deep.x*o,y+across.y*e+deep.y*o,z+across.z*e+deep.z*o]})
  })
  s.grid([leaf[0].map(()=>[side*line[0][0],line[0][1],line[0][2]]),...leaf,leaf[10].map(()=>[side*line[10][0],line[10][1],line[10][2]])],(p,q,j,n)=>blend(outer,inner,n[0]*side>20?.8:0),()=>[[bone,1]],{kind:K.fur,plain:true})
}
