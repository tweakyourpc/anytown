// Anytown Workshop: a walk-in supercenter at Bell Road and Mill Road where game assets are tried before they ship.
import {K,lit,surface,pane,metal} from './mesh.js'
import {ANIMALS} from './animals.js'
import {placeFoundry} from './foundry.js'
import {shapes} from './engine/shapes/index.js'
import {handmade} from './handmade.js'
import {rect} from './math.js'
import {community, TIERS, unlocked, votesFor, LIGHTS, STOP} from './community.js'
import {collection} from './inflatables.js'
import {accessSign,drawBay} from './bays.js'
import {lightTree,candyCane,spooks} from './holidays.js'

export const WORKSHOP = {x: 158, z: 112, w: 80, d: 40, h: 8}
const brand = '#245d7a', accent = '#f2a81d', steel = '#3c4a52', ink = '#1d2a31'

// Each department hangs a sign over its row. Items: [prop fields, label, status, SKU when it is not the department's next number].
const departments = [
  {name: 'ROAD SIGNS', code: 'RS', x: -24, z: 11, from: -35, to: -13, tint: '#d9d2c2', items: [
    [{type: 'model', model: 'stop', feature:STOP}, 'Stop sign', 'Sculta prototype'],
    [{type: 'model', model: 'advance'}, 'Railroad ahead', 'Sculta prototype'],
    [{type: 'model', model: 'crossbuck'}, 'Crossbuck', 'Sculta prototype'],
    [{type: 'limit', speed: 25}, 'Speed limit', 'In game'],
    [{type: 'gore', exit: 12}, 'Exit gore sign', 'In game'],
    [{type: 'mile', mile: 42}, 'Mile marker', 'In game'],
    [{type: 'access'}, 'Accessible parking sign', 'In game']]},
  {name: 'STREET FURNITURE', code: 'SF', x: -22, z: -1, from: -35, to: -9, tint: '#d3d9cf', items: [
    [{type: 'lamp'}, 'Street lamp', 'In game'],
    [{type: 'hydrant'}, 'Hydrant', 'In game'],
    [{type: 'bench'}, 'Bench', 'In game'],
    [{type: 'bin'}, 'Trash can', 'In game'],
    [{type: 'bike'}, 'Bicycle', 'In game'],
    [{type: 'board', text: 'PIE $3'}, 'Sidewalk board', 'In game'],
    [{type: 'produce'}, 'Produce stand', 'In game'],
    [{type: 'bale'}, 'Hay bale', 'In game']]},
  {name: 'MAILBOXES', code: 'MB', x: -22, z: -13, from: -35, to: -9, tint: '#d8d4c8', items: [
    [{type: 'mailbox', body: '#1b1d1f', post: '#5a3b25'}, 'Curbside, black', 'In game'],
    [{type: 'mailbox', body: '#eeeee8', post: '#eeeee8'}, 'Curbside, white', 'In game'],
    [{type: 'mailbox', body: '#2e4a35', post: '#2e4a35', flag: true}, 'Flag up', 'In game'],
    [{type: 'mail'}, 'Collection box', 'In game'],
    [{type: 'model', model: 'cluster-mailbox'}, 'Cluster box', 'Sculta prototype'],
    [{type: 'model', model: 'wall-mailbox'}, 'Wall box by the door', 'Sculta prototype']]},
  {name: 'GARAGE', code: 'GA', x: 24.5, z: 12, from: 13, to: 36, tint: '#cfd3d6', ride: true, items: [
    [{type: 'compact', color: '#5287a3'}, 'Mazda', 'Drive it out'],
    [{type: 'sedan', color: '#e4bf81'}, 'Executive', 'Drive it out'],
    [{type: 'pickup', color: '#b43b25'}, 'Red pickup', 'Drive it out'],
    [{type: 'wagon', color: '#536844'}, 'County wagon', 'Drive it out'],
    [{type: 'van', color: '#cebe98'}, 'Panel van', 'Drive it out'],
    [{type: 'taxi', color: '#e8b923'}, 'Yellow cab', 'Drive it out'],
    [{type: 'roadster', color: '#d72719'}, 'Marigold', 'Drive it out']]},
  {name: 'SCHOOL ZONE', code: 'SZ', x: 22, z: -1, from: 12, to: 32, tint: '#e1e7c4', items: [
    [{type: 'model', model: 'school'}, 'School crossing', 'Sculta prototype'],
    [{type: 'model', model: 'school-speed'}, 'School speed limit', 'Sculta prototype'],
    [{type: 'limit', speed: 20}, 'Speed limit 20', 'In game']]},
  {name: 'RAILROAD', code: 'RR', x: 22, z: -11, tint: '', items: []},
  ...['SEASONAL','SEASONAL'].map((name,i)=>({
    name,code:i?'OD':'SL',x:-30+i*15,z:-7,from:-35.25+i*15,to:-24.75+i*15,tint:'#285644',
    items:collection.slice(i*4,i*4+4).map((label,j)=>[{figure:i*4+j},label,'In game'])
  })),
  {name:'HOLIDAY LIGHTING',code:'HL',x:21,z:-6.4,from:18,to:24,tint:'#255651',items:[
    [{lamp:'tree'},'Spiral light tree','In game'],[{lamp:'canes'},'Candy cane path','In game']]},
  {name:'EXPERIMENTAL TECHNOLOGIES',code:'EX',x:0,z:-15.5,from:0,to:0,items:[
    [{feature:LIGHTS},'Anytown Lights · Year-round Edition','Public test']]},
  {name: 'COMING SOON', code: 'CS', x: 0, z: -15, from: -5, to: 5, tint: '#efe2c4', items: [
    [{crate: true}, 'School bus', 'Planned', 'AT-TR-001'],
    [{crate: true}, 'Mail van', 'Planned', 'AT-TR-002'],
    [{crate: true}, 'Garbage truck', 'Planned', 'AT-TR-003'],
    [{crate: true}, 'Grain elevator', 'Planned', 'AT-FM-001']]},
]

