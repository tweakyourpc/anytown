import {Batch,K,surface} from './mesh.js'
import {clamp,random,TAU} from './math.js'
import {blower} from './season.js'

export const collection=['Snowman','Santa Claus','Reindeer','Christmas tree','Ornament','Scarf penguin','Wrapped present','Holiday arch']
export const samples=['Deflated','Inflating','Fully inflated','Illuminated','Wind','Deflating']
const red='#d7233b',berry='#9f1633',white='#fff2d7',snow='#e9f5ff',ink='#192036'
const pine='#157354',mint='#32ad79',gold='#ffb72e',orange='#fc782d',teal='#138799'
const fabric=c=>surface(c,K.fabric)
const smooth=t=>(t=clamp(t),t*t*(3-2*t))
const patterns=new Map()

// A small pattern library in local metres. All eight silhouettes share the
// same stitched forms. Stage numbers identify sections fed by the blower.
function pattern(kind,far){
  const key=kind+(far?8:0)
  if(patterns.has(key))return patterns.get(key)
  const b=new Batch(),f=b.at(),parts=[]
  const stage=(n)=>parts.push([b.style.length,n])
  const puff=(x,y,z,w,h,d,c)=>{
    const small=Math.max(w,h,d)<.25
    f.ball(x,y,z,w,h,d,fabric(c),far?5:small?7:12,far?3:small?4:8)
  }
  const tube=(a,z,r,c,end=r)=>f.tube(a,z,r,fabric(c),far?5:8,end)
  const collar=(y,r,h,c,z=0)=>f.cyl(0,y,z,r,h,fabric(c),far?7:14)
  const loop=(x,y,z,w,h,c,thickness=.014)=>{
    if(far)return
    const at=a=>[x+Math.cos(a)*w,y+.009*Math.sin(3*a),z+Math.sin(a)*h]
    for(let i=0;i<14;i++)f.tube(at(i*TAU/14),at((i+1)*TAU/14),thickness,fabric(c),4,thickness,false)
  }
  const eyes=(y,z,x=.13)=>{
    for(const s of [-1,1]){
      puff(s*x,y,z,.048,.064,.029,ink)
      if(!far)puff(s*x+.012,y+.022,z+.026,.014,.015,.01,white)
    }
  }
  const scarf=(y,r)=>{
    collar(y,r,.17,red)
    puff(.2,y-.22,r-.023,.096,.31,.05,red)
    if(!far)for(const h of [.33,.39])puff(.2,y-h,r+.017,.089,.022,.02,white)
  }
  const star=(y,z,r)=>{
    for(let i=0;i<5;i++){
      const a=i*TAU/5
      tube([0,y,z],[Math.sin(a)*r,y+Math.cos(a)*r,z],r*.36,gold,.017)
    }
  }
  const ribbon=(y,c)=>{
    for(const s of [-1,1]){
      tube([0,y,0],[s*.35,y+.15,.017],.052,c,.085)
      tube([s*.35,y+.15,.017],[s*.26,y+.25,0],.085,c)
      tube([s*.26,y+.25,0],[0,y,0],.069,c)
    }
    puff(0,y+.07,.05,.108,.099,.125,c)
  }
  stage(0)
  if(kind===0){
    puff(0,.49,0,.57,.52,.51,snow)
    loop(0,.46,0,.565,.51,'#bdd6e0')
    stage(1)
    puff(-.017,1.09,0,.455,.46,.43,snow)
    for(const [y,z] of [[.69,.48],[.98,.424],[1.19,.42]])puff(-.025,y,z,.05,.054,.03,ink)
    stage(2)
    puff(0,1.68,0,.42,.403,.41,snow)
    scarf(1.38,.365);eyes(1.76,.39)
    tube([0,1.66,.39],[.046,1.637,.68],.078,orange,.009)
    if(!far)for(let i=-2;i<=2;i++)puff(i*.067,1.535+i*i*.012,.377,.023,.023,.022,ink)
    stage(3)
    collar(2.006,.45,.068,ink)
    f.cyl(-.028,2.185,0,.292,.34,fabric(ink),far?7:12,.312)
    collar(2.09,.31,.086,red)
    for(const s of [-1,1]){
      tube([s*.35,1.12,0],[s*.685,1.3+s*.16,.06],.069,'#78422c')
      puff(s*.697,1.33+s*.16,.06,.125,.162,.105,red)
      if(!far)puff(s*.599,1.34+s*.16,.14,.069,.074,.05,berry)
    }
  }else if(kind===1){
    for(const s of [-1,1])puff(s*.235,.16,.106,.223,.163,.292,ink)
    puff(0,.695,0,.568,.584,.476,red)
    loop(0,.337,0,.471,.39,white,.059)
    stage(1)
    puff(0,1.053,0,.473,.42,.4,red)
    collar(.743,.551,.136,ink)
    f.box(0,.744,.553,.214,.148,.035,fabric(gold))
    f.box(0,.744,.573,.129,.084,.023,fabric(ink))
    for(const s of [-1,1]){
      const y=1.001+s*.31
      tube([s*.356,1.14,0],[s*.64,y,.07],.185,red,.14)
      puff(s*.636,y,.073,.16,.146,.158,white)
      puff(s*.726,y+s*.121,.107,.127,.161,.128,pine)
    }
    stage(2)
    puff(0,1.58,0,.413,.406,.385,'#e8a06e')
    puff(0,1.289,.253,.399,.39,.235,white)
    puff(0,1.332,.471,.089,.057,.028,berry)
    for(const s of [-1,1]){
      puff(s*.16,1.428,.417,.19,.082,.077,snow)
      if(!far)puff(s*.237,1.553,.32,.074,.049,.058,'#d26253')
    }
    eyes(1.642,.354,.138);puff(0,1.52,.41,.089,.079,.082,'#f28e66')
    stage(3)
    tube([0,1.849,0],[-.15,2.235,0],.39,red,.186)
    tube([-.15,2.235,0],[-.494,2.033,.063],.181,red,.055)
    puff(0,1.843,0,.46,.115,.447,white)
    puff(-.507,1.987,.089,.127,.142,.128,white)
  }else if(kind===2){
    const fur='#b6693e',antler='#683921'
    for(const s of [-1,1])for(const z of [-.28,.24]){
      puff(s*.205,.354,z,.129,.36,.141,fur)
      puff(s*.205,.109,z,.146,.111,.15,antler)
    }
    puff(0,.737,-.066,.428,.445,.54,fur)
    stage(1)
    puff(0,1.112,.12,.281,.468,.27,fur)
    puff(0,.898,.339,.19,.301,.108,'#fbd7a4')
    collar(1.234,.303,.129,red,.13)
    puff(0,1.134,.421,.084,.092,.068,gold)
    stage(2)
    puff(0,1.577,.13,.425,.421,.388,fur)
    puff(0,1.488,.426,.298,.204,.229,'#ffda9e')
    eyes(1.695,.476,.155);puff(0,1.556,.625,.149,.128,.105,red)
    for(const s of [-1,1])puff(s*.432,1.747,.03,.21,.102,.089,fur)
    stage(3)
    for(const s of [-1,1]){
      tube([s*.169,1.825,0],[s*.39,2.208,0],.074,antler,.064)
      tube([s*.39,2.18,0],[s*.41,2.431,.043],.063,antler,.046)
      tube([s*.31,2.08,0],[s*.59,2.238,.043],.062,antler,.047)
      tube([s*.59,2.21,.043],[s*.62,2.36,.072],.048,antler,.039)
      if(!far)tube([s*.39,2.208,0],[s*.235,2.34,.012],.05,antler,.034)
    }
  }else if(kind===3){
    collar(.19,.307,.38,'#93502f')
    for(let i=0;i<3;i++){
      stage(i)
      const r=.695-i*.13,y=.37+i*.487
      f.cyl(0,y+.39,0,r,.792,fabric(i===1?mint:pine),far?7:14,.064)
      loop(0,y,0,r,r,'#9fe6ba',.026)
      for(let n=0;n<7;n++){
        const a=n*TAU/7+i*.7
        puff(Math.sin(a)*r*.81,y+.147,Math.cos(a)*r*.81,.072,.072,.072,[gold,red,white][(i+n)%3])
      }
    }
    stage(3);star(2.17,0,.255)
  }else if(kind===4){
    puff(0,.284,0,.424,.282,.414,berry)
    stage(1)
    puff(0,.789,0,.72,.732,.72,red)
    for(const y of [.643,.946])loop(0,y,0,.706,.706,gold,.033)
    stage(2)
    for(let i=0;i<8;i++){
      const a=i*TAU/8
      puff(Math.sin(a)*.718,.791,Math.cos(a)*.718,.075,.099,.075,white)
    }
    stage(3)
    collar(1.534,.205,.198,gold)
    ribbon(1.624,pine)
  }else if(kind===5){
    for(const s of [-1,1])puff(s*.205,.12,.133,.226,.121,.277,orange)
    puff(0,.758,0,.519,.704,.485,ink)
    puff(0,.76,.288,.41,.569,.248,snow)
    stage(1)
    for(const s of [-1,1])tube([s*.351,1.048,.01],[s*.672,.608,.117],.145,ink,.094)
    stage(2)
    puff(0,1.589,0,.485,.501,.456,ink)
    for(const s of [-1,1])puff(s*.136,1.57,.316,.226,.297,.162,snow)
    eyes(1.65,.473,.147)
    tube([0,1.51,.45],[0,1.48,.654],.101,orange,.022)
    stage(3)
    scarf(1.208,.441)
    puff(-.018,1.975,0,.412,.233,.381,teal);collar(1.926,.43,.104,mint)
    puff(-.078,2.205,0,.103,.095,.097,snow)
  }else if(kind===6){
    const box=(y,w,h,d,c)=>f.loft([[y-h/2,w*.883,d*.883,0,.15],[y-h/2+.11,w,d,0,.113],[y+h/2-.11,w,d,0,.113],[y+h/2,w*.884,d*.884,0,.15]],fabric(c),far?1:3)
    box(.533,1.19,1.05,1.086,teal)
    stage(1)
    box(1.119,1.266,.251,1.17,pine)
    for(const s of [-1,1]){
      f.box(0,.554,s*.544,.19,1,.021,fabric(gold))
      f.box(0,1.118,s*.583,.19,.235,.023,fabric(gold))
      f.box(s*.593,.55,0,.024,1,.185,fabric(gold))
      if(!far)for(let k=0;k<3;k++)puff(s*.317,.238+.29*k,.55,.062,.062,.02,snow)
    }
    f.box(0,1.25,0,.18,.02,1.08,fabric(gold))
    stage(3);ribbon(1.26,red)
  }else{
    for(const s of [-1,1]){
      puff(s*.605,.167,0,.249,.171,.258,pine)
      for(let i=0;i<8;i++){
        stage(i<3?0:1)
        f.cyl(s*.61,.355+i*.168,0,.172,.17,fabric(i%2?red:snow),far?6:10)
      }
    }
    stage(2)
    const arc=a=>[.61*Math.cos(a),1.618+.61*Math.sin(a),0]
    for(let i=0;i<12;i++)tube(arc(Math.PI*i/12),arc(Math.PI*(i+1)/12),.18,i%2?snow:red)
    stage(3);star(2.221,.192,.28)
  }
  // Map the open pattern to a crumpled one. The face rolls upward and the
  // crown tips sideways. Pleats depend on fabric coordinates, not camera time.
  const flat=new Float32Array(b.pos.length)
  for(let i=0;i<b.pos.length;i+=3){
    const x=b.pos[i],y=b.pos[i+1],z=b.pos[i+2]
    const crown=smooth((y-1.21)/1.07),pleat=Math.sin(17*x+6*z+4*y)*Math.cos(12*z-4*y)
    const base=smooth(y/.27)
    flat[i]=x*(1-.54*crown)+base*(.071*pleat-.105+.598*crown)
    flat[i+1]=Math.max(.019,.055+.086*y+.046*pleat+z*.218-x*crown*.31+.041*Math.sin(11*y))*base
    flat[i+2]=z*(1.04-.57*crown)+base*(.122-.158*y+.059*Math.sin(14*x+3*y))
    // The stiff brim and antler tubes turn over as units. Deep pleats here
    // would tear the outlines where a tube meets its cap.
    if((kind===0||kind===2)&&i>=3*parts[3][0]){
      if(kind===0&&y>1.9){
        flat[i]=.419+x*.288+(y-2)*.81
        flat[i+1]=.353-x*.574+(y-2)*.296+z*.14+.01*pleat
        flat[i+2]=-.197+z*.671
      }else if(kind===2){
        flat[i]=.19+.664*x+.241*(y-1.82)
        flat[i+1]=.272-.205*(y-1.82)-.119*x+.496*z
        flat[i+2]=-.12-.756*(y-1.82)+.693*z
      }
    }
  }
  parts.push([b.style.length,0])
  const result={b,parts,flat}
  patterns.set(key,result)
  return result
}

