import {direction,forward,random} from './math.js'
import {lit,metal} from './mesh.js'

// A separate world lets the stock driving physics run without mutating the county.
export function circuit(){
  const points=[],props=[],rng=random('Mill Road circuit')
  const r=78
  for(const side of [1,-1]){
    for(let i=0;i<=40;i++){
      const a=Math.PI*i/40
      points.push({x:side*r*Math.cos(a),z:side*(130+r*Math.sin(a))})
    }
  }
  points.push(points[0])
  for(let i=1;i<points.length;i++){
    const a=points[i-1],yaw=direction(a,points[i])
    const straight=i===41||i===82
    const count=straight?40:1
    for(let j=0;j<count;j++){
      const p=forward(a,yaw,j*6.5)
      for(const side of [1,-1]){
        if(!straight)props.push({type:'kerb',...forward(p,yaw,3.06,side*6.6),yaw})
        if(j%3===0&&rng()<.77)props.push({type:'tree',...forward(p,yaw,0,side*rng.range(16,52)),size:rng.range(4,11)})
      }
    }
  }
  props.push({type:'startLine',x:r,z:-30,yaw:Math.PI},{type:'tower',x:-24,z:68},{type:'windmill',x:21,z:-65})
  const spawn={x:r,z:-70,yaw:0}
  return {id:'foundry-track',name:'Foundry · Mill Road circuit',zone:'America/Chicago',lat:40.978,lon:-91.551,
    limit:{x0:-155,z0:-275,x1:155,z1:275},roads:[{name:'Test drive',width:13,oneway:1,points}],
    buildings:[],signals:[],rides:[],lots:[],fields:[],groves:[],places:[],props,spawn,startCar:spawn}
}

export function drawCircuit(f,book,start){
  if(!start){
    for(let i=0;i<4;i++)f.box(0,.05,(i-1.5)*1.54,.91,.085,1.55,i%2?'#e14734':'#f7f2e6')
    return
  }
  for(const side of [-1,1])f.box(7.7*side,3,0,.46,6,.46,metal('#26384c'))
  f.box(0,5.65,0,16,1.62,.52,metal('#132439'))
  f.box(0,4.83,0,16,.09,.54,lit('#ffbc4e'))
  book.write(f,0,5.65,.28,15,1.48,'MILL ROAD   /   TEST CIRCUIT','#132439','#fff1ce','bold','',.9,true)
  for(let i=0;i<26;i++)for(let j=0;j<2;j++)
    f.flat((i-12.5)*.5,.044,j*.5,.5,.5,(i+j)%2?'#f9f6eb':'#151921')
}
