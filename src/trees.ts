// The four kinds of tree in the back yard. Trunks and limbs are one swept shape with bark laid in inches,
// and the leaves are curved sheets set along the twigs.
import * as T from 'three'
import type { Item } from './model.ts'
import { foliage } from './planting.ts'
import { Kit, seeded } from './surfaces.ts'
import { linear, type RGB } from './yard.ts'

type Look = { bark: RGB; moss: number; around: number }

class Bark {
  private readonly position: number[] = []
  private readonly uv: number[] = []
  private readonly color: number[] = []
  private readonly index: number[] = []
  private readonly look: Look
  constructor(look: Look) {
    this.look = look
  }
  // A limb through the given points. Radii are read along it, and the flute shapes its outline.
  limb(
    path: T.Vector3[],
    radii: number[],
    sides: number,
    rows: number,
    flute?: (a: number, y: number) => number,
  ) {
    const curve = new T.CatmullRomCurve3(path)
    const start = this.position.length / 3
    const long = curve.getLength()
    const [red, green, blue] = linear(this.look.bark, 1.7)
    const wide = Math.max(1, Math.round((2 * Math.PI * radii[0]) / this.look.around))
    const side = new T.Vector3(1, 0, 0),
      other = new T.Vector3()
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      const p = curve.getPoint(t),
        dir = curve.getTangent(t)
      side.addScaledVector(dir, -side.dot(dir)).normalize()
      other.crossVectors(dir, side)
      const at = t * (radii.length - 1),
        n = Math.min(Math.floor(at), radii.length - 2)
      const r = radii[n] + (radii[n + 1] - radii[n]) * (at - n)
      for (let q = 0; q <= sides; q++) {
        const a = (q / sides) * Math.PI * 2
        const reach = r * (flute ? flute(a, p.y) : 1)
        const c = Math.cos(a) * reach,
          s = Math.sin(a) * reach
        this.position.push(
          p.x + side.x * c + other.x * s,
          p.y + side.y * c + other.y * s,
          p.z + side.z * c + other.z * s,
        )
        this.uv.push((q / sides) * wide, (t * long) / (this.look.around * 1.4))
        // Moss gathers low down and on the side away from the sun.
        const moss =
          this.look.moss *
          Math.exp(-Math.max(0, p.y) / 60) *
          (0.55 + 0.45 * Math.sin(a + 0.6 + Math.sin(p.y / 13)))
        const shade = 0.9 + 0.13 * Math.sin(a * 3 + p.y / 9) * Math.sin(p.y / 23)
        this.color.push(
          red * shade * (1 - 0.45 * moss),
          green * shade * (1 + 0.12 * moss),
          blue * shade * (1 - 0.72 * moss),
        )
      }
    }
    const ring = sides + 1
    for (let j = 0; j < rows; j++)
      for (let q = 0; q < sides; q++) {
        const a = start + j * ring + q,
          b = a + ring
        this.index.push(a, a + 1, b, a + 1, b + 1, b)
      }
    return curve
  }
  mesh(k: Kit, g: T.Group, key: string, material: T.Material) {
    const shape = k.geometry(`bark:${key}`, () => {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(this.position, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
      geo.setAttribute('color', new T.Float32BufferAttribute(this.color, 3))
      geo.setIndex(this.index)
      geo.computeVertexNormals()
      return geo
    })
    return k.add(g, shape, material, 0, 0, 0)
  }
}
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)

