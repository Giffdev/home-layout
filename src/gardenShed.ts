// A garden shed under a low roof, and behind it a taller playhouse with a loft, little stairs and a porch on its
// south side. House paint outside; bare studs and sheathing inside.
import * as T from 'three'
import type { Item } from './model.ts'
import { gather, knob, molded, tube, type Step, type V3 } from './forms.ts'
import { roofSlab } from './roofs.ts'
import { shedHigh, shedLow, shedPlan } from './shedPlan.ts'
import { Kit, type Tone } from './surfaces.ts'
import { linear, Lumber, type RGB } from './yard.ts'
import { mossy } from './yardItems.ts'

type P2 = [number, number]
type Hole = { x: number; y: number; w: number; h: number }

const north = Math.PI / 2
const pine: RGB = [206, 182, 144],
  dusty: RGB = [168, 154, 134],
  pale: RGB = [184, 178, 166],
  gray: RGB = [146, 142, 130],
  // Weathered boards under a film of moss, and the greener feet of posts.
  mossed: RGB[] = [
    [112, 110, 88],
    [124, 120, 102],
    [102, 103, 80],
    [118, 112, 96],
  ],
  damp: RGB = [118, 126, 88]

// A sided panel cut to any outline, with window or door openings. Points are inches along and up the wall.
function sided(
  k: Kit,
  g: T.Object3D,
  key: string,
  points: P2[],
  finish: 'laps' | 'shakes',
  at: V3,
  turn: number,
  holes: { x: number; y: number; w: number; h: number }[] = [],
  // The shed's boards are wider than the ones on the house.
  scale = finish === 'laps' ? 0.7 : 0.54,
) {
  const shape = k.geometry(`sided:${key}`, () => {
    const face = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
    for (const h of holes) {
      const hole = new T.Path()
      hole.moveTo(h.x, h.y)
      hole.lineTo(h.x, h.y + h.h)
      hole.lineTo(h.x + h.w, h.y + h.h)
      hole.lineTo(h.x + h.w, h.y)
      hole.closePath()
      face.holes.push(hole)
    }
    const solid = new T.ExtrudeGeometry(face, { depth: 0.9, bevelEnabled: false })
    const { uv } = solid.attributes
    for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) * scale, uv.getY(n) * scale)
    return solid
  })
  const panel = k.add(g, shape, k.cladding(finish), ...at)
  panel.rotation.y = turn
  return panel
}

// A white two-light slider in a flat casing, centered on its opening and facing +z.
function sliderSash(
  k: Kit,
  g: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  turn: number,
  trim = 3,
) {
  const sash = new T.Group()
  sash.position.set(x, y, z)
  sash.rotation.y = turn
  g.add(sash)
  const parts: [V3, V3][] = [
    [
      [0, h / 2 + trim / 2, 0.7],
      [w + trim * 2, trim, 1.5],
    ],
    [
      [0, -h / 2 - trim / 2, 0.8],
      [w + trim * 2, trim, 1.7],
    ],
    [
      [-w / 2 - trim / 2, 0, 0.7],
      [trim, h, 1.5],
    ],
    [
      [w / 2 + trim / 2, 0, 0.7],
      [trim, h, 1.5],
    ],
  ]
  for (const side of [-1, 1]) {
    const cx = (side * w) / 4,
      z0 = side > 0 ? 0.1 : -0.4
    parts.push(
      [
        [cx, h / 2 - 0.8, z0],
        [w / 2 + 0.6, 1.6, 0.9],
      ],
      [
        [cx, -h / 2 + 0.8, z0],
        [w / 2 + 0.6, 1.6, 0.9],
      ],
      [
        [cx - w / 4 + 0.6, 0, z0],
        [1.5, h, 0.9],
      ],
      [
        [cx + w / 4 - 0.6, 0, z0],
        [1.5, h, 0.9],
      ],
    )
  }
  k.add(
    sash,
    gather(k, `sash:${w}:${h}:${trim}`, () => new T.BoxGeometry(), parts),
    'trim',
    0,
    0,
    0,
  )
  const pane = k.geometry('sash-pane', () => new T.PlaneGeometry(1, 1))
  for (const [x, wide, z, glass] of [
    [0, w, -0.35, k.dimGlass()],
    [0, w, -0.5, k.clearGlass()],
    // The insect screen over the half that slides.
    [-w / 4, w / 2, -0.3, k.insectScreen()],
  ] as const) {
    const m = k.add(sash, pane, glass, x, 0, z)
    m.scale.set(wide, h, 1)
    m.castShadow = false
  }
}

// Lowest and highest point of an outline on one upright.
function span(points: P2[], x: number): P2 {
  const ys = points.flatMap((a, n) => {
    const b = points[(n + 1) % points.length]
    return a[0] !== b[0] && (a[0] - x) * (b[0] - x) <= 0
      ? [a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])]
      : []
  })
  return [Math.min(...ys), Math.max(...ys)]
}
const cutout = ({ x, y, w, h }: Hole) =>
  new T.Path([
    new T.Vector2(x, y),
    new T.Vector2(x, y + h),
    new T.Vector2(x + w, y + h),
    new T.Vector2(x + w, y),
  ])

