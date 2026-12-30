import {K,surface} from './mesh.js'

// Below the Statue of Liberty: Fort Wood, a star with eleven points as OpenStreetMap has it, a stepped foundation up to 65 ft,
// and Richard Morris Hunt's granite pedestal, 89 ft high, 62 ft wide at its foot and 39 ft at its top. Four equal sides.
const raw=[[-42.5,-2.4],[-51.1,-16.4],[-36.6,-24.6],[-39.3,-39],[-27.5,-36.3],[-23,-39.9],[-21.2,-51.3],[-8,-44],[6,-52.6],[14.6,-39],[28.2,-41.3],[25.9,-25.9],[41.8,-23.2],[34.1,-9.6],[45.4,7.1],[30.4,12.6],[25.5,38.4],[-.4,32.5],[-12.6,43.8],[-23,28],[-38.4,29.8],[-34.8,14.4],[-51.1,10.3]]
const c=Math.cos(.582),s=Math.sin(.582)
export const star=raw.map(([x,z])=>[x+2.6,z+5.8]).map(([x,z])=>({x:c*x-s*z,z:s*x+c*z}))
const inward=k=>star.map(p=>({x:p.x*k,z:p.z*k}))
const granite=(color,p=.5)=>surface(color,K.litstone,p),pale='#c3b5a3',warm='#b3a390',dark='#1b1a19'
export const wall=6.1

// One side of a block that leans in: half widths below and above.
const slope=(f,y0,a,y1,b,m)=>f.face([[-a,y0,a],[a,y0,a],[b,y1,b],[-b,y1,b]],m)
const ledge=(f,y,a,h,m)=>{f.face([[-a,y,a],[a,y,a],[a,y+h,a],[-a,y+h,a]],m);f.face([[-a,y+h,a],[a,y+h,a],[0,y+h,0]],m);f.face([[a,y,a],[-a,y,a],[0,y,0]],m)}

