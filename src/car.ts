// A 2018 Toyota Camry, drawn as smooth skins between measured lines: published length, width, height, wheelbase and
// tire size, with the shapes in between read from photographs. Inches from the ground at its middle, nose toward +z.
import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { gather, type V3 } from './forms.ts'
import type { Item } from './model.ts'
import { color, type Kit } from './surfaces.ts'

export const camry = { w: 72.4, d: 192.7, h: 56.9 }
const axles = [57.9, -53.3],
  tire = 13.15,
  arch = 14.7

// A smooth curve through knots of [position, ...values] that never overshoots them.
function through(knots: number[][]) {
  const last = knots.length - 1
  const slopes = knots[0].slice(1).map((_, c) => {
    const steps = knots.slice(1).map((k, n) => (k[c + 1] - knots[n][c + 1]) / (k[0] - knots[n][0]))
    return knots.map((k, n) => {
      if (!n || n === last) return steps[n ? last - 1 : 0]
      const [a, b] = [steps[n - 1], steps[n]]
      if (a * b <= 0) return 0
      const [p, q] = [k[0] - knots[n - 1][0], knots[n + 1][0] - k[0]]
      return (3 * (p + q)) / ((2 * q + p) / a + (q + 2 * p) / b)
    })
  })
  return (at: number) => {
    let n = 0
    while (n < last - 1 && at > knots[n + 1][0]) n++
    const long = knots[n + 1][0] - knots[n][0],
      t = Math.min(1, Math.max(0, (at - knots[n][0]) / long))
    const [a, b] = [t * t * (3 - 2 * t), t * (1 - t)]
    return slopes.map(
      (m, c) =>
        knots[n][c + 1] * (1 - a) + knots[n + 1][c + 1] * a + long * b * (m[n] * (1 - t) - m[n + 1] * t),
    )
  }
}
const ease = (from: number, to: number, at: number) => {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

// Half of the car seen from above at its widest, from the middle of the nose round to the middle of the tail.
let run = 0
const plan = [
  [0, 96.35],
  [10, 96.05],
  [18, 94.9],
  [24.5, 92.4],
  [29.5, 88.2],
  [32.8, 82.3],
  [34.6, 75],
  [35.7, 66],
  [36.15, 57.9],
  [36.2, 45],
  [36, 30],
  [36.1, 0],
  [36.2, -25],
  [36.2, -53.3],
  [35.7, -68],
  [34.4, -79],
  [31.8, -87.4],
  [27, -92.6],
  [20, -95.2],
  [10, -96.15],
  [0, -96.35],
].map(([x, z], n, all) => {
  if (n) run += Math.hypot(x - all[n - 1][0], z - all[n - 1][1])
  return [run, x, z]
})
const outline = through(plan),
  half = run
const find = (from: number, to: number, before: (p: number[]) => boolean) => {
  for (let n = 0; n < 40; n++) {
    const mid = (from + to) / 2
    if (before(outline(mid))) from = mid
    else to = mid
  }
  return from
}
// Distance round the outline to a place along the side, or to a width across the nose or the tail.
const side = (z: number) => find(0, half, (p) => p[1] > z)
const nose = (x: number) => find(0, side(60), (p) => p[0] < x)
const tail = (x: number) => find(side(-60), half, (p) => p[0] > x)

const low = through([
  [0, 7.3],
  [side(80), 7.6],
  [side(40), 8.6],
  [side(-36), 8.8],
  [side(-80), 10],
  [half, 10.4],
])
// Where the flanks turn over into the hood, the windows and the trunk.
const high = through([
  [0, 30.2],
  [nose(18), 30.4],
  [nose(29.5), 31.6],
  [side(74), 33.5],
  [side(58), 35.5],
  [side(42), 36.9],
  [side(28), 37.5],
  [side(0), 37.9],
  [side(-30), 38.8],
  [side(-50), 40.3],
  [side(-66), 41.7],
  [side(-80), 42.3],
  [tail(27), 42.5],
  [half, 43],
])
// How far the skin tucks in from the outline between its lower edge and that turn.
const front = through([
  [0, 3.6],
  [0.1, 1.3],
  [0.28, 0.2],
  [0.46, 0],
  [0.64, 0.35],
  [0.77, 1.5],
  [0.86, 3.4],
  [0.94, 6.2],
  [1, 9.6],
])
const flank = through([
  [0, 2.7],
  [0.07, 0.9],
  [0.17, 0.4],
  [0.215, 0.6],
  [0.27, 1.55],
  [0.36, 1.75],
  [0.5, 1.05],
  [0.62, 0.3],
  [0.735, 0],
  [0.765, 0.12],
  [0.8, 0.95],
  [0.87, 1.35],
  [0.94, 2.2],
  [0.975, 3.1],
  [1, 4.4],
])
const rear = through([
  [0, 5],
  [0.1, 1.7],
  [0.22, 0.4],
  [0.35, 0],
  [0.495, 0.3],
  [0.525, 1.6],
  [0.7, 2.5],
  [0.82, 2.9],
  [0.93, 3.2],
  [1, 4.6],
])
type Skin = (a: number, b: number) => V3
// The flanks and both ends. Goes round the car in inches, negative on the right-hand side, and up in inches.
const body: Skin = (round, y) => {
  const s = Math.min(half, Math.abs(round)),
    hand = Math.sign(round) || 1
  const [x, z] = outline(s),
    [a, b] = [outline(Math.max(0, s - 0.4)), outline(Math.min(half, s + 0.4))]
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]],
    long = Math.hypot(dx, dz)
  const t = (y - low(s)[0]) / (high(s)[0] - low(s)[0])
  const ahead = 1 - ease(nose(24), side(64), s),
    behind = ease(side(-66), tail(27), s)
  const tuck = front(t)[0] * ahead + rear(t)[0] * behind + flank(t)[0] * (1 - ahead - behind)
  return [hand * Math.max(0, x + (dz / long) * tuck), y, z - (dx / long) * tuck]
}
const over = (points: number[][]) => through(points)
const pillarA = side(35),
  pillarC = side(-57)