// A branch over a roof is lifted clear of it. One that could only get there by a sharp bend is left out.
function clearBranch(points: T.Vector3[], over: Kit['roofAt']) {
  if (!over) return true
  const curve = new T.CatmullRomCurve3(points)
  let lift = 0
  for (let n = 2; n <= 12; n++) {
    const p = curve.getPoint(n / 12)
    lift = Math.max(lift, over(p.x, p.z) + 7 - p.y)
  }
  if (lift <= 0) return true
  const [from, to] = [points[0], points[points.length - 1]]
  if (lift > Math.hypot(to.x - from.x, to.z - from.z) * 0.5) return false
  for (const p of points.slice(1)) p.y += lift
  return true
}
// Fronds lie flatter over a roof, or shrink beside a wall, until they no longer pass through it.
function clearFronds(put: ReturnType<typeof foliage>, over: Kit['roofAt']): typeof put {
  if (!over) return put
  return (x, y, z, w, h, yaw, pitch, roll, light) => {
    const fits = (size: number, tilt: number) =>
      [0.4, 0.7, 1].every((t) => {
        const out = h * size * t * Math.sin(pitch + tilt)
        return (
          y + h * size * t * Math.cos(pitch + tilt) >
          over(x + Math.sin(yaw) * out, z + Math.cos(yaw) * out) + 1
        )
      })
    if (y < over(x, z) + 1) return
    const way = [
      [1, 0],
      [1, -0.5],
      [0.8, -0.9],
      [0.6, -1.2],
      [0.4, 0],
    ].find(([size, tilt]) => fits(size, tilt))
    if (way) put(x, y, z, w * way[0], h * way[0], yaw, pitch + way[1], roll, light)
  }
}

