// String instruments, in inches from the saddle: x to the right, y up the neck and z out of the face.
import * as T from 'three'
import { gather, tube, type V3 } from './forms.ts'
import type { Item } from './model.ts'
import { color, type Kit, type Tone } from './surfaces.ts'

type P2 = [x: number, y: number]
type Pair = [number, number]
type Rect4 = [x: number, y: number, w: number, h: number]
const lean = Math.PI / 2
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const mirrored = (half: P2[]): P2[] => [
  ...half,
  ...half
    .slice(1, -1)
    .reverse()
    .map(([x, y]): P2 => [-x, y]),
]
// Distance from the saddle to a fret, and to the middle of the space behind it.
const fret = (scale: number, n: number) => scale * 2 ** (-n / 12)
const space = (scale: number, n: number) => (fret(scale, n) + fret(scale, n - 1)) / 2

type Make = {
  // Body outline from the tail, counterclockwise from the front.
  edge: P2[]
  // Depth at the tail and at the neck, then how far the face and back swell.
  deep: Pair
  swell: Pair
  // The stretch of the center line the outline draws in toward.
  spine: Pair
  // Part of the artwork's top half in inches. Its headstock decal sits to the right.
  sheet: Rect4
  scale: number
  board: Pair
  frets: number
  marks: 'trapezoid' | 'block' | 'dot'
  // Where the neck meets the body, and the top of the board above the middle of the face.
  join: number
  lift: number
  strings: number
  // Back, sides and neck, with an even finish when a gloss is given.
  wood: Tone
  gloss?: number
  rosewood: Tone
  head: P2[]
  tilt: number
  tuners: number[]
  // Height of the tail on its stand, and how far the instrument leans back.
  rest: number
  rake: number
}

const decal = 3.6
const gibson: P2[] = mirrored([
  [0, 0],
  [0.86, 0],
  [0.92, 0.45],
  [1.3, 1.6],
  [1.42, 2.05],
  [1.6, 6.75],
  [1.12, 7],
  [0.5, 7.04],
  [0, 6.8],
])
const dreadnought: P2[] = mirrored([
  [0, -8.4],
  [1.7, -8.3],
  [3.4, -8.05],
  [4.9, -7.55],
  [6.1, -6.7],
  [7, -5.5],
  [7.5, -4.3],
  [7.65, -3.1],
  [7.5, -1.9],
  [7.1, -0.5],
  [6.6, 0.8],
  [6.1, 2],
  [5.6, 3.2],
  [5.3, 4.2],
  [5.18, 5.1],
  [5.25, 6],
  [5.42, 7.1],
  [5.55, 8.2],
  [5.48, 9.1],
  [5.05, 10],
  [4.2, 10.7],
  [3, 11.15],
  [1.6, 11.35],
  [0, 11.4],
])

