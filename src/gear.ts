// Equipment drawn from makers' drawings and photographs, in inches from the item's floor center.
import * as T from 'three'
import type { Item, Room } from './model.ts'
import { ceilingHeight } from './geometry.ts'
import { seeded, type Kit, type Tone } from './surfaces.ts'
import { gather, knob, loft, molded, swept, type Station, type Step, type V3 } from './forms.ts'

const lean = Math.PI / 2
const put = (k: Kit, g: T.Object3D, shape: T.BufferGeometry, tone: Tone | T.Material) =>
  k.add(g, shape, tone, 0, 0, 0)

// Haworth Soji. Outline from the maker's front and side elevations at the lowest seat, so a taller item raises
// everything above the base. The front of the seat faces +z.
export function soji(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  const chair = new T.Group()
  chair.scale.set(w / 28, 1, d / 27)
  chair.position.z = (1.1 * d) / 27
  g.add(chair)
  const shell = 'fog'
  // Star base on black twin wheels.
  const spokes: Station[] = [
    { at: [0, 6.9, 1], w: 2.7, t: 2.7 },
    { at: [0, 5.8, 5], w: 2, t: 2.2 },
    { at: [0, 4.4, 9.6], w: 1.6, t: 1.5 },
    { at: [0, 3.5, 12.6], w: 1.5, t: 1 },
  ]
  for (let n = 0; n < 5; n++) {
    const leg = new T.Group()
    leg.rotation.y = (n * Math.PI * 2) / 5 + Math.PI
    chair.add(leg)
    put(k, leg, swept(k, 'soji-spoke', spokes, [1, 0, 0]), shell)
    k.cylinder(leg, 0, 2.7, 12.4, 0.45, 1.4, 'black')
    for (const x of [-0.52, 0.52]) k.cylinder(leg, x, 1.18, 12.1, 1.18, 0.76, 'black').rotation.z = lean
  }
  put(
    k,
    chair,
    loft(
      k,
      'soji-hub',
      [
        { y: 3.5, w: 2.6, d: 2.6 },
        { y: 5, w: 3.4, d: 3.4 },
        { y: 7.8, w: 3.8, d: 3.8 },
        { y: 8.5, w: 2.6, d: 2.6 },
        { y: 8.5, w: 0.1, d: 0.1 },
      ],
      24,
    ),
    shell,
  )
  const up = new T.Group()
  up.position.y = h - 38.7
  chair.add(up)
  k.cylinder(up, 0, 9 - up.position.y / 2, 0, 0.85, 2.6 + up.position.y, 'black')
  put(
    k,
    up,
    loft(
      k,
      'soji-mechanism',
      [
        { y: 8.9, w: 4.2, d: 5, z: -0.2 },
        { y: 9.7, w: 5.2, d: 8, z: 0.6, p: 3.4 },
        { y: 12.4, w: 6.2, d: 12, z: 1.6, p: 4 },
        { y: 13, w: 11, d: 14.6, z: 2.6, p: 4 },
        { y: 13, w: 0.1, d: 0.1, z: 2.6 },
      ],
      28,
    ),
    'graphite',
  )
  // Seat: a full cushion with a rolled front edge.
  put(
    k,
    up,
    loft(
      k,
      'soji-seat',
      [
        { y: 12.9, w: 0.1, d: 0.1, z: 2.4 },
        { y: 12.9, w: 14.5, d: 14, z: 2.4, p: 3.6 },
        { y: 14.2, w: 18.4, d: 17, z: 2.3, p: 3.6 },
        { y: 15.6, w: 20.4, d: 18.2, z: 2.2, p: 3.8 },
        { y: 16.6, w: 20.8, d: 18.4, z: 2.2, p: 3.8 },
        { y: 17.5, w: 19.8, d: 17.4, z: 2.2, p: 3.6 },
        { y: 18, w: 17.4, d: 14.8, z: 2.3, p: 3.4 },
        { y: 17.9, w: 11, d: 9, z: 2.2, p: 2.8 },
        { y: 17.7, w: 0.1, d: 0.1, z: 2 },
      ],
      48,
    ),
    k.mat('navyKnit', 'wool'),
  )
  // The back frame is one loop: across the top, down both sides and under the seat.
  const side: [number, number, number, number, number][] = [
    [6.4, 38, -9.1, 1.3, 1.5],
    [7.7, 37.4, -8.9, 1.4, 1.4],
    [8.2, 36, -8.6, 1.5, 1.35],
    [8.7, 31, -7.3, 1.55, 1.45],
    [9.15, 27, -6.3, 1.6, 1.65],
    [9.45, 23.6, -6, 1.7, 1.8],
    [9.7, 20, -6.4, 1.9, 2],
    [9.6, 17, -7.7, 2.2, 2.5],
    [8.7, 14.4, -9, 2.5, 2.9],
    [6.9, 12.3, -8.9, 2.7, 2.6],
    [4.2, 11, -8.2, 2.8, 2.3],
  ]
  const loop: Station[] = [
    ...side.map(([x, y, z, wide, t]) => ({ at: [-x, y, z] as V3, w: wide, t })).reverse(),
    { at: [0, 38.2, -9.2], w: 1.25, t: 1.5 },
    ...side.map(([x, y, z, wide, t]) => ({ at: [x, y, z] as V3, w: wide, t })),
    { at: [0, 10.6, -7.9], w: 2.9, t: 2.2 },
  ]
  put(k, up, swept(k, 'soji-frame', loop, undefined, true), shell)
  put(
    k,
    up,
    swept(
      k,
      'soji-spine',
      [
        { at: [0, 10.7, -8], w: 5.6, t: 2 },
        { at: [0, 9.9, -5], w: 5, t: 1.8 },
        { at: [0, 9.9, -1], w: 4.6, t: 1.8 },
      ],
      [1, 0, 0],
    ),
    shell,
  )
  // Mesh stretched over the front of the loop, a little hollow across.
  const mesh = k.geometry('soji-mesh', () => {
    const across = 14,
      steps = 30
    // The same curve as the side of the loop, so the cloth lies evenly along it.
    const line = [[6.6, 38.7, -9.1, 1.3, 1.4], ...side.slice(1, 10)]
    const path = new T.CatmullRomCurve3(line.map(([x, y, z]) => new T.Vector3(x, y, z)))
    const rows = Array.from({ length: steps + 1 }, (_, n) => {
      const t = n / steps,
        u = t * (line.length - 1),
        a = Math.min(Math.floor(u), line.length - 2)
      const p = path.getPoint(t)
      const mix = (k: number) => line[a][k] + (line[a + 1][k] - line[a][k]) * (u - a)
      return [p.x, p.y, p.z, mix(3), mix(4)]
    })
    const position: number[] = [],
      uv: number[] = [],
      index: number[] = []
    for (const [x, y, z, wide, t] of rows)
      for (let n = 0; n <= across; n++) {
        const u = (n / across) * 2 - 1
        position.push(u * (x + wide * 0.4), y, z + t / 2 + 0.09 - 0.7 * (1 - u * u))
        uv.push(u, y / 18)
      }
    for (let j = 1; j < rows.length; j++)
      for (let n = 0; n < across; n++) {
        const a = (j - 1) * (across + 1) + n,
          b = a + across + 1
        index.push(a, b, a + 1, a + 1, b, b + 1, a, a + 1, b, a + 1, b + 1, b)
      }
    // Each side keeps its own points, so both are lit from their own direction.
    const half = position.length / 3
    const back = index.map((v, n) => (n % 12 > 5 ? v + half : v))
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute([...position, ...position], 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute([...uv, ...uv], 2))
    geo.setIndex(back)
    geo.computeVertexNormals()
    return geo
  })
  put(k, up, mesh, k.mat('navyMesh', 'linen'))
  // Crossbar with the lumbar pad: rings one inside the other, and a paddle to slide it.
  put(
    k,
    up,
    swept(
      k,
      'soji-crossbar',
      [
        { at: [-9.2, 22.9, -6.7], w: 1.5, t: 0.8 },
        { at: [-6.5, 22.8, -8.3], w: 1.5, t: 0.8 },
        { at: [0, 22.8, -9], w: 1.5, t: 0.9 },
        { at: [6.5, 22.8, -8.3], w: 1.5, t: 0.8 },
        { at: [9.2, 22.9, -6.7], w: 1.5, t: 0.8 },
      ],
      [0, 1, 0],
    ),
    shell,
  )
  const rings: [V3, V3][] = []
  for (let n = 0; n < 4; n++) {
    const [wide, tall] = [9 - n * 2, 5.4 - n * 1.15],
      y = 24.4
    for (const s of [-1, 1]) {
      rings.push([
        [(s * wide) / 2, y, -7.4 - 0.05 * n],
        [0.42, tall, 0.35],
      ])
      rings.push([
        [0, y + (s * tall) / 2, -7.4 - 0.05 * n],
        [wide + 0.42, 0.42, 0.35],
      ])
    }
  }
  put(
    k,
    up,
    gather(k, 'soji-rings', () => new T.BoxGeometry(1, 1, 1), rings),
    shell,
  )
  k.box(up, 0, 23.4, -8.6, 3, 2.6, 0.9, shell, 0.3)
  k.box(up, 0, 20.9, -8.5, 3.4, 0.7, 1.1, shell, 0.25)
  // Arms: a bent post, a sleeve and a soft pad.
  for (const x of [-1, 1]) {
    put(
      k,
      up,
      swept(
        k,
        `soji-arm:${x}`,
        [
          { at: [x * 3.6, 12, -0.6], w: 1.7, t: 3 },
          { at: [x * 8.4, 12.5, -2], w: 1.8, t: 3 },
          { at: [x * 11.2, 13.6, -2.7], w: 1.9, t: 2.8 },
          { at: [x * 12.1, 15.6, -2.3], w: 1.6, t: 2.4 },
          { at: [x * 12.05, 20.6, -0.8], w: 1.4, t: 1.9 },
        ],
        [0, 1, 0],
      ),
      shell,
    )
    k.box(up, x * 12, 21.3, -0.4, 1, 2.6, 1.5, shell, 0.2)
    k.add(
      up,
      loft(
        k,
        'soji-pad',
        [
          { y: 0, w: 0.1, d: 0.1 },
          { y: 0, w: 2.6, d: 7.4, p: 2.6 },
          { y: 0.3, w: 3.8, d: 9.2, p: 2.8 },
          { y: 0.8, w: 4.1, d: 9.7, p: 2.8 },
          { y: 1.1, w: 3.4, d: 9, p: 2.8 },
          { y: 1.18, w: 0.1, d: 0.1 },
        ],
        32,
      ),
      'fogPad',
      x * 11.9,
      22.3,
      0.3,
    )
    k.box(up, x * 7.6, 11.6, 4.4, 3.6, 0.5, 1.5, 'black', 0.2).rotation.z = x * -0.16
  }
}

