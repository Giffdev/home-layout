import {
  feet,
  isCloset,
  outside,
  snap,
  type Field,
  type Item,
  type Opening,
  type Point,
  type Project,
  type Rect,
  type Room,
  type Scope,
  type Stair,
  type Wall,
} from './model.ts'
import { rampWalk, shedWalk, type WalkShape } from './shedPlan.ts'

export const rad = (degrees: number) => (degrees * Math.PI) / 180
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export const center = (r: Rect) => ({ x: r.x + r.w / 2, z: r.z + r.d / 2 })

// Offset perpendicular to the bend so the path doesn't narrow halfway along it.
export function gardenPath(w: number, d: number) {
  const at = (t: number, offset: number) => {
    const slope = 6 * t * (1 - t) * w * 0.822
    const length = Math.hypot(slope, d)
    return {
      x: (0.5 - t * t * (3 - 2 * t)) * w * 0.822 + (offset * d) / length,
      z: (t - 0.5) * d + (offset * slope) / length,
    }
  }
  const edge = Array.from({ length: 31 }, (_, n) => n / 30)
  const border = [...edge.map((t) => at(t, -w * 0.089)), ...edge.reverse().map((t) => at(t, w * 0.089))]
  const stones = Array.from({ length: 8 }, (_, n) => {
    const a = n * 0.096 + 0.008,
      b = a + 0.081,
      side = w * 0.061
    return [at(a, -side), at(b, -side), at(b, side), at(a, side)]
  })
  return { border, stones }
}

// Local plan coordinates for the continuous curve and its return toward the fence.
export function retainingEdge(w: number, d: number) {
  return [
    [0.5, -0.46],
    [0.16, -0.46],
    [-0.034, -0.414],
    [-0.155, -0.273],
    [-0.22, -0.06],
    [-0.276, 0.168],
    [-0.392, 0.327],
    [-0.45, 0.41],
    [-0.35, 0.46],
    [0.5, 0.46],
  ].map(([x, z]) => ({ x: x * w, z: z * d }))
}
// A terrace is one shape: its block wall follows the front edge and its soil fills back to the rear.
export function terraceEdge(i: Pick<Item, 'w' | 'd' | 'path'>) {
  const path = i.path ?? [
    [-0.5, 0],
    [-0.2, -0.36],
    [0.2, -0.36],
    [0.5, 0],
  ]
  return path.map(([x, z]) => ({ x: x * i.w, z: z * i.d }))
}
export function terraceOutline(i: Pick<Item, 'w' | 'd' | 'path'>) {
  return [...terraceEdge(i), { x: i.w / 2, z: i.d / 2 }, { x: -i.w / 2, z: i.d / 2 }]
}
export function cutout(r: Rect & Pick<Room, 'notch'>): Rect | undefined {
  if (!r.notch) return
  const w = Math.min(r.w, r.notch.w),
    d = Math.min(r.d, r.notch.d)
  return {
    x: r.notch.corner.endsWith('W') ? r.x : r.x + r.w - w,
    z: r.notch.corner.startsWith('S') ? r.z + r.d - d : r.z,
    w,
    d,
  }
}
export function inside(r: Rect & Pick<Room, 'notch' | 'chamfers'>, p: Point, margin = 0): boolean {
  if (p.x < r.x + margin || p.x > r.x + r.w - margin || p.z < r.z + margin || p.z > r.z + r.d - margin)
    return false
  for (const { corner, w, d } of r.chamfers ?? []) {
    const c = cornerPoint(r, corner)
    const across = corner.endsWith('W') ? p.x - c.x : c.x - p.x,
      along = corner.startsWith('N') ? p.z - c.z : c.z - p.z
    if ((1 - across / w - along / d) * w * d > -margin * Math.hypot(w, d)) return false
  }
  const gap = cutout(r)
  return !gap || !inside(gap, p, 0.00001 - margin)
}
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

// Height read between the points of a grid. Past its edges the last height carries on.
export function sample(f: Field, x: number, z: number) {
  const rows = f.heights.length / f.cols
  const u = clamp((x - f.x) / f.step, 0, f.cols - 1),
    v = clamp((z - f.z) / f.step, 0, rows - 1)
  const a = Math.min(Math.floor(u), f.cols - 2),
    b = Math.min(Math.floor(v), rows - 2)
  const at = (c: number, r: number) => f.heights[r * f.cols + c]
  const near = at(a, b) + (at(a + 1, b) - at(a, b)) * (u - a),
    far = at(a, b + 1) + (at(a + 1, b + 1) - at(a, b + 1)) * (u - a)
  return near + (far - near) * (v - b)
}
// Uneven ground at a point in the room's own coordinates, in inches above its level.
export function groundLevel(r: Pick<Room, 'ground'>, x: number, z: number) {
  const { base, levels } = r.ground!
  const held = levels.filter((l) => nearShape(l.edge.map(corner), { x, z }, 0)).at(-1)
  return sample(held?.field ?? base, x, z)
}
const corner = ([x, z]: readonly number[]): Point => ({ x, z })

// The stretches of a board fence between its posts, and the cut corners of a deck: lines that no wall of the
// room's own rectangle stands on.
export function fenceRuns(r: Room, w: Wall) {
  const { posts } = w.fence!
  return posts.slice(1).map((b, n) => {
    const a = posts[n]
    return { a: wallPoint(r, w, a[0], a[1]), b: wallPoint(r, w, b[0], b[1]), from: a, to: b }
  })
}
// A corner that is already notched is cut where its long side meets the notch.
function cornerPoint(r: Rect & Pick<Room, 'notch'>, corner: 'NW' | 'NE' | 'SE' | 'SW') {
  const gap = r.notch?.corner === corner ? r.notch.d : 0
  return {
    x: corner.endsWith('W') ? r.x : r.x + r.w,
    z: corner.startsWith('N') ? r.z + gap : r.z + r.d - gap,
  }
}
export function cornerCuts(r: Room) {
  return (r.chamfers ?? []).map((c) => {
    const { x, z } = cornerPoint(r, c.corner)
    const across = { x: x + (c.corner.endsWith('W') ? c.w : -c.w), z },
      along = { x, z: z + (c.corner.startsWith('N') ? c.d : -c.d) }
    // In order around the room, clockwise from the north-west on the plan.
    const [a, b] = c.corner === 'NW' || c.corner === 'SE' ? [along, across] : [across, along]
    return { ...c, a, b }
  })
}
// Drywall, studs, sheathing and siding.
export const outerWall = 5.5
export const alongX = (wall: Wall) => wall.side === 'N' || wall.side === 'S'
export const wallLength = (room: Room, wall: Wall) => (alongX(wall) ? room.w : room.d)
export function wallPoint(r: Room, w: Wall, off: number, inward = 0): Point {
  inward += w.inset ?? 0
  if (alongX(w)) return { x: r.x + off, z: w.side === 'N' ? r.z + inward : r.z + r.d - inward }
  return { x: w.side === 'W' ? r.x + inward : r.x + r.w - inward, z: r.z + off }
}