// Displays placed by hand rather than on a department row.
const railroad = [
  {sku: 'AT-RR-001', model: 'crossing-signal', x: 9, z: -10, label: 'Crossing signal and gate', status: 'Sculta prototype', plaqueX: -1.2},
  {sku: 'AT-RS-003', model: 'crossbuck', x: 30, z: -10, label: 'Crossbuck', status: 'Sculta prototype'},
  {sku: 'AT-RR-002', x: 22, z: -15.5, label: 'Track, 7 m sections', status: 'Sculta prototype', plaqueZ: 3.9},
]
// The showroom greets players at the door: three Marigolds anyone can take for a drive.
const showroom = [
  {sku: 'AT-GA-008', x: -7.2, z: 13.4, yaw: .45, ...TIERS[0], ink: '#1d2a31', back: '#a9b0b6'},
  {sku: 'AT-GA-009', x: 0, z: 15.2, yaw: 0, ...TIERS[1], ink: '#1d2a31', back: '#c8962c'},
  {sku: 'AT-GA-010', x: 7.2, z: 13.4, yaw: -.45, ...TIERS[2], ink: '#1d2a31', back: '#e4e7ea'},
]

// Every display has a SKU that stays with it from idea to release, so a vote, an issue and a commit all name the same thing.
const sku = (code, i) => 'AT-' + code + '-' + String(i + 1).padStart(3, '0')
export const catalog = [
  ...departments.flatMap(d => d.items.map(([item, label, status, id], i) => ({sku: id || sku(d.code, i), label, status, department: d.name, prop:!d.ride&&item.type&&!item.model?item:null,lamp:item.lamp,figure:item.figure, feature:item.feature, model:item.model||null,vehicle:d.ride?item.type:null,color:item.color}))),
  ...railroad.filter(r => r.sku.startsWith('AT-RR')).map(r => ({sku: r.sku, label: r.label, status: r.status, department: 'RAILROAD', model:r.model||'track'})),
  ...showroom.map(c => ({sku: c.sku, label: c.name, status: c.tier + ' tier', department: 'SHOWROOM',vehicle:'roadster',color:c.color})),
]
// Vehicles on trial in the Foundry. They have no Workshop display or town spawn yet.
const trialVehicles=[
  {sku:'AT-GA-011',label:'Jaguar E-Type',status:'Foundry prototype',department:'GARAGE',vehicle:'larkspur',color:'#1d4a35',group:'Vehicles',prototype:true},
]
// Every finished object of src/engine/shapes. One that props.js draws is already listed as that prop.
const made=shapes.filter(o=>!o.prop&&!o.sight).map(o=>({sku:'AT-SK-'+o.id.toUpperCase().replace(/[^A-Z0-9]+/g,'-'),label:o.title,group:o.group,shape:o.id,prototype:false}))
const standing=handmade.map(o=>({sku:'AT-LM-'+o.name.toUpperCase().replace(/[^A-Z0-9]+/g,'-'),label:o.name,group:o.park?'National parks':'Landmarks',landmark:o.name,note:'A scale model. The real size stands in its park.',prototype:false}))
// Things of the street that the store does not sell. "words" are what people call them.
const outside=[
  {sku:'AT-RD-PLATECAM',label:'License plate camera',group:'Street props',prop:{type:'flockcam'},words:'flock alpr lpr surveillance',note:'Photographs every passing plate. In real towns these stand where people have mapped them.',prototype:false}
]
// Animals that are sculpted but do not walk through the world yet.
const sculpted=[
  ['labrador','Yellow Labrador','Canis familiaris','Broad head, square muzzle, folded ears and a tail like an otter.',0],
  ['labrador','Black Labrador','Canis familiaris','The same friendly face in black.',1],
  ['labrador','Chocolate Labrador','Canis familiaris','The same friendly face in brown.',2],
  ['shepherd','German Shepherd','Canis familiaris','Upright ears and a dark saddle.'],['beagle','Beagle','Canis familiaris','A small hound with long ears.'],['cat','House cat','Felis catus','At home in yards, barns and on porches.'],
  ['graysquirrel','Gray squirrel','Sciurus carolinensis','Eastern woods, parks and yards.'],['chipmunk','Eastern chipmunk','Tamias striatus','Woods of the East. Sleeps through the winter.'],['raccoon','Raccoon','Procyon lotor','Near water and garbage cans, mostly at night.'],
  ['opossum','Virginia opossum','Didelphis virginiana','The only marsupial north of Mexico.'],['redfox','Red fox','Vulpes vulpes','Farmland, wood edges and yards at dusk.'],['coyote','Coyote','Canis latrans','Nearly every state, from desert to suburb.'],
  ['wolf','Gray wolf','Canis lupus','Alaska, the Great Lakes and the northern Rockies.'],['bobcat','Bobcat','Lynx rufus','Woods, swamps and rocky country.']
].map(([beast,label,latin,note,breed=0])=>({sku:'AT-ZB-'+beast.toUpperCase()+(breed?'-'+(breed+1):''),label,group:'Wildlife',beast,breed,latin,note,prototype:true}))
// Christmas, Halloween and whatever else goes up in a front yard is one group. Lights that work all year are another.
const seasonal='Seasonal'
const lights=new Set(['Street lamp','School speed limit'])
export const deckDesigns=[
  ...Object.entries(spooks).map(([id,o])=>({sku:'AT-HW-'+id.toUpperCase(),label:o.title,group:seasonal,spook:id,prototype:false})),
  {sku:'AT-SF-SIGNAL',label:'Traffic light',group:'Lighting',lamp:'signal',prototype:false},
  ...trialVehicles,
  ...made,
  ...standing,
  ...catalog.filter(i=>i.vehicle||i.model||i.prop||i.lamp||i.figure!=null).map(item=>({
    ...item,label:item.label==='School speed limit'?'School zone sign with flashing lights':item.label,group:item.vehicle?'Vehicles':lights.has(item.label)?'Lighting':({
      'HOLIDAY LIGHTING':seasonal,'SEASONAL':seasonal,'SCHOOL ZONE':'Road Signs',
      'STREET FURNITURE':'Street props'
    })[item.department]||item.department.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()),
    prototype:item.status==='Sculta prototype'
  })),
  ...outside,
  ...sculpted,
  ...ANIMALS.map(a=>({sku:a.sku,label:a.common,group:'Wildlife',species:a.id,prototype:a.status==='prototype'}))
].sort((a,b)=>Number(b.sku==='AT-GA-007')-Number(a.sku==='AT-GA-007')||
  Number(!!b.vehicle)-Number(!!a.vehicle)||a.group.localeCompare(b.group)||a.label.localeCompare(b.label))

