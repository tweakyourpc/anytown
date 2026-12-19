// Mapped chains use shared, procedurally drawn signs.
const W='#f4f1ea'
const list=[
  // groceries and big boxes
  ['publix',/^publix/,'Publix','#3a8a2e',null,'#e8dcc2','#3a8a2e','script'],
  ['walmart',/^walmart/,'Walmart','#0071ce',null,'#d9d6cf','#0071ce'],
  ['target',/^target$|^super target/,'TARGET','#cc0000',null,W,'#cc0000'],
  ['homedepot',/home depot/,'THE HOME DEPOT','#ffffff','#f96302','#cfc7b8'],
  ['lowes',/^lowe'?s/,'LOWE\'S','#ffffff','#004990','#d8d4cb'],
  ['costco',/^costco/,'COSTCO','#e31837',null,'#d7d2c8','#005daa'],
  ['sams',/^sam'?s club/,'SAM\'S CLUB','#ffffff','#0067a0','#d5d4cf'],
  ['kroger',/^kroger/,'Kroger','#134b97',null,W],
  ['winndixie',/^winn.?dixie/,'Winn-Dixie','#da291c',null,W,'#da291c'],
  ['aldi',/^aldi/,'ALDI','#ffffff','#00005f','#d9d4ca','#ff7800'],
  ['wholefoods',/^whole foods/,'WHOLE FOODS','#ffffff','#00674b','#b9a98c'],
  ['traderjoes',/^trader joe/,'Trader Joe\'s','#c8102e',null,'#b8936a',null,'script'],
  ['sprouts',/^sprouts/,'Sprouts','#3b7f2b',null,'#e7dcc6'],
  ['heb',/^h-?e-?b\b/,'H-E-B','#ffffff','#e2231a','#d8d0c0'],
  ['bestbuy',/^best buy/,'BEST BUY','#111111','#fff200','#1d3b70'],
  ['dollargeneral',/^dollar general/,'DOLLAR GENERAL','#111111','#ffc220','#e8e3d8'],
  ['dollartree',/^dollar tree/,'Dollar Tree','#ffffff','#00953b','#e3ddcf'],
  ['familydollar',/^family dollar/,'FAMILY DOLLAR','#ffffff','#e31837','#e3ddcf'],
  ['tjmaxx',/^t\.?j\.? ?maxx/,'T·J·MAXX','#c8102e',null,W],
  ['marshalls',/^marshalls/,'Marshalls','#1c4c9c',null,W],
  ['ross',/^ross\b/,'ROSS','#0055a5',null,W],
  ['kohls',/^kohl'?s/,'KOHL\'S','#111111',null,W],
  ['macys',/^macy'?s/,'macy\'s','#e21a2c',null,W],
  ['barnes',/^barnes (&|and) noble/,'Barnes & Noble','#2a5934',null,'#e4dccb',null,'serif'],
  ['petsmart',/^petsmart/,'PETSMART','#ffffff','#e31837','#d8d2c6'],
  ['petco',/^petco/,'Petco','#00539b',null,W],
  ['autozone',/^autozone/,'AUTOZONE','#ffffff','#d52b1e',W,'#f26722'],
  ['oreilly',/^o'?reilly/,'O\'REILLY AUTO PARTS','#00a650',null,W],
  ['ace',/^ace hardware/,'ACE Hardware','#ffffff','#d40029','#e4ddd0'],
  ['tractorsupply',/^tractor supply/,'TRACTOR SUPPLY CO','#ffffff','#b5121b','#c9b99b'],
  // pharmacies and banks
  ['cvs',/^cvs/,'CVS pharmacy','#cc0000',null,W],
  ['walgreens',/^walgreens/,'Walgreens','#e31837',null,'#e8e0d0',null,'script'],
  ['chase',/^chase( bank)?$/,'CHASE','#ffffff','#117aca','#d9d6d0'],
  ['wellsfargo',/^wells fargo/,'WELLS FARGO','#ffcd41','#d71e28','#d9d2c4'],
  ['bofa',/^bank of america/,'BANK OF AMERICA','#012169',null,W,'#e31837'],
  ['ups',/^the ups store/,'The UPS Store','#ffb500','#351c15',W],
  // restaurants
  ['mcdonalds',/^mcdonald'?s/,'McDonald\'s','#ffc72c','#da291c','#c9b9a3',null,'bold',true],
  ['burgerking',/^burger king/,'BURGER KING','#d62300','#f5ebdc','#7a4a2a',null,'bold',true],
  ['wendys',/^wendy'?s/,'Wendy\'s','#e2203d',null,W,null,'script',true],
  ['tacobell',/^taco bell/,'TACO BELL','#ffffff','#702082','#e9e1d3',null,'bold',true],
  ['chickfila',/^chick.?fil.?a/,'Chick-fil-A','#dd0031',null,W,null,'script',true],
  ['subway',/^subway/,'SUBWAY','#ffc600','#008c15','#d6cdbd',null,'bold',true],
  ['starbucks',/^starbucks/,'STARBUCKS','#ffffff','#00704a','#c9bba4',null,'bold',true],
  ['dunkin',/^dunkin/,'DUNKIN\'','#ff671f',null,W,'#da1884','bold',true],
  ['dairyqueen',/^dairy queen/,'DAIRY QUEEN','#ffffff','#ee3124',W,null,'bold',true],
  ['pizzahut',/^pizza hut/,'Pizza Hut','#ee3124',null,'#e4d7c2',null,'script',true],
  ['dominos',/^domino'?s/,'DOMINO\'S','#ffffff','#006491',W,'#e31837','bold',true],
  ['papajohns',/^papa john'?s/,'PAPA JOHNS','#ffffff','#00573f',W,null,'bold',true],
  ['kfc',/^kfc|^kentucky fried/,'KFC','#ffffff','#a3080c',W,null,'bold',true],
  ['popeyes',/^popeyes/,'Popeyes','#ff7900',null,W,null,'script',true],
  ['arbys',/^arby'?s/,'Arby\'s','#d71920',null,'#e5d8c4',null,'script',true],
  ['sonic',/^sonic( drive.?in)?$/,'SONIC','#ffffff','#e40046','#d8cfc1','#0067b1','bold',true],
  ['wafflehouse',/^waffle house/,'WAFFLE HOUSE','#111111','#ffd100','#3a3430',null,'bold',true],
  ['crackerbarrel',/^cracker barrel/,'Cracker Barrel','#f2c14e','#6b3e1e','#8a6a4a',null,'serif',true],
  ['ihop',/^ihop/,'IHOP','#ffffff','#0b5fa5','#e5dccb','#e31837','bold',true],
  ['dennys',/^denny'?s/,'Denny\'s','#ffd200','#c8102e',W,null,'script',true],
  ['applebees',/^applebee'?s/,'Applebee\'s','#c8102e',null,'#d9c9ad',null,'script',true],
  ['olivegarden',/^olive garden/,'Olive Garden','#5c4b28',null,'#d8c7a5',null,'script',true],
  ['outback',/^outback/,'OUTBACK STEAKHOUSE','#8a1a12',null,'#c9ad86',null,'bold',true],
  ['chipotle',/^chipotle/,'CHIPOTLE','#ffffff','#451400','#b8a58a',null,'bold',true],
  ['panera',/^panera/,'PANERA BREAD','#4a6b2f',null,'#e3d6bd',null,'serif',true],
  ['fivegarage',/^five guys/,'FIVE GUYS','#ffffff','#c8102e',W,null,'bold',true],
  // fuel
  ['wawa',/^wawa/,'Wawa','#c8102e',null,W,'#ffd200','script',true],
  ['circlek',/^circle k/,'CIRCLE K','#ffffff','#da291c',W,'#f68b1f','bold',true],
  ['seveneleven',/^7.?eleven/,'7-ELEVEN','#008163',null,W,'#f15a22','bold',true],
  ['shell',/^shell$/,'SHELL','#dd1d21','#fbce07',W,null,'bold',true],
  ['racetrac',/^racetrac/,'RaceTrac','#ffffff','#e31837',W,'#ffcc00','bold',true],
  ['sunoco',/^sunoco/,'SUNOCO','#ffd100','#003da5',W,null,'bold',true],
  ['marathon',/^marathon/,'MARATHON','#ffffff','#e31837',W,'#003da5','bold',true],
  ['bp',/^bp$/,'bp','#ffffff','#009b3a',W,'#ffe600','bold',true],
  ['chevron',/^chevron/,'Chevron','#0054a4',null,W,'#e31837','bold',true],
  ['exxon',/^exxon/,'EXXON','#e31837',null,W,'#0e4c92','bold',true],
  ['mobil',/^mobil$/,'Mobil','#0e4c92',null,W,'#e31837','bold',true],
  ['speedway',/^speedway/,'SPEEDWAY','#ffffff','#e31837',W,null,'bold',true],
  ['caseys',/^casey'?s/,'CASEY\'S','#ffffff','#c8102e','#d9cbb1','#ffcd00','bold',true],
  ['quiktrip',/^quiktrip|^qt$/,'QT','#ffffff','#c8102e',W,null,'bold',true],
  ['buccees',/^buc.?ee'?s/,'BUC-EE\'S','#e31837','#ffd200','#c9b9a3',null,'bold',true],
  // car rental and moving trucks (mapped locations get rental vehicles)
  ['enterprise',/^enterprise/,'Enterprise','#ffffff','#169873','#e8e8e8','#169873'],
  ['national',/^national car rental/,'National','#ffffff','#0a5c36','#e8e8e8','#0a5c36'],
  ['hertz',/^hertz/,'Hertz','#000000','#ffcc00','#f2e33c','#111111'],
  ['avis',/^avis/,'Avis','#ffffff','#d4002a','#e8e8e8','#d4002a'],
  ['budget',/^budget( rent-a-car| truck)?$/,'Budget','#ffffff','#0033a0','#e8e8e8','#0033a0'],
  ['uhaul',/^u-?haul/,'U-Haul','#f26522','#ffffff','#e8e8e8','#f26522','bold',true],
]
export const brands=list.map(([key,match,text,ink,plate,wall,band,font='bold',pylon=false])=>({key,match,text,ink,plate,wall,band,font,
  pylon:pylon||['publix','walmart','target','walgreens','cvs','winndixie','homedepot','lowes'].includes(key)}))
export const fuelBrands=new Set(['wawa','circlek','seveneleven','shell','racetrac','sunoco','marathon','bp','chevron','exxon','mobil','speedway','caseys','quiktrip','buccees'])
export const bankBrands=new Set(['chase','wellsfargo','bofa'])
export const rentalBrands=new Set(['enterprise','national','hertz','avis','budget','uhaul'])
export const rentalType=key=>key==='uhaul'?'van':key==='enterprise'||key==='national'?'sedan':'compact'
const cache=new Map()
export function brandOf(name){
  if(!name)return null
  if(cache.has(name))return cache.get(name)
  const plain=name.toLowerCase().replace(/[’`]/g,'\'').trim()
  const found=brands.find(b=>b.match.test(plain))||null
  cache.set(name,found)
  return found
}
