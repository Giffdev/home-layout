// Step 1 of 4. Writes the walls, furniture and lamps of a project to work/, for Blender to trace.
//   node tools/light/export.mjs project.studio.json
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as T from 'three'
import { Kit } from '../../src/surfaces.ts'
import { makeWorld } from '../../src/scene.ts'
import { readProject, outside } from '../../src/model.ts'
import { viewerProject } from '../../lan.mjs'
import { lightPlan, shellKey, layoutKey } from '../../src/lightPlan.ts'
import { inside, roomBeyond, thresholds, wallFaces, wallLength, wallPoint } from '../../src/geometry.ts'
import maps from '../../src/finishMaps.json' with { type: 'json' }

const work = fileURLToPath(new URL('work/', import.meta.url))
mkdirSync(work, { recursive: true })
for (const [name, url] of Object.entries(maps))
  writeFileSync(`${work}${name}.webp`, Buffer.from(url.split(',')[1], 'base64'))

Kit.prototype.texture = function (type, x = 1, z = 1, upright = false) {
  const t = new T.Texture()
  t.name = type
  t.repeat.set(x, z)
  if (upright) t.rotation = Math.PI / 2
  return t
}
Kit.prototype.painting = function () {
  return this.mat('slate')
}
Kit.prototype.spines = function () {}
let kit
const box = Kit.prototype.box
Kit.prototype.box = function (...a) {
  kit = this
  return box.apply(this, a)
}
const doc = readProject(viewerProject(JSON.parse(readFileSync(process.argv[2], 'utf8'))))
const plan = lightPlan(doc)
const bays = doc.rooms.flatMap((r) =>
  (r.soffits ?? [])
    .filter((s) => s.raised)
    .map(
      (s) =>
        new T.Box3(
          new T.Vector3(r.x + s.x + 1, r.y + s.h + 1, r.z + s.z + 1),
          new T.Vector3(r.x + s.x + s.w - 1, r.y + r.h - 1, r.z + s.z + s.d + 1.5),
        ),
    ),
)
const fixed = new Set([
  'dome',
  'chandelier',
  'ceiling',
  'detector',
  'skylight',
  'island',
  'low',
  'worktop',
  'sink',
  'wallCabinet',
  'oven',
  'fridge',
  'dishwasher',
  'shower',
  'rainShower',
  'vanity',
  'washstand',
  'toilet',
  'tiles',
  'shelf',
  'wallShelf',
  'curtainCloset',
])
for (const [name, items] of [
  ['full', doc.layouts[0].items.filter((i) => i.kind !== 'sedan')],
  [
    'bare',
    doc.layouts[0].items.filter(
      (i) => fixed.has(i.kind) || doc.rooms.find((r) => r.id === i.room && outside(r)),
    ),
  ],
]) {
  const world = makeWorld(doc, items, 'all', true, undefined, undefined, undefined, false, true)
  world.scene.updateMatrixWorld(true)
  const mats = [],
    index = new Map(),
    chunks = [],
    meshes = []
  let floats = 0,
    sun
  world.scene.traverseVisible((m) => {
    if (m instanceof T.DirectionalLight && m.castShadow)
      sun = { p: m.position.toArray(), t: m.target.position.toArray(), i: m.intensity, c: m.color.toArray() }
    if (!(m instanceof T.Mesh) || m instanceof T.InstancedMesh) return
    const a = m.material
    if (Array.isArray(a)) return
    if (a.map?.name === 'shadow') return
    if ([...kit.shades].some(([name, m]) => m === a && name.startsWith('fire-'))) return
    if (!index.has(a.uuid)) {
      index.set(a.uuid, mats.length)
      mats.push({
        name: [...kit.shades].find(([, m]) => m === a)?.[0] ?? '',
        type: a.type,
        color: a.color?.toArray() ?? [0.5, 0.5, 0.5],
        rough: a.roughness ?? 1,
        metal: a.metalness ?? 0,
        emit: a.emissive ? a.emissive.clone().multiplyScalar(a.emissiveIntensity).toArray() : [0, 0, 0],
        opacity: a.transparent ? a.opacity : 1,
        map: a.map?.name ?? '',
        repeat: a.map ? a.map.repeat.toArray() : [1, 1],
        spin: a.map?.rotation ?? 0,
        vc: !!a.vertexColors,
      })
    }
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    g.applyMatrix4(m.matrixWorld)
    const n = g.attributes.position.count,
      uv = g.attributes.uv
    const f = new Float32Array(n * 5)
    for (let j = 0; j < n; j++) {
      f[j * 5] = g.attributes.position.getX(j)
      f[j * 5 + 1] = g.attributes.position.getY(j)
      f[j * 5 + 2] = g.attributes.position.getZ(j)
      f[j * 5 + 3] = uv ? uv.getX(j) : 0
      f[j * 5 + 4] = uv ? uv.getY(j) : 0
    }
    if (m.matrixWorld.determinant() < 0)
      for (let j = 0; j < n; j += 3)
        for (let c = 0; c < 5; c++) {
          const t = f[(j + 1) * 5 + c]
          f[(j + 1) * 5 + c] = f[(j + 2) * 5 + c]
          f[(j + 2) * 5 + c] = t
        }
    let home
    for (let up = m; up && home === undefined; up = up.parent) home = up.userData.room
    if (home?.endsWith(':roof')) {
      const kept = []
      const tri = new T.Triangle()
      let cut = 0
      for (let j = 0; j < n; j += 3) {
        ;[tri.a, tri.b, tri.c].forEach((v, c) => v.fromArray(f, (j + c) * 5))
        if (bays.some((b) => b.intersectsTriangle(tri))) {
          cut++
          continue
        }
        kept.push(...f.subarray(j * 5, j * 5 + 15))
      }
      if (cut) {
        const g2 = new Float32Array(kept)
        if (!g2.length) return
        meshes.push({ m: index.get(a.uuid), from: floats, n: g2.length / 5 })
        floats += g2.length
        chunks.push(g2)
        return
      }
    }
    meshes.push({ m: index.get(a.uuid), from: floats, n })
    floats += f.length
    chunks.push(f)
  })
  const all = new Float32Array(floats)
  let at = 0
  for (const c of chunks) {
    all.set(c, at)
    at += c.length
  }
  writeFileSync(`${work}${name}.bin`, Buffer.from(all.buffer))
  writeFileSync(`${work}${name}.json`, JSON.stringify({ mats, meshes, sun }))
  console.log(name, 'meshes', meshes.length, 'triangles', Math.round(floats / 15), 'materials', mats.length)
}
const lamps = []
for (const i of doc.layouts[0].items) {
  const r = doc.rooms.find((r) => r.id === i.room)
  if (outside(r)) continue
  if (
    ['dome', 'chandelier', 'lamp', 'torchiere', 'uprightLight', 'hueGo', 'vanity', 'washstand'].includes(
      i.kind,
    )
  )
    lamps.push({
      kind: i.kind,
      room: r.id,
      media: r.floor === 'media',
      x: r.x + i.x,
      y: r.y + i.y,
      z: r.z + i.z,
      w: i.w,
      h: i.h,
      d: i.d,
      r: i.r,
      finish: i.finish,
    })
}
for (const r of doc.rooms) {
  if (
    outside(r) ||
    r.ceilingRise !== undefined ||
    doc.layouts[0].items.some((i) => i.room === r.id && ['skylight', 'dome', 'chandelier'].includes(i.kind))
  )
    continue
  // No ceiling light is known here, so one wide, soft glow stands in for it. Nothing is drawn.
  const big = r.floor === 'concrete'
  for (const at of big ? [0.3, 0.7] : [0.5])
    lamps.push({
      kind: 'fill',
      room: r.id,
      x: r.x + r.w * at,
      y: r.y + r.h - (big ? 40 : 24),
      z: r.z + r.d * (big ? 0.62 : 0.5),
      w: 6,
      h: 1,
      d: 6,
      r: 0,
      big,
    })
}
// Doorways with the same floor on both sides, where the light of the two rooms is eased together.
const sills = doc.rooms
  .filter((r) => !outside(r))
  .flatMap((r) =>
    thresholds(r).flatMap(({ opening: o, ...b }) => {
      const next = roomBeyond(doc, r, o)
      return next?.floor === r.floor ? [{ ...b, a: r.id, b: next.id }] : []
    }),
  )