// Synology DiskStation, or its expansion unit: a black case with a row of upright drive trays. Status lights run
// down the strip at the right.
export function diskStation(k: Kit, g: T.Object3D, { w, d, h }: Item, trays: number) {
  const feet = 0.35,
    tall = h - feet,
    face = d / 2
  k.box(g, 0, feet + tall / 2, -0.25, w, tall, d - 0.5, 'nasCase', 0.22)
  for (const x of [-1, 1])
    for (const z of [-1, 1]) k.cylinder(g, x * (w / 2 - 0.9), feet / 2, z * (d / 2 - 1.1), 0.4, feet, 'black')
  const strip = trays > 4 ? 0.9 : 1.15,
    left = -w / 2 + 0.3,
    pitch = (w - strip - 0.6) / trays,
    y = feet + tall * 0.47,
    high = tall * 0.8
  for (let n = 0; n < trays; n++) {
    const x = left + pitch * (n + 0.5)
    k.box(g, x, y, face - 0.22, pitch - 0.09, high, 0.36, 'black', 0.09)
    k.box(g, x, y - high * 0.06, face - 0.02, pitch * 0.4, high * 0.62, 0.05, 'nasCase', 0.02)
    k.cylinder(g, x, y + high * 0.41, face - 0.02, 0.13, 0.06, 'graphite').rotation.x = lean
  }
  const edge = w / 2 - strip / 2 - 0.12
  for (let n = 0; n < (trays > 4 ? 1 : trays); n++)
    k.cylinder(g, edge, y + high * (0.42 - n * 0.075), face - 0.12, 0.06, 0.26, 'lime').rotation.x = lean
  k.cylinder(g, edge, y - high * 0.36, face - 0.12, 0.24, 0.26, 'nasCase').rotation.x = lean
  k.cylinder(g, edge, y - high * 0.36, face + 0.01, 0.06, 0.03, 'dialBlue').rotation.x = lean
}

