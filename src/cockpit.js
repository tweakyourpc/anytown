import {Batch,lit} from './mesh.js'
import {personMesh} from './people.js'

// Local origin at the observer's eyes, looking down -Z.
export function cockpit(eye,material){
  const batch=new Batch(),f=batch.at(),trim='#303943',shell='#65717b',seat='#29384b'
  f.box(0,-1.24,-1,3.6,.08,4,trim)
  f.box(0,.86,-1,3.6,.24,4,shell)
  f.box(0,-.78,-1.76,3.4,.89,.55,trim)
  f.box(0,-.31,-1.71,3.5,.09,.79,'#171f29')
  f.box(0,-.94,-.94,.37,.52,1.34,trim)
  for(let i=-3;i<=3;i++){
    const x=i*.39
    f.box(x,-.56,-1.47,.37,.36,.06,'#121921')
    f.panel(x,-.55,-1.435,.31,.265,lit(i%2?'#163146':'#112321'))
    if(i%2){
      f.panel(x,-.49,-1.43,.25,.11,lit('#287fa6'))
      f.panel(x,-.6,-1.43,.25,.1,lit('#935427'))
      f.panel(x,-.545,-1.42,.18,.009,lit('#ffe998'))
    }else{
      for(let j=0;j<6;j++){
        f.panel(x,-.46-j*.034,-1.43,.24,.008,lit('#367277'))
        f.panel(x+.087*Math.sin(i+j),-.46-j*.034,-1.42,.048,.011,lit('#83edb6'))
      }
    }
  }
  for(const s of [-1,1]){
    f.box(s*1.57,0,-.78,.19,2.5,3.8,shell)
    f.box(s*.65,-.79,-.83,.54,.19,.58,seat)
    f.box(s*.65,-.53,-.52,.51,.65,.14,seat)
    f.box(s*.65,-.18,-.52,.33,.23,.15,trim)
    f.box(s*.07,-.64,-.96,.054,.19,.05,shell)
    f.box(s*.07,-.55,-.96,.074,.05,.13,'#151e29')
    // Throttle rails and the overhead switch banks.
    f.box(s*.07,-.675,-.96,.07,.012,.38,'#141c26')
    for(let j=0;j<6;j++){
      f.box(s*(.09+j*.095),.48,-1.22,.067,.012,.19,'#111a22')
      f.box(s*(.09+j*.095),.47,-1.16,.021,.015,.024,lit(j%4?'#387e75':'#d48a44'))
    }
    for(let j=0;j<8;j++)f.box(s*(.12+j*.12),-.31,-1.303,.052,.02,.01,lit(j%3?'#4ba997':'#efae58'))
    f.tube([s*.84,-.33,-1.9],[s*1.12,.75,-1.5],.066,trim)
  }
  f.tube([0,-.33,-2.05],[0,.75,-1.69],.039,trim)
  f.box(0,.59,-1.44,1.45,.22,1.12,trim)
  const cabin=batch.mesh(material)
  cabin.position.set(eye.x,eye.y,eye.z)
  cabin.rotation.y=eye.yaw-Math.PI
  for(const side of [-1,1]){
    const pilot=personMesh({id:'crew'+side,player:true,sits:.54,drives:true,
      appearance:{hairStyle:'cap',hair:side<0?'#35271f':'#826544',jacket:'#d8e2eb'}},material,false)
    pilot.position.set(side*.65,-1.3,-.86)
    pilot.rotation.y=Math.PI
    pilot.userData.pose(0)
    cabin.add(pilot)
  }
  return cabin
}
