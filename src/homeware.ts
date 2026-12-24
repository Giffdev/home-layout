import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { gather, loft, tube, type Slice, type V3 } from './forms.ts'
import type { Item } from './model.ts'
import type { Kit, Tone } from './surfaces.ts'

const spun = (k: Kit, key: string, rows: [number, number][], turns = 32) =>
  k.geometry(
    `spun:${key}`,
    () =>
      new T.LatheGeometry(
        rows.map(([r, y]) => new T.Vector2(r, y)),
        turns,
      ),
  )

// A white cube of a clock radio with a black face and green digits, showing seven minutes past seven.
export function clockRadio(k: Kit, g: T.Object3D, { w, h, d }: Item) {
  k.box(g, 0, h / 2, 0, w, h, d, 'white', 0.42)
  const front = d / 2
  k.box(g, 0, h / 2 + 0.02, front - 0.03, w - 0.62, h - 0.66, 0.12, 'black', 0.05)
  const lit: [V3, V3][] = []
  const digit = (x: number, segments: string) => {
    const [across, up, thick] = [0.26, 0.24, 0.055]
    for (const [name, at, size] of [
      ['a', [0, up], [across, thick]],
      ['b', [across / 2, up / 2], [thick, up]],
      ['c', [across / 2, -up / 2], [thick, up]],
      ['d', [0, -up], [across, thick]],
      ['e', [-across / 2, -up / 2], [thick, up]],
      ['f', [-across / 2, up / 2], [thick, up]],
      ['g', [0, 0], [across, thick]],
    ] as [string, [number, number], [number, number]][])
      if (segments.includes(name))
        lit.push([
          [x + at[0], at[1], 0],
          [...size, 0.02],
        ])
  }
  digit(-0.72, 'abc')
  digit(0.24, 'abcdef')
  digit(0.76, 'abc')
  for (const y of [-0.11, 0.11])
    lit.push([
      [-0.24, y, 0],
      [0.06, 0.06, 0.02],
    ])
  k.add(
    g,
    gather(k, 'radio-digits', () => new T.BoxGeometry(), lit),
    k.diffuser('lime'),
    0,
    h * 0.62,
    front + 0.04,
  )
  // Maker's name, the tuning scale and the buttons on top.
  k.box(g, 0, h * 0.8, front + 0.035, 0.62, 0.1, 0.01, 'platinum')
  const ticks: [V3, V3][] = Array.from({ length: 13 }, (_, n) => [
    [(n - 6) * 0.23, 0, 0],
    [0.025, n % 3 ? 0.09 : 0.16, 0.01],
  ])
  k.add(
    g,
    gather(k, 'radio-scale', () => new T.BoxGeometry(), ticks),
    'platinum',
    0,
    h * 0.35,
    front + 0.035,
  )
  k.box(g, 0, h * 0.27, front + 0.035, 2.9, 0.02, 0.01, 'platinum')
  k.box(g, 0, h + 0.03, 0.6, w * 0.6, 0.12, 0.7, 'platinum', 0.05)
}

// A black wireless charging stand: a pad leaning back on a low foot, with a lip that holds the phone.
export function chargingStand(k: Kit, g: T.Object3D, { w, h, d }: Item) {
  k.box(g, 0, 0.24, -d * 0.02, w * 0.9, 0.48, d * 0.94, 'black', 0.2)
  const pad = new T.Group()
  pad.position.set(0, 0.42, d * 0.12)
  pad.rotation.x = -0.42
  g.add(pad)
  const tall = (h - 0.5) / Math.cos(0.42)
  k.box(pad, 0, tall / 2, 0, w, tall, 0.52, 'black', 0.24)
  const ring = k.geometry('charge-ring', () => new T.TorusGeometry(0.92, 0.012, 4, 40))
  k.add(pad, ring, 'graphite', 0, tall * 0.56, 0.262)
  k.box(pad, 0, 0.3, 0.55, w * 0.82, 0.24, 0.7, 'black', 0.1)
}

