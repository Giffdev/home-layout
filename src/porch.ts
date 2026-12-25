// The front steps: a boarded landing across the entry, a narrower flight with two boards to a tread,
// and white rails over square pickets. Laid out in the flight's own coordinates, climbing toward +z.
import * as T from 'three'
import { gather, swept, tube, type V3 } from './forms.ts'
import { center, treads } from './geometry.ts'
import type { Rect, Stair } from './model.ts'
import type { Kit } from './surfaces.ts'

const lean = Math.PI / 2
const post = 3.5

// Boards of slightly different color, with open joints between them.
function boards(
  k: Kit,
  g: T.Object3D,
  x: number,
  y: number,
  from: number,
  to: number,
  w: number,
  count: number,
) {
  const pitch = (to - from) / count
  for (let n = 0; n < count; n++)
    k.box(
      g,
      x,
      y - 0.75,
      from + pitch * (n + 0.5),
      w,
      1.5,
      pitch - 0.16,
      k.tint('stain', [0.86, 0.95, 0.9, 1, 0.83][(n * 3 + count) % 5]),
      0.12,
    )
}

function newel(k: Kit, g: T.Object3D, x: number, z: number, from: number, to: number) {
  k.box(g, x, (from + to) / 2, z, post, to - from, post, 'siding', 0.08)
  k.box(g, x, to + 0.45, z, 5, 0.9, 5, 'trim', 0.1)
  const cap = k.geometry('newel-cap', () => new T.CylinderGeometry(1.7, 3.45, 0.9, 4).rotateY(Math.PI / 4))
  k.add(g, cap, 'trim', x, to + 1.35, z)
}

// A flat rail over one on edge, between two points on its center line. `ends` moves the two ends of each piece
// further out, or in where another rail passes in front of them.
type Ends = { cap: [number, number]; web: [number, number] }
function rail(k: Kit, g: T.Object3D, a: V3, b: V3, ends: Ends = { cap: [0, 0], web: [0, 0] }) {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const beam = new T.Group()
  beam.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
  beam.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ')
  g.add(beam)
  const long = Math.hypot(dx, dy, dz)
  const { cap, web } = ends
  k.box(beam, 0, -0.75, (cap[1] - cap[0]) / 2, 3.6, 1.5, long + cap[0] + cap[1], 'trim', 0.1)
  k.box(beam, 0, -3.25, (web[1] - web[0]) / 2, 1.7, 3.4, long + web[0] + web[1], 'trim', 0.06)
}

