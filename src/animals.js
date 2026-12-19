// Animal registry: the canon list behind wildlife simulation and the zoo.
// One entry per species the game maintains or prototypes. `live` entries
// drive the ambient wildlife in src/wildlife.js; `prototype` entries are
// zoo display cases first and graduate to wild behaviour later. Geometry
// fields (size/wing/colours) are shared by both. SKUs are sequential per
// department (AT-Z-###), like the Workshop catalog in src/workshop.js.
const ALL=[0,1,2,3,4,5,6,7,8,9,10,11]
const MIG=[1,3,4,8,9,10]
export const ANIMALS=[
  // Florida & Gulf Coast (wetlands, coasts, towns of the southeast)
  {id:'egret',common:'Great Egret',scientific:'Ardea alba',order:'Pelecaniformes',family:'Ardeidae',className:'Aves',conservation:'Least Concern',
    regions:'Atlantic & Gulf coasts, Florida, wetlands across the Americas',migration:'Year-round in Florida; northern birds migrate south for winter',
    home:'Pond and marsh edges, wet grassland',diet:'Fish, frogs, small reptiles',status:'live',
    game:'Wades pond and pool edges, flies in slow and lands to forage; flushes at ~24 m.',where:'FL & Gulf Coast, the Southeast',
    size:1,wing:.85,body:'#f2f0e7',wingCol:'#e9e7df',beak:'#e8b64c',beakLen:.22,neck:.34,leg:.5,habitat:'water',flush:24,fly:9,flap:2.2,glide:true,wm:(lat,gulf)=>gulf||lat<33,months:ALL},
  {id:'heron',common:'Great Blue Heron',scientific:'Ardea herodias',order:'Pelecaniformes',family:'Ardeidae',className:'Aves',conservation:'Least Concern',
    regions:'North America, coast to coast near water',migration:'Year-round in the South; northern birds migrate to coasts for winter',
    home:'Large ponds, rivers, marshes',diet:'Fish, amphibians, small mammals',status:'live',
    game:'Stand-and-wait hunter at the water edge; flushes far (~28 m) and glides off.',where:'Florida & Gulf Coast, temperate waters',
    size:1.1,wing:.95,body:'#7d8aa0',wingCol:'#66738a',beak:'#c9a45c',beakLen:.24,neck:.3,leg:.55,habitat:'water',flush:28,fly:10,flap:1.8,glide:true,wm:(lat,gulf)=>gulf||lat<40,months:ALL},
  {id:'spoonbill',common:'Roseate Spoonbill',scientific:'Platalea ajaja',order:'Pelecaniformes',family:'Threskiornithidae',className:'Aves',conservation:'Least Concern',
    regions:'Gulf & Atlantic coasts of Florida, Caribbean, South America',migration:'Mostly resident; post-breeding dispersal northward in summer',
    home:'Shallow coastal lagoons and marsh pools',diet:'Small fish and crustaceans sifted with its bill',status:'live',
    game:'Sweeps its spoon bill side to side in the shallows; pink plumage makes it unmissable in Florida wetlands.',where:'Florida & Gulf Coast (coastal)',
    size:.95,wing:.8,body:'#f2a0b5',wingCol:'#ee8fa8',beak:'#8a8f96',beakLen:.2,neck:.22,leg:.42,habitat:'water',flush:24,fly:9,flap:2.4,glide:true,spoon:true,wm:(lat,gulf)=>gulf,months:[2,3,4,5,6,7,8,9]},
  {id:'parakeet',common:'Monk Parakeet',scientific:'Myiopsitta monachus',order:'Psittaciformes',family:'Psittacidae',className:'Aves',conservation:'Least Concern',
    regions:'Native to South America; established colonies in Florida cities',migration:'Year-round resident (introduced)',home:'Urban parks, palm crowns; builds huge communal stick nests',
    diet:'Seeds, fruit, blossoms',status:'live',game:'Fast, noisy green flocks around city trees; the "green parrots" now common in Florida towns.',where:'Florida & Gulf Coast cities',
    size:.62,wing:.3,body:'#57a83e',wingCol:'#478a34',beak:'#e8d8c8',beakLen:.06,neck:.04,leg:.1,habitat:'urban',flush:14,fly:11,flap:9,wm:(lat,gulf)=>gulf||lat<33,months:ALL},
  {id:'grackle',common:'Boat-tailed Grackle',scientific:'Quiscalus major',order:'Passeriformes',family:'Icteridae',className:'Aves',conservation:'Least Concern',
    regions:'Atlantic & Gulf coasts, Florida to Texas',migration:'Year-round resident',home:'Parking lots, lawns, marsh edges',diet:'Omnivore: insects, grain, scraps',status:'live',
    game:'Struts on lawns and lots with its long keel tail; bold around people.',where:'Florida & Gulf Coast, temperate towns',
    size:.85,wing:.4,body:'#26262e',wingCol:'#1d1d24',beak:'#1a1a20',beakLen:.11,neck:.05,leg:.14,habitat:'urban',flush:9,fly:11,flap:6,wm:(lat,gulf)=>gulf||lat<44,months:ALL},
  {id:'anole',common:'Green Anole',scientific:'Anolis carolinensis',order:'Squamata',family:'Dactyloidae',className:'Reptilia',conservation:'Least Concern',
    regions:'Southeastern US to Texas',migration:'Year-round; torpid in cold snaps',home:'Shrubs, fences, sunny walls',diet:'Small insects',status:'live',
    game:'Freezes flat on bark or concrete, then darts a metre or two when approached.',where:'Florida, Southeast (warm months)',
    size:.55,wing:0,body:'#6da34a',wingCol:'#5a8a3e',beak:'#000000',beakLen:0,neck:0,leg:.02,habitat:'ground',flush:7,fly:0,flap:0,lizard:true,wm:lat=>lat<37,months:[3,4,5,6,7,8,9]},
  {id:'stork',common:'Wood Stork',scientific:'Mycteria americana',order:'Ciconiiformes',family:'Ciconiidae',className:'Aves',conservation:'Least Concern (recovered; formerly Endangered in the US)',
    regions:'Florida and Gulf Coast wetlands',migration:'Breeds in Florida winter–spring; disperses north in summer',
    home:'Shallow marshes and pond margins',diet:'Fish taken by touch — bill snaps shut in ~25 ms',status:'prototype',
    game:'Zoo prototype (White Ibis Creek exhibit): the big black-and-white wader planned for Florida marshes.',where:'Florida & Gulf Coast (planned)',
    size:1.15,wing:1,body:'#f0eee8',wingCol:'#2c2c30',beak:'#3a3630',beakLen:.26,neck:.3,leg:.55,habitat:'water',flush:30,fly:10,flap:1.8,glide:true,wm:(lat,gulf)=>gulf,months:ALL},
  {id:'flamingo',common:'American Flamingo',scientific:'Phoenicopterus ruber',order:'Phoenicopteriformes',family:'Phoenicopteridae',className:'Aves',conservation:'Least Concern',
    regions:'Caribbean; increasing wild visitors to South Florida coasts',migration:'Irregular post-breeding dispersal into Florida after storms',
    home:'Saline lagoons and tidal flats',diet:'Algae and brine shrimp (the pink is dietary)',status:'prototype',
    game:'Zoo prototype (White Ibis Creek): a rare-wild-visitor exhibit for the Florida coast.',where:'South Florida coast (planned)',
    size:1.15,wing:.9,body:'#e86a8a',wingCol:'#d84f74',beak:'#e8c8d8',beakLen:.2,neck:.42,leg:.62,habitat:'water',flush:30,fly:10,flap:2,glide:true,wm:(lat,gulf)=>gulf&&lat<28,months:ALL},
  // Temperate interior & towns (the default Anytown roster)
  {id:'robin',common:'American Robin',scientific:'Turdus migratorius',order:'Passeriformes',family:'Turdidae',className:'Aves',conservation:'Least Concern',
    regions:'North America-wide',migration:'Year-round in most of the US; northern birds move south in winter',
    home:'Lawns, gardens, open woodland',diet:'Earthworms, berries, insects',status:'live',
    game:'The lawn bird: runs a few steps, tilts, freezes — listening for worms before it flushes short.',where:'Everywhere in the continental US',
    size:.7,wing:.28,body:'#6b5546',breast:'#b8522f',wingCol:'#5a4638',beak:'#d8a03c',beakLen:.07,neck:.03,leg:.11,habitat:'ground',flush:8,fly:10,flap:8,wm:()=>true,months:ALL},
  {id:'sparrow',common:'House Sparrow',scientific:'Passer domesticus',order:'Passeriformes',family:'Passeridae',className:'Aves',conservation:'Least Concern',
    regions:'Worldwide with humans; all US towns',migration:'Year-round resident',home:'Along every street: eaves, crumbs, feeders',diet:'Seeds and scraps',status:'live',
    game:'Tiny street flocks that burst up from the curb when you get within a few metres.',where:'Everywhere people are',
    size:.5,wing:.2,body:'#9a7d5c',wingCol:'#857052',beak:'#6e5a44',beakLen:.045,neck:.02,leg:.07,habitat:'ground',flush:6,fly:9,flap:11,wm:()=>true,months:ALL},
  {id:'pigeon',common:'Rock Pigeon',scientific:'Columba livia',order:'Columbiformes',family:'Columbidae',className:'Aves',conservation:'Least Concern',
    regions:'Cities worldwide',migration:'Year-round resident',home:'Plazas, ledges, grain lots',diet:'Seeds, crumbs',status:'live',
    game:'Plaza flocks; takes off in a clatter when the way is blocked.',where:'Cities and towns everywhere',
    size:.8,wing:.35,body:'#8d929c',wingCol:'#767c88',beak:'#4a4a52',beakLen:.05,neck:.05,leg:.09,habitat:'urban',flush:9,fly:13,flap:7,wm:()=>true,months:ALL},
  {id:'cardinal',common:'Northern Cardinal',scientific:'Cardinalis cardinalis',order:'Passeriformes',family:'Cardinalidae',className:'Aves',conservation:'Least Concern',
    regions:'Eastern & central US, Mexico',migration:'Year-round resident',home:'Shrubby edges, gardens, woodland borders',diet:'Seeds, fruit, insects',status:'live',
    game:'The red flash in the shrubs. Perches up in trees and shrubs, flushes to cover.',where:'East & central US (not far west)',
    size:.65,wing:.25,body:'#c23b2e',wingCol:'#a83226',beak:'#e07a3c',beakLen:.06,neck:.03,leg:.09,habitat:'perch',flush:11,fly:9,flap:9,crest:true,wm:lat=>lat<45,months:ALL},
  {id:'crow',common:'American Crow',scientific:'Corvus brachyrhynchos',order:'Passeriformes',family:'Corvidae',className:'Aves',conservation:'Least Concern',
    regions:'North America-wide',migration:'Year-round; northern birds gather in winter roosts',home:'Farmland, parks, towns, woodland',diet:'Omnivore: carrion, insects, corn, scraps',status:'live',
    game:'Mostly overhead: crosses town on slow wingbeats, gliding between flaps, and drops in to fields.',where:'Everywhere in the US',
    size:1.05,wing:.55,body:'#22242a',wingCol:'#1a1c21',beak:'#191b1f',beakLen:.11,neck:.05,leg:.16,habitat:'fly',flush:20,fly:12,flap:4.5,glide:true,wm:()=>true,months:ALL},
  {id:'goose',common:'Canada Goose',scientific:'Branta canadensis',order:'Anseriformes',family:'Anatidae',className:'Aves',conservation:'Least Concern',
    regions:'Breeds across Canada & the northern US; winters across the US',migration:'Spring (Mar–May) and fall (Sep–Nov) flights; many city flocks now resident year-round',
    home:'Park ponds, fields, lawns by water',diet:'Grasses, grain, aquatic plants',status:'live',
    game:'Migration flocks move through in spring and fall; local groups graze the park by the pond.',where:'Temperate & northern US (migration peaks spring/fall)',
    size:1.5,wing:1.1,body:'#8d8378',wingCol:'#7a7166',beak:'#3c3a36',beakLen:.1,neck:.18,leg:.16,habitat:'water',flush:34,fly:15,flap:3,glide:true,wm:lat=>lat>31,months:MIG},
  {id:'mallard',common:'Mallard',scientific:'Anas platyrhynchos',order:'Anseriformes',family:'Anatidae',className:'Aves',conservation:'Least Concern',
    regions:'North America-wide near fresh water',migration:'Northern birds migrate; southern and park birds resident',home:'Ponds, marshes, slow streams',diet:'Plants, seeds, invertebrates',status:'live',
    game:'The park-pond duck: dabbles at the edge and bursts off low over the water when pressed.',where:'Everywhere near fresh water',
    size:.8,wing:.5,body:'#8a7a63',wingCol:'#74624c',beak:'#d8a03c',beakLen:.09,neck:.06,leg:.09,habitat:'water',flush:16,fly:12,flap:6,wm:lat=>lat>29,months:ALL},
  {id:'junco',common:'Dark-eyed Junco',scientific:'Junco hyemalis',order:'Passeriformes',family:'Icteridae',className:'Aves',conservation:'Least Concern',
    regions:'Breeds in northern forests; winters across the US',migration:'Arrives for winter (Nov–Mar), leaves for northern breeding grounds in spring',
    home:'Woodland floor, gardens, brushy ground in winter',diet:'Seeds and insects gleaned from the ground',status:'live',
    game:'Winter visitor to northern towns: small slate-grey ground birds bouncing under shrubs.',where:'Northern US in winter (Nov–Mar)',
    size:.45,wing:.18,body:'#5a6068',wingCol:'#4a4f58',beak:'#c8a0a8',beakLen:.04,neck:.02,leg:.06,habitat:'ground',flush:7,fly:9,flap:11,wm:lat=>lat>37,months:[10,11,0,1,2,3]},
  {id:'osprey',common:'Osprey',scientific:'Pandion haliaetus',order:'Accipitriformes',family:'Pandionidae',className:'Aves',conservation:'Least Concern',
    regions:'Coasts and large waters worldwide; US coasts & lakes',migration:'Long-distance migrant: breeds in North America, winters in Central/South America',
    home:'Open water with fish; nests on poles and platforms',diet:'Live fish, caught with feet-first plunges',status:'prototype',
    game:'Zoo prototype (Prototype Aviary): the fish-hawk planned for Florida and large-lake districts.',where:'Coasts & big lakes (planned)',
    size:1.25,wing:1,body:'#e8e4da',wingCol:'#4a4238',beak:'#2c2c30',beakLen:.09,neck:.06,leg:.09,habitat:'water',flush:34,fly:16,flap:3,glide:true,wm:(lat,gulf)=>gulf||lat>38,months:[2,3,4,5,6,7,8,9]},
  {id:'eagle',common:'Bald Eagle',scientific:'Haliaeetus leucocephalus',order:'Accipitriformes',family:'Accipitridae',className:'Aves',conservation:'Least Concern (recovered)',
    regions:'North America near large water bodies',migration:'Northern birds move to open water/coasts for winter',home:'Lakes, rivers, coasts',diet:'Fish, waterbirds, carrion',status:'prototype',
    game:'Zoo prototype (Prototype Aviary): a rare soaring visitor planned for big-water districts, not a yard bird.',where:'Large waters, Alaska to the Gulf (planned)',
    size:1.6,wing:1.35,body:'#6b4e33',wingCol:'#54392a',head:'#f2f0e6',beak:'#e8b64c',beakLen:.12,neck:.05,leg:.1,habitat:'fly',flush:40,fly:17,flap:2.2,glide:true,wm:()=>true,months:ALL},
  // Farm & domestic (long-standing in-game animals, zoo paddock residents)
  {id:'horse',common:'Domestic Horse',scientific:'Equus ferus caballus',order:'Perissodactyla',family:'Equidae',className:'Mammalia',conservation:'Domestic',
    regions:'Farms everywhere',migration:'—',home:'Pasture and paddock',diet:'Grasses, hay, grain',status:'live',game:'Rideable in Anytown whose farm rows are full of them; zoo farm paddock residents.',where:'Farms & the zoo farm paddock'},
  {id:'cow',common:'Domestic Cattle',scientific:'Bos taurus',order:'Artiodactyla',family:'Bovidae',className:'Mammalia',conservation:'Domestic',
    regions:'Farms everywhere',migration:'—',home:'Pasture',diet:'Grasses, hay',status:'live',game:'Pasture herds around Anytown farm plots; zoo farm paddock residents.',where:'Farms & the zoo farm paddock'},
]
ANIMALS.forEach((a,i)=>{a.sku='AT-Z-'+String(i+1).padStart(3,'0')})
export const animalById=id=>ANIMALS.find(a=>a.id===id)
export const REGIONS=[
  {id:'florida',name:'Florida & Gulf Coast',blurb:'Wetlands, lagoons and subtropical towns: herons, spoonbills, parakeets and anoles.'},
  {id:'interior',name:'North American Interior',blurb:'Towns, farms and parkland across the temperate US: robins, cardinals, crows, geese and the farm herd.'},
  {id:'prototype',name:'Prototype Aviary',blurb:'Species being modelled before they earn wild behaviour: wood stork, flamingo, osprey, bald eagle.'},
]
const FLORIDA=new Set(['egret','heron','spoonbill','parakeet','grackle','anole'])
export function regionOf(a){
  if(a.status==='prototype')return 'prototype'
  return FLORIDA.has(a.id)?'florida':'interior'
}