export function findDesigns(status,group,query){
  const words=query.toLowerCase().trim().split(/\s+/)
  return deckDesigns.filter(d=>{
    if(status!=='All'&&d.prototype!==(status==='Prototypes'))return false
    if(group&&d.group!==group)return false
    const text=[d.label,d.sku,d.group,d.department,d.shape,d.spook&&'halloween pumpkin',d.species,d.beast,d.latin,d.vehicle,d.prop?.type,d.words].join(' ').toLowerCase()
    return words.every(word=>text.includes(word))
  })
}

const votable = new Set(['Sculta prototype', 'Planned', 'Public test'])
export function ranked() {
  return catalog.filter(c => votable.has(c.status)).map(c => ({...c, votes: votesFor(c.sku)})).sort((a, b) => (b.votes??-1) - (a.votes??-1))
}

// Lay the store into a hand-built world: shell, lot, sign, displays, drivable cars, walls and the door.
export function placeWorkshop(world) {
  const {x: X, z: Z, w, d, h} = WORKSHOP
  const prop = (type, x, z, yaw = 0, extra = {}) => world.props.push({type, x: X + x, z: Z + z, yaw, size: extra.size || 1, ...extra})
  world.props = world.props.filter(p => !(p.x > X - w / 2 - 8 && p.x < X + w / 2 + 12 && p.z > Z - d / 2 - 6 && p.z < Z + d / 2 + 26))
  prop('workshop', 0, 0, 0, {part: 'shell', reach: 50})
  prop('workshop', 0, 32.5, 0, {part: 'lot', reach: 45})
  prop('workshop', 50, 38, Math.PI / 4, {part: 'pylon'})
  for (const [i, z] of [8, 12, 16].entries()) prop('flag', -w / 2 - 5, z, -Math.PI / 2, {seed: i})
  world.exhibits=[]
  prop('workshop', 32, 30, -.45, {part:'billboard'})
  for (const dept of departments) {
    dept.items.forEach(([item, label, status, id], i, all) => {
      const x = all.length < 2 ? (dept.from + dept.to) / 2 : dept.from + (dept.to - dept.from) * i / (all.length - 1)
      const deep = dept.ride ? 5.8 : 2.6
      const code=id||sku(dept.code,i)
      if(item.feature===LIGHTS){
        prop('workshop',x,dept.z,0,{part:'festival',sku:code,label})
        return
      }
      const display=item.figure!=null||item.lamp
      prop('workshop', x, dept.z, 0, {part: 'stand', label, status, sku:code, tint: dept.tint, crate: item.crate,
        w: dept.ride ? 3.4 : 2.6, d: deep, lamp:item.lamp, sample:!!display})
      if(item.figure!=null)world.exhibits.push({sku:code,kind:item.figure,x:X+x,y:.085,z:Z+dept.z,yaw:0,scale:1.14})
      else if (dept.ride) world.rides.push({type: item.type, x: X + x, z: Z + dept.z, yaw: 0, color: item.color, owned: false})
      else if (item.type) prop(item.type, x, dept.z, 0, item)
    })
  }
  for (const x of [11.5, 18.5, 25.5, 32.5]) prop('model', x, -15.5, 0, {model: 'track'})
  for (const r of railroad) {
    if (r.model) prop('model', r.x, r.z, 0, {model: r.model})
    prop('workshop', r.x, r.z, 0, {part: 'stand', plaqueOnly: true, ...r})
  }
  for (const c of showroom) {
    world.rides.push({type: 'roadster', x: X + c.x, z: Z + c.z, yaw: c.yaw, color: c.color, owned: false, unlock: c.key})
    prop('workshop', c.x, c.z, c.yaw, {part: 'podium', unlock: c.key, sku: c.sku})
  }
  world.products=world.props.filter(p=>p.sku).map(p=>({
    role:'product',name:p.label||catalog.find(c=>c.sku===p.sku).label,sku:p.sku,
    x:p.x+(p.plaqueX||0),z:p.z+(p.plaqueZ??(p.d||2.6)/2+.81),drive:p.part==='podium'||p.d===5.8
  }))
  // Customer Service and its two overhead displays stay in the main aisle.
  prop('workshop', 0, 4, 0, {part: 'counter'})
  prop('workshop', -3.15, 4, 0, {part: 'board', board: 'wanted'})
  prop('workshop', 3.15, 4, 0, {part: 'board', board: 'news'})
  world.places.push({name: 'Customer Service', role: 'counter', x: X, z: Z + 5.7})
  const wall = (x, z, ww, dd, height = h + .3) => world.walls.push({points: rect(X + x, Z + z, ww, dd), height})
  world.walls ||= []
  placeFoundry(world)
  wall(0, 4, 8.2, 1.3, 1.2)
  wall(0, -d / 2 + .15, w, .3)
  wall(-w / 2 + .15, 0, .3, d)
  wall(w / 2 - .15, 0, .3, d)
  wall(-23, d / 2 - .15, w / 2 - 6, .3)
  wall(23, d / 2 - .15, w / 2 - 6, .3)
  world.places.push({name: 'Anytown Workshop', role: 'workshop', x: X, z: Z + d / 2 + 2.6})
}

