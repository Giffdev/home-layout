import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Kit, Tone } from './surfaces.ts'

type Finish = Tone | T.Material
// The glass of a mirror or a screen. In Walk a live reflection of the room is laid exactly over it, so it is kept
// out of the merged surfaces, which take only what casts a shadow.
export const reflecting = 'reflecting'
export function reflects(glass: T.Mesh) {
  glass.name = reflecting
  glass.castShadow = false
}
export type V3 = [number, number, number]

const plain = (position: number[], index?: number[]) => {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2))
  if (index) geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

// A door or drawer front as nested rectangles: how far in from the edge, and how deep.
// The face is at z = 0 and everything behind it is negative, so mouldings catch the light.
export type Step = [inset: number, z: number]
export function molded(k: Kit, w: number, h: number, steps: Step[], open = false) {
  return k.geometry(`mold:${w.toFixed(2)}:${h.toFixed(2)}:${steps.flat().join()}:${open}`, () => {
    const position: number[] = []
    const ring = ([inset, z]: Step) => {
      const a = w / 2 - inset,
        b = h / 2 - inset
      return [
        [-a, -b, z],
        [a, -b, z],
        [a, b, z],
        [-a, b, z],
      ]
    }
    const quad = (a: number[], b: number[], c: number[], d: number[]) =>
      position.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (let n = 1; n < steps.length; n++) {
      const o = ring(steps[n - 1]),
        i = ring(steps[n])
      for (let j = 0; j < 4; j++) quad(o[j], o[(j + 1) % 4], i[(j + 1) % 4], i[j])
    }
    if (!open) {
      const [a, b, c, d] = ring(steps[steps.length - 1])
      quad(a, b, c, d)
    }
    return plain(position)
  })
}

// A solid from stacked outlines, or a basin when they are listed from the rim down.
// Squareness 2 is an ellipse, higher is boxier. The half behind z can have a depth and squareness of its own.
export type Slice = {
  y: number
  w: number
  d: number
  x?: number
  z?: number
  p?: number
  back?: [depth: number, squareness: number]
}
export function loft(k: Kit, key: string, slices: Slice[], round = 40) {
  return k.geometry(`loft:${key}`, () => {
    const position: number[] = [],
      index: number[] = []
    const around = k.tabletWalk ? Math.ceil(round * 0.65) : round
    for (const { y, w, d, x = 0, z = 0, p = 2, back } of slices)
      for (let n = 0; n < around; n++) {
        const a = (n / around) * Math.PI * 2
        const c = Math.cos(a),
          s = Math.sin(a)
        const [half, e] = back && s < 0 ? back : [d / 2, p]
        const r = (Math.abs(c) ** e + Math.abs(s) ** e) ** (-1 / e)
        position.push(x + (w / 2) * r * c, y, z + half * r * s)
      }
    for (let j = 1; j < slices.length; j++)
      for (let n = 0; n < around; n++) {
        const a = (j - 1) * around + n,
          b = (j - 1) * around + ((n + 1) % around)
        const c = a + around,
          e = b + around
        index.push(a, c, b, b, c, e)
      }
    return plain(position, index)
  })
}

// A flat plate with a rounded opening in it, lying in the XZ plane with its top at y = 0.
export function pierced(
  k: Kit,
  key: string,
  w: number,
  d: number,
  thick: number,
  holes: { x: number; z: number; w: number; d: number; r: number }[],
  radius = 0.2,
) {
  return k.geometry(`pierced:${key}`, () => {
    const outline = (path: T.Path, x: number, y: number, a: number, b: number, r: number) => {
      path.moveTo(x - a + r, y - b)
      path.lineTo(x + a - r, y - b)
      path.absarc(x + a - r, y - b + r, r, -Math.PI / 2, 0, false)
      path.lineTo(x + a, y + b - r)
      path.absarc(x + a - r, y + b - r, r, 0, Math.PI / 2, false)
      path.lineTo(x - a + r, y + b)
      path.absarc(x - a + r, y + b - r, r, Math.PI / 2, Math.PI, false)
      path.lineTo(x - a, y - b + r)
      path.absarc(x - a + r, y - b + r, r, Math.PI, Math.PI * 1.5, false)
    }
    const shape = new T.Shape()
    outline(shape, 0, 0, w / 2, d / 2, radius)
    for (const h of holes) {
      const hole = new T.Path()
      outline(hole, h.x, -h.z, h.w / 2, h.d / 2, h.r)
      shape.holes.push(hole)
    }
    return new T.ExtrudeGeometry(shape, {
      depth: thick - 0.12,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelOffset: -0.06,
      bevelSegments: 2,
      curveSegments: 8,
    })
      .translate(0, 0, -thick + 0.06)
      .rotateX(-Math.PI / 2)
  })
}

export function tube(k: Kit, key: string, points: V3[], r: number, steps = 24, sides = 10) {
  return k.geometry(
    `tube:${key}`,
    () =>
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        steps,
        r,
        k.tabletWalk ? 6 : sides,
        false,
      ),
  )
}

