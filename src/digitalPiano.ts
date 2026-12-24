// A slim digital piano after the Alesis Recital: a low black case with slanted speaker grilles, a row of buttons between
// them, and full-size keys. Its height is from the floor to the top of the case, on a plain folding stand.
import * as T from 'three'
import { gather, tube, type V3 } from './forms.ts'
import type { Item } from './model.ts'
import type { Kit } from './surfaces.ts'

const tall = 3.43,
  pitch = 0.935

export function digitalPiano(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  const foot = h - tall,
    back = -d / 2,
    front = d / 2
  // Where the panel ends and the keys start.
  const seam = back + d * 0.455
  k.box(g, 0, foot + 0.95, 0, w, 1.9, d, 'black', 0.25)
  const panel = k.geometry(`piano-panel:${w}:${d}`, () => {
    const side = new T.Shape()
    side.moveTo(back, 1.5)
    side.lineTo(back, 3.2)
    side.lineTo(back + 0.35, tall)
    side.lineTo(seam - 0.3, 3.2)
    side.lineTo(seam, 2.95)
    side.lineTo(seam, 1.5)
    side.closePath()
    return new T.ExtrudeGeometry(side, { depth: w, bevelEnabled: false })
      .translate(0, 0, -w / 2)
      .rotateY(-Math.PI / 2)
  })
  k.add(g, panel, 'black', 0, foot, 0)
  for (const end of [-1, 1])
    k.box(g, end * (w / 2 - 0.42), foot + 1.45, (seam + front) / 2, 0.84, 2.9, front - seam, 'black', 0.3)
  k.box(g, 0, foot + 1.05, front - 0.35, w - 1.6, 2.1, 0.7, 'black', 0.15)

  // A full keyboard starts on A. Shorter ones start on C.
  const whites = Math.round((w - 1.9) / pitch),
    first = whites === 52 ? 0 : 2,
    long = front - 0.76 - seam
  const at = (n: number) => (n - (whites - 1) / 2) * pitch
  const naturals = Array.from({ length: whites }, (_, n): [V3] => [[at(n), 2.4, seam + long / 2 + 0.03]])
  const sharps = Array.from({ length: whites - 1 }, (_, n) => n)
    .filter((n) => ![1, 4].includes((n + first) % 7))
    .map((n): [V3] => [[at(n + 0.5), 2.95, seam + long * 0.32]])
  const key = `${w}:${d}`
  k.add(
    g,
    gather(k, `naturals:${key}`, () => new T.BoxGeometry(pitch - 0.05, 0.9, long), naturals),
    'porcelain',
    0,
    foot,
    0,
  )
  k.add(
    g,
    gather(k, `sharps:${key}`, () => sharp(long * 0.64), sharps),
    'black',
    0,
    foot,
    0,
  )
  // The strip of red felt behind the keys.
  k.box(g, 0, foot + 2.9, seam + 0.05, w - 1.8, 0.1, 0.1, 'cherry')

  // Everything on the panel lies along its slight slope.
  const top = new T.Group()
  top.position.set(0, foot + tall, back + 0.35)
  top.rotation.x = Math.atan2(tall - 3.2, seam - 0.65 - back)
  g.add(top)
  const deep = seam - back - 2
  const grille = k.geometry(`piano-grille:${key}`, () => {
    const cloth = new T.Shape()
    cloth.moveTo(-w / 2 + 0.45, -0.3)
    cloth.lineTo(-w / 2 + w * 0.225, -0.3)
    cloth.lineTo(-w / 2 + w * 0.262, -0.3 - deep)
    cloth.lineTo(-w / 2 + 0.45, -0.3 - deep)
    cloth.closePath()
    return new T.ExtrudeGeometry(cloth, { depth: 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2)
  })
  k.add(top, grille, 'graphite', 0, 0, 0)
  k.add(top, grille, 'graphite', 0, 0, 0).scale.x = -1
  k.box(top, -0.2, 0.01, 0.75, w * 0.45, 0.02, 0.05, 'smoke')
  const buttons = [
    ...[-9.3, -0.6, 1.4, 3.4, 5.4, 7.4, 10.1].map((x) => [x, 2]),
    ...[-5.7, -3.7].flatMap((x) => [
      [x, 1.6],
      [x, 2.45],
    ]),
  ].map(([x, z]): [V3] => [[(x * w) / 50.5, 0.04, z]])
  k.add(
    top,
    gather(k, `piano-buttons:${w}`, () => new T.BoxGeometry(0.44, 0.08, 0.22), buttons),
    'smoke',
    0,
    0,
    0,
  )
  const dial = (-7.5 * w) / 50.5
  k.cylinder(top, dial, 0.16, 2, 0.46, 0.32, 'charcoal', 0.42)
  k.box(top, dial, 0.33, 1.82, 0.05, 0.02, 0.3, 'white')

  // The stand: two crossed bars, with a rail across the floor and one under the case at each end of them.
  const [low, high] = [Math.min(13, w * 0.3), Math.min(11, w * 0.25)],
    rest = foot - 0.55
  for (const end of [-1, 1]) {
    const bar: V3[] = [
      [end * low, 0.6, end * 0.75],
      [-end * high, rest, end * 0.75],
    ]
    k.add(g, tube(k, `piano-bar:${end}:${h}:${w}`, bar, 0.55, 1), 'metal', 0, 0, 0)
    k.box(g, end * low, 0.6, 0, 1.1, 1.2, d - 0.4, 'metal', 0.3)
    k.box(g, end * high, rest, 0, 1.1, 1.1, d - 0.4, 'metal', 0.3)
  }
  k.cylinder(g, 0, (0.6 * high + rest * low) / (low + high), 0, 0.5, 2.8, 'steel').rotation.x = Math.PI / 2
}

// A black key, narrower at the top and sloped at its front.
function sharp(long: number) {
  const [a, b, tall] = [0.25, 0.18, 0.62]
  const geo = new T.BoxGeometry(1, 1, 1)
  const { position } = geo.attributes
  for (let n = 0; n < position.count; n++) {
    const [x, y, z] = [position.getX(n), position.getY(n), position.getZ(n)]
    const up = y > 0
    position.setXYZ(n, Math.sign(x) * (up ? b : a), y * tall, z * long - (up && z > 0 ? 0.3 : 0))
  }
  geo.computeVertexNormals()
  return geo
}
