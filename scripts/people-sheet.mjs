// Pictures of the people: a crowd, faces close up, and everybody aboard the boats: node scripts/people-sheet.mjs FOLDER
import {mkdirSync,writeFileSync} from 'node:fs'
import {studio} from './studio.mjs'
const [dir='renders/people']=process.argv.slice(2);mkdirSync(dir,{recursive:true})
await studio(`import {personMesh} from './src/people.js'
import {vehicleMesh} from './src/vehicles.js'
import {Surfaces} from './src/surfaces.js'
const person=(i,o={})=>{const m=personMesh({id:'local '+i,dress:['light','','heavy'][i%3],speed:0,...o},material);m.userData.pose(i*1.7);return m}
window.crowd=()=>{const b=board(6,3,280,360);for(let i=0;i<12;i++)b.add(look(person(i),{w:280,h:360,from:[.35,.12,1],at:[0,.88,0],far:4.6}));for(let i=0;i<6;i++)b.add(look(person(i),{w:280,h:360,from:[.4,.05,1],at:[0,1.62,0],far:1.25}));return b.url()}
window.boats=()=>{const b=board(3,3,560,380);for(const [t,far,y,z] of [['runabout',7,.7,-.5],['pontoon',11,1,0],['cruiser',14,2.6,-1.5],['sailboat',9,1,-2.8],['trawler',10,1.4,-4],['kayak',5.5,.5,0],['canoe',6.5,.6,0],['inflatable',4.5,.5,0],['raft',6,.5,0]]){
  const m=vehicleMesh({id:'b'+t,type:t,ai:true,boat:true,shade:.62,color:'#b8382f',dress:'light',stroke:1,pull:.6},material,null,true);m.userData.pose(1);b.add(look(m,{w:560,h:380,from:[1,.55,.75],at:[0,y,z],far:far*1.35}),t)}return b.url()}`.replace("import {Surfaces} from './src/surfaces.js'\n",''),async p=>{
  for(const n of ['crowd','boats'])try{writeFileSync(dir+'/'+n+'.jpg',Buffer.from((await p.evaluate(n=>window[n](),n)).split(',')[1],'base64'))}catch(e){console.log(n,'FAILED',e.message.slice(0,500))}
})
