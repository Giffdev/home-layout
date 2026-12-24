import * as T from 'three'
import type { Item } from './model.ts'
import type { Kit, Tone } from './surfaces.ts'
import { barPull, gather, knob, loft, molded, pierced, tube, type Step, type V3 } from './forms.ts'

// Door faces: a square frame with a stepped inner edge, a raised centre panel, and a flat one.
const framed: Step[] = [
  [0, -0.75],
  [0, -0.05],
  [0.05, 0],
  [2.55, 0],
  [2.62, -0.1],
  [2.84, -0.1],
  [2.98, -0.3],
  [3.2, -0.34],
]
const raised: Step[] = [
  [0, -0.75],
  [0.02, -0.17],
  [0.17, 0],
  [2, 0],
  [2.12, -0.22],
  [2.36, -0.24],
  [3.3, -0.06],
  [3.4, -0.06],
]
const shaker: Step[] = [
  [0, -0.75],
  [0, -0.04],
  [0.04, 0],
  [2.25, 0],
  [2.27, -0.3],
]
const slab: Step[] = [
  [0, -0.75],
  [0, -0.06],
  [0.06, 0],
]
const styleOf = (f: Tone) => (f === 'black' ? framed : f === 'ivory' ? raised : shaker)
const stain = (f: Tone): Tone => (f === 'black' ? 'ebony' : f === 'ivory' ? 'trim' : f)

export function frontsOf(i: Item) {
  let x = -i.w / 2
  return (i.fronts ?? []).map((text) => {
    const [size, kind] = text.split(':')
    const w = Number(size)
    x += w
    return { x: x - w / 2, w, kind }
  })
}

export function face(
  k: Kit,
  g: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  f: Tone,
  flat = h < 7,
) {
  const gap = 0.12
  k.add(g, molded(k, w - gap, h - gap, flat ? slab : styleOf(f)), stain(f), x, y, z)
}

// Base units: recessed toe kick, one carcass, and whatever fronts the item lists.
export function baseUnits(
  k: Kit,
  g: T.Object3D,
  i: Item,
  back: number,
  front: number,
  top: number,
  f: Tone = i.finish,
) {
  const tone = stain(f)
  const toe = 4.3,
    deep = front - back
  const run = frontsOf(i)
  const left = -i.w / 2,
    wide = run.reduce((sum, { w }) => sum + w, 0) || i.w
  const bays = run.filter(({ kind }) => kind !== 'panel')
  const from = bays.length ? bays[0].x - bays[0].w / 2 : left
  const to = bays.length ? bays[bays.length - 1].x + bays[bays.length - 1].w / 2 : left + wide
  if (bays.length) {
    k.box(g, (from + to) / 2, toe / 2, back + (deep - 3.6) / 2, to - from, toe, deep - 3.6, 'black')
    // Leave room for the bowls under a sink.
    const lid = i.kind === 'sink' ? top - 8.4 : top
    k.box(
      g,
      (from + to) / 2,
      (lid + toe) / 2,
      back + (deep - 0.8) / 2,
      to - from,
      lid - toe,
      deep - 0.8,
      tone,
    )
  }
  const height = top - toe - 0.1
  const row = (x: number, w: number, from: number, h: number, flat?: boolean) =>
    face(k, g, x, top - from - h / 2, front, w, h, f, flat)
  // A shallow front is a fifth of the height, a deep one two fifths. Pulls sit on the top rail.
  const shallow = height / 5,
    deepRow = shallow * 2,
    rail = 2.3
  for (const { x, w, kind } of run) {
    const drawers = /^drawers(\d+)$/.exec(kind)?.[1]
    if (kind === 'panel') k.box(g, x, top / 2, (back + front) / 2, w, top, deep, tone, 0.05)
    else if (kind === 'filler') {
      // At the inside corner the board runs on until it meets the cabinets on the other wall.
      const reach = i.kind === 'sink' ? 1.6 : 0
      k.box(g, x - reach / 2, toe + height / 2, front - 0.75, w + reach, height, 0.7, tone)
    } else if (drawers === '22') {
      // Two small drawers side by side above two deep ones.
      for (const side of [-1, 1]) {
        row(x + (side * w) / 4, w / 2, 0, shallow)
        barPull(k, g, x + (side * w) / 4, top - shallow / 2, front, 6)
      }
      for (const n of [0, 1]) {
        row(x, w, shallow + n * deepRow, deepRow)
        barPull(k, g, x, top - shallow - n * deepRow - rail, front, 6)
      }
    } else if (drawers) {
      // Equal shallow drawers with a deep plain one at the bottom.
      const count = Number(drawers)
      const each = height / (count + 1)
      for (let n = 0; n < count; n++) {
        const last = n === count - 1
        row(x, w, n * each, last ? each * 2 : each, true)
        barPull(k, g, x, top - n * each - (last ? rail : each / 2), front, 6)
      }
    } else if (kind === 'sinkDoors' || kind === 'falseDoors')
      for (const side of [-1, 1]) {
        row(x + (side * w) / 4, w / 2, 0, shallow)
        row(x + (side * w) / 4, w / 2, shallow, height - shallow)
        barPull(k, g, x + side * 1.35, top - shallow - 4.9, front, 6, true)
      }
    else if (kind.startsWith('drawerDoor')) {
      row(x, w, 0, shallow)
      barPull(k, g, x, top - shallow / 2, front, 6)
      row(x, w, shallow, height - shallow)
      barPull(k, g, x + (kind.endsWith('L') ? -1 : 1) * (w / 2 - 1.35), top - shallow - 4.9, front, 6, true)
    } else if (kind === 'dishwasher' || kind === 'pullout') {
      row(x, w, 0, height)
      barPull(k, g, x, top - rail, front, 6)
    } else {
      row(x, w, 0, height)
      barPull(k, g, x + (kind === 'doorL' ? -1 : 1) * (w / 2 - 1.35), top - 5.2, front, 6, true)
    }
  }
}

