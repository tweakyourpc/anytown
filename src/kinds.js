import {brandOf} from './brands.js'

// What every place is, and how its building should look. One line per kind:
//   look    how the building is drawn: shop, office, hotel, garage, worship, or a public building
//   map     OpenStreetMap types that mean this kind
//   name    names that mean it, when the map's type is missing or too broad
//   window  what stands behind the glass, sign the lettering, awning how often there is one
//   part    the object that marks it on the street
//   inside  an object that belongs indoors: only ever seen through the glass, never put on the sidewalk
// docs/places.md shows this table with counts; node scripts/places-tally.mjs --write makes it.
const table=[
  // Public buildings. `whole` ones own their building even when a café rents a corner of it.
  ['courthouse','Courthouse',{look:'courthouse',whole:1,map:'courthouse',name:/\bcourt ?house\b|\b(circuit|county|district|municipal|superior|supreme|probate|juvenile|family|magistrate|appeals|traffic|criminal|justice|city) courts?\b|\bcourt of\b|\bhall of justice\b|\bjudicial (center|building|complex)\b|\bjustice center\b/i,part:'column pediment'}],
  ['cityhall','City or town hall',{look:'cityhall',whole:1,map:'townhall',name:/\b(city|town|village|borough|county|municipal) (hall|building)\b|\bmunicipal (center|complex)\b|\b(county|city) (administration|government|office)s?\b|\bcounty commission/i,part:'clocktower'}],
  ['capitol','Capitol',{look:'courthouse',whole:1,name:/\bstate ?house\b|\bcapitol( building)?$/i}],
  ['government','Government office',{look:'bureau',map:'government diplomatic public_building',name:/\bfederal (building|center|office)\b|\bsocial security\b|\bdepartment of\b|\bmotor vehicles\b|\bdmv\b|\btax collector\b|\bhealth department\b|\bembassy\b|\bconsulate\b/i,part:'flagpole'}],
  ['police','Police or sheriff',{look:'police',whole:1,map:'police',name:/\bpolice\b|\bsheriff\b|\bhighway patrol\b|\bstate troopers?\b/i,part:'bluelamp'}],
  ['fire','Fire station',{look:'fire',whole:1,map:'fire_station',name:/\bfire (station|department|house|rescue)\b|\bfirehouse\b|\bengine (co|company|house)\b/i,part:'baydoor'}],
  ['jail','Jail or prison',{look:'jail',whole:1,map:'prison',name:/\b(jail|prison|penitentiary|detention|correctional)\b/i,part:'gatehouse'}],
  ['library','Library',{look:'library',whole:1,map:'library',name:/\b(public|branch|county|city|memorial|central|regional) library\b|\blibrary$/i,part:'bookdrop'}],
  ['post','Post office',{look:'post',map:'post_office',name:/\bpost office\b|\bpostal service\b|^usps\b/i,part:'mailbox'}],
  ['school','School',{look:'school',whole:1,map:'school kindergarten',name:/\b(elementary|middle|high|primary|charter|magnet|preparatory|montessori) (school|academy)\b|\bschool$/i,part:'schoolentry'}],
  ['college','College or university',{look:'college',whole:1,map:'college university',name:/\b(university|college)\b/i}],
  ['hospital','Hospital',{look:'hospital',whole:1,map:'hospital',name:/\bhospital\b|\bmedical center\b/i,part:'ambulancebay'}],
  ['museum','Museum',{look:'museum',whole:1,map:'museum arts_centre aquarium',name:/\bmuseum\b/i,part:'banner'}],
  ['station','Railway station',{look:'station',whole:1,map:'station bus_station',name:/\b(union|amtrak|train|railroad|railway|bus|central) (station|depot|terminal)\b|\btransit center\b/i,part:'stationclock'}],
  ['church','Church',{look:'church',whole:1,map:'christian unitarian_universalist',name:/\b(church|cathedral|chapel|basilica|parish|tabernacle|iglesia)\b(?! (st|street|ave|avenue|rd|road|hill)\b)/i}],
  ['worship','Synagogue, mosque or temple',{look:'worship',whole:1,map:'place_of_worship jewish muslim buddhist hindu taoist sikh bahai shinto multifaith',name:/\b(synagogue|temple|mosque|masjid|congregation|islamic center|chabad|gurdwara)\b/i}],
  ['community','Community or senior center',{look:'community',map:'community_centre sports_centre social_facility social_centre',name:/\b(community|senior|recreation|youth|convention|civic) cent(er|re)\b|\bymca\b|\belks lodge\b|\bamerican legion\b|\bvfw\b/i}],
  ['theatre','Theater or cinema',{look:'theatre',whole:1,map:'theatre cinema',name:/\b(theat(er|re)|cinemas?|playhouse|opera house)\b/i,part:'marquee'}],
  // Food and drink
  ['restaurant','Restaurant',{map:'restaurant food_court',name:/\b(grill|pizz(a|eria)|restaurant|kitchen|diner|tacos?|taqueria|bbq|barbecue|sushi|bistro|steakhouse|trattoria|cantina|noodles?|ramen)\b/i,window:'restaurant',sign:'serif',awning:.7,part:'menubox'}],
  ['fastfood','Fast food',{map:'fast_food',name:/\b(burgers?|wings?|subs|hot dogs?|chicken|sandwich(es)?|bagels?)\b/i,window:'fastfood',awning:.35,part:'menuboard'}],
  ['cafe','Café',{map:'cafe coffee tea coffee_shop internet_cafe',name:/\b(caf[eé]|coffee|espresso|tea ?house|teas?)\b/i,window:'coffee',sign:'italic',awning:.8,part:'cafetable'}],
  ['bakery','Bakery or sweets',{map:'bakery ice_cream confectionery chocolate pastry',name:/\b(baker(y|s)|donuts?|doughnuts?|ice cream|gelato|cakes?|cupcakes?|creamery|candy|chocolates?)\b/i,window:'cakes',sign:'italic',awning:.85,inside:'cakestand'}],
  ['bar','Bar or pub',{map:'bar pub biergarten nightclub brewery',name:/\b(bar|pub|tavern|saloon|brew(ery|ing|pub)|taproom|lounge|ale ?house)\b/i,window:'bar',sign:'serif',awning:.2,neon:'OPEN',part:'pubsign'}],
  // Shops
  ['clothes','Clothing and shoes',{map:'clothes shoes boutique bag fashion_accessories fabric tailor department_store',name:/\b(boutique|clothing|apparel|shoes?|fashions?|tailor|menswear)\b/i,window:'clothes',awning:.4,part:'shopwindow shopdoor awning'}],
  ['convenience','Corner store',{map:'convenience newsagent kiosk tobacco general variety_store e-cigarette',name:/\b(food mart|mini ?mart|corner store|smoke shop|vape|quick stop|deli mart|bodega|tobacco)\b/i,window:'market',awning:.45,neon:'OPEN',part:'icemachine'}],
  ['grocery','Grocery or market',{map:'supermarket grocery deli greengrocer butcher marketplace seafood health_food farm',name:/\b(supermarket|market|grocer(y|ies)?|foods?|deli|butcher|produce)\b/i,window:'market',awning:.75,part:'fruitcrate awning'}],
  ['liquor','Liquor or wine',{map:'alcohol wine beverages',name:/\b(liquors?|wines?|spirits)\b/i,window:'bottles',awning:.35,neon:'LIQUOR',inside:'winerack'}],
  ['pharmacy','Pharmacy',{map:'pharmacy chemist',name:/\b(pharmacy|drug ?store|drugs|apothecary)\b/i,window:'drugstore',awning:.3,part:'mortarsign'}],
  ['beauty','Beauty and nails',{map:'beauty cosmetics massage perfumery spa',name:/\b(nails?|spa|beauty|cosmetics?|lash(es)?|waxing|massage)\b/i,window:'salon',sign:'italic',awning:.4,inside:'salonchair'}],
  ['hair','Hairdresser or barber',{map:'hairdresser barber',name:/\b(hair|barber(s|shop)?|salon|cuts)\b/i,window:'salon',awning:.4,part:'barberpole'}],
  ['gift','Gifts and toys',{map:'gift toys stationery craft art_supplies party games video_games antiques second_hand charity ticket copyshop',name:/\b(gifts?|toys?|antiques?|thrift|crafts?|souvenirs?|goodwill|printing|games)\b/i,window:'shop',awning:.6,part:'displaytable'}],
  ['jewelry','Jewelry and watches',{map:'jewelry watches',name:/\b(jewel(ry|ers?)|diamonds?|watches)\b/i,window:'jewelry',sign:'serif',awning:.35,part:'streetclock'}],
  ['books','Books and music',{map:'books music musical_instrument photo',name:/\b(books?|bookstore|records|music|guitars?|comics)\b/i,window:'books',sign:'serif',awning:.7,part:'bookcart'}],
  ['phones','Phones and electronics',{map:'mobile_phone electronics computer telecommunication hifi appliance',name:/\b(wireless|mobile|cell ?phones?|electronics|computers?)\b/i,window:'phones',awning:.05}],
  ['optician','Glasses',{map:'optician hearing_aids',name:/\b(optical|optician|eyewear|vision|eyecare|optometr)/i,window:'phones',awning:.2,part:'glassessign'}],
  ['furniture','Furniture and home',{map:'furniture bed carpet interior_decoration kitchen lighting curtain houseware',name:/\b(furniture|mattress|carpets?|rugs|flooring|interiors?|lighting|home decor)\b/i,window:'furniture',awning:.25}],
  ['hardware','Hardware and garden',{map:'hardware doityourself paint garden_centre trade locksmith',name:/\b(hardware|lumber|paints?|tools|garden cent(er|re)|nursery|locksmith|supply)\b/i,window:'shop',awning:.4,part:'wheelbarrow'}],
  ['florist','Florist',{map:'florist',name:/\b(florists?|flowers?|floral)\b/i,window:'flowers',sign:'italic',awning:.9,part:'flowerbucket'}],
  ['sports','Sports and bicycles',{map:'sports outdoor bicycle golf fishing running yoga fitness_centre gym boxing dance',name:/\b(sports?|bikes?|bicycles?|cycles?|fitness|gym|yoga|pilates|karate|crossfit|surf|tackle)\b/i,window:'sports',awning:.2,part:'bikerack'}],
  ['pet','Pets and vets',{map:'pet pet_grooming veterinary animal_boarding',name:/\b(pets?|veterinar(y|ian)|animal|grooming|dogs?|cats?)\b/i,window:'shop',awning:.3}],
  ['tattoo','Tattoo studio',{map:'tattoo erotic',name:/\btattoo/i,window:'bar',awning:.05,neon:'TATTOO'}],
  ['laundry','Laundry or dry cleaner',{map:'laundry dry_cleaning',name:/\b(laundr(y|omat)|cleaners?|wash ?house)\b/i,window:'laundry',awning:.3,neon:'OPEN',inside:'washer'}],
  ['gallery','Gallery',{map:'gallery art frame',name:/\b(gallery|galleries|art studio|framing)\b/i,window:'gallery',sign:'serif',awning:.05}],
  // Services
  ['bank','Bank',{look:'bank',map:'bank bureau_de_change',name:/\b(bank|credit union|savings|trust company)\b/i,window:'office',sign:'serif',awning:0,part:'atm'}],
  ['doctor','Doctor, dentist or clinic',{map:'clinic doctors dentist healthcare therapist physiotherapist',name:/\b(dent(al|ist(ry)?)|orthodont|clinic|medical|doctors?|physicians?|pediatrics?|dermatology|chiropractic|therapy|health|urgent care|kidney care|m\.?d\.?$)\b/i,window:'office',awning:.12}],
  ['office','Office or agency',{map:'company lawyer insurance estate_agent association ngo it financial financial_advisor accountant tax_advisor consulting architect educational_institution advertising_agency property_management coworking employment_agency newspaper research travel_agent travel_agency political_party foundation union engineer religion bail_bond_agent energy_supplier graphic_design',name:/\b(law( offices?)?|attorneys?|insurance|realty|real estate|llp|llc|inc|associates|agency|partners|consult(ing|ants)|accounting|tax|financial|bail bonds|foundation|association|group|company|corporation|headquarters|studio)\b\.?/i,window:'office',sign:'serif',awning:.06,part:'brassplate'}],
  ['hotel','Hotel or motel',{look:'hotel',whole:1,map:'hotel motel hostel guest_house',name:/\b(hotel|motel|inn|suites|lodge|hostel)\b/i,window:'office',part:'hotelcanopy'}],
  ['garage','Car repair and parts',{look:'garage',map:'car_repair tyres car_parts motorcycle car_wash motorcycle_repair',name:/\b(auto (repair|body|service|care|parts)|automotive|tires?|mufflers?|collision|transmissions?|garage|car wash|oil change|body shop)\b/i,window:'garage',awning:0,part:'tirerack'}],
  ['cardealer','Car dealer or rental',{map:'car car_rental boat caravan taxi',name:/\b(motors|chevrolet|ford|toyota|honda|dealership|rent-?a-?car)\b/i,window:'phones',awning:0}],
  ['fuel','Gas station',{map:'fuel',name:/\b(gas station|fuel|petroleum)\b/i,window:'market',awning:.1,neon:'OPEN',part:'gaspump'}]
]
const known=kind=>({look:'shop',window:'shop',sign:'bold',awning:.6,...kind,map:new Set((kind.map||'').split(' '))})
export const kinds=Object.fromEntries(table.map(([key,title,kind])=>[key,{key,title,...known(kind)}]))
const list=Object.values(kinds),byMap=new Map(list.flatMap(k=>[...k.map].filter(Boolean).map(t=>[t,k])))