// `wall` is the front of the room that stands forward beside the door, where the rail on that side ends.
export function frontPorch(k: Kit, g: T.Object3D, s: Stair, height: number, pad: number, wall: number) {
  const { left, right, step: strip = 0 } = s.porch!
  const rise = height / s.count,
    step = s.run / treads(s)
  const foot = -(s.run + pad) / 2,
    // The last riser, and the front edge of the wide part of the landing behind it.
    edge = foot + s.run,
    lip = edge + strip,
    back = edge + pad
  const half = s.w / 2
  const start = -half - left,
    end = half + right,
    wide = end - start,
    mid = (start + end) / 2
  const slope = rise / step
  // How high the line along the front edges of the treads is.
  const nose = (z: number) => Math.min(height, rise + (z - foot) * slope)

  boards(k, g, mid, height, lip - (strip ? 0 : 0.9), back, wide, Math.round((back - lip) / 5.6))
  if (strip) boards(k, g, 0, height, edge - 0.9, lip, s.w, 2)
  for (let n = 1; n < s.count; n++) {
    const z = foot + step * (n - 1)
    boards(k, g, 0, rise * n, z - 0.9, z + step + 0.1, s.w, 2)
  }
  for (let n = 0; n < s.count; n++)
    k.box(g, 0, rise * (n + 0.5) - 0.7, foot + step * n + 0.4, s.w, rise - 1.4, 0.8, k.tint('stain', 0.7))

  // Framing: a skirt up each side of the flight, and rims around the landing on posts.
  const skirt = k.geometry(`skirt:${s.id}`, () => {
    const shape = new T.Shape()
    shape.moveTo(foot + 1, 0)
    shape.lineTo(foot + 1, rise + 2.4)
    shape.lineTo(edge, height + 2.4)
    if (strip) shape.lineTo(lip, height + 2.4)
    shape.lineTo(lip, height - 11)
    shape.lineTo(edge, height - 11)
    shape.lineTo(foot + 11, 0)
    return new T.ExtrudeGeometry(shape, { depth: 1.2, bevelEnabled: false }).rotateY(-lean)
  })
  for (const side of [-1, 1]) {
    k.add(g, skirt, 'siding', side * (half + 0.6) + 0.6, 0, 0)
    k.box(
      g,
      side * (half + 0.55),
      rise + ((edge - foot) * slope) / 2 + 2.6,
      (foot + edge) / 2,
      1,
      0.5,
      Math.hypot(s.run, s.run * slope),
      'trim',
    ).rotation.x = -Math.atan(slope)
  }
  k.box(g, mid, height - 6.2, lip + 0.6, wide, 9.2, 1.5, 'siding')
  k.box(g, end - 0.75, height - 6.2, (lip + wall) / 2, 1.5, 9.2, wall - lip, 'siding')
  // The posts carry on down past the foot of the steps, because the ground is uneven.
  for (const x of [-half - post / 2, half + post / 2, end - 2.6])
    k.box(g, x, (height - 22) / 2, lip + 3.2, post, height + 2, post, 'siding')

  // Posts stand just in front of the landing and beside the lowest tread.
  const top = lip - post / 2,
    low = foot + post / 2,
    hold = 35.5
  const pickets: [V3, V3?][] = []
  const picket = (x: number, z: number, from: number, to: number) =>
    pickets.push([
      [x, (from + to) / 2, z],
      [1.45, to - from, 1.45],
    ])
  // Even gaps between the balusters.
  const along = (from: number, to: number) => {
    const count = Math.max(1, Math.round((to - from) / 4.9) - 1)
    return Array.from({ length: count }, (_, n) => from + ((to - from) * (n + 1)) / (count + 1))
  }
  // One straight rail from post to post, so it climbs a little less steeply than the treads.
  const [z0, z1] = [low + post / 2, top - post / 2]
  const [y0, y1] = [nose(low) + hold, (strip ? height : nose(top)) + hold]
  for (const side of [-1, 1]) {
    const x = side * (half + post / 2)
    newel(k, g, x, top, height - 10.5, height + hold + 1)
    newel(k, g, x, low, 0, nose(low) + hold + 1)
    rail(k, g, [x, y0, z0], [x, y1, z1])
    for (const z of along(z0, z1))
      picket(x + side * 0.3, z, nose(z) - 11, y0 + ((y1 - y0) * (z - z0)) / (z1 - z0) - 2.6)
    const outer = side < 0 ? start : end - 1.8
    // At the open corner it runs on to the outside, and the rail along the side ends against its back.
    const ends: Ends | undefined = side > 0 ? { cap: [0, 1.8], web: [0, 0.85] } : undefined
    rail(k, g, [x + (side * post) / 2, height + hold, top], [outer, height + hold, top], ends)
    const [a, b] = side < 0 ? [outer, x - post / 2] : [x + post / 2, outer]
    for (const at of along(a, b)) picket(at, top - 0.2, height - 10.5, height + hold - 1)
  }
  const rim = end - 1.8
  rail(k, g, [rim, height + hold, top], [rim, height + hold, wall], { cap: [-1.8, 0], web: [-0.85, 0] })
  for (const z of [top, ...along(top, wall)]) picket(rim + 1.4, z, height - 10.5, height + hold - 1)
  k.add(
    g,
    gather(k, `pickets:${s.id}`, () => new T.BoxGeometry(), pickets),
    'siding',
    0,
    0,
    0,
  )
}