// The opposite paint face borrows the same opening; only one side owns the door and its swing.
export function wallFaces(doc: Project, room: Room, shown: Room[]): Wall[] {
  const faces = [...room.walls]
  for (const owner of doc.rooms)
    for (const w of owner.walls) {
      if (w.backRoom !== room.id) continue
      const side = ({ N: 'S', S: 'N', W: 'E', E: 'W' } as const)[w.side]
      // A recessed closet opens only into its own room. The hall backs onto
      // the full-height partition behind it, not the inset sliding door.
      const closets = w.openings.length > 0 && w.openings.every(isCloset)
      const backing = (closets ? (w.inset ?? 0) : 0) + (w.thick ?? 0)
      const origin = wallPoint(owner, w, 0, -backing)
      const offset = alongX(w) ? origin.x - room.x : origin.z - room.z
      const inset = {
        N: origin.z - room.z,
        S: room.z + room.d - origin.z,
        W: origin.x - room.x,
        E: room.x + room.w - origin.x,
      }[side]
      const from = Math.max(0, w.from + offset)
      const to = Math.min(wallLength(room, w), (w.to ?? wallLength(owner, w)) + offset)
      if (to <= from) continue
      const both = shown.includes(owner)
      faces.push({
        side,
        from,
        to,
        inset,
        style: 'solid',
        backRoom: owner.id,
        openings: (closets ? [] : w.openings)
          .filter((o) => o.off + offset >= from && o.off + offset + o.w <= to)
          .map((o) => ({
            ...o,
            off: o.off + offset,
            sill: o.sill + owner.y - room.y,
            kind: both ? 'open' : o.kind,
            acoustic: false,
            outward: !o.outward,
          })),
      })
    }
  return faces
}

// Solid parts inside a room's outline. A half wall is no obstacle to what stands on it.
function returns(r: Room, above = 0) {
  const low = (r.posts ?? []).filter((p) => p.h === undefined || p.h > above)
  const posts = low.map((p) => ({ x: r.x + p.x, z: r.z + p.z, w: p.w, d: p.d }))
  return posts.concat(
    r.walls.flatMap((w) => {
      if (!w.inset) return []
      const a = wallPoint(r, w, w.from, -w.inset)
      const b = wallPoint(r, w, w.to ?? wallLength(r, w))
      return [
        { x: Math.min(a.x, b.x), z: Math.min(a.z, b.z), w: Math.abs(a.x - b.x), d: Math.abs(a.z - b.z) },
      ]
    }),
  )
}

// Open air inside the edges of a room, where one of its outside walls stands in from them.
export const openStrips = (r: Room): Rect[] =>
  r.walls
    .filter((w) => w.open && w.inset)
    .map((w) =>
      bounds(
        [wallPoint(r, w, w.from, -w.inset!), wallPoint(r, w, w.to ?? wallLength(r, w))].map((p) => ({
          ...p,
          w: 0,
          d: 0,
        })),
      ),
    )

export function openingOutline(r: Room, w: Wall, o: Opening) {
  return [
    wallPoint(r, w, o.off),
    wallPoint(r, w, o.off, -o.recess),
    wallPoint(r, w, o.off + o.w, -o.recess),
    wallPoint(r, w, o.off + o.w),
  ]
}

// Left and right are from the garage, facing into the opening. Only the clear
// aisle is walkable; the board shelves do not add usable furniture space.
export function storageBay(r: Room, w: Wall, o: Opening) {
  if (!o.bay) return
  const leftAtEnd = w.side === 'S' || w.side === 'W'
  const from = o.off - (leftAtEnd ? o.bay.right : o.bay.left)
  const to = o.off + o.w + (leftAtEnd ? o.bay.left : o.bay.right)
  const board = Math.min(8, (to - from) * 0.18, o.recess * 0.22)
  const corners = (inset: number) => [
    wallPoint(r, w, from + inset),
    wallPoint(r, w, from + inset, inset - o.recess),
    wallPoint(r, w, to - inset, inset - o.recess),
    wallPoint(r, w, to - inset),
  ]
  const [a, , b] = corners(board + 5)
  const clear = {
    x: Math.min(a.x, b.x),
    z: Math.min(a.z, b.z),
    w: Math.max(0, alongX(w) ? to - from - 2 * (board + 5) : o.recess - board - 5),
    d: Math.max(0, alongX(w) ? o.recess - board - 5 : to - from - 2 * (board + 5)),
  }
  const fronts = [
    [from + board, o.off],
    [o.off + o.w, to - board],
  ].filter(([u, v]) => v - u > 2)
  return { from, to, board, outline: corners(0), aisle: corners(board), clear, fronts, stair: o.bay.stair }
}

export const treads = (s: Pick<Stair, 'count' | 'flush'>) => (s.flush ? Math.max(1, s.count - 1) : s.count)

// Reserve one riser for the stepped treads plus an estimated 2.5 in for the lining.
export const stairUnderside = (s: Stair, p: Point, low: number, high: number) => {
  const rise = (high - (s.drop ?? 0) - low) / s.count
  return (s.flush ? stairHeight(s, p, low, high - rise) : stairHeight(s, p, low, high) - rise) - 2.5
}

// How high the storage under a flight is at a point along its wall, above the floor of its room. It is boarded below
// the lowest corners of the steps, so none of them come through.
export function bayHeight(doc: Project, r: Room, w: Wall, o: Opening, offset: number) {
  const stair = doc.stairs.find((s) => s.id === o.bay!.stair)!
  const [low, high] = [stair.low, stair.high].map((id) => doc.rooms.find((a) => a.id === id)!.y)
  return Math.min(r.h, stairUnderside(stair, wallPoint(r, w, offset), low, high) - r.y - 6.2)
}

export function sliderParts(w: Wall, o: Opening) {
  // Looking out at the rear or left wall, the viewer's right is the decreasing plan axis.
  const direction = o.slideRight && (w.side === 'S' || w.side === 'W') ? -1 : 1
  const half = o.w / 2
  const fixed = o.off + (direction > 0 ? half : 0)
  const moving = o.off + (direction > 0 ? 0 : half)
  const handle = moving + (direction > 0 ? 0 : half) + direction * 1.7
  return { half, fixed, moving, handle, travel: direction * half }
}

