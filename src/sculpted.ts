import * as T from 'three'
import packed from './sculpted.json' with { type: 'json' }
import type { Kit } from './surfaces.ts'

// Shapes made outside the app: cushions settled by a cloth simulation, and scanned plants (CC0, Poly Haven).
// Positions are 16-bit, one unit across for cushions and one unit tall for plants.
type Shape = keyof typeof packed
export type Species = 'philodendron' | 'ficus' | 'birdsnest' | 'calathea'
export const speciesSize = (name: Species) => packed[name].size

const bytes = (text: string) => {
  const raw = atob(text)
  const out = new Uint8Array(raw.length)
  for (let n = 0; n < raw.length; n++) out[n] = raw.charCodeAt(n)
  return out.buffer
}

export function sculpted(k: Kit, name: Shape) {
  return k.geometry(`sculpted:${name}`, () => {
    const source = packed[name]
    const points = new Int16Array(bytes(source.v))
    const position = new Float32Array(points.length)
    for (let n = 0; n < points.length; n++) position[n] = (points[n] / 32767) * source.span
    const uv = new Float32Array((points.length / 3) * 2)
    if ('u' in source) {
      const corners = new Uint16Array(bytes(source.u))
      for (let n = 0; n < corners.length; n++) uv[n] = corners[n] / 65535
    } else
      // Cushions carry a print straight across both faces.
      for (let n = 0; n < uv.length / 2; n++) {
        uv[n * 2] = position[n * 3] + 0.5
        uv[n * 2 + 1] = 0.5 - position[n * 3 + 2]
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(position, 3))
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
    geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes(source.i)), 1))
    geo.computeVertexNormals()
    // Cushions stand up like the rest of the upholstery: width, height, then thickness.
    if (!('u' in source)) geo.rotateX(Math.PI / 2)
    return geo
  })
}
