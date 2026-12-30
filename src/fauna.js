// Who lives where, how many there are and when they are about. One line per animal; src/fauna-life.js turns it into what you meet.
//   regions  NE Northeast, SO South, FL Florida and the Gulf coast, MP Midwest and Plains, RM Rocky Mountains, SW Southwest, PC Pacific coast,
//            AK Alaska, HI Hawaii; the number says how common it is there: 1 few, 2 some, 3 many
//   habitat  what the map knows: woods grass farm scrub wet rock sand high (mountains) lake (and rivers) coast sea yard park city barn; 1 to 3 again
//   km2      animals per square kilometer where they are many and the habitat is best
//   herd     how many keep together, fewest-most
//   active   day dawn (and dusk) night any
//   season   all, months awake or present, or summer regions > winter regions for those that migrate
//   seen     the part of them that shows itself, 0 to 1, and how far away one is noticed, metres
//   total    how many live in the United States; docs/wildlife.md tells which numbers were checked
//   body     how it is built: beast bird fish snake turtle frog whale crab bug
const lines=`
whitetail|White-tailed deer|Odocoileus virginianus|big game|NE3 SO3 FL2 MP3 RM1|woods3 farm3 grass2 yard2 park2 wet1 scrub1|12|1-6|dawn|all|.25|250|30 million|beast
muledeer|Mule deer|Odocoileus hemionus|big game|RM3 SW2 PC3 MP1|scrub3 woods2 grass2 high2 rock1 yard1|4|2-9|dawn|all|.35|350|4 million|beast
elk|Elk|Cervus canadensis|big game|RM3 PC2 SW1 MP1|high3 grass3 woods2|1.5|4-30|dawn|all|.5|700|1 million|beast
moose|Moose|Alces alces|big game|AK3 NE2 RM2 MP1|wet3 woods2 lake2 scrub2 high1|.4|1-2|dawn|all|.4|400|250,000|beast
pronghorn|Pronghorn|Antilocapra americana|big game|RM3 MP2 SW1|grass3 scrub3|1.2|3-20|day|all|.9|900|900,000|beast
bison|American bison|Bison bison|big game|RM3 MP3 SO3 SW1 AK2|grass3|3|6-60|day|all|1|1500|about 30,000 in conservation herds|beast
bighorn|Bighorn sheep|Ovis canadensis|big game|RM3 SW2 PC1|rock3 high3|.5|3-15|day|all|.6|700|75,000|beast
mountaingoat|Mountain goat|Oreamnos americanus|big game|RM2 PC1 AK2|high3 rock3|.4|1-8|day|all|.7|900|80,000|beast
caribou|Caribou|Rangifer tarandus|big game|AK3|grass3 high2 scrub2|1|5-60|day|all|.9|1200|650,000|beast
javelina|Javelina|Pecari tajacu|big game|SW3|scrub3 yard1|1|4-12|dawn|all|.35|200|300,000|beast
wildhog|Feral hog|Sus scrofa|big game|SO3 FL3 SW1 PC1|woods3 wet3 farm2|3|2-12|night|all|.15|180|6 million|beast
blackbear|Black bear|Ursus americanus|predators|NE3 SO2 FL1 RM2 PC3 AK3 MP1 SW1|woods3 high2 wet1 yard1|.35|1-1|dawn|apr-nov|.2|350|350,000|beast
grizzly|Grizzly bear|Ursus arctos|predators|AK3 RM1|grass2 high3 lake3 scrub2 woods2|.05|1-1|day|apr-oct|.5|900|33,000|beast
polarbear|Polar bear|Ursus maritimus|predators|AK1|ice3 coast2|0.2|1-1|any|all|.7|1500|4,000|beast
wolf|Gray wolf|Canis lupus|predators|AK3 RM2 MP1 PC1|woods3 grass2 high2|.02|2-8|dawn|all|.15|600|16,000|beast
coyote|Coyote|Canis latrans|predators|NE2 SO3 FL2 MP3 RM3 SW3 PC3 AK1|grass3 scrub3 farm3 woods2 yard1 park1|.8|1-3|dawn|all|.25|350|3 million|beast
redfox|Red fox|Vulpes vulpes|predators|NE3 SO2 MP3 RM2 PC1 AK3|farm3 grass2 woods2 yard2 park1|1|1-1|dawn|all|.2|180|several million|beast
grayfox|Gray fox|Urocyon cinereoargenteus|predators|NE2 SO3 FL2 SW3 PC2 MP1|woods3 scrub3 yard1|1|1-1|night|all|.12|120|several million|beast
bobcat|Bobcat|Lynx rufus|predators|NE1 SO3 FL2 MP2 RM2 SW3 PC2|scrub3 woods3 wet2 rock2|0.6|1-1|dawn|all|.08|150|3 million|beast
cougar|Mountain lion|Puma concolor|predators|RM3 SW3 PC3 FL1|high3 rock3 woods2 scrub2|.02|1-1|night|all|.03|300|30,000|beast
graysquirrel|Eastern gray squirrel|Sciurus carolinensis|small mammals|NE3 SO3 FL3 MP3 PC1|park3 yard3 woods3|180|1-3|day|all|.35|60|over a billion squirrels|beast
foxsquirrel|Fox squirrel|Sciurus niger|small mammals|MP3 SO2 FL1 SW1|yard3 park3 woods2 farm2|90|1-2|day|all|.35|60|not counted|beast
redsquirrel|Red squirrel|Tamiasciurus hudsonicus|small mammals|NE3 RM3 AK3 MP1|woods3 high2|120|1-1|day|all|.25|45|not counted|beast
chipmunk|Eastern chipmunk|Tamias striatus|small mammals|NE3 SO2 MP3|woods3 yard2 park2|150|1-2|day|apr-oct|.25|30|not counted|beast
prairiedog|Black-tailed prairie dog|Cynomys ludovicianus|small mammals|MP2 RM3 SW1|grass3|60|8-40|day|all|.4|150|10 to 20 million|beast
groundhog|Groundhog|Marmota monax|small mammals|NE3 SO2 MP3|farm3 grass2 yard2 park2|12|1-1|day|mar-oct|.4|120|not counted|beast
marmot|Yellow-bellied marmot|Marmota flaviventris|small mammals|RM3 PC2|high3 rock3|25|1-4|day|may-sep|.45|120|not counted|beast
cottontail|Cottontail rabbit|Sylvilagus floridanus|small mammals|NE3 SO3 FL2 MP3 SW2 RM1|yard3 farm3 grass3 park2 scrub2|100|1-2|dawn|all|.2|45|not counted|beast
jackrabbit|Black-tailed jackrabbit|Lepus californicus|small mammals|SW3 RM2 MP2 PC2|scrub3 grass3 farm2|20|1-2|dawn|all|.3|120|not counted|beast
raccoon|Raccoon|Procyon lotor|small mammals|NE3 SO3 FL3 MP3 PC3 SW1|yard3 woods3 wet3 park2 city1 farm2|12|1-4|night|all|.25|60|5 to 10 million|beast
opossum|Virginia opossum|Didelphis virginiana|small mammals|SO3 FL3 NE2 MP3 PC2|yard3 woods3 farm2 park2|15|1-1|night|all|.25|50|not counted|beast
skunk|Striped skunk|Mephitis mephitis|small mammals|NE3 SO3 FL2 MP3 RM2 SW3 PC3|yard2 farm3 grass2 woods2|6|1-1|night|mar-nov|.2|50|not counted|beast
armadillo|Nine-banded armadillo|Dasypus novemcinctus|small mammals|SO3 FL3 MP1|yard2 woods3 farm2 grass2|20|1-1|night|all|.3|50|30 to 50 million|beast
beaver|Beaver|Castor canadensis|water mammals|NE3 SO2 MP3 RM3 PC2 AK3|lake3 wet3|8|1-4|dawn|all|.25|120|10 million or more|beast
otter|River otter|Lontra canadensis|water mammals|PC3 AK3 SO2 FL2 NE2 MP1|lake3 wet2 coast1|.3|1-4|dawn|all|.25|150|over 100,000|beast
muskrat|Muskrat|Ondatra zibethicus|water mammals|NE3 MP3 SO1 RM2 PC1|wet3 lake2|60|1-2|dawn|all|.15|60|not counted|beast
bat|Little brown and free-tailed bats|Chiroptera|small mammals|NE1 SO3 FL2 MP2 SW3 RM2 PC2|lake3 yard2 park2 farm2 woods2|60|3-20|night|apr-oct|.4|60|not counted|bird
seaotter|Sea otter|Enhydra lutris|water mammals|PC1 AK3|coast3|2|1-12|day|all|.7|300|3,000 in California, 90,000 in Alaska|beast
sealion|California sea lion|Zalophus californianus|water mammals|PC3|coast3|40|3-40|any|all|.8|400|250,000|whale
harborseal|Harbor seal|Phoca vitulina|water mammals|PC2 NE2 AK3|coast3|10|1-15|day|all|.7|350|400,000|whale
manatee|Florida manatee|Trichechus manatus|water mammals|FL3|coast3 lake2|0.8|1-6|day|all|.6|120|8,000 to 12,000|whale
dolphin|Bottlenose dolphin|Tursiops truncatus|water mammals|FL3 SO3 PC2 NE1 HI2|sea3 coast3|1.5|2-12|day|all|.8|700|over 100,000|whale
graywhale|Gray whale|Eschrichtius robustus|water mammals|PC3 AK2|sea3|0.3|1-3|day|AK>PC|.6|2500|13,000 to 20,000|whale
humpback|Humpback whale|Megaptera novaeangliae|water mammals|HI3 AK3 NE2 PC2|sea3|0.3|1-4|day|AK NE PC>HI|.7|3000|over 20,000 in the North Pacific|whale
orca|Orca|Orcinus orca|water mammals|PC1 AK2|sea3|0.05|3-12|day|all|.8|2000|about 2,500|whale
eagle|Bald eagle|Haliaeetus leucocephalus|birds of prey|AK3 MP3 FL2 NE2 PC2 SO2 RM2 SW1|lake3 coast3 wet2 high1 woods1|.35|1-2|day|all|.9|1200|316,700 in the lower 48, plus Alaska|bird
goldeneagle|Golden eagle|Aquila chrysaetos|birds of prey|RM3 SW2 PC2 AK2 MP1|high3 rock3 grass2 scrub2|.03|1-2|day|all|.8|1200|40,000|bird
redtail|Red-tailed hawk|Buteo jamaicensis|birds of prey|NE3 SO3 FL2 MP3 RM3 SW3 PC3 AK1|farm3 grass3 woods2 park2 scrub2 yard1 city1|.4|1-2|day|all|.8|450|over 2 million|bird
osprey|Osprey|Pandion haliaetus|birds of prey|FL3 NE3 SO2 PC2 MP2 RM1|coast3 lake3|1|1-2|day|NE MP PC RM SO FL>FL|.9|700|over 100,000|bird
peregrine|Peregrine falcon|Falco peregrinus|birds of prey|NE1 PC2 RM1 AK2 SW1 MP1 FL1|city2 coast3 rock3|0.3|1-1|day|all|.6|500|about 40,000 in North America|bird
kestrel|American kestrel|Falco sparverius|birds of prey|MP3 RM3 SW3 PC2 NE2 SO2 FL2|farm3 grass3 scrub2|.6|1-1|day|all|.8|250|2.5 million|bird
greathorned|Great horned owl|Bubo virginianus|birds of prey|NE3 SO3 FL3 MP3 RM3 SW3 PC3 AK2|woods3 farm2 park2 scrub2 yard1|0.9|1-2|night|all|.2|120|about 4 million|bird
barredowl|Barred owl|Strix varia|birds of prey|SO3 FL3 NE3 MP2 PC1|woods3 wet3|1.5|1-1|night|all|.2|100|about 3 million|bird
turkeyvulture|Turkey vulture|Cathartes aura|birds of prey|SO3 FL3 NE3 MP3 SW3 RM2 PC3|farm3 grass3 woods2 scrub3|.7|1-8|day|NE MP RM PC SO FL SW>SO FL SW PC|1|700|about 8 million|bird
robin|American robin|Turdus migratorius|yard birds|NE3 SO3 FL1 MP3 RM3 PC3 AK2 SW1|yard3 park3 farm2 woods2|150|1-6|day|NE MP RM AK PC SO>SO FL SW PC|.6|50|366 million with Canada|bird
cardinal|Northern cardinal|Cardinalis cardinalis|yard birds|NE3 SO3 FL3 MP3 SW1|yard3 park2 woods2|90|1-2|day|all|.5|60|about 110 million|bird
bluejay|Blue jay|Cyanocitta cristata|yard birds|NE3 SO3 FL3 MP3|yard3 woods3 park3|12|1-4|day|all|.6|70|about 17 million|bird
sparrow|House sparrow|Passer domesticus|yard birds|NE3 SO3 FL2 MP3 RM3 SW3 PC3|city3 yard3 farm3 barn3 park2|50|4-20|day|all|.6|40|about 80 million|bird
mockingbird|Northern mockingbird|Mimus polyglottos|yard birds|SO3 FL3 NE2 SW3 PC2|yard3 park3 farm2|60|1-2|day|all|.7|60|about 40 million|bird
chickadee|Black-capped chickadee|Poecile atricapillus|yard birds|NE3 MP3 RM2 PC2 AK3|woods3 yard3 park2|30|2-8|day|all|.4|35|about 40 million|bird
goldfinch|American goldfinch|Spinus tristis|yard birds|NE3 MP3 SO2 RM2 PC2|yard2 farm3 grass3|15|2-10|day|all|.5|40|about 40 million|bird
hummingbird|Hummingbirds|Archilochus and Calypte|yard birds|NE2 SO2 MP2 RM2 SW3 PC3 FL1|yard3 park2 woods1|50|1-2|day|apr-sep|.4|20|about 35 million rubythroats|bird
junco|Dark-eyed junco|Junco hyemalis|yard birds|NE3 MP3 RM3 PC3 SO2 AK2|yard3 woods3 park2|90|4-15|day|AK RM NE PC>NE MP RM PC SO SW|.5|40|about 200 million|bird
crow|American crow|Corvus brachyrhynchos|yard birds|NE3 SO3 FL2 MP3 RM2 PC3|farm3 yard3 park3 city2 woods1|6|2-12|day|all|.9|300|about 28 million|bird
raven|Common raven|Corvus corax|yard birds|AK3 RM3 SW3 PC3 NE1|high3 scrub3 rock3 woods2 city1|1|1-3|day|all|.9|500|about 2 million|bird
grackle|Common and great-tailed grackle|Quiscalus|yard birds|SO3 FL3 MP3 NE3 SW3|city3 yard2 park3 farm3|20|3-30|day|all|.8|80|about 70 million|bird
starling|European starling|Sturnus vulgaris|yard birds|NE3 MP3 SO3 RM2 PC2 SW2 FL1|city3 farm3 yard3 park2|60|5-60|day|all|.7|120|about 85 million|bird
pigeon|Rock pigeon|Columba livia|yard birds|NE3 SO3 FL3 MP3 RM3 SW3 PC3 HI3|city3 park2 farm1|80|5-40|day|all|.9|100|not counted|bird
mourningdove|Mourning dove|Zenaida macroura|yard birds|NE3 SO3 FL3 MP3 SW3 RM3 PC3|yard3 farm3 grass2 scrub2|40|1-8|day|all|.6|60|about 200 million|bird
woodpecker|Downy and red-bellied woodpecker|Dryobates and Melanerpes|yard birds|NE3 SO3 FL3 MP3 PC1|woods3 yard2 park3|10|1-1|day|all|.4|50|about 30 million|bird
parakeet|Monk parakeet|Myiopsitta monachus|yard birds|FL3 SW1 NE1|yard3 city3 park3|10|4-15|day|all|.8|120|not counted|bird
turkey|Wild turkey|Meleagris gallopavo|ground birds|NE3 SO3 MP3 FL2 RM1 PC2 SW1|woods3 farm3 grass2 yard1|2.5|3-15|day|all|.5|200|6 to 7 million|bird
quail|Quail|Colinus and Callipepla|ground birds|SW3 PC3 SO2 MP2 FL1|scrub3 grass3 farm2|7|5-15|dawn|all|.2|50|about 10 million|bird
roadrunner|Greater roadrunner|Geococcyx californianus|ground birds|SW3 PC1 MP1|scrub3 yard1|1.5|1-1|day|all|.6|100|about 1 million|bird
goose|Canada goose|Branta canadensis|water birds|NE3 MP3 SO2 RM3 PC3 AK2|lake3 park3 farm2 wet3 yard1|7|4-40|day|AK NE MP RM PC>NE MP SO RM PC|1|400|about 5 to 7 million|bird
mallard|Mallard|Anas platyrhynchos|water birds|NE3 MP3 SO2 RM3 PC3 AK2 SW2 FL1|lake3 wet3 park3|20|2-12|day|AK MP RM NE PC>SO MP SW PC FL NE|.9|150|about 6 to 10 million|bird
heron|Great blue heron|Ardea herodias|water birds|FL3 SO3 NE2 MP2 PC3 RM1 SW1|lake3 wet3 coast3|0.5|1-2|day|all|.9|250|over 100,000|bird
egret|Great egret|Ardea alba|water birds|FL3 SO3 PC2 NE1 MP1|wet3 lake3 coast3|1.5|1-10|day|all|1|300|about 250,000|bird
spoonbill|Roseate spoonbill|Platalea ajaja|water birds|FL2 SO1|wet3 coast3|.4|2-10|day|all|1|300|tens of thousands|bird
stork|Wood stork|Mycteria americana|water birds|FL3 SO1|wet3 lake2 coast1|.6|1-8|day|all|1|350|about 10,000 pairs|bird
ibis|White ibis|Eudocimus albus|water birds|FL3 SO2|yard3 wet3 park3 coast2|8|5-25|day|all|1|150|several hundred thousand|bird
sandhill|Sandhill crane|Antigone canadensis|water birds|MP3 FL2 RM2 AK2 SW1|farm3 wet3 grass2|0.7|2-60|day|AK MP RM>SW FL SO MP|1|500|about 1 million|bird
pelican|Brown pelican|Pelecanus occidentalis|water birds|FL3 SO3 PC2|coast3 sea2|5|1-15|day|all|1|500|over 200,000|bird
gull|Herring, ring-billed and western gulls|Larus|water birds|NE3 PC3 AK3 MP2 FL3 SO2 RM1|coast3 lake2 city1 park1|25|3-40|day|all|1|300|several million|bird
loon|Common loon|Gavia immer|water birds|MP2 NE2 AK2|lake3|.3|1-2|day|NE MP AK>FL SO NE PC|.8|400|about 25,000 in the lower 48|bird
puffin|Tufted and Atlantic puffin|Fratercula|water birds|AK3 NE1 PC1|coast3 rock1|60|4-40|day|may-aug|.8|200|over 2 million in Alaska|bird
flamingo|American flamingo|Phoenicopterus ruber|water birds|FL1|wet3 coast2|.01|1-10|day|all|1|500|about 100|bird
alligator|American alligator|Alligator mississippiensis|reptiles|FL3 SO3|lake3 wet3 park1|15|1-3|day|mar-nov|.5|150|about 5 million, over 1 million in Florida|beast
crocodile|American crocodile|Crocodylus acutus|reptiles|FL1|coast3|2|1-1|day|all|.5|150|about 2,000|beast
rattlesnake|Rattlesnakes|Crotalus|reptiles|SW3 SO2 FL2 RM2 PC2 MP1 NE1|scrub3 rock3 grass2|4|1-1|dawn|apr-oct|.05|15|not counted|snake
gartersnake|Garter snake|Thamnophis sirtalis|reptiles|NE3 MP3 SO3 PC3 RM2 FL2|yard2 wet3 grass3 woods1|30|1-1|day|apr-oct|.05|10|not counted|snake
ratsnake|Rat snake|Pantherophis|reptiles|SO3 NE2 MP2 FL3|woods3 farm3 barn3 yard2|6|1-1|any|apr-oct|.06|15|not counted|snake
cottonmouth|Cottonmouth|Agkistrodon piscivorus|reptiles|FL3 SO3|wet3 lake3|8|1-1|any|mar-nov|.06|15|not counted|snake
kingsnake|King and coral snakes|Lampropeltis and Micrurus|reptiles|SO3 FL2 SW2 PC2|woods3 scrub2 yard1|2|1-1|any|apr-oct|.05|12|not counted|snake
boxturtle|Box turtle|Terrapene carolina|reptiles|SO3 NE2 MP2 FL2|woods3 yard1 grass1|20|1-1|day|apr-oct|.1|20|not counted|turtle
pondturtle|Pond slider and painted turtle|Trachemys and Chrysemys|reptiles|SO3 FL3 MP3 NE3 PC1|lake3 wet3 park2|60|2-10|day|apr-oct|.4|60|not counted|turtle
seaturtle|Loggerhead sea turtle|Caretta caretta|reptiles|FL3 SO2|coast3 sea2|.2|1-1|night|may-sep|.3|60|over 100,000 nests a year in Florida|turtle
gopherturtle|Gopher and desert tortoise|Gopherus|reptiles|FL2 SO1 SW1|scrub3 sand2 grass2|2|1-1|day|mar-oct|.4|50|under a million|turtle
anole|Green and brown anole|Anolis|reptiles|FL3 SO3 HI2|yard3 park3 woods2 city1|800|1-3|day|mar-nov|.3|12|not counted|beast
frog|Bullfrog and tree frogs|Lithobates and Hyla|reptiles|SO3 FL3 NE3 MP3 PC2|lake3 wet3 yard1|200|1-6|night|apr-sep|.1|15|not counted|frog
trout|Rainbow, brown and brook trout|Salmonidae|fish|RM3 PC3 NE3 AK3 SO1 MP2|lake3|800|1-8|dawn|all|.05|15|not counted|fish
bass|Largemouth bass and bluegill|Centrarchidae|fish|SO3 FL3 MP3 NE3 PC2 SW2|lake3|900|1-12|day|all|.04|12|not counted|fish
salmon|Pacific salmon|Oncorhynchus|fish|AK3 PC3|lake3 coast2|1500|10-80|day|jul-nov|.3|60|over 100 million return to Alaska|fish
catfish|Channel catfish and carp|Ictalurus and Cyprinus|fish|MP3 SO3 FL2|lake3|400|1-3|night|all|.02|10|not counted|fish
mullet|Striped mullet|Mugil cephalus|fish|FL3 SO3|coast3|2000|5-60|day|all|.2|120|not counted|fish
reeffish|Reef fish|Labridae and others|fish|FL2 HI3|coast3|5000|4-30|day|all|.1|10|not counted|fish
shark|Blacktip and nurse sharks|Carcharhinidae|fish|FL3 SO2 HI2 PC1|sea3 coast2|1|1-12|day|all|.2|120|not counted|fish
flyingfish|Flying fish|Exocoetidae|fish|HI3 FL2|sea3|300|3-20|day|all|.2|80|not counted|fish
crab|Fiddler, blue and ghost crabs|Brachyura|small water life|FL3 SO3 NE2|coast3 sand3|2000|5-60|day|apr-oct|.4|12|not counted|crab
firefly|Fireflies|Lampyridae|insects|SO3 NE3 MP3 FL2|yard3 park3 grass3 woods2|20000|10-80|night|may-aug|.5|60|not counted|bug
monarch|Monarch butterfly|Danaus plexippus|insects|MP3 NE3 SO2 PC2 SW2 FL2|yard2 grass3 farm2 park2|60|1-10|day|MP NE>PC FL|.5|25|falling, tens of millions in winter|bug
butterfly|Swallowtails and other butterflies|Papilionidae|insects|NE3 SO3 FL3 MP3 RM3 SW3 PC3 HI1|yard3 grass3 park3 woods1|300|1-3|day|apr-oct|.4|20|not counted|bug
bee|Honey and bumble bees|Apidae|insects|NE3 SO3 FL3 MP3 RM3 SW3 PC3 HI2|yard3 farm3 grass3 park3|9000|2-12|day|mar-oct|.1|6|2.5 to 3.8 million managed hives|bug
dragonfly|Dragonflies|Anisoptera|insects|FL3 SO3 NE3 MP3 PC2 SW1|lake3 wet3|1500|1-6|day|may-oct|.4|20|not counted|bug
dog|Dog|Canis familiaris|pets|NE3 SO3 FL3 MP3 RM3 SW3 PC3 AK3 HI3|yard3 park3 city2 farm2|120|1-2|day|all|.08|120|84 to 89 million|beast
cat|Cat|Felis catus|pets|NE3 SO3 FL3 MP3 RM3 SW3 PC3 AK2 HI3|yard3 city2 farm3 barn3|35|1-2|dawn|all|.06|80|60 to 62 million, and tens of millions of strays|beast
horse|Horse|Equus caballus|farm animals|NE3 SO3 FL2 MP3 RM3 SW3 PC2 HI1|barn3 farm2 grass1|6|1-6|day|all|1|600|6.7 million|beast
cow|Cattle|Bos taurus|farm animals|MP3 SO3 RM3 SW2 PC2 NE2 FL2 HI2|farm3 grass2 barn3|30|5-60|day|all|1|900|87 million|beast
pig|Pig|Sus domesticus|farm animals|MP3 SO3 NE1 PC1 FL1|barn3|4|2-10|day|all|.5|250|75 million, most of them indoors|beast
sheep|Sheep|Ovis aries|farm animals|RM3 SW2 PC2 MP2 NE1 SO1|barn2 farm2 grass2|7|8-60|day|all|1|600|5 million|beast
goat|Goat|Capra hircus|farm animals|SO3 SW3 MP2 PC2 NE2 FL1|barn3 farm1 yard1|8|2-15|day|all|1|300|2.5 million|beast
chicken|Chicken|Gallus gallus|farm animals|SO3 MP3 NE3 PC3 RM2 SW2 FL2 HI3|barn3 yard1|10|4-15|day|all|1|100|1.5 billion, most of them indoors|bird
donkey|Donkey, mule and wild burro|Equus asinus|farm animals|SW2 SO2 MP1 RM1 PC1|barn2 farm1 scrub1|2|1-4|day|all|1|500|about 300,000|beast
wildhorse|Mustang|Equus caballus|big game|RM3 SW1 PC1|grass3 scrub3|0.15|3-12|day|all|1|1200|about 73,000|beast
llama|Llama and alpaca|Lama|farm animals|PC2 RM2 NE1 MP1|barn2 farm1|1.5|2-8|day|all|1|500|over 100,000|beast`
const pairs=s=>Object.fromEntries(s.split(' ').map(w=>[w.replace(/\d$/,''),Number(w.at(-1))]))
export const fauna=lines.trim().split('\n').map(l=>{
  const [id,name,latin,group,regions,habitat,km2,herd,active,season,seen,sight,total,body]=l.split('|')
  return {id,name,latin,group,regions:pairs(regions),habitat:pairs(habitat),km2:Number(km2),herd:herd.split('-').map(Number),active,season,seen:Number(seen),sight:Number(sight),total,body}
})
export const faunaById=id=>fauna.find(f=>f.id===id)