function stand(f, o, book) {
  const w = o.w || 2.6, d = o.d || 2.6
  if (!o.plaqueOnly) f.box(0, .03, 0, w, .06, d, o.tint || '#d9d2c2')
  if (o.crate) {
    f.box(0, .66, 0, 1.3, 1.2, 1.3, '#b48a5a')
    for (const y of [.25, 1.07]) f.box(0, y, 0, 1.34, .12, 1.34, '#8a6a43')
    book.write(f, 0, .66, .66, 1.1, .5, 'SOON', '#b48a5a', ink, 'bold', '', .5, true)
  }
  if(o.sample){
    f.box(0,.071,0,w,.02,d,'#28705b')
    if(o.lamp==='tree')lightTree(f.at(0,.082,0),1.18,0)
    if(o.lamp==='canes')for(const side of [-1,1])for(let i=-1;i<2;i++)candyCane(f.at(side*.659,.08,i*.77),0)
    f.box(0,.264,1.282,2.56,.389,.1,ink)
    book.write(f,0,.265,1.341,2.49,.36,o.label,ink,'#fff0c2','bold',o.sku+'   /   PRESS F TO INSPECT',.96,true)
    return
  }
  const px = o.plaqueX || 0, pz = o.plaqueZ ?? d / 2 + .35
  f.box(px, .5, pz, .06, 1, .06, steel)
  f.box(px, 1.08, pz, 1.62, .56, .05, ink)
  const status=o.sku==='AT-RS-001'?(unlocked(STOP)?'Live in town':'Free demo'):o.status
  book.write(f, px, 1.08, pz + .03, 1.56, .5, o.label, ink, '#f2efe6', 'bold', (o.sku + ' · ' + status).toUpperCase(), .6, true)
}