const tumbler = () =>
  new T.LatheGeometry(
    [
      [0, 0.03],
      [0.9, 0],
      [1.35, 1],
      [1.28, 1],
      [0.85, 0.1],
      [0, 0.1],
    ].map(([a, b]) => new T.Vector2(a, b)),
    14,
  )

export function wallUnits(k: Kit, g: T.Object3D, i: Item) {
  const { h, d, finish: f } = i
  const tone = stain(f)
  const front = d / 2,
    back = -d / 2
  const carcass = (x: number, w: number, low: number, high: number) =>
    k.box(g, x, (low + high) / 2, back + (d - 0.8) / 2, w, high - low, d - 0.8, tone)
  // An open box: sides, back, top and bottom boards.
  const hollow = (x: number, w: number, low: number, high: number, shelves: number, top = true) => {
    const mid = (low + high) / 2,
      tall = high - low,
      z = back + (d - 0.8) / 2
    for (const side of [-1, 1]) k.box(g, x + side * (w / 2 - 0.35), mid, z, 0.7, tall, d - 0.8, tone)
    k.box(g, x, mid, back + 0.2, w, tall, 0.4, tone)
    k.box(g, x, low + 0.35, z, w - 1.4, 0.7, d - 0.8, tone)
    if (top) k.box(g, x, high - 0.35, z, w - 1.4, 0.7, d - 0.8, tone)
    const rows = []
    for (let n = 1; n <= shelves; n++) rows.push(low + 0.7 + (n * (tall - 1.4)) / (shelves + 1))
    return rows
  }
  const handle = (x: number, w: number, side: number, low: number) => {
    const at = x + side * (w / 2 - 1.3)
    if (f === 'ivory') knob(k, g, at, low + 1.7, front, 0.62, 'steel')
    else barPull(k, g, at, low + 4.6, front, 5.8, true)
  }
  for (const { x, w, kind } of frontsOf(i)) {
    if (kind === 'corner') {
      const side = 13,
        s = i.w / 2
      const body = k.geometry(`corner-unit:${i.w}:${h}`, () => {
        const shape = new T.Shape()
        for (const [n, [a, b]] of [
          [-s, s],
          [s, s],
          [s, -s],
          [s - side, -s],
          [-s, s - side],
        ].entries())
          if (n) shape.lineTo(a, b)
          else shape.moveTo(a, b)
        shape.closePath()
        return new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2)
      })
      k.add(g, body, tone, 0, 0, 0)
      const turned = new T.Group()
      const mid = (s - side) / 2 - s / 2
      turned.position.set(mid, h / 2, -mid)
      turned.rotation.y = -Math.PI / 4
      g.add(turned)
      const span = Math.hypot(i.w - side, i.w - side) - 0.9
      face(k, turned, 0, 0, 0.8, span, h, f)
      barPull(k, turned, -span / 2 + 1.35, -h / 2 + 4.6, 0.8, 5.8, true)
    } else if (kind.startsWith('glass')) {
      const rows = hollow(x, w, 0, h, 3)
      for (const y of rows) k.box(g, x, y, back + (d - 1.6) / 2, w - 1.4, 0.24, d - 1.8, k.clearGlass())
      const frame = framed.slice(0, 6).concat([[2.88, -0.7]])
      k.add(g, molded(k, w - 0.12, h - 0.12, frame, true), tone, x, h / 2, front)
      k.box(g, x, h / 2, front - 0.45, w - 5.4, h - 5.4, 0.12, k.clearGlass())
      handle(x, w, kind.endsWith('L') ? -1 : 1, 0)
      const at: [V3, V3][] = []
      for (const [n, y] of [0.7, ...rows].entries())
        for (let c = -1; c <= 1; c++)
          for (const z of [-2.6, 1.4])
            if ((n + c + (z > 0 ? 1 : 0)) % 4)
              at.push([
                [x + c * 3.6, y + 0.12, z],
                [1, 4 + (n % 2) * 1.4, 1],
              ])
      k.add(g, gather(k, `tumblers:${i.w}:${x}`, tumbler, at), k.tumbler(n(x)), 0, 0, 0)
    } else if (kind === 'short') {
      // Doors on top, with an open shelf and a rack for stemware under them.
      const low = h - 24
      carcass(x, w, low, h)
      for (const side of [-1, 1]) {
        face(k, g, x + (side * w) / 4, h - 12, front, w / 2, 24, f)
        barPull(k, g, x + side * 1.35, low + 4.6, front, 5.8, true)
      }
      hollow(x, w, 0, low, 0, false)
      for (let j = 0; j < 7; j++)
        k.box(g, x + w * 0.22 + (j - 3) * 1.5, low - 0.55, 0.5, 0.17, 0.17, d - 3.5, 'steel')
      for (const z of [-3.6, 4.4]) k.box(g, x + w * 0.22, low - 0.4, z, 10, 0.17, 0.17, 'steel')
    } else if (kind === 'spice') {
      const rows = [0.7, ...hollow(x, w, 0, h, 5)]
      for (const y of rows.slice(1)) k.box(g, x, y - 0.35, back + (d - 0.8) / 2, w - 1.4, 0.7, d - 0.9, tone)
      const jars: Tone[] = ['rust', 'maple', 'cherry', 'oat', 'walnut', 'sage']
      for (const [n, y] of rows.slice(0, 5).entries())
        for (let c = -1; c <= 1; c++) {
          const tall = 3.3 + ((n * 5 + c * 3 + 9) % 4) * 0.35
          k.cylinder(g, x + c * 2, y + tall / 2, 2.7, 0.88, tall, jars[(n * 2 + c + 6) % 6])
          k.cylinder(g, x + c * 2, y + tall + 0.35, 2.7, 0.92, 0.7, c ? 'black' : 'cherry')
        }
    } else {
      carcass(x, w, 0, h)
      face(k, g, x, h / 2, front, w, h, f)
      handle(x, w, kind.endsWith('L') ? -1 : 1, 0)
    }
  }
  if (f === 'ivory') return
  const run = frontsOf(i).filter(({ kind }) => kind !== 'corner')
  if (run.length > 2) k.box(g, 0, -0.55, front - 1.2, i.w, 1.1, 0.7, tone)
  function n(at: number) {
    return at < 0 ? 0 : 1
  }
}