// Outlines were traced from photographs, straightened with the published scale lengths.
const makes: Record<string, Make> = {
  electric: {
    edge: [
      [0, -6],
      [2, -5.9],
      [3.4, -5.55],
      [4.6, -4.9],
      [5.6, -3.9],
      [6.2, -2.7],
      [6.45, -1.4],
      [6.35, -0.2],
      [5.95, 0.9],
      [5.3, 2],
      [4.5, 3.05],
      [3.87, 3.7],
      [3.66, 4.25],
      [3.8, 4.85],
      [4.2, 5.6],
      [4.6, 6.4],
      [4.72, 7.1],
      [4.58, 7.8],
      [4.25, 8.2],
      [3.88, 8.08],
      [3.55, 7.6],
      [3.1, 7.12],
      [2.5, 6.95],
      [1.9, 7.15],
      [1.42, 7.75],
      [1.16, 8.6],
      [1.1, 9.7],
      [0, 10],
      [-1.15, 10.05],
      [-2, 9.95],
      [-3, 9.65],
      [-3.9, 9.05],
      [-4.5, 8.2],
      [-4.7, 7.3],
      [-4.6, 6.6],
      [-4.25, 5.8],
      [-3.85, 5.1],
      [-3.62, 4.4],
      [-3.75, 3.75],
      [-4.2, 3.15],
      [-5, 2.3],
      [-5.7, 1.3],
      [-6.15, 0.3],
      [-6.35, -0.8],
      [-6.25, -2],
      [-5.75, -3.2],
      [-4.9, -4.25],
      [-3.8, -5.1],
      [-2.4, -5.75],
    ],
    deep: [1.95, 1.95],
    swell: [0.5, 0],
    spine: [-1.5, 4.6],
    sheet: [-6.6, -6.2, 13.2, 16.4],
    scale: 24.75,
    board: [1.7, 2.26],
    frets: 22,
    marks: 'trapezoid',
    join: 8.4,
    lift: 0.3,
    strings: 6,
    wood: 'black',
    rosewood: 'espresso',
    head: gibson,
    tilt: 0.29,
    tuners: [2.35, 3.95, 5.55],
    rest: 8.4,
    rake: 0.18,
  },
  semiHollow: {
    edge: mirrored([
      [0, -8.9],
      [2, -8.75],
      [4, -8.25],
      [5.8, -7.2],
      [7.1, -5.8],
      [7.85, -4.1],
      [8, -2.4],
      [7.7, -0.8],
      [6.95, 0.7],
      [6, 2],
      [5.25, 3.1],
      [4.95, 4.1],
      [5.05, 5.2],
      [5.5, 6.4],
      [5.83, 7.5],
      [5.75, 8.6],
      [5.25, 9.35],
      [4.5, 9.65],
      [3.72, 9.4],
      [3.12, 8.6],
      [2.58, 7.65],
      [2, 7.2],
      [1.5, 7.35],
      [1.2, 8],
      [0, 8.1],
    ]),
    deep: [1.75, 1.75],
    swell: [0.5, 0.35],
    spine: [-2.6, 4.4],
    sheet: [-8.2, -9.1, 16.4, 18.9],
    scale: 24.75,
    board: [1.7, 2.26],
    frets: 22,
    marks: 'block',
    join: 7.4,
    lift: 0.42,
    strings: 6,
    wood: 'black',
    rosewood: 'espresso',
    head: gibson,
    tilt: 0.29,
    tuners: [2.35, 3.95, 5.55],
    rest: 7.4,
    rake: 0.14,
  },
  twelve: {
    edge: mirrored([
      [0, -6.25],
      [1.3, -6.2],
      [2.6, -6],
      [4, -5.6],
      [5.1, -5],
      [5.95, -4.2],
      [6.5, -3.2],
      [6.8, -2.1],
      [6.85, -1],
      [6.7, 0],
      [6.35, 1.1],
      [5.8, 2.2],
      [5.2, 3.1],
      [4.6, 3.9],
      [4.15, 4.6],
      [3.97, 5.3],
      [4.05, 6],
      [4.35, 6.8],
      [4.68, 7.7],
      [4.9, 8.8],
      [4.82, 9.8],
      [4.4, 10.8],
      [3.7, 11.55],
      [2.7, 12.1],
      [1.5, 12.4],
      [0, 12.45],
    ]),
    deep: [4.2, 3.3],
    swell: [0, 0.2],
    spine: [-1.5, 8.5],
    sheet: [-7, -6.4, 14, 19],
    scale: 24.875,
    board: [1.9, 2.5],
    frets: 20,
    marks: 'dot',
    join: 12.45,
    lift: 0.28,
    strings: 12,
    wood: 'espresso',
    rosewood: 'ebony',
    head: mirrored([
      [0, 0],
      [0.95, 0],
      [1, 0.5],
      [1.24, 1.2],
      [1.3, 7.55],
      [1.02, 7.85],
      [0.5, 7.78],
      [0, 8],
    ]),
    tilt: 0.25,
    tuners: [1.75, 2.72, 3.69, 4.66, 5.63, 6.6],
    rest: 8.9,
    rake: 0.29,
  },
  acoustic: {
    edge: dreadnought,
    deep: [4.9, 3.9],
    swell: [0, 0.3],
    spine: [-2, 7.4],
    sheet: [-7.8, -8.6, 15.6, 20.2],
    scale: 25.625,
    board: [1.7, 2.2],
    frets: 20,
    marks: 'dot',
    join: 11.4,
    lift: 0.28,
    strings: 6,
    wood: 'terracotta',
    gloss: 0.42,
    rosewood: 'espresso',
    head: mirrored([
      [0, 0],
      [0.86, 0],
      [0.9, 0.4],
      [1.34, 1.5],
      [1.45, 1.9],
      [1.55, 5.9],
      [1.35, 6.2],
      [0.75, 6.26],
      [0.42, 6.55],
      [0, 6.75],
    ]),
    tilt: 0.24,
    tuners: [2.1, 3.65, 5.2],
    rest: 7.1,
    rake: 0.1,
  },
  bouzouki: {
    edge: mirrored([
      [0, -4.2],
      [2, -3.95],
      [3.9, -3.1],
      [5.3, -1.7],
      [6.2, 0.1],
      [6.45, 2],
      [6.1, 4],
      [5.1, 6],
      [3.7, 8],
      [2.3, 9.6],
      [1.3, 10.6],
      [0, 10.9],
    ]),
    deep: [3.4, 3],
    swell: [0, 0.3],
    spine: [0.5, 6],
    sheet: [-7, -4.4, 14, 15.6],
    scale: 25.5,
    board: [1.5, 1.9],
    frets: 21,
    marks: 'dot',
    join: 10.9,
    lift: 0.28,
    strings: 8,
    wood: 'mahogany',
    gloss: 0.34,
    rosewood: 'ebony',
    head: mirrored([
      [0, 0],
      [0.76, 0],
      [0.82, 0.4],
      [1.26, 1.35],
      [1.36, 6.7],
      [1.05, 7.05],
      [0, 7.3],
    ]),
    tilt: 0.24,
    tuners: [1.9, 3.1, 4.3, 5.5],
    rest: 6.2,
    rake: 0.07,
  },
  banjo: {
    edge: [],
    deep: [2.9, 2.9],
    swell: [0, 0],
    spine: [0, 0],
    sheet: [0, 0, 1, 1],
    scale: 26,
    board: [1.25, 1.85],
    frets: 22,
    marks: 'dot',
    join: 7.7,
    lift: 0.5,
    strings: 5,
    wood: 'mahogany',
    gloss: 0.3,
    rosewood: 'ebony',
    head: mirrored([
      [0, 0],
      [0.62, 0],
      [0.68, 0.6],
      [1.2, 1.3],
      [1.28, 1.9],
      [1, 2.6],
      [1.15, 4.3],
      [1.42, 5.3],
      [1.2, 5.9],
      [0.6, 5.8],
      [0, 6.3],
    ]),
    tilt: 0.2,
    tuners: [2.1, 4.6],
    rest: 7,
    rake: 0.05,
  },
}
makes.cutaway = {
  ...makes.acoustic,
  edge: [
    [0, -8.2],
    [2, -8.05],
    [4, -7.5],
    [5.9, -6.4],
    [7.2, -4.9],
    [7.95, -3],
    [8, -1.2],
    [7.4, 0.6],
    [6.3, 2.2],
    [5.3, 3.6],
    [5, 4.6],
    [5.15, 5.7],
    [5.6, 6.8],
    [6, 7.8],
    [6.05, 8.8],
    [5.6, 9.4],
    [4.9, 9.25],
    [4.1, 8.7],
    [3.1, 8.6],
    [2.2, 9.2],
    [1.5, 10.2],
    [1.15, 11.3],
    [0, 11.7],
    [-1.6, 11.65],
    [-3.2, 11.3],
    [-4.6, 10.6],
    [-5.6, 9.5],
    [-5.95, 8.2],
    [-5.75, 7],
    [-5.3, 5.9],
    [-5, 4.8],
    [-5.3, 3.6],
    [-6.3, 2.2],
    [-7.4, 0.6],
    [-8, -1.2],
    [-7.95, -3],
    [-7.2, -4.9],
    [-5.9, -6.4],
    [-4, -7.5],
    [-2, -8.05],
  ],
  deep: [4.625, 3.7],
  spine: [-2, 5.4],
  sheet: [-8.2, -8.5, 16.4, 20.4],
  scale: 25.5,
  board: [1.75, 2.25],
  frets: 21,
  join: 11.6,
  wood: 'espresso',
  gloss: undefined,
  rosewood: 'ebony',
  head: mirrored([
    [0, 0],
    [0.88, 0],
    [0.92, 0.5],
    [1.42, 1.6],
    [1.5, 2.05],
    [1.42, 6],
    [0.95, 6.45],
    [0.4, 6.5],
    [0, 6.95],
  ]),
  rest: 7.6,
  rake: 0.14,
}