export function yardTree(
  k: Kit,
  g: T.Group,
  i: Item,
  lie?: Parameters<Kit['shadow']>[6],
  over?: Kit['roofAt'],
) {
  const random = seeded(Math.round(i.x + i.z * 3) + 40)
  const r = Math.min(i.w, i.d) / 2
  const spread = (i.canopy ?? i.w * 6) / 2
  const tall = i.h
  const few = k.tabletWalk ? 0.5 : 1
  const flared = (much: number, high: number, lobes: number) => (a: number, y: number) =>
    1 +
    Math.exp(-Math.max(0, y + 2) / high) *
      (much + much * 0.3 * Math.sin(a * lobes + 1) + much * 0.16 * Math.sin(a * (lobes + 4))) +
    0.03 * Math.sin(a * (lobes * 2 + 1) + y / 40)
  k.shadow(g, 0, 0.62, 0, r * 4.4, r * 4.4, lie)
  if (i.species === 'redCedar') {
    // Broad fluted foot, stringy bark, and flat fronds that hang from drooping branches.
    const bark = new Bark({ bark: [118, 97, 84], moss: 0.22, around: 21 })
    const trunk = bark.limb(
      [v(0, -9, 0), v(1, tall * 0.3, -2), v(-1, tall * 0.65, 1), v(0, tall, 0)],
      [r, r * 0.86, r * 0.6, r * 0.32, 1],
      30,
      34,
      flared(0.62, 17, 5),
    )
    const count = Math.round(84 * few + 12),
      each = k.tabletWalk ? 12 : 27
    const frond = clearFronds(foliage(k, g, 'cedarSpray', count * each * 2), over)
    for (let n = 0; n < count; n++) {
      const t = (n + random() * 0.8) / count
      const y = 132 + (tall - 140) * t ** 1.08,
        a = n * 2.4 + random() * 0.8
      const from = trunk.getPoint((y + 9) / (tall + 9))
      const reach = spread * (0.34 + 0.66 * (1 - t)) * (0.72 + 0.34 * random()) * (t > 0.9 ? 0.6 : 1)
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const sag = reach * (0.2 + 0.13 * random())
      const way = [
        from,
        v(from.x + c * reach * 0.4, y + reach * 0.03 - sag * 0.22, from.z + s * reach * 0.4),
        v(from.x + c * reach * 0.78, y - sag * 0.86, from.z + s * reach * 0.78),
        v(from.x + c * reach, y - sag * 0.92, from.z + s * reach),
      ]
      if (!clearBranch(way, over)) continue
      const arm = bark.limb(way, [Math.max(0.6, reach * 0.011), reach * 0.007, 0.3], 6, 6)
      for (let j = 0; j < each; j++) {
        const u = 0.16 + (0.86 * (j + random() * 0.6)) / each
        const p = arm.getPoint(Math.min(1, u))
        for (const side of [-1, 1]) {
          const size = (16 + random() * 11) * (1.12 - 0.3 * u) * (0.8 + 0.2 * (1 - t))
          frond(
            p.x + (random() - 0.5) * 9,
            p.y + 0.5 - random() * 5,
            p.z + (random() - 0.5) * 9,
            size * 0.9,
            size * 1.25,
            Math.PI / 2 - a + side * (0.62 + random() * 0.6) * (u > 0.93 ? 0.3 : 1),
            2.05 + random() * 0.85,
            side * 0.3 + (random() - 0.5) * 0.8,
            (0.42 + random() * 0.85) * (0.84 + 0.3 * u) + t * 0.14,
          )
        }
      }
    }
    bark.mesh(k, g, i.id, k.bark('strings'))
    return
  }
  if (i.species === 'weepingCherry') {
    // Short trunk, a few arching limbs, and long leafy twigs hanging almost to the ground.
    const bark = new Bark({ bark: [134, 122, 118], moss: 0.3, around: 24 })
    const fork = tall * 0.4
    bark.limb(
      [v(0, -7, 0), v(0.6, fork * 0.5, -0.8), v(-0.4, fork + 4, 0.6)],
      [r * 1.12, r, r * 0.94],
      18,
      14,
      flared(0.34, 9, 4),
    )
    const limbs = 9,
      hang = Math.round(34 * few + 6)
    const strand = clearFronds(foliage(k, g, 'weeping', limbs * (hang * 2 + 26)), over)
    for (let n = 0; n < limbs; n++) {
      const a = n * 2.4 + random() * 0.6
      const out = spread * (0.62 + 0.36 * random()) * (n % 3 === 2 ? 0.62 : 1),
        up = tall * (0.78 + 0.2 * random())
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const limb = bark.limb(
        [
          v(0, fork - 5, 0),
          v(c * out * 0.2, fork + (up - fork) * 0.5, s * out * 0.2),
          v(c * out * 0.5, up, s * out * 0.5),
          v(c * out * 0.82, up - tall * 0.05, s * out * 0.82),
          v(c * out, up - tall * 0.2, s * out),
        ],
        [r * 0.52, r * 0.4, r * 0.26, r * 0.14, 0.4],
        8,
        14,
      )
      // Young shoots over the top, before they bend down.
      for (let j = 0; j < 26; j++) {
        const p = limb.getPoint(0.24 + 0.68 * random())
        const size = 15 + random() * 15
        strand(
          p.x,
          p.y,
          p.z,
          size * 0.8,
          size,
          random() * 6.28,
          0.3 + random() * 1.3,
          random() - 0.5,
          0.8 + random() * 0.6,
        )
      }
      for (let j = 0; j < hang; j++) {
        const u = 0.3 + 0.7 * ((j + random()) / hang)
        const p = limb.getPoint(Math.min(1, u))
        const far = (random() - 0.5) * spread * 0.62
        const px = p.x - s * far,
          pz = p.z + c * far
        const py = p.y - Math.abs(far) * 0.32 + 3
        // Most twigs stop at head height. A few hang lower.
        const drop = Math.min(
          py - (random() < 0.12 ? 34 : 62) - random() * 20,
          tall * (0.26 + random() * 0.3),
        )
        if (drop < 14) continue
        const yaw = random() * 6.28
        for (const turn of [0, 1.57])
          strand(
            px,
            py,
            pz,
            15 + random() * 9,
            drop,
            yaw + turn,
            Math.PI - 0.06 - random() * 0.12,
            (random() - 0.5) * 0.1,
            0.66 + random() * 0.6,
          )
      }
    }
    bark.mesh(k, g, i.id, k.bark('furrows'))
    return
  }
  if (i.species === 'conifer') {
    const bark = new Bark({ bark: [130, 116, 108], moss: 0.34, around: 24 })
    bark.limb(
      [v(0, -7, 0), v(1, tall * 0.5, 1), v(0, tall, 0)],
      [r, r * 0.8, r * 0.45, 0.8],
      14,
      16,
      flared(0.3, 10, 4),
    )
    const count = Math.round(80 * few + 10),
      each = k.tabletWalk ? 6 : 9
    const sprig = clearFronds(foliage(k, g, 'cedarSpray', count * each), over)
    for (let n = 0; n < count; n++) {
      const t = (n + random()) / count,
        a = n * 2.4 + random() * 0.62
      const reach = spread * (0.2 + 0.86 * (1 - t)) * (0.76 + 0.3 * random())
      const y = tall * (0.24 + 0.74 * t)
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const arm = bark.limb(
        [
          v(0, y, 0),
          v(c * reach * 0.5, y - reach * 0.1, s * reach * 0.5),
          v(c * reach, y - reach * 0.26, s * reach),
        ],
        [Math.max(0.5, reach * 0.016), 0.3],
        4,
        3,
      )
      for (let j = 0; j < each; j++) {
        const u = 0.22 + (0.8 * (j + random() * 0.5)) / each
        const p = arm.getPoint(Math.min(1, u))
        const size = (27 + random() * 16) * (1.1 - 0.3 * u) * (0.72 + 0.4 * (1 - t))
        const side = j % 2 ? 1 : -1
        sprig(
          p.x,
          p.y,
          p.z,
          size,
          size * 1.1,
          Math.PI / 2 - a + side * (u > 0.9 ? 0.1 : 0.5 + random() * 0.6),
          1.5 + random() * 0.55 - (t > 0.95 ? 0.7 : 0),
          (random() - 0.5) * 0.8,
          0.42 + random() * 0.5 + t * 0.3,
        )
      }
    }
    bark.mesh(k, g, i.id, k.bark('furrows'))
    return
  }
  // Tall maple: a bare furrowed trunk with moss at its foot, forking well above head height.
  const bark = new Bark({ bark: [172, 158, 142], moss: 0.42, around: 36 })
  const lean = 7
  const trunk = bark.limb(
    [v(0, -9, 0), v(1, tall * 0.2, 1), v(lean * 0.6, tall * 0.42, -2), v(lean, tall * 0.72, 0)],
    [r, r * 0.92, r * 0.78, r * 0.5, r * 0.2],
    26,
    30,
    flared(0.42, 13, 5),
  )
  const limbs = Math.round(15 * few + 5),
    sprays = k.tabletWalk ? 9 : 15
  const leaf = clearFronds(foliage(k, g, 'leaves', limbs * 4 * sprays), over)
  for (let n = 0; n < limbs; n++) {
    const t = n / (limbs - 1),
      a = n * 2.4 + random() * 0.5
    const from = trunk.getPoint(0.5 + 0.48 * t)
    const out = spread * (0.6 + 0.36 * Math.sin(Math.PI * (0.25 + 0.6 * t))) * (0.8 + 0.26 * random()),
      up = tall * (0.12 + 0.12 * random()) * (1.25 - t * 0.45)
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const limb = bark.limb(
      [
        from,
        v(from.x + c * out * 0.34, from.y + up * 0.62, from.z + s * out * 0.34),
        v(from.x + c * out * 0.7, from.y + up, from.z + s * out * 0.7),
        v(from.x + c * out, from.y + up * 0.94, from.z + s * out),
      ],
      [r * 0.34 * (1 - t * 0.5), r * 0.2, r * 0.11, 0.6],
      7,
      8,
    )
    for (let j = 0; j < 4; j++) {
      const u = 0.42 + 0.19 * j
      const p = limb.getPoint(u)
      const b = a + (j % 2 ? 1 : -1) * (0.5 + random() * 0.6),
        far = out * (0.24 + random() * 0.2)
      const tip = v(p.x + Math.cos(b) * far, p.y + far * (0.1 + random() * 0.5), p.z + Math.sin(b) * far)
      bark.limb([p, tip], [r * 0.09, 0.4], 5, 2)
      for (let q = 0; q < sprays; q++) {
        const w = random()
        const size = spread * (0.13 + random() * 0.12)
        leaf(
          p.x + (tip.x - p.x) * w + (random() - 0.5) * 26,
          p.y + (tip.y - p.y) * w + (random() - 0.5) * 20,
          p.z + (tip.z - p.z) * w + (random() - 0.5) * 26,
          size,
          size,
          random() * 6.28,
          0.5 + random() * 1.7,
          (random() - 0.5) * 1.4,
          0.6 + random() * 0.62 + t * 0.2,
        )
      }
    }
  }
  bark.mesh(k, g, i.id, k.bark('furrows'))
}