// Include storage and window recesses in the camera frame, not in usable floor space.
export function roomFrame(r: Room) {
  const points = r.walls.flatMap((w) => w.openings.flatMap((o) => openingOutline(r, w, o)))
  return bounds([r, ...points.map((p) => ({ ...p, w: 0, d: 0 }))])
}

export function doorArc(r: Room, w: Wall, o: Opening) {
  const side = o.hingeEnd ? -1 : 1
  const hinge = o.off + (o.hingeEnd ? o.w : 0)
  const points = [wallPoint(r, w, hinge)]
  for (let i = 0; i <= 18; i++) {
    const a = rad(i * 5)
    points.push(wallPoint(r, w, hinge + o.w * side * Math.cos(a), o.w * Math.sin(a) * (o.outward ? -1 : 1)))
  }
  return points
}

export function spans(r: Room, w: Wall) {
  const end = Math.min(w.to ?? Infinity, wallLength(r, w)),
    top = w.h ?? r.h
  const parts: { from: number; to: number; under: number; top: number }[] = []
  let at = w.from
  for (const o of w.openings.slice().sort((a, b) => a.off - b.off)) {
    const left = Math.max(at, o.off),
      right = Math.min(end, o.off + o.w)
    if (left >= right) continue
    if (at < left) parts.push({ from: at, to: left, under: 0, top })
    if (o.sill > 0) parts.push({ from: left, to: right, under: 0, top: Math.min(top, o.sill) })
    if (o.sill + o.h < top) parts.push({ from: left, to: right, under: o.sill + o.h, top })
    at = right
  }
  if (at < end) parts.push({ from: at, to: end, under: 0, top })
  return parts
}

export const horizontal = (s: Stair) => s.up === 'W' || s.up === 'E'
export const landingDepth = (s: Stair) => (s.door ? (s.landing ?? 0) : 0)
export const flightBox = (s: Stair): Rect => ({
  x: s.x,
  z: s.z,
  w: horizontal(s) ? s.run + landingDepth(s) : s.w,
  d: horizontal(s) ? s.w : s.run + landingDepth(s),
})
// A landing that is wider than its flight.
export function porchBox(s: Stair): Rect | undefined {
  if (!s.porch || !s.landing || s.up !== 'S') return
  const { left, right, step = 0 } = s.porch
  return { x: s.x - left, z: s.z + s.run + step, w: s.w + left + right, d: s.landing - step }
}
export const backwards = (s: Stair) => s.up === 'N' || s.up === 'W'

// Underside of the level header where a flight passes through an opening, if its wall has one.
export function stairHeader(doc: Project, s: Stair) {
  if (!horizontal(s)) return
  const b = flightBox(s)
  for (const id of [s.low, s.high]) {
    const r = doc.rooms.find((room) => room.id === id)!
    for (const w of r.walls) {
      if (alongX(w)) continue
      const { x } = wallPoint(r, w, 0)
      if (Math.min(Math.abs(b.x - x), Math.abs(b.x + b.w - x)) > 1) continue
      const o = w.openings.find(
        (gap) =>
          gap.kind === 'open' && r.z + gap.off <= b.z + 0.1 && r.z + gap.off + gap.w >= b.z + b.d - 0.1,
      )
      if (o) return r.y + o.sill + o.h
    }
  }
}

// Plan footprint of the half wall beside an ascending flight's first step.
export function footWall(s: Stair): Rect | undefined {
  if (!s.footWall || s.up !== 'E' || s.guard === 'none' || s.guard === 'both') return
  const { reach, w } = s.footWall
  return {
    x: s.x - reach,
    z: s.guard === 'right' ? s.z + s.w : s.z - w,
    w: (s.inset ?? s.run) + reach,
    d: w,
  }
}

// Where a flight leaves its lower room an inch or less off the line of a wall, that wall runs on beside it: from the
// end of the room to the top step, in one plane.
export function wallBeside(doc: Project, s: Stair) {
  const low = doc.rooms.find((r) => r.id === s.low)!
  const from = low.x + low.w,
    to = s.x + s.run
  return !outside(low) && s.up === 'E' && s.z >= low.z && s.z - low.z < 2 && s.x < from && to > from
    ? { line: low.z, from, to }
    : undefined
}

// The space over the foot of a flight that comes down between two floors. It rises past the ceiling of the room it
// ends in, and the floor above is built around it.
export function stairShaft(s: Stair, low: Room): Rect | undefined {
  if (s.inset === undefined || s.up !== 'E' || !s.flush) return
  return { x: s.x, z: low.z, w: low.x + low.w - s.x, d: s.z + s.w + 0.25 - low.z }
}
function alongFlight(s: Stair, p: Point) {
  const offset = horizontal(s) ? p.x - s.x : p.z - s.z
  return backwards(s) ? s.run + landingDepth(s) - offset : offset
}
export function stairHeight(s: Stair, p: Point, low: number, high: number) {
  return low + (high - (s.drop ?? 0) - low) * clamp(alongFlight(s, p) / s.run, 0, 1)
}

export function stairPath(s: Stair, beyond = 0) {
  const direction = backwards(s) ? -1 : 1
  const dx = horizontal(s) ? direction : 0,
    dz = horizontal(s) ? 0 : direction
  const middle = center(flightBox(s)),
    half = (s.run + landingDepth(s)) / 2 + beyond
  const first = { x: middle.x - dx * half, z: middle.z - dz * half }
  if (!s.turn) return [first, { x: middle.x + dx * half, z: middle.z + dz * half }]
  const pivot = { x: middle.x + (dx * s.run) / 2, z: middle.z + (dz * s.run) / 2 }
  const exit = (s.w / 2 + beyond) * (s.turn === 'right' ? 1 : -1)
  return [first, pivot, { x: pivot.x - dz * exit, z: pivot.z + dx * exit }]
}

