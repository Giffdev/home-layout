import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Kit, color, type Tone } from './surfaces.ts'
import { furniture } from './furniture.ts'
import { blockWall } from './masonry.ts'
import { bakedLight, type Hung } from './bakedLight.ts'
import { wallFace } from './lightPlan.ts'
import { pleats } from './softFurnishings.ts'
import { gather, knob, molded, type V3 } from './forms.ts'
import { boardedCeiling, doorbell, frontPorch, lantern } from './porch.ts'
import { garageFront, roofSlab } from './roofs.ts'
import { shedCover, shedPlan, shedSpot } from './shedPlan.ts'
import {
  blades,
  blockSteps,
  boardFence,
  deckBoards,
  deckTreads,
  ground,
  railing,
  slatScreen,
  underCorners,
  underDeck,
} from './yard.ts'
import { mapInInches, mapInPlace, scanInches } from './worldScale.ts'
import {
  alongX,
  backwards,
  bankArea,
  bounds,
  ceilingHeight,
  center,
  clamp,
  cutout,
  flightBox,
  floorHeight,
  footWall,
  horizontal,
  inside,
  nearShape,
  landingDepth,
  openStrips,
  outerWall,
  porchBox,
  rad,
  roomBeyond,
  roomFrame,
  roomOutline,
  sliderParts,
  spans,
  stairHeader,
  bayHeight,
  treads,
  storageBay,
  visible,
  wallBeside,
  wallFaces,
  wallLength,
  wallPoint,
  soffitFace,
  thresholds,
  stairShaft,
} from './geometry.ts'
import { entryDoor } from './entryDoor.ts'
import { firebox, hearth } from './hearth.ts'
import {
  isCloset,
  isFixture,
  outside,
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

type DoorMotion = { id: string; leaf: T.Group; x: number; z: number; y: number } & Hung &
  ({ angle: number; reach?: number; into?: { x: number; z: number } } | { travel: number })
type Cut = { group: T.Group; lip: T.Group; normal: T.Vector3; doors: DoorMotion[] }

function gradedLawn(room: Room, soil: boolean) {
  const strips = Math.min(128, Math.max(24, Math.ceil(room.d / 4)))
  const mesh = soil
    ? new T.BoxGeometry(room.w, room.d, 5, 1, strips, 1).translate(0, 0, 2.5)
    : new T.PlaneGeometry(room.w, room.d, 1, strips)
  const c = center(room)
  mesh.translate(c.x, -c.z, 0)
  const { position, uv } = mesh.attributes
  // Like ShapeGeometry, these vertices are in the (x, -z) plane before the floor is rotated.
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i)
    if (!soil || position.getZ(i) > 0) position.setZ(i, position.getZ(i) + floorHeight(room, -y) - room.y)
    if (!soil) uv.setXY(i, position.getX(i), y)
  }
  mesh.computeVertexNormals()
  return mesh
}

// An opening cut straight through the ceiling. The drywall simply turns up into it: no casing or trim.
function skylightWell(k: Kit, group: T.Group, room: Room, i: Item, b: Rect) {
  const near = ceilingHeight(room, b.z),
    far = ceilingHeight(room, b.z + b.d)
  // Under a sloped ceiling the roof is close above, so the glass follows the slope just below it.
  const deep = room.ceilingRise === undefined ? 24 : 7
  const topNear = near + deep,
    topFar = far + deep
  const paint = k.well(room.ceiling ?? room.paint ?? 'plaster')
  const x = b.x + b.w / 2
  for (const [z, h] of [
    [b.z - 0.09, near],
    [b.z + b.d + 0.09, far],
  ])
    k.box(group, x, h + deep / 2 + 0.02, z, b.w + 0.4, deep, 0.25, paint).castShadow = false
  const side = k.geometry(`well:${i.id}`, () => {
    const shape = new T.Shape()
    shape.moveTo(0, near)
    shape.lineTo(b.d, far)
    shape.lineTo(b.d, topFar)
    shape.lineTo(0, topNear)
    shape.closePath()
    const geo = new T.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: false })
    const uv = geo.attributes.uv
    for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) / 48, uv.getY(n) / 48)
    return geo
  })
  for (const at of [b.x + 0.035, b.x + b.w + 0.215]) {
    const face = k.add(group, side, paint, at, 0.02, b.z)
    face.rotation.y = -Math.PI / 2
    face.castShadow = false
  }
  const pane = k.box(
    group,
    x,
    (topNear + topFar) / 2 - 0.3,
    b.z + b.d / 2,
    b.w,
    0.4,
    Math.hypot(b.d, far - near),
    k.sky(),
  )
  pane.rotation.x = -Math.atan2(far - near, b.d)
  pane.castShadow = false
}

// A bay that stands taller inside than the roof over it outside. What is above that roof is drawn only for visitors
// who can see into the room, and the roof only for the others.
const above = ':above',
  roofOver = ':roof'
const hasBay = (r: Room) => !!r.soffits?.some((s) => s.raised)

// Wall that carries on above a recess: a flat underside, with the painted face carrying on up to the ceiling.
function soffit(k: Kit, group: T.Group, room: Room, s: NonNullable<Room['soffits']>[number]) {
  const tone = room.paint ?? 'plaster'
  if (s.raised) {
    const bay = new T.Group()
    bay.userData.room = room.id + above
    group.add(bay)
    const [x, z] = [room.x + s.x, room.z + s.z]
    const y = room.y + s.h,
      top = ceilingHeight(room, z)
    for (const [cx, cz, w, d] of [
      [x + s.w / 2, z + 0.125, s.w, 0.25],
      [x + 0.125, z + s.d / 2, 0.25, s.d],
      [x + s.w - 0.125, z + s.d / 2, 0.25, s.d],
    ])
      k.box(bay, cx, (y + top + 1.5) / 2, cz, w, top + 1.5 - y, d, tone).castShadow = false
    k.box(bay, x + s.w / 2, top + 1, z + s.d / 2, s.w, 2, s.d, k.ceiling(room.ceiling ?? 'trim')).castShadow =
      false
    return
  }
  if (s.front) {
    const x = room.x + s.x + s.w / 2,
      back = room.z + s.z + s.d
    const y = room.y + s.h,
      top = ceilingHeight(room, back)
    k.box(group, x, y + 0.5, back - s.d / 2, s.w, 1, s.d, k.ceiling(tone)).castShadow = false
    k.box(group, x, (y + top) / 2, back - 0.13, s.w, top - y + 1, 0.26, tone)
    return
  }
  if (s.boxed) {
    const [x, z] = [room.x + s.x + s.w / 2, room.z + s.z + s.d / 2]
    const y = room.y + s.h,
      tall = ceilingHeight(room, z) - y
    k.box(group, x, y + 0.5, z, s.w, 1, s.d, k.ceiling(tone)).castShadow = false
    for (const [wide, turn] of [
      [s.w, 0],
      [s.d, Math.PI / 2],
      [s.w, Math.PI],
      [s.d, -Math.PI / 2],
    ]) {
      const face = k.geometry(`boxed:${wide}:${tall}`, () =>
        boardFace(
          new T.Shape([
            new T.Vector2(-wide / 2, 0),
            new T.Vector2(wide / 2, 0),
            new T.Vector2(wide / 2, tall),
            new T.Vector2(-wide / 2, tall),
          ]),
          0.4,
          tone,
        ),
      )
      const out = (wide === s.w ? s.d : s.w) / 2 - 0.45
      const side = new T.Group()
      side.position.set(x, y, z)
      side.rotation.y = turn
      group.add(side)
      k.add(side, face, tone, 0, 0, out)
    }
    return
  }
  const { side, line, top } = soffitFace(room, s)
  const z = room.z + s.z,
    y = room.y + s.h
  k.box(
    group,
    line - (side * (s.w + 0.1)) / 2,
    y + 0.5,
    z + s.d / 2,
    s.w - 0.1,
    1,
    s.d,
    k.ceiling(tone),
  ).castShadow = false
  const face = k.geometry(`soffit:${room.id}:${s.x}:${s.z}:${s.w}`, () => {
    const shape = new T.Shape()
    shape.moveTo(0, y - 0.01)
    shape.lineTo(s.d, y - 0.01)
    shape.lineTo(s.d, top ?? ceilingHeight(room, z + s.d))
    shape.lineTo(0, top ?? ceilingHeight(room, z))
    shape.closePath()
    return new T.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false })
  })
  k.add(group, face, tone, line + 0.25, 0, z).rotation.y = -Math.PI / 2
}

function floor(
  k: Kit,
  room: Room,
  walk: boolean,
  stairs: Stair[],
  skylights: Item[] = [],
  stones: Item[] = [],
  shafts: Rect[] = [],
  beyond?: (o: Opening) => Room | undefined,
  paving: Point[][] = [],
) {
  const group = new T.Group()
  group.userData.pick = { type: 'room', id: room.id }
  if (room.ground) {
    const land = ground(k, room)
    group.add(land)
    if (walk && room.floor === 'grass')
      blades(
        k,
        land,
        room,
        (p, reach) =>
          !stairs.some((s) => inside(flightBox(s), p)) &&
          !paving.some((edge) => nearShape(edge, p, reach)) &&
          !stones.some((i) => Math.hypot((p.x - room.x - i.x) / i.w, (p.z - room.z - i.z) / i.d) < 0.55),
      )
    return group
  }
  if (room.floor === 'deck' && room.chamfers) {
    const under = k.geometry('under' + room.id, () => {
      const shape = new T.Shape(roomOutline(room).map((p) => new T.Vector2(p.x, -p.z)))
      return new T.ShapeGeometry(shape)
    })
    k.add(group, under, 'espresso', 0, room.y - 1.05, 0).rotation.x = -Math.PI / 2
    deckBoards(k, group, room)
    return group
  }
  const low = bankArea(room)
  if (low && room.bank) {
    const { drop } = room.bank
    const bank = floor(
      k,
      {
        ...room,
        ...low,
        id: `${room.id}-bank`,
        y: room.y - drop,
        lawnSlope: { rise: drop, run: low.d },
        notch: undefined,
        bank: undefined,
      },
      walk,
      [],
    )
    bank.userData.pick = group.userData.pick
    group.add(bank)
    // The patio wall returns into the slope so the higher lawn has an edge.
    const edge = new T.Group()
    edge.position.y = room.y - drop
    group.add(edge)
    const x = low.x + low.w + 4
    blockWall(
      k,
      edge,
      `return:${room.id}`,
      [
        { x, z: low.z },
        { x, z: low.z + low.d * 0.82 },
      ],
      {
        height: drop + 1,
        depth: 8,
        ground: (p) => floorHeight(room, p.z, low.x) - room.y + drop,
      },
    )
  }
  if (room.lawnSlope && room.notch) {
    const d = room.d - room.lawnSlope.run
    group.add(
      floor(k, { ...room, d, lawnSlope: undefined }, walk, stairs),
      floor(k, { ...room, z: room.z + d, d: room.lawnSlope.run, notch: undefined }, walk, stairs),
    )
    return group
  }
  const shape = new T.Shape()
  const outline = roomOutline(room, true)
  // The corner of the floor above a flight is left open for the space over its steps.
  const well = shafts.find((b) => inside(room, { x: b.x + 1, z: b.z + b.d - 1 }) && b.z <= room.z)
  if (well && room.level === 'upper') {
    const at = outline.findIndex((p) => p.x === room.x + room.w && p.z === room.z)
    if (at >= 0)
      outline.splice(
        at,
        1,
        { x: well.x, z: room.z },
        { x: well.x, z: well.z + well.d },
        { x: room.x + room.w, z: well.z + well.d },
      )
  }
  outline.forEach(({ x, z }, idx) => (idx ? shape.lineTo(x, -z) : shape.moveTo(x, -z)))
  shape.closePath()
  const key = room.lawnSlope ? `slope-${room.id}` : room.id
  const base = k.geometry('base' + key, () =>
    room.lawnSlope ? gradedLawn(room, true) : new T.ExtrudeGeometry(shape, { depth: 5, bevelEnabled: false }),
  )
  k.add(group, base, outside(room) ? 'soil' : 'oat', 0, room.y - 5.05, 0).rotation.x = -Math.PI / 2
  const finish = room.floor
  const top = k.geometry('top' + key, () => {
    // Loose triangles, or the floor can't take its place in the light map.
    const mesh = room.lawnSlope ? gradedLawn(room, false) : new T.ShapeGeometry(shape).toNonIndexed()
    if (finish === 'deck') {
      const { position, uv } = mesh.attributes
      // Match the scale of the grain on the 48-inch-wide treads.
      for (let n = 0; n < uv.count; n++)
        uv.setXY(n, (position.getX(n) - room.x) / 48, (position.getY(n) + room.z) / 12.9)
    }
    return mesh
  })
  k.add(group, top, k.floor(finish), 0, room.y, 0).rotation.x = -Math.PI / 2
  for (const [n, { opening, ...b }] of thresholds(room).entries()) {
    // A door hangs flush with its own room, so the floor on the far side runs up to it. Laid out in the same
    // coordinates as the rooms, the flooring carries on through the doorway.
    const strip = k.geometry(`threshold${n}:${key}`, () => {
      const edge = new T.Shape()
      edge.moveTo(b.x, -b.z)
      edge.lineTo(b.x, -b.z - b.d)
      edge.lineTo(b.x + b.w, -b.z - b.d)
      edge.lineTo(b.x + b.w, -b.z)
      edge.closePath()
      return new T.ShapeGeometry(edge).toNonIndexed()
    })
    const sill = k.add(group, strip, k.floor(beyond?.(opening)?.floor ?? finish), 0, room.y, 0)
    sill.rotation.x = -Math.PI / 2
    // Seen from both sides, so it stays when a closed door hides the rest of this room.
    sill.userData.room = ''
  }
  if (finish === 'deck') {
    const opening = cutout(room)
    for (let offset = 6; offset < room.d; offset += 6) {
      const z = room.z + offset
      const cut = opening && z >= opening.z && z <= opening.z + opening.d ? opening : undefined
      const start = cut && cut.x === room.x ? cut.x + cut.w : room.x
      const width = room.w - (cut?.w ?? 0)
      if (width > 0) k.box(group, start + width / 2, room.y + 0.008, z, width, 0.016, 0.094, 'espresso')
    }
  }
  const c = center(room)
  if (room.streetDrop !== undefined) {
    const slope = room.streetDrop / room.d
    // Shear only the paving. The house and the garage threshold stay level.
    group.matrixAutoUpdate = false
    group.matrix.set(1, 0, 0, 0, 0, 1, slope, -slope * (room.z + room.d), 0, 0, 1, 0, 0, 0, 0, 1)
    if (finish === 'concrete') {
      for (let j = 1; j <= 3; j++)
        k.box(group, c.x, room.y + 0.04, room.z + (j * room.d) / 4, room.w, 0.08, 0.42, 'stone')
      k.box(group, c.x, room.y + 0.04, c.z, 0.41, 0.08, room.d, 'stone')
      const gravel = new T.MeshStandardMaterial({ map: k.texture('pebbles', 0.5, 6), roughness: 1 })
      k.shades.set('shoulder-' + room.id, gravel)
      k.box(group, room.x - 15, room.y - 1.85, c.z, 30, 3.95, room.d, gravel)
    }
  }
  if (room.round) {
    // The next room's floor runs on around the corner. Where it stands higher, a white riser under a wood nosing
    // starts at the end of the wall beside the front door and follows the curve to the half wall.
    const radius = Math.min(room.round, room.d, room.w)
    const stub = room.walls.find((w) => w.side === 'W' && !w.from)?.to ?? 0
    const across = room.walls.find((w) => w.side === 'S' && w.from > radius)?.from ?? room.w
    const end = room.z + room.d
    const edge = (key: string, reach: number, depth: number) =>
      k.geometry(`round-${key}:${room.id}`, () => {
        const shape = new T.Shape()
        const x = room.x,
          bend = room.y < 0 ? 0 : radius
        shape.moveTo(x, bend - end + (bend ? 0 : room.d - stub))
        if (!bend) shape.lineTo(x + reach, -room.z - stub)
        shape.absarc(x + radius, radius - end, radius - reach, Math.PI, Math.PI * 1.5, false)
        if (!bend) shape.lineTo(x + across, reach - end)
        if (!bend) shape.lineTo(x + across, -end)
        shape.lineTo(x, -end)
        shape.closePath()
        return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 28 })
      })
    const tall = Math.max(1, -room.y),
      nosing = room.y < 0 ? 1 : tall
    const wood = k.floor('walnut')
    k.add(
      group,
      edge('nosing', room.y < 0 ? 0.9 : 0, nosing),
      wood,
      0,
      room.y + tall - nosing,
      0,
    ).rotation.x = -Math.PI / 2
    if (nosing < tall)
      k.add(group, edge('riser', 0.12, tall - nosing), 'trim', 0, room.y, 0).rotation.x = -Math.PI / 2
  }
  if (walk && !outside(room)) {
    const holes = stairs
      .filter((s) => !s.door && !(s.low === room.id && s.inset !== undefined))
      .map((s) => {
        const flight = flightBox(s)
        const lower = stairs.find((other) => other.id === s.splitWith)
        // The ceiling cut continues across the dividing wall between split flights.
        if (lower) flight.d = lower.z - s.z
        return flight
      })
      .filter(
        (b) => b.x < room.x + room.w && b.x + b.w > room.x && b.z < room.z + room.d && b.z + b.d > room.z,
      )
    const notch = cutout(room)
    if (notch) holes.push(notch)
    if (room.level === 'lower') holes.push(...shafts.filter((b) => b.x >= room.x && b.z >= room.z - 0.01))
    holes.push(...openStrips(room))
    // Dropped walls have their own underside, and another room can stand in the space above them.
    for (const s of room.soffits ?? []) holes.push({ x: room.x + s.x, z: room.z + s.z, w: s.w, d: s.d })
    for (const i of skylights) {
      const turned = Math.abs(Math.sin(rad(i.r))) > 0.7
      const w = turned ? i.d : i.w,
        d = turned ? i.w : i.d
      const well = { x: room.x + i.x - w / 2, z: room.z + i.z - d / 2, w, d }
      holes.push(well)
      skylightWell(k, group, room, i, well)
    }
    const columns = [
      room.x,
      room.x + room.w,
      ...holes.flatMap((b) => [b.x, b.x + b.w]).filter((x) => x > room.x && x < room.x + room.w),
    ].sort((a, b) => a - b)
    const rows = [
      room.z,
      room.z + room.d,
      ...(room.ridge ? [room.z + room.ridge.at] : []),
      ...holes.flatMap((b) => [b.z, b.z + b.d]).filter((z) => z > room.z && z < room.z + room.d),
    ].sort((a, b) => a - b)
    for (let a = 1; a < columns.length; a++)
      for (let b = 1; b < rows.length; b++) {
        const x = (columns[a] + columns[a - 1]) / 2,
          z = (rows[b] + rows[b - 1]) / 2
        const width = columns[a] - columns[a - 1],
          depth = rows[b] - rows[b - 1]
        if (!width || !depth || holes.some((h) => x >= h.x && x <= h.x + h.w && z >= h.z && z <= h.z + h.d))
          continue
        const plate = k.box(
          group,
          x,
          ceilingHeight(room, z) + 1,
          z,
          width,
          2,
          depth,
          k.ceiling(room.ceiling ?? (finish === 'media' ? 'night' : 'trim')),
        )
        plate.castShadow = false
        const lean = ceilingHeight(room, rows[b]) - ceilingHeight(room, rows[b - 1])
        if (lean) {
          // Shear instead of rotating so both vertical ends stay exactly on the finished walls.
          plate.updateMatrix()
          plate.matrixAutoUpdate = false
          plate.matrix.elements[9] = lean
        }
      }
    for (const s of room.soffits ?? []) soffit(k, group, room, s)
    for (const p of room.posts ?? []) post(k, group, room, p)
  }
  return group
}