// Two bell-shaped heads on one round plate, each around a wide white bulb. Local z runs out from the wall.
export function floodlight(k: Kit, g: T.Object3D, { h, d }: Item) {
  const back = -d / 2,
    y = h - 2.8
  const plate = spun(k, 'flood-plate', [
    [0, 0],
    [2.35, 0],
    [2.35, 0.7],
    [2.1, 1.05],
    [0.9, 1.25],
    [0, 1.25],
  ])
  k.add(g, plate, 'railBlack', 0, y, back).rotation.x = Math.PI / 2
  const bell = spun(k, 'flood-bell', [
    [0, -3.3],
    [1.02, -3.3],
    [1.2, -3.05],
    [1.22, -1.5],
    [1.55, -0.5],
    [2.3, 0.9],
    [2.62, 1.9],
    [2.64, 2.4],
    [2.5, 2.45],
    [2.42, 2.1],
  ])
  const lens = spun(k, 'flood-lens', [
    [2.44, 2],
    [2.38, 2.12],
    [1.5, 2.22],
    [0, 2.16],
  ])
  for (const side of [-1, 1]) {
    k.cylinder(g, side * 1.15, y - 0.1, back + 1.75, 0.42, 1.5, 'railBlack').rotation.set(
      Math.PI / 2,
      0,
      -side * 0.5,
    )
    const head = new T.Group()
    head.position.set(side * 2.95, y - 1.25, back + 4.3)
    // The bell opens along its own y, so tip that out from the wall, down, and to its side.
    head.rotation.set(Math.PI / 2 + 0.62, 0, -side * 0.42, 'ZXY')
    g.add(head)
    k.add(head, bell, 'railBlack', 0, 0, 0)
    k.add(head, lens, 'frost', 0, 0, 0)
  }
}

// A Philips Hue Lily: a short can that turns on one flat arm above a stake. Local z is the way it points, and `aim`
// tips it above or below level. Its cable is buried but for the short lead from the back of the can.
export function gardenSpot(k: Kit, g: T.Object3D, { h, aim = 0, finish }: Item) {
  const y = h - 1.5
  const head = new T.Group()
  head.position.y = y
  head.rotation.x = -T.MathUtils.degToRad(aim)
  g.add(head)
  const can = spun(k, 'lily-can', [
    [0, -2.45],
    [1.02, -2.45],
    [1.28, -2.28],
    [1.38, -1.98],
    [1.38, 2.36],
    [1.32, 2.46],
    [1.2, 2.46],
    [1.18, 2.2],
  ])
  k.add(head, can, finish, 0, 0, 0).rotation.x = Math.PI / 2
  k.cylinder(head, 0, 0, 2.22, 1.19, 0.04, 'frost').rotation.x = Math.PI / 2
  k.cylinder(head, 1.62, 0, 0, 0.3, 0.16, 'graphite').rotation.z = Math.PI / 2
  // Down beside the can, then back to the stake.
  const arm = k.geometry(`lily-arm:${h}`, () => {
    const line = new T.CubicBezierCurve(
      new T.Vector2(0, y + 0.3),
      new T.Vector2(0, y - 2.9),
      new T.Vector2(1.45, y - 2.6),
      new T.Vector2(1.5, 1.1),
    )
    const edge = Array.from({ length: 15 }, (_, n) => {
      const at = line.getPoint(n / 14),
        way = line.getTangent(n / 14)
      return [at, new T.Vector2(-way.y, way.x).multiplyScalar(0.31)] as const
    })
    const strap = new T.Shape([
      ...edge.map(([p, out]) => p.clone().add(out)),
      ...[...edge].reverse().map(([p, out]) => p.clone().sub(out)),
    ])
    // Drawn from the side, then turned to stand along z with its curve toward the back.
    return new T.ExtrudeGeometry(strap, { depth: 0.14, bevelEnabled: false }).rotateY(Math.PI / 2)
  })
  k.add(g, arm, finish, 1.42, 0, 0)
  k.box(g, 0.76, 1.12, -1.5, 1.6, 0.14, 0.62, finish)
  k.cylinder(g, 0, 0.3, -1.5, 0.24, 1.8, finish)
  const back = new T.Vector3(0, 0, -2.4).applyEuler(head.rotation)
  k.add(
    g,
    tube(
      k,
      `lily-lead:${h}:${aim}`,
      [
        [0, y + back.y, back.z],
        [0, y + back.y - 0.2, back.z - 0.8],
        [0, (y + back.y) * 0.5, back.z - 1.7],
        [0, -0.6, back.z - 2],
      ],
      0.11,
      16,
      6,
    ),
    'black',
    0,
    0,
    0,
  )
}