export const isInstrument = (kind: string) => Object.hasOwn(makes, kind)

// An even finish over the wood: glossy lacquer, or satin on necks and older bodies.
function lacquer(k: Kit, tone: Tone, roughness = 0.24) {
  const key = `lacquer-${tone}-${roughness}`
  if (!k.shades.has(key)) k.shades.set(key, new T.MeshStandardMaterial({ color: color(tone), roughness }))
  return k.shades.get(key)!
}

function outline(k: Kit, edge: P2[]) {
  const curve = new T.CatmullRomCurve3(
    edge.map(([x, y]) => new T.Vector3(x, y, 0)),
    true,
    'centripetal',
  )
  return curve
    .getPoints(Math.round(edge.length * (k.tabletWalk ? 1.5 : 2.4)))
    .slice(0, -1)
    .map(({ x, y }): P2 => [x, y])
}

function mesh(position: number[], index: number[], uv?: number[]) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv ?? new Float32Array((position.length / 3) * 2), 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

// A ribbon of quads between rows of points that follow the same outline.
function strips(rows: number, around: number, closed: boolean) {
  const index: number[] = []
  for (let j = 0; j < rows - 1; j++)
    for (let n = 0; n < (closed ? around : around - 1); n++) {
      const a = j * around + n,
        b = j * around + ((n + 1) % around)
      index.push(a, b, b + around, a, b + around, a + around)
    }
  return index
}

function body(
  k: Kit,
  g: T.Object3D,
  i: Item,
  m: Make,
  face: Tone | T.Material,
  wood: Tone | T.Material,
  carved: boolean,
) {
  const key = i.kind
  const rim = outline(k, m.edge)
  const low = m.edge[0][1],
    high = Math.max(...m.edge.map(([, y]) => y))
  const depth = (y: number) => lerp(m.deep[0], m.deep[1], (y - low) / (high - low))
  const panel = (front: boolean) =>
    k.geometry(`top:${key}:${front}`, () => {
      const rise = m.swell[front ? 0 : 1]
      const steps = rise ? [0, 0.04, 0.1, 0.19, 0.31, 0.46, 0.65, 1] : [0, 0.4, 1]
      const [sx, sy, sw, sh] = m.sheet
      const position: number[] = [],
        uv: number[] = []
      for (const t of steps)
        for (const [x, y] of rim) {
          const a = x * (1 - t),
            b = lerp(y, T.MathUtils.clamp(y, ...m.spine), t)
          const bulge = rise * (1 - (1 - Math.min(1, t / 0.62)) ** 2)
          position.push(a, b, front ? bulge : -depth(b) - bulge)
          uv.push((a - sx) / (sw + decal), (b - sy) / sh)
        }
      const index = strips(steps.length, rim.length, true)
      return mesh(position, front ? index : [...index].reverse(), uv)
    })
  k.add(g, panel(true), face, 0, 0, 0)
  k.add(g, panel(false), wood, 0, 0, 0)
  const across = rim.map((_, n) => {
    const a = rim[(n + rim.length - 1) % rim.length],
      b = rim[(n + 1) % rim.length]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [(b[1] - a[1]) / long, (a[0] - b[0]) / long]
  })
  // Rows run from the back of the instrument to its face, each offset from the outline.
  const wrap = (name: string, rows: [out: number, z: (y: number) => number][]) =>
    k.geometry(`${name}:${key}`, () =>
      mesh(
        rows.flatMap(([out, z]) =>
          rim.flatMap(([x, y], n) => [x + across[n][0] * out, y + across[n][1] * out, z(y)]),
        ),
        strips(rows.length, rim.length, true),
      ),
    )
  k.add(
    g,
    wrap('sides', [
      [0, (y) => -depth(y)],
      [0, () => 0],
    ]),
    wood,
    0,
    0,
    0,
  )
  const strip = (tone: Tone, lip: number) =>
    k.add(
      g,
      wrap(`binding-${tone}`, [
        [0.02, () => -0.24],
        [0.02, () => 0.015],
        [-lip, () => 0.03],
      ]),
      tone,
      0,
      0,
      0,
    )
  strip(carved || i.kind === 'twelve' ? 'ivory' : 'black', carved ? 0.13 : 0.03)
}

