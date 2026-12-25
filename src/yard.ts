// The yard as it was surveyed: uneven ground, garden walls, board fences and the edges of the deck and patio.
import * as T from 'three'
import {
  bounds,
  clamp,
  cornerCuts,
  distance,
  floorHeight,
  groundLevel,
  nearShape,
  roomOutline,
  sample,
  wallPoint,
} from './geometry.ts'
import type { Point, Room, Stair, Wall } from './model.ts'
import { gather, type V3 } from './forms.ts'
import { blockWall } from './masonry.ts'
import { shrubs } from './planting.ts'
import { Kit, seeded } from './surfaces.ts'

export type RGB = readonly [number, number, number]
const swatch = new T.Color()
export function linear([r, g, b]: RGB, by = 1): V3 {
  swatch.setRGB(r / 255, g / 255, b / 255, T.SRGBColorSpace)
  return [swatch.r * by, swatch.g * by, swatch.b * by]
}

// The six faces of a board, by corner, and the axis each one faces.
const faces: [number[], number][] = [
  [[3, 2, 6, 7], 2],
  [[1, 0, 4, 5], 2],
  [[2, 1, 5, 6], 0],
  [[0, 3, 7, 4], 0],
  [[7, 6, 5, 4], 1],
  [[0, 1, 2, 3], 1],
]
// Boards and posts gathered into one mesh. Each has its own color, and its grain runs along its length.
export class Lumber {
  private readonly position: number[] = []
  private readonly uv: number[] = []
  private readonly color: number[] = []
  private readonly random: () => number
  private readonly point = new T.Vector3()
  // Composite boards have only faint streaks.
  streaks = false
  // Where the next boards stand.
  readonly place = new T.Matrix4()
  constructor(seed = 7) {
    this.random = seeded(seed)
  }
  // Eight corners: around the foot from the back left, then around the top. The foot can be stained by the ground.
  solid(c: V3[], tone: RGB, vary = 0.12, foot?: RGB) {
    const long = [1, 4, 3].map((n) => Math.hypot(...c[n].map((v, j) => v - c[0][j])))
    const grain = long.indexOf(Math.max(...long))
    const a = this.random(),
      b = this.random()
    // The scan of the grain takes back about half of the light.
    const [red, green, blue] = linear(tone, 1.95 * (1 + (a - 0.5) * 2 * vary))
    const warm = 1 + (b - 0.5) * vary * 0.7
    const low = foot && linear(foot, 1.95 * (1 + (b - 0.5) * vary))
    const at = c.map((p) =>
      this.point
        .set(...p)
        .applyMatrix4(this.place)
        .toArray(),
    )
    for (const [quad, facing] of faces) {
      const axes = [0, 1, 2].filter((v) => v !== facing)
      const [u, v] = facing === grain || axes[0] === grain ? axes : [axes[1], axes[0]]
      for (const n of [0, 1, 2, 0, 2, 3].map((j) => quad[j])) {
        this.position.push(...at[n])
        const [along, over] = this.streaks ? [220, 5] : [54, 19]
        this.uv.push(c[n][u] / along + a * 7, c[n][v] / over + b * 7)
        if (low && n < 4) this.color.push(...low)
        else this.color.push(red * warm, green, blue / warm)
      }
    }
  }
  // Heights can differ from one end to the other, for boards cut to a slope.
  board(
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    low: number[],
    high: number[],
    tone: RGB,
    vary = 0.12,
    foot?: RGB,
  ) {
    const [a, b = a] = low,
      [e, f = e] = high
    this.solid(
      [
        [x0, a, z0],
        [x1, b, z0],
        [x1, b, z1],
        [x0, a, z1],
        [x0, e, z0],
        [x1, f, z0],
        [x1, f, z1],
        [x0, e, z1],
      ],
      tone,
      vary,
      foot,
    )
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, tone: RGB, vary = 0.12) {
    this.board(x - w / 2, x + w / 2, z - d / 2, z + d / 2, [y - h / 2], [y + h / 2], tone, vary)
  }
  // A flat cap on a post, rising to a low point.
  cap(x: number, y: number, z: number, size: number, tone: RGB) {
    this.box(x, y + 0.45, z, size, 0.9, size, tone, 0.05)
    const h = size / 2 - 0.15,
      t = 0.05
    this.solid(
      [
        [x - h, y + 0.9, z - h],
        [x + h, y + 0.9, z - h],
        [x + h, y + 0.9, z + h],
        [x - h, y + 0.9, z + h],
        [x - t, y + 2.2, z - t],
        [x + t, y + 2.2, z - t],
        [x + t, y + 2.2, z + t],
        [x - t, y + 2.2, z + t],
      ],
      tone,
      0.05,
    )
  }
  mesh(k: Kit, parent: T.Object3D, key: string) {
    const shape = k.geometry(`lumber:${key}`, () => {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(this.position, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
      geo.setAttribute('color', new T.Float32BufferAttribute(this.color, 3))
      geo.computeVertexNormals()
      return geo
    })
    return k.add(parent, shape, k.lumber(), 0, 0, 0)
  }
}

const area = (shape: Point[]) =>
  shape.reduce((sum, a, n) => {
    const b = shape[(n + 1) % shape.length]
    return sum + a.x * b.z - b.x * a.z
  }, 0) / 2
const frame = (shape: Point[]) => bounds(shape.map((p) => ({ ...p, w: 0, d: 0 })))

// The part of a loop on one side of a line.
export function trim(shape: Point[], side: (p: Point) => number) {
  const kept: Point[] = []
  for (let n = 0; n < shape.length; n++) {
    const a = shape[n],
      b = shape[(n + 1) % shape.length]
    const u = side(a),
      v = side(b)
    if (u >= 0) kept.push(a)
    if (u * v < 0) kept.push({ x: a.x + ((b.x - a.x) * u) / (u - v), z: a.z + ((b.z - a.z) * u) / (u - v) })
  }
  return kept
}
// Joins a hole to the loop around it with a double cut, so one loop describes both.
function keyhole(outer: Point[], hole: Point[]) {
  let near = Infinity,
    a = 0,
    b = 0
  outer.forEach((p, n) =>
    hole.forEach((q, j) => {
      if (distance(p, q) < near) [near, a, b] = [distance(p, q), n, j]
    }),
  )
  const around = [...hole.slice(b), ...hole.slice(0, b + 1)]
  if (area(outer) * area(hole) > 0) around.reverse()
  return [...outer.slice(0, a + 1), ...around, ...outer.slice(a)]
}

// Slow drifts of light and dark across the yard, between -1 and 1.
const drift = (x: number, z: number) =>
  (Math.sin(x * 0.021 + 1.3 + Math.sin(z * 0.013)) * Math.sin(z * 0.019 + 0.4) +
    0.6 * Math.sin(x * 0.058 + z * 0.034 + 2) * Math.sin(z * 0.071 - x * 0.02)) /
  1.6
const covers = {
  grass: (x: number, z: number): V3 => {
    const t = 1.22 + 0.13 * drift(x, z)
    const dry = 0.08 * Math.max(0, drift(x + 400, z - 90))
    return [t * (1 + dry), t * (1.02 - dry * 0.3), t * 0.9]
  },
  mulch: (x: number, z: number): V3 => {
    const t = 0.94 + 0.2 * drift(z, x)
    // Fine moss creeps in where the ground stays damp.
    const moss = 0.16 * Math.max(0, drift(x * 1.7 + 90, z * 1.7))
    return [t * (0.54 - moss * 0.3), t * (0.76 + moss), t * (0.98 - moss)]
  },
}

// Paving is clean and pale where the eaves keep it dry, and darker and mossy away from the house.
const paved =
  (back: number, pavers: boolean) =>
  (x: number, z: number): V3 => {
    const dry = clamp(1 - (z - back - 14) / 22, 0, 1)
    const moss = (1 - dry) * (0.5 + 0.5 * drift(x * 1.9 + 50, z * 1.9)) * (pavers ? 0.8 : 0.35)
    const t = (pavers ? 0.9 : 1.02) + (pavers ? 0.14 : 0.6) * dry + 0.07 * drift(z * 1.4, x * 1.4)
    return [t * (1 - 0.13 * moss), t, t * (1 - 0.3 * moss)]
  }

// The front walk is clean and pale, and the driveway darker, with damp patches.
const washed =
  (light: number, warm: number) =>
  (x: number, z: number): V3 => {
    const t = light * (1 + 0.07 * drift(x * 1.3, z * 1.3) + 0.03 * drift(z * 4, x * 4))
    return [t * (1 + warm), t, t * (1 - warm)]
  }

// Loose river rock, warmer than the pebbles set in concrete.
const river = (x: number, z: number): V3 => {
  const t = 1.34 + 0.1 * drift(x * 2.1, z * 2.3)
  return [t * 1.03, t * 0.98, t * 0.9]
}
// Crushed gray rock beside the driveway.
const crushed = (x: number, z: number): V3 => {
  const t = 1.1 + 0.12 * drift(x * 2.1, z * 2.3)
  return [t, t, t * 0.98]
}

type Surface = (x: number, z: number) => number
const square = 12
// Where the edges of those squares cross a straight line, as parts of its length.
function crossings(a: Point, b: Point, start: Point) {
  const at = [0, 1]
  for (const axis of ['x', 'z'] as const) {
    const [from, to] = [a[axis], b[axis]]
    if (Math.abs(to - from) < 0.01) continue
    const first = start[axis] + Math.ceil((Math.min(from, to) - start[axis]) / square) * square
    for (let v = first; v < Math.max(from, to); v += square) at.push((v - from) / (to - from))
  }
  return at.filter((t) => t >= 0 && t <= 1).sort((p, q) => p - q)
}
// A surface cut into small squares, so that it follows the lie of the land, and trimmed to an outline.
function drape(
  outline: Point[],
  origin: Point,
  start: Point,
  height: Surface,
  tone: (x: number, z: number) => V3,
  size = square,
) {
  const position: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    color: number[] = []
  const put = ({ x, z }: Point) => {
    position.push(x, height(x, z), z)
    const dx = (height(x + 5, z) - height(x - 5, z)) / 10,
      dz = (height(x, z + 5) - height(x, z - 5)) / 10
    const l = Math.hypot(dx, 1, dz)
    normal.push(-dx / l, 1 / l, -dz / l)
    // The same scale and origin as the other floors, so a lawn carries on from one space to the next.
    uv.push(x + origin.x, -z - origin.z)
    color.push(...tone(x + origin.x, z + origin.z))
  }
  const { x, z, w, d } = frame(outline)
  for (let a = start.x + Math.floor((x - start.x) / size) * size; a < x + w; a += size) {
    const column = trim(
      trim(outline, (p) => p.x - a),
      (p) => a + size - p.x,
    )
    if (column.length < 3) continue
    for (let b = start.z + Math.floor((z - start.z) / size) * size; b < z + d; b += size) {
      const cell = trim(
        trim(column, (p) => p.z - b),
        (p) => b + size - p.z,
      )
      if (cell.length < 3 || Math.abs(area(cell)) < 0.01) continue
      if (area(cell) > 0) cell.reverse()
      const flat = cell.map((p) => new T.Vector2(p.x, -p.z))
      for (const t of T.ShapeUtils.triangulateShape(flat, [])) for (const n of t) put(cell[n])
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  return geo
}

// Bare earth where the ground is cut: between two levels, and around the outside of the yard. It bends exactly
// where the ground above it does, so it never shows through the grass.
function cutFace(
  loop: Point[],
  high: Surface,
  low: Surface,
  origin: Point,
  start: Point,
  tone: (x: number, z: number) => V3 = covers.mulch,
) {
  const position: number[] = [],
    uv: number[] = [],
    color: number[] = []
  let run = 0
  for (let n = 0; n < loop.length; n++) {
    const a = loop[n],
      b = loop[(n + 1) % loop.length]
    const parts = crossings(a, b, start)
    for (let j = 1; j < parts.length; j++) {
      const [p, q] = [parts[j - 1], parts[j]].map((t) => ({
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
      }))
      if (distance(p, q) < 0.01) continue
      run += distance(p, q)
      const top = [p, q].map((v) => high(v.x, v.z)),
        foot = [p, q].map((v) => low(v.x, v.z))
      if (top[0] - foot[0] < 0.6 && top[1] - foot[1] < 0.6) continue
      const corners: [Point, number][] = [
        [p, foot[0] - 1],
        [q, foot[1] - 1],
        [q, top[1]],
        [p, top[0]],
      ]
      for (const m of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) {
        const [v, y] = corners[m]
        position.push(v.x, y, v.z)
        uv.push(run - (v === p ? distance(p, q) : 0), y)
        color.push(...tone(v.x + origin.x, v.z + origin.z).map((t) => t * 0.8))
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  geo.computeVertexNormals()
  return geo
}

// Paving broken into odd pieces and fitted loosely over gravel. Each piece is the ground nearest to one of many
// scattered points, drawn in a little from its neighbours.
function brokenPaving(edge: Point[], height: Surface) {
  const random = seeded(29)
  const { x, z, w, d } = frame(edge)
  const pitch = 14.5
  const seeds: Point[] = []
  let row = 0
  for (let b = z - pitch; b < z + d + pitch; b += pitch * 0.84, row++)
    for (let a = x - pitch; a < x + w + pitch; a += pitch)
      seeds.push({
        x: a + (row % 2) * pitch * 0.5 + (random() - 0.5) * pitch * 0.95,
        z: b + (random() - 0.5) * pitch * 0.85,
      })
  const position: number[] = [],
    uv: number[] = [],
    color: number[] = []
  for (const s of seeds) {
    const gap = 1.1 + random() * 1.5
    let cell: Point[] = [
      { x: s.x - pitch, z: s.z - pitch },
      { x: s.x + pitch, z: s.z - pitch },
      { x: s.x + pitch, z: s.z + pitch },
      { x: s.x - pitch, z: s.z + pitch },
    ]
    for (const o of seeds) {
      const far = distance(s, o)
      if (o === s || far > pitch * 2.6) continue
      const [nx, nz] = [(o.x - s.x) / far, (o.z - s.z) / far]
      cell = trim(cell, (p) => far / 2 - gap / 2 - (p.x - s.x) * nx - (p.z - s.z) * nz)
    }
    if (cell.length < 3 || cell.some((p) => !nearShape(edge, p, 1.5))) continue
    if (area(cell) > 0) cell.reverse()
    const top = height(s.x, s.z) + 0.55 + random() * 0.45,
      tilt = [(random() - 0.5) * 0.03, (random() - 0.5) * 0.03]
    const shade = 0.82 + random() * 0.32,
      warm = random() * 0.09,
      moss = random() * 0.12
    const tone: V3 = [
      0.47 * shade * (1 + warm) * (1 - moss),
      0.455 * shade,
      0.41 * shade * (1 - warm) * (1 - moss * 1.6),
    ]
    const at = (p: Point, inset: number, drop: number): V3 => [
      p.x + (s.x - p.x) * inset,
      top + (p.x - s.x) * tilt[0] + (p.z - s.z) * tilt[1] - drop,
      p.z + (s.z - p.z) * inset,
    ]
    const face = (points: V3[], dark: number) => {
      for (let n = 2; n < points.length; n++)
        for (const p of [points[0], points[n - 1], points[n]]) {
          position.push(...p)
          uv.push(p[0] / 30 + s.x * 0.37, (p[2] + p[1]) / 30 + s.z * 0.21)
          color.push(tone[0] * dark, tone[1] * dark, tone[2] * dark)
        }
    }
    face(
      cell.map((p) => at(p, 0.035, 0)),
      1,
    )
    for (let n = 0; n < cell.length; n++) {
      const [p, q] = [cell[n], cell[(n + 1) % cell.length]]
      face([at(p, 0.035, 0), at(p, 0, 0.3), at(q, 0, 0.3), at(q, 0.035, 0)], 0.9)
      face([at(p, 0, 0.3), at(p, 0, 1.8), at(q, 0, 1.8), at(q, 0, 0.3)], 0.62)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  geo.computeVertexNormals()
  return geo
}

// Height of the cap at the nearest point of a wall's line, or of the ground in front of it.
function capAt(line: readonly (readonly number[])[], p: Point, at = 2) {
  let near = Infinity,
    top = 0
  for (let n = 1; n < line.length; n++) {
    const [a, b] = [line[n - 1], line[n]]
    const dx = b[0] - a[0],
      dz = b[1] - a[1]
    const t = clamp(((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1)
    const away = Math.hypot(p.x - a[0] - dx * t, p.z - a[1] - dz * t)
    if (away < near) [near, top] = [away, a[at] + (b[at] - a[at]) * t]
  }
  return top
}
// Mossy tan-gray block, as in the garden.
export const gardenBlock: [number, number, number] = [0.38, 0.365, 0.315]
const tints: Partial<Record<Block, [number, number, number]>> = {
  plain: [0.54, 0.5, 0.4],
  gray: [0.46, 0.46, 0.44],
  pale: [0.8, 0.79, 0.75],
}
const finishes = {
  long: 'garden',
  plain: 'garden',
  gray: 'stack',
  pale: 'stack',
  tumbled: 'tumbled',
  facet: 'facet',
  round: 'round',
} as const
type Block = keyof typeof finishes

export function ground(k: Kit, room: Room) {
  const g = new T.Group()
  g.position.set(room.x, room.y, room.z)
  const { base, beds, levels, walls } = room.ground!
  const loop = (edge: readonly (readonly number[])[]) => edge.map(([x, z]) => ({ x, z }))
  const outline = roomOutline(room).map((p) => ({ x: p.x - room.x, z: p.z - room.z }))
  const land: Surface = (x, z) => sample(base, x, z)
  const held = levels.map((l) => ({
    ...l,
    edge: loop(l.edge),
    at: ((x, z) => sample(l.field, x, z)) as Surface,
  }))
  // Ground dug out below the lawn needs an opening in it. Raised beds simply cover it.
  const dug = held.filter(({ edge, at }) => {
    const c = frame(edge)
    return at(c.x + c.w / 2, c.z + c.d / 2) < land(c.x + c.w / 2, c.z + c.d / 2)
  })
  const front = room.level === 'front'
  const cover =
    room.floor === 'mulch' || room.floor === 'pavers' || room.floor === 'gravel' || room.floor === 'concrete'
      ? room.floor
      : 'grass'
  const lay = (
    key: string,
    edge: Point[],
    height: Surface,
    finish: 'grass' | 'mulch' | 'gravel' | 'pavers' | 'aggregate' | 'concrete',
  ) => {
    const poured = finish === 'concrete' || (front && finish === 'aggregate')
    const hard = finish === 'pavers' || finish === 'aggregate'
    // Joints between the pavers fall where the footage shows them.
    const origin = finish === 'pavers' ? { x: room.x + 158, z: room.z - 4 } : room
    const sheet = k.geometry(`ground:${room.id}:${key}`, () =>
      drape(
        edge,
        origin,
        base,
        height,
        poured
          ? washed(finish === 'concrete' ? 0.66 : 0.9, finish === 'concrete' ? -0.16 : -0.06)
          : hard
            ? paved(room.z + (origin.z - room.z), finish === 'pavers')
            : finish === 'gravel'
              ? front
                ? crushed
                : river
              : covers[finish as 'grass' | 'mulch'],
      ),
    )
    const material = poured
      ? k.paving('washed')
      : hard
        ? k.paving(finish as 'pavers' | 'aggregate')
        : finish === 'gravel'
          ? k.paving('river')
          : k.turf(finish as 'grass' | 'mulch')
    return k.add(g, sheet, material, 0, 0, 0)
  }
  lay(
    'land',
    dug.reduce((shape, l) => keyhole(shape, l.edge), outline),
    land,
    cover,
  )
  // Earth just under the front yard, so no daylight shows through the seams between its surfaces.
  if (front)
    lay('under', outline, (x, z) => Math.min(land(x, z), ...dug.map((l) => l.at(x, z))) - 1.2, 'mulch')
  // Loose cover lies a little above the soil it was spread on.
  const loose = 0.45
  for (const [n, bed] of beds.entries()) lay(`bed${n}`, loop(bed), (x, z) => land(x, z) + loose, 'mulch')
  for (const [n, l] of held.entries()) {
    const hard = l.floor === 'pavers' || l.floor === 'aggregate'
    const finish = l.floor === 'broken' ? 'gravel' : l.floor
    lay(`level${n}`, l.edge, (x, z) => l.at(x, z) + (hard ? 0.15 : loose), finish)
    if (l.floor === 'broken') {
      const slabs = k.geometry(`broken:${room.id}:${n}`, () =>
        brokenPaving(l.edge, (x, z) => l.at(x, z) + loose),
      )
      k.add(g, slabs, k.slab(), 0, 0, 0)
    }
    if (l.plants) {
      const area = l.edge.reduce((sum, p, j) => {
        const q = l.edge[(j + 1) % l.edge.length]
        return sum + p.x * q.z - q.x * p.z
      }, 0)
      shrubs(
        k,
        g,
        l.edge,
        (x, z) => l.at(x, z) + loose,
        Math.round(Math.abs(area) / 2 / l.plants),
        331 + n * 97,
      )
    }
    const cut = k.geometry(`cut:${room.id}:${n}`, () =>
      cutFace(
        l.edge,
        (x, z) => Math.max(land(x, z) - 0.1, l.at(x, z) + (hard ? 0.15 : loose) + 0.02),
        (x, z) => Math.min(land(x, z), l.at(x, z)),
        room,
        base,
        front && hard ? washed(0.8, 0.02) : undefined,
      ),
    )
    k.add(g, cut, front && hard ? k.paving('washed') : k.turf('mulch'), 0, 0, 0)
  }
  // Where a poured walk reaches the edge, the step down from it is the same exposed stone.
  const step = front && held.some((l) => l.floor === 'aggregate')
  const rim = k.geometry(`rim:${room.id}`, () =>
    cutFace(
      outline,
      (x, z) => groundLevel(room, x, z) - 0.05,
      (x, z) => groundLevel(room, x, z) - (cover === 'concrete' ? 20 : 12),
      room,
      base,
      cover === 'concrete' ? washed(0.6, -0.14) : step ? washed(1.15, -0.1) : undefined,
    ),
  )
  k.add(g, rim, cover === 'concrete' || step ? k.paving('washed') : k.turf('mulch'), 0, 0, 0)
  for (const [n, w] of walls.entries()) {
    if (w.block === 'timber') {
      timbers(k, g, `timber:${room.id}:${n}`, w)
      continue
    }
    const tall = Math.max(...w.line.map((p) => p[2])) - w.foot
    blockWall(k, g, `garden:${room.id}:${n}`, loop(w.line), {
      height: tall,
      depth: w.depth,
      top: (p) => capAt(w.line, p) - w.foot,
      steps: w.steps,
      ground: w.line[0].length > 3 ? (p) => capAt(w.line, p, 3) - w.foot : undefined,
      tint: tints[w.block] ?? gardenBlock,
      finish: finishes[w.block],
      bow: w.block === 'tumbled' ? 0.45 : w.block === 'round' ? 1.1 : 0,
      seed: 17 + n,
    }).position.y = w.foot
  }
  return g
}

// Painted boards on edge, two high. The ends are mitered where the line turns, so they read as one border.
function timbers(k: Kit, g: T.Object3D, key: string, w: { line: number[][]; depth: number; foot: number }) {
  const wood = new Lumber(41)
  const line = w.line.map(([x, z]) => new T.Vector2(x, z))
  const ways = line.slice(1).map((p, n) => p.clone().sub(line[n]).normalize())
  // Half the thickness of the boards, measured along the joint.
  const joints = line.map((_, n) => {
    const [a, b] = [ways[n - 1] ?? ways[n], ways[n] ?? ways[n - 1]].map((v) => new T.Vector2(-v.y, v.x))
    return a
      .clone()
      .add(b)
      .multiplyScalar(w.depth / 2 / (1 + a.dot(b)))
  })
  const corner = (at: T.Vector2, joint: T.Vector2, side: number, y: number): V3 => [
    at.x + joint.x * side,
    y,
    at.y + joint.y * side,
  ]
  for (let n = 0; n < ways.length; n++) {
    const parts = Math.max(1, Math.round(line[n].distanceTo(line[n + 1]) / 96))
    for (let part = 0; part < parts; part++) {
      const [t0, t1] = [part / parts, (part + 1) / parts]
      const ends = [t0, t1].map((t) => line[n].clone().lerp(line[n + 1], t))
      const square = new T.Vector2(-ways[n].y, ways[n].x).multiplyScalar(w.depth / 2)
      const cuts = [part ? square : joints[n], part < parts - 1 ? square : joints[n + 1]]
      const tops = [t0, t1].map((t) => w.line[n][2] + (w.line[n + 1][2] - w.line[n][2]) * t)
      for (const row of [0, 1]) {
        const at = (end: number, side: number, up: number) =>
          corner(
            ends[end],
            cuts[end],
            side,
            w.foot + ((tops[end] - w.foot) * (row + up)) / 2 - (up ? 0.07 : 0),
          )
        wood.solid(
          [
            at(0, -1, 0),
            at(1, -1, 0),
            at(1, 1, 0),
            at(0, 1, 0),
            at(0, -1, 1),
            at(1, -1, 1),
            at(1, 1, 1),
            at(0, 1, 1),
          ],
          [116, 58, 44],
          0.1,
        )
      }
    }
  }
  wood.mesh(k, g, key)
}

const woods: Record<'golden' | 'brown' | 'weathered' | 'dark', RGB[]> = {
  golden: [
    [186, 149, 84],
    [174, 139, 76],
    [194, 154, 92],
    [168, 139, 80],
    [184, 142, 82],
  ],
  brown: [
    [160, 118, 70],
    [148, 108, 62],
    [168, 122, 76],
    [142, 110, 70],
  ],
  weathered: [
    [128, 108, 84],
    [118, 100, 80],
    [136, 116, 92],
  ],
  // Stained boards at the side gate.
  dark: [
    [112, 68, 46],
    [98, 60, 42],
    [122, 76, 50],
  ],
}
const postWood: RGB = [116, 70, 46]
// Green and dark where rain splashes up from the ground.
const damp: Record<'golden' | 'brown' | 'weathered' | 'dark', RGB> = {
  golden: [124, 116, 58],
  brown: [98, 90, 48],
  weathered: [92, 86, 66],
  dark: [72, 50, 38],
}

// Upright boards under a flat cap, with a face board along the top and posts that stand a little proud.
// Drawn along the wall's own line: x runs along it and z points across it.
export function boardFence(k: Kit, g: T.Object3D, r: Room, w: Wall) {
  const { posts, level, kick, wood: type } = w.fence!
  const inward = w.side === 'N' || w.side === 'E' ? 1 : -1
  const wood = new Lumber(Math.round(r.x + r.z + w.from) + 700)
  const random = seeded(Math.round(r.x + w.from) + 900)
  const colors = woods[type]
  const soil = (off: number, inset: number) => {
    const p = wallPoint(r, w, off, inset)
    return floorHeight(r, p.z, p.x) - r.y
  }
  const open = (off: number) => w.openings.some((o) => off > o.off && off < o.off + o.w)
  posts.slice(1).forEach((b, n) => {
    const a = posts[n]
    const dx = b[0] - a[0],
      dz = inward * (b[1] - a[1])
    const run = Math.hypot(dx, dz)
    if (run < 0.5 || open((a[0] + b[0]) / 2)) return
    wood.place.makeRotationY(-Math.atan2(dz, dx)).setPosition(a[0], 0, inward * a[1])
    const top = (x: number) => (level ? a[2] : a[2] + ((b[2] - a[2]) * x) / run)
    const count = Math.max(1, Math.round(run / 5.55)),
      wide = run / count
    for (let j = 0; j < count; j++) {
      const t = (j + 0.5) / count
      const foot = soil(a[0] + dx * t, a[1] + (b[1] - a[1]) * t)
      const x0 = j * wide + 0.09,
        x1 = (j + 1) * wide - 0.09
      // A strip behind each joint, so it reads as a dark line and not as daylight.
      wood.board(x0 - 0.3, x0 + 0.1, -0.12, 0.12, [foot + (kick ?? 0)], [top(x0) - 2], [46, 36, 26], 0)
      wood.board(
        x0,
        x1,
        -0.4,
        0.4,
        [foot + (kick ?? -2)],
        [top(x0) - 1.6, top(x1) - 1.6],
        colors[Math.floor(random() * colors.length)],
        0.12,
        damp[type],
      )
    }
    for (const side of [-1, 1]) {
      const z = side * 0.86
      wood.board(
        0,
        run,
        z - 0.42,
        z + 0.42,
        [top(0) - 6.4, top(run) - 6.4],
        [top(0) - 1.6, top(run) - 1.6],
        colors[0],
        0.1,
      )
    }
    wood.board(
      -0.4,
      run + 0.4,
      -2.75,
      2.75,
      [top(0) - 1.6, top(run) - 1.6],
      [top(0), top(run)],
      colors[1],
      0.08,
    )
    if (kick)
      for (let y = 0; y < kick; y += 6.3)
        for (const side of [-1, 1]) {
          const z = side * 0.8
          wood.board(
            0,
            run,
            z - 0.7,
            z + 0.7,
            [soil(...ends(a)) + y - 1, soil(...ends(b)) + y - 1],
            [soil(...ends(a)) + Math.min(kick, y + 6), soil(...ends(b)) + Math.min(kick, y + 6)],
            [106, 76, 68],
            0.1,
          )
        }
  })
  wood.place.identity()
  posts.forEach((p, n) => {
    if (p[3]) return
    const beside = [posts[n - 1], p].filter((q) => q && level).map((q) => q[2])
    const top = Math.max(p[2], ...beside) + 3.4
    const z = inward * p[1]
    const foot = soil(...ends(p)) - 3
    wood.box(p[0], (top + foot) / 2, z, 3.6, top - foot, 3.6, postWood, 0.1)
    wood.cap(p[0], top, z, 4.7, postWood)
  })
  wood.mesh(k, g, `fence:${r.id}:${w.side}:${w.from}`)
}
const ends = (p: number[]): [number, number] => [p[0], p[1]]

// Level slats with narrow gaps between them, on posts that stand on the far side.
export function slatScreen(k: Kit, g: T.Object3D, r: Room, w: Wall, from: number, to: number) {
  const height = w.h ?? 80,
    out = w.side === 'N' || w.side === 'E' ? -1 : 1
  const soil = (at: number) => {
    const p = wallPoint(r, w, at)
    return r.ground ? floorHeight(r, p.z, p.x) - r.y : 0
  }
  // On open ground the lowest slat hangs clear of it, and only the posts reach down.
  const below = r.ground ? -7.5 - soil((from + to) / 2) : 8
  const wood = new Lumber(Math.round(from) + 60)
  const sections = Math.max(1, Math.ceil((to - from) / 72))
  const rows = Math.round((height + below) / 5.86),
    pitch = (height + below) / rows
  for (let n = 0; n < sections; n++) {
    const a = from + ((to - from) * n) / sections,
      b = from + ((to - from) * (n + 1)) / sections
    // Dark on the patio side, and bleached by the sun on the other.
    for (let j = 0; j < rows; j++)
      for (const [side, tone] of [
        [-out, [94, 85, 75]],
        [out, [176, 157, 126]],
      ] as const)
        wood.board(
          a + 0.08,
          b - 0.08,
          Math.min(0, side * 0.45),
          Math.max(0, side * 0.45),
          [j * pitch - below + 0.5],
          [(j + 1) * pitch - below],
          tone,
          0.14,
        )
  }
  for (let n = 0; n <= sections; n++) {
    const x = from + ((to - from) * n) / sections
    const foot = r.ground ? soil(x) - 6 : -below * 2
    wood.box(
      clamp(x, from + 1.75, to - 1.75),
      (height + 1 + foot) / 2,
      out * 2.25,
      3.5,
      height + 1 - foot,
      3.5,
      [124, 74, 50],
      0.1,
    )
    wood.cap(clamp(x, from + 1.75, to - 1.75), height + 1, out * 2.25, 4.4, [124, 74, 50])
  }
  wood.mesh(k, g, `screen:${r.id}:${from}`)
}

// Black aluminum rail with square balusters, from one point to another on a level deck.
export function railing(k: Kit, g: T.Object3D, a: Point, b: Point, height = 36) {
  const length = distance(a, b)
  const rail = new T.Group()
  rail.position.set(a.x, 0, a.z)
  rail.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
  g.add(rail)
  const sections = Math.max(1, Math.ceil(length / 100))
  const parts: [V3, V3][] = [
    [
      [length / 2, height - 0.7, 0],
      [length, 1.4, 2.4],
    ],
    [
      [length / 2, height - 2.7, 0],
      [length, 1.2, 1.3],
    ],
    [
      [length / 2, 3.6, 0],
      [length, 1.3, 1.3],
    ],
  ]
  // Balusters as far apart as the building code allows, evenly between the posts.
  const bay = length / sections,
    gaps = Math.ceil((bay - 1.78) / 4.8)
  for (let s = 0; s < sections; s++)
    for (let n = 1; n < gaps; n++)
      parts.push([
        [s * bay + 1.25 + ((bay - 2.5) * n) / gaps, height / 2, 0],
        [0.72, height - 6, 0.72],
      ])
  for (let n = 0; n <= sections; n++) {
    const x = clamp((length * n) / sections, 1.2, length - 1.2)
    parts.push([
      [x, height / 2 + 0.6, 0],
      [2.5, height + 1.2, 2.5],
    ])
    parts.push([
      [x, height + 1.5, 0],
      [3, 0.6, 3],
    ])
    parts.push([
      [x, 0.3, 0],
      [3.7, 0.6, 3.7],
    ])
  }
  const key = `railing:${length.toFixed(2)}:${height}`
  k.add(
    rail,
    gather(k, key, () => new T.BoxGeometry(), parts),
    'railBlack',
    0,
    0,
    0,
  )
}

const deckWood: RGB = [182, 142, 102],
  fascia: RGB = [192, 150, 114]
// Boards laid lengthwise and cut to the corners, with a face board hanging around the open sides.
export function deckBoards(k: Kit, group: T.Object3D, room: Room) {
  const outline = roomOutline(room)
  const wood = new Lumber(Math.round(room.x) + 400)
  wood.streaks = true
  const random = seeded(212)
  const across = (z: number) => {
    const cut = outline.flatMap((a, n) => {
      const b = outline[(n + 1) % outline.length]
      if (a.z === b.z) return a.z === z ? [a.x, b.x] : []
      const t = (z - a.z) / (b.z - a.z)
      return t >= 0 && t <= 1 ? [a.x + (b.x - a.x) * t] : []
    })
    return [Math.min(...cut), Math.max(...cut)]
  }
  const rows = Math.round(room.d / 5.75),
    pitch = room.d / rows
  for (let n = 0; n < rows; n++) {
    const z0 = room.z + n * pitch + 0.12,
      z1 = room.z + (n + 1) * pitch - 0.12
    const [a0, b0] = across(z0),
      [a1, b1] = across(z1)
    const joint = a0 + (b0 - a0) * (0.25 + random() * 0.5)
    for (const [l0, l1, r0, r1] of [
      [a0, a1, joint - 0.06, joint - 0.06],
      [joint + 0.06, joint + 0.06, b0, b1],
    ])
      wood.solid(
        [
          [l0, room.y - 1, z0],
          [r0, room.y - 1, z0],
          [r1, room.y - 1, z1],
          [l1, room.y - 1, z1],
          [l0, room.y, z0],
          [r0, room.y, z0],
          [r1, room.y, z1],
          [l1, room.y, z1],
        ],
        deckWood,
        0.1,
      )
  }
  outline.forEach((a, n) => {
    const b = outline[(n + 1) % outline.length]
    // The side against the house needs no face board.
    if (a.z === room.z && b.z === room.z) return
    wood.place.makeRotationY(-Math.atan2(b.z - a.z, b.x - a.x)).setPosition(a.x, room.y, a.z)
    const run = distance(a, b)
    wood.board(-0.5, run + 0.5, -1, 0, [-11.6], [-0.9], fascia, 0.05)
  })
  wood.mesh(k, group, `deck:${room.id}`)
  for (const c of cornerCuts(room)) {
    if (!c.rail) continue
    const rail = new T.Group()
    rail.position.y = room.y
    group.add(rail)
    railing(k, rail, c.a, c.b)
  }
}

// Lawn under the corners that are cut off the deck, which belong to no other space.
export function underCorners(k: Kit, scene: T.Object3D, deck: Room, lawn: Room) {
  for (const { corner, a, b } of cornerCuts(deck)) {
    const [west, north] = [corner.endsWith('W'), corner.startsWith('N')]
    const tip = { x: west ? deck.x : deck.x + deck.w, z: north ? deck.z : deck.z + deck.d }
    const out = (p: Point) => ({
      x: p.x - lawn.x + (west ? -0.5 : 0.5),
      z: p.z - lawn.z + (north ? -0.5 : 0.5),
    })
    const patch = k.geometry(`corner:${deck.id}:${corner}`, () =>
      drape(
        [a, tip, b].map(out),
        lawn,
        lawn.ground!.base,
        (x, z) => sample(lawn.ground!.base, x, z),
        covers.grass,
      ),
    )
    k.add(scene, patch, k.turf('grass'), lawn.x, lawn.y, lawn.z).userData.room = ''
  }
}

// Shade behind the block wall under the side of the deck, and small solar lamps on the wall beside the steps.
export function underDeck(k: Kit, scene: T.Object3D, deck: Room, patio: Room, steps?: Stair) {
  const tall = deck.y - patio.y
  k.box(scene, deck.x + 11, patio.y + tall / 2 - 1, deck.z + deck.d / 2, 1, tall - 2, deck.d, 'black')
  // Earth in front of that, for whoever looks in beside the stairs.
  k.box(scene, deck.x + 5.5, patio.y - 1.2, deck.z + deck.d / 2, 11, 1.5, deck.d, 'black')
  if (!steps) return
  const rise = (deck.y - patio.y - 12) / steps.count
  for (let n = 0; n < 4; n++) {
    const z = steps.z + 1 + n * (steps.run / 4),
      y = patio.y + (n + 1) * rise + 1.5
    k.box(scene, deck.x - 1.4, y, z, 1.2, 2.6, 2.8, 'black', 0.2)
    k.box(scene, deck.x - 2.1, y - 0.5, z, 0.3, 1.1, 2, 'platinum', 0.1)
  }
}

// Two boards to a tread, with a face board under each, to match the deck. The bottom step is wider than the
// rest and carries the foot of both rails.
export function deckTreads(k: Kit, group: T.Object3D, s: Stair, rise: number, step: number, start: number) {
  const wood = new Lumber(Math.round(s.x) + 440)
  wood.streaks = true
  for (let n = 0; n < s.count; n++) {
    const z = start + n * step,
      y = (n + 1) * rise,
      half = n ? s.w / 2 - 5 : s.w / 2
    wood.board(-half, half, z + 0.1, z + 1, [n * rise - (n ? 1 : 4)], [y - 1], fascia, 0.05)
    // The last riser meets the edge of the deck.
    if (n === s.count - 1) break
    for (const [a, b] of [
      [z - 0.9, z + step / 2 - 0.1],
      [z + step / 2 + 0.1, z + step],
    ])
      wood.board(-half, half, a, b, [y - 1], [y], deckWood, 0.08)
    for (const side of [-1, 1]) {
      const x = side * (half - 0.5)
      wood.board(x - 0.5, x + 0.5, z + 1, z + step + 1, [-4], [y - 1], fascia, 0.04)
    }
  }
  wood.mesh(k, group, `treads:${s.id}`)
  // Rails from a post on the bottom step to one at the edge of the deck.
  const near = start + step * 0.42,
    far = start + s.run - 1.6,
    high = s.count * rise
  const slope = (high - rise) / (far - near)
  const top = (z: number) => rise + 35 + (z - near) * slope
  const tilt = -Math.atan(slope),
    long = (far - near) / Math.cos(tilt)
  const parts: [V3, V3][] = []
  for (const [z, foot] of [
    [near, rise],
    [far, high],
  ]) {
    parts.push([
      [0, foot + 18.4, z],
      [2.5, 36.8, 2.5],
    ])
    parts.push([
      [0, foot + 37.1, z],
      [3, 0.6, 3],
    ])
    parts.push([
      [0, foot + 0.3, z],
      [3.7, 0.6, 3.7],
    ])
  }
  const count = Math.round((far - near) / 4.4)
  for (let n = 1; n < count; n++) {
    const z = near + ((far - near) * n) / count
    parts.push([
      [0, top(z) - 15.5, z],
      [0.72, 31, 0.72],
    ])
  }
  for (const side of [-1, 1]) {
    const rail = new T.Group()
    rail.position.x = side * (s.w / 2 - 2.6)
    group.add(rail)
    k.add(
      rail,
      gather(k, `stair-rail:${s.id}`, () => new T.BoxGeometry(), parts),
      'railBlack',
      0,
      0,
      0,
    )
    for (const [drop, tall, deep] of [
      [0, 1.4, 2.4],
      [2, 1.2, 1.3],
      [31, 1.3, 1.3],
    ])
      k.box(
        rail,
        0,
        top((near + far) / 2) - drop,
        (near + far) / 2,
        deep,
        tall,
        long,
        'railBlack',
        0.12,
      ).rotation.x = tilt
  }
}

// Garden steps of the same block as the walls: each tread is a course with a cap that laps over the one below,
// and the last course is the edge of the lawn.
export function blockSteps(k: Kit, group: T.Object3D, s: Stair, rise: number, step: number, start: number) {
  for (let n = 0; n < s.count; n++) {
    const last = n === s.count - 1
    const deep = last ? 9 : step + 0.6
    // The last one stands just in front of the soil it holds back.
    const z = start + step * n + deep / 2 - (last ? 0.8 : 0)
    blockWall(
      k,
      group,
      `steps:${s.id}:${n}`,
      [
        { x: s.w / 2, z },
        { x: -s.w / 2, z },
      ],
      {
        height: (n + 1) * rise + (last ? 0.6 : 0),
        depth: deep,
        tint: [0.37, 0.355, 0.3],
        finish: 'tumbled',
        seed: 41 + n,
      },
    )
  }
}

// Blades of grass along the edges of the lawn and scattered over it. A tuft asks for room to lean before it grows.
export function blades(k: Kit, g: T.Object3D, room: Room, clear: (p: Point, reach: number) => boolean) {
  const { beds, levels, walls } = room.ground!
  const loop = (edge: readonly (readonly number[])[]) => edge.map(([x, z]) => ({ x, z }))
  const bare = [...beds, ...levels.filter((l) => l.floor !== 'grass').map((l) => l.edge)].map(loop)
  const outline = roomOutline(room).map((p) => ({ x: p.x - room.x, z: p.z - room.z }))
  const random = seeded(Math.round(room.x + room.z) + 5000)
  const spots: [number, number, number][] = []
  // Nothing grows on top of a wall or an edging.
  const onWall = (p: Point) =>
    walls.some(({ line, depth }) =>
      line.some(([ax, az], n) => {
        const [bx, bz] = line[n + 1] ?? [ax, az]
        const t = clamp(
          ((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1),
          0,
          1,
        )
        return Math.hypot(p.x - ax - (bx - ax) * t, p.z - az - (bz - az) * t) < depth / 2 + 1.6
      }),
    )
  const add = (x: number, z: number, size: number) => {
    const p = { x, z }
    if (
      nearShape(outline, p, 0) &&
      !onWall(p) &&
      !bare.some((b) => nearShape(b, p, 0)) &&
      clear({ x: x + room.x, z: z + room.z }, size * 4.4)
    )
      spots.push([x, z, size])
  }
  const dense = (k.tabletWalk ? 0.4 : 1) * (room.level === 'front' ? 0.6 : 1)
  const along = (line: Point[], each: number, spread: number, size: number) => {
    for (let n = 1; n < line.length; n++) {
      const [a, b] = [line[n - 1], line[n]]
      const count = Math.ceil((distance(a, b) / each) * dense)
      for (let j = 0; j < count; j++) {
        const t = random()
        add(
          a.x + (b.x - a.x) * t + (random() - 0.5) * spread,
          a.z + (b.z - a.z) * t + (random() - 0.5) * spread,
          size * (0.7 + random() * 0.7),
        )
      }
    }
  }
  for (const b of bare) along([...b, b[0]], 1.5, 3.6, 1.2)
  for (const w of walls) along(loop(w.line), 1.6, 17, 1.35)
  const { x, z, w, d } = frame(outline)
  const count = Math.round(((w * d) / 30) * dense)
  for (let n = 0; n < count; n++) add(x + random() * w, z + random() * d, 0.62 + random() * 0.5)
  if (!spots.length) return
  const tuft = k.geometry('grass-tuft', () => {
    const position: number[] = [],
      normal: number[] = []
    const rng = seeded(88)
    for (let n = 0; n < 15; n++) {
      const a = n * 2.4 + rng(),
        r = 3.1 * Math.sqrt(rng())
      const bx = Math.cos(a) * r,
        bz = Math.sin(a) * r
      const lean = 0.3 + rng() * 1,
        tall = 0.9 + rng() * 1.1
      position.push(
        bx - Math.sin(a) * 0.11,
        -0.1,
        bz + Math.cos(a) * 0.11,
        bx + Math.sin(a) * 0.11,
        -0.1,
        bz - Math.cos(a) * 0.11,
        bx + Math.cos(a) * lean,
        tall,
        bz + Math.sin(a) * lean,
      )
      for (let j = 0; j < 3; j++) normal.push(0, 1, 0)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
    return geo
  })
  const mesh = new T.InstancedMesh(tuft, k.sward(), spots.length)
  const part = new T.Object3D(),
    tint = new T.Color()
  for (const [n, [px, pz, size]] of spots.entries()) {
    part.position.set(px, groundLevel(room, px, pz), pz)
    part.rotation.y = random() * 6.28
    part.scale.setScalar(size)
    part.updateMatrix()
    mesh.setMatrixAt(n, part.matrix)
    const light = 0.92 + random() * 0.34 + 0.12 * drift(px + room.x, pz + room.z)
    mesh.setColorAt(n, tint.setRGB(light * (0.95 + random() * 0.16), light, light * 0.92))
  }
  mesh.receiveShadow = true
  k.instances.add(mesh)
  g.add(mesh)
}