// Half the outline of a tenor body, from the neck joint to the tail.
const half: [number, number][] = [
  [0, 1.25],
  [0.3, 2.35],
  [1.4, 3.2],
  [2.9, 3.25],
  [4.6, 2.66],
  [6.1, 2.86],
  [7.9, 3.9],
  [9.6, 4.45],
  [11, 4],
  [11.8, 2.5],
  [12.05, 0],
]
function bout(more = 0) {
  const line = [
    ...half,
    ...half
      .slice(0, -1)
      .reverse()
      .map(([x, y]) => [x, -y] as [number, number]),
  ].map(([x, y]) => new T.Vector3(x + (x > 6 ? more : x < 1 ? -more : 0), y + Math.sign(y) * more, 0))
  const smooth = new T.CatmullRomCurve3(line, true, 'catmullrom', 0.5).getPoints(72)
  return new T.Shape(smooth.map((p) => new T.Vector2(p.x, p.y)))
}

// A tenor ukulele lying along x with its head at the left, its face toward z and its lower edge at y = 0.
// It stands on that edge: the head is the narrow end, so the neck runs down to it, and the top leans back.
export function ukulele(k: Kit, parent: T.Object3D, x: number, y: number, z: number) {
  const lean = new T.Group()
  lean.position.set(x, y, z)
  lean.rotation.x = -0.2
  parent.add(lean)
  const g = new T.Group()
  g.position.set(-4.6, 4.05, 0)
  g.rotation.z = 0.16
  lean.add(g)
  const deep = 2.9
  const shell = k.geometry('uke-body', () =>
    new T.ExtrudeGeometry(bout(), { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2),
  )
  k.add(g, shell, 'mahogany', 0, 0, 0)
  const edge = k.geometry('uke-binding', () =>
    new T.ExtrudeGeometry(bout(0.05), { depth: 0.2, bevelEnabled: false }).translate(0, 0, deep / 2 - 0.18),
  )
  k.add(g, edge, 'ivory', 0, 0, 0)
  const top = k.geometry('uke-top', () =>
    new T.ExtrudeGeometry(bout(-0.09), { depth: 0.06, bevelEnabled: false }).translate(0, 0, deep / 2),
  )
  k.add(g, top, 'wine', 0, 0, 0)
  const face = deep / 2 + 0.06
  const disc = (at: number, r: number, thick: number, tone: Tone) =>
    (k.cylinder(g, at, 0, face + thick / 2, r, thick, tone).rotation.x = Math.PI / 2)
  disc(3.95, 1.3, 0.012, 'ivory')
  disc(3.95, 1.16, 0.02, 'black')
  // Fingerboard with pale edges, frets, nut, then the dark head with its four pegs hanging below.
  const nut = -7.9,
    board = 10.7
  k.box(g, nut + board / 2, 0, face + 0.09, board, 1.72, 0.18, 'ivory')
  k.box(g, nut + board / 2, 0, face + 0.11, board, 1.58, 0.18, 'espresso')
  const frets: [V3, V3][] = Array.from({ length: 16 }, (_, n) => [
    [nut + 17.1 * (1 - 2 ** (-(n + 1) / 12)), 0, 0],
    [0.06, 1.56, 0.05],
  ])
  k.add(
    g,
    gather(k, 'uke-frets', () => new T.BoxGeometry(), frets),
    'steel',
    0,
    0,
    face + 0.21,
  )
  k.box(g, nut / 2 - 0.2, 0, face - 0.34, -nut + 0.4, 1.5, 0.76, 'mahogany', 0.3)
  k.box(g, nut - 0.08, 0, face + 0.14, 0.18, 1.6, 0.3, 'ivory')
  const head = k.geometry('uke-head', () => {
    const shape = new T.Shape()
    shape.moveTo(0, 0.82)
    shape.bezierCurveTo(-0.6, 0.9, -0.9, 1.5, -1.6, 1.42)
    shape.bezierCurveTo(-2.7, 1.3, -3.2, 0.85, -4.3, 0.95)
    shape.bezierCurveTo(-4.9, 1.0, -5.5, 0.9, -5.5, 0.25)
    shape.bezierCurveTo(-5.5, -0.5, -4.9, -0.75, -4.4, -0.85)
    shape.lineTo(-0.7, -1.4)
    shape.bezierCurveTo(-0.3, -1.4, -0.2, -0.95, 0, -0.82)
    shape.closePath()
    return new T.ExtrudeGeometry(shape, { depth: 0.55, bevelEnabled: false })
  })
  k.add(g, head, 'espresso', nut, 0, face - 0.48)
  const [posts, pegs, buttons] = [[], [], []] as [V3, V3][][]
  for (let n = 0; n < 4; n++) {
    const at = nut - 1 - n * 1.12,
      low = -1.02 + n * 0.13
    posts.push([
      [at, low + 0.3, face + 0.16],
      [0.36, 0.2, 0.2],
    ])
    pegs.push([
      [at, low - 0.62, face - 0.26],
      [0.12, 0.7, 0.12],
    ])
    buttons.push([
      [at, low - 0.98, face - 0.26],
      [0.42, 0.34, 0.22],
    ])
  }
  const parts: [string, [V3, V3][], Tone][] = [
    ['posts', posts, 'ivory'],
    ['pegs', pegs, 'steel'],
    ['buttons', buttons, 'black'],
  ]
  for (const [key, at, tone] of parts)
    k.add(
      g,
      gather(k, `uke-${key}`, () => new T.BoxGeometry(), at),
      tone,
      0,
      0,
      0,
    )
  k.box(g, 8.7, 0, face + 0.14, 0.82, 2.9, 0.28, 'espresso', 0.1)
  k.box(g, 8.62, 0, face + 0.3, 0.14, 2.3, 0.14, 'ivory')
  const strings: [V3, V3][] = [-0.52, -0.17, 0.17, 0.52].map((at) => [
    [(nut + 8.6) / 2, at * 1.15, face + 0.3],
    [8.6 - nut, 0.03, 0.03],
  ])
  k.add(
    g,
    gather(k, 'uke-strings', () => new T.BoxGeometry(), strings),
    'platinum',
    0,
    0,
    0,
  )
}

// A round table with a clear center. Each of its four legs is two tapered boards that lean together: the outer
// one straight down from the rim, the inner one out to meet it. Low stretchers cross between them.
export function wedgeLegTable(k: Kit, g: T.Object3D, { w, h, d, finish: f }: Item) {
  const r = w / 2,
    inner = r * 0.73
  const rim = k.geometry(`wedge-rim:${w}:${h}`, () => {
    const rows = [
      [inner, h - 0.9],
      [inner, h - 0.2],
      [inner + 0.12, h],
      [r - 0.3, h],
      [r, h - 0.28],
      [r, h - 0.72],
      [r - 0.35, h - 1.02],
      [r - 0.95, h - 1.1],
      [r - 0.95, h - 3.5],
      [r - 1.9, h - 3.5],
      [r - 1.9, h - 1.1],
      [inner, h - 0.9],
    ]
    return new T.LatheGeometry(
      rows.reverse().map(([x, y]) => new T.Vector2(x, y)),
      72,
    )
  })
  k.add(g, rim, f, 0, 0, 0).scale.z = d / w
  const pane = k.geometry('table-glass', () => new T.CylinderGeometry(1, 1, 1, 64))
  k.add(g, pane, 'glass', 0, h - 0.34, 0).scale.set(inner, 0.42, (inner * d) / w)
  const foot = r * 0.76,
    apron = h - 3.4,
    meet = h * 0.44
  const boards = k.geometry(`wedge-legs:${w}:${h}`, () => {
    const parts: T.BufferGeometry[] = []
    // A board between two heights in the upright plane of one leg, given by its near and far edges.
    const board = (low: [number, number], high: [number, number], y0: number, y1: number, thick: number) => {
      const shape = new T.Shape()
      shape.moveTo(low[0], y0)
      shape.lineTo(low[1], y0)
      shape.lineTo(high[1], y1)
      shape.lineTo(high[0], y1)
      shape.closePath()
      return new T.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2)
    }
    for (let n = 0; n < 4; n++) {
      const pair = [
        board([foot - 0.75, foot + 0.75], [r - 2.6, r - 0.8], 0, apron + 0.9, 1.5),
        board([foot - 0.7, foot + 0.5], [r * 0.4, r * 0.4 + 1.75], meet - 2.2, apron + 0.9, 1.42),
      ]
      for (const part of pair) parts.push(part.rotateY((n * Math.PI) / 2))
    }
    return mergeGeometries(parts)!
  })
  k.add(g, boards, f, 0, 0, 0)
  // The inner boards hang from a square of rails under the top.
  for (const side of [-1, 1]) {
    k.box(g, side * (r * 0.4 + 0.9), apron + 0.7, 0, 1.4, 1.4, r * 0.8 + 1.8, f)
    k.box(g, 0, apron + 0.72, side * (r * 0.4 + 0.9), r * 0.8 + 1.8, 1.36, 1.4, f)
  }
  k.box(g, 0, h * 0.25, 0, foot * 2, 1.5, 0.95, f, 0.08)
  k.box(g, 0, h * 0.25, 0, 0.95, 1.46, foot * 2, f, 0.08)
}