function neck(k: Kit, g: T.Object3D, i: Item, m: Make, wood: Tone | T.Material, top: number) {
  const key = i.kind
  const end = fret(m.scale, m.frets) - 0.32
  const wide = (y: number) => lerp(m.board[1], m.board[0], (y - end) / (m.scale - end))
  const high = top + m.lift,
    low = high - 0.24
  const acoustic = m.lift < 0.3
  const heel = m.deep[1] - 0.25
  const sections: P2[] = acoustic
    ? [
        [m.join - 0.1, heel],
        [m.join + 0.35, heel * 0.92],
        [m.join + 0.9, heel * 0.6],
        [m.join + 1.6, 1.25],
        [m.join + 2.8, 1],
        [m.scale - 0.4, 0.84],
        [m.scale + 0.1, 0.9],
      ]
    : [
        [m.join - 1.2, 1.35],
        [m.join + 0.4, 1.2],
        [m.join + 1.6, 1],
        [m.scale - 0.4, 0.82],
        [m.scale + 0.1, 0.9],
      ]
  const shaft = k.geometry(`neck:${key}`, () => {
    const position: number[] = []
    for (const [y, thick] of sections)
      for (let j = 0; j < 9; j++) {
        const a = (j / 8) * Math.PI
        position.push((wide(y) / 2) * Math.cos(a), y, low - thick * Math.sin(a) ** 0.85)
      }
    return mesh(position, strips(sections.length, 9, false))
  })
  k.add(g, shaft, wood, 0, 0, 0)
  const slab = k.geometry(`fingerboard:${key}`, () => {
    const shape = new T.Shape()
    shape.moveTo(-m.board[1] / 2, end)
    shape.lineTo(m.board[1] / 2, end)
    shape.lineTo(m.board[0] / 2, m.scale)
    shape.lineTo(-m.board[0] / 2, m.scale)
    return new T.ExtrudeGeometry(shape, { depth: high - low, bevelEnabled: false }).translate(0, 0, low)
  })
  k.add(g, slab, m.rosewood, 0, 0, 0)
  if (!acoustic && i.kind !== 'banjo')
    for (const side of [-1, 1]) {
      const edge = k.geometry(`board-binding:${key}:${side}`, () => {
        const x0 = (side * m.board[1]) / 2,
          x1 = (side * m.board[0]) / 2
        const position = [x0, end, low, x1, m.scale, low, x0, end, high + 0.01, x1, m.scale, high + 0.01]
        position.push(x0 - side * 0.06, end, high + 0.01, x1 - side * 0.06, m.scale, high + 0.01)
        for (let n = 0; n < position.length; n += 3) position[n] += side * 0.012
        const index = [0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4]
        return mesh(position, side > 0 ? index : [...index].reverse())
      })
      k.add(g, edge, 'ivory', 0, 0, 0)
    }
  const wires = Array.from({ length: m.frets }, (_, n): [V3, V3] => {
    const y = fret(m.scale, n + 1)
    return [
      [0, y, high + 0.012],
      [wide(y) - 0.05, 1, 1],
    ]
  })
  k.add(
    g,
    gather(k, `frets:${key}`, () => new T.BoxGeometry(1, 0.06, 0.05), wires),
    'stainless',
    0,
    0,
    0,
  )
  const marked = [3, 5, 7, 9, 12, 15, 17, 19, 21].filter((n) => n <= m.frets - (m.marks === 'dot' ? 3 : 0))
  const inlay = () => {
    if (m.marks === 'dot') return new T.CircleGeometry(0.11, 12)
    if (m.marks === 'block') return new T.PlaneGeometry(0.78, 0.5)
    const shape = new T.Shape()
    shape.moveTo(-0.52, -0.33)
    shape.lineTo(0.52, -0.33)
    shape.lineTo(0.69, 0.33)
    shape.lineTo(-0.69, 0.33)
    return new T.ShapeGeometry(shape)
  }
  const spots = marked.flatMap((n): [V3, V3][] => {
    const y = space(m.scale, n)
    const size = m.marks === 'dot' ? 1 : (fret(m.scale, n - 1) - fret(m.scale, n)) / 1.05
    const pair = n === 12 && m.marks === 'dot' ? [-0.36, 0.36] : [0]
    return pair.map((x) => [
      [x, y, high + 0.012],
      [1, size, 1],
    ])
  })
  k.add(g, gather(k, `inlays:${key}`, inlay, spots), 'frost', 0, 0, 0)
  k.box(g, 0, m.scale + 0.08, high - 0.06, m.board[0], 0.18, 0.34, 'ivory')
  return { high, wide }
}

function ribbons(k: Kit, key: string, lines: [V3, V3][], across: number) {
  return k.geometry(`strings:${key}`, () => {
    const position: number[] = [],
      index: number[] = []
    for (const [a, b] of lines) {
      const n = position.length / 3
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        long = Math.hypot(dx, dy)
      const x = ((dy / long) * across) / 2,
        y = ((-dx / long) * across) / 2
      position.push(a[0] - x, a[1] - y, a[2], a[0] + x, a[1] + y, a[2])
      position.push(b[0] - x, b[1] - y, b[2], b[0] + x, b[1] + y, b[2])
      index.push(n, n + 1, n + 3, n, n + 3, n + 2)
    }
    return mesh(position, index)
  })
}

