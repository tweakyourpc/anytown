// Pictures of the four-legged animals, standing, close up, grazing and in every gait: node scripts/beast-sheet.mjs FOLDER [SPECIES...]
import {mkdirSync,writeFileSync} from 'node:fs'
import {species} from '../src/species.js'
import {studio} from './studio.mjs'
const [dir='renders/beasts',...only]=process.argv.slice(2);mkdirSync(dir,{recursive:true})
await studio(`import {beastMesh,rigOf} from './src/beasts.js'
import {strideAt} from './src/gait.js'
import {species} from './src/species.js'
window.sheet=(id,breed)=>{
  const spec=species[id],S=spec.tall,start=performance.now(),b=board(4,4,420,340),H=spec.head,mouth=H.at(-1),long=(mouth[0]-(spec.trunk||spec.body)[0][0])/S,mid=[0,.6*S,(mouth[0]+(spec.trunk||spec.body)[0][0])/2]
  const still={ridden:true},make=(v,odo,time=0)=>{const a={id:id+3,type:id,phase:0,odo:0,speed:0,breed,...v},m=beastMesh(a,spec,material);m.userData.pose(0);if(odo){a.odo=odo;m.userData.pose(.05)}for(let t=0;t<time;t+=.1)m.userData.pose(t);window.size=m.geometry.attributes.position.count+' points, '+m.geometry.index.count/3+' triangles';return m}
  const far=Math.max(1.5,long*1.02)*S*2.3
  b.add(look(make(still),{from:[1,.12,.04],at:mid,far}),id)
  b.add(look(make(still),{from:[.62,.28,1],at:mid,far}));b.add(look(make(still),{from:[-.7,.35,-1],at:mid,far}))
  const e=spec.eye,f=[0,(e[1]+mouth[1])/2,(e[2]+mouth[0])/2],n=Math.hypot(e[1]-mouth[1],e[2]-mouth[0])
  b.add(look(make(still),{from:[1,.1,.5],at:f,far:n*5.2}),'close')
  b.add(look(make({},0,Number(${process.env.MEAL||9})),{from:[1,.2,.35],at:mid,far}),'grazes')
  b.add(look(make(still),{from:[.12,.15,1],at:mid,far}),'ahead')
  const L=rigOf(spec).leg,g=Math.sqrt(9.81*L)
  for(const [n,s,parts] of [['walk',.45,[.05,.3,.55,.8]],['trot',1.1,[.05,.3,.55]],['gallop',2.4,[.05,.3,.55]]])for(const q of parts)b.add(look(make({ridden:true,speed:s*g},q*strideAt(s*g,L).long),{from:[1,.12,.04],at:mid,far}),n)
  window.size+=', '+Math.round(performance.now()-start)+' ms'
  return b.url()
}`,async p=>{
  for(const id of only.length?only:Object.keys(species)){
    const [name,breed]=id.split(':')
    try{writeFileSync(dir+'/'+id.replace(':','-')+'.jpg',Buffer.from((await p.evaluate(([n,b])=>window.sheet(n,b),[name,breed?Number(breed):undefined])).split(',')[1],'base64'));console.log(id,await p.evaluate(()=>window.size))}
    catch(e){console.log(id,'FAILED',e.message.slice(0,400))}
  }
})