// The white cover over the lines of a heat pump. A low one runs level along the wall. A tall one leaves the corner
// of the house level at its top right, turns down through a round elbow, and runs on level at its foot.
// Local z runs out from the wall.
export function lineCover(k: Kit, g: T.Object3D, { w, h, d }: Item) {
  const wide = 5.2
  if (h < wide * 2) {
    k.box(g, 0, h / 2, 0, w, h, d, 'trim', 0.55)
    // One piece wraps the corner of the house, a little larger than the runs it joins.
    k.box(g, -w / 2 + 2.4, h / 2, -1.7, 6.6, h + 0.5, d + 3.7, 'trim', 0.55)
    return
  }
  const a = wide / 2,
    bend = 4.7,
    top = h - a,
    low = a,
    right = w / 2,
    drop = right - 26.3
  const run = k.geometry(`line-cover:${w}:${h}:${d}`, () => {
    const shape = new T.Shape()
    shape.moveTo(right, top + a)
    shape.lineTo(drop + bend, top + a)
    shape.absarc(drop + bend, top - bend, bend + a, Math.PI / 2, Math.PI, false)
    shape.lineTo(drop - a, low + bend)
    shape.absarc(drop - bend, low + bend, bend - a, 0, -Math.PI / 2, true)
    shape.lineTo(-right, low + a)
    shape.lineTo(-right, low - a)
    shape.lineTo(drop - bend, low - a)
    shape.absarc(drop - bend, low + bend, bend + a, -Math.PI / 2, 0, false)
    shape.lineTo(drop + a, top - bend)
    shape.absarc(drop + bend, top - bend, bend - a, Math.PI, Math.PI / 2, true)
    shape.lineTo(right, top - a)
    shape.closePath()
    return new T.ExtrudeGeometry(shape, {
      depth: d - 0.7,
      bevelEnabled: true,
      bevelThickness: 0.7,
      bevelSize: 0.55,
      bevelOffset: -0.55,
      bevelSegments: 2,
      curveSegments: 14,
    }).translate(0, 0, -d / 2)
  })
  k.add(g, run, 'trim', 0, 0, 0)
  // Collars where the pieces meet, and the end cap.
  k.box(g, right - 3.4, top, 0.02, 6.8, wide + 0.5, d + 0.34, 'trim', 0.55)
  for (const x of [drop - 40, drop - 88]) k.box(g, x, low, 0.02, 0.9, wide + 0.18, d + 0.14, 'trim', 0.3)
  k.box(g, -right + 1.2, low, 0.02, 2.6, wide + 0.2, d + 0.16, 'trim', 0.4)
  k.box(g, drop, (top + low) / 2 + 3, 0.02, wide + 0.18, 0.9, d + 0.14, 'trim', 0.3)
  // The switch box beside it, painted with the wall.
  const box = right - 7.8
  k.box(g, box, h * 0.33, -d / 2 + 1.9, 8.6, 11.8, 3.8, 'shedGray', 0.35)
  k.box(g, box, h * 0.33 + 0.6, -d / 2 + 3.95, 7, 9, 0.5, 'shedGray', 0.2)
}