function shell(f, book, lod) {
  const {w, d, h} = WORKSHOP, W = w / 2, D = d / 2, wall = '#d6cebd'
  f.box(0, h / 2, -D + .15, w, h, .3, wall)
  f.box(-W + .15, h / 2, 0, .3, h, d, wall)
  f.box(W - .15, h / 2, 0, .3, h, d, wall)
  for (const s of [-1, 1]) f.box(s * (W + 6) / 2, h / 2, D - .15, W - 6, h, .3, wall)
  f.box(0, (3.6 + h) / 2, D - .15, 12, h - 3.6, .3, wall)
  f.box(0, h - .7, D + .03, w + .1, 1.1, .06, brand)
  for (const s of [-1, 1]) f.box(s * (W + .03), h - .7, 0, .06, 1.1, d + .1, brand)
  f.box(0, h + .12, 0, w + .4, .24, d + .4, '#8e9297')
  f.box(0, h + 1.5, D + .12, 36, 3.4, .4, brand)
  book.write(f, 0, h + 1.65, D + .33, 33, 2.4, 'ANYTOWN WORKSHOP', brand, '#ffffff', 'bold', 'PROCEDURAL SUPERCENTER  ·  OPEN ALL NIGHT', .95)
  for (const s of [-1, 1]) {
    f.panel(s * 11.25, 1.9, D + .01, 9.5, 2.8, pane('#2a3c48'))
    f.box(s * 6, 1.8, D - .15, .3, 3.6, .42, steel)
    f.box(s * 6.6, 1.9, D + 4.9, .25, 3.8, .25, steel)
  }
  f.box(0, 3.95, D + 2.6, 14, .3, 5.2, brand)
  f.box(0, 3.78, D + 2.6, 12, .04, 4.6, lit('#fff4dc', .9))
  f.box(0, h - .07, 0, w - .62, .04, d - .62, '#bdbcb6')
  f.flat(0, .025, 0, w - .62, d - .62, '#8e8b84')
  if (lod) return
  f.flat(0, .03, 2, 8, d - 4, '#a29e95')
  for (const s of [-1, 1]) f.at(0, 0, 0, Math.PI).panel(s * 11.25, 1.9, -(D - .31), 9.5, 2.8, pane('#2a3c48'))
  f.box(0, .6, -D + .32, w - .7, 1.2, .02, brand)
  for (let z = -15; z <= 17; z += 8) for (let x = -30; x <= 30; x += 12) f.box(x, h - .16, z, 7, .08, .5, lit('#fff7e8', 1.2))
  for (const dept of departments) {
    for (const s of [-1, 1]) f.box(dept.x + s * 3, h - .75, dept.z, .04, 1.4, .04, steel)
    f.box(dept.x, 5.9, dept.z, 7.2, 1.25, .12, brand)
    book.write(f, dept.x, 5.9, dept.z + .07, 7, 1.1, dept.name, brand, '#ffffff', 'bold', '', .95)
    book.write(f.at(0, 0, 0, Math.PI), -dept.x, 5.9, -dept.z + .07, 7, 1.1, dept.name, brand, '#ffffff', 'bold', '', .95)
  }
  book.write(f.at(0, 0, 0, Math.PI), 0, 5.4, -(D - .45), 16, 1.7, 'WELCOME, MAKERS', accent, ink, 'bold', 'EVERYTHING HERE IS A CANDIDATE FOR THE GAME', .9)
  for (let i = 0; i < 6; i++) f.flat(22, .035, 3.2 + i * .8, 6, .4, '#f4f1e8')
}