export function inflatable(batch,place,kind,state,seed,far=false){
  const {x,y,z,yaw,scale,sku}=place
  const {b,parts,flat}=pattern(kind,far),rng=random(seed+'/seams')
  const f=batch.at(x,y,z,yaw+rng.range(-.14,.14))
  // Two steel stakes and a dark blower collar stay put through the cycle.
  if(!far){
    f.cyl(0,.052,-.15,.217*scale,.1,'#283440',8)
    for(const side of [-1,1]){
      f.cyl(side*.53*scale,.063,.19*scale,.024,.13,'#525458',5)
      f.tube([side*.53*scale,.078,.19*scale],[side*.282*scale,.079,.103*scale],.012,'#bab69c',4)
    }
  }
  const start=batch.style.length,phase=rng()*TAU+.1
  const lean=state?.leans?rng.pick([-.138,.122]):rng.range(-.026,.027)
  const open=new Float32Array(b.pos.length),fold=new Float32Array(flat.length)
  for(let i=0;i<b.style.length;i++){
    const j=i*3,n=i*4,h=b.pos[j+1]
    const u=(b.pos[j]+lean*h)*scale,v=b.pos[j+2]*scale
    open[j]=f.c*u+f.s*v;open[j+1]=h*scale;open[j+2]=f.c*v-f.s*u
    fold[j]=(f.c*flat[j]+f.s*flat[j+2])*scale
    fold[j+1]=flat[j+1]*scale
    fold[j+2]=(f.c*flat[j+2]-f.s*flat[j])*scale
    batch.pos.push(x+open[j],y+open[j+1],z+open[j+2])
    batch.norm.push(Math.round(f.c*b.norm[j]+f.s*b.norm[j+2]),b.norm[j+1],Math.round(f.c*b.norm[j+2]-f.s*b.norm[j]))
    batch.data.push(b.data[n],b.data[n+1],b.data[n+2],K.fabric)
    batch.uv.push(y,sku?-phase:phase);batch.style.push(0)
  }
  for(const i of b.indices)batch.indices.push(start+i)
  const fan={start,parts,open,fold,x,y,z,phase,state,sku,kind,scale}
  ;(batch.fans??=[]).push(fan)
  return fan
}