function headstock(
  k: Kit,
  g: T.Object3D,
  i: Item,
  m: Make,
  wood: Tone | T.Material,
  high: number,
  strings: number[],
) {
  const key = i.kind
  const head = new T.Group()
  head.position.set(0, m.scale + 0.12, high - 0.26)
  head.rotation.x = -m.tilt
  g.add(head)
  const slotted = i.kind === 'twelve'
  const shape = () => {
    const s = new T.Shape(m.head.map(([x, y]) => new T.Vector2(x, y)))
    if (slotted)
      for (const side of [-1, 1]) {
        const hole = new T.Path()
        hole.absarc(side * 0.62, 1.75, 0.25, Math.PI, Math.PI * 2, false)
        hole.absarc(side * 0.62, 6.65, 0.25, 0, Math.PI, false)
        s.holes.push(hole)
      }
    return s
  }
  const block = k.geometry(`head:${key}`, () =>
    new T.ExtrudeGeometry(shape(), { depth: 0.56, bevelEnabled: false }).translate(0, 0, -0.57),
  )
  k.add(head, block, wood, 0, 0, 0)
  const veneer = k.geometry(`veneer:${key}`, () => {
    const front = new T.ShapeGeometry(shape())
    const { uv } = front.attributes
    const [, , sw, sh] = m.sheet
    for (let n = 0; n < uv.count; n++)
      uv.setXY(n, (sw + decal / 2 + uv.getX(n)) / (sw + decal), uv.getY(n) / sh)
    return front
  })
  const plain =
    i.kind === 'banjo'
      ? lacquer(k, 'black', 0.2)
      : i.kind === 'bouzouki'
        ? lacquer(k, 'terracotta', 0.42)
        : 'espresso'
  k.add(head, veneer, i.artwork ? k.painting(i.artwork) : plain, 0, 0, 0)

  const edge = (y: number) => {
    let n = 1
    while (n < m.head.length - 1 && m.head[n + 1][1] < y) n++
    const [a, b] = [m.head[n], m.head[n + 1]]
    return lerp(a[0], b[0], T.MathUtils.clamp((y - a[1]) / (b[1] - a[1] || 1), 0, 1))
  }
  const posts: V3[] = [],
    keys: [V3, V3?][] = [],
    shafts: [V3, V3?][] = [],
    lines: [V3, V3][] = []
  const banjo = i.kind === 'banjo'
  for (const side of [-1, 1])
    m.tuners.forEach((y, n) => {
      const x = side * (slotted ? 0.62 : Math.max(0.6, edge(y) - 0.48))
      posts.push([x, y, slotted ? -0.3 : 0.2])
      if (banjo) {
        keys.push([
          [x, y, -1.5],
          [0.8, 0.8, 1.5],
        ])
        shafts.push([
          [x, y, -0.9],
          [0.5, 1, 3],
        ])
      } else {
        const out = side * (edge(y) + 0.66)
        keys.push([[out, y, -0.34]])
        shafts.push([
          [side * (edge(y) + 0.22), y, -0.34],
          [1, 1, 1],
        ])
      }
      const each = m.strings === 12 || m.strings === 8 ? strings.length / 2 : Math.ceil(strings.length / 2)
      // Outer strings go to the nearest tuners.
      const at = side < 0 ? n : strings.length - 1 - n
      if (n < each && strings[at] !== undefined)
        lines.push([
          [strings[at], 0.02, 0.24],
          [x - side * 0.12, y, 0.1],
        ])
    })
  const turned = (r: number, h: number) => () => new T.CylinderGeometry(r, r, h, 12).rotateX(lean)
  if (slotted)
    k.add(
      head,
      gather(
        k,
        `rollers:${key}`,
        () => new T.CylinderGeometry(0.13, 0.13, 0.52, 8).rotateZ(lean),
        posts.map((p): [V3] => [p]),
      ),
      'ivory',
      0,
      0,
      0,
    )
  else {
    k.add(
      head,
      gather(
        k,
        `posts:${key}`,
        turned(0.12, 0.5),
        posts.map((p): [V3] => [p]),
      ),
      'stainless',
      0,
      0,
      0,
    )
    k.add(
      head,
      gather(
        k,
        `collars:${key}`,
        turned(0.27, 0.06),
        posts.map(([x, y]): [V3] => [[x, y, 0.03]]),
      ),
      'stainless',
      0,
      0,
      0,
    )
  }
  k.add(
    head,
    gather(k, `shafts:${key}`, () => new T.BoxGeometry(0.5, 0.2, 0.2), shafts),
    'stainless',
    0,
    0,
    0,
  )
  const pearl = slotted || banjo || i.kind === 'bouzouki'
  k.add(
    head,
    gather(k, `keys:${key}`, () => new T.SphereGeometry(1, 12, 8).scale(0.3, 0.4, 0.13), keys),
    pearl ? 'ivory' : 'stainless',
    0,
    0,
    0,
  )
  k.add(head, ribbons(k, `head-${key}`, lines, 0.03), 'steel', 0, 0, 0)
  if (banjo) {
    const star = k.geometry('banjo-star', () => {
      const s = new T.Shape()
      for (let n = 0; n < 10; n++) {
        const r = n % 2 ? 0.12 : 0.3,
          a = (n / 10) * Math.PI * 2 + Math.PI / 2
        if (n) s.lineTo(r * Math.cos(a), r * Math.sin(a))
        else s.moveTo(r * Math.cos(a), r * Math.sin(a))
      }
      return new T.ShapeGeometry(s)
    })
    k.add(head, star, 'frost', 0, 3.35, 0.012)
    k.add(head, star, 'frost', 0, 5.1, 0.012).scale.setScalar(0.7)
  }
}

function plate(k: Kit, key: string, points: P2[], thick: number) {
  return k.geometry(
    `plate:${key}`,
    () =>
      new T.ExtrudeGeometry(new T.Shape(points.map(([x, y]) => new T.Vector2(x, y))), {
        depth: thick,
        bevelEnabled: false,
      }),
  )
}

