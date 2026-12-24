import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { molded, tube, type Step, type V3 } from './forms.ts'
import type { Kit } from './surfaces.ts'

// The entry door. Inches from its foot: an oval pane 14.2 by 38.4 in,
// 51 in up, the bolt at 42, the knob at 36, and the foot of the pull outside at 26.
const eye = 50.55,
  glassW = 7.1,
  glassH = 19.2,
  bolt = 42.1,
  latch = 35.7,
  pullFoot = 25.9

const oval = <P extends T.Path>(path: P, more = 0) => {
  path.absellipse(0, eye, glassW + more, glassH + more, 0, Math.PI * 2, true, 0)
  return path
}
// Around the oval: straight sides and foot, and a top that swells up in the middle.
const arched = <P extends T.Path>(path: P, inset = 0) => {
  const side = 11.3 - inset,
    foot = 27.3 + inset,
    shoulder = 72.6 - inset,
    peak = 74.8 - inset
  path.moveTo(-side, foot)
  path.lineTo(side, foot)
  path.lineTo(side, shoulder)
  path.lineTo(side - 2.4, shoulder)
  path.bezierCurveTo(side - 5.4, shoulder, side - 6.4, peak, 0, peak)
  path.bezierCurveTo(6.4 - side, peak, 5.4 - side, shoulder, 2.4 - side, shoulder)
  path.lineTo(-side, shoulder)
  path.closePath()
  return path
}
// A softly rounded molding between two outlines.
const molding = (outer: T.Shape, inner: T.Path, high: number) => {
  outer.holes.push(inner)
  return new T.ExtrudeGeometry(outer, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: high,
    bevelSize: high * 1.7,
    bevelOffset: -high * 1.7,
    bevelSegments: 2,
    curveSegments: 40,
  })
}
const fielded: Step[] = [
  [0, 0.01],
  [0.35, 0.17],
  [0.85, 0.17],
  [1.35, 0.02],
  [2.5, 0.14],
]
const turned = (k: Kit, key: string, rows: [number, number][]) =>
  k.geometry(`turned:${key}`, () =>
    new T.LatheGeometry(
      rows.map(([r, z]) => new T.Vector2(r, z)),
      36,
    ).rotateX(Math.PI / 2),
  )

// The lead between the pieces of glass: two nested pointed ovals, a slim one in the middle with a drop at each end,
// and bars out to the rim.
function leading() {
  const at = (u: number, v: number): V3 => [u * glassW, eye + v * glassH, 0]
  const along = (steps: number, point: (t: number) => V3) =>
    Array.from({ length: steps + 1 }, (_, n) => point(n / steps))
  const lines: V3[][] = []
  for (const side of [-1, 1]) {
    for (const [wide, high, steps] of [
      [0.66, 0.9, 14],
      [0.5, 0.86, 14],
      [0.22, 0.36, 8],
    ])
      lines.push(along(steps, (t) => at(side * wide * (1 - (2 * t - 1) ** 2), high * (2 * t - 1))))
    lines.push([at(side * 0.23, 0), at(side * 0.985, 0)])
    for (const end of [-1, 1]) {
      lines.push(along(8, (t) => at(side * 0.13 * Math.sin(Math.PI * t), end * (0.4 + 0.34 * t))))
      lines.push([
        at(0, end * 0.4),
        at(side * 0.15, end * 0.46),
        at(side * 0.29, end * 0.49),
        at(side * 0.35, end * 0.57),
      ])
      lines.push([at(side * 0.35, end * 0.44), at(side * 0.89, end * 0.44)])
    }
  }
  for (const end of [-1, 1]) lines.push([at(0, end * 0.74), at(0, end * 0.985)])
  return mergeGeometries(
    lines.map(
      (line) =>
        new T.TubeGeometry(
          new T.CatmullRomCurve3(line.map((p) => new T.Vector3(...p))),
          line.length > 4 ? line.length * 2 : line.length * 3,
          0.115,
          5,
        ),
    ),
  )!
}