// A wall end or half wall standing in the room, in one piece, with its own baseboard.
function post(k: Kit, group: T.Group, room: Room, p: NonNullable<Room['posts']>[number]) {
  const tone: Tone = room.paint ?? 'plaster'
  const x = room.x + p.x,
    z = room.z + p.z
  // Full-height ends run just past the ceiling, so its slope can't leave a gap.
  const top = (at: number) => (p.h === undefined ? ceilingHeight(room, at) + 2 : room.y + p.h)
  const solid = k.geometry(`post:${room.id}:${p.x}:${p.z}`, () => {
    const shape = new T.Shape()
    shape.moveTo(0, room.y)
    shape.lineTo(p.d, room.y)
    shape.lineTo(p.d, top(z + p.d))
    shape.lineTo(0, top(z))
    shape.closePath()
    return new T.ExtrudeGeometry(shape, { depth: p.w, bevelEnabled: false })
  })
  k.add(group, solid, tone, x + p.w, 0, z).rotation.y = -Math.PI / 2
  const trim: Tone = room.floor === 'media' ? 'pewter' : 'trim'
  k.box(group, x - 0.32, room.y + 2.25, z + p.d / 2, 0.68, 4.5, p.d + 1.3, trim, 0.1)
  for (const end of [z - 0.32, z + p.d + 0.32])
    k.box(group, x + p.w / 2, room.y + 2.25, end, p.w + 1.3, 4.5, 0.68, trim, 0.1)
}

// Close the vertical reveal above an open connection between different ceiling heights.
function ceilingReturns(k: Kit, scene: T.Scene, rooms: Room[]) {
  for (const a of rooms)
    for (const b of rooms) {
      if (a.level !== 'main' || b.level !== a.level) continue
      const across = a.z + a.d === b.z
      if (!across && a.x + a.w !== b.x) continue
      const start = across ? Math.max(a.x, b.x) : Math.max(a.z, b.z)
      const end = across ? Math.min(a.x + a.w, b.x + b.w) : Math.min(a.z + a.d, b.z + b.d)
      if (end <= start) continue
      const z = across ? b.z : (start + end) / 2
      const h1 = ceilingHeight(a, z),
        h2 = ceilingHeight(b, z)
      if (Math.abs(h1 - h2) < 0.2) continue
      const higher = h1 > h2 ? a : b
      const side = across ? (higher === a ? 'S' : 'N') : higher === a ? 'E' : 'W'
      const offset = across ? higher.x : higher.z
      const covered = higher.walls.filter((w) => w.side === side && !w.inset && w.style === 'solid')
      const stops = [
        start,
        end,
        ...covered
          .flatMap((w) => [w.from + offset, (w.to ?? wallLength(higher, w)) + offset])
          .filter((n) => n > start && n < end),
      ].sort((x, y) => x - y)
      for (let n = 1; n < stops.length; n++) {
        const span = stops[n] - stops[n - 1],
          mid = stops[n] - span / 2
        if (
          !span ||
          covered.some((w) => mid - offset >= w.from && mid - offset <= (w.to ?? wallLength(higher, w)))
        )
          continue
        k.box(
          scene,
          across ? mid : b.x,
          (h1 + h2) / 2,
          across ? b.z : mid,
          across ? span : 0.25,
          Math.abs(h1 - h2),
          across ? 0.25 : span,
          'plaster',
        )
      }
    }
}

// Two flat-panel doors in an opening with plain drywall returns. The one at the start of the wall slides in front.
// Each has a round recessed pull in its outer stile, 2 3/4 in from the edge and 35 in up.
function slidingDoors(k: Kit, frame: T.Group, o: Opening, finish: Tone) {
  const { w, h } = o
  const depth = Math.max(0.25, o.recess)
  // In true inches, with z running into the closet.
  const g = new T.Group()
  g.scale.z = 1 / depth
  frame.add(g)
  k.box(g, 0, h / 2, depth - 0.3, w, h, 0.6, finish)
  for (const side of [-1, 1]) k.box(g, side * (w / 2 - 0.1), h / 2, 2.7, 0.2, h, 5.4, finish)
  k.carpet(g, 0, -0.5, 2.7, w, 1, 5.4)
  k.box(g, 0, h - 0.35, 3.1, w, 0.7, 4.2, 'charcoal')
  const wide = w / 2 + 0.9,
    foot = 0.55,
    tall = h - 0.6 - foot,
    stile = 4.4,
    [low, high] = [6, 4.6],
    pull = 35
  const thick = 1.375
  for (const side of [-1, 1]) {
    const door = new T.Group()
    door.position.set(side * ((w - 0.5 - wide) / 2), foot, side < 0 ? 0.2 : 1.8)
    g.add(door)
    const outer = side * (wide / 2 - stile / 2)
    const edge = k.geometry(`closet-stile:${tall}:${side}`, () => {
      const board = new T.Shape()
      board.moveTo(-stile / 2, 0)
      board.lineTo(stile / 2, 0)
      board.lineTo(stile / 2, tall)
      board.lineTo(-stile / 2, tall)
      board.closePath()
      board.holes.push(
        new T.Path().absarc(side * (stile / 2 - 2.75), pull - foot, 1.03, 0, Math.PI * 2, true),
      )
      return new T.ExtrudeGeometry(board, { depth: thick, bevelEnabled: false, curveSegments: 20 })
    })
    k.add(door, edge, 'trim', outer, 0, 0)
    k.box(door, -outer, tall / 2, thick / 2, stile, tall, thick, 'trim')
    const span = wide - stile * 2
    k.box(door, 0, low / 2, thick / 2, span, low, thick, 'trim')
    k.box(door, 0, tall - high / 2, thick / 2, span, high, thick, 'trim')
    const panel = k.add(
      door,
      molded(k, span + 0.1, tall - low - high + 0.1, [
        [0, 0.01],
        [0.3, -0.34],
        [0.45, -0.38],
      ]),
      'trim',
      0,
      (low + tall - high) / 2,
      0,
    )
    panel.rotation.y = Math.PI
    const cup = (key: string, rows: [number, number][]) =>
      k.geometry(`closet-pull:${key}`, () =>
        new T.LatheGeometry(
          rows.map(([r, z]) => new T.Vector2(r, z)),
          28,
        ).rotateX(Math.PI / 2),
      )
    const rim = cup('rim', [
      [0.99, 0.5],
      [1.0, 0.02],
      [1.06, -0.07],
      [1.17, -0.08],
      [1.25, 0],
    ])
    const base = cup('cup', [
      [0, 0.5],
      [0.86, 0.5],
      [0.99, 0.42],
    ])
    const at = side * (wide / 2 - 2.75)
    k.add(door, rim, 'stainless', at, pull - foot, 0)
    k.add(door, base, k.tint('stainless', 0.62), at, pull - foot, 0)
  }
}

// Local Z goes from the finished wall face (0) to the back of the recess (1).
// Doors, pulls and curtain folds all stay inside that interval.
function builtIn(k: Kit, frame: T.Group, o: Opening, finish: Tone) {
  const { w, h } = o
  if (o.kind === 'storage') {
    k.box(frame, 0, h / 2, 0.99, w, h, 0.02, 'charcoal')
    for (const side of [-1, 1]) {
      k.box(frame, side * (w / 2 - 0.375), h / 2, 0.525, 0.75, h, 0.95, 'walnut')
      k.box(frame, side * (w / 2 - 0.375), h / 2, 0.025, 0.75, h, 0.05, 'oak')
    }
    k.box(frame, 0, 0.15, 0.5, w - 1.5, 0.3, 1, 'concrete')
    k.box(frame, 0, h - 0.4, 0.5, w - 1.5, 0.8, 1, 'walnut')
    for (const [x, z, width, height, base, shade] of [
      [-0.19, 0.62, 0.44, 0.23, 0, 'navy'],
      [0.205, 0.65, 0.31, 0.29, 0, 'slate'],
      [-0.16, 0.62, 0.37, 0.175, 0.23, 'mocha'],
    ] as const) {
      const bottom = base * h + (base ? 0.75 : 0.32)
      k.box(frame, x * w, bottom + (h * height) / 2, z, width * w, h * height, 0.4, shade)
      k.box(frame, x * w, bottom + h * height, z, (width + 0.02) * w, 0.7, 0.43, 'graphite')
    }
    return
  }
  if (o.kind === 'closet') {
    slidingDoors(k, frame, o, finish)
    return
  }
  k.box(frame, 0, h / 2, 0.985, w, h, 0.03, finish)
  // Behind closed doors only the front of the frame is drawn, so it is lit by the room.
  const deep = o.kind === 'linen' ? 0.24 : 1
  for (const side of [-1, 1]) {
    k.box(frame, side * (w / 2 - 0.4), h / 2, deep / 2, 0.8, h, deep, 'trim')
    k.box(frame, side * (w / 2 - 0.65), h / 2, 0.035, 1.3, h, 0.07, 'ivory')
  }
  for (const y of [0.35, h - 0.35]) k.box(frame, 0, y, deep / 2, w, 0.7, deep, 'trim')
  if (o.kind === 'alcove') {
    k.box(frame, 0, h / 2, 0.095, w - 1.8, h - 1, 0.081, 'trim')
    k.box(frame, 0, h / 2, 0.045, w * 0.75, h * 0.9, 0.032, 'plaster')
    k.box(frame, -w * 0.36, h * 0.42, 0.018, 1.2, 2, 0.035, 'metal')
    return
  }
  if (o.kind === 'curtained') {
    k.box(frame, 0, h * 0.83, 0.57, w - 1.6, 1, 0.8, 'ivory')
    const rod = k.cylinder(frame, 0, h * 0.76, 0.5, 0.48, w - 1, 'steel')
    rod.rotation.z = Math.PI / 2
    rod.scale.z = 0.022
    for (let j = 0; j < 13; j++) {
      const tone = (['mocha', 'slate', 'ivory', 'sage', 'siding'] as const)[j % 5]
      k.box(frame, (j - 6) * w * 0.048, h * 0.54, 0.54, w * 0.046, h * (0.36 + (j % 3) * 0.04), 0.6, tone)
    }
    // White storage boxes on the top shelf, and flowered curtains pulled to both sides.
    for (const [x, wide] of [
      [-0.08, 0.2],
      [0.14, 0.18],
    ])
      k.box(frame, x * w, h * 0.83 + 4.6, 0.55, wide * w, 8.2, 0.5, 'white')
    for (const side of [-1, 1]) {
      const cloth = k.geometry(`closet-curtain:${w}:${h}`, () => {
        const wide = w * 0.2,
          tall = h - 1.6
        const geo = new T.PlaneGeometry(wide, tall, 42, 1)
        const { position, uv } = geo.attributes
        for (let n = 0; n < position.count; n++) {
          const u = position.getX(n) / wide
          position.setZ(n, 0.05 * Math.sin(u * 34) + 0.012 * Math.sin(u * 71))
          // Gathered cloth shows about half of its print again.
          uv.setXY(n, (position.getX(n) * 1.5) / 24, position.getY(n) / 24)
        }
        geo.computeVertexNormals()
        return geo
      })
      k.add(frame, cloth, k.curtain('floral'), side * w * 0.395, h / 2, 0.07)
    }
    return
  }
  for (const side of [-1, 1]) {
    const x = side * w * 0.242
    k.box(frame, x, h / 2, 0.086, w * 0.48, h - 1.4, 0.06, 'ivory')
    k.box(frame, x, h / 2, 0.052, w * 0.425, h * 0.9, 0.01, 'plaster')
    if (o.kind !== 'linen') k.box(frame, 0.05 * w * side, h * 0.447, 0.036, 0.8, 4, 0.02, 'metal')
  }
}

function garageDoor(k: Kit, frame: T.Group, w: number, h: number) {
  const cell = w / 4,
    band = h / 5,
    mid = h - band / 2
  for (let row = 0; row < 4; row++)
    k.box(frame, 0, band * (row + 0.5), 0, w, band - 0.16, 1.75, 'ivory', 0.18)
  // Closes the joints between the sections.
  k.box(frame, 0, band * 2 + 0.1, 0, w - 0.4, band * 4, 0.5, 'ivory')
  for (const side of [-1, 1]) k.box(frame, 0, mid + side * band * 0.406, 0, w, band * 0.188, 1.75, 'ivory')
  for (let n = 0; n < 4; n++) {
    const x = cell * (n - 1.5),
      pane = cell * 0.89,
      height = band * 0.624
    for (const side of [-1, 1])
      k.box(frame, x + side * cell * 0.4725, mid, 0, cell * 0.055, height, 1.75, 'trim')
    k.box(frame, x, mid, 0, pane, height, 0.2, 'glass')
    k.box(frame, x, mid, 0, pane, 0.62, 1.2, 'trim')
    for (const bar of [-1, 0, 1]) k.box(frame, x + (bar * pane) / 4, mid, 0, 0.67, height, 1.2, 'trim')
    // The sections behind these cast the shadow. Panels this thin would streak themselves with it.
    for (let j = 0; j < 4; j++)
      k.box(frame, x, band * (j + 0.5), -0.97, cell * 0.915, band * 0.81, 0.38, 'trim', 0.16).castShadow =
        false
  }
}

function boardFace(shape: T.Shape, depth: number, finish: Tone) {
  const geo = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  if (finish === 'gypsum') {
    const uv = geo.attributes.uv
    for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) / 96, uv.getY(n) / 96)
  }
  return geo
}

function walkInBay(k: Kit, doc: Project, r: Room, w: Wall, o: Opening, walk: boolean) {
  const bay = storageBay(r, w, o)!
  const finish = r.paint ?? 'plaster'
  const { from, to, board } = bay
  const width = to - from,
    depth = o.recess
  const start = wallPoint(r, w, from)
  const interior = new T.Group()
  interior.userData.pick = { type: 'opening', id: o.id }
  interior.position.set(start.x, r.y, start.z)
  if (!alongX(w)) interior.rotation.y = -Math.PI / 2
  interior.scale.z = w.side === 'S' || w.side === 'W' ? 1 : -1
  const height = (offset: number) => bayHeight(doc, r, w, o, offset)
  const a = height(from),
    b = height(to)
  const back = k.geometry(`bay-back:${o.id}`, () => {
    const wall = new T.Shape()
    wall.moveTo(0, 0)
    wall.lineTo(width, 0)
    wall.lineTo(width, b)
    wall.lineTo(0, a)
    wall.closePath()
    return boardFace(wall, 0.25, finish)
  })
  k.add(interior, back, finish, 0, 0, depth)
  for (const [x, h] of [
    [-0.125, a],
    [width + 0.125, b],
  ])
    k.box(interior, x, h / 2, depth / 2, 0.25, h, depth, finish)
  if (walk) {
    const ceiling = k.box(interior, width / 2, (a + b) / 2 + 0.5, depth / 2, width, 1, depth, 'trim')
    ceiling.updateMatrix()
    ceiling.matrixAutoUpdate = false
    ceiling.matrix.elements[1] = b - a
    ceiling.castShadow = false
  }
  for (let y = 12; y < Math.min(a, b) - 2; y += 14) {
    k.box(interior, width / 2, y, depth - board / 2, width, 0.875, board, 'oak', 0.07)
    for (const x of [board / 2, width - board / 2])
      k.box(interior, x, y, (depth - board) / 2, board, 0.875, depth - board, 'oak', 0.07)
    for (const [u, v] of bay.fronts)
      k.box(interior, (u + v) / 2 - from, y, board / 2, v - u, 0.875, board, 'oak', 0.07)
  }
  return interior
}

// A roller shade drawn up into its fabric-covered head, with any length of it let down.
function roller(k: Kit, frame: T.Object3D, width: number, y: number, z: number, drop = 0, x = 0) {
  const cloth = k.mat('shade', 'linen')
  k.box(frame, x, y, z, width, 3.4, 2.7, cloth, 1.2)
  const length = Math.max(1.2, drop)
  k.box(frame, x, y - 1.5 - length / 2, z, width - 0.8, length, 0.09, cloth)
  k.box(frame, x, y - 1.5 - length, z, width - 0.8, 0.7, 0.42, cloth, 0.15)
}