// A bar with a rounded section that changes along its way: `w` across, `t` through. Without a fixed direction the
// width lies in the upright plane of the bar, as in a chair back. A closed bar joins its ends.
export type Station = { at: V3; w: number; t: number }
export function swept(k: Kit, key: string, stations: Station[], across?: V3, closed = false) {
  return k.geometry(`swept:${key}`, () => {
    const path = new T.CatmullRomCurve3(
      stations.map((s) => new T.Vector3(...s.at)),
      closed,
      'catmullrom',
      0.5,
    )
    const spans = stations.length - (closed ? 0 : 1),
      steps = spans * (k.tabletWalk ? 3 : 5),
      round = k.tabletWalk ? 10 : 16
    const position: number[] = [],
      index: number[] = []
    const out = new T.Vector3(),
      depth = new T.Vector3()
    for (let j = 0; j <= steps; j++) {
      const u = (j / steps) * spans,
        n = Math.min(Math.floor(u), spans - 1),
        f = u - n
      const [a, b] = [stations[n], stations[(n + 1) % stations.length]]
      const at = path.getPoint(j / steps),
        ahead = path.getTangent(j / steps)
      if (across)
        out
          .set(...across)
          .addScaledVector(ahead, -ahead.dot(out))
          .normalize()
      else out.set(ahead.y, -ahead.x, 0).normalize()
      depth.crossVectors(ahead, out).normalize()
      const w = a.w + (b.w - a.w) * f,
        t = a.t + (b.t - a.t) * f
      for (let q = 0; q < round; q++) {
        const angle = (q / round) * Math.PI * 2
        const [c, s] = [Math.cos(angle), Math.sin(angle)]
        const r = (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (-1 / 3.2) / 2
        const p = at
          .clone()
          .addScaledVector(out, w * r * c)
          .addScaledVector(depth, t * r * s)
        position.push(p.x, p.y, p.z)
      }
    }
    for (let j = 0; j < steps; j++)
      for (let q = 0; q < round; q++) {
        const a = j * round + q,
          b = j * round + ((q + 1) % round)
        index.push(a, b, a + round, b, b + round, a + round)
      }
    if (!closed)
      for (const [ring, turn] of [
        [0, -1],
        [steps, 1],
      ]) {
        const mid = position.length / 3
        const p = stations[ring ? stations.length - 1 : 0].at
        position.push(...p)
        for (let q = 0; q < round; q++) {
          const [a, b] = [ring * round + q, ring * round + ((q + 1) % round)]
          index.push(mid, ...(turn > 0 ? [a, b] : [b, a]))
        }
      }
    return plain(position, index)
  })
}

// Many copies of one small shape as a single mesh.
export function gather(k: Kit, key: string, make: () => T.BufferGeometry, at: [V3, V3?][]) {
  return k.geometry(`gather:${key}`, () => {
    const one = make()
    const source = one.index ? one.toNonIndexed() : one
    const matrix = new T.Matrix4()
    const all = at.map(([[x, y, z], [a, b, c] = [1, 1, 1]]) =>
      source.clone().applyMatrix4(matrix.makeScale(a, b, c).setPosition(x, y, z)),
    )
    return mergeGeometries(all)!
  })
}

export function barPull(
  k: Kit,
  g: T.Object3D,
  x: number,
  y: number,
  z: number,
  length: number,
  tall = false,
) {
  for (const end of [-1, 1]) {
    const a = end * (length / 2 - 0.22)
    k.box(g, x + (tall ? 0 : a), y + (tall ? a : 0), z + 0.5, 0.42, 0.42, 1, 'steel', 0.05)
  }
  k.box(g, x, y, z + 1.12, tall ? 0.46 : length, tall ? length : 0.46, 0.4, 'steel', 0.08)
}

export function knob(k: Kit, g: T.Object3D, x: number, y: number, z: number, r = 0.6, tone: Tone = 'steel') {
  const shape = k.geometry('pull-knob', () =>
    new T.LatheGeometry(
      [
        [0.42, 0],
        [0.4, 0.18],
        [0.3, 0.35],
        [0.34, 0.9],
        [0.9, 1.25],
        [1, 1.5],
        [0.86, 1.72],
        [0, 1.8],
      ].map(([a, b]) => new T.Vector2(a, b)),
      20,
    ).rotateX(Math.PI / 2),
  )
  k.add(g, shape, tone, x, y, z).scale.setScalar(r)
}

// Cloth hung over a bar: down the back, over the top and down the front, with soft folds that
// loosen toward the hem.
export function draped(
  k: Kit,
  g: T.Object3D,
  key: string,
  at: V3,
  w: number,
  front: number,
  back: number,
  material: Finish,
  folds = 3,
) {
  const shape = k.geometry(`drape:${key}`, () => {
    const across = k.tabletWalk ? 14 : 26,
      down = k.tabletWalk ? 20 : 34
    const r = 0.75
    const total = front + back + Math.PI * r
    const position: number[] = [],
      index: number[] = []
    const point = (u: number, t: number, out: number): V3 => {
      const s = t * total
      const loose = s < back ? (back - s) / back : s > total - front ? (s - total + front) / front : 0
      const wave =
        loose * (0.78 * Math.sin(u * folds * 6.28 + 0.8) + 0.34 * Math.sin(u * folds * 11.1 + s * 0.09))
      const lean = 0.5 * loose * loose
      const x = (u - 0.5) * w * (1 - 0.035 * loose) + 0.16 * Math.sin(s * 0.5 + u * 3) * loose
      if (s < back) return [x, s - back, -r - out - lean * 0.2 + wave * 0.4]
      if (s > total - front) return [x, -(s - total + front), r + out + lean + wave]
      const a = (s - back) / r
      return [x, Math.sin(a) * (r + out), -Math.cos(a) * (r + out)]
    }
    const sheet = (out: number, flip: boolean) => {
      const base = position.length / 3
      for (let j = 0; j <= down; j++)
        for (let n = 0; n <= across; n++) position.push(...point(n / across, j / down, out))
      for (let j = 0; j < down; j++)
        for (let n = 0; n < across; n++) {
          const a = base + j * (across + 1) + n,
            b = a + 1,
            c = a + across + 1,
            e = c + 1
          if (flip) index.push(a, b, c, b, e, c)
          else index.push(a, c, b, b, c, e)
        }
    }
    sheet(0.34, false)
    sheet(0, true)
    const n = across + 1,
      half = (down + 1) * n
    const edge = (a: number, b: number) => index.push(a, b, a + half, b, b + half, a + half)
    for (let j = 0; j < down; j++) {
      edge(j * n, (j + 1) * n)
      edge((j + 1) * n + across, j * n + across)
    }
    for (let j = 0; j < across; j++) {
      edge(j + 1, j)
      edge(down * n + j, down * n + j + 1)
    }
    return plain(position, index)
  })
  return k.add(g, shape, material, ...at)
}

// A curtain gathered to one side. Texture runs along the cloth, so a printed pattern bunches in the folds.
export function gathered(
  k: Kit,
  g: T.Object3D,
  key: string,
  at: V3,
  w: number,
  h: number,
  material: Finish,
  folds: number,
  depth: number,
  // How far the hem swings back from the rail, such as into a tub.
  tuck = 0,
) {
  const shape = k.geometry(`gathered:${key}`, () => {
    const across = folds * (k.tabletWalk ? 7 : 12),
      down = 14
    const position: number[] = [],
      uv: number[] = [],
      index: number[] = []
    for (let j = 0; j <= down; j++) {
      const v = j / down
      let run = 0,
        last: V3 | undefined
      for (let n = 0; n <= across; n++) {
        const u = n / across
        // Uneven folds: some deep, some shallow, and drifting a little on the way down.
        const t = u * folds + 0.22 * Math.sin(u * folds * 1.9 + 1) + 0.12 * v * Math.sin(u * 9)
        const size = depth * (0.72 + 0.28 * Math.sin(u * folds * 2.7 + 0.6)) * (0.62 + 0.38 * v)
        const p: V3 = [
          (u - 0.5) * w * (0.94 + 0.09 * v) + 0.22 * size * Math.sin(t * 4 * Math.PI),
          -v * h,
          size * Math.cos(t * 2 * Math.PI) +
            0.1 * size * Math.cos(t * 5 * Math.PI) -
            tuck * Math.min(1, v * 1.35) ** 2,
        ]
        if (last) run += Math.hypot(p[0] - last[0], p[2] - last[2])
        last = p
        position.push(...p)
        uv.push(run / 48, (h - v * h) / 48)
      }
    }
    for (let j = 0; j < down; j++)
      for (let n = 0; n < across; n++) {
        const a = j * (across + 1) + n,
          b = a + 1,
          c = a + across + 1
        index.push(a, c, b, b, c, c + 1)
      }
    const geo = plain(position, index)
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    return geo
  })
  return k.add(g, shape, material, ...at)
}

// Tile laid in real inches on an upright panel, so the pattern keeps its size on every wall.
export function tiled(
  k: Kit,
  g: T.Object3D,
  at: V3,
  w: number,
  h: number,
  material: T.Material,
  size: [number, number],
  shift: [number, number] = [0, 0],
) {
  const shape = k.geometry(`tiled:${w}:${h}:${size}:${shift}`, () => {
    const plane = new T.PlaneGeometry(w, h)
    const { uv, position } = plane.attributes
    for (let n = 0; n < uv.count; n++)
      uv.setXY(
        n,
        (position.getX(n) + w / 2 + shift[0]) / size[0],
        (position.getY(n) + h / 2 + shift[1]) / size[1],
      )
    return plane
  })
  return k.add(g, shape, material, ...at)
}