export function gardenShed(k: Kit, parent: T.Group, i: Item) {
  // World inches, moved to the item's center. Heights hang from the ridge.
  const { at, size, front, tall, back, west, step, seam, east, floor, play, loft, doors, porch, stairs } =
    shedPlan
  const g = new T.Group()
  g.scale.set(i.w / size.w, 1, i.d / size.d)
  g.position.set(-at.x * g.scale.x, i.h - shedPlan.ridge, -at.z * g.scale.z)
  parent.add(g)
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, tone: Tone, r = 0) =>
    k.box(g, x, y, z, w, h, d, tone, r)
  const [low, high] = [shedLow, shedHigh]
  const lowRidge = (front + back) / 2,
    ridge = (tall + back) / 2
  const [main, side] = doors
  const framing = new Lumber(88)

  // Flat sheets of sheathing at true size.
  const sheet = (key: string, points: P2[], holes: Hole[] = []) =>
    k.geometry(`shed-sheet:${key}`, () => {
      const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
      for (const h of holes) shape.holes.push(cutout(h))
      const geo = new T.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: false })
      const { uv } = geo.attributes
      for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) / 48, uv.getY(n) / 48)
      return geo
    })
  type Wall = {
    key: string
    // Where the wall's own x and y start, and the turn that makes its x run along it.
    at: V3
    turn: number
    // Painted parts outside. The sheathing and studs behind them follow one outline.
    outside: { points: P2[]; finish: 'laps' | 'shakes' }[]
    points: P2[]
    holes?: Hole[]
    // Side of the wall, in its own z, that faces into the shed.
    inner?: 1 | -1
  }
  const wall = ({ key, at, turn, outside, holes = [], inner = -1, ...rest }: Wall) => {
    let { points } = rest
    const face = new T.Group()
    face.position.set(...at)
    face.rotation.y = turn
    g.add(face)
    outside.forEach((part, n) => {
      const xs = part.points.map((p) => p[0])
      sided(
        k,
        face,
        `${key}:${n}`,
        part.points,
        part.finish,
        [0, 0, 0],
        0,
        holes.filter((h) => h.x > Math.min(...xs) - 1 && h.x < Math.max(...xs)),
      )
    })
    // Everything behind the paint stops short of the ends, inside the walls that meet it there.
    const ends = points.map((p) => p[0])
    const [first, last] = [Math.min(...ends) + 1, Math.max(...ends) - 1]
    points = points.map(([x, y]) => [Math.min(last, Math.max(first, x)), y])
    k.add(face, sheet(key, points, holes), k.sheathing(), 0, 0, inner < 0 ? -0.45 : 0.9)
    // Two-by-fours: plates along the edges, studs 16 in apart, and a frame around each opening.
    framing.place.makeRotationY(turn).setPosition(...at)
    const [z0, z1] = inner < 0 ? [-3.95, -0.45] : [1.35, 4.85]
    const xs = [...new Set(points.map((p) => p[0]))].sort((a, b) => a - b)
    const upright = (x: number, from = -Infinity, to = Infinity) => {
      const [a, b] = [-0.75, 0.75].map((dx) => span(points, Math.min(xs.at(-1)!, Math.max(xs[0], x + dx))))
      framing.board(
        x - 0.75,
        x + 0.75,
        z0,
        z1,
        [Math.max(a[0] + 1.5, from), Math.max(b[0] + 1.5, from)],
        [Math.min(a[1] - 1.5, to), Math.min(b[1] - 1.5, to)],
        pine,
      )
    }
    for (let n = 1; n < xs.length; n++) {
      const [a, b] = [span(points, xs[n - 1] + 0.01), span(points, xs[n] - 0.01)]
      framing.board(xs[n - 1], xs[n], z0, z1, [a[1] - 1.5, b[1] - 1.5], [a[1], b[1]], pine)
      if (a[0] < floor + 4) framing.board(xs[n - 1], xs[n], z0, z1, [a[0]], [a[0] + 1.5], pine)
    }
    const from = xs[0] + 0.75,
      to = xs.at(-1)! - 0.75
    for (let x = from; ; x = Math.min(x + 16, to)) {
      const cut = holes.filter((h) => x > h.x - 2.4 && x < h.x + h.w + 2.4).sort((a, b) => a.y - b.y)
      let foot = -Infinity
      for (const h of cut) {
        if (h.y - Math.max(foot, span(points, x)[0]) > 6) upright(x, foot, h.y - 1.5)
        foot = h.y + h.h + 1.5
      }
      upright(x, foot)
      if (x >= to) break
    }
    for (const h of holes) {
      for (const x of [h.x - 0.8, h.x + h.w + 0.8]) upright(x)
      framing.board(h.x, h.x + h.w, z0, z1, [h.y + h.h], [h.y + h.h + 1.5], pine)
      const door = doors.some((d) => Math.abs(d.foot - h.y) < 0.1)
      if (!door) framing.board(h.x, h.x + h.w, z0, z1, [h.y - 1.5], [h.y], pine)
      // The lining of the opening.
      const deep = 5,
        mid = inner < 0 ? -1.6 : 2.5
      for (const x of [h.x + 0.3, h.x + h.w - 0.3]) k.box(face, x, h.y + h.h / 2, mid, 0.6, h.h, deep, 'trim')
      k.box(face, h.x + h.w / 2, h.y + h.h - 0.3, mid, h.w, 0.6, deep, 'trim')
      k.box(face, h.x + h.w / 2, h.y + (door ? 0 : 0.3), mid, h.w, 0.6, deep, door ? 'mocha' : 'trim')
    }
    framing.place.identity()
  }
  const opening = (d: (typeof doors)[number], from: number): Hole => ({
    x: d.z - d.w / 2 - from,
    y: d.foot,
    w: d.w,
    h: d.h,
  })
  const block = (x0: number, x1: number, y0: number, a: number, b = a): P2[] => [
    [x0, y0],
    [x1, y0],
    [x1, b],
    [x0, a],
  ]
  const foot = 29,
    ground = 24.6

  // Garden shed. Its window looks at the house, and its door opens off the landing.
  {
    const wide = east - step
    wall({
      key: 'front',
      at: [east, 0, front + 0.9],
      turn: Math.PI,
      outside: [{ points: block(0, wide, foot, low(front)), finish: 'laps' }],
      points: block(0, wide, floor, low(front)),
      holes: [{ x: east - 266.7, y: 83.5, w: 30.2, h: 30.5 }],
    })
    sliderSash(k, g, 251.6, 98.75, front, 30.2, 30.5, Math.PI)
    const gable = (y: number): P2[] => [
      [0, y],
      [back - front, y],
      [back - front, low(back)],
      [lowRidge - front, low(lowRidge)],
      [0, low(front)],
    ]
    wall({
      key: 'north',
      at: [east, 0, front],
      turn: -north,
      outside: [{ points: gable(foot), finish: 'laps' }],
      points: gable(floor),
      inner: 1,
    })
    wall({
      key: 'return',
      at: [step + 0.9, 0, front],
      turn: -north,
      outside: [{ points: block(0, tall - front, foot, low(front), low(tall)), finish: 'laps' }],
      points: block(0, tall - front - 1, floor, low(front), low(tall - 1)),
      holes: [opening(main, front)],
    })
    // Posts in the two corners where the back of the siding would show.
    framing.box(step + 2.6, (floor + low(tall)) / 2, tall - 1.3, 3.4, low(tall) - floor - 1, 2.5, pine)
    framing.box(seam + 0.8, (floor + low(back)) / 2, back - 2.15, 3.4, low(back) - floor, 2.5, pine)
    wall({
      key: 'rear-low',
      at: [seam, 0, back - 0.9],
      turn: 0,
      outside: [{ points: block(0, east - seam, foot, low(back)), finish: 'laps' }],
      points: block(0.5, east - seam, floor, low(back)),
    })
  }
  // Playhouse. The wall that divides it from the garden shed goes on up as its north wall above the low roof.
  {
    const upper = { x: seam - 177.2, y: 132.5, w: 37.4, h: 26 }
    wall({
      key: 'street',
      at: [seam, 0, tall + 0.9],
      turn: Math.PI,
      outside: [
        { points: block(0, seam - step, low(tall) - 1, high(tall)), finish: 'laps' },
        { points: block(seam - step, seam - 178, ground, high(tall)), finish: 'laps' },
        { points: block(seam - 178, seam - west, ground, high(tall)), finish: 'shakes' },
      ],
      points: block(0, seam - west, play, high(tall)),
      holes: [{ ...upper, y: 52, h: 30 }, upper],
    })
    sliderSash(k, g, 158.5, 67, tall, 37.4, 30, Math.PI)
    sliderSash(k, g, 158.5, upper.y + upper.h / 2, tall, 37.4, 26, Math.PI)
    const gable = (y: number, z0: number = tall, z1: number = back): P2[] => [
      [z0 - tall, y],
      [z1 - tall, y],
      [z1 - tall, high(z1)],
      ...(z0 < ridge && z1 > ridge ? [[ridge - tall, high(ridge)] as P2] : []),
      [z0 - tall, high(z0)],
    ]
    const lower = { x: 12.9, y: 57.4, w: 22.5, h: 24.1 },
      above = { x: 13, y: 134, w: 22.1, h: 22.2 }
    wall({
      key: 'south',
      at: [west + 0.9, 0, tall],
      turn: -north,
      outside: [
        { points: gable(ground, tall, tall + 40), finish: 'shakes' },
        { points: gable(ground, tall + 40, back), finish: 'laps' },
      ],
      points: gable(play),
      holes: [lower, above, opening(side, tall)],
    })
    for (const h of [lower, above])
      sliderSash(k, g, west, h.y + h.h / 2, tall + h.x + h.w / 2, h.w, h.h, -north)
    wall({
      key: 'seam',
      at: [seam, 0, tall],
      turn: -north,
      outside: [
        {
          points: [
            [0, low(tall) - 1],
            [lowRidge - tall, low(lowRidge) - 1],
            [back - tall, low(back) - 1],
            [back - tall, high(back)],
            [ridge - tall, high(ridge)],
            [0, high(tall)],
          ],
          finish: 'laps',
        },
      ],
      points: gable(play),
      inner: 1,
    })
    wall({
      key: 'rear-tall',
      at: [west, 0, back - 0.9],
      turn: 0,
      outside: [{ points: block(0, seam - west, ground, high(back)), finish: 'laps' }],
      points: block(0, seam - west - 0.5, play, high(back)),
    })
  }

  // Floors: worn sheets below, and plywood on joists upstairs with an opening over the stairs.
  box((step + east) / 2, floor - 0.5, (front + tall) / 2 + 0.5, east - step - 2, 1, tall - front - 1, 'mocha')
  box((seam + east) / 2, floor - 0.5, (tall + back - 1) / 2, east - seam - 2, 1, back - tall - 1, 'mocha')
  box((west + seam) / 2, play - 0.5, (tall + back) / 2, seam - west - 2, 1, back - tall - 2, 'mocha')
  const { first, second, well, landing: top } = stairs
  // One sheet, so no joint shows where it narrows beside the opening.
  const boards = k.geometry('loft-floor', () => {
    const [x0, x1, z0, z1] = [west + 1.2, seam - 1.2, tall + 1.2, back - 1.2]
    const shape = new T.Shape(
      [
        [x0, z0],
        [x1, z0],
        [x1, well.z],
        [well.x, well.z],
        [well.x, z1],
        [x0, z1],
      ].map(([x, z]) => new T.Vector2(x, -z)),
    )
    return new T.ExtrudeGeometry(shape, { depth: 0.75, bevelEnabled: false }).rotateX(-north)
  })
  k.add(g, boards, 'studs', 0, loft - 0.745, 0)
  for (let z = tall + 4.5; z < back - 2; z += 16) {
    const end = z > well.z ? well.x : seam - 3
    framing.box((west + end) / 2 + 1.5, loft - 4, z, end - west - 4, 6.5, 1.5, [186, 146, 100])
    if (end === well.x) k.box(g, end - 2.4, loft - 4.4, z, 1.6, 6, 1.9, 'steel')
  }
  framing.box(well.x - 0.75, loft - 4, (well.z + back) / 2, 1.5, 6.5, back - well.z - 2, pine)
  framing.box((well.x + seam) / 2, loft - 4, well.z - 0.75, seam - well.x - 4, 6.5, 1.5, pine)

  // Undersides of the roofs, on rafters 2 ft apart.
  const lid = (from: number, to: number, z0: number, z1: number, y: (z: number) => number) => {
    const angle = Math.atan2(y(z1) - y(z0), z1 - z0),
      long = Math.hypot(y(z1) - y(z0), z1 - z0)
    const panel = k.add(
      g,
      sheet(`lid:${from}:${z0}`, block(0, to - from - 1, 0, long)),
      k.sheathing(),
      from + 0.5,
      y(z0) - 0.6,
      z0,
    )
    panel.rotation.x = north - angle
    const count = Math.max(2, Math.round((to - from) / 24))
    for (let n = 0; n <= count; n++) {
      const x = from + 1.5 + ((to - from - 3) * n) / count
      framing.solid(
        [-4.4, -0.9].flatMap((d): V3[] => [
          [x - 0.75, y(z0) + d, z0],
          [x + 0.75, y(z0) + d, z0],
          [x + 0.75, y(z1) + d, z1],
          [x - 0.75, y(z1) + d, z1],
        ]),
        pine,
      )
    }
  }
  lid(step, east, front, tall, low)
  lid(seam, east, tall, lowRidge, low)
  lid(seam, east, lowRidge, back, low)
  lid(west, seam, tall, ridge, high)
  lid(west, seam, ridge, back, high)
  // A board between two points. Its width runs along u, square to its length.
  const strut = (from: V3, to: V3, u: V3, w: number, t: number, tone = pine) => {
    const [a, b, wide] = [from, to, u].map((p) => new T.Vector3(...p))
    const side = wide.clone().cross(b.clone().sub(a).normalize())
    framing.solid(
      [a, b].flatMap((p) =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([m, n]) =>
          p
            .clone()
            .addScaledVector(wide, (m * w) / 2)
            .addScaledVector(side, (n * t) / 2)
            .toArray(),
        ),
      ),
      tone,
    )
  }
  // One truss under each roof: a tie from slope to slope, and three webs that meet at the ridge.
  for (const [x, z, y, slope, down] of [
    [178, ridge, high, 0.46, 19],
    [263, lowRidge, low, 0.5, 21],
  ] as const) {
    const peak = y(z) - 5,
      tie = peak - down,
      half = down / slope
    strut([x, tie, z - half], [x, tie, z + half], [1, 0, 0], 1.5, 3.5)
    for (const dz of [-9, 0, 9]) strut([x, tie, z + dz * 1.6], [x, peak, z], [1, 0, 0], 1.5, 2.5)
  }

  // The little stairs, in pale new lumber with open risers.
  for (const z of [first.z[0] - 0.75, first.z[1] + 0.75])
    strut([180.5, play + 2, z], [top.x[0], top.y - 2, z], [0, 0, 1], 1.5, 5.5)
  const across = (first.z[0] + first.z[1]) / 2
  for (const t of first.treads)
    framing.box(t.x, t.y - 0.75, across, 6.5, 1.5, first.z[1] - first.z[0], dusty, 0.08)
  const [lx, lz] = [(top.x[0] + top.x[1]) / 2, (top.z[0] + top.z[1]) / 2],
    [lw, ld] = [top.x[1] - top.x[0], top.z[1] - top.z[0]]
  framing.box(lx, top.y - 0.35, lz, lw, 0.7, ld, dusty, 0.05)
  for (const z of [top.z[0] + 0.75, top.z[1] - 0.75]) framing.box(lx, top.y - 2.5, z, lw, 3.5, 1.5, pine)
  for (const x of [top.x[0] + 0.75, top.x[1] - 0.75]) {
    framing.box(x, top.y - 2.5, lz, 1.5, 3.5, ld - 3, pine)
    for (const z of [top.z[0] + 2.5, top.z[1] - 2.5])
      framing.box(x, (play + top.y - 4.3) / 2, z, 1.5, top.y - 4.3 - play, 3.5, pine)
  }
  for (const x of [top.x[0] - 0.4, top.x[1] + 0.9])
    strut([x, top.y - 3, top.z[0] + 1.5], [x, loft - 2, well.z - 0.5], [1, 0, 0], 1.5, 5.3)
  for (const t of second) framing.box(lx + 0.2, t.y - 0.75, t.z, lw - 0.8, 1.5, stairs.deep, dusty, 0.08)
  // Uprights guard the opening, close together, with a board along their tops.
  for (let z = well.z + 2; z < back - 4; z += 6.5) framing.box(well.x + 0.8, loft + 14, z, 1.5, 44, 3.5, pine)
  framing.box(well.x + 0.8, loft + 36.7, (well.z + back) / 2 - 1, 3.5, 1.5, back - well.z - 3, pine)
  framing.mesh(k, g, 'shed-framing')

  // Doors on hinges. Both swing in.
  for (const d of doors) {
    const painted = d === main
    const casing = painted ? 3.4 : 3
    const frame = new T.Group()
    frame.position.set(d.x, d.foot, d.z)
    frame.rotation.y = -north
    g.add(frame)
    for (const x of [-1, 1])
      k.box(frame, x * (d.w / 2 + casing / 2), d.h / 2 + 0.3, 0.6, casing, d.h + 0.6, 1.5, 'trim')
    k.box(frame, 0, d.h + 1.3, 0.7, d.w + casing * 2, 2.6, 1.7, 'trim')
    const leaf = new T.Group()
    leaf.name = d.id
    leaf.position.set(d.w / 2 - 0.7, 0, 0.1)
    frame.add(leaf)
    const mid = -d.w / 2 + 0.7,
      wide = d.w - 1.4
    if (painted) {
      const panel: Step[] = [
        [0, 0],
        [0.35, -0.3],
        [0.9, -0.42],
        [1.5, -0.1],
      ]
      k.box(leaf, mid, d.h / 2, 0, wide, d.h - 0.8, 1.2, 'trim')
      for (const x of [-1, 1])
        for (const [y, h] of [
          [70.5, 9.5],
          [47.5, 27],
          [16.5, 24],
        ])
          for (const out of [-1, 1]) {
            const face = k.add(leaf, molded(k, 9.6, h, panel), 'trim', mid + x * 6.5, y, out * 0.72)
            if (out < 0) face.rotation.y = Math.PI
          }
    } else {
      // Bare boards laid over a slab leave two tall panels with their corners cut off.
      const boards = new Lumber(41)
      boards.box(mid, d.h / 2, 0, wide, d.h - 0.8, 0.9, [176, 169, 156], 0.05)
      // Green with damp at the foot.
      boards.box(mid, 2.6, 0, wide, 4.4, 1.96, [140, 142, 116], 0.05)
      boards.mesh(k, leaf, 'playhouse-door')
      const over = k.geometry('playhouse-panels', () => {
        const shape = new T.Shape(
          block(-wide / 2, wide / 2, 0.4, d.h - 0.4).map(([x, y]) => new T.Vector2(x, y)),
        )
        const half = wide / 2 - 2.9
        for (const [a, b] of [
          [5, 31.3],
          [36.3, d.h - 4],
        ])
          shape.holes.push(
            new T.Path(
              [
                [-half, a + 5],
                [-half, b - 5],
                [-half + 5.2, b],
                [half - 5.2, b],
                [half, b - 5],
                [half, a + 5],
                [half - 5.2, a],
                [-half + 5.2, a],
              ].map(([x, y]) => new T.Vector2(x, y)),
            ),
          )
        const geo = new T.ExtrudeGeometry(shape, {
          depth: 1.9,
          bevelEnabled: false,
        }).translate(0, 0, -0.95)
        const { uv, position } = geo.attributes
        const tint = linear(pale, 1.95)
        const color = new Float32Array(position.count * 3)
        for (let n = 0; n < position.count; n++) {
          uv.setXY(n, position.getY(n) / 54, (position.getX(n) + position.getZ(n)) / 19)
          color.set(tint, n * 3)
        }
        geo.setAttribute('color', new T.BufferAttribute(color, 3))
        return geo
      })
      k.add(leaf, over, k.lumber(), mid, 0, 0)
    }
    for (const out of [-1, 1]) {
      const handle = new T.Group()
      handle.position.set(-d.w + (painted ? 4 : 3), painted ? 36 : 33.7, out * (painted ? 0.6 : 0.95))
      if (out < 0) handle.rotation.y = Math.PI
      leaf.add(handle)
      knob(k, handle, 0, 0, 0, 1, painted ? 'metal' : 'steel')
    }
  }

  // White boards at every corner, beside the shingles, and across the south wall under the loft windows.
  const eave = (z: number) => high(z) - 1
  for (const [x, z, from, to, slim] of [
    [east, front, foot, 121, 0],
    [step, front, foot, 121, 0],
    [west, tall, ground, eave(tall), 0],
    [178.8, tall, 38, eave(tall), 1],
    [seam - 0.6, tall, low(tall), eave(tall), 0],
    [east, back, foot, 121, 0],
    [west, back, ground, eave(back), 0],
  ] as const) {
    const wide = slim ? 2.6 : 3.4
    box(x, (from + to) / 2, z - (slim ? 0.4 : 0), wide, to - from, slim ? 1.4 : wide, 'trim')
  }
  for (const [from, to] of [
    [ground, 111],
    [131, eave(tall + 39.8)],
  ])
    box(west - 0.35, (from + to) / 2, tall + 39.8, 1.3, to - from, 2.6, 'trim')
  box(west - 0.5, 129.3, (tall + back) / 2, 1.5, 4.1, back - tall + 1, 'trim')

  // Roofs, with white boards along their edges.
  const roof = (from: number, to: number, z0: number, z1: number, y: (z: number) => number) => {
    const angle = Math.atan2(y(z1) - y(z0), z1 - z0)
    const long = Math.hypot(y(z1) - y(z0), z1 - z0) + 0.8
    roofSlab(
      k,
      g,
      (from + to) / 2,
      (y(z0) + y(z1)) / 2 + 1.2,
      (z0 + z1) / 2,
      to - from,
      2.4,
      long,
      'x',
    ).rotation.x = -angle
  }
  const edge = (x: number, z0: number, z1: number, y: (z: number) => number) => {
    const angle = Math.atan2(y(z1) - y(z0), z1 - z0)
    box(
      x,
      (y(z0) + y(z1)) / 2 - 1.6,
      (z0 + z1) / 2,
      1.2,
      5,
      Math.hypot(y(z1) - y(z0), z1 - z0) + 1,
      'trim',
    ).rotation.x = -angle
  }
  roof(step - 8, east + 9, 881, tall, low)
  roof(seam, east + 9, tall, lowRidge, low)
  roof(seam, east + 9, lowRidge, back + 8, low)
  box((step + east) / 2 + 0.5, low(881) - 1.4, 880.6, east - step + 17, 5, 1.3, 'trim')
  edge(step - 8, 881, tall, low)
  edge(east + 9, 881, lowRidge, low)
  edge(east + 9, lowRidge, back + 8, low)
  roof(west - 8, seam + 6, 922, ridge, high)
  roof(west - 8, seam + 6, ridge, back + 10, high)
  box((west + seam) / 2 - 1, high(922) - 1.4, 921.6, seam - west + 14, 5.4, 1.3, 'trim')
  for (const x of [west - 8, seam + 6]) {
    edge(x, 922, ridge, high)
    edge(x, ridge, back + 10, high)
  }
  // A narrow roof over the porch, closed at both ends.
  {
    const [out, drop, long] = [16, 17.7, back - tall + 8.5],
      mid = (tall + back) / 2
    const slope = Math.atan2(drop, out),
      reach = Math.hypot(out, drop)
    roofSlab(k, g, west - out / 2, 127.2 - drop / 2 + 0.6, mid, reach + 1, 2, long, 'z').rotation.z = slope
    box(west - out - 0.3, 107.6, mid, 1.2, 4.6, long + 1, 'trim')
    box(west - out / 2, 105.9, mid, out, 0.6, long, 'trim')
    for (const end of [-1, 1]) {
      const cheek = k.geometry('porch-cheek', () => {
        const shape = new T.Shape([
          new T.Vector2(-out, 105.6),
          new T.Vector2(0, 105.6),
          new T.Vector2(0, 126.4),
          new T.Vector2(-out, 109),
        ])
        return new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5)
      })
      k.add(g, cheek, 'trim', west, 0, mid + (end * long) / 2)
    }
  }

  // The landing on its piers, and the porch with its three mossy rails.
  const wood = new Lumber(301)
  for (let n = 0; n < 11; n++) {
    const z = front + 1.8 + n * 4
    if (z < tall) wood.box(170, 37.2, z, 65, 1.5, 3.7, n % 3 ? mossy : [116, 96, 74], 0.16)
  }
  wood.box(170, 33, front - 0.6, 66, 7.4, 1.6, [128, 88, 58], 0.05)
  wood.box(137.4, 33, 911, 1.6, 7.4, 44, [128, 88, 58], 0.05)
  for (const [x, z] of [
    [142, 894],
    [170, 894],
    [197, 894],
    [142, 926],
  ])
    wood.box(x, 24, z, 3.6, 12, 3.6, [120, 92, 66], 0.05)
  {
    const { x: edge, y: deck, from, to, rail } = porch
    const run = (tall + back) / 2,
      boards = 8,
      each = (west - edge) / boards
    for (let n = 0; n < boards; n++)
      wood.box(edge + (n + 0.5) * each, deck - 0.75, run, each - 0.35, 1.5, back - tall, mossed[n % 4], 0.14)
    wood.box(edge - 0.6, deck - 3.5, run, 1.4, 5.5, back - tall, gray, 0.1)
    for (const z of [tall + 1, back - 1])
      wood.box((edge + west) / 2, deck - 3.5, z, west - edge, 4, 1.4, gray, 0.1)
    // A cap on a two-by-four on edge, square balusters, and a rail a little above the boards.
    const railing = (a: P2, b: P2, count: number) => {
      const along = a[0] === b[0] ? 1 : 0,
        long = b[along] - a[along],
        [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      const bar = (y: number, h: number, thick: number, tone: RGB) =>
        along ? wood.box(x, y, z, thick, h, long, tone, 0.14) : wood.box(x, y, z, long, h, thick, tone, 0.14)
      bar(rail - 0.7, 1.4, 4.8, mossed[0])
      bar(rail - 3.2, 3.5, 1.5, gray)
      bar(deck + 3.7, 3.4, 1.5, gray)
      for (let n = 1; n <= count; n++) {
        const t = a[along] + (long * n) / (count + 1)
        const [px, pz] = along ? [x, t] : [t, z]
        wood.board(px - 0.85, px + 0.85, pz - 0.85, pz + 0.85, [deck + 3], [rail - 3], gray, 0.16, damp)
      }
    }
    const line = edge + 1.8
    railing([line, tall + 3], [west, tall + 3], 5)
    railing([line, tall + 2], [line, from], 4)
    railing([line - 2, to + 2.5], [west, to + 2.5], 6)
    for (const z of [tall + 3.6, from - 1.8, to + 2.5]) {
      wood.board(line - 1.8, line + 1.8, z - 1.8, z + 1.8, [deck - 4.5], [rail - 1.4], gray, 0.08, damp)
      wood.box(line, rail - 0.65, z, 4.9, 1.45, 4.9, mossed[0], 0.08)
    }
  }
  wood.mesh(k, g, 'shed-landing')
  for (const [x, z] of [
    [142, 894],
    [170, 894],
    [197, 894],
    [206, front + 3],
    [250, front + 3],
    [292, front + 3],
  ])
    k.box(g, x, 20, z, 11, 9, 11, 'concrete', 0.4)
  stored(k, g)
}

