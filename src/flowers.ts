// Garden plants in leaf and bloom. Each is built from the few shapes that make it recognizable a few steps away.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { V3 } from './forms.ts'
import type { Item } from './model.ts'
import { foliage } from './planting.ts'
import { type Kit, seeded, type Tone } from './surfaces.ts'

const full = Math.PI * 2
// Turns that spread leaves and petals evenly, however many there are.
const golden = 2.399963
const up = new T.Vector3(0, 1, 0)

type Spot = { at: V3; size: number; face?: V3; turn?: number }

function shape(position: number[]) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2))
  geo.computeVertexNormals()
  return geo
}

// Many copies of one small shape, each facing its own way, as a single mesh.
function copies(source: T.BufferGeometry, spots: Spot[]) {
  const one = source.index ? source.toNonIndexed() : source
  const matrix = new T.Matrix4(),
    turn = new T.Quaternion(),
    spin = new T.Quaternion()
  return mergeGeometries(
    spots.map(({ at, size, face, turn: angle }) => {
      turn.setFromUnitVectors(up, face ? new T.Vector3(...face).normalize() : up)
      if (angle) turn.multiply(spin.setFromAxisAngle(up, angle))
      return one
        .clone()
        .applyMatrix4(matrix.compose(new T.Vector3(...at), turn, new T.Vector3().setScalar(size)))
    }),
  )!
}

// An open flower of radius 1 that faces up, drawn on both sides. `cup` lifts the tips of its petals.
function star(petals: number, width: number, cup = 0.15, eye = 0.1) {
  const position: number[] = []
  for (let n = 0; n < petals; n++) {
    const a = (n / petals) * full
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const at = (r: number, side: number, y: number): V3 => [c * r - s * side, y, s * r + c * side]
    const p = [
      at(eye, 0, 0),
      at(0.55, width, cup * 0.35),
      at(0.55, -width, cup * 0.35),
      at(0.92, width * 0.7, cup),
      at(0.92, -width * 0.7, cup),
      at(1.03, 0, cup),
    ]
    for (const [i, j, k] of [
      [0, 1, 2],
      [1, 3, 2],
      [2, 3, 4],
      [3, 5, 4],
    ])
      position.push(...p[i], ...p[k], ...p[j], ...p[i], ...p[j], ...p[k])
  }
  return shape(position)
}

// Flowers in a half ball, as at the end of a rhododendron shoot.
const truss = () =>
  copies(
    star(5, 0.36, 0.3),
    Array.from({ length: 7 }, (_, n) => {
      const [a, t] = [n * golden, n ? 1.05 : 0]
      const face: V3 = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)]
      return { at: [face[0] * 0.62, face[1] * 0.5, face[2] * 0.62], size: 0.55, face, turn: n }
    }),
  )

// Rings of petals inside each other, more upright toward the middle.
const double = () =>
  copies(
    star(5, 0.5, 0.42, 0.04),
    [1, 0.82, 0.62, 0.42].map((size, n) => ({ at: [0, n * 0.09, 0], size, turn: n * 0.63 })),
  )

// Small flowers all the way up an axis of length 1, thinning toward its tip.
const spike = (count: number, radius: number, petals: number) =>
  copies(
    star(petals, 0.42, 0.2),
    Array.from({ length: count }, (_, n) => {
      const y = (n + 0.5) / count,
        a = n * golden,
        thin = 1 - 0.78 * y
      return {
        at: [Math.cos(a) * radius * thin * 0.6, y, Math.sin(a) * radius * thin * 0.6],
        size: radius * (0.35 + 0.65 * thin),
        face: [Math.cos(a), 0.35, Math.sin(a)],
      }
    }),
  )

// A puffy heart about 1 across that hangs from its notch, with the white drop below it.
const heart = () => {
  const half = (side: number) =>
    new T.SphereGeometry(0.5, 7, 6)
      .scale(0.62, 1, 0.5)
      .rotateZ(side * 0.62)
      .translate(side * 0.2, -0.42, 0)
  return mergeGeometries([half(-1), half(1)])!
}
const drop = () => new T.SphereGeometry(0.17, 6, 5).scale(0.8, 1.6, 0.8).translate(0, -1.02, 0)