function wallScene(
  k: Kit,
  r: Room,
  w: Wall,
  walk: boolean,
  beyond?: (o: Opening) => Room | undefined,
  grilles: Item[] = [],
): Cut {
  const group = new T.Group(),
    lip = new T.Group()
  const doors: DoorMotion[] = []
  const origin = wallPoint(r, w, 0),
    normal = wallPoint(r, w, 0, -1)
  const media = r.floor === 'media',
    wood = outside(r)
  const finish: Tone = r.paint ?? (media ? 'night' : 'plaster'),
    trim: Tone = media ? 'pewter' : 'trim'
  const inward = w.side === 'N' || w.side === 'E' ? 1 : -1
  const total = wallLength(r, w)
  // Adjacent rooms share a finished-face coordinate. Keep both paint layers on their
  // own side in Walk so a neighbour's wall cannot hide a mirror or a mounted TV.
  const thickness = walk ? 0.25 : w.backRoom ? 2.125 : 4.25
  const shift = w.style === 'solid' ? (walk || w.backRoom ? -thickness / 2 : 2.1) : 0
  for (const g of [group, lip]) {
    g.position.set(origin.x + (normal.x - origin.x) * shift, r.y, origin.z + (normal.z - origin.z) * shift)
    g.rotation.y = alongX(w) ? 0 : -Math.PI / 2
    g.userData.pick = { type: 'room', id: r.id }
  }
  const end = Math.min(w.to ?? total, total)
  // A grille that reaches down to the floor stands between two ends of the baseboard.
  const ahead = wallPoint(r, w, 1)
  const gaps = grilles.flatMap((i) => {
    const [x, z] = [r.x + i.x - origin.x, r.z + i.z - origin.z],
      [a, b] = [ahead.x - origin.x, ahead.z - origin.z]
    const middle = x * a + z * b
    return Math.abs(x * b - z * a) < i.d + 1 ? [[middle - i.w / 2, middle + i.w / 2]] : []
  })
  if (w.style === 'bank') {
    const length = end - w.from,
      height = w.h ?? r.h
    const line = [
      { x: w.from, z: -inward * 4 },
      { x: w.from + length, z: -inward * 4 },
    ]
    blockWall(k, group, `bank:${r.id}:${w.side}:${w.from}`, inward === 1 ? line : line.reverse(), {
      height: height + 1,
      depth: 8,
    })
  } else if (w.fence) {
    boardFence(k, group, r, w)
  } else if (w.style === 'privacy' && r.ground) {
    slatScreen(k, group, r, w, w.from, end)
  } else if (w.style === 'aluminum' && r.chamfers) {
    railing(k, group, { x: w.from, z: 0 }, { x: end, z: 0 }, w.h ?? 36)
  } else if (w.style === 'privacy') {
    const length = end - w.from,
      height = w.h ?? 80
    const boards = Math.ceil(height / 5.5),
      sections = Math.ceil(length / 72)
    k.box(group, w.from + length / 2, height / 2, 0, length, height, 1, 'espresso')
    for (let j = 0; j < boards; j++)
      k.box(
        group,
        w.from + length / 2,
        ((j + 0.5) * height) / boards,
        0,
        length,
        height / boards - 0.19,
        1.55,
        k.tint('mocha', [1.18, 1.02, 1.3, 1.1, 0.94][j % 5]),
        0.12,
      )
    for (let n = 0; n <= sections; n++)
      k.box(
        group,
        w.from + (length * n) / sections,
        height / 2 + 0.6,
        0,
        3.5,
        height + 1.2,
        3.5,
        k.tint('mocha', 1.5, true),
      )
  } else if (w.style !== 'solid') {
    for (const { from, to, under } of spans(r, w)) {
      if (under > 0) continue
      const span = to - from,
        ht = w.h ?? 35,
        step = w.style === 'fence' ? 5 : 6
      const count = Math.ceil(span / step)
      const rail: Tone = w.style === 'aluminum' ? 'black' : wood ? 'walnut' : 'oak'
      const graded = r.lawnSlope || r.bank || r.ground
      const lift = (off: number) => {
        const p = wallPoint(r, w, off)
        return graded ? floorHeight(r, p.z, p.x) - r.y : 0
      }
      for (let n = 0; n < count; n++) {
        const start = from + (span * n) / count
        const rise = lift(start + span / count) - lift(start)
        k.box(
          group,
          start + span / count / 2,
          lift(start) + (ht + rise) / 2,
          0,
          w.style === 'fence' ? span / count - 0.11 : 1.2,
          ht + Math.abs(rise),
          1.3,
          w.style === 'aluminum' ? 'iron' : wood ? 'oak' : 'metal',
        )
      }
      const sections = Math.max(1, Math.ceil(span / 70))
      for (let n = 0; n <= sections; n++) {
        const x = from + (span * n) / sections
        k.box(group, x, ht / 2 + lift(x), 0, 3, ht, 3, rail)
      }
      const pieces = graded && !alongX(w) ? Math.ceil(span / 10) : 1
      for (let n = 0; n < pieces; n++) {
        const run = span / pieces
        const a = from + n * run,
          x = a + run / 2
        const rise = lift(a + run) - lift(a),
          y = lift(a) + rise / 2
        const length = Math.hypot(run, rise),
          angle = Math.atan2(rise, run)
        k.box(group, x, y + ht, 0, length, 2.1, 3.5, rail, pieces === 1 ? 0.71 : 0).rotation.z = angle
        k.box(group, x, y + 2.5, 0, length, 2.8, 2, rail).rotation.z = angle
      }
    }
  } else
    for (const s of spans(r, w)) {
      const span = s.to - s.from,
        c = s.from + span / 2
      const pitched = r.ceilingRise && w.h === undefined && s.top === r.h
      const height = (offset: number) => (pitched ? ceilingHeight(r, wallPoint(r, w, offset).z) - r.y : s.top)
      const left = height(s.from),
        right = height(s.to)
      const along = (offset: number) => wallPoint(r, w, offset).z - r.z
      const peak =
        pitched && r.ridge && !alongX(w) && along(s.from) < r.ridge.at && along(s.to) > r.ridge.at
          ? r.ridge.at - along(s.from)
          : undefined
      if (left === right && peak === undefined) {
        // Run on a little past the ceiling, so no daylight shows along the joint.
        const lap = walk && s.top === r.h ? 1.5 : 0
        k.box(group, c, (s.under + left + lap) / 2, 0, span, left + lap - s.under, thickness, finish)
      } else {
        const panel = k.geometry(`rake:${r.id}:${w.side}:${s.from}:${s.to}`, () => {
          const shape = new T.Shape()
          shape.moveTo(0, s.under)
          shape.lineTo(span, s.under)
          const lap = walk ? 1.5 : 0
          shape.lineTo(span, right + lap)
          if (peak !== undefined) shape.lineTo(peak, height(s.from + peak) + lap)
          shape.lineTo(0, left + lap)
          shape.closePath()
          return new T.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false })
        })
        k.add(group, panel, finish, s.from, 0, -thickness / 2)
      }
      if (!s.under) {
        let boards = [[s.from, s.to]]
        for (const [a, b] of gaps)
          boards = boards
            .flatMap(([from, to]) => [
              [from, Math.min(to, a)],
              [Math.max(from, b), to],
            ])
            .filter(([from, to]) => to - from > 0.1)
        if (finish !== 'gypsum')
          for (const [from, to] of boards)
            k.box(group, (from + to) / 2, 2.75, inward * (thickness / 2 + 0.32), to - from, 5.5, 0.64, trim)
        k.box(lip, c, 3.5, 0, span, 7, thickness, finish)
        k.box(lip, c, 7.15, 0, span, 0.32, thickness, trim)
      }
      if (!walk && left === right) k.box(group, c, left + 0.19, 0, span, 0.4, thickness, trim)
    }
  for (const o of w.openings) {
    if (o.off + o.w > total) continue
    if (o.kind === 'open') continue
    const frame = new T.Group()
    group.add(frame)
    frame.position.set(o.off + o.w / 2, o.sill, 0)
    frame.userData.pick = { type: 'opening', id: o.id }
    const { w: width, h } = o
    if (o.kind === 'door' && w.style === 'fence') {
      const dir = inward * (o.outward ? -1 : 1)
      const sign = o.hingeEnd ? -1 : 1
      const leaf = new T.Group()
      frame.add(leaf)
      leaf.userData.moves = true
      leaf.position.set(-sign * (width / 2 - 1.65), 0, dir * 1.35)
      doors.push({
        id: o.id,
        leaf,
        angle: (-dir * sign * Math.PI) / 2,
        reach: width + 8,
        ...wallPoint(r, w, o.off + width / 2),
        y: r.y,
      })
      const span = width - 3.8
      const stained = w.fence?.wood === 'dark'
      const boards = Math.ceil(span / 5)
      for (let j = 0; j < boards; j++)
        k.box(
          leaf,
          (sign * span * (j + 0.5)) / boards,
          h / 2,
          0,
          span / boards - 0.14,
          h - 2,
          1.15,
          stained ? 'redwood' : 'oak',
        )
      for (const y of [5, h - 5]) {
        k.box(leaf, (sign * span) / 2, y, dir, span, 3.5, 1.5, stained ? 'redwood' : 'walnut', 0.1)
        k.box(leaf, sign * 4.5, y, -dir * 0.7, 9, 1.75, 0.38, 'metal', 0.13)
        k.cylinder(leaf, 0, y, -dir * 0.6, 0.46, 3.8, 'metal')
      }
      k.box(
        leaf,
        (sign * span) / 2,
        h / 2,
        dir,
        Math.hypot(span - 3, h - 14),
        2.9,
        1.3,
        stained ? 'redwood' : 'walnut',
      ).rotation.z = sign * Math.atan2(h - 14, span - 3)
      const latch = sign * (span - 3)
      for (const face of [-1, 1]) {
        k.box(leaf, latch, 38, face * 2.35, 0.8, 6.5, 0.88, 'metal', 0.35)
        for (const y of [35, 41]) k.box(leaf, latch, y, face * 1.42, 0.83, 0.88, 2, 'metal', 0.18)
      }
      continue
    }
    if (o.bay) {
      for (const sign of [-1, 1]) k.box(frame, sign * (width / 2 + 0.47), h / 2, 0, 0.94, h, 3.5, 'oak', 0.06)
      k.box(frame, 0, h + 0.47, 0, width + 1.88, 0.94, 3.5, 'oak', 0.06)
      continue
    }
    if (isCloset(o)) {
      const depth = Math.max(0.25, o.recess)
      frame.position.z = inward * shift
      frame.scale.z = -inward * depth
      builtIn(k, frame, o, finish)
      if (o.kind === 'linen') {
        // Cased like the doors beside it.
        const casing = new T.Group()
        casing.position.set(o.off + width / 2, o.sill, 0)
        group.add(casing)
        for (const side of [-1, 1])
          k.box(
            casing,
            side * (width / 2 + 1.75),
            h / 2,
            inward * (thickness / 2 + 0.36),
            3.5,
            h,
            0.72,
            trim,
            0.08,
          )
        k.box(casing, 0, h + 2.6, inward * (thickness / 2 + 0.46), width + 8.4, 5, 0.92, trim, 0.08)
        // One small knob on the leaf nearer the end of the wall, beside the fold.
        const grip = new T.Group()
        grip.position.set(1.8, 36, inward * (shift - depth * 0.056))
        if (inward < 0) grip.rotation.y = Math.PI
        casing.add(grip)
        knob(k, grip, 0, 0, 0, 0.75)
      }
      const base = new T.Group()
      base.userData.pick = frame.userData.pick
      base.position.copy(frame.position)
      base.scale.copy(frame.scale)
      lip.add(base)
      k.box(base, 0, 0.3, 0.5, width, 0.6, 1, 'oat')
      k.box(base, 0, 3.5, 0.975, width, 7, 0.05, finish)
      for (const side of [-1, 1]) k.box(base, side * (width / 2 - 0.5), 3.5, 0.5, 1, 7, 1, finish)
      continue
    }
    if (o.kind === 'niche') {
      // Built into the wall above a painted ledge, and open up to the ceiling.
      const line = inward * shift
      const deep = o.recess + 0.25,
        middle = line + inward * (0.25 - deep / 2)
      k.box(frame, 0, h / 2, line - inward * o.recess, width, h, 0.5, finish)
      for (const side of [-1, 1]) k.box(frame, (side * width) / 2, h / 2, middle, 0.5, h, deep, finish)
      k.box(frame, 0, -0.5, middle, width, 1, deep, finish)
      if (walk)
        k.box(frame, 0, h + 0.5, middle, width, 1, deep, k.ceiling(r.ceiling ?? finish)).castShadow = false
      continue
    }
    if (o.kind === 'fireplace') {
      // Inset, with no freestanding hearth in the room's usable footprint.
      const front = new T.Group()
      front.position.z = (inward * thickness) / 2
      if (inward < 0) front.rotation.y = Math.PI
      frame.add(front)
      hearth(k, front, width, h)
      continue
    }
    // Windows sit back in the wall with painted returns. Doors have flat boards under a wider head.
    const pane = o.kind === 'window'
    const setback = pane ? o.recess || 2.8 : o.recess
    // The doors out of the theater are gray on its side and white on the other.
    const twoTone = media && o.kind === 'door'
    if (pane) {
      const middle = (-inward * setback) / 2
      for (const side of [-1, 1])
        k.box(frame, side * (width / 2 + 0.05), h / 2, middle, 0.3, h + 0.6, setback, finish)
      k.box(frame, 0, h + 0.05, middle, width + 0.6, 0.3, setback, finish)
      if (o.sill > 4) {
        const stool: Tone = r.floor === 'cork' ? 'maple' : trim
        const reach = setback + thickness / 2 + 1.5
        k.box(
          frame,
          0,
          -0.45,
          inward * (thickness / 2 + 1.5 - reach / 2),
          width + 3.4,
          0.95,
          reach,
          stool,
          0.16,
        )
        if (r.floor !== 'cork')
          k.box(frame, 0, -2.5, inward * (thickness / 2 + 0.36), width + 1.6, 3.1, 0.72, trim, 0.1)
      }
    } else {
      // A wall drawn at its real depth has a casing on each face and a jamb running between them.
      const deep = -inward * (w.thick ?? 0)
      const faces: [number, number, Tone][] = twoTone
        ? [
            [inward * 0.46, 0.85, trim],
            ...(o.raw ? [] : ([[-inward * 0.46, 0.85, 'trim']] as [number, number, Tone][])),
          ]
        : (deep ? [0, deep] : [0]).map((z) => [z, 1.7, trim])
      for (const [z, thick, tone] of faces) {
        for (const side of [-1, 1])
          k.box(frame, side * (width / 2 + 1.85), h / 2, z, 3.5, h, thick, tone, 0.1)
        k.box(frame, 0, h + 2.6, z * 1.3, width + (z === deep && deep ? 6.6 : 8.6), 5, thick * 1.3, tone, 0.1)
      }
      // In two halves, so each room lights its own side of the doorway.
      const reach = 2.6 + Math.abs(deep),
        halves = deep || twoTone ? [-1, 1] : [0]
      for (const part of halves) {
        const at = deep / 2 + (part * reach) / 4,
          depth = reach / halves.length
        const tone = twoTone && part !== inward ? 'trim' : trim
        for (const side of [-1, 1]) k.box(frame, side * (width / 2 + 0.2), h / 2, at, 0.5, h, depth, tone)
        k.box(frame, 0, h + 0.2, at, width + 0.8, 0.5, depth, tone)
      }
      // One carpet runs through. Only where tile meets it does a thin metal edge show, under the closed door.
      const next = deep ? beyond?.(o) : undefined
      if (next && next.floor !== r.floor) k.box(frame, 0, 0.05, -inward * 0.1, width, 0.22, 0.24, 'steel')
      if (o.raw) {
        const far = -inward,
          hinge = o.hingeEnd ? 1 : -1
        for (const side of [-1, 1])
          k.box(frame, side * (width / 2 + 0.75), h / 2, far * 0.42, 1.3, h, 0.8, 'trim', 0.05)
        k.box(frame, 0, h + 0.75, far * 0.42, width + 2.8, 1.3, 0.8, 'trim', 0.05)
        k.box(frame, hinge * (width / 2 - 0.12), h / 2, far * 0.82, 0.5, h, 0.24, 'black')
        k.box(frame, 0, h - 0.12, far * 0.82, width, 0.5, 0.24, 'black')
        k.box(frame, 0, 0.25, far * 1.5, width + 1.6, 0.6, 5.6, 'metal', 0.12)
        for (let n = 0; n < 5; n++)
          k.box(frame, 0, 0.58, far * (1.3 + n * 0.62), width + 1, 0.12, 0.2, 'iron')
        k.box(frame, 0, 0.6, 0, width, 0.7, 1, 'black')
        k.box(frame, 0, -3.5, far * 1.1, width + 5, 6.9, 2.4, 'cement')
      }
    }
    if (o.kind === 'window' || o.kind === 'glass' || o.kind === 'slider') {
      if (!pane) k.box(frame, 0, 0, 0, width + 2, 1.5, 7, 'almond')
      const vinyl: Tone = 'almond'
      const slider = o.kind === 'slider' ? sliderParts(w, o) : undefined
      if (slider) {
        const { half, moving, handle, travel } = slider
        const grip = handle - o.off - half,
          stile = 3.4
        // A fixed light and one that slides in front of it, each in a wide vinyl frame.
        const light = (on: T.Object3D, middle: number) => {
          k.box(on, middle, h / 2, 0, half - 1, h - 1, 0.32, 'glass')
          for (const sign of [-1, 1]) {
            k.box(on, middle + sign * (half - stile) * 0.5, h / 2, 0, stile, h, 1.16, vinyl)
            k.box(on, middle, h / 2 + sign * (h - stile) * 0.5, 0, half - stile * 2, stile, 1.16, vinyl)
          }
        }
        light(frame, travel / 2)
        const leaf = new T.Group()
        leaf.userData.moves = true
        leaf.position.z = inward * 1.35
        frame.add(leaf)
        light(leaf, -travel / 2)
        // The pull is part of the frame: a loop in the same cream on the stile at the side it closes against.
        k.box(leaf, grip, 44, inward * 0.68, 1.7, 8.2, 0.24, vinyl, 0.1)
        for (const end of [-1, 1])
          k.box(leaf, grip, 44 + end * 2.75, inward * 1.2, 0.95, 0.9, 1.1, vinyl, 0.2)
        k.box(leaf, grip, 44, inward * 1.72, 1.05, 6.6, 0.52, vinyl, 0.24)
        k.box(leaf, grip, 44, inward * 0.82, 0.42, 1.5, 0.12, 'white', 0.05)
        doors.push({ id: o.id, leaf, travel, ...wallPoint(r, w, moving + half / 2), y: r.y })
      } else {
        const back = -inward * setback
        k.box(frame, 0, h / 2, back, width, h, 0.4, o.frosted ? 'frosted' : 'glass')
        // One fixed light and one that slides in front of it, each in its own vinyl frame.
        const sash = (from: number, to: number, z: number, rail: number) => {
          for (const x of [from + rail / 2, to - rail / 2])
            k.box(frame, x, h / 2, z, rail, h - 2, 1, vinyl, 0.12)
          for (const y of [1 + rail / 2, h - 1 - rail / 2])
            k.box(frame, (from + to) / 2, y, z, to - from - rail * 2, rail, 1, vinyl, 0.12)
        }
        for (const side of [-1, 1]) k.box(frame, side * (width / 2 - 0.5), h / 2, back, 1, h, 2.6, vinyl, 0.1)
        for (const y of [0.5, h - 0.5]) k.box(frame, 0, y, back, width - 2, 1, 2.6, vinyl, 0.1)
        sash(-width / 2 + 1, 0.8, back - inward * 0.36, 1.5)
        sash(-0.8, width / 2 - 1, back + inward * 0.75, 1.7)
        k.box(frame, 0.1, h * 0.48, back + inward * 1.5, 0.8, 4.1, 0.7, 'white', 0.19)
        if (r.level === 'main') roller(k, frame, width - 0.3, h - 1.75, inward * -0.4)
      }
      if (o.roller !== undefined) roller(k, frame, width - 0.3, h - 1.75, inward * -0.4, h * o.roller)
      if (o.shade) {
        // A honeycomb shade between a dark head rail and a slim bottom rail.
        const front = -inward * 1.3
        const length = h * (o.shade === true ? 0.75 : o.shade)
        const folds = Math.max(2, Math.round((length - 2.3) / 0.8)),
          wide = width - 0.7
        const cells = k.geometry(`cells:${wide}:${folds}:${length}`, () => {
          const shape = new T.Shape()
          const y = (n: number) => (-n * (length - 2.3)) / (folds * 2)
          shape.moveTo(-0.15, 0)
          for (let n = 1; n <= folds * 2; n++) shape.lineTo(n % 2 ? -0.5 : -0.15, y(n))
          for (let n = folds * 2; n >= 0; n--) shape.lineTo(n % 2 ? 0.5 : 0.15, y(n))
          shape.closePath()
          return new T.ExtrudeGeometry(shape, { depth: wide, bevelEnabled: false }).translate(0, 0, -wide / 2)
        })
        k.add(frame, cells, k.mat('fabric', 'linen'), 0, h - 1.5, front).rotation.y = Math.PI / 2
        k.box(frame, 0, h - 0.8, front, wide, 1.6, 1.9, 'graphite', 0.12)
        k.box(frame, 0, h - length + 0.4, front, wide, 0.8, 1, 'fabric', 0.1)
      }
      if (o.kind === 'glass' || o.curtain) {
        // Over the slider, gray cloth hangs from a white track inside the opening and stops short of the TV side.
        const wide = width * (slider ? 0.68 : 0.396)
        pleats(
          k,
          frame,
          wide,
          h - (slider ? 2.4 : 1.2),
          slider ? (Math.sign(slider.travel) * (width - wide)) / 2 : -width * 0.292,
          h / 2 - (slider ? 0.6 : 0),
          inward * (slider ? 4.9 : 3.6),
          slider ? 'shedGray' : 'fabric',
          slider ? 15 : 11,
        )
        if (slider) k.box(frame, 0, h - 0.8, inward * 4.6, width - 0.4, 1.4, 2, 'white', 0.12)
        else k.box(frame, 0, h + 2, inward * 4, width + 4, 1.2, 1.2, 'metal')
      }
    } else if (o.kind === 'garage') {
      garageDoor(k, frame, width, h)
    } else {
      const dir = inward * (o.outward ? -1 : 1),
        edge = o.hingeEnd ? 1 : -1
      const leaf = new T.Group()
      leaf.userData.moves = true
      leaf.userData.pick = frame.userData.pick
      leaf.position.set((width / 2) * edge, 0.45, 0)
      const point = wallPoint(r, w, o.off + width / 2)
      const into = wallPoint(r, w, 0, o.outward ? -1 : 1),
        base = wallPoint(r, w, 0)
      doors.push({
        id: o.id,
        leaf,
        angle: dir * edge * T.MathUtils.degToRad(o.swing ?? 90),
        into: o.swing ? { x: into.x - base.x, z: into.z - base.z } : undefined,
        ...point,
        y: r.y,
      })
      const panel: Tone = media ? 'pewter' : 'trim'
      if (o.glazed) {
        const mid = (-edge * width) / 2,
          stile = width * 0.105
        for (const side of [-1, 1])
          k.box(leaf, mid + (side * (width - stile)) / 2, h / 2, 0, stile, h - 0.9, 1.5, panel)
        k.box(leaf, mid, h * 0.089, 0, width - 2 * stile, h * 0.178, 1.5, panel)
        k.box(leaf, mid, h * 0.949, 0, width - 2 * stile, h * 0.094, 1.5, panel)
        k.box(leaf, mid, h * 0.54, 0, width - 2 * stile, h * 0.724, 0.21, 'glass')
        roller(k, leaf, width - 2 * stile + 1.4, h * 0.886, inward * 1.9, 0, mid)
      } else if (w.street) {
        entryDoor(k, leaf, width, h, -edge, inward)
        // The porch keeps the sun off the door. Otherwise the edge of its shade cuts across the white paint.
        if (walk) {
          const shade = k.add(
            frame,
            k.geometry('door-shade', () => new T.PlaneGeometry(1, 1)),
            k.unseen(),
            -1.65,
            h / 2 + 3.1,
            -inward * 6.2,
          )
          shade.scale.set(width + 3.9, h + 8.2, 1)
          shade.receiveShadow = false
        }
      } else {
        // Flat recessed panels between stiles and rails, the same on both faces.
        const mid = (-edge * width) / 2,
          stile = 4.4
        // A door painted differently on each side is drawn as two halves.
        for (const [face, tone] of (twoTone
          ? [
              [inward, panel],
              [-inward, o.raw ? 'utilityDoor' : 'trim'],
            ]
          : [[0, panel]]) as [number, Tone][]) {
          const part = face ? 0.5 : 1
          const slab = (x: number, y: number, w: number, h: number, d: number, r?: number) =>
            k.box(leaf, x, y, (face * d) / 4, w, h, d * part, tone, r)
          slab(mid, h / 2, width - 2, h - 2, 0.7)
          for (const side of [-1, 1])
            slab(mid + (side * (width - stile)) / 2, h / 2, stile, h - 0.9, 1.4, 0.07)
          for (const [at, tall] of [
            [h - 0.45 - stile / 2, stile],
            ...(o.single
              ? [[4.95, 9]]
              : [
                  [38.5, 5],
                  [4.45, 8],
                ]),
          ])
            slab(mid, at, width - stile * 2, tall, 1.4, 0.07)
          // A sloped edge eases each panel in from its frame. A bare step is thinner than a pixel from across a
          // room and breaks up into dashes.
          const rail = h - 0.45 - stile
          const insets = k.geometry(`door-insets:${width}:${h}:${face}:${o.single ?? ''}`, () =>
            mergeGeometries(
              (face ? [face] : [1, -1]).flatMap((side) =>
                (o.single
                  ? [[9.45, rail]]
                  : [
                      [8.45, 36],
                      [41, rail],
                    ]
                ).map(([low, high]) => {
                  const deep = o.single ? 0.6 : 1
                  const panel = molded(k, width - stile * 2 + 0.2, high - low + 0.2, [
                    [0, 0.012],
                    [0.72 * deep, -0.3 * deep],
                    [0.9 * deep, -0.34 * deep],
                  ]).clone()
                  if (side < 0) panel.rotateY(Math.PI)
                  return panel.translate(0, (low + high) / 2, side * 0.7)
                }),
              ),
            )!,
          )
          k.add(leaf, insets, tone, mid, 0, 0)
        }
      }
      if (o.flap) {
        k.box(leaf, (-edge * width) / 2, 14.2, 0, 8, 8.4, 2.1, 'trim', 0.2)
        k.box(leaf, (-edge * width) / 2, 14.2, 0, 6, 6.4, 2.3, 'black')
      }
      if (o.acoustic) {
        const panel = new T.Group()
        const size = Math.min(23, width * 0.78, h * 0.33)
        panel.position.set((-edge * width) / 2, h * 0.63 - size / 2, inward * 1.64)
        panel.rotation.y = inward === 1 ? 0 : Math.PI
        k.acousticPanel(panel, size, size, 1.5)
        leaf.add(panel)
      }
      if (w.street || o.glazed) k.box(frame, 0, 0.4, 0, width, 0.83, 4.6, 'steel', 0.12)
      const knob = k.geometry('round-knob', () => new T.SphereGeometry(1, 24, 16))
      // The front door has its own lock and handle.
      for (const sign of w.street && !o.glazed ? [] : [-1, 1]) {
        const x = -edge * (width - 3.6)
        k.cylinder(leaf, x, 36, sign * 0.9, 1.29, 0.4, 'steel').rotation.x = Math.PI / 2
        k.cylinder(leaf, x, 36, sign * 1.48, 0.49, 0.97, 'steel').rotation.x = Math.PI / 2
        k.add(leaf, knob, 'steel', x, 36, sign * 2.37).scale.set(1.1, 1.1, 0.95)
      }
      frame.add(leaf)
    }
  }
  return { group, lip, normal: new T.Vector3(normal.x - origin.x, 0, normal.z - origin.z), doors }
}