// Stainless double bowl set into the block, with a spring-neck tap behind it.
export function sinkTop(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h } = i
  // Centred on its base cabinet.
  const base = frontsOf(i).find(({ kind }) => kind === 'sinkDoors')
  const at = (base?.x ?? 0) - 0.5,
    wide = 33,
    deep = 21.5
  const bowls = [
    { x: at - 9.9, z: 0.7, w: 11, d: 15.6, r: 2.2 },
    { x: at + 5.9, z: 0.7, w: 18.6, d: 15.6, r: 2.2 },
  ]
  const slab = pierced(k, `sink-block:${w}`, w, d, 1.5, [
    { x: at, z: 0.4, w: wide - 1.4, d: deep - 1.4, r: 1.4 },
  ])
  k.add(g, slab, k.butcherBlock(), 0, h, 0)
  const rim = pierced(
    k,
    'sink-rim',
    wide,
    deep,
    0.22,
    bowls.map((b) => ({ ...b, x: b.x - at, z: b.z - 0.4 })),
    1.6,
  )
  k.add(g, rim, 'basin', at, h + 0.16, 0.4)
  for (const [n, b] of bowls.entries()) {
    const bowl = loft(
      k,
      `sink-bowl:${n}`,
      [
        // Its edge runs under the rim all the way round.
        { y: 0, w: b.w + 0.8, d: b.d + 0.8, p: 7 },
        { y: -0.4, w: b.w - 0.25, d: b.d - 0.25, p: 7 },
        { y: -6.4, w: b.w - 0.9, d: b.d - 0.9, p: 6.5 },
        { y: -7.6, w: b.w - 2.2, d: b.d - 2.2, p: 6 },
        { y: -7.95, w: b.w - 4.4, d: b.d - 4.4, p: 5 },
        { y: -8.1, w: 0.1, d: 0.1 },
      ],
      48,
    )
    k.add(g, bowl, 'basin', b.x, h + 0.12, b.z)
    k.cylinder(g, b.x, h - 7.86, b.z, 1.75, 0.1, 'steel')
    k.cylinder(g, b.x, h - 7.8, b.z, 1.2, 0.08, 'graphite')
  }
  const tap = new T.Group()
  tap.position.set(at + 1.4, h + 0.2, -8.9)
  tap.rotation.y = 0.12
  g.add(tap)
  k.cylinder(tap, 0, 0.35, 0, 1.15, 0.7, 'steel', 1.12)
  k.cylinder(tap, 0, 4.4, 0, 0.62, 7.8, 'steel')
  k.box(tap, 1.3, 3, 0, 2, 0.45, 0.45, 'steel', 0.15)
  k.cylinder(tap, 2.35, 4, 0, 0.24, 2.5, 'steel').rotation.z = -0.25
  const arc: V3[] = [
    [0, 8, 0],
    [0, 13, 0],
    [0, 16.6, 1.1],
    [0, 18.1, 4],
    [0, 16.9, 6.9],
    [0, 13.6, 8],
    [0, 11.6, 8],
  ]
  const coil = k.geometry('spring-tap', () => {
    const rings = k.tabletWalk ? 70 : 150,
      sides = k.tabletWalk ? 6 : 9
    const curve = new T.CatmullRomCurve3(arc.map((p) => new T.Vector3(...p)))
    const geo = new T.TubeGeometry(curve, rings, 0.5, sides, false)
    const { position } = geo.attributes
    const centre = new T.Vector3(),
      p = new T.Vector3()
    for (let r = 0; r <= rings; r++) {
      curve.getPointAt(r / rings, centre)
      const swell = r % 2 ? 0.84 : 1.12
      for (let s = 0; s <= sides; s++) {
        const n = r * (sides + 1) + s
        p.fromBufferAttribute(position, n).sub(centre).multiplyScalar(swell).add(centre)
        position.setXYZ(n, p.x, p.y, p.z)
      }
    }
    geo.computeVertexNormals()
    return geo
  })
  k.add(tap, coil, 'steel', 0, 0, 0)
  k.cylinder(tap, 0, 9.9, 8, 0.72, 3.8, 'steel', 0.86)
  k.cylinder(tap, 0, 7.9, 8, 0.86, 0.5, 'iron')
  const hook = tube(
    k,
    'tap-arm',
    [
      [0, 7.6, 0],
      [0, 9.4, 1.6],
      [0, 10.4, 5],
      [0, 10.4, 7.2],
    ],
    0.24,
    14,
  )
  k.add(tap, hook, 'steel', 0, 0, 0)
}