// Humbuckers, tune-o-matic bridge, stop bar, knobs and switch.
function electrics(k: Kit, g: T.Object3D, solid: boolean, top: number) {
  const ring: Tone = solid ? 'ivory' : 'black'
  for (const [y, side] of [
    [5.75, 1],
    [1.55, -1],
  ]) {
    k.box(g, 0, y, top + 0.1, 3.54, 1.84, 0.26, ring, 0.09)
    k.box(g, 0, y, top + 0.23, 2.76, 1.5, 0.36, 'stainless', 0.1)
    const poles = Array.from({ length: 6 }, (_, n): [V3] => [[(n - 2.5) * 0.4, side * 0.42, 0]])
    k.add(
      g,
      gather(k, `poles:${side}`, () => new T.CylinderGeometry(0.095, 0.095, 0.04, 10).rotateX(lean), poles),
      'steel',
      0,
      y,
      top + 0.42,
    )
  }
  k.box(g, 0, 0, top + 0.36, 3.55, 0.5, 0.28, 'stainless', 0.12)
  k.box(g, 0, 0, top + 0.5, 2.3, 0.3, 0.06, 'black')
  k.box(g, 0, -1.3, top + 0.32, 4.05, 0.52, 0.4, 'stainless', 0.19)
  const studs = [-1, 1].flatMap((s): [V3][] => [[[s * 1.46, 0, top + 0.14]], [[s * 1.62, -1.3, top + 0.2]]])
  k.add(
    g,
    gather(k, `studs:${top}`, () => new T.CylinderGeometry(0.33, 0.33, 0.3, 16).rotateX(lean), studs),
    'stainless',
    0,
    0,
    0,
  )
  const knobs: P2[] = solid
    ? [
        [3.15, -1.2],
        [4.95, -0.1],
        [3.1, -3.3],
        [4.8, -2.3],
      ]
    : [
        [4, -4.1],
        [5.7, -3.5],
        [4.3, -6],
        [6, -5.3],
      ]
  const at = knobs.map(([x, y]): [V3] => [[x, y, top - 0.05]])
  k.add(
    g,
    gather(k, `skirts:${solid}`, () => new T.CylinderGeometry(0.42, 0.5, 0.3, 20).rotateX(lean), at),
    solid ? lacquer(k, 'gypsum', 0.2) : 'black',
    0,
    0,
    0.08,
  )
  k.add(
    g,
    gather(k, `caps:${solid}`, () => new T.CylinderGeometry(0.3, 0.33, 0.28, 18).rotateX(lean), at),
    solid ? lacquer(k, 'espresso', 0.2) : 'stainless',
    0,
    0,
    0.34,
  )
  const [x, y] = solid ? [-3.1, 7.35] : [6.5, -1.2]
  k.cylinder(g, x, y, top - 0.12, 0.32, 0.12, 'stainless').rotation.x = lean
  const tip = k.cylinder(g, x, y - 0.16, top + 0.12, 0.13, 0.62, 'ivory')
  tip.rotation.x = lean + 0.45
  if (solid) return
  const guard: P2[] = [
    [1.6, 1.15],
    [2.05, 0.95],
    [3.9, 1],
    [4.35, 1.5],
    [4.25, 2.4],
    [3.7, 3.6],
    [3.2, 5],
    [3.1, 6.2],
    [2.95, 7.1],
    [2.5, 7.5],
    [1.45, 7.45],
    [1.6, 6.6],
  ]
  k.add(
    g,
    plate(
      k,
      'guard-edge',
      guard.map(([a, b]): P2 => [2.7 + (a - 2.7) * 1.045, 4.2 + (b - 4.2) * 1.02]),
      0.05,
    ),
    'white',
    0,
    0,
    top + 0.2,
  )
  k.add(g, plate(k, 'guard', guard, 0.05), lacquer(k, 'black', 0.2), 0, 0, top + 0.215)
}

function acousticBridge(k: Kit, g: T.Object3D, i: Item, m: Make) {
  const half: P2[] = [
    [0, 0.34],
    [3.05, 0.34],
    [3.05, -0.44],
    [2.1, -0.52],
    [1.65, -0.86],
    [0.85, -1.02],
    [0, -1.06],
  ]
  k.add(g, plate(k, 'acoustic-bridge', mirrored(half).reverse(), 0.34), m.rosewood, 0, 0, 0)
  k.box(g, 0, 0, 0.42, 2.95, 0.11, 0.2, 'ivory').rotation.z = -0.03
  const rows = m.strings === 12 ? [-0.36, -0.74] : [-0.44]
  const pins = rows.flatMap((y, row) =>
    Array.from({ length: 6 }, (_, n): [V3] => [[(n - 2.5) * 0.42 + row * 0.12, y, 0.37]]),
  )
  k.add(
    g,
    gather(k, `pins:${m.strings}`, () => new T.SphereGeometry(0.105, 10, 6), pins),
    i.kind === 'acoustic' ? 'ivory' : 'black',
    0,
    0,
    0,
  )
  if (i.artwork) return
  // Without a photographed top: sound hole, rosette and pickguard.
  k.add(
    g,
    k.geometry('sound-hole', () => new T.CircleGeometry(1.95, 40)),
    'black',
    0,
    5.7,
    0.012,
  )
  for (const [r, tone] of [
    [2.05, 'ivory'],
    [2.3, 'espresso'],
    [2.42, 'ivory'],
  ] as const)
    k.add(
      g,
      k.geometry(`rosette:${r}`, () => new T.RingGeometry(r, r + 0.07, 44)),
      tone,
      0,
      5.7,
      0.014,
    )
  const guard = k.geometry('acoustic-guard', () => {
    const shape = new T.Shape()
    shape.moveTo(1.4, 7.3)
    shape.bezierCurveTo(3.1, 7.2, 4.2, 5, 4, 2.9)
    shape.bezierCurveTo(3.8, 1.3, 1.9, 1.5, 0.9, 3.1)
    shape.absarc(0, 5.7, 2.5, -1.2, 0.72, false)
    return new T.ShapeGeometry(shape)
  })
  k.add(g, guard, lacquer(k, 'espresso', 0.3), 0, 0, 0.02)
}

