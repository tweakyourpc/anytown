export const title='Basketball hoop'
export default function shape(k){
  const steel=k.metal('#3a3a3a'),black=k.plain('#111111'),white=k.plain('#f0f0f0'),red=k.paint('#cc0000'),orange=k.paint('#ff6600'),net_mat=k.plain('#ffffff')
  const base_bot=k.block({name:'base',m:black,wide:1.2,tall:.0794,deep:1.4})
  const base_top=k.block({name:'base',to:base_bot,side:'top',m:black,wide:.8,tall:.061,deep:.7995})
  const base_colonette=k.block({name:'base',to:base_top,side:'top',m:black,wide:.15,tall:.05,deep:.1518})
  const pole=k.block({name:'pole',to:base_colonette,side:'top',m:steel,wide:.2536,tall:2.872,deep:.1196})
  const arm1=k.pipe({name:'arm',to:pole,side:'top',m:steel,radius:.025,path:[[0,.1,0],[0,.1,0],[.3,.3,0]]})
  const arm2=k.pipe({name:'arm',to:pole,side:'top',right:-.1174,m:steel,radius:.025,path:[[0,.1,0],[0,.1,0],[.3,.3,0]]})
  const bracket_back=k.block({name:'bracket',to:pole,side:'front',m:steel,wide:.2536,tall:2.872,deep:.0504,right:.06,up:1.425})
  const board_mount=k.block({name:'bracket',to:arm1,side:'end',m:steel,wide:.15,tall:.1506,deep:.1518})
  const board=k.block({name:'board',to:board_mount,side:'front',m:white,wide:1.2668,tall:.9358,deep:.0504,right:0,height:3.4633})
  const trim_top=k.block({name:'frame',to:board,side:'top',m:black,wide:1.2963,tall:.0196,deep:.01})
  const trim_bottom=k.block({name:'frame',to:board,side:'bottom',m:black,wide:1.2963,tall:.0196,deep:.01})
  const trim_left=k.block({name:'frame',to:board,side:'left',m:black,wide:.02,tall:.9358,deep:.01,right:-.645})
  const trim_right=k.block({name:'frame',to:board,side:'right',m:black,wide:.02,tall:.9358,deep:.01,right:.6481})
  const square=k.block({name:'square',to:board,side:'front',m:red,wide:.45,tall:.4374,deep:.0152,right:0,up:0})
  const sq1=k.block({name:'square',to:square,side:'top',m:white,wide:.0491,tall:.05,deep:.005,right:.18,up:.1766})
  const sq2=k.block({name:'square',to:square,side:'top',m:white,wide:.0491,tall:.05,deep:.005,right:-.1817,up:.1766})
  const sq3=k.block({name:'square',to:square,side:'top',m:white,wide:.0491,tall:.05,deep:.005,right:.18,up:-.1805})
  const sq4=k.block({name:'square',to:square,side:'top',m:white,wide:.0491,tall:.05,deep:.005,right:-.1817,up:-.1805})
  const rim_pts=[]
  for(let i=0;i<32;i++){
    const a=(i/32)*Math.PI*2
    rim_pts.push([Math.cos(a)*.225, 0, Math.sin(a)*.225])
  }
  const rim=k.pipe({name:'rim',to:board,side:'front',m:orange,radius:.025,end:.025,path:rim_pts,right:0,up:0})
  for(let i=0;i<8;i++){
    const a=(i/8)*Math.PI*2
    const sx=Math.cos(a)*.225
    const sz=Math.sin(a)*.225
    const ex=Math.cos(a)*.08
    const ez=Math.sin(a)*.08
    k.pipe({name:'net',to:rim,m:net_mat,radius:.005,path:[[sx,0,sz],[ex,-.35,ez]]})
  }
  return {pole,base:base_bot,board,frame:trim_top,rim,net:0,arm:arm1,bracket:bracket_back,square}
}
