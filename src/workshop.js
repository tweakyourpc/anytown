// Anytown Workshop: a walk-in supercenter at Bell Road and Mill Road where game assets are tried before they ship.
import {K,lit,surface,pane} from './mesh.js'
import {rect} from './math.js'

export const WORKSHOP = {x: 158, z: 112, w: 80, d: 40, h: 8}
const brand = '#245d7a', accent = '#f2a81d', steel = '#3c4a52', ink = '#1d2a31'

// Each department hangs a sign over its row. Items: [prop fields, label, status, stand width].
const departments = [
  {name: 'ROAD SIGNS', x: -22, z: 11, from: -34, to: -10, tint: '#d9d2c2', items: [
    [{type: 'model', model: 'stop'}, 'Stop sign', 'Sculta prototype'],
    [{type: 'model', model: 'advance'}, 'Railroad ahead', 'Sculta prototype'],
    [{type: 'model', model: 'crossbuck'}, 'Crossbuck', 'Sculta prototype'],
    [{type: 'limit', speed: 25}, 'Speed limit', 'In game'],
    [{type: 'gore', exit: 12}, 'Exit gore sign', 'In game'],
    [{type: 'mile', mile: 42}, 'Mile marker', 'In game']]},
  {name: 'STREET FURNITURE', x: -22, z: -1, from: -35, to: -9, tint: '#d3d9cf', items: [
    [{type: 'lamp'}, 'Street lamp', 'In game'],
    [{type: 'hydrant'}, 'Hydrant', 'In game'],
    [{type: 'bench'}, 'Bench', 'In game'],
    [{type: 'bin'}, 'Trash can', 'In game'],
    [{type: 'bike'}, 'Bicycle', 'In game'],
    [{type: 'board', text: 'PIE $3'}, 'Sidewalk board', 'In game'],
    [{type: 'produce'}, 'Produce stand', 'In game'],
    [{type: 'bale'}, 'Hay bale', 'In game']]},
  {name: 'MAILBOXES', x: -22, z: -13, from: -35, to: -9, tint: '#d8d4c8', items: [
    [{type: 'mailbox', body: '#1b1d1f', post: '#5a3b25'}, 'Curbside, black', 'In game'],
    [{type: 'mailbox', body: '#eeeee8', post: '#eeeee8'}, 'Curbside, white', 'In game'],
    [{type: 'mailbox', body: '#2e4a35', post: '#2e4a35', flag: true}, 'Flag up', 'In game'],
    [{type: 'mail'}, 'Collection box', 'In game'],
    [{type: 'model', model: 'cluster-mailbox'}, 'Cluster box', 'Sculta prototype'],
    [{type: 'model', model: 'wall-mailbox'}, 'Wall box by the door', 'Sculta prototype']]},
  {name: 'GARAGE', x: 22, z: 12, from: 9, to: 35, tint: '#cfd3d6', ride: true, items: [
    [{type: 'compact', color: '#5287a3'}, 'Mazda', 'Drive it out'],
    [{type: 'sedan', color: '#e4bf81'}, 'Executive', 'Drive it out'],
    [{type: 'pickup', color: '#b43b25'}, 'Red pickup', 'Drive it out'],
    [{type: 'wagon', color: '#536844'}, 'County wagon', 'Drive it out'],
    [{type: 'van', color: '#cebe98'}, 'Panel van', 'Drive it out'],
    [{type: 'taxi', color: '#e8b923'}, 'Yellow cab', 'Drive it out'],
    [{type: 'roadster', color: '#d72719'}, 'Marigold', 'Drive it out']]},
  {name: 'SCHOOL ZONE', x: 22, z: -1, from: 12, to: 32, tint: '#e1e7c4', items: [
    [{type: 'model', model: 'school'}, 'School crossing', 'Sculta prototype'],
    [{type: 'model', model: 'school-speed'}, 'School speed limit', 'Sculta prototype'],
    [{type: 'limit', speed: 20}, 'Speed limit 20', 'In game']]},
  {name: 'RAILROAD', x: 22, z: -11, tint: '', items: []},
  {name: 'COMING SOON', x: 0, z: -15, from: -5, to: 5, tint: '#efe2c4', items: [
    [{crate: true}, 'School bus', 'Planned'],
    [{crate: true}, 'Mail van', 'Planned'],
    [{crate: true}, 'Garbage truck', 'Planned'],
    [{crate: true}, 'Grain elevator', 'Planned']]},
]

