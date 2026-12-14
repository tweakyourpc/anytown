// Anytown Workshop: a walk-in supercenter at Bell Road and Mill Road where game assets are tried before they ship.
import {K,lit,surface,pane,metal} from './mesh.js'
import {rect} from './math.js'
import {community, TIERS, goal, unlocked, votesFor, voteGoal} from './community.js'

export const WORKSHOP = {x: 158, z: 112, w: 80, d: 40, h: 8}
const brand = '#245d7a', accent = '#f2a81d', steel = '#3c4a52', ink = '#1d2a31'

// Each department hangs a sign over its row. Items: [prop fields, label, status, SKU when it is not the department's next number].
const departments = [
  {name: 'ROAD SIGNS', code: 'RS', x: -24, z: 11, from: -35, to: -13, tint: '#d9d2c2', items: [
    [{type: 'model', model: 'stop'}, 'Stop sign', 'Sculta prototype'],
    [{type: 'model', model: 'advance'}, 'Railroad ahead', 'Sculta prototype'],
    [{type: 'model', model: 'crossbuck'}, 'Crossbuck', 'Sculta prototype'],
    [{type: 'limit', speed: 25}, 'Speed limit', 'In game'],
    [{type: 'gore', exit: 12}, 'Exit gore sign', 'In game'],
    [{type: 'mile', mile: 42}, 'Mile marker', 'In game']]},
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
// The showroom greets players at the door: three tier cars, built and parked, waiting on GitHub stars.
const showroom = [
  {sku: 'AT-GA-008', x: -7.2, z: 13.4, yaw: .45, ...TIERS[0], ink: '#1d2a31', back: '#a9b0b6'},
  {sku: 'AT-GA-009', x: 0, z: 15.2, yaw: 0, ...TIERS[1], ink: '#1d2a31', back: '#c8962c'},
  {sku: 'AT-GA-010', x: 7.2, z: 13.4, yaw: -.45, ...TIERS[2], ink: '#1d2a31', back: '#e4e7ea'},
]

// Every display has a SKU that stays with it from idea to release, so a vote, an issue and a commit all name the same thing.
const sku = (code, i) => 'AT-' + code + '-' + String(i + 1).padStart(3, '0')
export const catalog = [
  ...departments.flatMap(d => d.items.map(([, label, status, id], i) => ({sku: id || sku(d.code, i), label, status, department: d.name}))),
  ...railroad.filter(r => r.sku.startsWith('AT-RR')).map(r => ({sku: r.sku, label: r.label, status: r.status, department: 'RAILROAD'})),
  ...showroom.map(c => ({sku: c.sku, label: c.name, status: c.tier + ' tier', department: 'SHOWROOM'})),
]
const votable = new Set(['Sculta prototype', 'Planned'])
export function ranked() {
  return catalog.filter(c => votable.has(c.status)).map(c => ({...c, votes: votesFor(c.sku)})).sort((a, b) => b.votes - a.votes)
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
  for (const dept of departments) {
    dept.items.forEach(([item, label, status, id], i, all) => {
      const x = all.length < 2 ? (dept.from + dept.to) / 2 : dept.from + (dept.to - dept.from) * i / (all.length - 1)
      const deep = dept.ride ? 5.8 : 2.6
      prop('workshop', x, dept.z, 0, {part: 'stand', label, status, sku: id || sku(dept.code, i), tint: dept.tint, crate: item.crate, w: dept.ride ? 3.4 : 2.6, d: deep})
      if (dept.ride) world.rides.push({type: item.type, x: X + x, z: Z + dept.z, yaw: 0, color: item.color, owned: false})
      else if (!item.crate) prop(item.type, x, dept.z, 0, item)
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
  // Customer Service sits straight ahead behind the showroom: Most Wanted counts thumbs-up, Unlock Tiers counts stars.
  prop('workshop', 0, 4, 0, {part: 'counter'})
  prop('workshop', -3.15, 4, 0, {part: 'board', board: 'wanted'})
  prop('workshop', 3.15, 4, 0, {part: 'board', board: 'tiers'})
  world.places.push({name: 'Customer Service', role: 'counter', x: X, z: Z + 5.7})
  const wall = (x, z, ww, dd, height = h + .3) => world.walls.push({points: rect(X + x, Z + z, ww, dd), height})
  world.walls ||= []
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
  if (o.unlock) {
    const open = unlocked(o.unlock)
    for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) if (!open) {
      f.box(x, .5, z, .08, 1, .08, '#c9a43c')
      f.ball(x, 1.02, z, .07, .07, .07, '#c9a43c')
    }
    if (!open) for (const [x, z, l, turn] of [[0, -d / 2, w, 0], [0, d / 2, w, 0], [-w / 2, 0, d, 1], [w / 2, 0, d, 1]]) f.box(x, .86, z, turn ? .05 : l, .05, turn ? l : .05, '#8c1d2a')
  }
  const px = o.plaqueX || 0, pz = o.plaqueZ ?? d / 2 + .35
  f.box(px, .5, pz, .06, 1, .06, steel)
  f.box(px, 1.08, pz, 1.62, .56, .05, ink)
  const vg = voteGoal(o.sku), status = !vg ? o.status : unlocked(vg.key) ? 'Live in town' : 'Goes live in town at ' + vg.votes + ' votes'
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

// A turntable with a spotlight ring, a tier sign behind it, and velvet ropes until the stars arrive.
function podium(f, book, o) {
  const t = goal(o.unlock), c = showroom.find(s => s.key === o.unlock), open = unlocked(o.unlock), r = 2.75
  f.cyl(0, .025, 0, r, .05, metal(c.back), 40)
  f.cyl(0, .06, 0, r + .03, .07, lit(t.color, .9), 40, r + .03, false)
  if (!open) for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, b = (i + 1) / 10 * Math.PI * 2, R = r + .25
    f.cyl(Math.sin(a) * R, .5, Math.cos(a) * R, .045, 1, '#c9a43c', 8)
    f.ball(Math.sin(a) * R, 1.03, Math.cos(a) * R, .07, .07, .07, '#c9a43c')
    const m = (a + b) / 2, len = 2 * R * Math.sin(Math.PI / 10)
    f.at(Math.sin(m) * R * .99, .86, Math.cos(m) * R * .99, m + Math.PI / 2).box(0, 0, 0, .05, .05, len, '#8c1d2a')
  }
  // The tier sign hangs high over the car so it never blocks the view of Customer Service behind.
  const top = WORKSHOP.h, y = 5.15, left = Math.max(0, t.stars - community.stars)
  for (const s of [-1, 1]) f.box(s * 1.6, (top + y + .6) / 2, 0, .04, top - y - .6, .04, steel)
  f.box(0, y, -.05, 3.7, 1.25, .08, c.back)
  book.write(f, 0, y, 0, 3.6, 1.15, t.tier.toUpperCase() + ' TIER', c.back, c.ink, 'bold',
    open ? 'UNLOCKED · DRIVE IT OUT THE FRONT DOOR' : t.stars + ' GITHUB STARS · ' + left + ' TO GO', .95)
  f.box(0, y - .9, -.05, 3.7, .5, .08, ink)
  book.write(f, 0, y - .9, 0, 3.6, .46, t.name, ink, '#f2efe6', 'bold', o.sku, .8, true)
  f.box(0, WORKSHOP.h - .12, 0, 1.4, .06, 1.4, lit('#fff6df', 1.4))
}

function counter(f, book) {
  f.box(0, .55, 0, 8, 1.1, 1.1, '#e7e2d6')
  f.box(0, 1.13, 0, 8.2, .06, 1.3, '#6f5a44')
  f.box(0, .55, .56, 8, .9, .02, brand)
  book.write(f, 0, .6, .58, 4.6, .6, 'CUSTOMER SERVICE', brand, '#ffffff', 'bold', 'STEP UP TO VOTE AND SEE WHAT YOU HAVE UNLOCKED', .8)
  // A countertop card spells out the loop for players who have never used GitHub.
  f.box(0, 1.42, .2, 2.2, .5, .04, ink)
  book.write(f, 0, 1.42, .23, 2.1, .46, 'HOW VOTING WORKS', ink, accent, 'bold', '1 FIND A SKU  ·  2 THUMBS-UP ITS GITHUB ISSUE  ·  3 TOP VOTES GET BUILT', .7, true)
}

// Boards are painted from the latest GitHub counts; the game rebuilds them when new counts arrive.
function board(f, book, o) {
  const rows = o.board === 'wanted'
    ? ranked().slice(0, 5).map((c, i) => {
      const vg = voteGoal(c.sku)
      return [i + 1 + '. ' + c.label, vg ? (unlocked(vg.key) ? 'LIVE' : c.votes + ' / ' + vg.votes + ' votes') : c.votes + (c.votes === 1 ? ' vote' : ' votes'), vg ? Math.min(1, c.votes / vg.votes) : null]
    })
    : TIERS.map(g => [g.tier + ' · ' + g.name, unlocked(g.key) ? 'UNLOCKED' : Math.min(community.stars, g.stars) + ' / ' + g.stars + ' stars', Math.min(1, community.stars / g.stars)])
  const title = o.board === 'wanted' ? 'MOST WANTED' : 'UNLOCK TIERS'
  const foot = o.board === 'wanted' ? 'Thumbs-up an item on GitHub. Some go live automatically.' : 'GitHub stars unlock each tier for every player.'
  const uv = book.tile(['board', title, ...rows.flat()].join('|'), 512, 352, (c, w, h) => {
    c.fillStyle = ink; c.fillRect(0, 0, w, h)
    c.fillStyle = accent; c.fillRect(0, 0, w, 62)
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = ink; c.font = 'bold 38px Arial, sans-serif'
    c.fillText(title, w / 2, 33, w - 30)
    rows.forEach(([left, right, part], i) => {
      const y = 96 + i * 46
      c.textAlign = 'left'; c.fillStyle = '#f2efe6'; c.font = 'bold 25px Arial, sans-serif'; c.fillText(left, 22, y, w - 190)
      c.textAlign = 'right'; c.fillStyle = accent; c.fillText(right, w - 22, y, 160)
      if (part != null) {
        c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(22, y + 17, w - 44, 7)
        c.fillStyle = accent; c.fillRect(22, y + 17, (w - 44) * part, 7)
      }
    })
    c.textAlign = 'center'; c.fillStyle = '#9fb6c2'; c.font = '20px Arial, sans-serif'; c.fillText(foot, w / 2, h - 22, w - 30)
  })
  const top = WORKSHOP.h, y = 3.55
  for (const s of [-1, 1]) f.box(s * 2.8, (top + y + 2.1) / 2, -.04, .05, top - y - 2.1, .05, steel)
  f.box(0, y, -.06, 6.1, 4.2, .1, steel)
  f.panel(0, y, .0, 5.9, 4.05, surface(0xffffff, K.sign, .9), uv)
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
  else if (o.part === 'counter' && !lod) counter(f, book)
  else if (o.part === 'podium' && !lod) podium(f, book, o)
  else if (o.part === 'board' && !lod) board(f, book, o)
}