// Rooms that run into each other without a door share one exposure, so their walls and ceilings meet without a step.
const indoor = doc.rooms.filter((r) => !outside(r))
const open = []
for (const a of indoor) {
  const faces = wallFaces(doc, a, indoor)
  for (const side of ['N', 'E', 'S', 'W'])
    for (let off = 3; off < wallLength(a, { side }); off += 6) {
      const past = wallPoint(a, { side }, off, -8)
      const b = indoor.find((r) => r !== a && r.level === a.level && inside(r, past))
      if (!b || open.some((p) => p.includes(a.id) && p.includes(b.id))) continue
      const solid = faces.some(
        (w) =>
          w.side === side &&
          w.from <= off &&
          off <= (w.to ?? Infinity) &&
          !w.openings.some((o) => o.kind === 'open' && o.off <= off && off <= o.off + o.w),
      )
      if (!solid) open.push([a.id, b.id])
    }
}
const groups = []
for (const pair of open) {
  const [first, ...rest] = groups.filter((g) => pair.some((id) => g.includes(id)))
  if (!first) {
    groups.push([...pair])
    continue
  }
  for (const g of rest) {
    first.push(...g)
    groups.splice(groups.indexOf(g), 1)
  }
  for (const id of pair) if (!first.includes(id)) first.push(id)
}
const flights = doc.stairs.map((s) => ({ id: s.id, low: s.low, high: s.high }))
const niches = indoor.flatMap((r) =>
  r.walls.flatMap((w) => w.openings.filter((o) => o.kind === 'niche').map((o) => ({ id: o.id, room: r.id }))),
)
const ceilings = indoor.map(({ id, y, z, d, h, ceilingRise, ridge }) => ({
  id,
  y,
  z,
  d,
  h,
  ceilingRise,
  ridge,
}))
writeFileSync(
  `${work}plan.json`,
  JSON.stringify({
    ...plan,
    sills,
    shell: shellKey(doc),
    layout: layoutKey(doc.layouts[0].items),
    lamps,
    groups,
    flights,
    niches,
    ceilings,
  }),
)
const cells = plan.zones.reduce((a, z) => a + z.grid[0] * z.grid[1] * z.grid[2], 0)
console.log(
  'panels',
  plan.panels.length,
  'atlas',
  plan.atlas,
  'zones',
  plan.zones.length,
  'cells',
  cells,
  'volume',
  plan.volume,
  'lamps',
  lamps.length,
  'keys',
  shellKey(doc),
  layoutKey(doc.layouts[0].items),
)