// Six-sided carriage light in aged brass, from the front door video: glass that swells under a rolled brim and closes in a
// small faceted foot, a hollow roof with a hoop on it, and a strap that reaches over the top from a long plate. The wall is
// at z = 0 and the light hangs toward -z. `y` is the middle of the plate, and `size` the radius of the brim.
const brim = 5.1
export function lantern(k: Kit, g: T.Object3D, x: number, y: number, z: number, size = brim) {
  const light = new T.Group(),
    scale = size / brim
  light.scale.setScalar(scale)
  light.position.set(x, y - 2 * scale, z)
  g.add(light)
  const metal = k.tint('bronze', 1.9)
  const out = -6.6
  // Rows of six corners, listed upward, as flat faces between them.
  const corner = (n: number, [h, r]: number[]): V3 => {
    const a = ((n + 0.5) * Math.PI) / 3
    return [r * Math.sin(a), h, r * Math.cos(a)]
  }
  const faces = (key: string, rows: [number, number][]) =>
    k.geometry(`lantern:${key}`, () => {
      const position: number[] = []
      for (let j = 1; j < rows.length; j++)
        for (let n = 0; n < 6; n++) {
          const [a, b] = [corner(n, rows[j - 1]), corner(n + 1, rows[j - 1])]
          const [c, e] = [corner(n, rows[j]), corner(n + 1, rows[j])]
          position.push(...a, ...b, ...c, ...b, ...e, ...c)
        }
      return bare(position)
    })
  const glass: [number, number][] = [
    [-8.2, 2.7],
    [-7.1, 3.1],
    [-5.4, 3.85],
    [-3.6, 4.35],
    [-1.8, 4.65],
    [0, 4.7],
  ]
  k.add(light, faces('glass', glass), 'glass', 0, 0, out)
  // Brass along every edge of the glass, seen from both sides.
  const bars = k.geometry('lantern-bars', () => {
    const position: number[] = []
    for (let n = 0; n < 6; n++)
      for (let j = 1; j < glass.length; j++) {
        const [a, b] = [glass[j - 1], glass[j]].map(([h, r]) =>
          [-0.2, 0.2].map((s) => {
            const [p, q] = [corner(n, [h, r + 0.06]), corner(n + 1, [h, r + 0.06])]
            const o = corner(n - 1, [h, r + 0.06])
            const side = s < 0 ? o : q
            const t = Math.abs(s) / r
            return p.map((v, i) => v + (side[i] - v) * t) as V3
          }),
        )
        const mid = [
          corner(n, [glass[j - 1][0], glass[j - 1][1] + 0.1]),
          corner(n, [glass[j][0], glass[j][1] + 0.1]),
        ]
        for (const [u, v] of [
          [
            [a[0], mid[0]],
            [b[0], mid[1]],
          ],
          [
            [mid[0], a[1]],
            [mid[1], b[1]],
          ],
        ]) {
          position.push(...u[0], ...u[1], ...v[0], ...u[1], ...v[1], ...v[0])
          position.push(...u[0], ...v[0], ...u[1], ...u[1], ...v[0], ...v[1])
        }
      }
    return bare(position)
  })
  k.add(light, bars, metal, 0, 0, out)
  for (const [key, rows] of [
    [
      'ring',
      [
        [-7.28, 3.1],
        [-7.2, 3.2],
        [-7, 3.24],
        [-6.92, 3.14],
      ],
    ],
    [
      'foot',
      [
        [-8.34, 0.01],
        [-8.34, 2.76],
        [-8.12, 2.82],
        [-8.06, 2.7],
      ],
    ],
    [
      'brim',
      [
        [0.05, 4.4],
        [-0.12, 4.72],
        [0.2, 5.03],
        [0.75, 5.1],
        [1.3, 4.97],
        [1.7, 4.7],
        [1.85, 4.4],
      ],
    ],
    [
      'roof',
      [
        [1.85, 4.45],
        [2.3, 3.92],
        [2.95, 3.42],
        [3.8, 2.98],
        [4.8, 2.65],
        [4.86, 0.01],
      ],
    ],
  ] as [string, [number, number][]][])
    k.add(light, faces(key, rows), metal, 0, 0, out)
  const round = k.geometry('lantern-ball', () => new T.SphereGeometry(1, 14, 10))
  k.add(light, round, metal, 0, 5.1, out).scale.setScalar(1.15)
  k.add(light, round, metal, 0, 7.45, out).scale.set(0.36, 0.55, 0.36)
  const hoop = k.geometry('lantern-hoop', () => new T.TorusGeometry(2.3, 0.17, 8, 24, Math.PI))
  k.add(light, hoop, metal, 0, 4.75, out)
  const strap = (key: string, points: [y: number, z: number, w: number][]) =>
    swept(
      k,
      `lantern-${key}`,
      points.map(([h, far, w]) => ({ at: [0, h, far], w, t: 0.22 })),
      [1, 0, 0],
    )
  k.add(
    light,
    strap('arm', [
      [3.4, -0.7, 0.9],
      [6, -1.7, 0.9],
      [8.1, -3.7, 0.85],
      [8.9, -6.3, 0.8],
      [8.3, -8.5, 0.75],
      [6.9, -9.4, 0.7],
      [5, -8.9, 0.7],
    ]),
    metal,
    0,
    0,
    0,
  )
  k.add(
    light,
    strap('tail', [
      [5.3, -8.9, 0.7],
      [6, -9.9, 0.5],
      [7.3, -10.5, 0.08],
    ]),
    metal,
    0,
    0,
    0,
  )
  const rod: V3[] = [
    [0, 5.3, -0.7],
    [0, 5.3, out + 2.2],
  ]
  k.add(light, tube(k, 'lantern-rod', rod, 0.2, 1, 8), metal, 0, 0, 0)
  const plate = k.geometry('lantern-plate', () => {
    const edge = new T.Shape()
    for (const [n, [a, b]] of [
      [1, 5.5],
      [1.65, 4.3],
      [1.65, -4.3],
      [1, -5.5],
      [-1, -5.5],
      [-1.65, -4.3],
      [-1.65, 4.3],
      [-1, 5.5],
    ].entries())
      if (n) edge.lineTo(a, b)
      else edge.moveTo(a, b)
    edge.closePath()
    return new T.ExtrudeGeometry(edge, {
      depth: 0.35,
      bevelSize: 0.45,
      bevelOffset: -0.45,
      bevelThickness: 0.4,
      bevelSegments: 1,
    }).rotateY(Math.PI)
  })
  k.add(light, plate, metal, 0, 2, 0)
  // An ordinary round bulb hangs upside down from a socket under the roof: a frosted globe on a plastic collar.
  const turned = (key: string, line: [r: number, y: number][]) =>
    k.geometry(`lantern-${key}`, () => {
      const curve = new T.SplineCurve(line.map(([r, h]) => new T.Vector2(r, h)))
      return new T.LatheGeometry(curve.getPoints(18), k.tabletWalk ? 20 : 32)
    })
  const globe = turned('globe', [
    [0, -2.88],
    [0.48, -2.79],
    [0.86, -2.57],
    [1.15, -2.22],
    [1.32, -1.78],
    [1.34, -1.36],
    [1.24, -0.88],
    [1.07, -0.42],
    [0.98, -0.15],
  ])
  const collar = turned('collar', [
    [0.96, -0.16],
    [0.8, 0.4],
    [0.67, 0.95],
    [0.6, 1.3],
  ])
  k.add(light, globe, 'porcelain', 0, 0, out)
  k.add(light, collar, k.tint('porcelain', 0.86), 0, 0, out)
  k.cylinder(light, 0, 2.2, out, 0.74, 2, 'smoke')
}