function stairsScene(k: Kit, doc: Project, s: Stair, walk: boolean) {
  const group = new T.Group()
  group.userData.pick = { type: 'stair', id: s.id }
  const bottom = doc.rooms.find((r) => r.id === s.low)!,
    end = doc.rooms.find((r) => r.id === s.high)!
  const c = center(flightBox(s)),
    step = s.run / treads(s),
    heightDiff = end.y - (s.drop ?? 0) - bottom.y,
    rise = heightDiff / s.count
  // Height gained per inch of run, measured along the front edges of the steps.
  const pitch = s.flush ? rise / step : heightDiff / s.run
  const exterior = outside(bottom)
  const front = bottom.level === 'front'
  const pad = landingDepth(s),
    guard = s.guard ?? (exterior ? 'none' : 'both')
  const sides = guard === 'none' ? [] : guard === 'both' ? [-1, 1] : [guard === 'left' ? 1 : -1]
  const pavers = s.finish === 'pavers'
  const tread =
    s.finish === 'carpet'
      ? k.floor('carpet')
      : pavers
        ? 'pavers'
        : s.finish === 'stone'
          ? 'stone'
          : s.finish === 'deck'
            ? k.floor('deck')
            : s.finish === 'wood'
              ? front
                ? 'redwood'
                : bottom.paint === 'gypsum'
                  ? 'flooring'
                  : 'oak'
              : exterior
                ? 'oak'
                : bottom.floor === 'media'
                  ? 'oat'
                  : 'walnut'
  const enclosed = walk && s.enclosed
  const overBay = doc.rooms.some((r) => r.walls.some((w) => w.openings.some((o) => o.bay?.stair === s.id)))
  const descending = doc.stairs.find((other) => other.id === s.splitWith)
  const ascending = doc.stairs.find((other) => other.splitWith === s.id)
  const deckRail = s.finish === 'deck' && sides.length > 0
  const start = -(s.run + pad) / 2
  const railTone = exterior && !front ? 'railBlack' : 'trim'
  // Carpeted treads reach the wall that runs on beside them.
  const flank = wallBeside(doc, s)
  const more = flank ? s.z - flank.line - wallFace : 0
  // A thin finish on the two stair walls keeps the adjacent floor edges behind the plaster.
  const sideOffset = s.w / 2 + (s.matchPath ? -2.5 : deckRail ? 1.15 - s.rail / 2 : 2.25)
  const header = stairHeader(doc, s)
  const beside = footWall(s)
  // Bare drywall and worn plywood in the garage.
  const rough = bottom.paint === 'gypsum'
  const stairTop = (x: number, high: boolean) => {
    if (!high && header !== undefined) return header - bottom.y
    const dir = backwards(s) ? -1 : 1
    const z = horizontal(s) ? c.z - dir * x : c.z + dir * (high ? -start : start)
    return ceilingHeight(high ? end : bottom, z) - bottom.y
  }
  if (enclosed) {
    // Carry the upper ceiling level to the foot of the flight, then drop straight
    // down to the header, which stays level under the tilted entry ceiling.
    const top = stairTop(0, true)
    k.box(group, 0, top + 1, 0, s.w, 2, s.run + pad, k.ceiling(end.ceiling ?? 'trim')).castShadow = false
    const drop = k.geometry(`drop-${s.id}`, () => {
      const box = new T.BoxGeometry(s.w, 1, 0.25)
      const pos = box.attributes.position
      for (let n = 0; n < pos.count; n++)
        pos.setY(n, pos.getY(n) > 0 ? top + 1 : stairTop(pos.getX(n), false))
      box.computeVertexNormals()
      return box
    })
    // On the stair side of the wall above the header, so its pitched top edge stays covered.
    k.add(group, drop, bottom.paint ?? 'plaster', 0, 0, start + (header === undefined ? -0.125 : 0.15))
    if (s.splitWith && s.up === 'W') {
      // Finish the narrow offset between the hall and stair widths, above the
      // landing rather than across its open walking line.
      const offset = s.z - end.z
      if (offset > 0)
        k.box(
          group,
          -(s.w + offset) / 2,
          (top + heightDiff) / 2,
          -start + 0.125,
          offset,
          top - heightDiff,
          0.25,
          end.paint ?? 'plaster',
        )
    }
  }
  if (walk && s.inset !== undefined && s.up === 'E') {
    // The upper floor projects slightly past the lower room. Finish its edge, then
    // return up to the entry ceiling without running a beam across the top step.
    const over = doc.rooms.find((r) => r.level === 'upper' && inside(r, { x: s.x, z: c.z }))
    const jamb = bottom.x + bottom.w
    const open = stairShaft(s, bottom)
    const edge = open ? s.x : Math.max(jamb, Math.min(end.x, over ? over.x + over.w : jamb))
    const soffit = (z: number) => header ?? ceilingHeight(end, z)
    const low = bottom.y + bottom.h,
      high = soffit(c.z)
    if (edge > jamb)
      k.box(
        group,
        0,
        bottom.h + 1,
        (edge + jamb) / 2 - c.x,
        s.w,
        2,
        edge - jamb,
        bottom.ceiling ?? (bottom.floor === 'media' ? 'night' : 'trim'),
      )
    if (high > low && end.x > edge) {
      const reach = end.x - edge
      const gap = ascending ? s.z - ascending.z - ascending.w : 0
      const width = s.w + gap
      const lid = k.box(
        group,
        gap / 2,
        soffit(c.z - gap / 2) - bottom.y + 1,
        edge + reach / 2 - c.x,
        width,
        2,
        reach,
        k.ceiling(end.ceiling ?? 'trim'),
      )
      lid.updateMatrix()
      lid.matrixAutoUpdate = false
      if (header === undefined) lid.matrix.elements[1] = (-width * (end.ceilingRise ?? 0)) / end.d
      lid.castShadow = false
      const returnHeight = soffit(c.z + s.w / 2) - low
      k.box(
        group,
        gap / 2,
        bottom.h + returnHeight / 2,
        edge - c.x + 0.125,
        width,
        returnHeight,
        0.25,
        'plaster',
      )
      for (const sign of [-1, 1]) {
        if (ascending && sign === 1) continue
        const height = soffit(c.z - (sign * s.w) / 2) - low
        k.box(
          group,
          sign * (s.w / 2 + 0.125),
          bottom.h + height / 2,
          edge + reach / 2 - c.x,
          0.25,
          height,
          reach,
          'plaster',
        )
      }
      if (ascending && returnHeight > 24) {
        // A small print in a wide white mat and a muted gray-teal frame.
        const y = bottom.h + 12.6,
          x = 1.2
        const z = edge - c.x
        k.box(group, x, y, z + 0.77, 12.4, 15.9, 1, 'dusk', 0.1)
        k.box(group, x, y, z + 1.27, 11, 14.5, 0.04, 'white')
        if (s.artwork) {
          const print = k.add(
            group,
            k.geometry('picture', () => new T.PlaneGeometry()),
            k.painting(s.artwork),
            x,
            y,
            z + 1.31,
          )
          print.scale.set(7.2, 8.15, 1)
        }
      }
    }
  }
  group.position.set(c.x, bottom.y, c.z)
  group.rotation.y = (horizontal(s) ? Math.PI / 2 : 0) + (backwards(s) ? Math.PI : 0)
  const porch = porchBox(s)
  if (porch) {
    // The rail on the open side runs back to the front of the room that stands forward beside the door.
    const beside = doc.rooms.find(
      (r) =>
        r !== end &&
        r.level === end.level &&
        r.z < end.z &&
        r.x > porch.x &&
        r.x - forwardWall(r) <= porch.x + porch.w + 6,
    )
    frontPorch(k, group, s, heightDiff, pad, (beside ?? end).z - c.z)
    return group
  }
  if (s.finish === 'block') {
    blockSteps(k, group, s, rise, step, start)
    return group
  }
  // The rebuilt deck has composite boards all the way down.
  const boarded = s.finish === 'deck' && !!end.chamfers
  if (boarded) deckTreads(k, group, s, rise, step, start)
  for (let n = 0; n < treads(s); n++) {
    const z = step * (n + 0.5) + start,
      height = (n + 1) * rise
    if (boarded) break
    if (pavers) {
      const blocks = Math.max(1, Math.round(s.w / 24))
      const block = s.w / blocks
      for (let j = 0; j < blocks; j++) {
        const x = (j + 0.5) * block - s.w / 2
        k.box(group, x, height / 2, z, block - 0.18, height - 0.25, step, 'pavers', 0.18)
        k.box(
          group,
          x,
          height - 0.71,
          z - 0.36,
          block - 0.12,
          1.42,
          step + 0.72,
          (n + j) % 3 ? 'pavers' : 'stone',
          0.16,
        )
      }
    } else if (s.finish === 'carpet') {
      const nose = 1.15,
        thick = 1.45
      const tall = Math.max(0.1, overBay ? rise : height)
      k.carpet(group, more / 2, height - tall / 2, z, s.w + more, tall, step)
      k.carpet(group, more / 2, height - thick / 2 + 0.02, z - nose / 2, s.w + more, thick, step + nose, 0.67)
    } else {
      k.box(
        group,
        0,
        overBay ? height - rise / 2 : height / 2,
        z,
        s.w,
        Math.max(0.1, Math.abs(overBay ? rise : height)),
        step,
        s.finish === 'deck'
          ? tread
          : s.finish === 'stone'
            ? 'stone'
            : front
              ? 'redwood'
              : exterior
                ? 'teak'
                : rough
                  ? 'redwood'
                  : 'ivory',
      )
      const nose = 0.9,
        thick = 0.81
      k.box(group, 0, height - thick / 2 + 0.02, z - nose / 2, s.w, thick, step + nose, tread, thick * 0.46)
    }
    for (const dir of sides) {
      const side = dir * sideOffset
      if (front) {
        for (const slot of [-0.25, 0.25])
          k.box(group, side, height + 15, z + step * slot, 1.8, 32, 1.7, 'siding')
        if (n === 0 || n === treads(s) - 1)
          k.box(group, side, (height + 34) / 2, z, 3.6, height + 34, 3.6, 'siding')
      } else if (deckRail) {
        for (const offset of [-0.25, 0.25]) {
          const post = (n === 0 && offset < 0) || (n === treads(s) - 1 && offset > 0)
          const tall = 36 + rise * (offset - 0.5)
          k.box(
            group,
            side,
            height + tall / 2,
            z + step * offset,
            post ? 2.3 : 0.9,
            tall,
            post ? 2.3 : 0.9,
            'black',
            0.12,
          )
        }
      } else if (exterior) k.box(group, side, height + 16, z, 1.1, 32, 1.1, 'black')
    }
  }
  if (boarded) return group
  if (s.flush) {
    // The last riser, and the edge of the upper floor rounded over it.
    if (rough) k.box(group, 0, heightDiff - rise / 2, start + s.run + 0.12, s.w, rise, 0.4, 'redwood')
    else k.carpet(group, more / 2, heightDiff - rise / 2, start + s.run + 0.12, s.w + more, rise, 0.4)
    if (end.floor === 'carpet')
      k.carpet(group, more / 2, heightDiff - 0.71, start + s.run - 0.575, s.w + more, 1.45, 1.15, 0.67)
    else
      k.box(group, more / 2, heightDiff - 0.45, start + s.run - 0.3, s.w + more, 0.96, 1.9, 'flooring', 0.4)
  }
  if (pad) {
    k.box(group, 0, heightDiff / 2, s.run / 2, s.w, Math.max(0.1, Math.abs(heightDiff)), pad, tread)
    if (s.turn) {
      const endZ = (s.run + pad) / 2 + 2.25
      k.box(group, 0, (heightDiff + 33) / 2, endZ, s.w, heightDiff + 33, 4.5, bottom.paint ?? 'plaster')
      // End flush with the flight so the cap cannot poke through the adjoining wall.
      k.box(group, 0, heightDiff + 34, endZ, s.w, 2, 4.5, railTone, 0.4)
    }
  }
  for (const dir of sides) {
    const side = dir * sideOffset
    // The two flights meet a single sloping, white-capped knee wall. The opening
    // above it ends at the face of the upper floor, not at the entry threshold.
    if (descending && dir === 1) {
      const edge = s.w / 2
      const lower = doc.rooms.find((r) => r.id === descending.low)!
      const level = wallBeside(doc, descending)
      const gap = level ? level.line + wallFace - c.z - edge : descending.z - s.z - s.w
      const above = doc.rooms.find(
        (r) => r.level === end.level && inside(r, { x: descending.x, z: descending.z + descending.w / 2 }),
      )
      const past = stairShaft(descending, lower) ? descending.x : undefined
      const opening = Math.min(
        s.run,
        Math.max(0, bottom.x - (past ?? (above ? above.x + above.w : descending.x))),
      )
      const reveal = Math.min(descending.run, Math.max(0, bottom.x - (past ?? lower.x + lower.w)))
      const run = walk ? opening : s.run
      const lead = 0,
        climb = pitch * (run + lead),
        post = s.flush ? 36.2 : 33
      const divider = k.geometry(`banister-${s.id}`, () => {
        const shape = new T.Shape()
        shape.moveTo(-lead, 0)
        shape.lineTo(-lead, post)
        shape.lineTo(run, post + climb)
        shape.lineTo(run, 0)
        shape.closePath()
        return new T.ExtrudeGeometry(shape, { depth: gap - 0.08, bevelEnabled: false })
      })
      k.add(group, divider, 'plaster', edge + gap - 0.08, 0, start).rotation.y = -Math.PI / 2
      k.box(
        group,
        edge + gap / 2,
        post + 0.95 + climb / 2,
        start + (run - lead) / 2 - 0.5,
        gap + 2.2,
        0.85,
        Math.hypot(run + lead, climb) + 2.4,
        'trim',
        0.12,
      ).rotation.x = -Math.atan2(pitch, 1)
      // A band under the cap, then the plain post down to its own block of skirting.
      k.box(
        group,
        edge + gap / 2,
        post - 0.75 + climb / 2,
        start + (run - lead) / 2 - 0.3,
        gap + 1.2,
        2.7,
        Math.hypot(run + lead, climb) + 1.2,
        'trim',
        0.06,
      ).rotation.x = -Math.atan2(pitch, 1)
      k.box(group, edge + gap / 2, 2.75, start - lead + 0.5, gap + 1.3, 5.5, 2.3 + lead, 'trim', 0.08)
      const foot = lower.y - bottom.y
      k.box(group, edge + gap / 2 - 0.04, foot / 2, start + reveal / 2, gap - 0.08, -foot, reveal, 'night')
      if (walk) {
        const low = stairTop(edge, false),
          high = stairTop(edge, true)
        const rear = k.geometry(`stair-return-${s.id}`, () => {
          const shape = new T.Shape()
          shape.moveTo(0, high)
          shape.lineTo(s.run, high)
          shape.lineTo(s.run, 0)
          shape.lineTo(opening, 0)
          shape.lineTo(opening, low)
          shape.lineTo(0, low)
          shape.closePath()
          return new T.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false })
        })
        k.add(group, rear, 'plaster', edge + 0.05, 0, start).rotation.y = -Math.PI / 2
        // The back of it carries on from the lower room's own wall, in the same paint, up to the sloping boards.
        const far = level ? s.x + s.run - level.from : reveal
        const dark = k.geometry(`stair-reverse-${s.id}`, () => {
          const shape = new T.Shape()
          shape.moveTo(0, foot)
          shape.lineTo(0, post - 2)
          shape.lineTo(far, post - 2 + pitch * far)
          shape.lineTo(far, foot)
          shape.closePath()
          return new T.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false })
        })
        k.add(
          group,
          dark,
          lower.paint ?? (lower.floor === 'media' ? 'night' : 'plaster'),
          edge + gap,
          0,
          start,
        ).rotation.y = -Math.PI / 2
        // Off that line it stands an inch proud of the lower room's wall, and its edge is painted like the room.
        if (!level)
          k.box(
            group,
            edge + gap - 0.44,
            foot + lower.h / 2,
            start + reveal + 0.05,
            1.12,
            lower.h,
            0.14,
            'night',
          )
      }
      continue
    }
    if (rough) {
      // A drywall half wall under a broad white board, which bends where the steps meet the landing.
      const from = s.guardFrom ?? 0,
        slope = heightDiff / s.run
      const top = (at: number) => 33 + Math.min(at, s.run) * slope
      const half = k.geometry(`guard-${s.id}-${dir}`, () =>
        boardFace(
          new T.Shape([
            new T.Vector2(from, 0),
            new T.Vector2(s.run + pad, 0),
            new T.Vector2(s.run + pad, top(s.run)),
            new T.Vector2(s.run, top(s.run)),
            new T.Vector2(from, top(from)),
          ]),
          4.5,
          'gypsum',
        ),
      )
      k.add(group, half, 'gypsum', side + 2.25, 0, start).rotation.y = -Math.PI / 2
      k.box(group, side, top(from) / 2, start + from - 0.4, 6.2, top(from) + 0.6, 0.8, 'trim', 0.06)
      // The bare foundation shows along the wall on the other side.
      const footing = heightDiff + 5.5
      k.box(group, -dir * (s.w / 2 - 0.5), footing / 2, 0, 1, footing, s.run + pad, 'cement')
      const tilt = Math.atan(slope)
      for (const [a, b, angle] of [
        [from - 0.8, s.run, tilt],
        [s.run, s.run + pad, 0],
      ]) {
        const long = (b - a) / Math.cos(angle)
        const cap = new T.Group()
        cap.position.set(side, 33 + (angle ? ((a + b) / 2) * slope : s.run * slope), start + (a + b) / 2)
        cap.rotation.x = -angle
        group.add(cap)
        k.box(cap, 0, 0.5, 0, 8, 1, long + 0.5, 'trim', 0.12)
        for (const x of [-1, 1]) k.box(cap, x * 2.7, -2.2, 0, 0.8, 4.5, long, 'trim', 0.08)
      }
      continue
    }
    if (!exterior && !ascending) {
      const depth = enclosed ? 0.25 : 4.5
      const finish = bottom.paint ?? (bottom.floor === 'media' ? 'night' : 'plaster')
      const guard = k.geometry(`guard-${s.id}-${dir}`, () => {
        const shape = new T.Shape()
        shape.moveTo(0, overBay ? -rise : 0)
        shape.lineTo(0, enclosed ? stairTop((dir * s.w) / 2, true) : 33)
        shape.lineTo(s.run, enclosed ? stairTop((dir * s.w) / 2, true) : 33 + heightDiff)
        shape.lineTo(s.run, overBay ? heightDiff - rise : 0)
        shape.closePath()
        return boardFace(shape, depth, finish)
      })
      k.add(
        group,
        guard,
        finish,
        dir * (s.w / 2 + depth / 2) + depth / 2 - (enclosed ? dir * wallFace : 0),
        0,
        start,
      ).rotation.y = -Math.PI / 2
    }
    if (pad && !(s.turn && (s.turn === 'right' ? dir === -1 : dir === 1))) {
      k.box(
        group,
        side,
        (heightDiff + 33) / 2,
        s.run / 2,
        4.5,
        Math.abs(heightDiff + 33),
        pad,
        front ? 'siding' : (bottom.paint ?? 'plaster'),
      )
      k.box(group, side, heightDiff + 34, s.run / 2, 4.8, 2, pad, railTone, 0.37)
    }
    const mounted = !!(ascending || descending)
    // Full-height drywall stops at the room's wall. Only the half wall carries on past it.
    const skip = beside ? (s.inset ?? 0) : 0
    if (ascending) {
      // The house's light paint runs down to the treads, and on along the stair side of the half wall.
      k.box(
        group,
        dir * (s.w / 2 - 0.125),
        bottom.h / 2,
        skip / 2,
        0.25,
        bottom.h,
        s.run - skip,
        end.paint ?? 'plaster',
      )
      if (beside)
        k.box(
          group,
          // In one plane with the wall above, so both take the light traced for it.
          dir * (s.w / 2 - 0.125),
          (s.footWall!.h - 4.5) / 2,
          start + skip / 2 + 0.06,
          0.25,
          s.footWall!.h - 4.5,
          skip - 0.1,
          end.paint ?? 'plaster',
        )
    }
    const grip = dir * (s.w / 2 - s.rail + 1)
    // The rail keeps an even height over the front edges of the steps.
    const hold = s.flush ? rise + 31.6 : 34,
      gain = s.flush ? heightDiff - rise : heightDiff
    // On the way down to the lower room the rail runs the whole flight, to the end of the half wall.
    const [foot, head] = ascending ? [0, 0.95] : [skip / s.run, 1]
    if (mounted) {
      const part = (t: number) => foot + (head - foot) * t
      for (const t of [0.09, 0.5, 0.91].map(part)) {
        const along = start + s.run * t
        k.box(
          group,
          dir * (s.w / 2 - s.rail / 2),
          hold - 2.2 + gain * t,
          along,
          s.rail,
          0.55,
          0.55,
          'steel',
          0.16,
        )
        k.box(group, grip, hold - 1.1 + gain * t, along, 0.55, 2.6, 0.55, 'steel', 0.16)
      }
      for (const n of [foot, head])
        k.box(
          group,
          (dir * (s.w - s.rail)) / 2,
          hold + gain * n,
          start + s.run * n,
          s.rail,
          2,
          2,
          'trim',
          0.42,
        )
    }
    const rail = k.box(
      group,
      mounted ? grip : enclosed ? dir * (s.w / 2 - 1.45) : side,
      (gain * (foot + head)) / 2 + (deckRail ? 36 : hold),
      start + (s.run * (foot + head)) / 2,
      mounted ? 2 : exterior || enclosed ? 2.3 : 4.8,
      mounted ? 2 : 2.3,
      Math.hypot(s.run, gain) * (head - foot),
      railTone,
      0.55,
    )
    rail.rotation.x = -Math.atan2(gain, s.run)
  }
  return group
}

