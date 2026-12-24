import {
  bayHeight,
  bounds,
  ceilingHeight,
  cutout,
  flightBox,
  openingOutline,
  openStrips,
  soffitFace,
  stairHeader,
  wallBeside,
  storageBay,
  wallFaces,
  wallLength,
  wallPoint,
  alongX,
} from './geometry.ts'
import { outside, type Item, type Point, type Project, type Rect, type Room } from './model.ts'

type V3 = [number, number, number]
// A flat finished surface that stores its own light: corner, two edges, and its place in the atlas.
export type Panel = { o: V3; u: V3; v: V3; n: V3; at: [number, number, number, number]; zone: number }
// A block of air whose light is sampled on a grid, for everything that isn't a wall, floor or ceiling.
export type Zone = {
  id: string
  min: V3
  max: V3
  grid: V3
  // First cell in the shared volume. Back-facing samples sit one grid along x, the axes one grid apart along z.
  cell: V3
  // Where the room's reflections were captured.
  eye: V3
  // Parts of the box that belong to the room next door, or to the open air. Some start above a lower ceiling.
  holes: (Rect & { above?: number })[]
}
export type LightPlan = {
  panels: Panel[]
  zones: Zone[]
  atlas: [number, number]
  volume: V3
}
export const lightInset = 1.5
// Painted walls finish this far inside the line they are measured to.
export const wallFace = 0.25

// Same numbers in the private model and in a guest copy, so both can tell whether the stored light still fits.
export function shellKey(doc: Project) {
  const round = (v?: number) => (v === undefined ? '' : Math.round(v * 16))
  const text = [
    ...doc.rooms.map((r) =>
      [
        r.id,
        ...[r.x, r.z, r.y, r.w, r.d, r.h, r.ceilingRise, r.ridge?.at, r.ridge?.drop].map(round),
        r.floor,
        r.paint,
        r.ceiling,
        ...[...(r.posts ?? []), ...(r.soffits ?? [])].flatMap((p) => [p.x, p.z, p.w, p.d, p.h].map(round)),
        ...r.walls.flatMap((w) => [
          w.side,
          w.style,
          ...[w.inset, w.from, w.to, w.h, w.thick].map(round),
          ...w.openings.flatMap((o) => [o.kind, ...[o.off, o.w, o.h, o.sill, o.recess].map(round)]),
        ]),
      ].join(','),
    ),
    ...doc.stairs.map((s) => [s.low, s.high, s.count, ...[s.x, s.z, s.w, s.run].map(round)].join(',')),
  ].join(';')
  return hash(text)
}
export function layoutKey(items: Item[]) {
  const text = items
    .filter((i) => i.kind !== 'sedan')
    .map((i) =>
      [i.room, i.kind, i.finish, ...[i.x, i.z, i.y, i.w, i.d, i.h, i.r].map((v) => Math.round(v * 8))].join(
        ',',
      ),
    )
    .sort()
    .join(';')
  return hash(text)
}
function hash(text: string) {
  let h = 2166136261
  for (let n = 0; n < text.length; n++) h = Math.imul(h ^ text.charCodeAt(n), 16777619)
  return (h >>> 0).toString(36)
}

// Over a ceiling that drops at the front of a room there is only a lower roof.
const frontDrops = (r: Room) =>
  (r.soffits ?? [])
    .filter((s) => s.front && !s.raised)
    .map((s) => ({ x: r.x + s.x, z: r.z + s.z, w: s.w, d: s.d - 0.3, above: r.y + s.h + 1 }))