// Back edge of the hood, and the front edge of the trunk lid under the rear window.
const cowl = over([
  [0, 0, 38.3, 52.2],
  [0.35, 16, 38.1, 50.6],
  [0.62, 25, 37.8, 46.8],
  [0.86, 30.2, 37.5, 40.4],
  [1, 31.55, 37.45, 35],
])
const sill = over([
  [0, 31.1, 41, -57],
  [0.3, 27.6, 42.5, -68.4],
  [0.6, 17, 43.4, -74],
  [1, 0, 43.8, -75.8],
])
const lid =
  (edge: typeof cowl, share: (s: number) => number, power: number): Skin =>
  (round, r) => {
    const s = Math.abs(round),
      hand = Math.sign(round) || 1
    const from = body(s, high(s)[0]),
      [x, y, z] = edge(share(s))
    const lift = 1 - (1 - r) ** power
    return [hand * (from[0] + (x - from[0]) * r), from[1] + (y - from[1]) * lift, from[2] + (z - from[2]) * r]
  }
const hood = lid(cowl, (s) => s / pillarA, 1.8)
const trunk = lid(sill, (s) => (s - pillarC) / (half - pillarC), 1.4)

// Everything above the flanks between the hood and the trunk: foot and head of each line from the middle of the
// windshield round to the middle of the rear window.
const cabin = over(
  [
    [0, 38, 47.4, 0, 54.3, 12.6],
    [15, 37.9, 45.9, 12.4, 54.1, 12],
    [24.5, 37.7, 42.4, 19.4, 53.6, 10.2],
    [29.7, 37.5, 37.6, 22.1, 53.1, 7.4],
    [31.6, 37.45, 32.6, 23, 53.3, 3.6],
    [31.7, 37.7, 14, 23.7, 54.7, -4],
    [31.75, 37.95, -6, 23.9, 55.1, -11.5],
    [31.8, 38.05, -10.5, 23.8, 55.1, -15.5],
    [31.7, 38.8, -30, 23.2, 54.4, -27],
    [31.4, 39.95, -46, 22.4, 53.5, -35.5],
    [31.1, 41, -57, 21.5, 52.7, -41],
    [27.6, 42.5, -68.4, 19.6, 52.2, -46.4],
    [17, 43.4, -74, 12.4, 53, -49],
    [0, 43.8, -75.8, 0, 53.4, -50],
  ].map((p, n) => [n, ...p]),
)
const windows: Skin = (u, v) => {
  const [x, y, z, a, b, c] = cabin(Math.abs(u)),
    hand = Math.sign(u) || 1
  // The glass bows out a little between its edges.
  const bow = 4 * v * (1 - v),
    flat = 1 - ease(2.2, 4, Math.abs(u)) + ease(10, 11.6, Math.abs(u))
  const out = bow * (1 - flat) * 0.9,
    up = bow * flat * 1.1
  return [hand * (x + (a - x) * v + out), y + (b - y) * v + up, z + (c - z) * v]
}
const ridge = through([
  [-50, 53.4],
  [-38, 55.3],
  [-26, 56.5],
  [-14, 56.9],
  [-4, 56.5],
  [6, 55.3],
  [12.6, 54.3],
])
const roof: Skin = (u, r) => {
  const [, , , x, y, z] = cabin(Math.abs(u)),
    hand = Math.sign(u) || 1
  const top = ridge(z)[0]
  return [hand * x * (1 - r), top - (top - y) * (1 - r) ** 2.3, z]
}

