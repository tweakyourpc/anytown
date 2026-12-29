// Quality 65.7
export const title='Bass Harbor Head Light'
export default k=>{
  const white=k.paint('#f0f0f0'),black=k.paint('#1a1a1a'),red=k.paint('#8b0000'),dark=k.paint('#222222'),wood=k.wood('#8b5a2b'),brick=k.paint('#a0826d'),glass=k.glass(),light=k.light('#ffe2b0'),foundation=k.block({name:'tower',to:k.ground,right:-.6628,ahead:0,height:0,wide:1.2,tall:.2,deep:1.2,m:brick}),tower=k.turned({name:'tower',to:foundation,side:'top',height:.1,m:white,profile:[[.01,0],[.01,.6],[1.8,.6],[1.8,.55],[.01,.55],[.01,0]]}),gallery=k.turned({name:'gallery',to:tower,side:'top',height:1.9,m:black,profile:[[.02,0],[.02,.7],[.04,.7],[.04,.65],[.02,.65],[.02,0]]})
  for(const o of k.around(12,.62))k.turned({name:'rail',to:gallery,side:'top',...o,m:black,profile:[[.003,0],[.003,.008],[.4,.008],[.4,.006],[.003,.006],[.003,0]]})
  k.pipe({name:'rail',to:gallery,side:'top',radius:.015,m:black,path:k.around(12,.62).map(o=>[Math.cos(o.angle)*.62,.42,Math.sin(o.angle)*.62])})
  const lanternBase=k.turned({name:'lantern',to:gallery,side:'top',height:1.94,m:black,profile:[[0,.02],[.5,.02],[.5,.4],[.45,.4],[.45,.02],[0,.02]]})
  k.pipe({name:'lantern',to:lanternBase,side:'top',radius:.42,m:glass,path:[[0,.42,0],[0,1.2,0]]}),k.pipe({name:'lantern',to:lanternBase,side:'top',radius:.1,m:light,path:[[0,.5,0],[0,.8,0]]}),k.pipe({name:'lantern',to:lanternBase,side:'top',radius:.02,m:black,path:[[0,1.2,0],[0,1.3,0]]})
  const dome=k.turned({name:'dome',to:lanternBase,side:'top',height:3.14,m:black,profile:[[.01,0],[.01,.45],[.4,.45],[.6,.3],[.7,.1],[.75,0]]}),house=k.block({name:'house',to:k.ground,right:.6171,ahead:0,height:0,wide:1.6,tall:.8,deep:1.0103,m:white}),roof=k.sheet({name:'roof',to:house,side:'top',height:.8,outline:[[-.85,0],[-.85,-.5],[0,.4],[.85,-.5],[.85,0],[0,.5]],thick:.05,facing:'front',m:red}),chimney=k.block({name:'chimney',to:house,side:'top',right:.5,ahead:.2,height:1.2,wide:.3,tall:.6,deep:.3,m:brick})
  k.block({name:'chimney',to:chimney,side:'top',right:0,ahead:0,height:.6,wide:.35,tall:.05,deep:.35,m:black})
  const walkway=k.block({name:'walkway',to:tower,side:'right',right:.5514,ahead:0,height:.4,wide:1.3,tall:.25,deep:.6,m:white}),walkRoof=k.block({name:'roof',to:walkway,side:'top',right:0,ahead:0,height:.25,wide:1.3,tall:.15,deep:.7,m:red})
  for(let i=0;i<4;i++)k.pipe({name:'bar',to:walkway,side:'bottom',right:-.5+i*.35,ahead:0,radius:.02,m:black,path:[[0,0,0],[0,-.25,0]]})
  for(let i=0;i<3;i++)k.block({name:'window',to:house,side:'front',right:-.4+i*.4,ahead:0,height:.4,wide:.2,tall:.3,deep:.05,m:dark}),k.block({name:'window',to:house,side:'front',right:-.4+i*.4,ahead:0,height:.4,wide:.2244,tall:.32,deep:.02,m:white})
  k.block({name:'window',to:house,side:'right',right:0,ahead:.2,height:.4,wide:.2,tall:.3,deep:.05,m:dark}),k.block({name:'window',to:house,side:'right',right:0,ahead:.2,height:.4,wide:.2244,tall:.32,deep:.02,m:white})
  for(let i=0;i<2;i++)k.block({name:'window',to:walkway,side:'front',right:-.4+i*.8,ahead:0,height:.4,wide:.15,tall:.2,deep:.05,m:dark})
}
