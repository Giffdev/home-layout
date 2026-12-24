import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Point } from './model.ts'
import { Kit, seeded } from './surfaces.ts'

type Options = {
  height: number
  depth?: number
  // Height of the ground in front of the wall. Buried blocks are left out.
  ground?: (p: Point) => number
  seed?: number
  // Height of the cap along a wall whose top falls away. The courses follow it, or are left out one by one.
  top?: (p: Point) => number
  steps?: boolean
  // Weathered color, as a multiple of the usual pale gray.
  tint?: [number, number, number]
  // How far each face bows out, in inches.
  bow?: number
  closed?: boolean
  // Weathered garden block has a finer face than the pale split stone in front of the house. Long blocks hold
  // back the planting bed, and small tumbled ones make the seat, the fire pit and the patio walls.
  // Faceted ones are split in three planes, with ribbed sides that leave a notch between neighbours. Round-faced
  // ones, a foot wide, hold back the ground beside the patio.
  // Stacked ones are split like the pale stone, five inches to a course with no separate cap.
  finish?: 'split' | 'garden' | 'tumbled' | 'facet' | 'round' | 'stack'
}
const sizes = {
  split: { course: 6, long: 16, cap: 2.6, slab: 21, joint: 0.16 },
  garden: { course: 5.8, long: 16, cap: 3, slab: 16.5, joint: 0.22 },
  tumbled: { course: 4.6, long: 8.2, cap: 3.4, slab: 12, joint: 0.2 },
  // The top course is a whole block.
  facet: { course: 8, long: 18, cap: 7.9, slab: 18, joint: 0.2 },
  round: { course: 4.3, long: 11.8, cap: 4.1, slab: 11.8, joint: 0.2 },
  stack: { course: 5, long: 16.5, cap: 4.8, slab: 16.5, joint: 0.3 },
}

