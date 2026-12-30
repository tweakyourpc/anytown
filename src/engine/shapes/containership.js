// Quality 81.2
export const title='Container Ship'
export default k=>{
  const navy=k.paint('#263e50'),deck=k.paint('#626966'),red=k.paint('#913e32'),black=k.paint('#262c30'),white=k.paint('#d7d8d0'),hatchPaint=k.paint('#545d60'),glass=k.metal('#233d49'),silver=k.metal('#a2a8aa'),colors=['#92483b','#465f72','#a26740','#45706b','#b4b5a9','#773e35'].map(c=>k.paint(c)),hull=k.hull({name:'hull',m:navy,deck,wall:0,sink:0,stripes:[[0,.085,red],[.085,.12,black],[.94,1,white]],stations:[[-1.5,.178,.093,.148,0],[-1.36,.217,.093,.195,0],[-1.1,.23,.093,.219,0],[0,.23,.093,.222,0],[.85,.23,.093,.219,0],[1.08,.218,.093,.196,0],[1.3,.155,.109,.112,0],[1.43,.067,.127,.026,.012],[1.5,0,.14,0,.045]]})
  for(let i=0;i<=18;i++){if(i===2||i===3)continue;const narrow=i===0||i>=17,hatch=k.block({name:'hatch',to:hull,ahead:-1.355+i*.145,m:hatchPaint,wide:narrow?.36:.424,tall:.0167,deep:.139,soft:.001,sink:0});for(let row=0;row<3;row++){const tiers=i===18?1:row===1&&i>=5&&i<=9?3:2;let base=hatch;for(let tier=0;tier<tiers;tier++)base=k.block({name:'container',to:base,m:colors[(i+2*row+tier)%6],right:tier===0?(row-1)*(narrow?.118:.14):0,wide:narrow?.114:.136,tall:.06,deep:.1067,soft:.001,sink:0})}}const house=k.block({name:'house',to:hull,ahead:-.9911,m:white,wide:.407,tall:.216,deep:.2099,soft:.002,sink:0}),bridge=k.block({name:'bridge',to:house,m:glass,wide:.1924,tall:.0259,deep:.1595,soft:.002,sink:0}),roof=k.block({name:'roof',to:bridge,m:white,wide:.1924,tall:.0073,deep:.1595,soft:.001,sink:0})
  k.block({name:'funnel',to:house,side:'back',height:.2458,m:black,wide:.0829,tall:.13,deep:.0339,soft:.003,sink:0})
  const mast=k.turned({name:'mast',to:roof,m:white,sink:0,profile:[[0,.0059],[.0477,.002]]})
  for(const side of['left','right'])k.block({name:'radar',to:mast,side,up:.0309,m:silver,wide:.0715,tall:.0051,deep:.008,soft:.001,sink:0})
  k.rail({name:'rail',hull,to:hull,m:white,from:1.3,until:1.46,tall:.0109,inset:.009,posts:5,wires:1,radius:.001,sink:0})
}
