import {TAU,clamp,lerp} from './math.js'
import {smooth} from './skin.js'

// How four-legged animals move. Everything here is seen from the side: points are [z, y], z ahead, y up, the ground at 0.
//
// Angles: a bone that hangs straight down has angle 0, and a positive turn swings its lower end backward. A "turn" of a bone is
// how far it is from its place in the standing animal.
//
// Front leg: blade (glides on the ribs) - shoulder - elbow (points back) - knee (folds the lower leg back) - fetlock - toe.
// Hind leg:  hip - stifle (points ahead) - hock (points back) - fetlock - toe. Stifle and hock are tied by tendons: they
// fold and stretch together, so thigh and cannon stay nearly parallel. That is why one number bends the whole hind leg.

// When each foot lands, as a part of one stride: left hind, right hind, left fore, right fore.
const gaits=[
  {land:[0,.5,.25,.75],down:.64},   // walk, four beats
  {land:[0,.5,.5,1],down:.46},      // trot, two diagonal pairs
  {land:[0,.14,.46,.62],down:.27}   // gallop
]
// The stride of an animal with legs `leg` long at a speed: which gait, how long, how it lands.
export function strideAt(speed,leg){
  const s=Math.abs(speed)/Math.sqrt(9.81*leg),trot=smooth((s-.62)/.2),run=smooth((s-1.45)/.5)
  const of=k=>run?lerp(gaits[1][k],gaits[2][k],run):lerp(gaits[0][k],gaits[1][k],trot)
  const land=gaits[0].land.map((v,i)=>run?lerp(gaits[1].land[i],gaits[2].land[i],run):lerp(v,gaits[1].land[i],trot))
  const long=leg*(.75+1.75*s**.82)
  // A foot stays down only as long as the leg can reach, so the faster the shorter.
  return {trot:trot*(1-run),run,land,down:Math.min(of('down'),leg*.97/long),long}
}
// Where a toe is, `t` of a stride after it landed: ahead of its rest point, its height, how far the foot has rolled over the
// toe, and how far the knee folds. On the ground it goes back exactly as fast as the animal goes ahead, so it does not slide.
export function footAt(t,g,leg,go){
  const half=g.long*g.down/2,roll=.42+.2*g.trot+.35*g.run
  if(t<g.down){const s=t/g.down;return {ahead:half*(1-2*s),up:0,roll:roll*smooth((s-.72)/.28)*go,fold:0,down:true}}
  const q=(t-g.down)/(1-g.down)
  return {
    ahead:half*(2*smooth(q)-1),up:Math.sin(Math.PI*q**.8)*leg*(.075+.075*g.trot+.15*g.run)*go,down:false,
    // Right after it leaves the ground the foot hangs folded, before it lands the toe comes up.
    roll:(q<.3?lerp(roll,roll+.55,smooth(q/.3)):lerp(roll+.55,-.14,smooth((q-.3)/.5))*(q>.8?1-smooth((q-.8)/.2):1))*go,
    fold:Math.sin(Math.PI*clamp(q*1.12))**1.4*(.8+.5*g.trot+.95*g.run)*go
  }
}
export const angle=(a,b)=>Math.atan2(-(b[0]-a[0]),-(b[1]-a[1]))
const long=v=>Math.hypot(v[0],v[1])
const from=(a,b)=>[b[0]-a[0],b[1]-a[1]]
export const swing=([z,y],a)=>{const s=Math.sin(a),c=Math.cos(a);return [z*c+y*s,y*c-z*s]}
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]]
const way=v=>Math.atan2(-v[0],-v[1])

// What joints can do, in radians away from standing: [least, most]. An elbow opens until the leg is straight, see `straight`.
export const limits={blade:[-.35,.35],shoulder:[-.95,.95],elbow:[-1.75,.72],knee:[-.05,2.1],stifle:[-.62,1.75],hock:[-1.9,.62],fetlock:[-.95,2.2]}

export const straight=l=>way(l.a)-way(l.b)

// The bones of a leg, from its joints in the standing animal.
export function boneset(part,fore){
  const {foot,toe}=part
  if(fore){const {blade,shoulder,elbow,knee}=part;return {fore,foot,toe,blade,s:from(blade,shoulder),a:from(shoulder,elbow),b:from(elbow,knee),c:from(knee,foot),d:from(foot,toe)}}
  const {hip,stifle,hock}=part;return {fore,foot,toe,hip,a:from(hip,stifle),b:from(stifle,hock),c:from(hock,foot),d:from(foot,toe)}
}
// The hind leg folded by f, the thigh not turned.
const folded=(l,f)=>plus(plus(l.a,swing(l.b,f)),swing(l.c,f*.06))
export const longest=l=>l.fore?long(l.a)*.992+long(plus(l.b,l.c)):long(folded(l,-.42))