// What is kept in there: guitar cases upstairs, a pressure washer below, and garden things next door.
function stored(k: Kit, g: T.Group) {
  const { west, seam, back, tall, front, play, loft, floor } = shedPlan
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, tone: Tone, r = 0) =>
    k.box(g, x, y, z, w, h, d, tone, r)
  const outline = k.geometry('guitar-case', () => {
    const shape = new T.Shape()
    shape.moveTo(-3, 0)
    shape.bezierCurveTo(-9, 0, -9.4, 5, -8.6, 9.5)
    shape.bezierCurveTo(-8, 12.5, -6.4, 13.5, -6.6, 16)
    shape.bezierCurveTo(-6.8, 20, -5.4, 22, -3.1, 23)
    shape.lineTo(-3.1, 41)
    shape.quadraticCurveTo(-3, 42.5, 0, 42.5)
    shape.quadraticCurveTo(3, 42.5, 3.1, 41)
    shape.lineTo(3.1, 23)
    shape.bezierCurveTo(5.4, 22, 6.8, 20, 6.6, 16)
    shape.bezierCurveTo(6.4, 13.5, 8, 12.5, 8.6, 9.5)
    shape.bezierCurveTo(9.4, 5, 9, 0, 3, 0)
    shape.closePath()
    return new T.ExtrudeGeometry(shape, {
      depth: 4.4,
      bevelEnabled: true,
      bevelSize: 0.5,
      bevelThickness: 0.5,
      bevelSegments: 2,
      curveSegments: 8,
    }).translate(0, 0.5, -2.2)
  })
  const cases: Tone[] = ['clay', 'enamel', 'forest', 'natural', 'espresso', 'powder', 'clay']
  cases.forEach((tone, n) => {
    const one = new T.Group()
    one.position.set(west + 18.5, loft, tall + 46 + n * 6.6)
    one.rotation.z = 0.13
    g.add(one)
    k.add(one, outline, tone, 0, 0, 0)
    for (const y of [8, 19, 33])
      k.box(one, y === 33 ? 3.6 : y === 8 ? 9.3 : 6.9, y, 0, 0.3, 1.3, 0.9, 'brass', 0.1)
    k.box(one, 8.4, 12.6, 0, 1.2, 0.9, 3.6, 'black', 0.3)
  })
  // Boxed games in the corner, and a tote beside the opening.
  const lids: Tone[] = [
    'navy',
    'cherry',
    'forest',
    'golden',
    'plum',
    'slate',
    'rust',
    'teal',
    'black',
    'wine',
  ]
  lids.forEach((tone, n) =>
    box(seam - 13 + (n % 3) * 0.3, loft + 1.2 + n * 2.4, tall + 13, 11.6, 2.3, 8.4, tone, 0.08),
  )
  box(188, loft + 7, back - 14, 15, 13, 21, 'blueberry', 0.8)
  box(188, loft + 14, back - 14, 16.4, 1.4, 22.4, 'blueberry', 0.5)

  // Electric pressure washer: a lime case low between its wheels, under a tall gray handle.
  const [px, pz] = [186, tall + 44]
  box(px, play + 9.5, pz, 13, 11, 11, 'limeCase', 1.4)
  box(px, play + 27.5, pz - 4.6, 14.5, 4.2, 1.4, 'limeCase', 0.4)
  box(px, play + 18.4, pz - 0.5, 9.5, 5.4, 6.4, 'black', 1.2)
  box(px, play + 9.8, pz + 5.6, 6, 4, 0.3, 'black', 0.2)
  const bar = tube(
    k,
    'washer-handle',
    [
      [-7.6, 3, 0],
      [-7.6, 20, -2],
      [-7.2, 32, -5],
      [-4.6, 34.3, -5.6],
      [4.6, 34.3, -5.6],
      [7.2, 32, -5],
      [7.6, 20, -2],
      [7.6, 3, 0],
    ],
    0.65,
    40,
    8,
  )
  k.add(g, bar, 'platinum', px, play, pz + 0.5)
  for (const x of [-1, 1]) k.cylinder(g, px + x * 8.4, play + 4, pz + 1, 4, 1.8, 'black').rotation.z = north
  // A dog crate folded flat under the upper steps.
  const wires: [V3, V3][] = []
  for (let n = 0; n <= 8; n++)
    wires.push([
      [0, n * 3.5 - 14, 0],
      [0.3, 0.2, 34],
    ])
  for (let n = 0; n <= 24; n++)
    wires.push([
      [0.2, 0, n * 1.4 - 16.8],
      [0.2, 28.2, 0.13],
    ])
  k.add(
    g,
    gather(k, 'folded-crate', () => new T.BoxGeometry(), wires),
    'black',
    seam - 6.6,
    play + 14.6,
    back - 44,
  )

  // Garden shed: two sets of shelves on the back wall beside the divider, a sprayer, a spreader and a round light.
  const shelf = (x: number, w: number, d: number, levels: number, h: number, tone: Tone, thick: number) => {
    const z = back - 5 - d / 2
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        box(x + a * (w / 2 - 0.8), floor + h / 2, z + b * (d / 2 - 0.8), thick, h, thick, tone)
    for (let n = 0; n < levels; n++)
      box(x, floor + 4 + ((h - 4.5) * n) / (levels - 1), z, w, tone === 'white' ? 0.5 : 0.9, d, tone)
    return z
  }
  const z = shelf(248, 30, 12, 5, 58, 'studs', 1.5)
  shelf(272, 16, 12, 4, 50, 'white', 0.6)
  const rows: [number, number, number, number, number, Tone][] = [
    [238, 5, 0, 2.1, 10, 'forest'],
    [244, 5, 1, 1.4, 11, 'black'],
    [249, 5, 0, 2.6, 5, 'iron'],
    [259, 5, 0, 1.4, 10, 'black'],
    [238, 4, 1, 2, 9, 'plum'],
    [252, 4, 0, 5, 7, 'golden'],
    [241, 3, 0, 2.6, 9, 'china'],
    [255, 3, 0, 5.4, 4, 'black'],
    [268, 8, 0, 3, 10, 'china'],
    [276, 8, 0, 2, 9, 'leaf'],
  ]
  for (const [x, level, dz, r, h, tone] of rows) {
    const y = level === 8 ? floor + 50 : floor + 4 + (53.5 * (level - 1)) / 4 + 0.5
    if (r > 4.5) box(x, y + h / 2, z + dz, r * 2, h, 7, tone, 0.4)
    else k.cylinder(g, x, y + h / 2, z + dz, r, h, tone, 0.82)
  }
  k.cylinder(g, 288, floor + 7.5, front + 30, 4.4, 15, 'china', 0.86)
  k.cylinder(g, 288, floor + 16, front + 30, 1.9, 2.4, 'black')
  k.cylinder(g, 282, floor + 13, front + 52, 8.5, 10, 'fern', 0.55)
  for (const x of [-6, 6])
    k.cylinder(g, 282 + x, floor + 4.5, front + 52, 4.5, 1.6, 'black').rotation.z = north
  const grip = k.box(g, 282, floor + 27, front + 41, 1, 32, 1, 'black')
  grip.rotation.x = -0.75
  k.add(
    g,
    k.geometry('shed-lamp', () => new T.SphereGeometry(3.4, 24, 12)),
    'frost',
    250,
    shedLow(935) - 6,
    935,
  ).scale.set(1, 0.5, 1)
}