// Roomba i3+ docked at its Clean Base: a narrow tower with a lift-off lid over the bag, on a wide foot the robot
// drives up on. The robot is 13.34 in across and 3.63 in high, the base 12.19 in wide. Its back is at the wall.
export function roomba(k: Kit, g: T.Group, { d, h }: Item) {
  const back = -d / 2
  const foot: Slice[] = [
    { y: 0, w: 12.1, d: 15.1, z: back + 7.6, p: 7 },
    { y: 0.5, w: 12.19, d: 15.19, z: back + 7.6, p: 7 },
    { y: 0.95, w: 11.7, d: 14.7, z: back + 7.6, p: 7 },
    { y: 1, w: 0.1, d: 0.1, z: back + 7.6 },
  ]
  k.add(g, loft(k, 'clean-base-foot', foot, 56), 'black', 0, 0, 0)
  const tower = back + 3.75
  const shaft = (key: string, tone: Tone, rows: [number, number, number][]) =>
    k.add(
      g,
      loft(
        k,
        `clean-base-${key}`,
        rows.map(([y, w, deep]) => ({ y, w, d: deep, z: tower, p: 6 })),
        56,
      ),
      tone,
      0,
      0,
      0,
    )
  shaft('shaft', 'black', [
    [0.6, 9, 7],
    [2.4, 8.7, 6.7],
    [h - 1.5, 8.9, 6.9],
    [h - 1.44, 8.4, 6.4],
  ])
  shaft('lid', 'charcoal', [
    [h - 1.44, 8.4, 6.4],
    [h - 1.36, 9.05, 7.05],
    [h - 0.42, 9.1, 7.1],
    [h - 0.12, 8.8, 6.8],
    [h, 8.1, 6.1],
    [h + 0.01, 0.1, 0.1],
  ])
  const face = tower + 3.42
  k.box(g, 0, h * 0.53, face, 7.7, h * 0.72, 0.16, 'screen', 0.07)
  // A slot to lift the lid by, and the light that shows the bag's state.
  k.box(g, 0, h * 0.86, face + 0.08, 3, 0.22, 0.12, 'graphite', 0.05)
  k.box(g, 0.2, h * 0.32, face + 0.08, 0.26, 1.15, 0.1, 'mist', 0.04)

  const z = d / 2 - 6.67,
    deck = 0.85
  const round = (key: string, tone: Tone | T.Material, rows: [number, number][]) =>
    k.add(
      g,
      loft(
        k,
        `roomba-${key}`,
        rows.map(([y, w]) => ({ y: y + deck, w, d: w, z })),
        72,
      ),
      tone,
      0,
      0,
      0,
    )
  round('body', 'black', [
    [0.35, 11.6],
    [0.75, 13],
    [1.2, 13.34],
    [1.95, 13.34],
    [2, 13.2],
    [2.08, 13.2],
    [2.13, 13.34],
    [2.95, 13.3],
    [3.25, 13],
    [3.4, 12.4],
    [3.41, 0.1],
  ])
  // Woven gray top: a paler ring round a darker middle, with a thin line where they meet.
  round('ring', k.mat('cone', 'linen'), [
    [3.36, 12.3],
    [3.55, 12.1],
    [3.6, 11.8],
    [3.6, 8.9],
    [3.5, 8.8],
  ])
  round('middle', k.mat('smoke', 'linen'), [
    [3.4, 8.8],
    [3.55, 8.66],
    [3.57, 8.4],
    [3.571, 0.1],
  ])
  const line = k.geometry('roomba-line', () => new T.TorusGeometry(4.42, 0.05, 6, 72).rotateX(Math.PI / 2))
  k.add(g, line, 'metal', 0, deck + 3.58, z)
  k.cylinder(g, 0, deck + 3.6, z + 0.5, 1, 0.1, 'black')
  k.cylinder(g, 0, deck + 3.63, z + 0.5, 0.82, 0.08, 'screen')
  for (const x of [-1.7, 1.7]) k.cylinder(g, x, deck + 3.6, z + 0.5, 0.36, 0.07, 'black')
  // The window its sensors look through, across the front of the bumper.
  const window = k.geometry(
    'roomba-window',
    () => new T.CylinderGeometry(6.69, 6.69, 0.62, 30, 1, true, -0.62, 1.24),
  )
  k.add(g, window, 'screen', 0, deck + 2.62, z)
}

