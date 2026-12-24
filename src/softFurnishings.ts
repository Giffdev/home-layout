import * as T from 'three'
import { Kit, type Tone } from './surfaces.ts'
import { sculpted } from './sculpted.ts'

// Cushions with settled seams and creases. Loose ones slump, wide ones are the sofa's back pillows,
// and `deep` is the overstuffed lounge seat.
export function cushion(
  k: Kit,
  g: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  material: T.Material,
  soft = false,
  deep = false,
) {
  const kind = deep
    ? 'lounge'
    : !soft
      ? 'box'
      : w / h > 1.45
        ? 'bolster'
        : (x + z) % 2 > 0.9
          ? 'pillow2'
          : 'pillow'
  const piece = k.add(g, sculpted(k, kind), material, x, y, z)
  piece.scale.set(w, h, d)
  return piece
}

// Upholstery sewn into channels, with a cross seam and a sunk button where the seams meet.
export function tufted(
  k: Kit,
  g: T.Object3D,
  at: [number, number, number],
  w: number,
  h: number,
  depth: number,
  channels: number,
  seam: number,
  material: T.Material,
) {
  const shape = k.geometry(`tufted:${w}:${h}:${depth}:${channels}:${seam}`, () => {
    const across = channels * (k.tabletWalk ? 6 : 10),
      up = k.tabletWalk ? 14 : 26
    const geo = new T.PlaneGeometry(w, h, across, up)
    const { position } = geo.attributes
    const puff = (t: number, power: number) => Math.pow(Math.max(0, 1 - Math.abs(2 * t - 1) ** power), 0.55)
    for (let n = 0; n < position.count; n++) {
      const u = position.getX(n) / w + 0.5,
        v = position.getY(n) / h + 0.5
      const c = (u * channels) % 1
      const row = v < seam ? v / seam : (v - seam) / (1 - seam)
      const swell = 0.3 + 0.7 * puff(c, 2.4) * (0.42 + 0.58 * puff(row, 3.6))
      // Roll over at the outer edge so the panel closes against the frame behind it.
      const rim = Math.min(1, Math.min(u * w, (1 - u) * w, v * h, (1 - v) * h) / 1.7)
      position.setZ(n, depth * swell * Math.sqrt(Math.max(0, 1 - (1 - rim) ** 2)))
    }
    geo.computeVertexNormals()
    return geo
  })
  return k.add(g, shape, material, ...at)
}

export function throwBlanket(k: Kit, g: T.Group, w: number, h: number, d: number) {
  const blanket = k.geometry('herringbone-throw', () => {
    const fabric = new T.PlaneGeometry(1, 1, 32, 44)
    const pos = fabric.attributes.position
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j),
        t = 0.5 - pos.getY(j)
      const fold = Math.cos(x * 28 + t) * 0.014 + 0.008 * Math.cos(x * 58 - t * 3)
      const y =
        t < 0.31
          ? 0.675 + t * 1.004
          : t < 0.66
            ? 0.986 + 0.033 * Math.sin(((t - 0.31) * Math.PI) / 0.35)
            : 0.986 - (t - 0.66) * 0.84
      const z =
        t < 0.31
          ? -0.099 - t * 0.108
          : t < 0.66
            ? -0.132 - (t - 0.31) * 1.02
            : -0.489 - 0.018 * Math.sin(((t - 0.66) * Math.PI) / 0.34)
      pos.setXYZ(j, x * 0.67, y + fold * 0.7 + 0.012 * Math.sin(6 * x), z + fold)
    }
    fabric.computeVertexNormals()
    return fabric
  })
  if (!k.shades.has('throw')) {
    const material = new T.MeshStandardMaterial({
      map: k.texture('chevron', 2, 2.3),
      normalMap: k.texture('weaveN', 1.35, 1.35),
      roughness: 0.97,
      side: T.DoubleSide,
    })
    k.shades.set('throw', material)
  }
  k.add(g, blanket, k.shades.get('throw')!, 0, 0, 0).scale.set(w, h, d)
}

export function pleats(
  k: Kit,
  g: T.Group,
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
  tone: Tone,
  pleats: number,
) {
  const shape = k.geometry(`drapery-${pleats}`, () => {
    const geo = new T.PlaneGeometry(1, 1, pleats * 7, 12)
    const pos = geo.attributes.position
    for (let j = 0; j < pos.count; j++) {
      const u = pos.getX(j),
        v = pos.getY(j)
      const a = 2 * Math.PI * u * pleats + 0.71 * Math.sin(u * 13) * v
      pos.setXYZ(
        j,
        u * (1.002 - 0.061 * v),
        v + 0.004 * Math.cos(2 * a) * (0.5 - v),
        Math.sin(a) + 0.192 * Math.cos(a * 2 - 0.42),
      )
    }
    geo.computeVertexNormals()
    return geo
  })
  const key = `fold-${tone}`
  if (!k.shades.has(key)) {
    const material = k.mat(tone, true).clone()
    material.side = T.DoubleSide
    k.shades.set(key, material)
  }
  k.add(g, shape, k.shades.get(key)!, x, y, z).scale.set(
    width,
    height,
    Math.min((width / pleats) * 0.44, 1.8),
  )
}