// The original garage turntables remain accessible in every season.
function podium(f, book, o) {
  const c=showroom.find(s=>s.key===o.unlock),t=c,r=2.75
  f.cyl(0, .025, 0, r, .05, metal(c.back), 40)
  f.cyl(0, .06, 0, r + .03, .07, lit(t.color, .9), 40, r + .03, false)
  // The tier sign hangs high over the car so it never blocks the view of Customer Service behind.
  const top = WORKSHOP.h, y = 5.15
  for (const s of [-1, 1]) f.box(s * 1.6, (top + y + .6) / 2, 0, .04, top - y - .6, .04, steel)
  f.box(0, y, -.05, 3.7, 1.25, .08, c.back)
  book.write(f, 0, y, 0, 3.6, 1.15, t.tier.toUpperCase() + ' TIER', c.back, c.ink, 'bold',
    'FREE TEST DRIVE · TAKE IT OUT THE FRONT DOOR', .95)
  f.box(0, y - .9, -.05, 3.7, .5, .08, ink)
  book.write(f, 0, y - .9, 0, 3.6, .46, t.name, ink, '#f2efe6', 'bold', o.sku, .8, true)
  f.box(0, WORKSHOP.h - .12, 0, 1.4, .06, 1.4, lit('#fff6df', 1.4))
}