// Open-back pot: wood rim, tension hoop, hooks all the way round and a frosted head.
function banjoPot(k: Kit, g: T.Object3D) {
  const pot = new T.Group()
  pot.position.set(0, 2.1, 0)
  g.add(pot)
  const ring = (key: string, outer: number, inner: number, from: number, to: number) =>
    k.geometry(`pot:${key}`, () =>
      new T.LatheGeometry(
        [
          [inner, from],
          [outer, from],
          [outer, to],
          [inner, to],
          [inner, from],
        ].map(([r, z]) => new T.Vector2(r, z)),
        k.tabletWalk ? 28 : 48,
      ).rotateX(lean),
    )
  k.add(pot, ring('rim', 5.5, 4.75, -2.9, -0.15), 'walnut', 0, 0, 0)
  k.add(pot, ring('cap', 5.53, 4.72, -3, -2.85), 'ebony', 0, 0, 0)
  k.add(pot, ring('hoop', 5.75, 5.3, -0.95, 0.12), 'stainless', 0, 0, 0)
  k.add(
    pot,
    k.geometry('banjo-head', () => new T.CircleGeometry(5.34, 48)),
    'ceramic',
    0,
    0,
    0.03,
  )
  const spots = Array.from({ length: 24 }, (_, n) => ((n + 0.5) / 24) * Math.PI * 2)
  const round = (r: number, z: number) => spots.map((a): [V3] => [[r * Math.cos(a), r * Math.sin(a), z]])
  const rod = (r: number, h: number) => () => new T.CylinderGeometry(r, r, h, 6).rotateX(lean)
  k.add(pot, gather(k, 'banjo-hooks', rod(0.07, 2.5), round(5.9, -1.15)), 'stainless', 0, 0, 0)
  k.add(pot, gather(k, 'banjo-nuts', rod(0.17, 0.42), round(5.9, -2.3)), 'stainless', 0, 0, 0)
  k.add(
    pot,
    gather(k, 'banjo-shoes', () => new T.SphereGeometry(0.24, 8, 6), round(5.68, -1.75)),
    'stainless',
    0,
    0,
    0,
  )
  k.box(pot, 0, 0, -1.9, 0.9, 9.6, 0.9, 'maple', 0.1)
  k.box(g, 0, 0, 0.34, 2.7, 0.14, 0.56, 'maple')
  k.box(g, 0, 0, 0.6, 2.7, 0.1, 0.08, 'black')
  k.box(g, 0, -2.6, 0.2, 0.75, 1.5, 0.14, 'stainless', 0.05)
}

const feet = (k: Kit, g: T.Object3D, key: string, z: number, r: number, turn: number, metal: Tone) => {
  for (let n = 0; n < 3; n++) {
    const a = turn + (n * Math.PI * 2) / 3
    const at = (t: number, y: number): V3 => [Math.sin(a) * r * t, y, z + Math.cos(a) * r * t]
    k.add(g, tube(k, `leg:${key}:${n}`, [at(0.06, 9.4), at(0.88, 1.75)], 0.42, 1, 8), metal, 0, 0, 0)
    k.add(g, tube(k, `foot:${key}:${n}`, [at(0.82, 2.3), at(1, 0.66)], 0.62, 1, 8), 'black', 0, 0, 0)
  }
}

// Two padded arms that curl around the back of a neck and forward past it.
function yoke(k: Kit, g: T.Object3D, foam: Tone | T.Material, tip: Tone | T.Material) {
  for (const side of [-1, 1]) {
    const arm: V3[] = [
      [0, -0.1, -1.7],
      [side * 1.35, 0.1, -1.55],
      [side * 2.2, 0.15, -0.5],
      [side * 2.35, -0.05, 0.9],
      [side * 2.1, -0.7, 2.3],
    ]
    k.add(g, tube(k, `yoke:${side}`, arm, 0.44, 14, 9), foam, 0, 0, 0)
    k.add(
      g,
      k.geometry('yoke-tip', () => new T.SphereGeometry(0.45, 10, 8)),
      tip,
      side * 2.1,
      -0.72,
      2.34,
    )
  }
}

// Padded prongs under the body.
function cradle(
  k: Kit,
  g: T.Object3D,
  y: number,
  back: number,
  front: number,
  foam: Tone | T.Material,
  tip: Tone | T.Material,
) {
  for (const side of [-1, 1]) {
    const prong: V3[] = [
      [side * 0.5, y + 0.5, back],
      [side * 3, y + 0.3, back + 0.4],
      [side * 3.35, y, lerp(back, front, 0.45)],
      [side * 3.45, y - 0.6, front],
    ]
    k.add(g, tube(k, `prong:${side}:${y}:${back}:${front}`, prong, 0.42, 12, 8), foam, 0, 0, 0)
    k.add(
      g,
      k.geometry('yoke-tip', () => new T.SphereGeometry(0.45, 10, 8)),
      tip,
      side * 3.45,
      y - 0.62,
      front + 0.03,
    )
  }
}

const finish = (k: Kit, m: Make) => (m.gloss ? lacquer(k, m.wood, m.gloss) : m.wood)