// Lay the store into a hand-built world: shell, lot, sign, displays, drivable cars, walls and the door.
export function placeWorkshop(world) {
  const {x: X, z: Z, w, d, h} = WORKSHOP
  const prop = (type, x, z, yaw = 0, extra = {}) => world.props.push({type, x: X + x, z: Z + z, yaw, size: extra.size || 1, ...extra})
  world.props = world.props.filter(p => !(p.x > X - w / 2 - 8 && p.x < X + w / 2 + 12 && p.z > Z - d / 2 - 6 && p.z < Z + d / 2 + 26))
  prop('workshop', 0, 0, 0, {part: 'shell', reach: 50})
  prop('workshop', 0, 32.5, 0, {part: 'lot', reach: 45})
  prop('workshop', 50, 38, Math.PI / 4, {part: 'pylon'})
  for (const [i, z] of [8, 12, 16].entries()) prop('flag', -w / 2 - 5, z, -Math.PI / 2, {seed: i})
  for (const dept of departments) {
    dept.items.forEach(([item, label, status], i, all) => {
      const x = all.length < 2 ? (dept.from + dept.to) / 2 : dept.from + (dept.to - dept.from) * i / (all.length - 1)
      const deep = dept.ride ? 5.8 : 2.6
      prop('workshop', x, dept.z, 0, {part: 'stand', label, status, tint: dept.tint, crate: item.crate, w: dept.ride ? 3.4 : 2.6, d: deep})
      if (dept.ride) world.rides.push({type: item.type, x: X + x, z: Z + dept.z, yaw: 0, color: item.color, owned: false})
      else if (!item.crate) prop(item.type, x, dept.z, 0, item)
    })
  }
  for (const x of [11.5, 18.5, 25.5, 32.5]) prop('model', x, -15.5, 0, {model: 'track'})
  prop('model', 9, -10, 0, {model: 'crossing-signal'})
  prop('workshop', 9, -10, 0, {part: 'stand', label: 'Crossing signal and gate', status: 'Sculta prototype', plaqueOnly: true, plaqueX: -1.2})
  prop('model', 30, -10, 0, {model: 'crossbuck'})
  prop('workshop', 30, -10, 0, {part: 'stand', label: 'Crossbuck', status: 'Sculta prototype', plaqueOnly: true})
  prop('workshop', 22, -15.5, 0, {part: 'stand', label: 'Track, 7 m sections', status: 'Sculta prototype', plaqueOnly: true, plaqueZ: 3.9})
  const wall = (x, z, ww, dd) => world.walls.push({points: rect(X + x, Z + z, ww, dd), height: h + .3})
  world.walls ||= []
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
  const px = o.plaqueX || 0, pz = o.plaqueZ ?? d / 2 + .35
  f.box(px, .5, pz, .06, 1, .06, steel)
  f.box(px, 1.08, pz, 1.62, .56, .05, ink)
  book.write(f, px, 1.08, pz + .03, 1.56, .5, o.label, ink, '#f2efe6', 'bold', o.status.toUpperCase(), .6, true)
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

function lot(f) {
  f.flat(0, .012, 0, 80, 20, surface('#5f5e5d', K.road))
  for (const z of [-6, 6]) for (let x = -38; x <= 38; x += 3) if (Math.abs(x) > 7) f.flat(x, .02, z, .1, 5, '#e8e6df')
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
  else if (o.part === 'lot') lot(f)
  else if (o.part === 'pylon') pylon(f, book)
  else if (o.part === 'stand' && !lod) stand(f, o, book)
}