// Short capped half wall beside the bottom steps, like the end of a banister.
function halfWall(k: Kit, scene: T.Scene, low: Room, s: Stair, b: Rect) {
  const { h } = s.footWall!
  const c = center(b)
  const tone: Tone = low.paint ?? (low.floor === 'media' ? 'night' : 'plaster')
  const wall = new T.Group()
  wall.position.set(c.x, low.y, c.z)
  wall.userData.pick = { type: 'stair', id: s.id }
  scene.add(wall)
  k.box(wall, 0, (h - 5) / 2, 0, b.w, h - 5, b.d, tone)
  // The boards match the door trim: a thin cap standing proud of a four-inch band.
  const trim: Tone = low.floor === 'media' ? 'pewter' : 'trim'
  k.box(wall, -0.3, 2.75, 0, b.w + 0.6, 5.5, b.d + 1.2, trim, 0.12)
  k.box(wall, -0.35, h - 3.15, 0, b.w + 0.7, 4.8, b.d + 1.4, trim, 0.06)
  k.box(wall, -0.6, h - 0.375, 0, b.w + 1.2, 0.75, b.d + 2.6, trim, 0.1)
}

// How thick the short outside wall is where a front room stands forward beside the door.
const forwardWall = (r: Room) =>
  r.walls.find((w) => w.side === 'W' && w.siding && !w.from && w.to)?.thick ?? 0

// The sidewalk, curb and street, which fall to the south along the front of the lot, and the joints in the drive.
// On a walk they carry on past the lot, so the street doesn't end in view.
function street(k: Kit, scene: T.Scene, drive: Room, lawn: Room, start: number, beyond: number) {
  const edge = drive.z,
    end = lawn.x + lawn.w
  const [low, high] = [drive.x, drive.x + drive.w].map((x) => floorHeight(drive, edge + 0.5, x))
  const lean = Math.atan2(high - low, drive.w)
  const at = (x: number) => low + (x - drive.x) * Math.tan(lean)
  const strip = (
    from: number,
    to: number,
    z0: number,
    z1: number,
    lift: number,
    thick: number,
    tone: Tone | T.Material,
  ) => {
    const x = (from + to) / 2
    const slab = k.box(
      scene,
      x,
      at(x) + lift - thick / 2,
      (z0 + z1) / 2,
      (to - from) / Math.cos(lean),
      thick,
      z1 - z0,
      tone,
    )
    slab.rotation.z = lean
    return slab
  }
  // Bark along the foot of the wall, with its texture laid out in inches.
  const bed = strip(drive.x + drive.w, end, edge, lawn.z + 48, 0.7, 5, k.floor('mulch'))
  bed.geometry = k.geometry(`street-bed:${lawn.id}`, () => {
    const box = new T.BoxGeometry()
    const uv = box.attributes.uv
    for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) * bed.scale.x, uv.getY(n) * bed.scale.z)
    return box
  })
  const [from, to] = [start - beyond, end + beyond]
  strip(from, to, edge - 60, edge, 0, 5, 'concrete')
  strip(from, to, edge - 67, edge - 60, 0, 8, 'concrete')
  strip(from, to, edge - 84, edge - 67, -5.4, 4, 'concrete')
  strip(from, to, edge - 420, edge - 84, -5, 4, 'asphalt')
  const cuts: [V3, V3][] = []
  for (let x = from + 30; x < to; x += 60)
    cuts.push([
      [x / Math.cos(lean), -0.04, edge - 30],
      [0.4, 0.2, 60],
    ])
  const joints = k.add(
    scene,
    gather(k, `walk-joints:${from}:${to}`, () => new T.BoxGeometry(), cuts),
    'smoke',
    0,
    at(0),
    0,
  )
  joints.rotation.z = lean
  // Joints across the driveway, and one down the middle.
  const height = (x: number, z: number) => floorHeight(drive, z, x) + 0.03
  for (const z of [0.19, 0.42, 0.66].map((n) => drive.z + drive.d * (1 - n))) {
    const joint = k.box(
      scene,
      drive.x + drive.w / 2,
      height(drive.x + drive.w / 2, z),
      z,
      drive.w - 1,
      0.12,
      0.5,
      'smoke',
    )
    joint.rotation.z = Math.atan2(height(drive.x + drive.w, z) - height(drive.x, z), drive.w)
  }
  const middle = drive.x + drive.w / 2,
    count = Math.ceil(drive.d / 24)
  for (let n = 0; n < count; n++) {
    const [a, b] = [n, n + 1].map((m) => drive.z + (drive.d * m) / count)
    const [y0, y1] = [height(middle, a), height(middle, b)]
    k.box(
      scene,
      middle,
      (y0 + y1) / 2,
      (a + b) / 2,
      0.45,
      0.12,
      Math.hypot(b - a, y1 - y0),
      'smoke',
    ).rotation.x = -Math.atan2(y1 - y0, b - a)
  }
}

function streetEdge(k: Kit, scene: T.Scene, drive: Room, lawn: Room, walk: boolean, side?: Room) {
  const curb = floorHeight(drive, drive.z)
  const start = side?.x ?? drive.x - 30
  const width = lawn.x + lawn.w - start
  k.box(scene, start + width / 2, curb - 2, drive.z - 22, width, 4, 44, 'concrete')
  for (let x = start + 6; x < lawn.x + lawn.w; x += 52)
    k.box(scene, x, curb + 0.03, drive.z - 22, 0.43, 0.08, 44, 'stone')
  const edge = lawn.x,
    front = lawn.z
  const height = lawn.y - curb
  if (height <= 0) return
  // One continuous wall: along the sidewalk, around the corner and up the driveway until the grades meet.
  const corner = Array.from({ length: 5 }, (_, n) => {
    const angle = (n * Math.PI) / 8
    return { x: edge + 28 - 25 * Math.sin(angle), z: front + 28 - 25 * Math.cos(angle) }
  })
  const base = new T.Group()
  base.position.y = curb
  scene.add(base)
  const far = front + drive.d - 56
  const straight = (from: Point, to: Point) =>
    [0.02, 0.34, 0.67, 0.98].map((t) => ({
      x: from.x + (to.x - from.x) * t,
      z: from.z + (to.z - from.z) * t,
    }))
  blockWall(
    k,
    base,
    `street:${lawn.id}`,
    [
      { x: edge + lawn.w, z: front + 3 },
      ...straight({ x: edge + lawn.w, z: front + 3 }, corner[0]),
      ...corner,
      ...straight(corner[4], { x: edge + 3, z: far }),
      { x: edge + 3, z: far },
    ],
    {
      height: height + 1,
      depth: 8,
      ground: (p) => (p.z > front + 29 ? floorHeight(drive, p.z) - curb : 0),
    },
  )
  const gate = side?.walls.find((w) => w.side === 'N' && w.style === 'fence')
  if (side && gate) {
    if (!walk) scene.add(wallScene(k, side, gate, true).group)
    if (side.y > drive.y)
      k.box(
        scene,
        (drive.x + side.x) / 2,
        (side.y + drive.y) / 2,
        side.z + 1,
        drive.x - side.x,
        side.y - drive.y,
        2,
        'stone',
      )
  } else {
    for (let j = 0; j < 13; j++)
      k.box(scene, drive.x - 2.5 - j * 4.4, drive.y + 30, drive.z + drive.d, 4.25, 60, 1.25, 'oak')
  }
}

type Clad = (
  k: Kit,
  face: T.Group,
  from: number,
  to: number,
  under: number,
  top: number,
  out?: number,
) => void
// Courses stay level from one wall to the next.
const cladding =
  (type: 'shakes' | 'laps'): Clad =>
  (k, face, from, to, under, top, out = -1) => {
    if (to <= from || top <= under) return
    const w = to - from,
      h = top - under
    const phase = (((face.position.y + under) % 160) + 160) % 160
    const slab = k.geometry(`${type}:${w.toFixed(2)}:${h.toFixed(2)}:${phase.toFixed(2)}`, () => {
      const box = new T.BoxGeometry(w, h, 0.9)
      const { uv, position, normal } = box.attributes
      for (let n = 0; n < uv.count; n++)
        uv.setXY(
          n,
          (Math.abs(normal.getX(n)) > 0.5 ? position.getZ(n) : position.getX(n)) + w / 2,
          position.getY(n) + h / 2 + phase,
        )
      // As loose triangles each face takes the light of its own side, not of the room behind the wall.
      return box.toNonIndexed()
    })
    k.add(face, slab, k.cladding(type), (from + to) / 2, (top + under) / 2, out * 0.45)
  }
const siding = cladding('laps'),
  shingled = cladding('shakes')

// Siding on a wall that stands beside a lower roof. Its foot follows the roof, so none of it hangs in the
// rooms below.
function sidingAbove(
  k: Kit,
  face: T.Group,
  from: number,
  to: number,
  foot: (along: number) => number,
  peak: number,
  top: number,
  out = -1,
) {
  if (to <= from) return
  const line = [from, ...(peak > from && peak < to ? [peak] : []), to]
  const slab = k.geometry(`above:${face.position.toArray()}:${from}:${to}:${top}`, () => {
    const shape = new T.Shape()
    shape.moveTo(from, top)
    for (const at of line) shape.lineTo(at, foot(at))
    shape.lineTo(to, top)
    shape.closePath()
    const solid = new T.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: false })
    const { uv, position } = solid.attributes
    for (let n = 0; n < uv.count; n++)
      uv.setXY(n, position.getX(n) - from, (((face.position.y + position.getY(n)) % 160) + 160) % 160)
    return solid
  })
  k.add(face, slab, k.cladding('laps'), 0, 0, out > 0 ? 0 : -0.9)
}

// Five in twelve on every roof of the house.
const roofPitch = 5 / 12
// How far the slopes reach out past the front and back walls.
const overhangs = { front: 15, back: 24 }

// The tops of the outside walls at the front and the back of a floor, just past the low edges of its ceilings.
function eaves(rooms: Room[]) {
  const { z, d } = bounds(rooms)
  const top = (ends: [Room, number][]) => Math.max(...ends.map(([r, at]) => ceilingHeight(r, at))) + 2.25
  return {
    front: top(rooms.filter((r) => r.z < z + 24).map((r) => [r, r.z])),
    back: top(rooms.filter((r) => r.z + r.d > z + d - 24).map((r) => [r, r.z + r.d])),
  }
}

// The two slopes of a roof along the house. They meet nearer the wall that is lower.
function roofLine(rooms: Room[]) {
  const { z, d } = bounds(rooms)
  const { front, back } = eaves(rooms)
  const at = (along: number) => Math.min(front + roofPitch * (along - z), back + roofPitch * (z + d - along))
  return {
    front,
    back,
    ridge: z + d / 2 + (back - front) / (2 * roofPitch),
    at,
    // Where the shingles lie.
    surface: (along: number) => at(along) + 2.5,
  }
}