// Split-face block in running bond along a plan curve, finished with a flat cap.
// One mesh per wall: the block-to-block shading is stored on its vertices.
export function blockWall(k: Kit, parent: T.Object3D, key: string, line: Point[], options: Options) {
  const {
    height,
    depth = 9,
    ground,
    seed = 11,
    top,
    steps,
    tint = [1, 0.99, 0.965],
    bow = 0,
    closed,
    finish = 'split',
  } = options
  const wall = k.geometry(`blocks:${key}`, () => {
    const curve = new T.CatmullRomCurve3(
      line.map((p) => new T.Vector3(p.x, 0, p.z)),
      closed,
    )
    const length = curve.getLength()
    const random = seeded(seed)
    const { course, long, slab, joint } = sizes[finish]
    const aging = finish !== 'split' && finish !== 'stack'
    const cap = Math.min(sizes[finish].cap, height * (finish === 'split' ? 0.2 : 0.5))
    const rows = Math.max(1, Math.round((height - cap) / course))
    const rise = (height - cap) / rows
    const at = (t: number, offset: number) => {
      const p = curve.getPointAt(t),
        v = curve.getTangentAt(t)
      return new T.Vector2(p.x + v.z * offset, -p.z + v.x * offset)
    }
    const parts: T.BufferGeometry[] = []
    const block = (
      from: number,
      to: number,
      near: number,
      far: number,
      y: number,
      h: number,
      tone: number,
      bulge = 0,
    ) => {
      const pieces = Math.max(bulge ? 4 : 2, Math.ceil(((to - from) * length) / 7))
      const facet = finish === 'facet' && tone > 1 ? Math.min(0.3, 3.1 / ((to - from) * length)) : 0
      const along = facet
        ? [0, facet, 0.5, 1 - facet, 1].map((s) => from + (to - from) * s)
        : Array.from({ length: pieces + 1 }, (_, n) => from + ((to - from) * n) / pieces)
      const swell = (t: number) => {
        const s = (t - from) / (to - from)
        return facet ? -2.7 * Math.max(0, 1 - Math.min(s, 1 - s) / facet) : bulge * 4 * s * (1 - s)
      }
      const outline = [...along.map((t) => at(t, near - swell(t))), ...along.reverse().map((t) => at(t, far))]
      // Tumbled blocks have worn edges.
      const worn = (finish === 'tumbled' || finish === 'round') && tone > 1 && !k.tabletWalk
      const part = new T.ExtrudeGeometry(new T.Shape(outline), {
        depth: worn ? h - 0.7 : h,
        bevelEnabled: worn,
        bevelThickness: 0.35,
        bevelSize: 0.35,
        bevelOffset: -0.35,
        bevelSegments: 1,
      })
      if (worn) part.translate(0, 0, 0.35)
      part.rotateX(-Math.PI / 2).translate(0, y, 0)
      const { uv, position } = part.attributes
      // Neighbouring blocks show different parts of the stone.
      const [du, dv] = finish === 'stack' ? [random() * 4, random() * 4] : [0, 0]
      for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) / 21 + du, uv.getY(n) / 21 + dv)
      const shade = new Float32Array(position.count * 3)
      const aged = aging && tone > 1 ? 1.34 + random() * 0.2 : tone
      const moss = aging ? random() * 0.07 : 0
      const paint = [tint[0] * aged * (1 - moss), tint[1] * aged, tint[2] * aged * (1 - moss * 2)]
      for (let n = 0; n < position.count; n++) shade.set(paint, n * 3)
      part.setAttribute('color', new T.BufferAttribute(shade, 3))
      parts.push(part)
    }
    // Rows of block under the cap at a point along the wall.
    const courses = (t: number) => {
      if (!steps || !top) return rows
      const p = curve.getPointAt(t)
      return Math.max(0, Math.min(rows, Math.round((top({ x: p.x, z: p.z }) - cap) / rise)))
    }
    // Level of the cap stone that lies over a point: each stone takes one level, read at its own middle.
    const stones = Math.max(1, Math.round(length / slab)),
      lap = (rows % 2) * 0.5
    const level = (t: number) => {
      const n = Math.floor(t * stones + lap)
      return courses((Math.max(0, (n - lap) / stones) + Math.min(1, (n + 1 - lap) / stones)) / 2)
    }
    for (let row = 0; row <= rows; row++) {
      const capped = row === rows,
        lid = capped && !['facet', 'round', 'stack'].includes(finish)
      const count = Math.max(1, Math.round(length / (capped ? slab : long)))
      const shift = lid ? 0 : (row % 2) * 0.5
      const y = row * rise,
        h = capped ? cap : rise - joint * 1.6
      for (let n = 0; n < count + shift; n++) {
        let from = Math.max(0, (n - shift) / count + joint / length),
          to = Math.min(1, (n + 1 - shift) / count - joint / length)
        if (to - from < 0.8 / length) continue
        if (ground) {
          const p = curve.getPointAt((from + to) / 2)
          // The ground slopes: a block may be buried at its middle and still show under its low end.
          if (y + h <= ground({ x: p.x, z: p.z }) - 1.5) continue
        }
        if (steps && !capped) {
          const [one, two] = [level(from + 2 / length), level(to - 2 / length)]
          if (row >= Math.max(one, two)) continue
          if (row >= Math.min(one, two)) {
            const mid = (n + 0.5 - shift) / count
            if (one > two) to = mid - joint / length
            else from = mid + joint / length
          }
        }
        const full = courses((from + to) / 2)
        // Each split face sits slightly proud of, or behind, its neighbours.
        const face = lid ? depth / 2 + 0.7 : depth / 2 - random() * 0.55
        block(
          from,
          to,
          -face,
          lid ? depth / 2 + 0.7 : depth / 2,
          capped ? full * rise : y,
          h,
          lid ? 1.5 + random() * 0.18 : 1.18 + random() * 0.42,
          lid ? 0 : bow,
        )
        // The top course needs the dark core behind its joints too, but not past the end of a step.
        if (steps && capped) {
          const joined = (t: number) => t > 0 && t < 1 && level(t) === full
          block(
            joined(from - 2 / length) ? from - joint / length : from + 0.5 / length,
            joined(to + 2 / length) ? to + joint / length : to - 0.5 / length,
            -depth / 2 + 1,
            depth / 2 - 1,
            full * rise,
            cap - 0.5,
            0.4,
          )
        }
        if (steps && !capped)
          block(
            Math.max(0, from - 0.002),
            Math.min(1, to + 0.002),
            -depth / 2 + 1,
            depth / 2 - 1,
            y,
            rise,
            0.4,
          )
      }
      // A recessed dark core stops daylight showing through the joints.
      const tuck = closed || !aging ? 0 : 2 / length,
        behind = finish === 'facet' ? 3.4 : 1
      if (!capped && !steps)
        block(tuck, 1 - tuck, -depth / 2 + behind, depth / 2 - 1, y, rise, aging ? 0.4 : 0.24)
    }
    const merged = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))
    for (const p of parts) p.dispose()
    if (top && !steps) {
      const { position } = merged.attributes
      for (let n = 0; n < position.count; n++)
        position.setY(n, position.getY(n) + top({ x: position.getX(n), z: position.getZ(n) }) - height)
    }
    return merged
  })
  return k.add(parent, wall, k.masonry(finish), 0, 0, 0)
}