// A bottle of wine standing on its base, with a paper label round the front of it and foil over its neck.
const bottleTall = 11.7
function bottle(k: Kit, g: T.Object3D, foil?: Tone, label?: Tone) {
  const glass = spun(k, 'bottle', [
    [0, 0.5],
    [1.1, 0.06],
    [1.32, 0],
    [1.45, 0.16],
    [1.48, 0.5],
    [1.48, 7],
    [1.42, 7.55],
    [1.2, 8.3],
    [0.82, 8.95],
    [0.6, 9.5],
    [0.55, 10],
    [0.54, 11.2],
    [0.6, 11.26],
    [0.6, 11.58],
    [0.54, 11.66],
    [0, 11.66],
  ])
  k.add(g, glass, 'bottle', 0, 0, 0)
  const paper = k.geometry(
    'bottle-label',
    () => new T.CylinderGeometry(1.5, 1.5, 3.6, 28, 1, true, -1.9, 3.8),
  )
  if (label) k.add(g, paper, label, 0, 4.3, 0)
  const wrap = spun(k, 'bottle-foil', [
    [0.6, 9.62],
    [0.585, 10.1],
    [0.575, 11.18],
    [0.64, 11.25],
    [0.64, 11.6],
    [0.56, bottleTall],
    [0, bottleTall],
  ])
  if (foil) k.add(g, wrap, foil, 0, 0, 0)
}