const steps = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, n) => from + ((to - from) * n) / count)
const both = (list: number[]) => [...list.map((v) => -v).reverse(), ...list.filter((v) => v > 0)]
function facing(skin: Skin, a: number, b: number) {
  // Looks both ways, because a skin stops at its own ends, and further off where its two halves run together.
  const between = (u: number, v: number) =>
    new T.Vector3(...skin(a + u, b + v)).sub(new T.Vector3(...skin(a - u, b - v)))
  const along = between(0.02, 0)
  if (along.length() < 0.01) along.copy(between(0.5, 0))
  return along.cross(between(0, 0.004)).normalize()
}
// A piece of a skin on a grid, standing a little off it when it lies on top of another.
function piece(skin: Skin, columns: number[], rows: (a: number) => number[], lift = 0) {
  const position: number[] = [],
    index: number[] = []
  const deep = rows(columns[0]).length
  for (const a of columns)
    for (const b of rows(a)) {
      const p = skin(a, b)
      if (lift) {
        const n = facing(skin, a, b)
        position.push(p[0] + n.x * lift, p[1] + n.y * lift, p[2] + n.z * lift)
      } else position.push(...p)
    }
  for (let j = 1; j < columns.length; j++)
    for (let n = 1; n < deep; n++) {
      const [a, b, c, d] = [(j - 1) * deep + n - 1, j * deep + n - 1, j * deep + n, (j - 1) * deep + n]
      index.push(a, b, c, a, c, d)
    }
  return finish(position, index)
}
function finish(position: number[], index: number[]) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setIndex(index)
  const whole = mergeVertices(geo, 0.004)
  whole.computeVertexNormals()
  whole.setAttribute(
    'uv',
    new T.Float32BufferAttribute(new Float32Array(whole.attributes.position.count * 2), 2),
  )
  return whole
}
// Several pieces sharing their edges, shaded as one surface.
const join = (parts: T.BufferGeometry[]) => {
  const all = mergeGeometries(parts.map((p) => p.deleteAttribute('normal')))!
  return finish([...all.attributes.position.array], [...all.index!.array])
}
// A narrow line drawn on a skin, for the gaps around doors and lids.
function line(skin: Skin, path: [number, number][], width: number, lift = 0.05) {
  const position: number[] = [],
    index: number[] = []
  const points = path.flatMap((p, n) => {
    const next = path[n + 1]
    return next
      ? steps(0, 1, 10)
          .slice(0, -1)
          .map((t): [number, number] => [p[0] + (next[0] - p[0]) * t, p[1] + (next[1] - p[1]) * t])
      : [p]
  })
  const spots = points.map(([a, b]) => new T.Vector3(...skin(a, b)))
  for (const [n, p] of spots.entries()) {
    const n1 = facing(skin, ...points[n])
    const way = spots[Math.min(n + 1, spots.length - 1)].clone().sub(spots[Math.max(0, n - 1)])
    const across = n1.clone().cross(way).normalize()
    for (const hand of [-1, 1])
      position.push(
        ...p
          .clone()
          .addScaledVector(n1, lift)
          .addScaledVector(across, (hand * width) / 2)
          .toArray(),
      )
    if (n) index.push(n * 2 - 2, n * 2, n * 2 - 1, n * 2 - 1, n * 2, n * 2 + 1)
  }
  return finish(position, index)
}

function paint(k: Kit, tone: Item['finish']) {
  const key = `car-paint-${tone}`
  if (!k.shades.has(key))
    k.shades.set(
      key,
      new T.MeshPhysicalMaterial({
        color: color(tone),
        roughness: 0.19,
        metalness: 0.45,
        // Keeps the pale floor from glowing along its lower edges.
        specularIntensity: 0.3,
        envMapIntensity: 1.3,
      }),
    )
  return k.shades.get(key)!
}
// Clear plastic over a lamp.
function lens(k: Kit, name: string, rgb: V3, glow = 0) {
  const key = `car-lens-${name}`
  if (!k.shades.has(key)) {
    const tone = new T.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, T.SRGBColorSpace)
    k.shades.set(
      key,
      new T.MeshStandardMaterial({
        color: tone,
        roughness: 0.09,
        metalness: 0.25,
        emissive: tone,
        emissiveIntensity: glow,
      }),
    )
  }
  return k.shades.get(key)!
}
function tinted(k: Kit) {
  if (!k.shades.has('car-glass'))
    k.shades.set(
      'car-glass',
      new T.MeshStandardMaterial({
        color: color('enamel'),
        roughness: 0.07,
        metalness: 0.4,
        transparent: true,
        opacity: 0.66,
        depthWrite: false,
        envMapIntensity: 1.5,
      }),
    )
  return k.shades.get('car-glass')!
}