// NETGEAR Orbi 970: a slim white tower with an oval waist and a flat top.
export function meshRouter(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  put(
    k,
    g,
    loft(
      k,
      `orbi:${w}:${d}:${h}`,
      [
        { y: 0, w: w * 0.8, d: d * 0.8, p: 2.5 },
        { y: 0.2, w: w * 0.9, d: d * 0.9, p: 2.5 },
        { y: h * 0.05, w: w * 0.93, d: d * 0.93, p: 2.5 },
        { y: h * 0.4, w: w * 0.95, d: d * 0.95, p: 2.5 },
        { y: h * 0.97, w, d, p: 2.5 },
        { y: h * 0.993, w: w * 0.985, d: d * 0.985, p: 2.5 },
        { y: h, w: w * 0.94, d: d * 0.94, p: 2.5 },
        { y: h * 0.985, w: w * 0.86, d: d * 0.86, p: 2.5 },
        { y: h * 0.98, w: 0.1, d: 0.1 },
      ],
      44,
    ),
    'white',
  )
  k.box(g, 0, h * 0.075, d * 0.467, w * 0.16, 0.12, 0.05, 'lime')
}

// Black computer desk: a row of three drawers under the top, then open cubbies with two
// drawers on the left, open shelves in the middle and a door on the right.
export function computerDesk(k: Kit, g: T.Object3D, { w, d, h, finish }: Item) {
  const front = d / 2 - 0.9,
    under = h - 1.7,
    floor = 4.2
  const panel: Step[] = [
    [0, -0.5],
    [0, -0.12],
    [0.12, 0],
    [1, 0],
    [1.25, -0.22],
    [1.7, -0.22],
    [2.1, -0.05],
  ]
  k.box(g, 0, h - 0.5, 0, w, 1, d, finish, 0.3)
  k.box(g, 0, h - 1.35, 0, w - 1.2, 0.7, d - 1.2, finish, 0.2)
  const [a, b] = [-w / 2 + w * 0.315, w / 2 - w * 0.315]
  const upright = (x: number) => k.box(g, x, (under + 2.4) / 2, -0.7, 0.8, under - 2.4, d - 2.4, finish)
  for (const x of [-w / 2 + 1.1, a, b, w / 2 - 1.1]) {
    upright(x)
    for (const z of [front - 1.2, -front + 1.4])
      put(
        k,
        g,
        loft(
          k,
          `desk-foot:${x}:${z}`,
          [
            { y: 0, w: 1.5, d: 1.5, x, z },
            { y: 0.6, w: 2.2, d: 2.2, x, z },
            { y: 1.7, w: 2.3, d: 2.3, x, z },
            { y: 2.6, w: 1.5, d: 1.5, x, z },
          ],
          14,
        ),
        finish,
      )
  }
  k.box(g, 0, (under + 2.4) / 2, -d / 2 + 0.9, w - 2.4, under - 2.4, 0.4, finish)
  k.box(g, 0, floor - 0.9, -0.3, w - 2, 1.6, d - 1.6, finish, 0.1)
  const face = (from: number, to: number, y0: number, y1: number, at?: number) => {
    const [x, y] = [(from + to) / 2, (y0 + y1) / 2]
    k.add(g, molded(k, to - from - 0.5, y1 - y0 - 0.35, panel), finish, x, y, front + 0.35)
    k.box(g, x, y, front - 0.5, to - from - 0.6, y1 - y0 - 0.4, 0.7, finish)
    knob(k, g, at ?? x, at === undefined ? y : y1 - (y1 - y0) * 0.42, front + 0.3, 0.62)
  }
  const edges = [-w / 2 + 1.4, a, b, w / 2 - 1.4],
    row = under - 5.4
  for (let n = 1; n < 4; n++) face(edges[n - 1], edges[n], row, under - 0.1)
  k.box(g, 0, row - 0.4, -0.5, w - 2.4, 0.8, d - 2.6, finish)
  // Left: a cubby over two drawers. Middle: one shelf. Right: a door.
  const deck = floor + (row - floor) * 0.52
  k.box(g, (edges[0] + a) / 2, deck, -0.5, a - edges[0], 0.8, d - 2.8, finish)
  face(edges[0], a, floor, (floor + deck) / 2)
  face(edges[0], a, (floor + deck) / 2, deck)
  k.box(g, (a + b) / 2, deck + 0.8, -0.5, b - a - 0.8, 0.8, d - 2.8, finish)
  face(b, edges[3], floor, row - 0.7, b + 1.9)
  // Paper, games and discs on the shelves.
  k.box(g, a + 8, deck + 2.4, 2, 9, 2.2, 11, 'ivory', 0.1)
  k.box(g, a + 8, deck + 2.6, 7.6, 9.05, 1.2, 0.1, 'cherry')
  for (const [n, tone] of (['navy', 'slate', 'graphite', 'mist', 'black'] as const).entries())
    k.box(g, a + 4.4, floor + 0.7 + n * 1.35, 3.6, 7.4, 1.2, 5.6, tone, 0.05)
  k.box(g, b - 7, floor + 1.6, 1, 9.4, 3, 9.4, 'navy', 0.1)
  // Keyboard with a lit wrist rest, mouse on its pad, and a microphone on its stand.
  k.box(g, 0, h + 0.1, 4.2, 33, 0.18, 13.4, 'graphite', 0.05)
  k.box(g, -3, h + 0.62, 3.4, 17.6, 0.9, 5.8, 'black', 0.2)
  for (let n = 0; n < 5; n++) k.box(g, -3, h + 1.16, 1.2 + n * 1.06, 17, 0.34, 0.86, 'night', 0.1)
  k.box(g, -3, h + 0.5, 8, 17.8, 0.7, 3.2, 'black', 0.25)
  k.box(g, -3, h + 0.42, 9.68, 17.4, 0.16, 0.12, 'violet')
  k.box(g, 11.6, h + 0.86, 4.4, 2.6, 1.4, 4.7, 'black', 0.6)
  const mic = new T.Group()
  mic.position.set(w * 0.125, h, -d * 0.1)
  g.add(mic)
  k.cylinder(mic, 0, 0.35, 0, 2.4, 0.7, 'black')
  for (const x of [-1, 1]) k.box(mic, x * 1.75, 3.4, 0, 0.35, 5.6, 1, 'black', 0.1)
  put(
    k,
    mic,
    loft(
      k,
      'desk-mic',
      [
        { y: 2.4, w: 2.2, d: 2.2 },
        { y: 2.6, w: 2.6, d: 2.6 },
        { y: 6.9, w: 2.6, d: 2.6 },
        { y: 7, w: 2.75, d: 2.75 },
        { y: 8.8, w: 2.6, d: 2.6 },
        { y: 9.8, w: 1.7, d: 1.7 },
        { y: 10.05, w: 0.1, d: 0.1 },
      ],
      20,
    ),
    'graphite',
  )
  k.cylinder(mic, 0, 5.4, 1.32, 0.14, 0.05, 'rose').rotation.x = lean
}

