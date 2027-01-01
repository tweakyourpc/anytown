import {hash} from './math.js'
import {rules} from './world-rules.js'

// Expected mature height, crown width relative to height, habit and leaf colour.
const species={
  liveOak:[13,1.24,'low',0x4e6738],laurelOak:[15,.87,'round',0x5d793d],
  sabal:[10,.56,'palm',0x728947],slashPine:[21,.5,'pine',0x4d6a3d],longleafPine:[25,.44,'pine',0x557243],sandPine:[12,.62,'pine',0x5b7046],
  oak:[16,.98,'round',0x567238,true],tulip:[20,.65,'oval',0x69853d,true],
  loblolly:[19,.56,'pine',0x415e38],magnolia:[11,.82,'oval',0x385e38],
  crapeMyrtle:[7,.97,'round',0x75954c,true],
  maple:[14,.96,'round',0x69863c,true],locust:[13,.9,'oval',0x85a34d,true],
  spruce:[14,.52,'spire',0x3f5e53],cottonwood:[17,.87,'round',0x79934b,true],
  ash:[13,.89,'round',0x688443,true],
  mesquite:[7,1.32,'low',0x778344],paloVerde:[6,1.23,'low',0x9ba747],
  saguaro:[6,.32,'saguaro',0x607c4b],ocotillo:[3.7,.55,'ocotillo',0x747441],
  datePalm:[12,.75,'palm',0x718557],fanPalm:[14,.42,'palm',0x65823f],
  douglasFir:[21,.5,'spire',0x35563e],bigleafMaple:[17,1,'round',0x61803b,true],
  eucalyptus:[19,.63,'oval',0x708772],birch:[12,.68,'oval',0x829c48,true],
  whiteSpruce:[15,.48,'spire',0x486758],cypress:[14,.7,'oval',0x6e853a,true],
  mangrove:[5,1.25,'roots',0x476933]
}

// Repeated names give a species more of the available sites. The second list is for the woods.
const zones={
  florida:[.27,'liveOak liveOak laurelOak sabal sabal slashPine slashPine slashPine','slashPine slashPine slashPine longleafPine longleafPine sandPine liveOak sabal'],
  south:[.42,'oak oak tulip loblolly loblolly magnolia crapeMyrtle','loblolly loblolly loblolly oak oak tulip'],
  lowcountry:[.36,'liveOak liveOak liveOak oak magnolia crapeMyrtle sabal loblolly slashPine','loblolly slashPine slashPine longleafPine longleafPine liveOak oak'],
  east:[.32,'maple maple oak oak locust spruce'],
  plains:[.15,'cottonwood ash ash spruce'],
  desert:[.08,'mesquite mesquite paloVerde paloVerde saguaro ocotillo datePalm fanPalm'],
  northwest:[.36,'douglasFir douglasFir bigleafMaple'],
  california:[.23,'liveOak liveOak eucalyptus datePalm fanPalm'],
  alaska:[.29,'birch birch whiteSpruce whiteSpruce whiteSpruce']
}
export function climate({lat,lon,land}){
  const h=land?.datum||0
  let zone='east'
  if(lat>51&&lon< -129)zone='alaska'
  else if(lat>24&&lat<30.8&&lon> -83.6&&lon< -79.8)zone='florida'
  else if(lat>=42&&lon< -120&&h<1500)zone='northwest'
  else if(lat<37.6&&lon> -117.7&&lon< -103&&h<1450)zone='desert'
  else if(lon< -116&&lat<42&&h<1450)zone='california'
  else if(lon< -98||h>1600)zone='plains'
  else if(lat<37.5)zone=mossy({lat,lon,land})?'lowcountry':'south'
  const [cover,mix,wood=mix]=zones[zone]
  // Florida's sandy uplands support less canopy than the low coastal plain.
  const target=zone==='florida'&&land?(h<15?.32:.25):cover
  return {zone,cover:target,mix:mix.split(' '),wood:wood.split(' ')}
}

// Spanish moss lives where the air is mild and damp: the coastal plain from Virginia to Texas, further inland the nearer the ocean is.
export const mossy=({lat,lon,land})=>(land?.datum||0)<75&&lat>25&&lon>-97.6&&lon< -75.5&&lat<30.9+Math.max(0,lon+85)*.56
const moss=rules.spanish_moss
const hosts={liveOak:moss.live_oak,laurelOak:moss.laurel_oak,cypress:moss.bald_cypress,palm:moss.palm,pine:moss.pine}
export function hang(plant,x,z,share){
  if(plant.type!=='tree'||plant.kind==='spire')return plant
  const weight=hosts[plant.name]??hosts[plant.kind]??moss.other_hardwood
  const roll=hash('moss'+Math.round(x)+','+Math.round(z))%100
  return roll<100*share*weight?{...plant,kind:plant.kind+'moss'}:plant
}
// Kudzu: the Southeast from Mississippi to the Carolinas, below the high mountains. Frost turns it brown until spring.
export const vineland=({lat,lon,land})=>lat>30.3&&lat<37.4&&lon>-91.4&&lon< -76.8&&(land?.datum||0)<900
export const vine=(kind,size,width)=>({type:kind==='robe'?'tree':'bush',name:'kudzu',kind,size,width,color:0x5d8c35,vine:true})

export function specimen(name,scale=1){
  const [height,width,kind,color,deciduous=false]=species[name]
  const type=kind==='ocotillo'||kind==='saguaro'?'bush':'tree'
  return {type,name,kind,color,deciduous,size:height*scale,width}
}

export function groundColor(world){
  const {zone}=climate(world)
  if(zone==='desert')return '#bda17c'
  return zone==='plains'?'#90935a':zone==='alaska'?'#788551':'#728d48'
}

// The game's calendar runs from December 1, with negative days before it.
export function growingSeason(world,day){
  const {zone}=climate(world),d=(day+365)%365
  const cold=Math.min(35,Math.max(-18,(world.lat-40)*2+(world.land?.datum||0)*.008))
  const mild=['florida','lowcountry','desert','california'].includes(zone)
  const fall=311-cold,bare=!mild&&(d<111+cold||d>=fall+41)
  const dry=zone==='california'||zone==='plains'||zone==='northwest'
  const straw=bare&&zone!=='northwest'?.82:dry&&d>225&&d<319?zone==='northwest'?.38:.78:0
  return {leaves:bare?'bare':!mild&&d>=fall?'fall':'green',straw}
}
