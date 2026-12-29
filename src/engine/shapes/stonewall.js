// Quality 74.5
export const title='Stone guard wall'
export default k=>{
  const stoneColors=['#7a7a7a','#8a8580','#6d6d6d','#908a82','#757068','#827d75','#68635e','#8e8880'],mortar=k.stone('#959590'),cap=k.stone('#a0a0a0'),core=k.block({name:'mortar',m:mortar,wide:3.0003,tall:.8541,deep:.3933}),capHeight=.1,capDeep=.64
  for(let i=0;i<5;i++){const xPos=-1.5+(i+.5)*.6;k.block({name:'cap',m:cap,wide:.59,tall:capHeight,deep:capDeep,to:core,side:'top',right:xPos,ahead:.0201})}const courses=[{y:0,h:.2},{y:.2,h:.2},{y:.4,h:.2},{y:.6,h:.2},{y:.8,h:.05}]
  let stoneCount=0
  for(let c=0;c<courses.length;c++){const cy=courses[c].y,ch=courses[c].h;let xPos=-1.5;c%2===1&&(xPos+=.125);for(let i=0;i<24;i++){const w=k.vary(stoneCount,.25,.3);if(xPos+w>1.5)break;const h=k.vary(stoneCount+100,ch*.9,ch*1.1),d=k.vary(stoneCount+200,.1,.15),colorIdx=stoneCount%stoneColors.length,m=k.paint(stoneColors[colorIdx]),gap=.015,yCenter=cy+h/2;k.block({name:'stone',m,wide:w,tall:h,deep:d,to:core,side:'front',right:xPos+w/2,ahead:.3+d/2,height:yCenter}),xPos+=w+gap,stoneCount++}}return core
}