// Boards around an opening on the weather side, standing proud of the siding.
function outerTrim(k: Kit, face: T.Group, o: Opening, out: number) {
  const mid = o.off + o.w / 2
  const z = out * (2 + o.recess / 2),
    depth = 3.5 + o.recess
  for (const sign of [-1, 1])
    k.box(face, mid + sign * (o.w / 2 + 1.625), o.sill + o.h / 2, z, 3.25, o.h, depth, 'trim')
  k.box(face, mid, o.sill + o.h + 1.75, z, o.w + 7.5, 3.5, depth, 'trim')
  if (o.sill) k.box(face, mid, o.sill - 1.25, z + out * 0.4, o.w + 7.5, 2.5, depth + 0.8, 'trim')
}

function cladWall(k: Kit, scene: T.Scene, r: Room, wall: Wall, top: number, clad = siding) {
  const origin = wallPoint(r, wall, 0, -(wall.thick ?? 0))
  const face = new T.Group()
  face.userData.pick = { type: 'room', id: r.id }
  face.userData.room = ''
  face.position.set(origin.x, r.y, origin.z)
  if (!alongX(wall)) face.rotation.y = -Math.PI / 2
  scene.add(face)
  const out = wall.side === 'W' || wall.side === 'S' ? 1 : -1
  // A fireplace shows on this side only as the hole its firebox needs, inside the chimney.
  const openings = wall.openings.map((o) =>
    o.kind === 'fireplace'
      ? {
          ...o,
          off: o.off + (o.w - firebox.w - 1) / 2,
          w: firebox.w + 1,
          sill: o.sill + firebox.low - 0.5,
          h: firebox.high - firebox.low + 1,
        }
      : o,
  )
  // A lower stretch ends just above its ceiling, under a roof of its own.
  const h = wall.h === undefined ? top - r.y : Math.min(top - r.y, wall.h + 4.2)
  for (const s of spans(r, { ...wall, openings, h })) clad(k, face, s.from, s.to, s.under, s.top, out)
  for (const o of openings) if (o.kind !== 'open' && o.kind !== 'fireplace') outerTrim(k, face, o, out)
  return face
}

function rainGutter(
  k: Kit,
  scene: T.Scene,
  x: number,
  y: number,
  z: number,
  span: number,
  sign: number,
  alongZ = false,
) {
  const gutter = new T.Group()
  gutter.position.set(x, y, z)
  if (alongZ) gutter.rotation.y = -Math.PI / 2
  scene.add(gutter)
  k.box(gutter, 0, 0, 0, span, 5, 1.4, 'trim')
  k.box(gutter, 0, -0.6, sign * 2.55, span, 3.65, 4.4, 'trim', 0.45)
  k.box(gutter, 0, 1.25, sign * 4.6, span + 0.5, 0.78, 0.82, 'trim', 0.2)
}

function drain(
  k: Kit,
  scene: T.Scene,
  x: number,
  edge: number,
  top: number,
  wall: number,
  bottom: number,
  steep = 0.68,
) {
  const dir = Math.sign(edge - wall)
  const mid = wall + dir * 2.65
  const fall = Math.max(10, Math.abs(edge - mid) * steep)
  const bend = top - 4 - fall
  k.box(scene, x, top - 2, edge, 2.8, 5, 3.25, 'trim', 0.27)
  k.box(
    scene,
    x,
    (top - 4 + bend) / 2,
    (edge + mid) / 2,
    2.8,
    3.25,
    Math.hypot(edge - mid, fall) + 1,
    'trim',
    0.23,
  ).rotation.x = -dir * Math.atan2(fall, Math.abs(edge - mid))
  k.box(scene, x, (bend + bottom) / 2, mid, 2.8, bend - bottom, 3.25, 'trim', 0.25)
  for (let y = bend - 4; y > bottom + 3; y -= 52) k.box(scene, x, y, mid, 3.2, 1.2, 3.6, 'trim', 0.16)
}

function houseRoof(
  k: Kit,
  scene: T.Scene,
  rooms: Room[],
  join?: number,
  stairwell?: Rect,
  corner?: Point,
  lowerRoof?: (along: number) => number,
  soil: (x: number, z: number) => number = () => 0,
) {
  const { x, z, w, d } = bounds(rooms)
  const upper = rooms[0].level === 'upper'
  const { ridge, front, back, at } = roofLine(rooms)
  const pitch = roofPitch
  // At the split-level junction the lower roof ends at the upper wall. An
  // overhang or a gable there would cross both bedrooms and the open stair.
  const far = Math.max(x + w, upper && stairwell ? stairwell.x + stairwell.w + 0.45 : x + w)
  const from = join ?? x - 19,
    right = far + (upper ? 19.5 : 30)
  const side = upper ? x : x + w
  const base = Math.min(front, back)
  const gable = k.geometry(`end-${rooms[0].level}`, () => {
    const outline = [
      [0, base],
      [d, base],
      [d, back],
      [ridge - z, at(ridge)],
      [0, front],
    ].filter(([, y], n) => n < 2 || y > base)
    const shape = new T.Shape(outline.map(([a, y]) => new T.Vector2(a, y - base)))
    const solid = new T.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: false })
    const { uv, position } = solid.attributes
    for (let n = 0; n < uv.count; n++) uv.setXY(n, position.getX(n), base + position.getY(n) + 160)
    return solid
  })
  for (const end of join === undefined ? [x, far] : [far])
    k.add(scene, gable, k.cladding('laps'), end + (end === x ? 0 : 0.8), base, z).rotation.y = -Math.PI / 2
  const well = !upper && join !== undefined ? stairwell : undefined
  const turn = !upper && join !== undefined ? corner : undefined
  // The lower roof is cut back across the stairwell, runs up to the wall that steps in behind it, and carries on
  // past the back corner of the upper floor.
  const left = (along: number) => {
    if (turn && along > turn.z + 0.9) return turn.x - 6.5
    if (well && along > well.z - 1 && along < well.z + well.d + 1)
      return Math.max(from, well.x + well.w + 0.25)
    return turn && well && along > well.z ? turn.x : from
  }
  for (const sign of [-1, 1]) {
    const overhang = sign > 0 ? overhangs.back : overhangs.front
    const edge = (sign > 0 ? back : front) - pitch * overhang,
      end = sign > 0 ? z + d + overhang : z - overhang
    const extent = Math.abs(end - ridge),
      center = (end + ridge) / 2
    const angle = sign * Math.atan(pitch)
    const slope = (length: number) => length / Math.cos(angle) + 0.5
    const height = (along: number) => edge + pitch * Math.abs(end - along)
    const near = Math.min(end, ridge),
      last = Math.max(end, ridge)
    const stops = [
      near,
      ...[well && well.z - 1, well && well.z + well.d + 1, turn && turn.z + 0.9].filter(
        (v): v is number => v !== undefined && v > near && v < last,
      ),
      last,
    ]
    for (let j = 1; j < stops.length; j++) {
      const along = (stops[j - 1] + stops[j]) / 2
      const start = left(along)
      roofSlab(
        k,
        scene,
        (start + right) / 2,
        height(along) + 2.4,
        along,
        right - start,
        3,
        slope(stops[j] - stops[j - 1]),
        'x',
      ).rotation.x = angle
    }
    // Painted boards under it where it reaches past the walls, and a board along each sloping edge.
    const start = left(end - sign)
    k.box(
      scene,
      (start + right) / 2,
      edge + (pitch * overhang) / 2 + 0.4,
      end - (sign * overhang) / 2,
      right - start - 1,
      0.9,
      overhang / Math.cos(angle),
      'siding',
    ).rotation.x = angle
    const board = (at: number, a: number, b: number) =>
      (k.box(scene, at, height((a + b) / 2), (a + b) / 2, 2, 6.5, slope(b - a), 'trim').rotation.x = angle)
    for (const [edgeX, wall] of join === undefined
      ? [
          [from, x],
          [right, far],
        ]
      : [[right, far]]) {
      k.box(
        scene,
        (edgeX + wall) / 2,
        edge + (pitch * extent) / 2 + 0.4,
        center,
        Math.abs(edgeX - wall),
        0.9,
        slope(extent),
        'siding',
      ).rotation.x = angle
      board(edgeX - 0.7 * Math.sign(edgeX - wall), near, last)
    }
    const past = turn && sign > 0
    if (past) board(start + 0.7, turn.z + 0.9, end)
    const inset = join === undefined ? 0 : past ? 2.6 : 1.25
    rainGutter(k, scene, (start + right + inset) / 2, edge - 0.5, end, right - start + 2 - inset, sign)
    const spill = upper && sign > 0 ? corner : undefined
    const wall = end - sign * overhang
    if (!upper && sign > 0) {
      // Behind the main floor it goes around the corner and down the side of the house, clear of the deck.
      const beside = side + 2.6,
        ground = soil(beside, wall - 2.4)
      drain(k, scene, beside, end + 2.5, edge, wall - 5.05, ground, 0.5)
      k.box(scene, beside, ground + 1, wall - 2.4, 3.6, 4, 4.1, 'graphite', 0.3)
      continue
    }
    const foot = spill && lowerRoof ? lowerRoof(wall + 3) + 1 : upper ? 57 : 0
    const at = spill ? spill.x - 1.6 : side + (upper ? 5 : -5)
    drain(k, scene, at, end + sign * 2.5, edge, wall, foot)
    // It ends in a bend over the shingles.
    if (spill) k.box(scene, at, foot + 0.6, wall + 5, 2.8, 2.8, 5, 'trim', 0.25).rotation.x = 0.3
  }
  if (!upper) {
    const hearth = rooms.find((r) => r.walls.some((w) => w.openings.some((o) => o.kind === 'fireplace')))
    const opening = hearth?.walls.flatMap((w) => w.openings).find((o) => o.kind === 'fireplace')
    if (hearth && opening)
      chimney(
        k,
        scene,
        side + 0.9,
        hearth.z + opening.off + opening.w / 2,
        front + 95,
        hearth.y + opening.sill,
      )
  }
}

// The flue runs up the outside of the wall in a boarded chase, 28 in deep, with a flat metal cap.
function chimney(k: Kit, scene: T.Scene, wall: number, at: number, top: number, floor: number) {
  const deep = 28,
    wide = 43,
    foot = -40
  const x = wall + deep / 2,
    tall = top - foot
  // Hollow behind the glass, and solid everywhere else.
  const low = floor + firebox.low - 1,
    high = floor + firebox.high + 1,
    back = firebox.deep + 1,
    beside = (wide - firebox.w) / 2 - 0.8
  k.box(scene, x, (foot + low) / 2, at, deep, low - foot, wide, 'siding')
  k.box(scene, x, (high + top) / 2, at, deep, top - high, wide, 'siding')
  k.box(scene, wall + (deep + back) / 2, (low + high) / 2, at, deep - back, high - low, wide, 'siding')
  for (const end of [-1, 1])
    k.box(
      scene,
      wall + back / 2,
      (low + high) / 2,
      at + (end * (wide - beside)) / 2,
      back,
      high - low,
      beside,
      'siding',
    )
  for (const end of [-1, 1]) {
    for (let n = 1; n < 6; n++)
      k.box(scene, wall + (deep * n) / 6, foot + tall / 2, at + (end * wide) / 2, 0.35, tall, 0.5, 'graphite')
    for (const across of [0, 1])
      k.box(
        scene,
        wall + 2.2 + across * (deep - 4.4),
        foot + tall / 2,
        at + end * (wide / 2 + 0.1),
        4.4,
        tall,
        1,
        'trim',
      )
    k.box(scene, wall + deep + 0.1, foot + tall / 2, at + end * (wide / 2 - 2.2), 1, tall, 4.4, 'trim')
  }
  for (let n = 1; n < 8; n++)
    k.box(scene, wall + deep, foot + tall / 2, at - wide / 2 + (wide * n) / 8, 0.5, tall, 0.35, 'graphite')
  k.box(scene, x, top + 0.8, at, deep + 4, 1.6, wide + 4, 'slate')
}

function rearFacade(k: Kit, scene: T.Scene, doc: Project, walk: boolean) {
  const indoor = doc.rooms.filter((r) => !outside(r))
  const side = rearCorner(doc),
    corner = upperCorner(doc)
  const lower = indoor.filter((r) => r.level === 'lower' && r.walls.some((w) => w.side === 'S' && w.siding))
  // The boards of the upper floor start just over the ceilings below it.
  const hem = lower.length ? Math.max(...lower.map((r) => r.y + r.h)) + 2.25 : undefined
  for (const level of ['main', 'upper', 'lower'] as const) {
    const rooms = indoor.filter((r) => r.level === level)
    if (!rooms.length) continue
    const rear = rooms.filter((r) => r.walls.some((w) => w.side === 'S' && w.siding))
    const back = rear.length ? bounds(rear) : undefined
    const ends = eaves(rooms)
    const turn = level === 'upper' ? corner : undefined
    for (const r of rooms)
      for (const wall of r.walls.filter((w) => w.siding)) {
        const last = !!back && r.x + r.w === back.x + back.w
        const w =
          side && level === 'main' && wall.side === 'S' && r.x < side.x
            ? { ...wall, from: Math.max(wall.from, side.x - r.x) }
            : wall
        // A long side wall ends where the gable over it starts.
        const top =
          level !== 'main'
            ? Math.max(ends.front, ends.back)
            : w.side === 'S'
              ? ends.back
              : w.side === 'N' || w.to
                ? ends.front
                : Math.min(ends.front, ends.back)
        // Shingles cover the short return beside the front door.
        const face = cladWall(
          k,
          scene,
          r,
          w,
          top,
          level === 'main' && w.side === 'W' && w.to ? shingled : siding,
        )
        // Carry the siding across the thickness of the wall between two rooms, and of the one round the corner.
        const next = rooms.find(
          (o) =>
            o !== r &&
            (w.side === 'W' ? o.x === r.x : o.x + o.w === r.x + r.w) &&
            o.z > r.z + r.d &&
            o.z - r.z - r.d < 12,
        )
        if ((w.side === 'E' || w.side === 'W') && next && (w.to ?? r.d) >= r.d)
          siding(k, face, r.d, next.z - r.z, Math.min(0, next.y - r.y), top - r.y, w.side === 'W' ? 1 : -1)
        if (w.side === 'S') {
          const beside = rooms.find(
            (o) => o.x > r.x + r.w && o.x - r.x - r.w < 12 && Math.abs(o.z + o.d - r.z - r.d) < 0.1,
          )
          const to = beside?.x ?? (turn && last ? turn.x : undefined)
          if (to !== undefined) siding(k, face, r.w, to - r.x, 0, top - r.y, 1)
        }
        if (w.side === 'W' || w.side === 'E') {
          const ground = doc.rooms.find(
            (g) =>
              outside(g) &&
              (g.lawnSlope || g.ground) &&
              (w.side === 'W' ? g.x + g.w === r.x : g.x === r.x + r.w) &&
              g.z < r.z + r.d &&
              g.z + g.d > r.z,
          )
          const foot = ground
            ? Math.min(
                ground.y,
                ...[0, 0.5, 1].map((t) =>
                  floorHeight(
                    ground,
                    r.z + t * r.d,
                    ground.ground && (w.side === 'W' ? r.x - 1 : r.x + r.w + 1),
                  ),
                ),
              )
            : r.y
          if (foot < r.y && level !== 'upper' && w.side === 'W' && ground?.ground) {
            // The boards run down to within a hand of the ground, a course at a time, over bare foundation.
            const parts = Math.max(1, Math.round(r.d / 30))
            for (let n = 0; n < parts; n++) {
              const [a, b] = [n, n + 1].map((m) => (r.d * m) / parts)
              const soil = [a, b].map((at) => floorHeight(ground, r.z + at, r.x - 1) - r.y)
              const low = Math.min(0, Math.ceil((Math.max(...soil) + 8 + r.y) / 6.2) * 6.2 - r.y)
              if (low < 0) siding(k, face, a, b, low, 0, 1)
              const under = Math.min(...soil) - 3
              if (under < low)
                k.box(face, (a + b) / 2, (under + low) / 2, 0.2, b - a, low - under, 0.7, 'concrete')
            }
          } else if (foot < r.y && level !== 'upper')
            k.box(
              face,
              r.d / 2,
              (foot - r.y) / 2,
              w.side === 'W' ? 0.3 : -0.3,
              r.d,
              r.y - foot,
              0.7,
              'concrete',
            )
        }
        // Bare foundation where the ground behind the house lies below the floor.
        const yard = doc.rooms.find(
          (g) => g.ground && g.z === r.z + r.d && g.x < r.x + r.w - 6 && g.x + g.w > r.x + 6,
        )
        if (w.side === 'S' && level === 'lower' && yard) {
          const foot = Math.min(...[r.x - 4, r.x + r.w].map((x) => floorHeight(yard, yard.z + 1, x))) - 2
          if (foot < r.y) k.box(face, r.w / 2, (foot - r.y) / 2, 0.3, r.w, r.y - foot, 0.7, 'concrete')
        }
        if (!walk) {
          scene.add(wallScene(k, r, w, true).group)
          const inset = w.side === 'S' || w.side === 'W' ? -4 : 4
          for (const o of w.openings)
            if (o.kind === 'window' || o.kind === 'slider' || o.glazed)
              k.box(face, o.off + o.w / 2, o.sill + o.h / 2, inset, o.w, o.h, 0.5, 'graphite')
        }
        if (w.side === 'S' && back) {
          const foot = level === 'upper' && hem !== undefined ? Math.min(0, hem - r.y) : 0
          for (const [x, wide] of [
            ...(side && level === 'main' ? [] : [[back.x + 1.5, 3.5]]),
            ...(side && level === 'lower' ? [] : [turn ? [turn.x - 0.3, 4.4] : [back.x + back.w - 1.5, 3.5]]),
          ])
            if (x >= r.x && (x <= r.x + r.w || (turn && last)))
              k.box(face, x - r.x, (top - r.y + foot) / 2, 1.25, wide, top - r.y - foot, 2.75, 'trim')
        }
      }
  }
  const upper = indoor.filter((r) => r.level === 'upper' && r.walls.some((w) => w.side === 'S' && w.siding))
  if (hem === undefined || !upper.length) return
  const low = bounds(lower),
    high = bounds(upper)
  const front = Math.min(...indoor.filter((r) => r.level === 'upper').map((r) => r.z))
  const end = high.z + high.d,
    step = end - low.z - low.d
  const ht = upper[0].y - hem,
    far = corner?.x ?? high.x + high.w
  if (ht > 0) {
    if (step > 0)
      k.box(scene, (high.x + far) / 2, hem + 0.75, end - step / 2, far - high.x, 1.5, step + 0.25, 'siding')
    for (const [z, turned, long] of [
      [end, 0, far - high.x],
      [front, -Math.PI / 2, end - front],
    ]) {
      const strip = new T.Group()
      strip.position.set(high.x, hem, z)
      strip.rotation.y = turned
      scene.add(strip)
      siding(k, strip, 0, long, 0, ht, 1)
    }
  }
  const main = indoor.filter((r) => r.level === 'main')
  if (!main.length) return
  const back = bounds(main)
  const rear = back.z + back.d
  const roof = eaves(main).back
  const edge = side?.x ?? back.x,
    gap = edge - far
  if (side) {
    // The main floor runs on past the rooms below, so its side wall turns the corner and comes down to the patio.
    const { foot, z, inner } = side
    const wall = new T.Group()
    wall.position.set(edge, foot, z)
    wall.rotation.y = -Math.PI / 2
    scene.add(wall)
    siding(k, wall, 0, rear - z, 0, roof - foot, 1)
    // Its corner boards stop at the upper floor, where that ends in the same plane.
    const top = Math.abs(end - rear) < 1 ? hem : roof
    k.box(wall, rear - z - 0.5, (top - foot) / 2, 1.1, 3.5, top - foot, 1.6, 'trim')
    k.box(scene, edge + 1.5, (top + foot) / 2, rear + 1.25, 3.5, top - foot, 2.75, 'trim')
    for (const [from, at, low1, top] of [
      [low.x + low.w, Math.max(z, inner - 0.2), foot, hem],
      [far, end, hem, roof],
    ]) {
      const joint = new T.Group()
      joint.position.set(from, low1, at)
      scene.add(joint)
      siding(k, joint, 0, edge - from, 0, top - low1, 1)
    }
    // Close the narrow gap where those boards start in front of the ones beside them.
    const jog = Math.max(0, inner - 0.2 - z)
    if (jog)
      k.box(
        scene,
        low.x + low.w + 0.5,
        (foot + hem) / 2,
        z + jog / 2 + 0.2,
        0.9,
        hem - foot,
        jog + 0.4,
        'siding',
      )
    if (step > 0 && gap > 0)
      k.box(scene, edge - gap / 2, hem + 0.75, end - step / 2, gap, 1.5, step + 0.25, 'siding')
  } else if (gap > 0)
    k.box(
      scene,
      edge - gap / 2,
      (roof + hem) / 2,
      (end + rear) / 2,
      gap + 0.25,
      roof - hem,
      Math.abs(end - rear) + 1,
      'trim',
    )
}