// Older black PC tower: a lid that turns down over the front, and two optical drives.
export function pcTower(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  const face = d / 2 - 0.5
  k.box(g, 0, (h - 1.2) / 2 + 0.6, -0.4, w - 0.3, h - 1.8, d - 1, 'black', 0.2)
  for (const x of [-1, 1])
    for (const z of [-1, 1]) k.cylinder(g, x * (w / 2 - 1.2), 0.35, z * (d / 2 - 2.2), 0.6, 0.7, 'black')
  k.box(g, 0, h - 0.75, -0.2, w, 1.5, d - 0.6, 'black', 0.55)
  k.box(g, 0, h - 1.7, face, w - 0.1, 1.2, 0.7, 'black', 0.3)
  k.box(g, 0, h * 0.44, face + 0.05, w - 0.9, h * 0.83, 0.3, 'graphite', 0.1)
  for (const y of [h * 0.77, h * 0.77 - 1.75]) {
    k.box(g, 0, y, face + 0.24, w - 1.7, 1.55, 0.16, 'metal', 0.06)
    k.box(g, 0, y - 0.2, face + 0.33, w - 2.1, 0.5, 0.06, 'platinum', 0.03)
    k.box(g, w * 0.29, y + 0.4, face + 0.34, 0.7, 0.24, 0.06, 'platinum')
  }
  for (const x of [-1.5, -0.6]) k.box(g, x, h - 2.75, face + 0.24, 0.55, 0.24, 0.05, 'black')
  k.cylinder(g, 1.2, h - 2.75, face + 0.22, 0.3, 0.1, 'platinum').rotation.x = lean
  for (let n = 0; n < 9; n++) k.box(g, -w / 2 + 0.12, 3 + n * 0.8, d * 0.12, 0.06, 0.4, d * 0.42, 'graphite')
}