// Names the map often files under a broad type, or under none.
const chains=Object.entries({
  grocery:/^(publix|kroger|winn-?dixie|aldi$|trader joe'?s|sprouts$|sprouts farmers|h-?e-?b|safeway|costco|sam'?s club|walmart|target$|super target)\b/i,
  pharmacy:/^(walgreens|rite aid|duane reade|cvs)\b/i,
  pet:/^(petsmart|petco)\b/i,
  books:/^(barnes & noble)\b/i,
  optician:/^(warby parker|sunglass hut)\b/i,
  jewelry:/^(pandora$)\b/i,
  clothes:/^(t\.?j\.? ?maxx|marshalls$|ross$|ross dress|kohl'?s|macy'?s|burlington|urban outfitters|lululemon|anthropologie|uniqlo|zara$|h&m|banana republic|victoria'?s secret|the north face)\b/i,
  bakery:/^(ben & jerry'?s|baskin-?robbins)\b/i,
  restaurant:/^(waffle house|cracker barrel|ihop|denny'?s|applebee'?s|olive garden|outback$|outback steak|buffalo wild wings)\b/i,
  bank:/^(chase|bank of america|wells fargo|u\.?s\.? bank|td bank|pnc|citi(bank|zens)|truist|bmo|keybank|santander|regions|fifth third|capital one|m&t|huntington)\b/i,
  phones:/^(at&t|verizon|t-mobile|metro by t-mobile|boost mobile|cricket|xfinity|spectrum|apple store|apple$|best buy)\b/i,
  gift:/^(fedex office|the ups store|fedex|staples|office depot|goodwill|salvation army|hallmark|dollar general|dollar tree|family dollar|the salvation army)\b/i,
  fastfood:/^(subway|jimmy john'?s|chipotle|potbelly|five guys|panda express|qdoba|sweetgreen|shake shack|wingstop|popeyes|raising cane'?s|jack in the box|auntie anne'?s|einstein bros|mcdonald'?s|wendy'?s|chick-?fil-?a|dairy queen|domino'?s|papa john'?s|kfc|arby'?s|sonic$|sonic drive|cava$|carl'?s jr|little caesars?|pret a manger|panera)\b/i,
  cafe:/^(starbucks|dunkin'?|peet'?s|blue bottle|caribou|dutch bros|tim hortons|gong cha|kung fu tea|smoothie king)/i,
  office:/^(h&r block|state farm|allstate|geico|farmers|liberty tax|jackson hewitt|re\/max|coldwell banker|keller williams|century 21|compass|wework)\b/i,
  fuel:/^(shell|chevron|exxon|mobil|bp|sunoco|citgo|texaco|valero|marathon|conoco|phillips 66|76|arco|sinclair)$/i,
  convenience:/^(racetrac|buc-?ee'?s|7-eleven|circle k|quiktrip|speedway|wawa|sheetz|casey'?s|kwik)/i,
  garage:/^(firestone|midas|jiffy lube|goodyear|valvoline|meineke|pep boys|caliber|autozone|o'?reilly|advance auto|napa)\b/i,
  hardware:/^(sherwin-?williams|ace hardware|true value|home depot|lowe'?s)\b/i,
  beauty:/^(sephora|ulta|european wax|massage envy|bath & body)/i,
  hair:/^(great clips|supercuts|sport clips|drybar|fantastic sams)/i
})
// Types that say little: a clear name counts for more. A "library" may still be a reading room.
const broad=new Set(['post_office','government','public_building','company','association','ngo','yes','attraction','arts_centre','religion','convenience','educational_institution','place_of_worship','community_centre','general','information'])
const publicFirst=list.filter(k=>/courthouse|cityhall|capitol|police|fire|jail|library|post|school|hospital|museum|station|church|worship|theatre/.test(k.key))
// Things that stand outdoors. They never give their name to the building beside them.
const outdoors=new Set(`artwork park garden gate bus_stop tram_stop halt parking bicycle_parking motorcycle_parking bicycle_rental charging_station waste_basket recycling bollard lift_gate
  cycle_barrier sally_port stile toll_booth atm post_box parcel_locker telephone toilets drinking_water shelter playground pitch swimming_pool dog_park picnic_site bbq information board map guidepost sign
  terminal viewpoint monument subway subway_entrance train_station_entrance entrance cemetery grave_yard brownfield ruins marina dock ferry_terminal swimming_area golf_course miniature_golf chess
  basketball tennis baseball soccer american_football softball volleyball beachvolleyball skateboard pickleball table_tennis athletics boules horseshoes four_square hopscotch shuffleboard tetherball racquet handball american_handball multi`.split(/\s+/))
export const isOutdoors=trade=>outdoors.has(trade)
const cache=new Map()
export function kindOf(name='',trade=''){
  name||='';trade||=''
  if(outdoors.has(trade))return null
  const id=trade+'|'+name
  if(cache.has(id))return cache.get(id)
  const mapped=byMap.get(trade),chain=chains.find(([,m])=>m.test(name.trim().replace(/[’`]/g,'\'')))
  let kind=mapped
  if(chain&&(!mapped||broad.has(trade)))kind=kinds[chain[0]]
  else if(broad.has(trade)||!mapped)kind=[...mapped?publicFirst:list].find(k=>k.name?.test(name))||mapped||null
  // "The Library" is a bar and "Old Courthouse Grill" a restaurant: a precise type from the map wins.
  if(cache.size>20000)cache.clear()
  cache.set(id,kind)
  return kind
}
// Federal building survey: what an unnamed building is used for.
const surveyed=[[/Emergency Response/,'emergency'],[/Pre-K|Other Educational/,'school'],[/Colleges/,'college'],[/Commercial Hospital/,'hospital'],[/Religious/,'church'],
  [/Community Center|Arena/,'community'],[/^Government/,'government'],[/Medical Office|Veterinary/,'doctor'],[/Commercial Banks/,'bank'],[/Theaters/,'theatre'],[/Temporary Lodging/,'hotel']]
export function surveyedKind(use=''){
  const key=surveyed.find(([m])=>m.test(use))?.[1]
  return key==='emergency'?kinds.government:kinds[key]||null
}
// Every place in one building: who gives it its name, and who only rents a shop in it.
export function rank(place){
  const kind=kindOf(place.name,place.trade)
  return kind?.whole&&!/school|college|station|worship|church/.test(kind.key)?3:brandOf(place.name)?2:kind?.whole?1.5:kind?1:0
}