export function bounds(rects: Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x)),
    z = Math.min(...rects.map((r) => r.z))
  return {
    x,
    z,
    w: Math.max(...rects.map((r) => r.x + r.w)) - x,
    d: Math.max(...rects.map((r) => r.z + r.d)) - z,
  }
}
export function visible(doc: Project, scope: Scope) {
  const rooms = doc.rooms.filter((r) => scope === 'all' || r.level === scope)
  const stairs = doc.stairs.filter((s) => rooms.some((r) => r.id === s.low || r.id === s.high))
  return { rooms, stairs, box: bounds([...rooms.map(roomFrame), ...stairs.map(flightBox)]) }
}
export function roomOutline(r: Room, level = false): Point[] {
  const { x, z, w, d } = r,
    c = Math.min(r.round, w, d)
  if (r.chamfers) {
    // Each cut takes the place of the corner it removes.
    const cuts = cornerCuts(r)
    return roomOutline({ ...r, chamfers: undefined }, level).flatMap((p) => {
      const cut = cuts.find((c) => distance(cornerPoint(r, c.corner), p) < 0.01)
      return cut ? [cut.a, cut.b] : [p]
    })
  }
  const points = [
    { x, z },
    { x: x + w, z },
    { x: x + w, z: z + d },
  ]
  const gap = cutout(r)
  if (gap && r.notch?.corner === 'NW') {
    points[0] = { x: x + gap.w, z }
    const low = level ? bankArea(r) : undefined
    if (low)
      return [
        ...points,
        { x, z: z + d },
        { x, z: low.z + low.d },
        { x: x + low.w, z: low.z + low.d },
        { x: x + low.w, z: low.z },
        { x: x + gap.w, z: low.z },
      ]
    return [...points, { x, z: z + d }, { x, z: z + gap.d }, { x: x + gap.w, z: z + gap.d }]
  }
  if (gap && r.notch?.corner === 'NE')
    return [
      points[0],
      { x: gap.x, z },
      { x: gap.x, z: z + gap.d },
      { x: x + w, z: z + gap.d },
      points[2],
      { x, z: z + d },
    ]
  if (gap && r.notch?.corner === 'SW')
    return [...points, { x: x + gap.w, z: z + d }, { x: x + gap.w, z: gap.z }, { x, z: gap.z }]
  if (gap) {
    points[2] = { x: x + w, z: gap.z }
    return [...points, { x: gap.x, z: gap.z }, { x: gap.x, z: z + d }, { x, z: z + d }]
  }
  if (!c) return [...points, { x, z: z + d }]
  for (let a = 90; a <= 180; a += 5)
    points.push({ x: x + c + c * Math.cos(rad(a)), z: z + d - c + c * Math.sin(rad(a)) })
  return points
}

export function perimeter(i: Item, expand = 0): Point[] {
  const a = rad(i.r),
    w = i.w / 2 + expand,
    d = i.d / 2 + expand
  return [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ].map(([x, z]) => ({
    x: i.x + x * Math.cos(a) - z * Math.sin(a),
    z: i.z + z * Math.cos(a) + x * Math.sin(a),
  }))
}

// Projection tests keep rotated items and the swept area of a door independent of the visual mesh.
export function overlap(a: Point[], b: Point[]) {
  for (const polygon of [a, b]) {
    for (let j = 0; j < polygon.length; j++) {
      const p = polygon[j],
        q = polygon[(j + 1) % polygon.length]
      const axis = (v: Point) => v.x * (p.z - q.z) + v.z * (q.x - p.x)
      const aa = a.map(axis),
        bb = b.map(axis)
      if (Math.max(...aa) <= Math.min(...bb) + 1e-6 || Math.max(...bb) <= Math.min(...aa) + 1e-6) return false
    }
  }
  return true
}
export function gaps(i: Item, r: Room) {
  const points = perimeter(i)
  return {
    left: snap(Math.min(...points.map((p) => p.x))),
    right: snap(r.w - Math.max(...points.map((p) => p.x))),
    front: snap(Math.min(...points.map((p) => p.z))),
    rear: snap(r.d - Math.max(...points.map((p) => p.z))),
  }
}
// Which way a dropped wall faces, the line it stands on, and the lower edge of any deeper one above it.
export function soffitFace(r: Room, s: Rect & { h: number }) {
  const side = s.x + s.w / 2 < r.w / 2 ? 1 : -1
  const line = r.x + s.x + (side > 0 ? s.w : 0)
  const above = (r.soffits ?? []).filter(
    (o) =>
      o.h > s.h &&
      o.x < line - r.x + side &&
      o.x + o.w > line - r.x + side &&
      o.z <= s.z &&
      o.z + o.d >= s.z + s.d,
  )
  return { side, line, top: above.length ? r.y + Math.min(...above.map((o) => o.h)) : undefined }
}
export const surface = (i: Item) =>
  [
    'rug',
    'doormat',
    'bedPlant',
    'flowers',
    'path',
    'gravel',
    'circle',
    'tilePad',
    'terrace',
    'stringLights',
    'tiles',
    'outlet',
    'register',
    'footstool',
    'flagstone',
    'ramp',
    'floodlight',
    'lineCover',
  ].includes(i.kind)

const hangs = (i: Item, tree: Item) =>
  tree.kind === 'tree' && (i.kind === 'hammock' || i.kind === 'birdFeeder')

function part(item: Item, x: number, z: number, w: number, d: number) {
  const angle = rad(item.r)
  return perimeter({
    ...item,
    x: item.x + x * Math.cos(angle) - z * Math.sin(angle),
    z: item.z + x * Math.sin(angle) + z * Math.cos(angle),
    w,
    d,
  })
}

// A desktop monitor is a thin panel over a narrower foot, so its neighbours can stand close to it.
function solids(i: Item) {
  if (i.kind !== 'monitor' && i.kind !== 'raptor') return [perimeter(i)]
  return [part(i, 0, 0, i.w * 0.47, i.d), part(i, 0, i.d * 0.04, i.w, 1.8)]
}

// Where the legs of a table stand from its middle, and their thickness. The teak one stands on its corners.
export const tableLegs = ({ w, d, finish }: Item) =>
  finish === 'teak'
    ? { x: w / 2 - 1.875, z: d / 2 - 2.125, size: 2.75 }
    : { x: w * 0.405, z: d * 0.405, size: 2.8 }

// A tucked seat can pass beneath the top, but not through its legs or the chair back.
function chairFits(seat: Item, table: Item) {
  if (seat.kind !== 'seat' || table.kind !== 'table' || seat.y + seat.h * 0.56 > table.y + table.h * 0.926)
    return false
  if (overlap(part(seat, 0, -seat.d * 0.39, seat.w, seat.d * 0.22), perimeter(table))) return false
  const legs = tableLegs(table)
  for (const x of [-legs.x, legs.x])
    for (const z of [-legs.z, legs.z])
      if (overlap(perimeter(seat), part(table, x, z, legs.size, legs.size))) return false
  return true
}