// APC Back-UPS Pro: a narrow black case with its display near the top.
export function batteryBackup(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  k.box(g, 0, h / 2 + 0.2, -0.3, w, h - 0.4, d - 0.6, 'black', 0.35)
  k.box(g, 0, h / 2 + 0.2, d / 2 - 0.5, w - 0.35, h - 0.9, 0.7, 'graphite', 0.3)
  k.box(g, 0, h * 0.8, d / 2 - 0.13, w * 0.66, h * 0.15, 0.06, 'screen', 0.03)
  k.cylinder(g, 0, h * 0.62, d / 2 - 0.13, 0.32, 0.08, 'black').rotation.x = lean
  k.cylinder(g, w * 0.16, h * 0.44, d / 2 - 0.13, 0.12, 0.06, 'lime').rotation.x = lean
  k.box(g, 0, h * 0.12, d / 2 - 0.13, w * 0.4, 0.5, 0.05, 'mist')
}

// Square-legged table with a molded top over plain boards that end in a bead. The legs turn into round feet, and there is
// no handle or shelf.
export function printerTable(k: Kit, g: T.Object3D, { w, d, h, finish }: Item) {
  k.box(g, 0, h - 0.45, 0, w, 0.9, d, finish, 0.28)
  k.box(g, 0, h - 1.2, 0, w - 0.9, 0.6, d - 0.9, finish, 0.15)
  const [x, z] = [w / 2 - 1.6, d / 2 - 1.6],
    skirt = 4.6
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      k.box(g, a * x, (h - 1.5 + 5) / 2, b * z, 2, h - 6.5, 2, finish, 0.12)
      k.cylinder(g, a * x, 2.6, b * z, 1.05, 5.2, finish, 0.8)
    }
  const hem = h - 1.5 - skirt + 0.25
  for (const b of [-1, 1]) {
    k.box(g, 0, h - 1.5 - skirt / 2, b * (z + 0.3), x * 2 - 2, skirt, 0.8, finish)
    k.box(g, 0, hem, b * (z + 0.45), x * 2 - 2, 0.5, 0.9, finish, 0.2)
  }
  for (const a of [-1, 1]) {
    k.box(g, a * (x + 0.3), h - 1.5 - skirt / 2, 0, 0.8, skirt, z * 2 - 2, finish)
    k.box(g, a * (x + 0.45), hem, 0, 0.9, 0.5, z * 2 - 2, finish, 0.2)
  }
}

// Nest Protect on a ceiling: a rounded square standing off its plate, small holes over the whole face in the pattern of a sunflower, and a broad round button. Its top is at the ceiling.
export function nestAlarm(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  // Listed upward, so its faces look out.
  const shell = loft(
    k,
    `nest:${w}:${d}:${h}`,
    [
      { y: 0, w: 0.1, d: 0.1 },
      { y: 0, w: w * 0.9, d: d * 0.9, p: 5 },
      { y: h * 0.04, w: w * 0.945, d: d * 0.945, p: 5 },
      { y: h * 0.14, w: w * 0.98, d: d * 0.98, p: 5 },
      { y: h * 0.3, w, d, p: 5 },
      { y: h * 0.8, w: w * 0.985, d: d * 0.985, p: 5 },
      { y: h * 0.93, w: w * 0.95, d: d * 0.95, p: 5 },
      { y: h * 0.93, w: w * 0.84, d: d * 0.84, p: 5 },
      { y: h, w: w * 0.84, d: d * 0.84, p: 5 },
      { y: h, w: 0.1, d: 0.1 },
    ],
    52,
  )
  put(k, g, shell, 'white')
  const sheet = k.geometry('nest-face', () => {
    const outline = Array.from({ length: 60 }, (_, n) => {
      const a = (n / 60) * Math.PI * 2,
        [x, y] = [Math.cos(a), Math.sin(a)]
      const r = 0.455 * (Math.abs(x) ** 5 + Math.abs(y) ** 5) ** (-1 / 5)
      return new T.Vector2(x * r, y * r)
    })
    const face = new T.ShapeGeometry(new T.Shape(outline))
    const { uv } = face.attributes
    for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) + 0.5, uv.getY(n) + 0.5)
    return face
  })
  const face = k.add(g, sheet, k.pierced('sunflower'), 0, -0.012, 0)
  face.scale.set(w, d, 1)
  face.rotation.x = Math.PI / 2
  k.cylinder(g, 0, -0.01, 0, w * 0.205, 0.03, 'slate')
  k.cylinder(g, 0, -0.015, 0, w * 0.194, 0.07, 'white', 0.96)
}