function counter(f, book) {
  f.box(0, .55, 0, 8, 1.1, 1.1, '#e7e2d6')
  f.box(0, 1.13, 0, 8.2, .06, 1.3, '#6f5a44')
  f.box(0, .55, .56, 8, .9, .02, brand)
  book.write(f, 0, .6, .58, 4.6, .6, 'CUSTOMER SERVICE', brand, '#ffffff', 'bold', 'PUBLIC TESTING   ·   FEEDBACK   ·   RELEASES', .8)
  f.box(0, 1.42, .2, 2.2, .5, .04, ink)
  book.write(f, 0, 1.42, .23, 2.1, .46, 'FREE DEMONSTRATIONS', ink, accent, 'bold', 'PRESS F TO BROWSE THE CATALOG', .7, true)
}

function lot(f, book) {
  f.flat(0, .012, 0, 80, 20, surface('#5f5e5d', K.road))
  for (const z of [-6, 6]) for (let x = -38; x <= 38; x += 3) if (Math.abs(x) > 7 && !(z < 0 && (x >= -17 && x <= -8 || x >= 10 && x <= 19))) f.flat(x, .02, z, .1, 5, '#e8e6df')
  // The bays next to the door are the accessible ones.
  for (const [x, kind] of [[-9.5, 'access'], [-12.5, 'aisle'], [-15.5, 'access'], [11.5, 'access'], [14.5, 'aisle'], [17.5, 'access']]) {
    const bay = f.at(x, .002, -6, Math.PI)
    drawBay(bay, {kind}, book, 3)
    if (kind === 'access') accessSign(bay.at(0, 0, 2.7, Math.PI), {}, book)
  }
  for (let i = 0; i < 6; i++) f.flat(-3.75 + i * 1.5, .02, -8.5, .7, 3, '#e8e6df')
}

function pylon(f, book) {
  for (const s of [-1, 1]) f.box(s * 1.6, 4.6, 0, .4, 9.2, .4, steel)
  f.box(0, 8, 0, 6, 2.8, .5, brand)
  f.box(0, 6.1, 0, 5.6, .9, .45, accent)
  for (const turn of [0, Math.PI]) {
    const g = f.at(0, 0, 0, turn)
    book.write(g, 0, 8, .26, 5.8, 2.5, 'WORKSHOP', brand, '#ffffff', 'bold', 'ANYTOWN  ·  PROCEDURAL SUPERCENTER', .95)
    book.write(g, 0, 6.1, .235, 5.4, .8, 'OPEN ALL NIGHT', accent, ink, 'bold', '', .9)
  }
}

export function drawWorkshop(f, o, book, lod) {
  if (o.part === 'shell') shell(f, book, lod)
  else if (o.part === 'lot') lot(f, book)
  else if (o.part === 'pylon') pylon(f, book)
  else if (o.part === 'stand' && !lod) stand(f, o, book)
  else if (o.part === 'counter' && !lod) counter(f, book)
  else if (o.part === 'podium' && !lod) podium(f, book, o)
  else if (o.part === 'board' && !lod) board(f, book, o)
  else if (o.part === 'billboard') billboard(f, book)
  else if (o.part === 'festival' && !lod) festival(f, book, o)
}

function festival(f,book,o){
  f.box(0,.101,0,6.54,.166,3.1,ink)
  f.box(0,.136,1.55,6.56,.069,.06,lit('#ffc858',1.43))
  f.box(0,2.319,-1.387,6.53,4.56,.15,'#102539')
  for(const side of [-1,1]){
    lightTree(f.at(side*2.246,.19,-.218),.964,0)
    candyCane(f.at(side*1.301,.19,1.02),0)
    f.box(side*3.206,2.3,-1.269,.055,4.48,.041,lit('#faca75'))
  }
  book.write(f,0,3.763,-1.272,6.163,1.364,'ANYTOWN LIGHTS','#102539','#ffdb86','bold','Y E A R - R O U N D    E D I T I O N',1.17)
  f.cyl(0,.44,.165,.88,.525,metal('#bc8637'),24)
  f.cyl(0,.736,.165,.939,.078,lit('#ffdd8b',1.17),24)
  lightTree(f.at(0,.775,.165),.769,0)
  book.write(f,0,.453,1.39,2.15,.485,'FREE TOUR',ink,'#fff0bc','bold',o.sku+'   /   PRESS F',1.1,true)
}