export const islandDepth = (depth: number) => Math.min(24, depth * 0.78)

function underOverhang(stool: Item, r: Room, items: Item[], rooms: Room[]) {
  if (stool.kind !== 'stool' || !stool.under) return false
  const island = items.find((i) => i.kind === 'island' && i.id === stool.under)
  const kitchen = rooms.find((other) => other.id === island?.room)
  if (
    !island ||
    !kitchen ||
    r.level !== kitchen.level ||
    r.y !== kitchen.y ||
    stool.y + stool.h * 0.8 > island.y + island.h * 0.94
  )
    return false
  const outer = perimeter(stool)
    .map((p) => ({ x: p.x + r.x, z: p.z + r.z }))
    .filter((p) => !inside(r, p))
  const angle = rad(-island.r)
  return (
    outer.length > 0 &&
    outer.every((p) => {
      const dx = p.x - kitchen.x - island.x,
        dz = p.z - kitchen.z - island.z
      const depth = dx * Math.sin(angle) + dz * Math.cos(angle)
      return (
        inside(kitchen, p) &&
        Math.abs(dx * Math.cos(angle) - dz * Math.sin(angle)) <= island.w / 2 &&
        depth >= -island.d / 2 &&
        depth <= island.d * 0.46 - islandDepth(island.d) - 0.56
      )
    }) &&
    !overlap(
      part(stool, 0, -stool.d * 0.41, stool.w, stool.d * 0.16),
      perimeter({ ...island, x: island.x + kitchen.x - r.x, z: island.z + kitchen.z - r.z }),
    )
  )
}

// Art, tile and an overhanging worktop can carry on past an open plan edge into the next room.
// Pictures also carry on down the wall beside an enclosed flight.
function spansOpenPlan(item: Item, r: Room, rooms: Room[], stairs: Stair[]) {
  if (!['wallArt', 'tiles', 'island'].includes(item.kind)) return false
  const beside = item.kind === 'wallArt' ? stairs.filter((s) => s.enclosed && s.high === r.id) : []
  return perimeter(item)
    .map((p) => ({ x: p.x + r.x, z: p.z + r.z }))
    .every(
      (p) =>
        rooms.some((other) => other.level === r.level && inside(other, p, -0.01)) ||
        beside.some((s) => inside(flightBox(s), p, -0.01)),
    )
}

// Instruments on one stand hang back to back, with their bodies between its legs.
function sharedStand(a: Item, b: Item, items: Item[]) {
  const stand = (i: Item) => (i.kind === 'guitarStand' ? i.id : i.inside)
  const id = stand(a)
  return !!id && id === stand(b) && items.some((i) => i.id === id && i.kind === 'guitarStand')
}

// Things standing on the ledge of a recess built into a wall.
function inNiche(item: Item, r: Room) {
  return r.walls.some((w) =>
    w.openings.some((o) => {
      if (o.kind !== 'niche' || item.y < o.sill || item.y + item.h > o.sill + o.h) return false
      const box = bounds(openingOutline(r, w, o).map((p) => ({ ...p, w: 0, d: 0 })))
      return perimeter(item).every((p) => inside(box, { x: p.x + r.x, z: p.z + r.z }, -0.01))
    }),
  )
}

export function itemIssues(item: Item, r: Room, items: Item[], stairs: Stair[] = [], rooms: Room[] = []) {
  const errors: string[] = []
  const min = Math.min(...Object.values(gaps(item, r)))
  if (min < 0) {
    if (!underOverhang(item, r, items, rooms) && !spansOpenPlan(item, r, rooms, stairs) && !inNiche(item, r))
      errors.push(`Beyond the room by ${feet(-min)}`)
  } else if (min < item.gap) errors.push(`Only ${feet(min)} to the room edge`)
  if (
    !outside(r) &&
    item.y + item.h > Math.min(...perimeter(item).map((p) => ceilingHeight(r, r.z + p.z) - r.y))
  )
    errors.push('Above ceiling height')
  if (item.paperMm && (item.paperMm[0] > item.w * 25.4 || item.paperMm[1] > item.h * 25.4))
    errors.push('The frame is smaller than the print')
  if (surface(item)) return errors
  const space = perimeter(item, item.gap)
  const footprint = (rect: Rect) =>
    perimeter({
      ...item,
      x: rect.x + rect.w / 2 - r.x,
      z: rect.z + rect.d / 2 - r.z,
      w: rect.w,
      d: rect.d,
      r: 0,
    })
  const notch = cutout(r)
  const high = item.kind === 'wallArt' || item.kind === 'tiles' || item.kind === 'island'
  if (
    (notch && overlap(space, footprint(notch))) ||
    (!high && returns(r, item.y).some((b) => overlap(space, footprint(b))))
  )
    errors.push('Outside the usable floor')
  for (const s of stairs)
    if (
      (s.low === r.id || s.high === r.id) &&
      item.y < 68 &&
      !(s.enclosed && item.kind === 'wallArt') &&
      overlap(space, footprint(flightBox(s)))
    )
      errors.push(`Blocks ${s.name}`)
  const corner = Math.min(r.w, r.d, r.round)
  if (
    corner &&
    space.some(
      (p) => p.x < corner && p.z > r.d - corner && distance(p, { x: corner, z: r.d - corner }) > corner,
    )
  ) {
    errors.push('Check the curved step')
  }
  // On uneven ground two things can share a height above their own feet and still miss each other.
  const base = (o: Item) => o.y + (r.ground ? groundLevel(r, o.x, o.z) : 0)
  for (const b of items) {
    if (
      item.id === b.id ||
      b.room !== item.room ||
      surface(b) ||
      base(b) >= base(item) + item.h ||
      base(item) >= base(b) + b.h
    )
      continue
    // Boulders are piled against one another, and some things hang from trees.
    if (sharedStand(item, b, items) || (item.kind === 'boulder' && b.kind === 'boulder')) continue
    if (hangs(item, b) || hangs(b, item)) continue
    if (item.inside === b.id || b.inside === item.id) {
      const [shelf, unit] = item.inside === b.id ? [b, item] : [item, b]
      const fits = perimeter(unit).every((p) => {
        const a = rad(-shelf.r),
          x = p.x - shelf.x,
          z = p.z - shelf.z
        return (
          Math.abs(x * Math.cos(a) - z * Math.sin(a)) <= shelf.w / 2 + 1e-6 &&
          Math.abs(x * Math.sin(a) + z * Math.cos(a)) <= shelf.d / 2 + 1e-6
        )
      })
      if (fits && unit.y >= shelf.y && unit.y + unit.h <= shelf.y + shelf.h) continue
    }
    if (solids(item).some((one) => solids(b).some((other) => overlap(one, other)))) {
      if (!chairFits(item, b) && !chairFits(b, item)) errors.push(`Overlaps ${b.name}`)
      else if (item.gap || b.gap) errors.push(`Check clearance to ${b.name}`)
    } else if ((item.gap || b.gap) && overlap(space, perimeter(b, b.gap)))
      errors.push(`Check clearance to ${b.name}`)
  }
  for (const wall of r.walls)
    for (const o of wall.openings) {
      if (o.kind !== 'door' || item.y >= o.h) continue
      const arc = doorArc(r, wall, o).map((p) => ({ x: p.x - r.x, z: p.z - r.z }))
      if (overlap(space, arc)) errors.push(`${o.name} swing obstructed`)
    }
  return errors
}

