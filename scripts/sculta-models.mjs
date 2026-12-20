// Pack Sculta GLB props into src/models.js: quantized, deduplicated, one palette per model.
//   node scripts/sculta-models.mjs sculta/build/*.glb
import {readFileSync, writeFileSync} from 'node:fs'
import {basename} from 'node:path'

const KIND = {plain: 0, metal: 7, paint: 8, beacon: 22}

function readGlb(file) {
  const b = readFileSync(file)
  if (b.readUInt32LE(0) !== 0x46546c67) throw Error(file + ' is not a GLB')
  const jsonLength = b.readUInt32LE(12)
  const json = JSON.parse(b.subarray(20, 20 + jsonLength).toString())
  const binStart = 20 + jsonLength + 8
  return {json, bin: b.subarray(binStart, binStart + b.readUInt32LE(20 + jsonLength))}
}

function accessor({json, bin}, index) {
  const a = json.accessors[index], view = json.bufferViews[a.bufferView]
  const size = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4}[a.type]
  const Type = {5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array}[a.componentType]
  const offset = (view.byteOffset || 0) + (a.byteOffset || 0)
  const stride = view.byteStride || size * Type.BYTES_PER_ELEMENT
  const out = []
  for (let i = 0; i < a.count; i++) {
    const at = offset + i * stride
    const item = new Type(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + size * Type.BYTES_PER_ELEMENT))
    out.push(size === 1 ? item[0] : [...item])
  }
  return out
}

function matrix(node) {
  if (node.matrix) return node.matrix
  const [x, y, z, w] = node.rotation || [0, 0, 0, 1], [sx, sy, sz] = node.scale || [1, 1, 1], [tx, ty, tz] = node.translation || [0, 0, 0]
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1]
}
const apply = (m, [x, y, z], w = 1) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w]
const hex = c => '#' + c.slice(0, 3).map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')

function material(m) {
  const name = m?.name || '', pbr = m?.pbrMetallicRoughness || {}
  const color = hex(pbr.baseColorFactor || [0.8, 0.8, 0.8])
  if (/^beacon/.test(name)) return [color, KIND.beacon, /_b$/.test(name) ? Math.PI : 0]
  // Lincoln Memorial (scripts/export-lincoln.py): Blender material names map to
  // Anytown shader kinds — marble/limestone stone, bronze metal, amber ceiling light.
  // Interior limestone and floor use kind 12 with a low param: the shader's lamp
  // spill fades by day, so the skylit hall borrows emission instead of going dark.
  if (/Amber/.test(name)) return ['#e09a35', 12, 1.5]
  if (/Bronze|Gilt/.test(name)) return [color, KIND.metal, 0]
  if (/^Indiana Limestone/.test(name)) return ['#d3c4a8', 12, .45]
  if (/^Floor:/.test(name)) return [/Rose/.test(name) ? '#b98a76' : /Cream/.test(name) ? '#e9dfc9' : '#caa48f', 12, .28]
  if (/^Georgia Marble/.test(name)) return ['#e6dfd0', 3, 0]
  if (/Stair Granite/.test(name)) return ['#c9c2b2', 3, 0]
  if (/Granite Ashlar/.test(name)) return ['#bfb8a6', 3, 0]
  if (/Marble|Limestone|Granite|Paving|Plinth|Frieze/.test(name)) return [color, 3, 0]
  // Holodeck chamber (Blender, legion2): emissive parts ride shader kind 12
  // (lamp emission) at fixed colours — glTF drops the Blender emission inputs.
  if (/HoloEmitter/.test(name)) return ['#59e6ff', 12, 1.6]
  if (/HoloLens/.test(name)) return ['#bfefff', 12, 2.0]
  if (/HoloAmber/.test(name)) return ['#e8a33d', 12, .85]
  if (/HoloScreen/.test(name)) return ['#33b5e6', 12, 1.2]
  if ((pbr.metallicFactor ?? 0) > 0.5) return [color, KIND.metal, 0]
  return [color, KIND.plain, 0]
}