// Razer Nommo V2: a barrel on a short neck and a round foot, all matte black. One smooth skin runs from the bullet in
// the middle of the driver over the cone, its surround and the broad flat rim, and back around the barrel.
export function barrelSpeaker(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  const R = w / 2,
    rise = h - R
  k.add(
    g,
    loft(
      k,
      `nommo-foot:${w}`,
      [
        { y: 0, w: 0.1, d: 0.1 },
        { y: 0, w: w * 0.93, d: w * 0.93 },
        { y: h * 0.03, w: w * 0.95, d: w * 0.95 },
        { y: h * 0.075, w: w * 0.93, d: w * 0.93 },
        { y: h * 0.1, w: w * 0.8, d: w * 0.8 },
        { y: h * 0.12, w: w * 0.3, d: w * 0.3 },
      ],
      44,
    ),
    'jet',
    0,
    0,
    0,
  )
  k.cylinder(g, 0, (h * 0.11 + rise - R * 0.9) / 2, 0, w * 0.12, rise - R * 0.9 - h * 0.11, 'jet')
  const front = d * 0.46
  const barrel = k.geometry(`nommo:${w}:${d}`, () => {
    const skin: [number, number][] = [
      [0, front - 0.2 * R],
      [0.05, front - 0.21 * R],
      [0.095, front - 0.27 * R],
      [0.12, front - 0.38 * R],
      [0.125, front - 0.5 * R],
      [0.28, front - 0.36 * R],
      [0.46, front - 0.15 * R],
      [0.485, front - 0.13 * R],
      [0.51, front - 0.085 * R],
      [0.535, front - 0.08 * R],
      [0.55, front - 0.13 * R],
      [0.58, front - 0.13 * R],
      [0.6, front - 0.045 * R],
      [0.7, front - 0.03 * R],
      [0.95, front],
      [0.99, front - 0.02 * R],
      [1, front - 0.07 * R],
      [0.985, 0],
      [0.96, -d * 0.24],
      [0.86, -d * 0.37],
      [0.68, -d * 0.44],
      [0.4, -d * 0.475],
      [0, -d * 0.48],
    ]
    return new T.LatheGeometry(
      skin.map(([r, z]) => new T.Vector2(r * R, z)).reverse(),
      k.tabletWalk ? 30 : 48,
    ).rotateX(Math.PI / 2)
  })
  k.add(g, barrel, 'jet', 0, rise, 0).rotation.x = -0.12
}

// Plug-in carbon monoxide alarm: a low white bar with slots in its flat top and a rounded front.
export function coAlarm(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  k.box(g, 0, h / 2, 0, w, h, d, 'white', Math.min(0.55, h * 0.24))
  for (let n = 0; n < 9; n++) k.box(g, (n - 4) * w * 0.085, h + 0.003, 0.05, 0.12, 0.02, d * 0.5, 'graphite')
  for (let n = 0; n < 4; n++)
    k.box(g, -w * 0.18, h * (0.36 + n * 0.1), d / 2 + 0.003, w * 0.34, 0.07, 0.02, 'slate')
  k.cylinder(g, w * 0.24, h * 0.52, d / 2 + 0.01, h * 0.15, 0.06, 'mist').rotation.x = lean
  k.cylinder(g, w * 0.4, h * 0.72, d / 2 - 0.02, 0.07, 0.06, 'lime').rotation.x = lean
}

// White cube shelf with books and boxes in it.
export function cubeShelf(k: Kit, g: T.Object3D, { id, w, d, h }: Item) {
  const board = 1.3,
    across = Math.max(1, Math.round(w / 14)),
    up = Math.max(1, Math.round(h / 14))
  for (const x of [-1, 1]) k.box(g, x * (w / 2 - board / 2), h / 2, 0, board, h, d, 'trim', 0.06)
  for (const y of [board / 2, h - board / 2]) k.box(g, 0, y, 0, w - board * 2, board, d, 'trim', 0.06)
  k.box(g, 0, h / 2, -d / 2 + 0.2, w - board * 2, h - board * 2, 0.3, 'trim')
  const cw = (w - board * 2 - 0.7 * (across - 1)) / across,
    ch = (h - board * 2 - 0.7 * (up - 1)) / up
  const random = seeded(id.length * 31 + Math.round(w))
  const spines: Tone[] = ['mist', 'plum', 'navy', 'mist', 'slate', 'ivory', 'rust', 'teal', 'graphite']
  for (let c = 0; c < across; c++) {
    const left = -w / 2 + board + c * (cw + 0.7)
    if (c) k.box(g, left - 0.35, h / 2, 0, 0.7, h - board * 2, d - 0.3, 'trim')
    for (let r = 0; r < up; r++) {
      const foot = board + r * (ch + 0.7)
      if (r) k.box(g, left + cw / 2, foot - 0.35, 0, cw, 0.7, d - 0.3, 'trim')
      if ((r + c) % 4 === 3) {
        k.box(g, left + cw / 2, foot + ch * 0.3, 0, cw * 0.86, ch * 0.6, d * 0.8, 'mist', 0.3)
        continue
      }
      let x = left + 0.3
      while (x < left + cw - 1.2) {
        const thick = 0.5 + random() * 1.3,
          tall = ch * (0.66 + random() * 0.26)
        if (x + thick > left + cw - 0.2) break
        k.box(
          g,
          x + thick / 2,
          foot + tall / 2,
          d * 0.06,
          thick - 0.05,
          tall,
          d * 0.7,
          spines[Math.floor(random() * spines.length)],
          0.03,
        )
        x += thick
      }
    }
  }
}