export function samplePose(mode,seconds){
  const factor=mode===0?0:mode===1?clamp(seconds/8):mode===5?clamp(1-seconds/12):1
  return {factor,mode:factor===0?'OFF':factor===1?'ACTIVE':mode===1?'INFLATING':'DEFLATING'}
}

// Only pressure changes touch the position buffer. Normal wind sway and the
// moving highlights are vertex/fragment work, with no per-figure draw calls.
export function animateFans(mesh,clock,sample,reduced=false){
  const fans=mesh?.userData.fans
  if(!fans)return
  const {position,parameter}=mesh.geometry.attributes
  for(const fan of fans){
    const {start,parts,open,fold,x,y,z,sku,phase}=fan
    const demo=sku&&sku===sample?.sku?sample:null
    const pose=sku?samplePose(demo?.mode??3,demo?.elapsed||0):blower(fan.state,clock)
    const factor=pose.factor
    fan.mode=pose.mode
    const light=demo?.mode===4?-1:demo&&demo.mode!==3?0:factor
    if(fan.light!==light){
      if(fan.pool)fan.pool.f=.48*factor
      parameter.array.fill(light,start,start+open.length/3)
      updateRange(parameter,start,open.length/3)
      fan.light=light
    }
    if(fan.factor===factor)continue
    fan.factor=factor
    const array=position.array
    // Integrate four bands up from the feet. Their shared lower edge travels
    // with the band below, even while the crown is still completely limp.
    const lift=[]
    for(let j=0;j<4;j++)lift.push(smooth((factor-.148*j)/.556))
    for(let k=0;k<parts.length-1;k++){
      const [first,stage]=parts[k],end=parts[k+1][0]
      const p=smooth((factor-stage*.148)/.556)
      const rise=!reduced&&pose.mode==='INFLATING'?Math.sin(p*5.6)*p*(1-p)*-.119:0
      const flutter=reduced?0:Math.sin(phase+stage+factor*11)*p*(1-p)*.166
      for(let i=first*3;i<end*3;i+=3){
        const j=start*3+i
        const h=open[i+1],unit=.565*fan.scale
        const up=Math.min(h,unit)*lift[0]+clamp(h-unit,0,unit)*lift[1]+clamp(h-2*unit,0,unit)*lift[2]+Math.max(0,h-3*unit)*lift[3]
        const blend=h>.001?up/h:p,wide=.69*blend+.31*p
        array[j]=x+fold[i]*(1-wide)+open[i]*wide+flutter*h*.65
        array[j+1]=y+fold[i+1]*(1-blend)+up+rise*h
        array[j+2]=z+fold[i+2]*(1-wide)+open[i+2]*wide
      }
    }
    updateRange(position,start*3,open.length)
  }
}


// Culled batches can miss an upload. Keep the pending update list bounded.
function updateRange(attr,start,count){
  if(attr.updateRanges.length>24){
    attr.clearUpdateRanges()
    attr.addUpdateRange(0,attr.array.length)
  }else attr.addUpdateRange(start,count)
  attr.needsUpdate=true
}