// Two lattices of wavy iron rods, bound with wire where they meet and joined by a flat handle over their peaks. The
// bottles lie in the openings with their necks low, toward the room.
export function wineRack(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  const cell = w / 3.06,
    top = h - 0.9,
    row = top / 5,
    apart = d * 0.214
  const lattice = k.geometry(`wine-lattice:${w}:${h}`, () => {
    const parts: T.BufferGeometry[] = []
    const rod = (at: (t: number) => [number, number]) => {
      const points = Array.from({ length: 9 }, (_, n) => new T.Vector3(...at(n / 8), 0))
      parts.push(new T.TubeGeometry(new T.CatmullRomCurve3(points), k.tabletWalk ? 6 : 12, 0.125, 6))
    }
    for (let r = 0; r < 5; r++) {
      // It widens for three rows and keeps that width from there on down.
      const wide = r < 4 ? r : 2
      for (let a = -wide; a <= wide; a += 2) {
        const [x, y] = [(a * cell) / 2, top - r * row]
        for (const side of [-1, 1]) {
          if (r === 3 && a === side * 3) continue
          rod((t) =>
            r
              ? [x + (side * cell * t * t * (3 - 2 * t)) / 2, y - row * t]
              : [
                  (side * cell * Math.sin((t * Math.PI) / 2)) / 2,
                  y - row * (1 - Math.cos((t * Math.PI) / 2)),
                ],
          )
          // The rods run on a little past the edge.
          if (r && r < 3 && a === side * r) {
            rod((t) => [x + side * 0.72 * t * t, y + 1.35 * t])
            parts.push(new T.SphereGeometry(0.125, 6, 4).translate(x + side * 0.72, y + 1.35, 0))
          }
        }
        if (r !== 3 || Math.abs(a) < 3)
          parts.push(new T.CylinderGeometry(0.27, 0.27, 0.5, 10).scale(1.4, 1, 1).translate(x, y, 0))
      }
    }
    return mergeGeometries(parts)!
  })
  for (const z of [-apart, apart]) {
    k.add(g, lattice, 'iron', 0, 0.03, z)
    k.box(g, 0, top + 0.4, z, 0.42, 0.9, 0.24, 'iron', 0.08)
    for (const x of [-1.5, 1.5]) k.box(g, x * cell, 0.13, z * 0.5, 0.25, 0.25, apart, 'iron', 0.1)
  }
  k.box(g, 0, h - 0.09, 0, 0.55, 0.18, apart * 2 + 0.5, 'iron', 0.08)
  const lean = 0.227
  for (const [a, r, foil, label] of [
    [-2, 3, undefined, 'kraft'],
    [0, 3, 'brass', 'eggshell'],
    [2, 3, 'cherry', 'graphite'],
    [-1, 4, 'brass', 'kraft'],
    [1, 4, 'black', undefined],
  ] as [number, number, Tone?, Tone?][]) {
    const lying = new T.Group()
    lying.position.set((a * cell) / 2, top - r * row + 0.5, -d / 2 + 0.35)
    lying.rotation.set(Math.PI / 2 + lean, Math.PI, 0)
    g.add(lying)
    bottle(k, lying, foil, label)
  }
}