// Use the same atlas rectangles on every update. The content is always
// painted as text. A new announcement never allocates another billboard.
function board(f,book,o){
  const top=WORKSHOP.h,y=3.55
  for(const s of [-1,1])f.box(s*2.8,(top+y+2.1)/2,-.04,.05,top-y-2.1,.05,steel)
  f.box(0,y,-.06,6.1,4.2,.1,steel)
  f.panel(0,y,0,5.9,4.05,surface(0xffffff,K.sign,.91),book.tile(o.board,512,352,()=>{}))
}
function billboard(f,book){
  for(const side of [-1,1])f.box(side*2.3,1.7,0,.17,3.38,.17,steel)
  f.box(0,3.91,0,7.17,2.77,.16,ink)
  const uv=book.tile('approach',512,192,()=>{})
  for(const yaw of [0,Math.PI])f.at(0,0,0,yaw).panel(0,3.91,.09,7,2.62,surface(0xffffff,K.sign,.87),uv)
}
function signFace(c,w,h,title,lines,foot){
  c.fillStyle=ink;c.fillRect(0,0,w,h)
  c.fillStyle=accent;c.fillRect(0,0,w,62)
  c.textBaseline='middle';c.textAlign='center';c.fillStyle=ink;c.font='bold 37px Arial, sans-serif'
  c.fillText(title,w/2,33,w-32)
  const step=(h-110)/lines.length
  lines.forEach(([left,right],i)=>{
    const y=66+(i+.5)*step
    c.textAlign=right?'left':'center'
    c.fillStyle='#f2efe6';c.font='bold '+(right?24:29)+'px Arial, sans-serif'
    c.fillText(left,right?20:w/2,y,w-(right?190:40))
    if(right){
      c.textAlign='right';c.fillStyle=accent;c.fillText(right,w-22,y,160)
    }
  })
  c.textAlign='center';c.fillStyle='#b9d6e3';c.font='20px Arial, sans-serif'
  c.fillText(foot,w/2,h-24,w-28)
}
export function updateBoards(book,seconds){
  const slot=Math.floor(seconds/18),snapshot=community.snapshot
  const key=[slot,snapshot.revision,community.source,book.items.size].join('/')
  if(book.bulletin===key)return
  book.bulletin=key
  const notices=snapshot.announcements
  const news=notices[slot%notices.length]||{title:'Workshop',text:'Public testing and free demonstrations at Customer Service.'}
  const words=news.text.split(' '),lines=['']
  for(const word of words){
    if(lines.at(-1).length+word.length>26&&lines.at(-1))lines.push('')
    lines[lines.length-1]=(lines.at(-1)+' '+word).trim()
  }
  book.repaint('news',[news.title,news.text,community.source],(c,w,h)=>
    signFace(c,w,h,news.title.toUpperCase(),lines.map(line=>[line]),community.source+' bulletin  /  Edition '+snapshot.revision))
  const entries=ranked().filter(c=>c.votes!=null).slice(0,5)
  const wanted=entries.length?entries.map(c=>[c.label,c.votes+(c.votes===1?' vote':' votes')]):
    [['Vote totals unavailable'],['Browse products at the counter'],['Feedback is always optional']]
  book.repaint('wanted',[...wanted.flat(),community.source],(c,w,h)=>
    signFace(c,w,h,'MOST WANTED',wanted,entries.length?community.source+' totals · Suggestions welcome':'Try a display for free. No account needed.'))
  book.repaint('approach',[news.title,news.text],(c,w,h)=>
    signFace(c,w,h,news.title.toUpperCase(),[[news.text.split('.')[0]]],'ANYTOWN WORKSHOP   /   BELL & MILL'))
}
