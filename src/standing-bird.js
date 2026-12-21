import {tint} from './mesh.js'

// Resting poses share the registry's proportions and plumage. Feet define y=0.
export function standingBird(f,spec){
  const {size:s,id,body,beak,beakLen:bill}=spec
  const plumage=spec.wingCol||body
  const raptor=id==='eagle'||id==='osprey',duck=id==='mallard',goose=id==='goose'
  const flamingo=id==='flamingo',wader=spec.leg>.3
  const black='#191b1e',head=spec.head||({mallard:'#205342',goose:black,stork:'#443e41',pigeon:'#494b62'})[id]||body
  const feet=flamingo?'#da7880':raptor?'#d99230':duck?'#dc7731':wader?black:'#625044'
  const ball=(x,y,z,a,b,c,color,n=10,m=6)=>f.ball(s*x,s*y,s*z,s*a,s*b,s*c,color,n,m)
  const scale=p=>p.map(t=>t*s)
  const tube=(a,b,r,r2,color)=>f.tube(scale(a),scale(b),r*s,color,8,r2*s)
  const hip=spec.leg+.112,shoulder=hip+.06
  const reach=spec.neck+(wader?.07:.025)
  const hy=shoulder+.105+reach,hz=wader?.296:raptor?.192:.235
  const feather=id==='eagle'?'#f4f2e4':plumage
  const tail=(id==='grackle'||id==='parakeet'||spec.crest)?.52:wader?.307:.401
  for(let i=-3;i<=3;i++){
    const z=-tail+.03*Math.abs(i)/3
    tube([i*.014,hip,-.15],[i*.025,hip-.046,z],.022,.012,tint(feather,1-.035*Math.abs(i)))
  }
  ball(0,hip,0,.134,.134,.268,body,16,10)
  ball(0,hip+.022,.132,.115,.125,.153,spec.breast||body,14,9)
  const neck=goose?black:id==='stork'?'#b5aa99':body
  if(wader||goose){
    const radius=flamingo?.024:.037
    let p=[0,shoulder,.16],r=.078
    for(let i=1;i<=12;i++){
      const t=i/12
      const q=[0,shoulder+(hy-shoulder)*t,.16+(hz-.16)*t+.053*Math.sin(t*Math.PI*2)]
      const end=radius+(.078-radius)*(1-t)**3
      tube(p,q,r,end,neck)
      ball(...q,end,end,end,neck,7,4)
      p=q;r=end
    }
  }else{
    ball(0,shoulder+.047,.17,.092,.125,.108,id==='pigeon'?'#475a53':duck?'#62362b':head)
    if(duck)ball(0,hy-.069,hz-.024,.094,.016,.081,'#eeeade')
  }
  const skull=raptor?.098:wader?.069:.088
  ball(0,hy,hz,skull,skull*.97,skull*1.1,head,14,9)
  if(spec.crest)tube([0,hy+.052,hz-.015],[0,hy+.159,hz-.081],.059,.003,body)
  for(const side of [-1,1]){
    const x=side*.059,z=side*.025
    const ankle=[x,.012,z+.018],joint=[x,hip*.47,z-.045]
    tube([x,hip-.042,0],joint,raptor?.027:.014,.009,feet)
    ball(...joint,.012,.014,.012,feet,7,4)
    tube(joint,ankle,.008,.006,feet)
    const toes=[-1,0,1].map(i=>[x+i*.037,.003,z+.108-Math.abs(i)*.018])
    for(const toe of [...toes,[x,.003,z-.028]])tube(ankle,toe,.007,.003,feet)
    if(duck||goose||flamingo)f.face([ankle,...toes].map(scale),feet)
    ball(side*.107,hip+.043,-.021,.048,.102,.212,plumage,13,8)
    for(let i=0;i<6;i++){
      const y=hip+.117-.026*i
      tube([side*(.126+.006*Math.sin(i*.7)),y,.012],
        [side*(.058+.011*i),hip+.041-.016*i,-.316+.021*i],.022,.008,tint(plumage,.69+.051*i))
    }
    if(goose)ball(side*.051,hy-.029,hz+.014,.025,.025,.046,'#f0ece1')
    if(spec.crest||id==='osprey')ball(side*skull*.84,hy+.004,hz+.02,.022,.029,.061,black)
    const eye=side*skull*.935
    ball(eye,hy+.01,hz+.028,.013,.015,.015,raptor?'#e0ae4d':black,8,5)
    ball(eye+side*.01,hy+.012,hz+.03,.005,.009,.009,black,7,4)
    ball(eye+side*.014,hy+.016,hz+.032,.003,.003,.003,'#ffffef',5,3)
  }
  const start=hz+skull*.79
  if(raptor||flamingo||id==='parakeet'){
    const bend=start+bill*.7
    tube([0,hy,start],[0,hy-.011,bend],.033,.025,beak)
    tube([0,hy-.011,bend],[0,hy-.072,bend+.009],.027,.005,flamingo?black:beak)
  }else if(spec.spoon||duck||goose){
    ball(0,hy-.018,start+bill*.42,.031,.014,bill*.65,beak)
    if(spec.spoon)ball(0,hy-.018,start+bill*.91,.045,.012,.048,beak)
  }else tube([0,hy-.01,start],[0,hy-.027,start+bill],spec.crest?.038:.021,.002,beak)
}