// A fiber terminal on a wall: a square box with its lights at the lower left, over a cover for the cables.
export function fiberBox(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  const cover = h * 0.42
  k.box(g, 0, cover / 2 + 0.25, -0.05, w, cover + 0.5, d - 0.1, 'white', 0.5)
  k.box(g, 0, (h + cover) / 2, 0, w, h - cover, d, 'white', 0.5)
  for (const [down, tone] of [
    [2, 'lime'],
    [2.5, 'lime'],
    [3.5, 'dialBlue'],
  ] as const)
    k.box(g, -w / 2 + 0.6, h - down, d / 2, 0.16, 0.16, 0.04, tone, 0.02)
}

// White conduits side by side along a wall, as many as fit their height, with a collar at each end.
export function pipes(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  const count = Math.max(1, Math.round(h / (d * 1.05)))
  for (let n = 0; n < count; n++) {
    const y = count === 1 ? h / 2 : d / 2 + (n * (h - d)) / (count - 1)
    k.cylinder(g, 0, y, 0, d * 0.41, w, 'white').rotation.z = Math.PI / 2
    for (const end of [-1, 1])
      k.cylinder(g, end * (w / 2 - 0.9), y, 0, d / 2, 1.8, 'white').rotation.z = Math.PI / 2
  }
}