export function pedestal(far,near){
  const old=granite('#9c9283',1.16),grass=surface('#6f8f47',K.grass)
  // The fort: a wall of granite with a lip, a walk behind it and grass inside.
  const f=far
  f.prism(star,-1.5,wall+1.5,old,granite('#a79d8d',.12));f.prism(inward(1.018),wall-.55,.42,granite('#b5ab9b',.18));f.prism(inward(.93),wall,.05,grass,grass)
  for(let i=0;i<star.length;i++){const a=star[i],b=star[(i+1)%star.length],k=.985,m=.955,e=[a,b].map(p=>[p.x*k,p.z*k]),g=[a,b].map(p=>[p.x*m,p.z*m]);
    f.face([[e[0][0],wall,e[0][1]],[e[1][0],wall,e[1][1]],[e[1][0],wall+1,e[1][1]],[e[0][0],wall+1,e[0][1]]],old);f.face([[g[1][0],wall,g[1][1]],[g[0][0],wall,g[0][1]],[g[0][0],wall+1,g[0][1]],[g[1][0],wall+1,g[1][1]]],old)
    f.face([[e[0][0],wall+1,e[0][1]],[e[1][0],wall+1,e[1][1]],[g[1][0],wall+1,g[1][1]],[g[0][0],wall+1,g[0][1]]],old)}
  // Terraces with wide stairs in front and behind.
  const terrace=granite('#ada18f',1.3)
  f.box(0,(wall+11.4)/2,0,30.4,11.4-wall,31,terrace);f.box(0,11.55,0,31.2,.3,31.8,granite(pale,.35))
  for(const q of [f.at(),f.at(0,0,0,Math.PI)])for(let i=0;i<14;i++){const y=11.4-(i+1)*.36;q.box(0,(wall+y)/2,15.5+.3+i*.46,14,y-wall,.46+.02,terrace)}
  for(let k=0;k<4;k++){
    const q=f.at(0,0,0,k*Math.PI/2),n=near.at(0,0,0,k*Math.PI/2),stone=granite(pale,.52),rough=granite(warm,1.46)
    // The top of the foundation, in three steps.
    slope(q,11.7,13.9,14.4,13.1,terrace);ledge(q,14.4,13.1,.25,rough);slope(q,14.65,12.2,17.2,11.4,terrace);ledge(q,17.2,11.4,.25,rough);slope(q,17.45,10.7,19.5,10.1,terrace);ledge(q,19.5,10.1,.35,rough)
    // Foot, then the leaning wall of rough blocks with a door.
    ledge(q,19.85,9.45,1,stone);ledge(q,20.85,9.15,.6,stone);slope(q,21.45,8.85,30.2,7.95,rough)
    const lean=y=>8.85-(y-21.45)*(.9/8.75)
    q.box(0,23.3,lean(23.3)+.02,2.9,3.9,.5,stone);q.box(0,25.55,lean(25.5)+.12,3.5,.5,.7,stone);n.box(0,23.1,lean(23.1)+.26,1.7,3.2,.06,surface(dark))
    for(const y of [23.2,24.95,26.7,28.45])n.box(0,y,lean(y)+.01,lean(y)*2+.05,.09,.05,granite('#94866f',.35))
    // Ten round shields under a ledge.
    ledge(q,30.2,8.25,.35,stone);slope(q,30.55,7.9,32.3,7.8,stone);ledge(q,32.3,8.45,.45,stone)
    for(let i=0;i<10;i++){const x=(i-4.5)*1.52;for(const [r,z,m] of [[.56,7.93,rough],[.44,8.02,stone]]){const ring=Array.from({length:14},(_,j)=>[x+Math.sin(j/14*Math.PI*2)*r,31.43+Math.cos(j/14*Math.PI*2)*r]);for(let j=0;j<14;j++){const a=ring[j],b=ring[(j+1)%14];n.face([[x,31.43,z],[b[0],b[1],z],[a[0],a[1],z]],m);n.face([[a[0],a[1],z],[b[0],b[1],z],[b[0],b[1],z-.2],[a[0],a[1],z-.2]],m)}}}
    // The loggia: solid corners, and between them pillars before a dark hall, with a balcony.
    const a=7.55,b=6.95,y0=32.75,y1=41.3,wide=y=>a+(b-a)*(y-y0)/(y1-y0),gap=3.75
    for(const e of [-1,1]){
      const p=[[e*gap,y0,wide(y0)],[e*wide(y0),y0,wide(y0)],[e*wide(y1),y1,wide(y1)],[e*gap,y1,wide(y1)]];q.face(e>0?p:[p[1],p[0],p[3],p[2]],rough)
      const i=[[e*gap,y0,wide(y0)],[e*gap,y0,wide(y0)-2.2],[e*gap,y1,wide(y1)-2.2],[e*gap,y1,wide(y1)]];q.face(e>0?[i[1],i[0],i[3],i[2]]:i,rough)
      for(let j=0;j<6;j++)n.box(e*(gap+.55),33.6+j*1.36,wide(33.6+j*1.36)+.03,1.02,.98,.2,stone)
      for(let j=0;j<6;j++)n.box(e*(wide(33.6+j*1.36)-.62),33.6+j*1.36,wide(33.6+j*1.36)+.03,1.2,.98,.2,stone)
    }
    q.face([[-gap,y0,5.1],[gap,y0,5.1],[gap,y1,4.9],[-gap,y1,4.9]],surface('#3a352f',K.litstone,.3))
    for(const x of [-2.2,0,2.2])n.box(x,36.3,5.16,1.05,4.6,.05,surface(dark))
    for(const x of [-3.35,-1.15,1.15,3.35]){q.box(x,36.7,wide(36.7)-.55,.74,6.2,.8,stone);q.box(x,39.95,wide(40)-.5,.98,.36,1,stone);q.box(x,33.55,wide(33.5)-.5,.98,.5,1,stone)}
    q.box(0,40.7,wide(40.7)-.55,gap*2,1.25,1.1,stone)
    q.box(0,32.95,a+.35,8.9,.4,1.5,stone);q.box(0,34.15,a+1,8.9,.16,.24,stone);for(let i=0;i<19;i++)n.box((i-9)*.47,33.6,a+1,.17,.95,.17,stone);for(const e of [-1,1])q.box(e*4.35,33.7,a+.95,.42,1.15,.42,stone)
    // Frieze, cornice and the deck people walk around at her feet.
    slope(q,41.3,7,42.6,6.95,stone);for(let i=0;i<13;i++)n.box((i-6)*1.06,42.15,7.02,.5,.72,.16,rough);ledge(q,42.6,7.35,.3,stone);ledge(q,42.9,7.75,.42,stone)
    slope(q,43.32,6.7,45,6.45,rough);ledge(q,45,6.8,.3,stone);q.box(0,45.75,6.55,13.2,.9,.24,stone);ledge(q,46.2,6.66,.16,stone)
    slope(q,45.3,5.6,46.5,5.4,stone);ledge(q,46.5,5.55,.44,stone)
  }
}