export function roomIssues(r: Room, doc: Project) {
  const errors: string[] = []
  if (r.notch && (r.notch.w >= r.w || r.notch.d >= r.d)) errors.push('Check the wall return dimensions')
  if (r.lawnSlope && r.lawnSlope.run > r.d) errors.push('Slope run exceeds the depth of the lawn')
  for (const s of r.spans)
    if (s.off + s.len > (s.side === 'N' || s.side === 'S' ? r.w : r.d)) errors.push(`Check span: ${s.name}`)
  for (const w of r.walls) {
    const total = wallLength(r, w),
      end = w.to ?? total
    if (w.from >= end || end > total) errors.push('Wall extends past this room')
    let at = w.from
    for (const o of [...w.openings].sort((a, b) => a.off - b.off)) {
      const height = w.h ?? ceilingHeight(r, wallPoint(r, w, o.off).z) - r.y
      if (o.off < at || o.off + o.w > Math.min(end, total) || o.sill + o.h > height)
        errors.push(`Check opening: ${o.name}`)
      const bay = storageBay(r, w, o)
      if (bay) {
        const stair = doc.stairs.find((s) => s.id === bay.stair)!
        const low = doc.rooms.find((a) => a.id === stair.low)!
        const high = doc.rooms.find((a) => a.id === stair.high)!
        const head = Math.min(
          ...[o.off, o.off + o.w].map(
            (off) => stairUnderside(stair, wallPoint(r, w, off), low.y, high.y) - r.y,
          ),
        )
        if (
          bay.from < w.from ||
          bay.to > end ||
          o.recess > (w.inset ?? 0) ||
          o.sill + o.h > head ||
          !bay.clear.w ||
          !bay.clear.d
        )
          errors.push(`Check the under-stair clearance: ${o.name}`)
      }
      at = o.off + o.w
    }
  }
  for (const other of doc.rooms) {
    if (other.id === r.id || ((outside(r) || outside(other)) && other.level !== r.level)) continue
    const x = Math.max(r.x, other.x),
      z = Math.max(r.z, other.z)
    const endX = Math.min(r.x + r.w, other.x + other.w),
      endZ = Math.min(r.z + r.d, other.z + other.d)
    if (endX <= x || endZ <= z) continue
    // The two levels can use the same footprint, but their finished volumes must not cross.
    if (r.level !== other.level && (ceilingHeight(r, endZ) <= other.y || ceilingHeight(other, endZ) <= r.y))
      continue
    // The corners cut out of either floor can share the overlap between them.
    const area = (...cuts: (Rect | undefined)[]) =>
      cuts.some((c) => !c)
        ? 0
        : Math.max(
            0,
            Math.min(endX, ...cuts.map((c) => c!.x + c!.w)) - Math.max(x, ...cuts.map((c) => c!.x)),
          ) *
          Math.max(0, Math.min(endZ, ...cuts.map((c) => c!.z + c!.d)) - Math.max(z, ...cuts.map((c) => c!.z)))
    const a = cutout(r),
      b = cutout(other)
    if (area() - area(a) - area(b) + area(a, b) > 0.01) errors.push(`Floor overlaps ${other.name}`)
  }
  return errors
}

export function ceilingHeight(r: Room, z: number) {
  const at = z - r.z,
    peak = r.ridge?.at ?? r.d
  if (r.ridge && at > peak) return r.y + r.h - r.ridge.drop * clamp((at - peak) / (r.d - peak), 0, 1)
  return r.y + r.h - (r.ceilingRise ?? 0) * clamp(1 - at / peak, 0, 1)
}

// Ground behind a corner notch that starts low and eases up to the room's own level.
export function bankArea(r: Room): Rect | undefined {
  if (!r.bank) return
  return { x: r.x, z: r.z + (cutout(r)?.d ?? 0), w: r.bank.w, d: r.bank.d }
}

export function floorHeight(r: Room, z: number, x?: number) {
  if (r.ground) return r.y + groundLevel(r, (x ?? r.x + r.w / 2) - r.x, z - r.z)
  const low = x === undefined ? undefined : bankArea(r)
  if (low && r.bank && x! <= low.x + low.w && z <= low.z + low.d) {
    const t = clamp((z - low.z) / low.d, 0, 1)
    return r.y - r.bank.drop * (1 - t * t * (3 - 2 * t))
  }
  if (r.lawnSlope) {
    // Leave the approach level, then ease into and out of the rise at both ends.
    const t = clamp(1 - (r.z + r.d - z) / Math.min(r.d, r.lawnSlope.run), 0, 1)
    return r.y + r.lawnSlope.rise * t * t * (3 - 2 * t)
  }
  return r.y - (r.streetDrop ?? 0) * clamp(1 - (z - r.z) / r.d, 0, 1)
}

function bayAt(r: Room, p: Point) {
  for (const w of r.walls)
    for (const o of w.openings) {
      const bay = storageBay(r, w, o)
      if (bay && inside(bay.clear, p)) return bay
    }
}

// Floor inside the doorways of walls drawn at their real thickness, between one room's finished face and the next.
export const thresholds = (r: Room): (Rect & { opening: Opening })[] =>
  r.walls.flatMap((w) =>
    w.thick
      ? w.openings
          .filter((o) => o.kind === 'door' || o.kind === 'open')
          .map((o) => {
            const a = wallPoint(r, w, o.off),
              b = wallPoint(r, w, o.off + o.w, -w.thick!)
            return {
              opening: o,
              x: Math.min(a.x, b.x),
              z: Math.min(a.z, b.z),
              w: Math.abs(b.x - a.x),
              d: Math.abs(b.z - a.z),
            }
          })
      : [],
  )