const bare = (position: number[]) => {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2))
  geo.computeVertexNormals()
  return geo
}

// Video doorbell on an angled white mount.
export function doorbell(k: Kit, g: T.Object3D, x: number, y: number, z: number) {
  const unit = new T.Group()
  unit.position.set(x, y, z)
  unit.rotation.y = 0.2
  g.add(unit)
  k.box(unit, 0, 0, -0.4, 2.3, 6.5, 0.8, 'trim', 0.1)
  k.box(unit, 0, 0, -1.2, 2.2, 6.4, 1, 'charcoal', 0.4)
  k.box(unit, 0, 1.6, -1.72, 1.9, 2.9, 0.1, 'screen', 0.04)
  const ring = k.geometry('bell-ring', () => new T.TorusGeometry(0.62, 0.05, 6, 24))
  k.add(unit, ring, 'white', 0, -1.4, -1.74)
}

// Tongue-and-groove cedar overhead, with its boards running along the house or out toward the street.
export function boardedCeiling(k: Kit, g: T.Object3D, b: Rect, y: number, along: 'x' | 'z') {
  const [wide, long] = along === 'x' ? [b.d, b.w] : [b.w, b.d]
  const count = Math.max(1, Math.round(wide / 4.6)),
    pitch = wide / count
  const c = center(b)
  for (let n = 0; n < count; n++) {
    const tone = k.tint('honey', [1, 0.9, 1.06, 0.95, 1.02][(n * 2) % 5])
    const at = (step: number) => (along === 'x' ? b.z : b.x) + pitch * step
    if (along === 'x') k.box(g, c.x, y + 0.5, at(n + 0.5), long, 1, pitch, tone)
    else k.box(g, at(n + 0.5), y + 0.5, c.z, pitch, 1, long, tone)
    if (!n) continue
    if (along === 'x') k.box(g, c.x, y - 0.01, at(n), long, 0.08, 0.26, 'espresso')
    else k.box(g, at(n), y - 0.01, c.z, 0.26, 0.08, long, 'espresso')
  }
}
