// Family, alert and flight distances in open country, pace and escape speed (m and m/s).
const families={
  grazer:[75,45,1,9,'bison pronghorn caribou bighorn mountaingoat wildhorse horse cow sheep goat donkey llama'],
  browser:[65,32,.9,10,'whitetail muledeer elk moose'],
  forager:[13,6,.65,4,'javelina wildhog blackbear grizzly polarbear raccoon opossum skunk pig turkey quail roadrunner chicken rattlesnake gartersnake ratsnake cottonmouth kingsnake boxturtle anole frog'],
  canid:[55,28,1.6,9,'wolf coyote redfox grayfox'],
  cat:[70,40,1.2,10,'bobcat cougar'],
  climber:[11,5,.7,4,'graysquirrel foxsquirrel redsquirrel'],
  digger:[14,6,.6,5,'chipmunk prairiedog groundhog marmot cottontail jackrabbit armadillo gopherturtle'],
  swimmer:[24,12,1,4,'beaver otter muskrat seaotter sealion harborseal manatee dolphin graywhale humpback orca alligator crocodile pondturtle seaturtle trout bass salmon catfish mullet reeffish shark flyingfish crab'],
  wader:[48,25,.42,3,'heron egret spoonbill stork ibis sandhill flamingo'],
  percher:[16,8,.75,2,'robin cardinal bluejay mockingbird chickadee hummingbird woodpecker crow raven mourningdove'],
  soarer:[65,38,1,5,'eagle goldeneagle redtail osprey peregrine kestrel greathorned barredowl turkeyvulture pelican gull'],
  flock:[18,9,.8,3,'bat sparrow goldfinch junco grackle starling pigeon parakeet goose mallard loon puffin firefly monarch butterfly bee dragonfly'],
  pet:[6,2,1,3.8,'dog cat']
}
export const habits={}
for(const [family,[alert,leave,pace,run,kinds]] of Object.entries(families)){
  for(const id of kinds.split(' '))habits[id]={family,alert,leave,pace,run}
}
Object.assign(habits.crow,{alert:13,leave:3})
Object.assign(habits.jackrabbit,{alert:30,leave:14,run:9})
Object.assign(habits.anole,{alert:5,leave:2,pace:.36,run:2.8})
export function distances(id,land,flush){
  const h=habits[id],town=land==='yard'||land==='city'||land==='park'
  const leave=id==='crow'?h.leave:flush||h.leave,k=town?.58:1
  return {alert:Math.max(h.alert,leave*1.6)*k,leave:leave*k}
}