// The room on the other side of a doorway, found just past the wall.
export function roomBeyond(doc: Project, r: Room, o: Opening) {
  const w = r.walls.find((w) => w.openings.some((other) => other.id === o.id))
  if (!w) return
  const past = wallPoint(r, w, o.off + o.w / 2, -(w.thick ?? 0) - 6)
  return doc.rooms.find((a) => a !== r && a.level === r.level && !outside(a) && inside(a, past))
}

export function floorAt(doc: Project, p: Point, near: number) {
  let best: { y: number; room: Room } | undefined
  for (const stair of doc.stairs) {
    const porch = porchBox(stair)
    if (!inside(flightBox(stair), p) && !(porch && inside(porch, p))) continue
    const low = doc.rooms.find((r) => r.id === stair.low)!,
      high = doc.rooms.find((r) => r.id === stair.high)!
    const y = stairHeight(stair, p, low.y, high.y)
    if (Math.abs(y - near) <= 12) return { y, room: Math.abs(y - low.y) < Math.abs(y - high.y) ? low : high }
  }
  for (const r of doc.rooms) {
    if (!inside(r, p)) {
      if (!best && Math.abs(r.y - near) <= 12 && thresholds(r).some((b) => inside(b, p)))
        best = { y: r.y, room: r }
      continue
    }
    const y = floorHeight(r, p.z, p.x)
    if (Math.abs(y - near) > 12 || (returns(r).some((b) => inside(b, p, 0.001)) && !bayAt(r, p))) continue
    if (
      !best ||
      (best.room.floor === 'grass' && (r.floor !== 'grass' || y > best.y)) ||
      (r.floor !== 'grass' && Math.abs(y - near) < Math.abs(best.y - near))
    )
      best = { y, room: r }
  }
  if (best?.room.round) {
    const { room: r } = best,
      c = Math.min(r.round, r.w, r.d)
    if (p.x < r.x + c && p.z > r.z + r.d - c && distance(p, { x: r.x + c, z: r.z + r.d - c }) > c) best.y = 0
  }
  return best
}

// Inside a plan outline, or closer to its edge than the margin.
export function nearShape(shape: Point[], p: Point, margin: number) {
  let within = false
  for (let n = 0; n < shape.length; n++) {
    const a = shape[n],
      b = shape[(n + 1) % shape.length]
    if (a.z > p.z !== b.z > p.z && p.x < a.x + ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z)) within = !within
    const dx = b.x - a.x,
      dz = b.z - a.z
    const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
    if (Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) < margin) return true
  }
  return within
}

const distanceToRect = (b: Rect, p: Point) =>
  Math.hypot(p.x - clamp(p.x, b.x, b.x + b.w), p.z - clamp(p.z, b.z, b.z + b.d))