// Drawn in the leaf's own frame: the hinges are at x = 0 and it runs toward `dir`. `inward` is the side of the room.
export function entryDoor(k: Kit, leaf: T.Object3D, width: number, h: number, dir: number, inward: number) {
  const center = (dir * width) / 2
  const slab = k.geometry(`entry-slab:${width}:${h}`, () => {
    const shape = new T.Shape()
    shape.moveTo(-width / 2, 0.45)
    shape.lineTo(width / 2, 0.45)
    shape.lineTo(width / 2, h - 0.45)
    shape.lineTo(-width / 2, h - 0.45)
    shape.closePath()
    shape.holes.push(oval(new T.Path()))
    return new T.ExtrudeGeometry(shape, { depth: 1.46, bevelEnabled: false, curveSegments: 42 })
  })
  k.add(leaf, slab, 'trim', center, 0, -0.73)
  const pane = k.geometry('front-glass', () => new T.SphereGeometry(1, 48, 24))
  k.add(leaf, pane, 'frosted', center, eye, 0).scale.set(glassW, glassH, 0.4)
  for (const sign of [-1, 1]) {
    // Each face is drawn as seen by someone standing in front of it.
    const face = new T.Group()
    face.position.set(center, 0, sign * 0.73)
    if (sign < 0) face.rotation.y = Math.PI
    leaf.add(face)
    k.add(
      face,
      k.geometry('entry-oval', () => molding(oval(new T.Shape(), 1.5), oval(new T.Path()), 0.24)),
      'trim',
      0,
      0,
      0,
    )
    k.add(
      face,
      k.geometry('entry-arch', () => molding(arched(new T.Shape()), arched(new T.Path(), 1.15), 0.16)),
      'trim',
      0,
      0,
      0,
    )
    for (const side of [-1, 1]) k.add(face, molded(k, 9.7, 15.8, fielded), 'trim', side * 6.45, 15.3, 0)
    k.add(face, k.geometry('entry-lead', leading), 'stainless', 0, 0, -0.3)
    const x = sign * dir * (width / 2 - 2.4)
    if (sign === inward) {
      // The housing of the smart lock over the bolt, with its turn, then the knob and the end of a bolt from the
      // pull on the other side.
      const housing = k.geometry('entry-smart-lock', () => {
        const pill = new T.Shape()
        pill.absarc(0, 1.18, 1.2, 0, Math.PI, false)
        pill.absarc(0, -1.18, 1.2, Math.PI, Math.PI * 2, false)
        return new T.ExtrudeGeometry(pill, {
          depth: 1.45,
          bevelEnabled: true,
          bevelThickness: 0.1,
          bevelSize: 0.1,
          bevelSegments: 2,
          curveSegments: 18,
        })
      })
      k.add(face, housing, 'platinum', x, bolt, 0.1)
      k.add(
        face,
        turned(k, 'lock-turn', [
          [0, 0],
          [1.02, 0],
          [1.02, 0.22],
          [0.95, 0.3],
          [0, 0.3],
        ]),
        'platinum',
        x,
        bolt - 1.18,
        1.6,
      )
      k.box(face, x, bolt - 1.18, 2.02, 1.7, 0.36, 0.3, 'platinum', 0.12).rotation.z = 0.5
      k.cylinder(face, x, bolt + 1.3, 1.66, 0.17, 0.04, 'graphite').rotation.x = Math.PI / 2
      k.add(
        face,
        turned(k, 'entry-knob', [
          [0, 0],
          [1.32, 0],
          [1.32, 0.16],
          [1.16, 0.42],
          [0.66, 0.55],
          [0.52, 0.8],
          [0.54, 1.2],
          [0.94, 1.5],
          [1.12, 1.95],
          [1.1, 2.3],
          [0.9, 2.55],
          [0.55, 2.62],
          [0, 2.62],
        ]),
        'stainless',
        x,
        latch,
        0,
      )
      k.cylinder(face, x, pullFoot, 0.06, 0.24, 0.12, 'stainless').rotation.x = Math.PI / 2
      continue
    }
    // Outside: a keyed bolt over a thumb latch and a pull that is fastened through the door at its foot.
    k.add(
      face,
      turned(k, 'keyed-bolt', [
        [0, 0],
        [1.28, 0],
        [1.28, 0.34],
        [1.12, 0.68],
        [0.74, 0.76],
        [0.7, 0.92],
        [0, 0.92],
      ]),
      'stainless',
      x,
      bolt,
      0,
    )
    k.box(face, x, bolt, 0.93, 0.09, 0.42, 0.03, 'graphite')
    k.box(face, x, latch + 0.1, 0.2, 2.2, 4.7, 0.4, 'stainless', 0.19)
    k.box(face, x, latch + 1.35, 1, 1, 0.26, 1.5, 'stainless', 0.12).rotation.x = 0.32
    k.add(
      face,
      tube(
        k,
        'entry-pull',
        [
          [0, latch - 1.1, 0.3],
          [0, latch - 1.35, 1.5],
          [0, latch - 3, 2.25],
          [0, latch - 5.6, 2.3],
          [0, pullFoot + 1.5, 1.75],
          [0, pullFoot, 0.2],
        ],
        0.42,
        34,
        12,
      ),
      'stainless',
      x,
      0,
      0,
    )
    k.cylinder(face, x, pullFoot, 0.12, 0.78, 0.24, 'stainless').rotation.x = Math.PI / 2
  }
}