// Black cylinder on a cord, hung from a hook in the ceiling and led off to the side.
export function growLight(k: Kit, g: T.Object3D, i: Item, room: Room) {
  const roof = ceilingHeight(room, room.z + i.z) - room.y - i.y
  k.cylinder(g, 0, i.h / 2, 0, i.w / 2, i.h, 'black')
  k.cylinder(g, 0, 0.05, 0, i.w * 0.4, 0.16, 'daylight')
  k.box(g, 0, (i.h + roof) / 2, 0, 0.2, roof - i.h, 0.2, 'black')
  k.cylinder(g, 0, roof - 0.3, 0, 0.5, 0.6, 'steel')
  const swag = k.geometry(`swag:${i.id}`, () => {
    const line = new T.CatmullRomCurve3(
      [
        [0, roof - 0.5, 0],
        [-6, roof - 3.4, 1],
        [-13, roof - 4.6, 2],
        [-20, roof - 3, 3],
      ].map(([x, y, z]) => new T.Vector3(x, y, z)),
    )
    return new T.TubeGeometry(line, 18, 0.1, 5)
  })
  put(k, g, swag, 'black')
}

// Thin black pole on a round foot, with a spot head bent over the plants.
export function poleLamp(k: Kit, g: T.Object3D, { w, h }: Item) {
  k.cylinder(g, 0, 0.4, 0, w / 2, 0.8, 'black')
  k.cylinder(g, 0, h / 2 - 1.5, 0, 0.36, h - 3, 'black')
  const head = new T.Group()
  head.position.set(-1.6, h - 3.4, 0)
  head.rotation.z = 0.95
  g.add(head)
  k.cylinder(head, 0, 0, 0, 1.55, 7, 'black')
  k.cylinder(head, 0, -3.5, 0, 1.3, 0.2, 'graphite')
}

// Rectangular waste bin with a liner folded over its rim.
export function wasteBin(k: Kit, g: T.Object3D, { w, d, h, finish }: Item) {
  const shell = loft(
    k,
    `waste:${w}:${d}:${h}`,
    [
      { y: 0, w: w * 0.8, d: d * 0.8, p: 6 },
      { y: 0.3, w: w * 0.83, d: d * 0.83, p: 6 },
      { y: h - 0.3, w: w * 0.99, d: d * 0.99, p: 6 },
      { y: h, w, d, p: 6 },
      { y: h - 0.2, w: w * 0.94, d: d * 0.94, p: 6 },
      { y: h * 0.4, w: w * 0.84, d: d * 0.84, p: 6 },
      { y: h * 0.4, w: 0.1, d: 0.1 },
    ],
    36,
  )
  put(k, g, shell, finish)
  const liner = loft(
    k,
    `liner:${w}:${d}:${h}`,
    [
      { y: h - 2, w: w * 1.03, d: d * 1.02, p: 5 },
      { y: h - 0.4, w: w * 1.05, d: d * 1.04, p: 5 },
      { y: h + 0.7, w: w * 1.01, d: d * 1.01, p: 5 },
      { y: h + 0.3, w: w * 0.9, d: d * 0.92, p: 5 },
      { y: h - 4, w: w * 0.7, d: d * 0.72, p: 3 },
      { y: h - 5, w: 0.1, d: 0.1 },
    ],
    36,
  )
  put(k, g, liner, 'white')
}