export function lightPlan(doc: Project): LightPlan {
  const rooms = doc.rooms.filter((r) => !outside(r))
  const zones: Zone[] = []
  const zone = (id: string, min: V3, max: V3, step: number, holes: Zone['holes'] = []) => {
    const grid = min.map((v, n) =>
      Math.max(3, Math.ceil((max[n] - v - 2 * lightInset) / (n === 1 ? step * 1.15 : step)) + 1),
    ) as V3
    const eye: V3 = [
      (min[0] + max[0]) / 2,
      min[1] + Math.min(58, (max[1] - min[1]) * 0.55),
      (min[2] + max[2]) / 2,
    ]
    zones.push({ id, min, max, grid, cell: [0, 0, 0], eye, holes })
  }
  // Recesses come first, because one can sit above a lower room's footprint and has to win there.
  const recesses = rooms.flatMap((r) =>
    r.walls.flatMap((w) =>
      w.openings
        .filter((o) => o.kind === 'niche')
        .map((o) => ({ r, w, o, y: r.y + o.sill, top: r.y + o.sill + o.h })),
    ),
  )
  for (const { r, w, o, y, top } of recesses) {
    const b = bounds(openingOutline(r, w, o).map((p) => ({ ...p, w: 0, d: 0 })))
    zone(o.id, [b.x, y, b.z], [b.x + b.w, top, b.z + b.d], 6)
  }
  const roof = (r: Room) =>
    Math.max(...[0, 0.25, 0.5, 0.75, 1, (r.ridge?.at ?? 0) / r.d].map((t) => ceilingHeight(r, r.z + t * r.d)))
  for (const r of rooms)
    zone(
      r.id,
      [r.x, r.y, r.z],
      [r.x + r.w, roof(r), r.z + r.d],
      r.floor === 'concrete' ? 13 : 7,
      [cutout(r) ?? [], openStrips(r), frontDrops(r)].flat(),
    )
  for (const s of doc.stairs) {
    const low = rooms.find((r) => r.id === s.low),
      high = rooms.find((r) => r.id === s.high)
    if (!low || !high) continue
    const b = flightBox(s)
    zone(s.id, [b.x, low.y, b.z], [b.x + b.w, high.y + high.h, b.z + b.d], 8)
  }
  for (const r of rooms)
    for (const w of r.walls)
      for (const o of w.openings) {
        const bay = storageBay(r, w, o)
        if (!bay) continue
        const b = bounds(bay.outline.map((p) => ({ ...p, w: 0, d: 0 })))
        const top = Math.max(bayHeight(doc, r, w, o, bay.from), bayHeight(doc, r, w, o, bay.to))
        zone(o.id, [b.x, r.y, b.z], [b.x + b.w, r.y + top, b.z + b.d], 9)
      }

  const panels: Panel[] = []
  const add = (o: V3, u: V3, v: V3, n: V3, id: string, inches: number) => {
    const long = (a: V3) => Math.hypot(...a)
    if (long(u) < 2 || long(v) < 2) return
    const w = Math.max(4, Math.ceil(long(u) / inches)),
      h = Math.max(4, Math.ceil(long(v) / inches))
    panels.push({ o, u, v, n, at: [0, 0, w, h], zone: zones.findIndex((z) => z.id === id) })
  }
  for (const r of rooms) {
    const coarse = r.floor === 'concrete' ? 2 : 1.05
    add([r.x, r.y, r.z], [r.w, 0, 0], [0, 0, r.d], [0, 1, 0], r.id, coarse * 0.8)
    const stops = [r.z, ...(r.ridge ? [r.z + r.ridge.at] : []), r.z + r.d]
    for (let j = 1; j < stops.length; j++) {
      const a = stops[j - 1],
        b = stops[j]
      const rise = ceilingHeight(r, b) - ceilingHeight(r, a),
        run = Math.hypot(rise, b - a)
      add(
        [r.x, ceilingHeight(r, a), a],
        [r.w, 0, 0],
        [0, rise, b - a],
        [0, -(b - a) / run, rise / run],
        r.id,
        coarse * 1.3,
      )
    }
    for (const w of wallFaces(doc, r, rooms)) {
      if (w.style !== 'solid') continue
      const to = Math.min(w.to ?? Infinity, wallLength(r, w))
      const a = wallPoint(r, w, w.from),
        b = wallPoint(r, w, to),
        inner = wallPoint(r, w, w.from, 1)
      const top =
        w.h ?? Math.max(...[a, b, { z: r.z + (r.ridge?.at ?? 0) }].map((p) => ceilingHeight(r, p.z) - r.y))
      // A wall that runs on beside a flight of stairs is one surface with one light.
      const flight = w.side === 'N' && doc.stairs.find((s) => s.low === r.id && wallBeside(doc, s))
      if (flight && !w.inset && Math.abs(b.x - r.x - r.w) < 0.1) b.x = flight.x + flight.run
      const along: V3 = alongX(w) ? [b.x - a.x, 0, 0] : [0, 0, b.z - a.z]
      add([a.x, r.y, a.z], along, [0, top, 0], [inner.x - a.x, 0, inner.z - a.z], r.id, coarse)
    }
    for (const f of r.soffits ?? []) {
      const { side, line, top } = soffitFace(r, f)
      const y = r.y + f.h,
        z = r.z + f.z
      if (f.raised) {
        const [x, tall] = [r.x + f.x, ceilingHeight(r, z) - y]
        add([x, y, z], [f.w, 0, 0], [0, tall, 0], [0, 0, 1], r.id, coarse)
        add([x, y, z], [0, 0, f.d], [0, tall, 0], [1, 0, 0], r.id, coarse)
        add([x + f.w, y, z], [0, 0, f.d], [0, tall, 0], [-1, 0, 0], r.id, coarse)
        continue
      }
      if (f.front) {
        const back = z + f.d
        add([r.x + f.x, y, back], [f.w, 0, 0], [0, ceilingHeight(r, back) - y, 0], [0, 0, 1], r.id, coarse)
        add([r.x + f.x, y, z], [f.w, 0, 0], [0, 0, f.d], [0, -1, 0], r.id, coarse)
        continue
      }
      if (f.boxed) {
        add([r.x + f.x, y, z], [f.w, 0, 0], [0, 0, f.d], [0, -1, 0], r.id, coarse)
        continue
      }
      const high =
        top ?? Math.max(...[z, z + f.d, r.z + (r.ridge?.at ?? 0)].map((at) => ceilingHeight(r, at)))
      add([line, y, z], [0, 0, f.d], [0, high - y, 0], [side, 0, 0], r.id, coarse)
      add([r.x + f.x, y, z], [f.w, 0, 0], [0, 0, f.d], [0, -1, 0], r.id, coarse)
    }
  }

  for (const { r, w, o, y, top } of recesses) {
    const at = (off: number, back: number) => wallPoint(r, w, off, -back)
    const face = (a: Point, b: Point, toward: Point) =>
      add(
        [a.x, y, a.z],
        [b.x - a.x, 0, b.z - a.z],
        [0, top - y, 0],
        [toward.x - a.x, 0, toward.z - a.z],
        o.id,
        1.05,
      )
    const end = o.off + o.w
    face(at(o.off, o.recess), at(end, o.recess), at(o.off, o.recess - 1))
    face(at(o.off, 0), at(o.off, o.recess), at(o.off + 1, 0))
    face(at(end, 0), at(end, o.recess), at(end - 1, 0))
    const b = bounds(openingOutline(r, w, o).map((p) => ({ ...p, w: 0, d: 0 })))
    add([b.x, y, b.z], [b.w, 0, 0], [0, 0, b.d], [0, 1, 0], o.id, 1.05)
    add([b.x, top, b.z], [b.w, 0, 0], [0, 0, b.d], [0, -1, 0], o.id, 1.35)
  }

  // An enclosed flight shares its long walls and ceiling with the hall above, so they are lit the same way.
  for (const s of doc.stairs) {
    const low = rooms.find((r) => r.id === s.low),
      high = rooms.find((r) => r.id === s.high)
    if (!low || !high || !s.enclosed || s.up !== 'W') continue
    const top = high.y + high.h,
      tall = top - low.y
    const head = stairHeader(doc, s) ?? top
    add([s.x, low.y, s.z], [s.run, 0, 0], [0, tall, 0], [0, 0, 1], s.id, 1.05)
    add([s.x, low.y, s.z + s.w], [s.run, 0, 0], [0, tall, 0], [0, 0, -1], s.id, 1.05)
    add([s.x, top, s.z], [s.run, 0, 0], [0, 0, s.w], [0, -1, 0], s.id, 1.4)
    add([s.x + s.run, head, s.z], [0, 0, s.w], [0, top - head, 0], [-1, 0, 0], s.id, 1.05)
  }

  // The other long wall of a flight that runs up from the room beside it.
  for (const s of doc.stairs) {
    const low = rooms.find((r) => r.id === s.low)
    if (low && wallBeside(doc, s))
      add([s.x, low.y, s.z + s.w], [s.run, 0, 0], [0, low.h, 0], [0, 0, -1], s.id, 1.05)
  }

  // Shelf-pack the panels, tallest first, with a two-pixel gutter.
  const width = 1024
  let x = 0,
    y = 0,
    row = 0
  for (const p of [...panels].sort((a, b) => b.at[3] - a.at[3])) {
    const [, , w, h] = p.at
    if (x + w + 4 > width) {
      x = 0
      y += row
      row = 0
    }
    p.at = [x + 2, y + 2, w, h]
    x += w + 4
    row = Math.max(row, h + 4)
  }
  const atlas: [number, number] = [width, Math.ceil((y + row) / 4) * 4]

  // Pack the grids into layers of one volume. No side may pass 256 cells.
  const side = 160
  let cx = 0,
    cy = 0,
    cz = 0,
    deep = 0,
    tall = 0
  for (const z of [...zones].sort((a, b) => b.grid[1] - a.grid[1] || b.grid[2] - a.grid[2])) {
    const w = z.grid[0] * 2,
      h = z.grid[1],
      d = z.grid[2] * 3
    if (cx + w > side) {
      cx = 0
      cz += deep
      deep = 0
    }
    if (cz + d > side) {
      cx = cz = deep = 0
      cy += tall
      tall = 0
    }
    z.cell = [cx, cy, cz]
    cx += w
    deep = Math.max(deep, d)
    tall = Math.max(tall, h)
  }
  return { panels, zones, atlas, volume: [side, cy + tall, side] }
}