export function navigation(doc: Project, items: Item[]) {
  const solid: { b: Rect; bottom: number; top: number; grade?: Room }[] = []
  // Fences, garden walls and rails that run at an angle.
  const lines: { a: Point; b: Point; half: number; top: [number, number]; foot: number }[] = []
  for (const r of doc.rooms) {
    for (const w of r.walls)
      if (w.fence)
        for (const { a, b, from, to } of fenceRuns(r, w)) {
          const gate = w.openings.some((o) => o.off < to[0] - 1 && o.off + o.w > from[0] + 1)
          if (!gate) lines.push({ a, b, half: 1.75, top: [r.y + from[2], r.y + to[2]], foot: -Infinity })
        }
    for (const c of cornerCuts(r))
      if (c.rail) lines.push({ a: c.a, b: c.b, half: 1.25, top: [r.y + 36, r.y + 36], foot: r.y })
    for (const { line, depth } of r.ground?.walls ?? [])
      for (let n = 1; n < line.length; n++) {
        const [a, b] = [line[n - 1], line[n]]
        lines.push({
          a: { x: r.x + a[0], z: r.z + a[1] },
          b: { x: r.x + b[0], z: r.z + b[1] },
          half: depth / 2,
          top: [r.y + a[2], r.y + b[2]],
          foot: -Infinity,
        })
      }
  }
  // A turning flight has a solid upstand outside its treads, including the end of the landing.
  for (const s of doc.stairs) {
    if (!s.turn) continue
    const low = doc.rooms.find((r) => r.id === s.low)!
    const high = doc.rooms.find((r) => r.id === s.high)!
    const alongX = horizontal(s)
    const guard = s.guard ?? (outside(low) ? 'none' : 'both')
    const side = (s.turn === 'left') !== (s.up === 'W' || s.up === 'S') ? 1 : -1
    const rect = flightBox(s)
    const margin = side === 1 ? s.w : -4.5
    const offset = backwards(s) ? -4.5 : s.run + landingDepth(s)
    const rail = (b: Rect) => solid.push({ b, bottom: low.y, top: high.y + 35 })
    if (guard === 'both' || guard === (s.turn === 'left' ? 'right' : 'left')) {
      // The lowest steps can be open at the side.
      const open = s.guardFrom ?? 0,
        lead = backwards(s) ? 0 : open
      rail(
        alongX
          ? { x: rect.x + lead, w: rect.w - open, z: rect.z + margin, d: 4.5 }
          : { z: rect.z + lead, d: rect.d - open, x: rect.x + margin, w: 4.5 },
      )
    }
    rail(alongX ? { ...rect, x: rect.x + offset, w: 4.5 } : { ...rect, z: rect.z + offset, d: 4.5 })
  }
  for (const s of doc.stairs) {
    const b = footWall(s)
    const low = doc.rooms.find((r) => r.id === s.low)!
    if (b) solid.push({ b, bottom: low.y, top: low.y + s.footWall!.h })
  }
  for (const r of doc.rooms)
    for (const p of r.posts ?? [])
      solid.push({
        b: { x: r.x + p.x, z: r.z + p.z, w: p.w, d: p.d },
        bottom: r.y,
        top: r.y + (p.h ?? r.h),
      })
  for (const r of doc.rooms)
    for (const w of r.walls) {
      for (const { from, to, top, under } of w.fence ? [] : spans(r, w)) {
        const a = wallPoint(r, w, from, -(w.thick ?? 0)),
          b = wallPoint(r, w, to)
        solid.push({
          b: {
            x: Math.min(a.x, b.x),
            z: Math.min(a.z, b.z),
            w: Math.abs(b.x - a.x),
            d: Math.abs(b.z - a.z),
          },
          bottom: r.y + under,
          top: r.y + top,
          grade: (r.lawnSlope || r.bank || r.ground) && w.style === 'fence' ? r : undefined,
        })
      }
      for (const o of w.openings) {
        const bay = storageBay(r, w, o)
        if (bay) {
          for (const [from, to] of bay.fronts) {
            const a = wallPoint(r, w, from),
              b = wallPoint(r, w, to, -bay.board)
            solid.push({
              b: {
                x: Math.min(a.x, b.x),
                z: Math.min(a.z, b.z),
                w: Math.abs(b.x - a.x),
                d: Math.abs(b.z - a.z),
              },
              bottom: r.y,
              top: r.y + o.h,
            })
          }
        } else if (!['door', 'open'].includes(o.kind)) {
          const slider = o.kind === 'slider' ? sliderParts(w, o) : undefined
          const start = slider?.fixed ?? o.off
          const a = wallPoint(r, w, start),
            b = wallPoint(r, w, start + (slider?.half ?? o.w))
          solid.push({ b: { ...a, w: b.x - a.x, d: b.z - a.z }, bottom: r.y, top: r.y + o.h + o.sill })
        }
      }
    }
  // Floors that stand above the ground: the shed with its landing, and the ramp up to it.
  const raised: (WalkShape['floors'][number] & { room: Room })[] = []
  for (const i of items) {
    if (i.kind !== 'shed' && i.kind !== 'ramp') continue
    const r = doc.rooms.find((r) => r.id === i.room)!
    const at = { x: r.x + i.x, z: r.z + i.z }
    const shape = (i.kind === 'shed' ? shedWalk : rampWalk)(i, at, floorHeight(r, at.z, at.x) + i.y)
    raised.push(...shape.floors.map((f) => ({ ...f, room: r })))
    lines.push(...shape.lines.map((l) => ({ ...l, foot: l.foot ?? -Infinity })))
  }
  const furniture = items
    .filter((i) => (!surface(i) || i.kind === 'terrace') && i.kind !== 'shed')
    .map((i) => {
      const r = doc.rooms.find((r) => r.id === i.room)!
      const x = r.x + i.x,
        z = r.z + i.z
      return {
        i,
        x,
        z,
        y: floorHeight(r, z, x) + i.y,
        outline: i.kind === 'terrace' ? terraceOutline(i) : undefined,
        cos: Math.cos(rad(i.r)),
        sin: Math.sin(rad(i.r)),
      }
    })
  return (p: Point, near: number) => {
    let floor = floorAt(doc, p, near)
    for (const { shape, y, room } of raised) {
      if (!nearShape(shape, p, 0.5)) continue
      const height = y(p)
      if (Math.abs(height - near) <= 12 && (!floor || height > floor.y)) floor = { y: height, room }
    }
    if (!floor) return
    const { y } = floor
    for (const stair of doc.stairs) {
      const porch = porchBox(stair)
      if (porch && inside(porch, p)) {
        // Rails run around the landing, with a gap at the head of the steps.
        const edge = 4 + stair.rail / 2
        const steps = p.x >= stair.x + edge && p.x <= stair.x + stair.w - edge
        if (p.x > porch.x + porch.w - edge || (p.z < porch.z + edge && !steps)) return
        continue
      }
      if (!inside(flightBox(stair), p)) continue
      const low = doc.rooms.find((r) => r.id === stair.low)!,
        high = doc.rooms.find((r) => r.id === stair.high)!
      const tread = stairHeight(stair, p, low.y, high.y)
      if (y > tread + 8 || y + 66 <= low.y) continue
      if (y + 68 <= stairUnderside(stair, p, low.y, high.y) && bayAt(floor.room, p)?.stair === stair.id)
        continue
      if (Math.abs(tread - y) > 12) return
      const part = horizontal(stair) ? p.z - stair.z : p.x - stair.x
      const progress = alongFlight(stair, p)
      const margin = 4 + (stair.matchPath || stair.finish === 'deck' ? stair.rail / 2 : 0)
      if (stair.turn && progress >= stair.run) {
        const exitsAtEnd = (stair.up === 'E' || stair.up === 'N') === (stair.turn === 'right')
        if (progress > stair.run + landingDepth(stair) - 4 || (exitsAtEnd ? part < 4 : part > stair.w - 4))
          return
      } else if (part < margin || part > stair.w - margin) return
    }
    for (const wall of solid) {
      if (distanceToRect(wall.b, p) >= 7) continue
      const grade = wall.grade
        ? floorHeight(
            wall.grade,
            clamp(p.z, wall.b.z, wall.b.z + wall.b.d),
            clamp(p.x, wall.b.x, wall.b.x + wall.b.w),
          ) - wall.grade.y
        : 0
      if (wall.top + grade > y + 9 && wall.bottom + grade < y + 68) return
    }
    for (const { a, b, half, top, foot } of lines) {
      const dx = b.x - a.x,
        dz = b.z - a.z
      const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
      if (
        Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) < 7 + half &&
        top[0] + (top[1] - top[0]) * t > y + 9 &&
        foot < y + 68
      )
        return
    }
    for (const b of furniture) {
      if (b.y >= y + 66 || b.y + b.i.h <= y + 5) continue
      const dx = p.x - b.x,
        dz = p.z - b.z
      const across = dx * b.cos + dz * b.sin,
        along = dz * b.cos - dx * b.sin
      if (b.outline) {
        if (nearShape(b.outline, { x: across, z: along }, 9)) return
        continue
      }
      if (Math.abs(across) < b.i.w / 2 + 5 && Math.abs(along) < b.i.d / 2 + 5) return
    }
    return floor
  }
}

// Where a walk begins in a room, and the room it really stands in: a planted strip nobody can walk into is looked at
// from the ground beside it.
export function walkStart(r: Room, canWalk: ReturnType<typeof navigation>, rooms: Room[] = []) {
  const point = r.view ? { x: r.x + r.view[0], z: r.z + r.view[1] } : center(r)
  if (r.view && !inside(r, point)) {
    const beside = rooms.find((o) => outside(o) && inside(o, point))
    const floor = beside && canWalk(point, floorHeight(beside, point.z, point.x))
    if (floor) return { ...point, room: floor.room }
  }
  const spots = [point]
  for (let x = 10; x < r.w; x += 10) for (let z = 10; z < r.d; z += 10) spots.push({ x: r.x + x, z: r.z + z })
  const spot = spots
    .sort((a, b) => distance(a, point) - distance(b, point))
    .find((p) => canWalk(p, floorHeight(r, p.z, p.x))?.room.id === r.id)
  return spot && { ...spot, room: r }
}