export function ovenFront(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h } = i
  const front = d / 2 - 1.6
  k.box(g, 0, h / 2, -1, w - 0.2, h, d - 2.4, 'black')
  k.add(g, molded(k, w - 0.2, 4.2, slab), 'black', 0, 2.2, front)
  const door: Step[] = [
    [0, -1.3],
    [0, -0.3],
    [0.3, 0],
    [3.6, 0],
    [3.7, -0.12],
  ]
  k.add(g, molded(k, w - 0.3, 22.4, door), 'stainless', 0, 15.7, front + 1.3)
  k.add(g, molded(k, w - 7.4, 14.6, slab), 'screen', 0, 14.6, front + 1.36)
  const top: Step[] = [
    [0, -1.3],
    [0, -0.35],
    [0.35, 0],
  ]
  k.add(g, molded(k, w - 0.2, h - 27.3, top), 'stainless', 0, (h + 27.3) / 2, front + 1.1)
  k.box(g, 0, (h + 27.3) / 2 + 0.1, front + 1.14, 17.5, 3.6, 0.1, 'screen', 0.05)
  for (const [x, s] of [
    [-0.9, 0.5],
    [-0.2, 0.5],
    [0.7, 0.5],
  ])
    k.box(g, x, (h + 27.3) / 2 + 0.3, front + 1.21, s, 0.85, 0.02, 'lime')
  for (let n = 0; n < 8; n++)
    k.box(g, (n < 4 ? -7.4 : 4.3) + (n % 4) * 1.05, (h + 27.3) / 2, front + 1.21, 0.5, 0.2, 0.02, 'slate')
  for (const side of [-1, 1]) k.box(g, side * (w / 2 - 2.6), 25, front + 2.4, 0.9, 0.9, 2.2, 'stainless', 0.2)
  k.cylinder(g, 0, 25, front + 3.5, 0.55, w - 3.6, 'stainless').rotation.z = Math.PI / 2
}

