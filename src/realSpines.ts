import * as T from 'three'
import type { Item } from './model.ts'
import { Kit } from './surfaces.ts'

// Boxes, books and records as solid blocks. The front of each carries its own photographed spine;
// the top and sides take the colour of the spine's edge.
export function realSpines(k: Kit, g: T.Group, i: Item) {
  if (!i.spines?.length || !i.artwork) return false
  const face = k.geometry(`spine-fronts:${i.id}`, () => {
    const position: number[] = [],
      normal: number[] = [],
      uv: number[] = []
    for (const [x, y, back, w, h, , u0, v0, u1, v1] of i.spines!) {
      const z = i.d / 2 - 0.55 - back
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ]) {
        position.push(x + a * w, y + b * h, z)
        normal.push(0, 0, 1)
        uv.push(a ? u1 : u0, b ? v1 : v0)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    return geo
  })
  const body = k.geometry(`spine-bodies:${i.id}`, () => {
    const tone = new T.Color()
    const position: number[] = [],
      normal: number[] = [],
      uv: number[] = [],
      shade: number[] = []
    for (const [x, y, back, w, h, deep, , , , , edge] of i.spines!) {
      const depth = Math.min(deep, i.d - 1.2 - back)
      const box = new T.BoxGeometry(w * 0.985, h * 0.995, depth).toNonIndexed()
      box.translate(x + w / 2, y + h / 2, i.d / 2 - 0.57 - back - depth / 2)
      tone.setHex(edge, T.SRGBColorSpace).multiplyScalar(0.86)
      position.push(...box.attributes.position.array)
      normal.push(...box.attributes.normal.array)
      uv.push(...box.attributes.uv.array)
      for (let n = 0; n < box.attributes.position.count; n++) shade.push(tone.r, tone.g, tone.b)
      box.dispose()
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setAttribute('color', new T.Float32BufferAttribute(shade, 3))
    return geo
  })
  k.add(g, face, k.painting(i.artwork), 0, 0, 0)
  k.add(g, body, k.board(), 0, 0, 0)
  return true
}