// The back corner of an upper floor that stops short of its own front beside a lower roof: the outside of its side
// wall, and the line of its back wall.
function upperCorner(doc: Project): Point | undefined {
  const upper = doc.rooms.filter((r) => r.level === 'upper')
  const rear = upper.filter((r) => r.walls.some((w) => w.side === 'S' && w.siding))
  if (!rear.length) return
  const back = bounds(rear)
  const x = back.x + back.w + outerWall
  return x < Math.max(...upper.map((r) => r.x + r.w)) ? { x, z: back.z + back.d } : undefined
}

// Where the main floor stands further out at the back than the rooms below it, with open patio beside the corner.
function rearCorner(doc: Project) {
  const indoor = doc.rooms.filter((r) => !outside(r))
  const lower = indoor.filter((r) => r.level === 'lower' && r.walls.some((w) => w.side === 'S' && w.siding)),
    main = indoor.filter((r) => r.level === 'main')
  if (!lower.length || !main.length) return
  const low = bounds(lower),
    back = bounds(main)
  const z = low.z + low.d
  if (back.z + back.d < z + 12 || back.x < low.x + low.w) return
  // Where that corner is cut out of the room, the outside of the wall lies its own thickness into the cut.
  const cut = main.find(
    (r) => r.x === back.x && r.z + r.d === back.z + back.d && r.notch?.corner === 'SW',
  )?.notch
  const x = back.x + (cut ? cut.w - outerWall : 0)
  // The patio beside the corner may lie below the floor inside.
  const at = { x: x - 6, z: z + 6 }
  const patio = doc.rooms.find((r) => r.ground && inside(r, at))
  const foot = Math.min(...lower.map((r) => r.y), patio ? floorHeight(patio, at.z, at.x) - 1 : Infinity)
  // Boards beside the corner lie outside the room's own wall across the cut.
  return { x, z, foot, inner: cut ? back.z + back.d - cut.d : z }
}

// Dress the same openings used by the walk, without putting a roof over the interior cutaways.
function streetElevation(k: Kit, scene: T.Scene, doc: Project, walk: boolean) {
  const facing = doc.rooms.filter((r) => r.walls.some((w) => w.street && w.side === 'N'))
  const drive = doc.rooms.find((r) => r.level === 'front' && r.floor === 'concrete')
  const lawn = doc.rooms.find(
    (r) => r.level === 'front' && r.floor === 'grass' && r.streetDrop === undefined && !r.lawnSlope,
  )
  const entrance = facing.find(
    (r) => r.level === 'main' && r.walls.some((w) => w.street && w.openings.some((o) => o.kind === 'door')),
  )
  const flight = doc.stairs.find((s) => s.low === entrance?.id && s.enclosed && s.up === 'W')
  const stairwell = flight && flightBox(flight)
  // Upstairs, the side wall stands out to the line of the stairwell as far back as the recess built into it.
  const nook = doc.rooms
    .filter((r) => r.level === 'upper')
    .flatMap((r) => r.walls.flatMap((w) => w.openings.map((o) => ({ r, w, o }))))
    .find(({ w, o }) => o.kind === 'niche' && w.side === 'E')
  const jut = nook && stairwell && nook.r.z + nook.o.off + nook.o.w + 2
  const wellAndNook = stairwell && jut ? { ...stairwell, d: jut - stairwell.z } : stairwell
  const corner = upperCorner(doc)
  const grade = drive?.y
  rearFacade(k, scene, doc, walk)
  if (!facing.length || grade === undefined) return []
  if (drive && lawn) {
    const side = doc.rooms.find(
      (r) => r.level === 'yard' && r.x < drive.x && r.walls.some((w) => w.side === 'N' && w.fence),
    )
    if (lawn.ground) {
      const shoulder = doc.rooms.find((r) => r.level === 'front' && r.x < drive.x)
      street(k, scene, drive, lawn, shoulder?.x ?? drive.x, walk ? 1500 : 0)
      const gate = side?.walls.find((w) => w.side === 'N')
      if (side && gate && !walk) scene.add(wallScene(k, side, gate, true).group)
    } else streetEdge(k, scene, drive, lawn, walk, side)
  }
  // The landing reaches past the door to the side wall of the garage, under the end of the upper floor.
  const steps = doc.stairs.find((s) => s.porch && s.high === entrance?.id),
    landing = steps && porchBox(steps)
  const garage = facing.find((r) => r.level === 'lower')
  const upstairs = facing.filter((r) => r.level === 'upper').sort((a, b) => a.x - b.x)
  const lid = upstairs.length ? upstairs[0].y - 6.6 : 0
  const beside = facing.find((r) => r.level === 'main' && r !== entrance && forwardWall(r))
  for (const room of facing) {
    const wall = room.walls.find((w) => w.street && w.side === 'N')!
    if (!walk) scene.add(wallScene(k, room, wall, true).group)
    const face = new T.Group()
    face.position.set(room.x, room.y, room.z)
    face.userData.pick = { type: 'room', id: room.id }
    face.userData.room = ''
    scene.add(face)
    if (room.level === 'lower') continue
    const door = wall.openings.find((o) => o.kind === 'door')
    const clad = door ? shingled : siding
    const tall = eaves(doc.rooms.filter((r) => r.level === room.level)).front - room.y
    // A front room's siding covers the end of the short wall beside the door.
    const out = forwardWall(room)
    // A wide white band covers the floor framing under the front room.
    const band = room.level === 'main' && !door
    for (const s of spans(room, { ...wall, h: Math.min(wall.h ?? tall, tall) })) {
      const from = s.from ? s.from : -out
      clad(k, face, from, s.to, s.under, s.top)
      if (band && !s.under) k.box(face, (from + s.to) / 2, -4.3, -1, s.to - from, 8.8, 1.5, 'trim')
    }
    const end = Math.min(wall.to ?? room.w, room.w)
    // Keep the fascia off the garage ceiling plane.
    const bottom = room.level !== 'upper' ? Math.min(0, grade - room.y) : landing ? lid - room.y : -9.75
    // Its top stays below the floor, so it can't show along the foot of the wall indoors.
    // Under the landing it runs on to the side of the garage.
    const start = Math.min(-out, room === entrance && landing ? landing.x - room.x : 0)
    if (bottom < 0)
      k.box(face, (start + end) / 2, bottom / 2 - 0.2, 1.5, end - start, -bottom - 0.4, 3, 'siding')
    // The side of a front room that stands forward of its neighbour carries on down to the ground.
    const side = room.walls.find((w) => w.side === 'W' && w.siding && !w.from && w.to)
    if (side?.to && grade < room.y)
      k.box(
        scene,
        room.x - out - 0.35,
        (room.y + grade) / 2,
        room.z + side.to / 2,
        0.7,
        room.y - grade,
        side.to,
        'siding',
      )
    // Corner boards stand only at the ends of each front, not where two rooms meet behind it.
    const row = facing.filter((r) => r.level === room.level && r !== entrance)
    const corners = [
      ...(row.every((r) => r.x >= room.x) ? [1.5 - out] : []),
      ...(row.every((r) => r.x <= room.x) && !(room.level === 'upper' && landing) ? [end - 1.5] : []),
    ]
    if (!door) for (const x of corners) k.box(face, x, tall / 2, -1, 3, tall, 2, 'trim')
    // Round the corner another one covers the ends of the shingles beside the door.
    if (out) k.box(face, -out - 0.6, tall / 2, 0.25, 1.2, tall, 4.5, 'trim')
    for (const o of wall.openings) {
      const center = o.off + o.w / 2
      outerTrim(k, face, o, -1)
      if (o.kind === 'window') {
        if (!walk) k.box(face, center, o.sill + o.h / 2, 2, o.w, o.h, 1, 'graphite')
        if (room.level === 'main') k.box(face, center, o.sill - 4, -5, o.w + 4, 7, 9, 'walnut', 0.4)
      } else if (o.kind === 'door') {
        const jamb = end - (beside ? forwardWall(beside) : 0)
        const x = (o.off + o.w + 4.5 + jamb) / 2
        lantern(k, face, x, 77.2, -0.9)
        doorbell(k, face, x, 54, -0.9)
        const start = landing ? landing.x - room.x : 0,
          drop = steps?.drop ?? 0
        const hang = start < 0 ? entrance!.x + 1.1 - room.x : 0.5
        // The wall carries on past the door to the garage, and its foot comes down to the landing.
        if (start < 0) shingled(k, face, start, 0, -drop, lid - room.y)
        if (drop) {
          shingled(k, face, 0, jamb, -drop, 0)
          k.box(face, center, -0.85 - drop / 2, -1.5, o.w + 1.6, drop - 1.7, 1.2, k.tint('trim', 0.78))
          k.box(face, center, -0.85, -1.9, o.w + 2.4, 1.7, 4.4, k.tint('trim', 0.78), 0.3)
        }
        // Cedar boards under the overhang, level with the top of the shingles over the door.
        boardedCeiling(k, face, { x: hang, z: -29.5, w: jamb - hang, d: 28.5 }, 90.5, 'x')
        k.box(face, (hang + jamb) / 2, 91.9, -30.3, jamb - hang, 4.2, 1.6, 'siding')
      }
    }
  }
  const upperEdge = Math.min(...upstairs.map((r) => r.z))
  for (const level of ['main', 'upper', 'lower']) {
    const band = facing.filter((r) => r.level === level).sort((a, b) => a.x - b.x)
    if (!band.length) continue
    const { x, z, w, d } = bounds(band)
    const wing = doc.rooms.filter((r) => r.level === level)
    const ends = eaves(wing)
    const top = level === 'lower' ? Math.max(ends.front, ends.back) : ends.front
    if (level === 'lower') {
      const wall = garage!.walls.find((w) => w.street && w.side === 'N')!
      const door = wall.openings.find((o) => o.kind === 'garage')
      const upper = Number.isFinite(upperEdge) ? upperEdge - 0.9 : z + d
      const front = new T.Group()
      front.userData.room = hasBay(garage!) ? garage!.id + roofOver : ''
      scene.add(front)
      if (door)
        garageFront(k, front, {
          south: x - 0.9,
          north: x + Math.min(wall.to ?? w, w),
          front: z,
          // Just outside the drywall over the front of the garage.
          gable: z + (garage!.soffits?.find((s) => s.front)?.d ?? 53.4) - 0.5,
          upper,
          porch: entrance ? entrance.z - 0.9 : upper,
          ground: grade,
          top,
          lid,
          door: { from: x + door.off, to: x + door.off + door.w, head: garage!.y + door.h },
        })
      continue
    }
    for (const [index, r] of band.entries()) {
      const next = band[index + 1]
      const gap = next ? next.x - r.x - r.w : 0
      if (gap > 0) {
        const between = new T.Group()
        between.position.set(r.x + r.w, r.y, z)
        scene.add(between)
        siding(k, between, 0, gap, 0, top - r.y)
        if (level === 'upper') k.box(between, gap / 2, -4.9, 1.5, gap, 9.4, 3, 'siding')
      }
      // Kept just above the ceiling, because it reaches an inch back into the room.
      const lintel = top - r.y - r.h - 0.4
      const face = r.walls.find((w) => w.street && w.side === 'N')?.to ?? r.w
      if (lintel > 0) k.box(scene, r.x + face / 2, top - lintel / 2, r.z, face, lintel, 2, 'siding')
    }
    // The upper floor ends in the air over the space beside the front door.
    const base = level === 'upper' ? (landing ? lid : band[0].y - 10) : grade
    for (const edge of [x, x + w]) {
      if (entrance && edge === x + w && edge <= entrance.x && z < entrance.z && level !== 'main') {
        const wall = new T.Group()
        wall.position.set(edge, band.at(-1)!.y, z)
        wall.rotation.y = -Math.PI / 2
        scene.add(wall)
        const { y } = wall.position
        const post = (g: T.Group, at: number, under: number) =>
          k.box(g, at, (top + under) / 2 - y, -1, 3, top - under, 1.75, 'trim')
        if (!wellAndNook || entrance.x <= edge) {
          siding(k, wall, 0, d, base - y, top - y)
          post(wall, 1.5, base)
          continue
        }
        // Upstairs it stands out to the line of the stairwell, as far back as the recess built into it.
        const lower = roofLine(doc.rooms.filter((r) => r.level === 'main'))
        const foot = (along: number) => lower.surface(along + z) - y
        const back = corner?.z ?? Math.max(...wing.map((r) => r.z + r.d))
        const gap = entrance.x - edge
        const far = wellAndNook.z + wellAndNook.d
        const proud = new T.Group()
        proud.position.set(entrance.x + 0.25, y, z)
        proud.rotation.y = -Math.PI / 2
        scene.add(proud)
        shingled(k, proud, -0.9, entrance.z - z, base - y, top - y)
        sidingAbove(k, proud, entrance.z - z, far - z, foot, lower.ridge - z, top - y)
        post(proud, 0.6, base)
        const front = new T.Group()
        front.position.set(edge, y, z)
        scene.add(front)
        siding(k, front, 0, gap + 0.25, base - y, top - y)
        post(front, gap - 1.2, base)
        if (landing) {
          const over = { x: landing.x, z: z - 0.9, w: entrance.x + 0.25 - landing.x, d: entrance.z - z }
          boardedCeiling(k, scene, over, lid, 'z')
        }
        // Behind that it steps back in, to the end of the rear wall.
        const low = lower.surface(far),
          inner = corner?.x ?? edge
        const deep = entrance.x + 0.25 - inner
        const turned = new T.Group()
        turned.position.set(inner, y, far)
        scene.add(turned)
        siding(k, turned, 0, deep, low - y, top - y, 1)
        const mid = (top + low) / 2
        k.box(scene, inner + deep - 0.1, mid, far + 1.3, 4, top - low, 1.7, 'trim')
        k.box(proud, far - z - 1.2, mid - y, -1, 2.4, top - low, 1.75, 'trim')
        const recess = new T.Group()
        recess.position.set(inner, y, z)
        recess.rotation.y = -Math.PI / 2
        scene.add(recess)
        sidingAbove(k, recess, far - z, back - z, foot, lower.ridge - z, top - y)
        if (corner) {
          const under = lower.surface(back)
          k.box(recess, back - z - 1.3, (top + under) / 2 - y, -1, 2.4, top - under, 1.75, 'trim')
          k.box(
            scene,
            inner + deep / 2 + 0.6,
            top + 0.4,
            (far + back) / 2,
            deep + 1.2,
            0.8,
            back - far,
            'siding',
          )
        }
        continue
      }
      const side = edge === x ? 'W' : 'E'
      if (!walk && !wing.some((r) => r.walls.some((w) => w.siding && w.side === side)))
        k.box(
          scene,
          edge + (edge === x ? -0.6 : 0.6),
          (base + top) / 2,
          z + d / 2,
          1.1,
          top - base,
          d,
          'siding',
        )
    }
    const junction = upstairs.length ? Math.max(...upstairs.map((r) => r.x + r.w)) : undefined
    const join =
      level === 'main' && junction !== undefined && junction <= x && junction > x - w ? junction : undefined
    const below = level === 'upper' ? doc.rooms.filter((r) => r.level === 'main') : []
    const soil = (at: number, along: number) => {
      const yard = doc.rooms.find(
        (r) => outside(r) && at >= r.x && at <= r.x + r.w && along >= r.z && along <= r.z + r.d,
      )
      return yard ? floorHeight(yard, along, at) : 0
    }
    houseRoof(
      k,
      scene,
      wing,
      join,
      wellAndNook,
      corner,
      below.length ? roofLine(below).surface : undefined,
      soil,
    )
  }
  return facing
}

// The room a mesh can be hidden with, or nothing for doors, stairs, siding and the yard.
type RoomOf = (mesh: T.Object3D) => string

// Rooms that can be seen from the one being visited: through open plan edges, open stairs and any
// door that is standing open. Whatever is behind a closed door doesn't need drawing.
function sightlines(doc: Project, cuts: Cut[]) {
  const indoor = doc.rooms.filter((r) => !outside(r))
  const links: { a: string; b: string; door?: string }[] = []
  for (const a of indoor) {
    for (const b of indoor)
      if (a.level === 'main' && b.level === 'main' && a !== b) links.push({ a: a.id, b: b.id })
    for (const w of a.walls)
      for (const o of w.openings)
        if (!isCloset(o) && o.kind !== 'window' && o.kind !== 'niche') {
          // The wall may not name the room behind it, so look just past the opening.
          const past = wallPoint(a, w, o.off + o.w / 2, -10)
          const b = w.backRoom ?? indoor.find((r) => r !== a && r.level === a.level && inside(r, past))?.id
          if (b) links.push({ a: a.id, b, door: o.kind === 'door' ? o.id : undefined })
        }
  }
  for (const s of doc.stairs) links.push({ a: s.low, b: s.high, door: s.door })
  const doors = new Map(cuts.flatMap((c) => c.doors.map((d) => [d.id, d] as const)))
  const ajar = (id?: string) => {
    const door = id === undefined ? undefined : doors.get(id)
    return !door || 'travel' in door || Math.abs(door.leaf.rotation.y) > 0.001
  }
  const bays = indoor.filter(hasBay).map((r) => r.id)
  return (from: string) => {
    if (!indoor.some((r) => r.id === from)) return undefined
    const seen = new Set([from])
    for (const id of seen)
      for (const { a, b, door } of links) if ((a === id || b === id) && ajar(door)) seen.add(a === id ? b : a)
    for (const id of bays) seen.add(id + (seen.has(id) ? above : roofOver))
    return seen
  }
}