// Two doors over two drawers in dark stainless, with a dispenser on the left.
export function frenchDoors(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h } = i
  const front = d / 2 - 2.4
  k.box(g, 0, h / 2 - 0.3, -2.8, w - 0.3, h - 0.6, d - 10.6, 'charcoal', 0.3)
  const soft: Step[] = [
    [0, -4.2],
    [0, -0.75],
    [0.1, -0.36],
    [0.36, -0.1],
    [0.8, 0],
  ]
  const lower = 28.4,
    tall = h - 1 - lower
  for (const side of [-1, 1]) {
    k.add(g, molded(k, w / 2 - 0.14, tall, soft), 'onyx', (side * w) / 4, lower + tall / 2, front)
    const pull = tube(
      k,
      'fridge-pull',
      [
        [0, -16.4, 0],
        [0, -15.7, 1.35],
        [0, -14, 1.75],
        [0, 0, 2.05],
        [0, 14, 1.75],
        [0, 15.7, 1.35],
        [0, 16.4, 0],
      ],
      0.52,
      30,
    )
    k.add(g, pull, 'onyx', side * 1.75, lower + 20.5, front)
    k.box(g, side * (w / 2 - 2.2), h - 0.4, front - 3.4, 3, 0.9, 4.6, 'black', 0.2)
  }
  for (const [y, tallness] of [
    [21.9, 12.5],
    [8.9, 13],
  ]) {
    k.add(g, molded(k, w - 0.1, tallness, soft), 'onyx', 0, y, front)
    const pull = tube(
      k,
      'drawer-pull',
      [
        [-14.4, 0, 0],
        [-13.8, 0, 1.3],
        [-12.4, 0, 1.65],
        [0, 0, 1.9],
        [12.4, 0, 1.65],
        [13.8, 0, 1.3],
        [14.4, 0, 0],
      ],
      0.48,
      30,
    )
    k.add(g, pull, 'onyx', 0, y + tallness / 2 - 2.3, front)
  }
  k.box(g, 0, 1.1, front - 2, w - 1.5, 2.2, 2.6, 'black')
  const well: Step[] = [
    [0, 0],
    [0.35, 0.06],
    [0.5, 0],
    [0.9, -2.6],
  ]
  k.box(g, -9, 51.2, front + 0.05, 9.4, 17.8, 0.2, 'screen', 0.08)
  k.add(g, molded(k, 8.6, 11, well), 'black', -9, 48.4, front + 0.16)
  k.box(g, -9, 50.2, front - 0.7, 2.4, 3, 1, 'graphite', 0.2)
  k.box(g, -9, 43.4, front + 0.5, 7.4, 0.3, 1.2, 'graphite', 0.1)
  k.box(g, -9, 57.4, front + 0.17, 1.6, 0.22, 0.03, 'daylight')
}

export function toasterOven(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h } = i
  for (const x of [-1, 1])
    for (const z of [-1, 1]) k.cylinder(g, x * (w / 2 - 1.4), 0.35, z * (d / 2 - 1.6), 0.5, 0.7, 'black')
  k.box(g, 0, h / 2 + 0.3, -0.3, w, h - 0.6, d - 0.9, 'stainless', 0.55)
  const glass: Step[] = [
    [0, -0.5],
    [0.1, 0],
    [0.7, 0],
    [0.78, -0.12],
  ]
  k.add(g, molded(k, w - 5, h - 2, glass), 'stainless', -2, h / 2 + 0.3, d / 2 - 0.35)
  k.box(g, -2, h / 2 + 0.3, d / 2 - 0.44, w - 6.6, h - 3.6, 0.08, 'screen')
  k.cylinder(g, -2, h - 1.3, d / 2 + 0.7, 0.3, w - 7, 'stainless').rotation.z = Math.PI / 2
  for (const x of [-1, 1]) k.box(g, -2 + x * (w / 2 - 4), h - 1.3, d / 2 + 0.2, 0.4, 0.4, 1, 'stainless')
  for (const n of [0, 1, 2]) knob(k, g, w / 2 - 2.3, h * (0.26 + n * 0.27), d / 2 - 0.75, 0.75, 'graphite')
}