export function sedan(k: Kit, parent: T.Group, { w, d, h, finish: tone }: Item) {
  const g = new T.Group()
  g.scale.set(w / camry.w, h / camry.h, d / camry.d)
  parent.add(g)
  const coat = paint(k, tone)
  const add = (key: string, make: () => T.BufferGeometry, material: Parameters<Kit['add']>[2]) =>
    k.add(g, k.geometry(`car:${key}`, make), material, 0, 0, 0)
  const fine = k.tabletWalk ? 0.6 : 1
  const pair = (make: (hand: 1 | -1) => T.BufferGeometry) => mergeGeometries([make(1), make(-1)])!

  // One skin for everything painted. Around each wheel its lower edge follows the opening.
  const foot = (s: number) => {
    const [, z] = outline(Math.abs(s))
    const near = axles.find((at) => Math.abs(z - at) < arch)
    return near === undefined ? low(Math.abs(s))[0] : tire + Math.sqrt(arch ** 2 - (z - near) ** 2)
  }
  const rounds = [
    ...new Set([
      ...steps(0, half, Math.round(92 * fine)),
      ...axles.flatMap((at) => [
        ...steps(-1, 1, 14).map((t) => side(at + arch * Math.sin((t * Math.PI) / 2) * 0.9995)),
        side(at + arch * 1.0006),
        side(at - arch * 1.0006),
      ]),
      pillarA,
      pillarC,
    ]),
  ].sort((a, b) => a - b)
  const about = both(rounds)
  // Rows run level round the whole car, so its creases stay straight, and end where a wheel opening cuts them.
  const levels = [...new Set([...steps(0, 1, Math.round(26 * fine)), 0.735, 0.765, 0.8])].sort(
    (a, b) => a - b,
  )
  const heights = (s: number) => {
    const [a, b] = [low(Math.abs(s))[0], high(Math.abs(s))[0]],
      edge = foot(s)
    return levels.map((t) => Math.max(edge, a + (b - a) * t))
  }
  // Lower and upper edges of the side windows, which narrow to a point at the back.
  const waist = (u: number) => 0.055 + 0.5 * ease(8.7, 9.9, Math.abs(u)) ** 1.5
  const brow = (u: number) => 0.935 - 0.12 * ease(9.2, 9.9, Math.abs(u))
  const roofline = both(steps(0, 13, Math.round(52 * fine)))
  add(
    'body',
    () =>
      join([
        piece(body, about, heights),
        piece(
          hood,
          about.filter((s) => Math.abs(s) <= pillarA + 0.001),
          () => steps(0, 1, 14),
        ),
        ...[1, -1].map((hand) =>
          piece(
            trunk,
            hand > 0 ? rounds.filter((s) => s >= pillarC - 0.001) : about.filter((s) => s <= 0.001 - pillarC),
            () => steps(0, 1, 10),
          ),
        ),
        piece(roof, roofline, () => steps(0, 1, 9)),
        // The posts between the windows, and a rail over them.
        ...[1, -1].flatMap((hand) => {
          const span = (a: number, b: number, from: number, to: number) =>
            piece(windows, hand > 0 ? steps(a, b, 6) : steps(-b, -a, 6), () => steps(from, to, 8))
          // Behind the back window the painted corner rises to meet the roof.
          const corner = (from: (u: number) => number, to: (u: number) => number) =>
            piece(windows, hand > 0 ? steps(8.6, 9.9, 8) : steps(-9.9, -8.6, 8), (u) =>
              steps(from(u), to(u), 4),
            )
          return [
            span(2.86, 4.1, 0, 1),
            span(9.9, 11.2, 0, 1),
            span(4.1, 9.9, 0.94, 1),
            span(4.1, 9.9, 0, 0.03),
            corner(() => 0.03, waist),
            corner(brow, () => 0.94),
          ]
        }),
        piece(windows, steps(-2.86, 2.86, 12), () => [0.975, 1]),
        ...[1, -1].map((hand) =>
          piece(windows, hand > 0 ? steps(11.2, 13, 6) : steps(-13, -11.2, 6), () => [0.96, 1]),
        ),
      ]),
    coat,
  )

  // Glass, in dark frames.
  add(
    'glass',
    () =>
      mergeGeometries([
        piece(windows, steps(-2.8, 2.8, 24), () => steps(0.05, 0.965, 8), 0.04),
        ...[1, -1].flatMap((hand) => [
          piece(
            windows,
            hand > 0 ? steps(11.3, 13, 8) : steps(-13, -11.3, 8),
            () => steps(0.06, 0.95, 6),
            0.04,
          ),
          ...[
            [4.2, 5.92],
            [7.08, 9.86],
          ].map(([a, b]) =>
            piece(
              windows,
              hand > 0 ? steps(a, b, 14) : steps(-b, -a, 14),
              (u) => steps(waist(u), brow(u), 5),
              0.04,
            ),
          ),
        ]),
      ])!,
    tinted(k),
  )
  add(
    'frames',
    () =>
      mergeGeometries([
        piece(windows, steps(-2.86, 2.86, 24), () => [0, 0.06], 0.06),
        piece(windows, steps(-2.86, 2.86, 24), () => [0.945, 0.985], 0.06),
        ...[1, -1].flatMap((hand) => {
          const turn = (list: number[]) => (hand > 0 ? list : list.map((v) => -v).reverse())
          const edge = (list: number[], at: (u: number) => number, wide: number) =>
            piece(windows, turn(list), (u) => [at(u) - wide / 2, at(u) + wide / 2], 0.07)
          return [
            piece(windows, turn(steps(2.74, 2.88, 1)), () => steps(0, 0.98, 8), 0.06),
            piece(windows, turn(steps(11.18, 11.34, 1)), () => steps(0, 0.98, 8), 0.06),
            piece(windows, turn(steps(11.2, 13, 8)), () => [0.01, 0.075], 0.06),
            piece(windows, turn(steps(11.2, 13, 8)), () => [0.935, 0.97], 0.06),
            piece(windows, turn(steps(5.9, 7.1, 4)), () => steps(0.04, 0.945, 8), 0.05),
            piece(windows, turn(steps(4.08, 4.24, 1)), () => steps(0.03, 0.95, 8), 0.06),
            edge(steps(4.1, 9.9, 26), (u) => waist(u) - 0.012, 0.04),
            edge(steps(4.1, 9.9, 26), (u) => brow(u) + 0.012, 0.035),
            // The gap along the roof where it meets the frames of the doors.
            line(
              roof,
              turn(steps(3.2, 11, 12)).map((u): [number, number] => [u, 0.1]),
              0.5,
            ),
          ]
        }),
        // Plastic below the windshield, where the wipers rest.
        piece(
          (u, r) => {
            const s = Math.abs(u),
              hand = Math.sign(u) || 1
            const [x, y, z] = cowl(s),
              [a, b, c] = cabin(s * 3.6)
            return [hand * (x + (a - x) * r), y - 0.5 + (b - y + 0.3) * r, z + (c - z) * r]
          },
          both(steps(0, 0.97, 16)),
          () => steps(0, 1, 2),
        ),
      ])!,
    'ebony',
  )

  // Gaps around the doors, hood, trunk lid and fuel door.
  add(
    'gaps',
    () =>
      mergeGeometries([
        pair((hand) => {
          const on = (list: [number, number][]) => list.map(([z, y]): [number, number] => [hand * side(z), y])
          return mergeGeometries([
            line(
              body,
              on([
                [33.4, 37.2],
                [33, 30],
                [31.4, 20],
                [30.4, 12.2],
              ]),
              0.24,
            ),
            line(
              body,
              on([
                [-8.6, 37.6],
                [-9.2, 26],
                [-9.6, 12.2],
              ]),
              0.24,
            ),
            line(
              body,
              on([
                [-47.5, 39.6],
                [-45, 35],
                [-40.6, 29.4],
                [-37.4, 22],
                [-36, 12.2],
              ]),
              0.24,
            ),
            line(
              body,
              on([
                [30.4, 12.2],
                [-36, 12.2],
              ]),
              0.2,
            ),
          ])!
        }),
        line(
          hood,
          both(steps(0, pillarA - 3, 40)).map((s): [number, number] => {
            const reach = new T.Vector3(...hood(s, 1)).distanceTo(new T.Vector3(...hood(s, 0)))
            return [s, Math.min(0.9, (0.5 + 2.1 * ease(nose(14), side(80), Math.abs(s))) / reach)]
          }),
          0.22,
        ),
        pair((hand) =>
          line(
            trunk,
            steps(pillarC + 14, tail(24), 14).map((s): [number, number] => [
              hand * s,
              2.4 / new T.Vector3(...trunk(s, 1)).distanceTo(new T.Vector3(...trunk(s, 0))),
            ]),
            0.22,
          ),
        ),
        pair((hand) =>
          line(
            body,
            [
              [hand * tail(24), 42.2],
              [hand * tail(22.5), 34],
              [hand * tail(20), 27.6],
            ],
            0.22,
          ),
        ),
        line(
          body,
          both(steps(tail(20), half, 6))
            .filter((s) => s > 0)
            .map((s): [number, number] => [s, 27.6]),
          0.2,
        ),
        line(
          body,
          both(steps(tail(20), half, 6))
            .filter((s) => s < 0)
            .map((s): [number, number] => [s, 27.6]),
          0.2,
        ),
        line(
          body,
          steps(0, Math.PI * 2, 16).map((a): [number, number] => {
            const [c, s] = [Math.cos(a), Math.sin(a)],
              r = 3 * (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** -0.25
            return [side(-63) + r * c, 34.6 + r * s]
          }),
          0.14,
        ),
      ])!,
    'black',
  )

  // Nose and tail.
  const span = (
    list: number[],
    from: (s: number) => number,
    to: (s: number) => number,
    rows = 4,
    lift = 0.16,
  ) => piece(body, list, (s) => steps(from(Math.abs(s)), to(Math.abs(s)), rows), lift)
  const slope = (a: number, b: number, c: number, e: number) => (s: number) =>
    b + (e - b) * Math.min(1, Math.max(0, (s - a) / (c - a)))
  const hands = (list: number[]) => [list, list.map((v) => -v).reverse()]
  add(
    'openings',
    () =>
      mergeGeometries([
        // A thin upper grille, a wide lower one, and a dark blade in each corner.
        span(
          both(steps(0, nose(15.4), 12)),
          slope(0, 25.9, nose(15.4), 26.6),
          slope(0, 28, nose(15.4), 28.3),
        ),
        span(
          both(steps(0, nose(26), 18)),
          () => 8.6,
          (s) => (s < nose(19) ? 21.3 : slope(nose(19), 21.3, nose(26), 9.4)(s)),
          6,
        ),
        ...hands(steps(nose(28), side(79), 8)).map((list) =>
          span(list, slope(nose(28), 10.4, side(79), 14), slope(nose(28), 15, side(79), 23)),
        ),
        // The dark lower edge of the back bumper.
        ...hands(steps(tail(27.5), half, 10)).map((list) =>
          span(list, () => 10.5, slope(tail(27.5), 12.5, tail(19), 17.4)),
        ),
      ])!,
    'ebony',
  )
  // Fine horizontal bars across the lower grille.
  add(
    'mesh',
    () =>
      mergeGeometries(
        Array.from({ length: 9 }, (_, n) => {
          const y = 9.6 + n * 1.36,
            reach = nose(y > 9.6 ? 19 + ((21.3 - y) / 11.9) * 6.6 : 25.4)
          return span(
            both(steps(0, reach, 12)),
            () => y,
            () => y + 0.3,
            1,
            0.3,
          )
        }),
      )!,
    'iron',
  )
  const lamp = (inner: number, outer: number, a: [number, number], b: [number, number], lift: number) =>
    hands(steps(inner, outer, 14)).map((list) =>
      span(list, slope(inner, a[0], outer, b[0]), slope(inner, a[1], outer, b[1]), 3, lift),
    )
  add(
    'lamps',
    () => mergeGeometries(lamp(nose(15.8), side(74.5), [26.4, 28.4], [29.4, 32.2], 0.16))!,
    lens(k, 'dark', [38, 42, 48]),
  )
  add('beams', () => mergeGeometries(lamp(nose(17), side(76.5), [26.62, 27.05], [29.55, 30], 0.24))!, 'frost')
  add(
    'projectors',
    () =>
      mergeGeometries(
        [19.6, 24.4, 28.8].flatMap((x, n) =>
          hands(steps(nose(x), nose(x + 2.7), 4)).map((list) => {
            const y = 27.75 + n * 0.72
            return span(
              list,
              slope(nose(x), y, nose(x + 2.7), y + 0.35),
              slope(nose(x), y + 1.05, nose(x + 2.7), y + 1.45),
              2,
              0.22,
            )
          }),
        ),
      )!,
    lens(k, 'bowl', [122, 130, 140]),
  )
  add(
    'tail-lamps',
    () => mergeGeometries(lamp(side(-77.5), tail(14.5), [35.4, 39], [35.2, 38.8], 0.16))!,
    lens(k, 'red', [104, 8, 10]),
  )
  add(
    'tail-bars',
    () =>
      mergeGeometries([
        ...lamp(side(-79), tail(16), [36, 36.35], [35.8, 36.15], 0.24),
        ...lamp(side(-79), tail(16), [37.95, 38.3], [37.75, 38.1], 0.24),
      ])!,
    lens(k, 'lit', [196, 24, 26], 0.25),
  )
  add(
    'trim',
    () =>
      mergeGeometries([
        span(
          both(steps(0, nose(15.4), 10)),
          slope(0, 25.7, nose(15.4), 26.4),
          slope(0, 25.95, nose(15.4), 26.65),
          1,
          0.3,
        ),
        ...hands(steps(tail(13.6), half, 6)).map((list) =>
          span(
            list,
            () => 36.6,
            () => 37.3,
            1,
            0.3,
          ),
        ),
      ])!,
    'steel',
  )
  // Plain plates, with nothing on them, and a plain ring for each badge.
  const plate = (z: number, y: number, back: boolean) => {
    const [, , at] = body(back ? half : 0, y)
    const board = k.box(g, 0, y, at + z, 12, 6, 0.12, 'mist', 0.05)
    board.rotation.x = back ? 0.15 : -0.05
  }
  plate(0.7, 15.4, false)
  plate(-0.8, 31.6, true)
  for (const [y, back] of [
    [27, false],
    [39.6, true],
  ] as const) {
    const [, , z] = body(back ? half : 0, y)
    const badge = k.geometry('car-badge', () => new T.TorusGeometry(1, 0.13, 8, 36).scale(2.7, 1.85, 1.2))
    k.add(g, badge, 'steel', 0, y, z + (back ? -0.3 : 0.35))
  }

  // Lip along the back of the trunk, door handles, and mirrors on the front doors.
  add(
    'lip',
    () =>
      mergeGeometries(
        hands(steps(tail(26), half, 14)).map((list) =>
          piece(
            (s, r) => {
              const [x, y, z] = body(s, high(Math.abs(s))[0])
              const rise = ease(tail(26), tail(18), Math.abs(s))
              return [x, y - 0.25 + rise * 1.25 * Math.sin(r * Math.PI) ** 0.7, z - 0.6 + r * 4.2]
            },
            list,
            () => steps(0, 1, 8),
          ),
        ),
      )!,
    coat,
  )
  for (const hand of [-1, 1]) {
    for (const z of [-2.4, -39]) {
      const [x, y] = body(hand * side(z), z > -20 ? 33.4 : 34.3)
      k.box(g, x + hand * 0.55, y, z, 0.75, 1.15, 8, coat, 0.36)
      k.box(g, x + hand * 0.04, y, z + 0.4, 0.3, 1.9, 5.4, 'black', 0.12)
    }
    k.box(g, hand * 34, 38.5, 30.4, 4.4, 1.3, 2.6, 'black', 0.4)
    const shell = k.geometry('car-mirror', () => {
      const ball = new T.SphereGeometry(1, 22, 14)
      const { position } = ball.attributes
      for (let n = 0; n < position.count; n++) {
        const p = [position.getX(n), position.getY(n), position.getZ(n)]
        // Squared off, and cut flat on the side that faces back.
        const long = (Math.abs(p[0]) ** 3.4 + Math.abs(p[1]) ** 3.4 + Math.abs(p[2]) ** 3.4) ** (-1 / 3.4)
        position.setXYZ(n, p[0] * long * 4.7, p[1] * long * 2.9, Math.max(-0.9, p[2] * long * 2.7))
      }
      ball.computeVertexNormals()
      return ball
    })
    k.add(g, shell, coat, hand * 38.4, 40.6, 30.6)
    k.box(g, hand * 38.4, 40.6, 29.66, 8, 4.5, 0.1, 'mirrored', 0.04)
  }
  // Wipers parked across the foot of the windshield, and a fin at the back of the roof.
  add(
    'wipers',
    () =>
      mergeGeometries(
        [
          [-1.9, 0.5],
          [-0.2, 2.3],
        ].map(([a, b]) =>
          line(
            windows,
            [
              [a, 0.13],
              [b, 0.05],
            ],
            0.7,
            0.55,
          ),
        ),
      )!,
    'black',
  )
  const fin = k.geometry('car-fin', () =>
    finish(
      [-1.2, 0, 3.4, 1.2, 0, 3.4, 1.3, 0, -3, -1.3, 0, -3, -0.25, 2.3, -2.6, 0.25, 2.3, -2.6],
      [0, 1, 5, 0, 5, 4, 1, 2, 5, 2, 3, 4, 2, 4, 5, 3, 0, 4],
    ),
  )
  k.add(g, fin, coat, 0, 54.9, -39.5)

  // Wheels: tire, rim and five pairs of spokes over the brake disc, inside dark wells.
  const rubber = k.geometry('car-tire', () =>
    lathe([
      [9.1, -4],
      [9.6, -4.5],
      [11.3, -4.75],
      [12.6, -4.4],
      [13.05, -3.8],
      [tire, -3],
      [tire, 3],
      [13.05, 3.8],
      [12.6, 4.4],
      [11.3, 4.75],
      [9.6, 4.5],
      [9.1, 4],
    ]),
  )
  const rim = k.geometry('car-rim', () =>
    lathe([
      [9.36, 4],
      [9.32, 4.36],
      [9.05, 4.42],
      [8.7, 4],
      [8.4, 2.4],
      [8.2, -3.6],
    ]),
  )
  const spokes = k.geometry('car-spokes', () => {
    const parts: T.BufferGeometry[] = [
      new T.CylinderGeometry(2.7, 2.9, 1, 28).rotateZ(-Math.PI / 2).translate(3.7, 0, 0),
    ]
    for (let n = 0; n < 5; n++)
      for (const lean of [-1, 1]) {
        const bar = new T.BoxGeometry(0.9, 7.2, 1.25, 1, 3, 1)
        const { position } = bar.attributes
        for (let j = 0; j < position.count; j++) {
          const t = position.getY(j) / 7.2 + 0.5
          position.setXYZ(
            j,
            position.getX(j) + 3.6 + t * 0.55,
            2 + t * 7,
            position.getZ(j) * (1 - 0.18 * t) + lean * (0.75 + t * 1.15),
          )
        }
        parts.push(bar.rotateX((n * Math.PI * 2) / 5))
      }
    const whole = mergeGeometries(parts.map((p) => p.toNonIndexed()))!
    whole.computeVertexNormals()
    return whole
  })
  const nuts = gather(
    k,
    'car-nuts',
    () => new T.CylinderGeometry(0.34, 0.34, 0.5, 6).rotateZ(-Math.PI / 2),
    steps(0, 4, 4).map((n): [V3] => [
      [4.25, 1.75 * Math.cos((n * Math.PI * 2) / 5), 1.75 * Math.sin((n * Math.PI * 2) / 5)],
    ]),
  )
  const well = k.geometry('car-well', () => {
    const shell = new T.CylinderGeometry(arch + 0.6, arch + 0.6, 13, 30, 1, true, 0, Math.PI)
    // Seen from inside.
    return shell.scale(-1, 1, 1).rotateZ(-Math.PI / 2)
  })
  for (const hand of [-1, 1])
    for (const z of axles) {
      const wheel = new T.Group()
      wheel.position.set(hand * 30.9, tire, z)
      if (hand < 0) wheel.rotation.y = Math.PI
      g.add(wheel)
      k.add(wheel, rubber, 'black', 0, 0, 0)
      k.add(wheel, rim, 'platinum', 0, 0, 0)
      k.add(wheel, spokes, 'platinum', 0, 0, 0)
      k.add(wheel, nuts, 'metal', 0, 0, 0)
      const disc = k.cylinder(wheel, 1.3, 0, 0, 6.4, 0.6, 'metal')
      disc.rotation.z = Math.PI / 2
      const back = k.cylinder(wheel, -1.4, 0, 0, 8.5, 0.6, 'black')
      back.rotation.z = Math.PI / 2
      const cap = k.cylinder(wheel, 4.24, 0, 0, 1.25, 0.24, 'graphite')
      cap.rotation.z = Math.PI / 2
      k.add(g, well, 'black', hand * 28.6, tire, z)
      k.box(g, hand * 22, tire + 4, z, 0.6, 24, 30, 'black')
    }

  // Under the car, and what shows through the glass.
  k.box(g, 0, 9.4, 2, 56, 1.6, 150, 'black')
  shade(k, g)
  k.box(g, 0, 12.5, -9, 60, 1, 98, 'black')
  for (const hand of [-1, 1]) k.box(g, hand * 30.4, 24.6, -9, 0.6, 24, 98, 'black')
  k.box(g, 0, 31.4, 36, 58, 10, 13, 'ebony', 2)
  k.box(g, 0, 40.9, -63, 50, 1, 22, 'ebony')
  k.box(g, 0, 27, -53.5, 58, 27, 1, 'black')
  const seat = (x: number, z: number, wide: number, lean: number) => {
    k.box(g, x, 20, z, wide, 7, 20, 'charcoal', 2.2)
    const back = k.box(g, x, 32.5, z - 11.6, wide, 23, 5, 'charcoal', 2)
    back.rotation.x = -lean
  }
  for (const x of [-14.6, 14.6]) {
    seat(x, 2, 19.5, 0.3)
    k.box(g, x, 47, -15.4, 10, 6, 3.6, 'charcoal', 1.5).rotation.x = -0.2
    k.box(g, x, 43.4, -51.5, 9, 4.5, 3, 'charcoal', 1.3).rotation.x = -0.3
  }
  seat(0, -34, 52, 0.36)
  k.box(g, 0, 21, 4, 7.4, 8, 34, 'ebony', 1.5)
  const wheel = k.geometry('car-steering', () => new T.TorusGeometry(7.1, 0.55, 10, 40))
  const helm = k.add(g, wheel, 'black', 14.6, 36.4, 22.4)
  helm.rotation.x = 0.42
  k.box(g, 14.6, 36.2, 22.6, 12.5, 2.2, 1, 'ebony', 0.4).rotation.x = 0.42
}
// Shade on the floor: nearly black underneath, and gone a hand's width past the bumpers.
function shade(k: Kit, g: T.Group) {
  const sheet = k.geometry('car-shade', () => {
    const plane = new T.PlaneGeometry(100, 218, 25, 50).rotateX(-Math.PI / 2)
    const { position } = plane.attributes
    const tint = new Float32Array(position.count * 4)
    for (let n = 0; n < position.count; n++) {
      const [x, z] = [Math.abs(position.getX(n)) - 20, Math.abs(position.getZ(n)) - 79]
      const off = Math.hypot(Math.max(x, 0), Math.max(z, 0)) + Math.min(Math.max(x, z), 0) - 14
      tint[n * 4 + 3] = 0.8 * (1 - ease(-13, 13, off))
    }
    plane.setAttribute('color', new T.BufferAttribute(tint, 4))
    return plane
  })
  if (!k.shades.has('car-shade'))
    k.shades.set(
      'car-shade',
      new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
    )
  const mesh = k.add(g, sheet, k.shades.get('car-shade')!, 0, 0.3, 0)
  mesh.castShadow = mesh.receiveShadow = false
}
function lathe(points: number[][]) {
  return new T.LatheGeometry(
    points.map(([r, x]) => new T.Vector2(r, x)),
    44,
  ).rotateZ(-Math.PI / 2)
}