// Walk doesn't pick individual objects. Batch nearby opaque surfaces with the same
// material, leaving glass sortable and the moving doors in their own local frames.
function prepareWalk(k: Kit, scene: T.Scene, sun: T.DirectionalLight, cuts: Cut[], roomOf: RoomOf) {
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  for (const { lip, doors } of cuts) {
    lip.removeFromParent()
    for (const { leaf } of doors)
      leaf.traverse((part) => {
        part.castShadow = false
      })
  }
  scene.updateMatrixWorld(true)
  const sectors = new Map<string, T.Mesh[]>()
  const position = new T.Vector3()
  const size = new T.Vector3()
  // Shared unit shapes become real parts here, so each can carry its scan at true size.
  const part = (mesh: T.Mesh) => {
    const base = mesh.geometry
    const copy = base.index ? base.toNonIndexed() : new T.BufferGeometry().copy(base)
    const inches = scanInches(mesh.material)
    if (inches && !Array.isArray(mesh.material) && mesh.material.userData.inPlace)
      mapInPlace(copy, mesh.matrixWorld, inches)
    else if (inches) {
      position.setFromMatrixPosition(mesh.matrixWorld)
      const seed = Math.abs(Math.round(position.x * 7 + position.y * 13 + position.z * 29))
      const round = base.type === 'CylinderGeometry' || base.type === 'LatheGeometry'
      mesh.getWorldScale(size)
      mapInInches(copy, round, size.set(Math.abs(size.x), Math.abs(size.y), Math.abs(size.z)), inches, seed)
    }
    return copy
  }
  const single: T.Mesh[] = []
  scene.traverseVisible((mesh) => {
    if (
      !(mesh instanceof T.Mesh) ||
      mesh instanceof T.InstancedMesh ||
      mesh.children.length ||
      !mesh.castShadow ||
      !mesh.receiveShadow ||
      Array.isArray(mesh.material) ||
      mesh.material.transparent ||
      mesh.matrixWorld.determinant() <= 0
    ) {
      if (mesh instanceof T.Mesh && !(mesh instanceof T.InstancedMesh)) single.push(mesh)
      return
    }
    position.setFromMatrixPosition(mesh.matrixWorld)
    const room = roomOf(mesh)
    const key = room
      ? `${room}:${mesh.material.uuid}`
      : `${mesh.material.uuid}:${Math.floor(position.x / 256)}:${Math.floor(position.z / 256)}`
    const group = sectors.get(key)
    if (group) group.push(mesh)
    else sectors.set(key, [mesh])
  })
  for (const [key, batch] of sectors) {
    const first = batch[0]
    if (batch.length < 2 || Array.isArray(first.material)) {
      single.push(...batch)
      continue
    }
    const parts = batch.map((mesh) => part(mesh).applyMatrix4(mesh.matrixWorld))
    const merged = mergeGeometries(parts)
    if (!merged) throw new Error('Cannot prepare the walkthrough surfaces.')
    k.meshes.set(key, merged)
    k.add(scene, merged, first.material, 0, 0, 0).userData.room = roomOf(first)
    for (const mesh of batch) mesh.removeFromParent()
  }
  for (const [n, mesh] of single.entries())
    if (scanInches(mesh.material)) mesh.geometry = k.geometry(`part:${n}`, () => part(mesh))
  scene.updateMatrixWorld(true)
  scene.matrixWorldAutoUpdate = false
}

export function makeWorld(
  doc: Project,
  items: Item[],
  scope: Scope,
  walk: boolean,
  focus?: string,
  repaint?: () => void,
  report?: (reason: string) => void,
  tabletWalk = false,
  batchWalk = tabletWalk,
) {
  const sun = new T.DirectionalLight(color('ivory'), walk ? 2.38 : 2.04)
  const k = new Kit(
      () => {
        sun.shadow.needsUpdate = true
        repaint?.()
      },
      report,
      tabletWalk,
      walk,
    ),
    scene = new T.Scene()
  const light = walk && batchWalk ? bakedLight(doc, items, repaint) : undefined
  k.baked = !!light
  const view = visible(doc, walk ? 'all' : scope)
  const cuts: Cut[] = [],
    objects = new Map<string, T.Group>()
  const hideable: { mesh: T.Object3D; room: string }[] = []
  let seenFrom: ReturnType<typeof sightlines> | undefined
  let shown: string | undefined
  const rooms = focus && !walk ? view.rooms.filter((r) => r.id === focus) : view.rooms
  const stairs = focus && !walk ? view.stairs.filter((s) => s.low === focus || s.high === focus) : view.stairs
  const shafts = doc.stairs.flatMap((s) => {
    const low = doc.rooms.find((r) => r.id === s.low)!
    return stairShaft(s, low) ?? []
  })
  const shed = items.find((i) => i.kind === 'shed'),
    lot = doc.rooms.find((r) => r.id === shed?.room)
  if (shed && lot) {
    const at = { x: lot.x + shed.x, z: lot.z + shed.z }
    k.roofAt = shedCover(shed, at, floorHeight(lot, at.z, at.x) + shed.y)
  }
  // Slabs and pavers set into the ground, which stay free of grass from any side.
  const paving = rooms.flatMap((r) =>
    (r.ground?.levels ?? [])
      .filter((l) => ['aggregate', 'pavers', 'broken'].includes(l.floor))
      .map((l) => l.edge.map(([x, z]) => ({ x: x + r.x, z: z + r.z }))),
  )
  for (const room of rooms) {
    const beyond = (o: Opening) => roomBeyond(doc, room, o)
    scene.add(
      floor(
        k,
        room,
        walk,
        stairs.filter((s) => {
          const high = doc.rooms.find((r) => r.id === s.high)!
          const low = doc.rooms.find((r) => r.id === s.low)!
          return room.y + room.h > low.y && room.y + room.h < high.y + 68
        }),
        items.filter((i) => i.room === room.id && i.kind === 'skylight'),
        items.filter((i) => i.room === room.id && i.kind === 'flagstone'),
        shafts,
        beyond,
        paving,
      ),
    )
    const grilles = items.filter(
      (i) => i.room === room.id && i.kind === 'vent' && i.h > i.w && (i.y ?? 0) < 5,
    )
    for (const w of wallFaces(doc, room, rooms)) {
      const cut = wallScene(k, room, w, walk, beyond, grilles)
      cuts.push(cut)
      // Some walls are drawn by one room only and seen from both sides, so they are never skipped.
      cut.group.userData.room = ''
      scene.add(cut.group, cut.lip)
      for (const o of w.openings) if (o.bay) scene.add(walkInBay(k, doc, room, w, o, walk))
    }
    for (const item of items.filter((i) => i.room === room.id && (walk || !isFixture(i)))) {
      const records =
        item.kind === 'recordRack' && item.inventoryId
          ? doc.inventory.flatMap((a) =>
              a.discogs && a.shelf === item.name ? [`${a.discogs.artist}  /  ${a.name}`] : [],
            )
          : []
      const clearSwitch =
        item.kind === 'shelf' &&
        items.some((other) => {
          if (other.kind !== 'wallSwitch' || other.room !== room.id || other.r !== item.r) return false
          const dx = other.x - item.x,
            dz = other.z - item.z,
            angle = (item.r * Math.PI) / 180
          const side = dx * Math.cos(angle) + dz * Math.sin(angle)
          const back = dx * Math.sin(angle) - dz * Math.cos(angle)
          return side > -item.w / 2 && side < -item.w * 0.194 && Math.abs(back - item.d / 2) < 1
        })
      const shape = furniture(k, item, room, records, clearSwitch)
      objects.set(item.id, shape)
      scene.add(shape)
      if (item.kind === 'shed') {
        const at = { x: room.x + item.x, z: room.z + item.z }
        const spot = shedSpot(item, at),
          lift = floorHeight(room, at.z, at.x) + item.y + item.h - shedPlan.ridge
        const doors = shedPlan.doors.map((d) => ({
          id: d.id,
          leaf: shape.getObjectByName(d.id) as T.Group,
          angle: -1.5,
          ...spot(d.x, d.z),
          y: lift + d.foot,
        }))
        cuts.push({ group: new T.Group(), lip: new T.Group(), normal: new T.Vector3(), doors })
      }
    }
  }
  if (walk) ceilingReturns(k, scene, rooms)
  const facade = walk || (scope === 'front' && !focus) ? streetElevation(k, scene, doc, walk) : []
  for (const stair of stairs.filter((s) => s.door)) {
    const high = doc.rooms.find((r) => r.id === stair.high)!
    const low = doc.rooms.find((r) => r.id === stair.low)!
    if (!rooms.includes(low)) continue
    const wall = high.walls.find((w) => w.openings.some((o) => o.id === stair.door))!
    if ((wall.street && facade.includes(high)) || wall.backRoom === low.id) continue
    if (!rooms.includes(high)) {
      const shared = wallScene(k, { ...high, paint: low.paint }, wall, false)
      scene.add(shared.group)
    }
    const length = wallLength(high, wall)
    const pos = wallPoint(high, wall, length / 2)
    k.box(
      scene,
      pos.x,
      (high.y + low.y) / 2,
      pos.z,
      alongX(wall) ? length : 1,
      Math.max(0.1, high.y - low.y),
      alongX(wall) ? 1 : length,
      low.paint ?? 'plaster',
    )
  }
  for (const stair of stairs) {
    scene.add(stairsScene(k, doc, stair, walk))
    const beside = footWall(stair)
    const foot = rooms.find((r) => r.id === stair.low)
    if (beside && foot) halfWall(k, scene, foot, stair, beside)
    if (stair.finish === 'deck' && stair.up === 'E') {
      const deck = rooms.find((r) => r.id === stair.high)
      const patio = doc.rooms.find((r) => r.id === stair.low)
      if (deck?.chamfers && patio) {
        const steps = stairs.find((s) => s.low === patio.id && s.finish === 'block')
        underDeck(k, scene, deck, patio, steps)
        const lawn = rooms.find((r) => r.ground && r.z === deck.z + deck.d)
        if (lawn) underCorners(k, scene, deck, lawn)
        const corner = rearCorner(doc)?.x ?? deck.x
        if (deck.x > corner) {
          // The house carries on down beside the stairs.
          const face = new T.Group()
          face.position.set(corner, patio.y, deck.z)
          scene.add(face)
          siding(k, face, 0, deck.x - corner, 0, deck.y - patio.y, 1)
        }
      } else if (deck && patio) {
        if (deck.notch?.corner === 'NW' && stair.z === deck.z) {
          const x = deck.x + deck.notch.w / 2,
            y = (deck.y + patio.y) / 2
          const height = deck.y - patio.y
          k.box(scene, x, y, deck.z + deck.notch.d + 1, deck.notch.w, height, 2, 'walnut')
          const corner = Math.max(deck.x, rearCorner(doc)?.x ?? deck.x),
            reach = deck.x + deck.notch.w - corner
          k.box(scene, corner + reach / 2, y, deck.z - 0.7, reach, height, 2, 'siding')
          if (walk) {
            const face = new T.Group()
            face.position.set(corner, patio.y, deck.z + 0.3)
            scene.add(face)
            siding(k, face, 0, reach, 0, height, 1)
          }
        }
        for (const [start, end] of [
          [deck.z, stair.z],
          [stair.z + stair.w, deck.z + deck.d],
        ])
          if (end > start)
            k.box(
              scene,
              deck.x + 1,
              (deck.y + patio.y) / 2,
              (start + end) / 2,
              2,
              deck.y - patio.y,
              end - start,
              'walnut',
            )
      }
    }
  }
  const framing = rooms.length === 1 ? bounds([...rooms.map(roomFrame), ...stairs.map(flightBox)]) : view.box,
    c = center(framing)
  const bottom = Math.min(
    ...rooms.map((r) => floorHeight(r, r.z)),
    ...stairs.map((s) => doc.rooms.find((r) => r.id === s.low)!.y),
  )
  const top = Math.max(
    ...rooms.map((r) => r.y + r.h),
    ...facade.map((r) => r.y + r.h + 36),
    ...items
      .filter((i) => i.kind === 'tree' && rooms.some((r) => r.id === i.room))
      // A tall crown would only shrink everything else in the frame.
      .map((i) => doc.rooms.find((r) => r.id === i.room)!.y + i.y + Math.min(i.h, 330)),
    ...stairs.map((s) => doc.rooms.find((r) => r.id === s.high)!.y + 36),
  )
  sun.position.set(c.x - 366, 723, c.z - 624)
  sun.target.position.set(c.x, 0, c.z)
  sun.castShadow = true
  const reach = Math.max(framing.w, framing.d) * 0.62 + 102
  Object.assign(sun.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    near: 0.1,
    far: 2200,
  })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.8
  sun.shadow.bias = -0.00014
  // Mostly white, or dark paint in the shade turns navy.
  const sky = new T.HemisphereLight(
    color('daylight').lerp(color('ivory'), light ? 0.42 : 0),
    color('oat'),
    walk ? 0.93 : 1.54,
  )
  const fill = new T.DirectionalLight(color('daylight'), walk ? 0.26 : 0.49)
  fill.position.set(80, 115, 170)
  scene.add(sky, sun, sun.target)
  // Rooms with stored light need no fill, only the sun itself.
  if (light) sky.intensity += 0.12
  else scene.add(fill)
  scene.environment = k.texture('studioLight')
  scene.environmentIntensity = 0.93
  if (walk) {
    scene.background = k.texture('daylight')
    scene.backgroundIntensity = 1.2
    scene.fog = new T.FogExp2(color('daylight'), 0.000205)
    for (const room of (light ? [] : rooms).filter(
      (r) =>
        r.floor === 'media' ||
        r.level === 'main' ||
        items.some((i) => i.room === r.id && ['skylight', 'dome', 'chandelier'].includes(i.kind)),
    )) {
      const fixture = items.find((i) => i.room === room.id && ['dome', 'chandelier'].includes(i.kind))
      const p = fixture ? { x: room.x + fixture.x, z: room.z + fixture.z } : center(room)
      const chandelier = fixture?.kind === 'chandelier'
      const light = fixture
        ? new T.PointLight(
            color(chandelier ? 'bulb' : 'ivory'),
            room.floor === 'media' ? 2550 : chandelier ? 1950 : 3100,
            152,
            2,
          )
        : new T.SpotLight(color('ivory'), 3700, 174, 1.39, 0.67, 2)
      // Well below the ceiling, so a flush fixture glows instead of burning a white spot above it.
      light.position.set(p.x, ceilingHeight(room, p.z) - (chandelier ? 25 : fixture ? 24 : 11), p.z)
      if (light instanceof T.SpotLight) {
        light.target.position.set(p.x, room.y, p.z)
        scene.add(light.target)
      }
      scene.add(light)
    }
    for (const room of light ? [] : rooms.filter((r) => !outside(r)))
      for (const wall of room.walls) {
        for (const o of wall.openings) {
          if ((o.kind !== 'window' && o.kind !== 'slider' && !o.glazed) || o.frosted) continue
          // Aim daylight into the room from just inside the glass, not back out
          // at the pane or surrounding siding.
          const mid = o.off + o.w / 2
          const position = wallPoint(room, wall, mid, 4)
          const target = wallPoint(room, wall, mid, 82)
          const light = new T.SpotLight(
            color('daylight'),
            Math.min(7900, o.w * o.h * 1.74) * (o.shade ? 0.34 : 1),
            187,
            1.32,
            0.79,
            2,
          )
          light.position.set(position.x, room.y + o.sill + o.h * 0.68, position.z)
          light.target.position.set(target.x, room.y + 13, target.z)
          scene.add(light, light.target)
        }
      }
    if (batchWalk) {
      const home = new Map(items.map((i) => [i.id, i.room]))
      const indoor = new Set(rooms.filter((r) => !outside(r)).map((r) => r.id))
      const roomOf: RoomOf = (mesh) => {
        for (let part: T.Object3D | null = mesh; part; part = part.parent) {
          if (part.userData.room !== undefined) return part.userData.room
          const pick = part.userData.pick
          if (!pick) continue
          const room = pick.type === 'item' ? home.get(pick.id) : pick.type === 'room' ? pick.id : undefined
          return room && indoor.has(room) ? room : ''
        }
        return ''
      }
      prepareWalk(k, scene, sun, cuts, roomOf)
      scene.traverse((mesh) => {
        const room = mesh instanceof T.Mesh ? roomOf(mesh) : ''
        if (room) hideable.push({ mesh, room })
      })
      seenFrom = sightlines(doc, cuts)
    }
    light?.apply(
      scene,
      cuts.flatMap((c) => c.doors),
    )
    for (const { lip } of cuts) lip.visible = false
  } else {
    const shadow = new T.ShadowMaterial({ opacity: 0.087 })
    k.shades.set('ground', shadow)
    const plane = k.add(
      scene,
      k.geometry('ground', () => new T.PlaneGeometry(5000, 5000)),
      shadow,
      c.x,
      bottom - 6,
      c.z,
    )
    plane.castShadow = false
    plane.rotation.x = -Math.PI / 2
  }
  return {
    scene,
    objects,
    rooms,
    framing,
    bottom,
    top,
    cut(direction: T.Vector3, eyes: T.Vector3, here = '') {
      for (const { group, lip, normal, doors } of cuts) {
        if (!walk) {
          group.visible = !lip.children.length || normal.dot(direction) < 0.06
          lip.visible = !group.visible
        }
        for (const door of doors) {
          const { leaf, x, y, z } = door
          const distance = Math.hypot(eyes.x - x, eyes.z - z, eyes.y - y - 61)
          if ('travel' in door) {
            const clear = Math.abs(door.travel) / 2 + 9
            const offset = door.travel * (walk ? clamp((clear + 30 - distance) / 30, 0, 1) : 0.62)
            if (leaf.position.x === offset) continue
            leaf.position.x = offset
          } else {
            const { reach = 32, into } = door
            // Past the doorway, one that hides something behind it waits until the viewer is at it.
            const past = into ? clamp(((eyes.x - x) * into.x + (eyes.z - z) * into.z) / 24, 0, 1) : 0
            const open = (reach + 24 * (1 - past) - distance) / (24 - 6 * past)
            const rotation = door.angle * (walk ? clamp(open, 0, 1) : 0.15)
            if (leaf.rotation.y === rotation) continue
            leaf.rotation.y = rotation
            door.relight?.(Math.abs(rotation) > Math.abs(door.angle) / 2)
          }
          if (walk) leaf.updateMatrixWorld(true)
        }
      }
      if (!seenFrom) return
      // The sun's shadows are drawn once, so every room has to be present for those frames.
      const seen = k.loading > 0 || sun.shadow.needsUpdate ? undefined : seenFrom(here)
      const key = seen ? [...seen].sort().join() : ''
      if (key === shown) return
      shown = key
      for (const { mesh, room } of hideable) mesh.visible = seen ? seen.has(room) : !room.endsWith(above)
    },
    baked: !!light,
    // Where a fire burns, and the clock that moves it.
    fire: k.fires[0] && { burn: k.burn, at: k.fires[0].getWorldPosition(new T.Vector3()) },
    dispose() {
      light?.dispose()
      sun.shadow.dispose()
      k.dispose()
      scene.clear()
    },
  }
}