export function instrument(k: Kit, g: T.Object3D, i: Item) {
  const m = makes[i.kind]
  // One lifted off the floor hangs on a shared stand.
  const hung = i.y > 0
  const banjo = i.kind === 'banjo'
  const tail = banjo ? 3.7 : -m.edge[0][1]
  const long = tail + m.scale + Math.max(...m.head.map(([, y]) => y)) + 0.1
  const all = (hung ? 0 : m.rest) + long * Math.cos(m.rake)
  const root = new T.Group()
  root.scale.setScalar(i.h / all)
  g.add(root)
  const held = new T.Group()
  const saddle = (hung ? 0 : m.rest) + tail * Math.cos(m.rake),
    face = m.deep[0] / 2
  held.position.set(0, saddle, face)
  held.rotation.x = -m.rake
  root.add(held)

  const carved = i.kind === 'electric' || i.kind === 'semiHollow'
  const top = m.swell[0]
  let front: Tone | T.Material = i.finish === 'oak' || i.finish === 'maple' ? 'spruce' : i.finish
  if (i.artwork) {
    const key = `top-${i.id}`
    if (!k.shades.has(key)) {
      const varnish = k.painting(i.artwork).clone()
      if (varnish instanceof T.MeshStandardMaterial) varnish.roughness = carved ? 0.16 : 0.42
      k.shades.set(key, varnish)
    }
    front = k.shades.get(key)!
  }
  if (banjo) banjoPot(k, held)
  else body(k, held, i, m, front, carved ? lacquer(k, 'black', 0.2) : finish(k, m), carved)
  const wood =
    i.kind === 'twelve' || i.kind === 'cutaway'
      ? lacquer(k, 'mahogany', 0.4)
      : carved
        ? lacquer(k, 'mahogany')
        : finish(k, m)
  const { high, wide } = neck(k, held, i, m, wood, top)
  if (carved) electrics(k, held, i.kind === 'electric', top)
  else if (!banjo) acousticBridge(k, held, i, m)

  // String positions at the nut. Paired courses sit close together.
  const courses = m.strings === 12 ? 6 : m.strings === 8 ? 4 : m.strings
  const spread = (span: number, gap: number) =>
    Array.from({ length: m.strings }, (_, n) => {
      const course = m.strings > 6 ? Math.floor(n / 2) : n
      return (course / (courses - 1) - 0.5) * span + (m.strings > 6 ? (n % 2 ? gap : -gap) / 2 : 0)
    })
  const atNut = spread(m.board[0] - 0.34, 0.08),
    atSaddle = spread(m.strings === 8 ? 1.7 : 2.1, 0.12)
  const start = carved ? -1.1 : banjo ? -2 : -0.44
  const level = top + (carved ? 0.55 : banjo ? 0.64 : 0.52)
  const lines = atNut.flatMap((x, n): [V3, V3][] => [
    [
      [atSaddle[n], 0, level],
      [x, m.scale, high + 0.06],
    ],
    [
      [atSaddle[n], start, top + (carved ? 0.5 : 0.36)],
      [atSaddle[n], 0, level],
    ],
  ])
  k.add(
    held,
    ribbons(k, i.kind, lines, m.strings > 6 ? 0.022 : 0.032),
    carved || banjo ? 'steel' : 'brass',
    0,
    0,
    0,
  )
  headstock(k, held, i, m, wood, high, atNut)
  if (banjo) {
    const y = fret(m.scale, 5)
    const peg = k.cylinder(held, -wide(y) / 2 - 0.35, y, high - 0.3, 0.13, 0.7, 'stainless')
    peg.rotation.z = lean
    k.add(
      held,
      k.geometry('fifth-peg', () => new T.SphereGeometry(1, 12, 8).scale(0.22, 0.36, 0.36)),
      'ivory',
      -wide(y) / 2 - 0.85,
      y,
      high - 0.3,
    )
  }
  if (hung) return

  // Its own stand. The neck rests about six inches below the nut.
  const up = m.scale - 6.8
  const rest: V3 = [0, saddle + up * Math.cos(m.rake), face - up * Math.sin(m.rake) + top]
  const strap = i.kind === 'semiHollow'
  const tan = i.kind === 'twelve'
  const metal: Tone = strap ? 'black' : 'stainless'
  const foam = tan ? lacquer(k, 'oak', 0.7) : 'black'
  const pole = Math.min(rest[2] - 1.9, face - m.deep[0] - 2.6)
  feet(k, root, i.kind, pole, tan ? 11.7 : 10.1, Math.PI / 3, metal)
  k.add(
    root,
    tube(
      k,
      `pole:${i.kind}`,
      [
        [0, 4.5, pole],
        [0, rest[1] - 0.6, rest[2] - 2.1],
      ],
      0.46,
      1,
      9,
    ),
    tan ? 'stainless' : 'black',
    0,
    0,
    0,
  )
  k.cylinder(root, 0, 9.3, pole + (rest[2] - 2.1 - pole) * 0.18, 0.85, 1.6, 'black')
  cradle(k, root, m.rest - 0.55, pole + 0.6, face + 2.6, foam, tan ? 'ivory' : foam)
  const hold = new T.Group()
  hold.position.set(...rest)
  hold.rotation.x = -m.rake
  root.add(hold)
  if (strap) {
    k.box(hold, 0, 0, -1.35, 2.7, 1.1, 0.8, 'black', 0.2)
    for (const side of [-1, 1]) k.box(hold, side * 1.35, 0, -0.55, 0.36, 1, 1.9, 'black', 0.12)
    k.box(hold, 0.95, 0, 0.62, 5, 0.62, 0.14, 'black', 0.05)
    k.box(hold, 2.7, 0, 0.72, 0.8, 0.85, 0.22, 'graphite', 0.08)
  } else yoke(k, hold, foam, tan ? 'ivory' : foam)
}

// A tripod with three sprung yokes on top and three cradles below, for instruments that hang on it.
export function guitarStand(k: Kit, g: T.Object3D, i: Item) {
  const root = new T.Group()
  root.scale.setScalar(i.h / 33)
  g.add(root)
  feet(k, root, 'three', 0, 11.4, 1.26, 'black')
  k.cylinder(root, 0, 11, 0, 0.72, 17, 'black')
  k.cylinder(root, 0, 24, 0, 0.5, 14.4, 'black')
  k.cylinder(root, 0, 19.4, 0, 0.95, 1.1, 'graphite')
  k.cylinder(root, 0, 31.3, 0, 0.95, 0.7, 'graphite')
  k.cylinder(root, 0, 32.2, 0, 0.62, 1.5, 'black')
  k.cylinder(root, 0, 9.3, 0, 1.05, 2, 'black')
  k.box(root, 1.1, 30, 0.6, 0.5, 1.9, 1.2, 'graphite', 0.2)
  for (let n = 0; n < 3; n++) {
    const arm = new T.Group()
    arm.rotation.y = (n * Math.PI * 2) / 3
    root.add(arm)
    k.box(arm, 0, 31.2, 2.3, 0.9, 0.3, 3.4, 'graphite', 0.08)
    k.cylinder(arm, 0, 31.1, 4.2, 0.36, 1.3, 'stainless').rotation.z = lean
    const grip = new T.Group()
    grip.position.set(0, 30.9, 6.9)
    arm.add(grip)
    yoke(k, grip, 'black', 'black')
    cradle(k, arm, 6.6, 0.9, 9.4, 'black', 'black')
  }
}