// Bends a leg until its toe is at `toe` and its foot has rolled by `roll`. `top` is where its first joint is.
// Gives the turn of every bone, the first one first, and `miss`, how far the toe is from where it should be.
export function bend(l,top,toe,roll,fold=0,blade=0){
  const foot=plus(toe,swing(l.d,roll).map(v=>-v))
  if(l.fore){
    const joint=plus(top,swing(l.s,blade)),want=from(joint,foot),lower=plus(l.b,swing(l.c,fold)),A=long(l.a),B=long(lower),d=clamp(long(want),Math.abs(A-B)+1e-4,A+B-1e-4)
    const upper=way(want)+Math.acos(clamp((A*A+d*d-B*B)/(2*A*d),-1,1)),elbow=[-Math.sin(upper)*A,-Math.cos(upper)*A],rest=from(elbow,want.map(v=>v*d/(long(want)||1)))
    const turn=way(rest)-way(lower)
    return {turns:[blade,upper-way(l.a),turn,turn+fold,roll],miss:Math.abs(long(want)-d)}
  }
  const want=from(top,foot),d=long(want)
  let lo=-.42,hi=1.75
  for(let i=0;i<16;i++){const m=(lo+hi)/2;if(long(folded(l,m))>d)lo=m;else hi=m}
  const f=(lo+hi)/2,now=folded(l,f),turn=way(want)-way(now)
  return {turns:[turn,turn+f,turn+f*.06,roll],miss:Math.abs(long(now)-d)}
}
// The whole animal at one moment: body height and pitch, the bend of the back, and the turns of all four legs.
// `turn` is the part of a stride that has gone by, `go` 0 standing to 1 moving.
export function moment(rig,speed,turn,go){
  const {leg,sets,back,loin,supple}=rig,k=strideAt(speed,leg),beat=TAU*turn,rock=k.run*go
  const pose={k,y:go*leg*(.01*Math.cos(2*beat)*(1-k.run)+.03*k.trot*Math.cos(2*beat+.6)+.045*k.run*Math.cos(beat-.6)),pitch:rock*.07*Math.sin(beat+.5)}
  // The back rounds when the hind legs reach under the body, and stretches when they push.
  pose.spine=-rock*supple*Math.cos(beat-.35)+go*(1-k.run)*.02*Math.sin(2*beat)
  const feet=sets.map((l,i)=>footAt((turn-k.land[i]+3)%1,k,leg,go)),side=speed<0?-1:1
  const place=()=>{
    const at=([z,y])=>plus([0,back+pose.y],swing([z,y-back],pose.pitch)),hinge=at(loin)
    return sets.map(l=>l.fore?at(l.blade):plus(hinge,swing(from(loin,l.hip),pose.pitch+pose.spine)))
  }
  // The front feet work a little further back than they stand, the hind feet a little further ahead.
  const toes=sets.map((l,i)=>[l.toe[0]+(feet[i].ahead*side+(l.fore?-.05:.04)*leg)*go,l.toe[1]+feet[i].up])
  // The shoulder blade follows its leg: down and ahead for a long step, back in the push.
  const blades=sets.map((l,i)=>l.fore?clamp(-(feet[i].ahead*side)/leg*.55*go,-.3,.3):0)
  // The body sinks until every foot on the ground can stay there.
  let tops=place(),sink=0
  sets.forEach((l,i)=>{
    if(!feet[i].down)return
    const foot=plus(toes[i],swing(l.d,feet[i].roll).map(v=>-v)),top=l.fore?plus(tops[i],swing(l.s,blades[i])):tops[i],w=longest(l)*.996,dz=foot[0]-top[0]
    sink=Math.max(sink,top[1]-foot[1]-Math.sqrt(Math.max(0,w*w-dz*dz)))
  })
  if(sink>0){pose.y-=sink;tops=place()}
  pose.legs=sets.map((l,i)=>bend(l,tops[i],toes[i],feet[i].roll,feet[i].fold,blades[i]));pose.feet=feet;pose.toes=toes;pose.tops=tops
  return pose
}