// A round leaf with a wavy edge.
const scallop = () => {
  const position: number[] = []
  const edge = (n: number): V3 => {
    const a = (n / 27) * full,
      r = 0.9 + 0.12 * Math.cos(a * 9)
    return [Math.cos(a) * r, 0.16 * r * r - 0.05 * Math.cos(a * 9), Math.sin(a) * r]
  }
  for (let n = 0; n < 27; n++)
    position.push(0, 0, 0, ...edge(n + 1), ...edge(n), 0, 0, 0, ...edge(n), ...edge(n + 1))
  return shape(position)
}

export function flowers(k: Kit, g: T.Group, i: Item) {
  const { w, d, h } = i
  const random = seeded(Math.round(i.x * 3 + i.z * 7) + w * 13)
  const less = k.tabletWalk ? 0.55 : 1
  const some = (n: number) => Math.max(1, Math.round(n * less))
  const key = [i.id, i.species, w, d, h, less].join(':')
  const spread = (reach: number) => (random() - 0.5) * 2 * reach
  // Finishes are named after furniture, so two of them stand for a petal color.
  const petals = i.finish === 'violet' ? 'iris' : i.finish === 'golden' ? 'butter' : i.finish
  let part = 0
  const strew = (one: () => T.BufferGeometry, tone: Tone | T.Material, spots: Spot[]) => {
    if (spots.length)
      k.add(
        g,
        k.geometry(`flowers:${key}:${part++}`, () => copies(one(), spots)),
        tone,
        0,
        0,
        0,
      )
  }
  // Stems as one mesh. Each path runs from the ground to its tip.
  const stems = (paths: V3[][], r: number, tone: Tone | T.Material = 'leaf') =>
    k.add(
      g,
      k.geometry(`stems:${key}:${part++}`, () =>
        mergeGeometries(
          paths.map((p) => {
            const line = new T.CatmullRomCurve3(p.map((v) => new T.Vector3(...v)))
            return new T.TubeGeometry(line, p.length * 2, r, 5)
          }),
        )!,
      ),
      tone,
      0,
      0,
      0,
    )
  // Leaves that rise from one crown and lie flatter toward the outside.
  const mound = (count: number, reach: number, high: number, at: V3 = [0, 0, 0], wide = 0.8) => {
    const n = some(count)
    const leaf = foliage(k, g, 'leaves', n)
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n,
        lean = 0.15 + 1.15 * t
      // As far as the outline of the mound in that direction.
      const long = (0.8 + random() * 0.4) / Math.hypot(Math.sin(lean) / reach, Math.cos(lean) / high)
      leaf(
        at[0] + spread(1),
        at[1] - 0.3,
        at[2] + spread(1),
        long * wide,
        long,
        j * golden,
        lean,
        spread(0.35),
        0.5 + random() * 0.5,
      )
    }
  }
  // A twiggy, rounded bush. Returns places all over it, with the direction they face.
  const bush = (count: number, size: number, low = 0.08) => {
    const n = some(count)
    const leaf = foliage(k, g, 'leaves', n)
    const skin: Spot[] = []
    for (let j = 0; j < n; j++) {
      const t = Math.acos(1 - (j + 0.5) / n) * 1.08,
        a = j * golden,
        r = 0.72 + random() * 0.24
      const face: V3 = [Math.sin(t) * Math.cos(a), Math.max(0.05, Math.cos(t)), Math.sin(t) * Math.sin(a)]
      const at: V3 = [
        (face[0] * r * w) / 2,
        h * (low + (0.94 - low) * r * Math.max(0, Math.cos(t))),
        (face[2] * r * d) / 2,
      ]
      // The sprays face outward like shingles, so the bush is dense from every side.
      const long = size * (0.85 + random() * 0.5)
      leaf(
        at[0] * 0.9,
        at[1] - long * 0.45 * Math.sin(t),
        at[2] * 0.9,
        long,
        long,
        Math.PI / 2 - a + spread(0.7),
        (t - Math.PI / 2) * 0.8 + spread(0.5),
        spread(0.9),
        0.45 + 0.5 * random(),
      )
      skin.push({ at, size: 1, face, turn: random() * full })
    }
    stems(
      Array.from({ length: 7 }, (_, n) => {
        const a = n * golden
        return [
          [Math.cos(a), -1, Math.sin(a)],
          [Math.cos(a) * w * 0.14, h * 0.35, Math.sin(a) * d * 0.14],
          [Math.cos(a) * w * 0.28, h * 0.68, Math.sin(a) * d * 0.28],
        ]
      }),
      0.35,
      'bark',
    )
    return skin
  }
  const pick = (spots: Spot[], share: number, size: number) =>
    spots.filter(() => random() < share).map((s) => ({ ...s, size: size * (0.8 + random() * 0.4) }))

  switch (i.species) {
    case 'hedge': {
      // Clipped, so the leaves are short and the outline is even.
      k.add(
        g,
        k.geometry('hedge-core', () => new T.SphereGeometry(0.5, 14, 10)),
        'forest',
        0,
        h * 0.5,
        0,
      ).scale.set(w * 0.82, h * 0.86, d * 0.82)
      const n = some(220)
      const leaf = foliage(k, g, 'leaves', n)
      for (let j = 0; j < n; j++) {
        const y = 1 - (1.7 * (j + 0.5)) / n,
          r = Math.sqrt(1 - y * y),
          a = j * golden
        const size = w * (0.2 + random() * 0.07)
        leaf(
          Math.cos(a) * r * w * 0.44,
          h * (0.5 + y * 0.45) - size * 0.4 * r,
          Math.sin(a) * r * d * 0.44,
          size,
          size,
          Math.PI / 2 - a + spread(0.4),
          (Math.acos(y) - Math.PI / 2) * 0.85 + spread(0.35),
          spread(1.5),
          0.5 + random() * 0.4,
        )
      }
      return
    }
    case 'rhododendron': {
      const skin = bush(260, h * 0.19)
      strew(truss, 'orchid', pick(skin, 0.3, 2.3))
      return
    }
    case 'azalea': {
      const skin = bush(300, h * 0.17)
      strew(() => star(5, 0.36, 0.3), 'iris', pick(skin, 0.9, 1.7))
      return
    }
    case 'rose': {
      // Long canes that arch out from one foot, with leaves and blooms along their outer half.
      const canes = Array.from({ length: some(20) }, (_, n): V3[] => {
        const side = Math.cos(n * golden),
          reach = (0.25 + random() * 0.75) / 2,
          top = h * (0.5 + random() * 0.42)
        const end: V3 = [
          side * w * reach,
          top * (1 - 0.35 * Math.abs(side)),
          Math.sin(n * golden) * d * reach,
        ]
        return [
          [side * 2, -1, 0],
          [end[0] * 0.4, top * 0.72, end[2] * 0.5],
          [end[0] * 0.75, top, end[2] * 0.85],
          end,
        ]
      })
      stems(canes, 0.24)
      const each = some(30)
      const leaf = foliage(k, g, 'leaves', canes.length * each)
      const blooms: Spot[] = []
      for (const c of canes) {
        const line = new T.CatmullRomCurve3(c.map((v) => new T.Vector3(...v)))
        for (let j = 0; j < each; j++) {
          const p = line.getPoint(Math.min(1, 0.2 + (0.8 * (j + random())) / each))
          const size = 4 + random() * 3
          leaf(
            p.x + spread(1.5),
            p.y + spread(1.5),
            p.z + spread(1.5),
            size,
            size,
            random() * full,
            0.4 + random() * 1.2,
            spread(0.5),
            0.55 + random() * 0.45,
          )
          if (j > each * 0.35 && random() < 4.5 / each)
            blooms.push({
              at: [p.x + spread(1), p.y + 1.6, p.z + spread(1)],
              size: 1.9 + random() * 0.6,
              face: [spread(1.4), 0.7, spread(1.4)],
            })
        }
      }
      strew(double, petals, blooms)
      return
    }
    case 'butterflyBush': {
      const canes = Array.from({ length: some(17) }, (_, n): V3[] => {
        const a = n * golden,
          reach = 0.32 + random() * 0.17,
          top = h * (0.72 + random() * 0.2)
        return [
          [Math.cos(a) * 2, -1, Math.sin(a) * 2],
          [Math.cos(a) * w * reach * 0.4, top * 0.6, Math.sin(a) * d * reach * 0.4],
          [Math.cos(a) * w * reach * 0.82, top, Math.sin(a) * d * reach * 0.82],
          [Math.cos(a) * w * reach, top * 0.97, Math.sin(a) * d * reach],
        ]
      })
      stems(canes, 0.22, 'bark')
      const each = some(38)
      const leaf = foliage(k, g, 'leaves', canes.length * each)
      const cones: Spot[] = []
      for (const c of canes) {
        const line = new T.CatmullRomCurve3(c.map((v) => new T.Vector3(...v)))
        for (let j = 0; j < each; j++) {
          const p = line.getPoint(0.15 + (0.8 * j) / each)
          leaf(
            p.x,
            p.y,
            p.z,
            3.6,
            7 + random() * 4,
            random() * full,
            0.9 + random() * 0.9,
            spread(0.4),
            0.6 + random() * 0.4,
          )
        }
        const [tip, way] = [line.getPoint(1), line.getTangent(1)]
        cones.push({
          at: [tip.x, tip.y - 0.5, tip.z],
          size: 6.5 + random() * 2.5,
          face: [way.x * 0.6, way.y + 0.75, way.z * 0.6],
        })
      }
      strew(() => spike(k.tabletWalk ? 26 : 48, 0.2, 4), k.tint('iris', 1.12), cones)
      return
    }
    case 'delphinium': {
      mound(46, w * 0.55, h * 0.5)
      const spires = Array.from({ length: 6 }, (_, n): V3 => {
        const r = n ? 0.42 : 0.03
        return [
          Math.cos(n * golden) * w * r,
          h * (n ? 0.8 + random() * 0.12 : 0.97),
          Math.sin(n * golden) * d * r,
        ]
      })
      stems(
        spires.map(([x, y, z]) => [
          [x * 0.4, -1, z * 0.4],
          [x * 0.85, y * 0.5, z * 0.85],
          [x, y, z],
        ]),
        0.28,
      )
      for (const odd of [0, 1])
        strew(
          () => spike(k.tabletWalk ? 34 : 64, 0.05, 5),
          odd ? 'iris' : 'larkspur',
          spires
            .filter((_, n) => n % 2 === odd)
            .map(([x, y, z]) => ({ at: [x, y * 0.44, z], size: y * 0.56, turn: x })),
        )
      return
    }
    case 'salvia': {
      mound(38, w * 0.52, h * 0.55, undefined, 0.55)
      const tips = Array.from({ length: some(30) }, (_, n): V3 => {
        const r = 0.46 * Math.sqrt((n + 0.5) / 30)
        return [
          Math.cos(n * golden) * w * r,
          h * (0.8 + random() * 0.2) * (1 - r * 0.4),
          Math.sin(n * golden) * d * r,
        ]
      })
      stems(
        tips.map(([x, y, z]) => [
          [x * 0.35, -1, z * 0.35],
          [x * 0.8, y * 0.5, z * 0.8],
          [x, y, z],
        ]),
        0.11,
      )
      strew(
        () => spike(22, 0.055, 4),
        k.tint('iris', 0.82),
        tips.map(([x, y, z]) => ({ at: [x, y * 0.5, z], size: y * 0.5, face: [x * 0.012, 1, z * 0.012] })),
      )
      return
    }
    case 'bleedingHeart': {
      mound(44, w * 0.52, h * 0.66)
      const arcs = Array.from({ length: 6 }, (_, n): V3[] => {
        const a = n * golden,
          top = h * (0.86 + random() * 0.14)
        return [
          [0, -1, 0],
          [Math.cos(a) * w * 0.14, top * 0.72, Math.sin(a) * d * 0.14],
          [Math.cos(a) * w * 0.33, top, Math.sin(a) * d * 0.33],
          [Math.cos(a) * w * 0.52, top * 0.86, Math.sin(a) * d * 0.52],
        ]
      })
      stems(arcs, 0.14, k.tint('rose', 0.6))
      const row = arcs.flatMap((c) => {
        const line = new T.CatmullRomCurve3(c.map((v) => new T.Vector3(...v)))
        return Array.from({ length: 9 }, (_, j): Spot => {
          const p = line.getPoint(0.46 + (0.54 * j) / 8)
          return { at: [p.x, p.y, p.z], size: 1.35 - j * 0.08, turn: random() * full }
        })
      })
      strew(heart, 'rose', row)
      strew(
        drop,
        'ivory',
        row.slice().filter((s) => s.size > 0.8),
      )
      return
    }
    case 'columbine': {
      mound(30, w * 0.5, h * 0.42)
      const heads = Array.from({ length: 10 }, (_, n): Spot => {
        const a = n * golden,
          r = 0.12 + 0.34 * random()
        return {
          at: [Math.cos(a) * w * r, h * (0.66 + random() * 0.32), Math.sin(a) * d * r],
          size: 1.15,
          face: [Math.cos(a), 0.15 + random() * 0.6, Math.sin(a)],
        }
      })
      stems(
        heads.map(({ at: [x, y, z] }) => [
          [x * 0.2, -1, z * 0.2],
          [x * 0.7, y * 0.6, z * 0.7],
          [x, y, z],
        ]),
        0.09,
      )
      strew(() => star(5, 0.26, 0.05), petals, heads)
      strew(
        () => star(5, 0.4, 0.75, 0.02),
        'ivory',
        heads.map((s) => ({ ...s, size: 0.62, turn: 0.63 })),
      )
      return
    }
    case 'gerbera': {
      mound(18, w * 0.52, h * 0.3, undefined, 0.42)
      const heads = Array.from({ length: 4 }, (_, n): Spot => {
        const a = n * golden + random()
        return {
          at: [Math.cos(a) * w * 0.26, h * (0.7 + 0.1 * n), Math.sin(a) * d * 0.26],
          size: 1.8,
          face: [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5 - 0.25],
        }
      })
      stems(
        heads.map(({ at: [x, y, z] }) => [
          [x * 0.2, -1, z * 0.2],
          [x * 0.8, y * 0.6, z * 0.8],
          [x, y, z],
        ]),
        0.13,
      )
      strew(() => star(20, 0.13, 0.08, 0.2), petals, heads)
      strew(() => new T.SphereGeometry(0.3, 10, 5).scale(1, 0.4, 1), k.tint('golden', 0.75), heads)
      return
    }
    case 'coralBells': {
      const leaves = Array.from({ length: some(44) }, (_, n): Spot => {
        const t = (n + 0.5) / 44,
          a = n * golden,
          r = 0.46 * Math.sqrt(t)
        return {
          at: [Math.cos(a) * w * r, h * (0.16 + 0.24 * (1 - t)) + random(), Math.sin(a) * d * r],
          size: w * (0.13 + random() * 0.04),
          face: [Math.cos(a) * t, 0.9, Math.sin(a) * t],
          turn: random() * full,
        }
      })
      strew(scallop, i.finish === 'cherry' ? 'burgundy' : i.finish, leaves)
      const wires = Array.from({ length: 9 }, (_, n): V3[] => {
        const a = n * golden,
          r = 0.12 + random() * 0.22,
          y = h * (0.78 + random() * 0.22)
        return [
          [Math.cos(a), 0, Math.sin(a)],
          [Math.cos(a) * w * r * 0.7, y * 0.6, Math.sin(a) * d * r * 0.7],
          [Math.cos(a) * w * r, y, Math.sin(a) * d * r],
        ]
      })
      stems(wires, 0.07, k.tint('rose', 0.6))
      strew(
        () => new T.IcosahedronGeometry(1, 0),
        k.tint('rose', 1.15),
        wires.flatMap(([, m, e]) =>
          Array.from({ length: some(9) }, (_, j) => {
            const t = 0.35 + (0.65 * j) / 8
            return {
              at: [
                m[0] + (e[0] - m[0]) * t + spread(0.7),
                m[1] + (e[1] - m[1]) * t,
                m[2] + (e[2] - m[2]) * t + spread(0.7),
              ] as V3,
              size: 0.24,
            }
          }),
        ),
      )
      return
    }
    case 'petunia': {
      // A row for a window box: mounds of flowers with trailing shoots over the front edge.
      const plants = Math.max(1, Math.round(w / 10))
      const tones = ['rose', 'iris', 'ivory'] as const
      const sets: Spot[][] = tones.map(() => [])
      for (let n = 0; n < plants; n++) {
        const x = ((n + 0.5) / plants - 0.5) * w
        mound(16, d * 0.8, h * 0.8, [x, 0, 0])
        for (let j = 0; j < some(17); j++) {
          const a = j * golden,
            r = Math.sqrt((j + 0.5) / 17)
          const face: V3 = [Math.cos(a) * r, 1.1 - r, Math.sin(a) * r - 0.2]
          sets[(n * 2 + (n % 4 === 3 ? 1 : 0)) % 3].push({
            at: [
              x + Math.cos(a) * r * 5.4,
              h * (0.95 - 0.42 * r * r) + spread(0.6),
              Math.sin(a) * r * d * 0.62,
            ],
            size: 1.15 + random() * 0.25,
            face,
            turn: random() * full,
          })
        }
      }
      for (const [n, tone] of tones.entries()) strew(() => star(5, 0.52, 0.22, 0.02), tone, sets[n])
      const n = some(w * 0.8)
      const leaf = foliage(k, g, 'leaves', n)
      const tiny: Spot[] = []
      for (let j = 0; j < n; j++) {
        const x = (random() - 0.5) * w,
          fall = random()
        leaf(
          x,
          1.5 - fall * 7,
          -d / 2 - 1 - random(),
          2.6,
          4,
          Math.PI + spread(0.8),
          2.4 + spread(0.4),
          spread(0.4),
          0.5 + random() * 0.4,
        )
        if (j % 2)
          tiny.push({
            at: [x + spread(1), 1 - fall * 8, -d / 2 - 2 - random()],
            size: 0.38,
            face: [spread(0.4), 0.3, -1],
          })
      }
      strew(() => star(5, 0.36, 0.1), 'blueberry', tiny)
      return
    }
    default: {
      // Bugloss, and any other airy perennial: a leafy mound under many small flowers.
      mound(40, w * 0.52, h * 0.6)
      const sprays = Array.from({ length: some(16) }, (_, n): V3 => {
        const r = 0.44 * Math.sqrt((n + 0.5) / 16)
        return [Math.cos(n * golden) * w * r, h * (0.78 + random() * 0.18), Math.sin(n * golden) * d * r]
      })
      stems(
        sprays.map(([x, y, z]) => [
          [x * 0.3, -1, z * 0.3],
          [x * 0.75, y * 0.6, z * 0.75],
          [x, y, z],
        ]),
        0.1,
      )
      strew(
        () => star(5, 0.36, 0.05),
        petals,
        sprays.flatMap(([x, y, z]) =>
          Array.from({ length: some(9) }, (): Spot => ({
            at: [x + spread(2.4), y + spread(1.8), z + spread(2.4)],
            size: 0.42,
            face: [spread(0.6), 1, spread(0.6)],
          })),
        ),
      )
    }
  }
}
