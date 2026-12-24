// The dining set on the deck: Kingsley Bate's Wainscott table and St. Tropez armchairs in the maker's sizes.
// Curves, sections and joints were measured from the maker's photos and checked against the footage.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Item } from './model.ts'
import { gather, loft, type V3 } from './forms.ts'
import { tableLegs } from './geometry.ts'
import type { Kit } from './surfaces.ts'

// Planed wood with eased edges, from its four corners at every station along it.
function planed(stations: V3[][], ease = 0.14) {
  const position: number[] = [],
    uv: number[] = [],
    index: number[] = []
  const corners = stations.map((s) => s.map((p) => new T.Vector3(...p)))
  const [a, b, c] = corners[0]
  const facing = b.clone().sub(a).cross(c.clone().sub(a)).dot(corners[1][0].clone().sub(a))
  if (facing < 0) for (const s of corners) s.reverse()
  let along = 0
  const rings = corners.map((s, n) => {
    if (n) along += s[0].distanceTo(corners[n - 1][0])
    let around = 0
    return s.flatMap((p, j) =>
      [s[(j + 3) % 4], s[(j + 1) % 4]].map((q, side) => {
        const edge = q.clone().sub(p),
          long = edge.length()
        if (side) around += long
        const cut = Math.min(ease, long * 0.45)
        const at = edge.setLength(cut).add(p)
        return { at, uv: [along / 13, (around - (side ? long - cut : cut)) / 13] }
      }),
    )
  })
  const push = (ring: (typeof rings)[number]) => {
    const first = position.length / 3
    for (const p of ring) {
      position.push(...p.at.toArray())
      uv.push(...p.uv)
    }
    return first
  }
  const starts = rings.map(push)
  for (const [n, from] of starts.slice(0, -1).entries())
    for (let j = 0; j < 8; j++) {
      const [p, q, to] = [from + j, from + ((j + 1) % 8), starts[n + 1]]
      index.push(p, q, to + ((j + 1) % 8), p, to + ((j + 1) % 8), to + j)
    }
  // The ends have corners of their own, so they stay sharp.
  const [foot, head] = [push(rings[0]), push(rings[rings.length - 1])]
  for (let j = 1; j < 7; j++) index.push(foot, foot + j + 1, foot + j, head, head + j, head + j + 1)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

// A straight piece from its lowest to its highest corner, planed along its longest side.
function board(lo: V3, hi: V3, ease?: number) {
  const span = hi.map((v, n) => v - lo[n])
  const long = span.indexOf(Math.max(...span))
  const [u, v] = [0, 1, 2].filter((n) => n !== long)
  return planed(
    [lo, hi].map((end) =>
      [
        [lo, lo],
        [hi, lo],
        [hi, hi],
        [lo, hi],
      ].map(([a, b]) => {
        const p: V3 = [...end]
        p[u] = a[u]
        p[v] = b[v]
        return p
      }),
    ),
    ease,
  )
}

// Cloth from its place at `a` across, -1 to 1, and `b` along, 0 to 1.
function sheet(at: (a: number, b: number) => V3) {
  const cloth = new T.PlaneGeometry(1, 1, 8, 9)
  const { position } = cloth.attributes
  for (let n = 0; n < position.count; n++)
    position.setXYZ(n, ...at(position.getX(n) * 2, position.getY(n) + 0.5))
  cloth.computeVertexNormals()
  return cloth
}

const both = (make: (side: number) => T.BufferGeometry) => mergeGeometries([make(-1), make(1)])!
const range = (from: number, to: number, steps: number) =>
  Array.from({ length: steps + 1 }, (_, n) => from + ((to - from) * n) / steps)

// Front edge of a back post: raked at the foot, upright at the seat, then leaning back in one long curve.
const postFace = (y: number) => -6.2 - (y < 13 ? 0.49 * (1 - y / 13) ** 1.6 : 0.0202 * (y - 13) ** 1.7)
// The posts broaden a little toward the top.
const postDepth = (y: number) => 1.72 + Math.max(0, y - 20) * 0.014
// Side rails of the seat, from back to front: top and bottom edge.
const seatRail = [
  [-7.6, 16.5, 14.4],
  [-3.3, 17.45, 15.3],
  [0.7, 18, 15.8],
  [4.8, 18.38, 16],
  [8.5, 18.58, 16],
  [11.2, 18.5, 16.1],
  [11.8, 18.3, 16.75],
]
function seatTop(z: number) {
  const n = Math.max(
    1,
    seatRail.findIndex(([at]) => at >= z),
  )
  const [a, b] = [seatRail[n - 1], seatRail[n]]
  return a[1] + ((b[1] - a[1]) * (z - a[0])) / (b[0] - a[0])
}
// Inside faces of the rails, a little closer together in front than behind.
const railSide = (z: number) => 8.32 - z * 0.0134

const chairParts: Record<string, () => T.BufferGeometry> = {
  posts: () =>
    both((side) => {
      const at = (y: number, front = 0, back = 0) =>
        [
          [9.42, front],
          [10.4, front],
          [10.4, back - postDepth(y)],
          [9.42, back - postDepth(y)],
        ].map(([x, z]): V3 => [side * x, y, postFace(y) + z])
      return planed([
        ...[0, 4.5, 9, 13.5, 18, 22, 26.5, 31.5, 36.6].map((y) => at(y)),
        at(37.3, -0.05, 0.2),
        at(37.8, -0.28, 0.62),
        at(38, -0.65, 1.1),
      ])
    }),
  // Straight up to the seat, then flaring out to meet the arms.
  legs: () =>
    both((side) =>
      planed(
        [
          [0, 10.2],
          [19, 10.22],
          [20.8, 10.36],
          [22.2, 10.76],
          [23.4, 11.24],
          [24.6, 11.78],
        ].map(([y, x]) =>
          [
            [x, 11.46],
            [x, 9.65],
            [x - 1.04, 9.65],
            [x - 1.04, 11.46],
          ].map(([across, z]): V3 => [side * across, y, z]),
        ),
      ),
    ),
  rails: () =>
    both((side) =>
      planed(
        seatRail.map(([z, top, bottom]) =>
          [
            [0, top],
            [1.02, top],
            [1.02, bottom],
            [0, bottom],
          ].map(([out, y]): V3 => [side * (railSide(z) + out), y, z]),
        ),
      ),
    ),
  // Two curved rails behind the sling.
  slats: () =>
    mergeGeometries(
      [
        [21, 22.9],
        [33.1, 34.9],
      ].map(([low, high]) =>
        planed(
          range(-1, 1, 6).map((a) =>
            [
              [low, -0.75],
              [high, -0.75],
              [high, -1.6],
              [low, -1.6],
            ].map(([y, z]): V3 => [a * 9.44, y, postFace(y) + z - 0.65 * (1 - a * a)]),
          ),
        ),
      ),
    )!,
  // Stretcher between the front legs, and the rail under the front edge of the sling.
  front: () =>
    mergeGeometries([
      board([-9.2, 12.25, 10.04], [9.2, 14.34, 10.97]),
      planed(
        range(-1, 1, 4).map((a) => {
          const dip = 0.3 * (1 - a * a)
          return [
            [17.9, 9.64],
            [17.9, 10.6],
            [16.85, 10.6],
            [16.85, 9.64],
          ].map(([y, z]): V3 => [a * 8.2, y - dip, z])
        }),
      ),
    ])!,
  back: () => board([-9.44, 14.5, -7.75], [9.44, 16.9, -6.7]),
}

// Flat arms, broader in front, over the front legs and against the outside of the posts.
const arm = (side: number) => () =>
  planed(
    [
      [-8.97, 11.6, 24.4],
      [-6.1, 11.65, 24.72],
      [-2, 11.85, 25.25],
      [3, 12.07, 25.5],
      [8, 12.3, 25.5],
      [12.5, 12.5, 25.4],
    ].map(([z, out, top]) =>
      [
        [out, top, z],
        [10.38 + z * 0.01, top, z],
        [10.38 + z * 0.01, top - 1.05, z === 12.5 ? 12.17 : z],
        [out, top - 1.05, z === 12.5 ? 12.17 : z],
      ].map(([x, y, at]): V3 => [side * x, y, at]),
    ),
  )

// Aluminum rails that hold the sling: along the front of the posts, with a flange screwed to them, and along the
// seat. The maker's plate is behind the seat.
const metalwork = () =>
  mergeGeometries([
    ...[-1, 1].flatMap((side) => [
      ...[
        [9.05, 9.42, -0.04, -0.42],
        [9.33, 9.42, -0.42, -1.5],
      ].map(([near, far, front, back]) =>
        planed(
          range(19.3, 37.2, 5).map((y) =>
            [
              [near, front],
              [far, front],
              [far, back],
              [near, back],
            ].map(([x, z]): V3 => [side * x, y, postFace(y) + z]),
          ),
          0.1,
        ),
      ),
      planed(
        [-6.9, -3.3, 0.7, 4.8, 8.5, 11.1].map((z) =>
          [
            [-0.36, 0.08],
            [0.02, 0.08],
            [0.02, -0.3],
            [-0.36, -0.3],
          ].map(([out, up]): V3 => [side * (railSide(z) + out), seatTop(z) + up, z]),
        ),
        0.1,
      ),
    ]),
    board([-0.75, 15.5, -7.8], [0.75, 16, -7.7], 0.02),
  ])!

// Taut cloth that dips a little between the rails.
const sling = () =>
  mergeGeometries([
    sheet((a, b) => {
      const z = -6.9 + b * 18
      return [-a * (railSide(z) - 0.2), seatTop(z) - (0.22 + 0.9 * b * (1 - b)) * (1 - a * a), z]
    }),
    sheet((a, b) => {
      const y = 19.3 + b * 17.9 - 0.6 * b * (1 - a * a)
      return [a * 9.15, y, postFace(y) - 0.2 - 0.75 * (1 - a * a)]
    }),
  ])!

export function slingChair(k: Kit, parent: T.Group, { w, d, h }: Item) {
  const g = new T.Group()
  g.scale.set(w / 25, h / 38, d / 25)
  parent.add(g)
  const add = (part: string, make: () => T.BufferGeometry, tone: Parameters<Kit['add']>[2]) =>
    k.add(g, k.geometry(`sling-chair:${part}`, make), tone, 0, 0, 0)
  // Members that run the same way share a mesh, so the grain follows their length.
  for (const [part, make] of Object.entries(chairParts)) add(part, make, 'agedTeak')
  for (const side of [-1, 1]) add(`arm:${side}`, arm(side), 'agedTeak')
  add('metal', metalwork, 'trim')
  const screws = range(19.6, 36, 4).flatMap((y) =>
    [-1, 1].map((side): [V3, V3] => [
      [side * 9.32, y, postFace(y) - 0.95],
      [0.08, 0.21, 0.21],
    ]),
  )
  k.add(
    g,
    gather(k, 'sling-screws', () => new T.OctahedronGeometry(), screws),
    'steel',
    0,
    0,
    0,
  )
  const cloth = k.mat('sling', 'linen')
  cloth.side = T.DoubleSide
  add('cloth', sling, cloth)
}

// Slats across a mitred frame, on an apron between four square corner legs. A teak cap closes the umbrella hole.
export function patioTable(k: Kit, g: T.Group, i: Item) {
  const { w, d, h } = i
  const frame = 3.6,
    thick = 1.1,
    gap = 0.25,
    clear = h - 3.5
  const add = (part: string, make: () => T.BufferGeometry, x = 0, amount = 1) =>
    k.add(
      g,
      k.geometry(`patio-table:${part}:${w}:${d}:${h}`, make),
      amount === 1 ? 'agedTeak' : k.tint('agedTeak', amount),
      x,
      0,
      0,
    )
  const legs = tableLegs(i),
    half = legs.size / 2
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const [x, z] = [side * legs.x, end * legs.z]
      add(`leg:${side}:${end}`, () => board([x - half, 0, z - half], [x + half, h - thick, z + half], 0.18))
    }
    const edge = (long: number, wide: number) =>
      [-1, 1].map((end) =>
        [
          [0, 0],
          [frame, 0],
          [frame, -thick],
          [0, -thick],
        ].map(([inset, y]) => [end * (long / 2 - inset), h + y, side * (wide / 2 - inset)]),
      )
    add(`long:${side}`, () =>
      planed(
        edge(w, d).map((s) => s.map(([x, y, z]): V3 => [x, y, z])),
        0.12,
      ),
    )
    add(`short:${side}`, () =>
      planed(
        edge(d, w).map((s) => s.map(([z, y, x]): V3 => [x, y, z])),
        0.12,
      ),
    )
    // The apron stands back a little from the face of the legs.
    const [ax, az] = [side * (legs.x + half - 0.75), side * (legs.z + half - 0.75)]
    add(`apron:${side}`, () =>
      board([half - legs.x, clear, az - 0.45], [legs.x - half, h - thick, az + 0.45], 0.1),
    )
    add(`apron-end:${side}`, () =>
      board([ax - 0.45, clear, half - legs.z], [ax + 0.45, h - thick, legs.z - half], 0.1),
    )
    add(`batten:${side}`, () =>
      board([0.4 - legs.x, h - 2.2, side * d * 0.17 - 1.2], [legs.x - 0.4, h - 1, side * d * 0.17 + 1.2]),
    )
  }
  const count = Math.round((w - frame * 2) / 3.45),
    pitch = (w - frame * 2 - gap) / count
  const slat = () =>
    board(
      [gap / 2 - pitch / 2, h - 1, frame - d / 2 - 0.2],
      [pitch / 2 - gap / 2, h, d / 2 - frame + 0.2],
      0.1,
    )
  for (let n = 0; n < count; n++)
    add('slat', slat, (n - (count - 1) / 2) * pitch, [1, 0.93, 1, 1.05][(n * 7) % 4])
  const cap = loft(
    k,
    'umbrella-cap',
    [
      { y: -0.4, w: 2.6, d: 2.6 },
      { y: 0.14, w: 2.6, d: 2.6 },
      { y: 0.24, w: 2.36, d: 2.36 },
      { y: 0.24, w: 0.1, d: 0.1 },
    ],
    20,
  )
  k.add(g, cap, k.tint('agedTeak', 0.8), 0, h, 0)
}