// QSC K10.2: a molded cabinet that narrows toward the back, behind a bowed steel grille. The handle is in its top.
export function paSpeaker(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  const f = d / 2,
    tall = h - 0.4
  // Drawn from above, with the front at the bottom of the page.
  const upright = (shape: T.Shape, depth: number, foot: number, bevel = 0) =>
    new T.ExtrudeGeometry(shape, {
      depth: depth - bevel * 2,
      bevelEnabled: bevel > 0,
      bevelSize: bevel * 0.6,
      bevelThickness: bevel,
      bevelSegments: 3,
      curveSegments: 12,
    })
      .rotateX(-lean)
      .translate(0, foot + bevel, 0)
  const cabinet = k.geometry(`pa:${w}:${d}:${h}`, () => {
    const s = new T.Shape()
    s.moveTo(-w / 2 + 0.8, -f + 0.75)
    s.quadraticCurveTo(0, -f + 0.05, w / 2 - 0.8, -f + 0.75)
    s.lineTo(w / 2 - 0.3, -f + 1.5)
    s.lineTo(w / 2 - 0.3, -f + d * 0.4)
    s.lineTo(w * 0.29, f - 0.4)
    s.lineTo(-w * 0.29, f - 0.4)
    s.lineTo(-w / 2 + 0.3, -f + d * 0.4)
    s.lineTo(-w / 2 + 0.3, -f + 1.5)
    s.closePath()
    return upright(s, tall, 0, 0.5)
  })
  put(k, g, cabinet, 'black')
  const grille = k.geometry(`pa-grille:${w}:${d}:${h}`, () => {
    const half = w / 2 - 0.85,
      s = new T.Shape()
    s.moveTo(-half, -f + 0.55)
    s.quadraticCurveTo(0, -f - 0.25, half, -f + 0.55)
    s.lineTo(half, -f + 1)
    s.lineTo(-half, -f + 1)
    s.closePath()
    return upright(s, tall - 2.2, 1.1)
  })
  put(k, g, grille, k.mat('grille', true))
  k.box(g, 0, 2.7, f - 0.02, 2.3, 0.6, 0.14, 'steel', 0.05)
  k.box(g, 0, h - 0.45, -d * 0.06, 6.6, 0.3, 2.8, 'metal', 0.1)
  k.box(g, 0, h - 0.2, -d * 0.06, 5.4, 0.4, 1.2, 'iron', 0.18)
  k.box(g, 0, h * 0.42, -f + 0.42, w * 0.46, h * 0.52, 0.3, 'graphite', 0.1)
  for (let n = 0; n < 7; n++) k.box(g, (n - 3) * w * 0.062, h * 0.8, -f + 0.5, 0.22, h * 0.2, 0.5, 'metal')
}

// Two tripod speaker stands, folded and strapped together. They lie along x.
export function speakerStands(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  const tube = (x: number, y: number, z: number, r: number, long: number, tone: Tone) =>
    (k.cylinder(g, x, y, z, r, long, tone).rotation.z = lean)
  for (const side of [-1, 1]) {
    const z = side * d * 0.24,
      y = h * 0.45
    tube(-w * 0.13, y, z, 0.85, w * 0.72, 'black')
    tube(w * 0.33, y, z, 0.68, w * 0.32, 'steel')
    for (const [a, b] of [
      [0.62, 0],
      [-0.4, 0.75],
      [-0.4, -0.75],
    ])
      k.box(g, w * 0.02, y + a * h * 0.52, z + b * 1.7, w * 0.62, 0.36, 0.85, a > 0 ? 'steel' : 'black', 0.12)
    for (const x of [-0.29, 0.17]) k.box(g, w * x, y, z, 2.6, h * 0.86, d * 0.42, 'black', 0.4)
    k.cylinder(g, w * 0.21, y + h * 0.3, z, 0.6, 1.5, 'black')
    for (const a of [-1, 1]) k.cylinder(g, -w * 0.47, y + a * 0.9, z, 0.62, 1.1, 'black').rotation.x = lean
  }
  k.box(g, -w * 0.05, h * 0.47, 0, 1.6, h * 0.98, d * 0.98, 'black', 0.3)
}

// A taped cardboard box.
export function carton(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  k.box(g, 0, h / 2, 0, w, h, d, 'kraft', 0.12)
  k.box(g, 0, h + 0.01, 0, w - 0.2, 0.03, 0.1, 'bark')
  k.box(g, 0, h + 0.03, 0, w + 0.03, 0.03, 2.2, 'natural')
  for (const x of [-1, 1]) k.box(g, x * (w / 2 + 0.02), h - 1.5, 0, 0.03, 3, 2.2, 'natural')
}

// A plastic storage tote with a colored snap-on lid.
export function tote(k: Kit, g: T.Object3D, { w, d, h, finish }: Item) {
  const body = loft(
    k,
    `tote:${w}:${d}:${h}`,
    [
      { y: 0, w: w * 0.8, d: d * 0.78, p: 7 },
      { y: 0.4, w: w * 0.84, d: d * 0.82, p: 7 },
      { y: h - 2, w: w * 0.95, d: d * 0.94, p: 7 },
      { y: h - 1.9, w: w * 0.6, d: d * 0.6, p: 7 },
    ],
    36,
  )
  put(k, g, body, 'black')
  k.box(g, 0, h - 1.6, 0, w, 1.5, d, finish, 0.5)
  k.box(g, 0, h - 0.6, 0, w * 0.86, 1, d * 0.82, finish, 0.4)
  for (const x of [-1, 1]) k.box(g, x * (w / 2 - 0.2), h - 3, 0, 1, 3.4, d * 0.3, finish, 0.3)
}

// Bare framing on an unfinished garage wall: sheathing behind, studs 16 in apart, plates and one row of blocks.
export function studWall(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  k.box(g, 0, h / 2, -d / 2 + 0.1, w, h, 0.2, 'wrap')
  for (const y of [0.75, h - 0.75]) k.box(g, 0, y, 0, w, 1.5, d, 'studs')
  const bays = Math.max(1, Math.round(w / 16)),
    gap = (w - 1.5) / bays
  for (let n = 0; n <= bays; n++) {
    const x = n * gap - w / 2 + 0.75
    k.box(g, x, h / 2, 0, 1.5, h - 3, d, 'studs')
    if (n < bays) k.box(g, x + gap / 2, h * 0.5 + (n % 2 ? 1 : -1), 0, gap - 1.5, 1.5, d - 0.1, 'studs')
  }
}
