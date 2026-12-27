// Delicate Arch, Arches National Park: 16 m of freestanding sandstone. The example that
// PLACES.md takes apart line by line, so it stays short.
import {K,surface} from './mesh.js'
import {random} from './math.js'

// The outline, as seen by someone facing the La Sal Mountains, in metres: across, up, half
// width of the rock, half depth. It starts below the ground, which is never level.
const outline=[[-7.2,-7,3,2.6],[-6.8,0,2.1,1.9],[-6.7,3.6,2,1.8],[-6.6,5.9,1.45,1.4],[-6.6,6.8,1.1,1.15],[-6.3,8.6,1.55,1.5],[-5.6,10.9,1.8,1.65],[-3.9,12.6,1.7,1.7],[-1.5,13.1,1.5,1.7],
  [.7,12.3,1.75,1.75],[2.1,10.2,2.05,1.85],[3.3,7.6,2.6,2],[4.4,4,3.4,2.2],[4.9,.6,4.1,2.5],[5.6,-7,5.6,3.6]]
// Beds of Entrada sandstone from the ground up: height of the top, colour.
const beds=[[.5,'#a9714f'],[3.4,'#b9714a'],[5,'#c07a50'],[5.7,'#c98c62'],[7.4,'#b86c45'],[10.2,'#bd744b'],[11,'#c68258'],[13.6,'#b56a45'],[99,'#a9623f']].map(([top,c])=>[top,surface(c,K.stone)])
const bed=y=>beds.find(b=>y<b[0])[1]
const around=14,smooth=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)

function build(f){
  const r=random('delicate'),rings=[]
  for(let i=0;i<outline.length-1;i++)for(let k=0;k<4;k++){
    const p=j=>outline[Math.max(0,Math.min(outline.length-1,i+j))]
    rings.push([0,1,2,3].map(n=>smooth(p(-1)[n],p(0)[n],p(1)[n],p(2)[n],k/4)))
  }
  const skin=rings.map(([x,y,w,d],i)=>{
    const a=rings[Math.max(0,i-1)],b=rings[Math.min(rings.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]),tx=(b[0]-a[0])/l,ty=(b[1]-a[1])/l,worn=r.range(.95,1.04)
    return Array.from({length:around+1},(_,k)=>{
      const t=k%around/around*Math.PI*2,c=Math.cos(t),s=Math.sin(t),q=(1+.07*Math.sin(t*3+i*.35)+.04*Math.sin(t*5-i*.8))*worn
      return {at:[x+ty*c*w*q,y-tx*c*w*q,s*d*q],n:[ty*c,-tx*c,s]}
    })
  })
  for(let i=1;i<skin.length;i++)for(let k=0;k<around;k++){
    const four=[skin[i-1][k],skin[i-1][k+1],skin[i][k+1],skin[i][k]]
    f.face(four.map(p=>p.at),bed((four[0].at[1]+four[2].at[1])/2),undefined,four.map(p=>p.n))
  }
  // The flat cap of harder rock, in three uneven slabs with broken edges.
  for(const [x,y,w,d,h,c] of [[-2.1,14,7.2,3,.55,'#b5704b'],[-1.9,14.55,8.3,3.6,.75,'#a3603f'],[-2.5,15.3,6.6,3,.6,'#b06c48']]){
    const edge=Array.from({length:13},(_,k)=>{
      const t=-k/13*Math.PI*2,c=Math.cos(t),s=Math.sin(t),q=r.range(.9,1.04)/Math.max(Math.abs(c),Math.abs(s))**.6
      return {x:x+c*q*w/2,z:s*q*d/2}
    })
    f.prism(edge,y,h,surface(c,K.stone))
  }
}

export const delicateArch={
  name:'Delicate Arch',at:[38.743517,-109.499341],
  // The front faces the bowl to the north-west, where the trail ends.
  yaw:-Math.PI*3/4,
  // Where a visitor stands: metres across and in front.
  stand:[2,34],
  // No bushes this close, and what one cannot walk through: across, front, width, depth, height.
  clear:16,solids:[[-6.8,0,4,3.6,14],[4.9,0,8,4.6,14]],
  build
}