function pack(file) {
  const glb = readGlb(file), {json} = glb
  const palette = [], key = new Map(), verts = new Map(), rawPos = [], nrm = [], pal = [], idx = []
  let extent = 0
  const visit = (n, parent) => {
    const node = json.nodes[n], m = matrix(node)
    const world = parent ? Array.from({length: 16}, (_, i) => {
      const r = i % 4, c = i - r
      return parent[r] * m[c] + parent[r + 4] * m[c + 1] + parent[r + 8] * m[c + 2] + parent[r + 12] * m[c + 3]
    }) : m
    for (const prim of node.mesh != null ? json.meshes[node.mesh].primitives : []) {
      const mat = material(json.materials?.[prim.material]), mk = mat.join('|')
      if (!key.has(mk)) {key.set(mk, palette.length); palette.push(mat)}
      const p = accessor(glb, prim.attributes.POSITION), q = accessor(glb, prim.attributes.NORMAL)
      const local = p.map((v, i) => {
        const [x, y, z] = apply(world, v), n = apply(world, q[i], 0), l = Math.hypot(...n) || 1
        extent = Math.max(extent, Math.abs(x), Math.abs(y), Math.abs(z))
        const k = [Math.round(x * 1000), Math.round(y * 1000), Math.round(z * 1000), ...n.map(c => Math.round(c / l * 127)), key.get(mk)]
        const id = k.join(',')
        if (!verts.has(id)) {verts.set(id, rawPos.length / 3); rawPos.push(x, y, z); nrm.push(...k.slice(3, 6)); pal.push(k[6])}
        return verts.get(id)
      })
      for (const i of prim.indices != null ? accessor(glb, prim.indices) : p.map((_, i) => i)) idx.push(local[i])
    }
    for (const c of node.children || []) visit(c, world)
  }
  for (const n of json.scenes[json.scene || 0].nodes) visit(n)
  // Positions pack as Int16 millimetres (±32.7 m). Models spanning further
  // (the Lincoln terrace/approach reaches ±64 m, and its stairs wrapped to
  // the wrong side and vanished) pack as centimetres instead, flagged cm:1
  // for the decoder in src/mesh.js.
  const cm = extent > 32.767
  const scale = cm ? 100 : 1000
  const pos = rawPos.map(v => Math.round(v * scale))
  // Large models (Lincoln Memorial) exceed the Uint16 index range: store Uint32
  // indices and flag wide=1; src/mesh.js Frame.model reads either layout.
  const wide = pos.length / 3 > 65535
  const bytes = Buffer.concat([Buffer.from(new Int16Array(pos).buffer), Buffer.from(new Int8Array(nrm).buffer), Buffer.from(new Uint8Array(pal).buffer), Buffer.from(wide ? new Uint32Array(idx).buffer : new Uint16Array(idx).buffer)])
  return {palette, vertices: pos.length / 3, triangles: idx.length / 3, data: bytes.toString('base64'), ...(wide ? {wide: 1} : {}), ...(cm ? {cm: 1} : {})}
}

const models = Object.fromEntries(process.argv.slice(2).map(f => [basename(f, '.glb'), pack(f)]))
// Lincoln Memorial extras ride the packed table: downscaled mural JPEGs (base64)
// and inscription texts, drawn as canvas panels by drawLincoln in src/props.js.
if (models['lincoln-arch']) {
  const jpg = name => readFileSync(new URL(`../sculta/build/lincoln-${name}.jpg`, import.meta.url)).toString('base64')
  models['lincoln-arch'].murals = {unity: jpg('unity'), emancipation: jpg('emancipation')}
  models['lincoln-arch'].texts = JSON.parse(readFileSync(new URL('../sculta/build/lincoln-texts.json', import.meta.url), 'utf8'))
}
const lines = Object.entries(models).map(([name, m]) => `  ${JSON.stringify(name)}:{palette:${JSON.stringify(m.palette)},vertices:${m.vertices},triangles:${m.triangles},data:${JSON.stringify(m.data)}${m.wide ? ',wide:1' : ''}${m.cm ? ',cm:1' : ''}${m.murals ? `,murals:${JSON.stringify(m.murals)},texts:${JSON.stringify(m.texts)}` : ''}},`)
writeFileSync(new URL('../src/models.js', import.meta.url), `// Generated by scripts/sculta-models.mjs from sculta/*.sculta. Do not edit.\nexport const models={\n${lines.join('\n')}\n}\n`)
for (const [name, m] of Object.entries(models)) console.log(`${name.padEnd(16)} ${String(m.vertices).padStart(6)} verts ${String(m.triangles).padStart(6)} tris ${String(Math.round(m.data.length / 1024)).padStart(5)} KB`)
