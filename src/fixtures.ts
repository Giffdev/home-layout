import * as T from 'three'
import type { Item } from './model.ts'
import { seeded, type Kit, type Tone } from './surfaces.ts'
import { face } from './cabinets.ts'
import {
  draped,
  gather,
  gathered,
  knob,
  loft,
  molded,
  pierced,
  reflects,
  tiled,
  tube,
  type Slice,
  type Step,
  type V3,
} from './forms.ts'

const lean = Math.PI / 2
const soft: Step[] = [
  [0, -0.3],
  [0.04, -0.1],
  [0.16, 0],
]

// How far the tank stands in from its lid on both sides together, and the depth and squareness of its bowed front.
const tankInset = 1.4,
  tankBow = 5,
  tankSquare = 2.7

export function toilet(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h } = i
  const back = -d / 2
  // Bowl and foot as one casting, wider and further forward toward the rim.
  const bowl: Slice[] = [
    { y: 0, w: 0.002, d: 0.002, z: back + 13.4 },
    { y: 0, w: 9.4, d: 20.5, z: back + 13.4, p: 3.2 },
    { y: 0.6, w: 9.6, d: 20.8, z: back + 13.4, p: 3.2 },
    { y: 3, w: 8.6, d: 19.6, z: back + 13, p: 3 },
    { y: 7, w: 8.8, d: 19.4, z: back + 13.4, p: 2.8 },
    { y: 10.4, w: 11.4, d: 20.6, z: back + 15, p: 2.5 },
    { y: 13, w: 13.8, d: 21.2, z: back + 16.7, p: 2.35 },
    { y: 14.6, w: 14.4, d: 21, z: back + 17.2, p: 2.3 },
    { y: 15.1, w: 14.2, d: 20.8, z: back + 17.2, p: 2.3 },
    { y: 15.2, w: 12.6, d: 18.8, z: back + 17.2, p: 2.3 },
  ]
  k.add(g, loft(k, 'toilet-bowl', bowl, 48), 'china', 0, 0, 0)
  const lid = (key: string, y: number, thick: number, grow: number, tone: Tone) =>
    k.add(
      g,
      loft(
        k,
        `toilet-${key}`,
        [
          { y: 0, w: 14.2 + grow, d: 18.6 + grow, p: 2.3 },
          { y: thick * 0.3, w: 14.6 + grow, d: 19 + grow, p: 2.3 },
          { y: thick * 0.75, w: 14.5 + grow, d: 18.9 + grow, p: 2.3 },
          { y: thick, w: 13.6 + grow, d: 18 + grow, p: 2.3 },
          { y: thick + 0.12, w: 0.002, d: 0.002, p: 2 },
        ],
        48,
      ),
      tone,
      0,
      y,
      back + 18.1,
    )
  lid('seat', 15.25, 0.75, 0, 'trim')
  lid('lid', 16.1, 0.85, 0.1, 'trim')
  for (const x of [-1, 1]) k.box(g, x * 3, 16.2, back + 8.6, 1.7, 1.2, 1.5, 'trim', 0.35)
  // Flat against the wall and bowed at the front.
  const tank: Slice[] = [
    { y: 14.8, w: w - 6, d: 8.4, p: 2.7, back: [2.8, 12] },
    { y: 15.4, w: w - 5, d: 9, p: 2.7, back: [3, 12] },
    { y: h - 2.2, w: w - tankInset, d: tankBow * 2, p: tankSquare, back: [3.4, 14] },
    { y: h - 1.8, w: w - tankInset - 0.1, d: tankBow * 2 - 0.1, p: tankSquare, back: [3.4, 14] },
  ]
  k.add(g, loft(k, `toilet-tank:${w}:${h}`, tank, 52), 'china', 0, 0, back + 4.6)
  const cap: Slice[] = [
    { y: h - 1.9, w: 0.002, d: 0.002 },
    { y: h - 1.9, w: w - 0.3, d: 10.9, p: 2.7, back: [3.7, 14] },
    { y: h - 1.5, w: w, d: 11.2, p: 2.7, back: [3.8, 14] },
    { y: h - 0.4, w: w, d: 11.2, p: 2.7, back: [3.8, 14] },
    { y: h - 0.05, w: w - 0.8, d: 10.4, p: 2.7, back: [3.4, 14] },
    { y: h, w: 0.002, d: 0.002 },
  ]
  k.add(g, loft(k, `toilet-cap:${w}:${h}`, cap, 52), 'china', 0, 0, back + 4.6)
}
export function flush(k: Kit, g: T.Object3D, i: Item, button: boolean) {
  const back = -i.d / 2
  if (button) {
    k.cylinder(g, 0, i.h + 0.08, back + 4.6, 0.95, 0.2, 'steel')
    k.box(g, 0, i.h + 0.19, back + 4.6, 0.05, 0.02, 1.8, 'graphite')
    return
  }
  // A lever on the left flank of the tank, just before it bends round to the front.
  const [c, s] = [Math.cos(0.42), Math.sin(0.42)],
    half = (i.w - tankInset - 0.3) / 2
  const r = (c ** tankSquare + s ** tankSquare) ** (-1 / tankSquare)
  const lever = new T.Group()
  lever.position.set(-half * r * c, i.h - 4.6, back + 4.6 + tankBow * r * s)
  lever.rotation.y = Math.atan2(-((r * c) ** (tankSquare - 1)) / half, (r * s) ** (tankSquare - 1) / tankBow)
  g.add(lever)
  k.cylinder(lever, 0, 0, 0.2, 0.7, 0.7, 'steel').rotation.x = lean
  k.cylinder(lever, 0, 0, 0.75, 0.42, 0.7, 'steel').rotation.x = lean
  k.box(lever, 1.45, -0.32, 0.95, 3.5, 0.62, 0.36, 'steel', 0.16).rotation.z = -0.2
}

// Tub in a tiled alcove. The plumbing end is local +x for the guest bath and -x for the rain shower.
export function tubAlcove(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h } = i
  const rain = i.kind === 'rainShower'
  const end = rain ? -1 : 1
  const rim = 17.5
  const metal: Tone = rain ? 'black' : 'steel'
  const front = d / 2
  k.add(
    g,
    molded(k, w - 0.2, rim - 0.2, [
      [0, -1.2],
      [0, -0.35],
      [0.35, 0],
      [5, 0],
      [5.6, -0.25],
    ]),
    'china',
    0,
    rim / 2,
    front,
  )
  k.add(
    g,
    pierced(k, `tub-rim:${w}:${d}`, w, d, 1.4, [{ x: 0, z: -0.6, w: w - 7.4, d: d - 7.6, r: 6 }], 0.5),
    'china',
    0,
    rim,
    0,
  )
  const inner: Slice[] = [
    { y: 0, w: w - 7.4, d: d - 7.6, p: 7 },
    { y: -0.6, w: w - 8, d: d - 8.2, p: 7 },
    { y: -8, w: w - 11, d: d - 9.8, x: end * 0.6, p: 6 },
    { y: -12.4, w: w - 15.5, d: d - 12.2, x: end * 1.4, p: 5 },
    { y: -13.8, w: w - 22, d: d - 16.4, x: end * 1.8, p: 4 },
    { y: -14.1, w: 0.1, d: 0.1, x: end * 1.8 },
  ]
  k.add(g, loft(k, `tub-basin:${w}:${d}:${end}`, inner, 60), 'china', 0, rim - 0.06, -0.6)
  k.cylinder(g, end * (w / 2 - 15), rim - 13.7, -0.6, 1.5, 0.3, metal)
  k.cylinder(g, end * (w / 2 - 5.3), rim - 5, -0.6, 1.6, 0.35, metal).rotation.z = lean + end * 0.13

  // Full-height tile on three sides, a mosaic band down the long wall and a niche set into it.
  const tile = k.wallTile(rain ? 'stack' : 'bond'),
    mosaic = k.wallTile('mosaic')
  // Tile that reaches this high carries on to the ceiling.
  const high = h - rim + (h > 90 ? 0.95 : 0)
  const band = 12.2,
    from = rain ? w * 0.11 : -w * 0.09
  const y = rim + high / 2
  const wall = -d / 2 + 0.42
  const left = from - band / 2 + w / 2,
    right = w / 2 - from - band / 2
  tiled(k, g, [-w / 2 + left / 2, y, wall], left, high, tile, [32, 24])
  tiled(k, g, [w / 2 - right / 2, y, wall], right, high, tile, [32, 24], [3, 5])
  const low = 44 - rim,
    tall = 13.5
  tiled(k, g, [from, rim + low / 2, wall + 0.05], band, low, mosaic, [12, 12])
  tiled(
    k,
    g,
    [from, rim + low + tall + (high - low - tall) / 2, wall + 0.05],
    band,
    high - low - tall,
    mosaic,
    [12, 12],
    [0, 5],
  )
  tiled(
    k,
    g,
    [from, rim + low + tall / 2, wall + 0.02],
    band,
    tall,
    k.wallTile('mosaic', 0.62),
    [12, 12],
    [0, 2],
  )
  k.box(g, from, rim + low + 0.2, wall + 0.55, band, 0.4, 1.1, 'mist', 0.08)
  for (const side of [-1, 1])
    k.box(g, from + side * (band / 2), rim + low + tall / 2, wall + 0.1, 0.24, tall, 0.3, 'steel')
  k.box(g, from, rim + low + tall, wall + 0.1, band, 0.24, 0.3, 'steel')
  for (const side of [-1, 1]) {
    const panel = tiled(k, g, [side * (w / 2 - 0.42), y, 0], d, high, tile, [32, 24], [side, 2])
    panel.rotation.y = -side * lean
    // Metal edge where the tile stops at the painted wall.
    k.box(g, side * (w / 2 - 0.28), y, front - 0.1, 0.5, high, 0.22, 'steel')
  }

  const at = end * (w / 2 - 0.5)
  if (rain) {
    k.cylinder(g, at, 80, -1, 1.2, 0.4, metal).rotation.z = lean
    k.box(g, at - end * 6.2, 80, -1, 12.4, 0.7, 0.7, metal, 0.15)
    k.cylinder(g, at - end * 12.2, 78.7, -1, 0.42, 2.2, metal)
    k.cylinder(g, at - end * 12.2, 77.4, -1, 4.6, 0.45, metal)
  } else {
    k.cylinder(g, at, 79, -1, 1.25, 0.4, metal).rotation.z = lean
    const arm = tube(
      k,
      'shower-arm',
      [
        [0, 0, 0],
        [-end * 3, -0.2, 0],
        [-end * 5.2, -1.8, 0],
      ],
      0.42,
      14,
    )
    k.add(g, arm, metal, at, 79, -1)
    const head = new T.Group()
    head.position.set(at - end * 6.1, 76.3, -1)
    head.rotation.z = -end * 0.62
    g.add(head)
    k.cylinder(head, 0, 0.6, 0, 0.8, 1.6, metal, 2)
    k.cylinder(head, 0, -0.5, 0, 2.15, 0.9, metal)
    k.cylinder(head, 0, -0.98, 0, 1.85, 0.12, 'slate')
  }
  // Square trim plate with a lever, then the tub spout.
  const plate = new T.Group()
  plate.position.set(at, 40, -1)
  plate.rotation.y = -end * lean
  g.add(plate)
  k.add(plate, molded(k, 6.4, 6.4, soft), metal, 0, 0, 0.4)
  k.cylinder(plate, 0, 0, 1.2, 1.15, 1.7, metal).rotation.x = lean
  k.box(plate, 0, -1.4, 2.1, 0.75, 3.6, 0.6, metal, 0.24)
  k.cylinder(plate, 0, -16.5, 0.5, 1.15, 0.5, metal).rotation.x = lean
  k.box(plate, 0, -16.6, 2.9, 1.7, 1.6, 5, metal, 0.7)
  k.box(plate, 0, -17.5, 4.7, 1.3, 0.9, 1.3, metal, 0.35)

  const bar = 76.5,
    out = front - 1.6
  k.cylinder(g, 0, bar, out, 0.5, w - 0.8, 'steel').rotation.z = lean
  for (const side of [-1, 1])
    k.cylinder(g, side * (w / 2 - 0.7), bar, out, 1.4, 0.7, 'steel').rotation.z = lean
  const span = rain ? 23 : 17
  const middle = end * (w / 2 - 1.6 - span / 2)
  gathered(
    k,
    g,
    `shower:${rain}`,
    [middle, bar - 1.1, out + 0.2],
    span,
    bar - 7.5,
    k.curtain(rain ? 'patches' : 'grid'),
    8,
    1.7,
    6.4,
  )
  const rings: [V3, V3?][] = Array.from({ length: 9 }, (_, n) => [
    [middle + (n / 8 - 0.5) * (span - 1.5), bar - 0.35, out],
  ])
  k.add(
    g,
    gather(k, `rings:${rain}`, () => new T.TorusGeometry(0.85, 0.09, 6, 18).rotateY(lean), rings),
    'steel',
    0,
    0,
    0,
  )
}

// Vanity with real doors and drawers, a stone top, an undermounted basin and a framed mirror.
export function vanityUnit(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h } = i
  const f: Tone = i.finish === 'black' ? 'greige' : i.finish
  const top = 34.8,
    front = d / 2 - 0.9,
    back = -d / 2
  k.box(g, 0, 2, back + (d - 4.4) / 2, w - 1.4, 4, d - 4.4, 'graphite')
  k.box(g, 0, (top - 2) / 2, back + (front - 0.75 - back) / 2, w - 1, top - 10, front - 0.75 - back, f)
  // Sides carry on up around the bowl.
  for (const side of [-1, 1])
    k.box(
      g,
      side * (w / 2 - 0.9),
      top - 3.8,
      back + (front - 0.75 - back) / 2,
      0.8,
      7.4,
      front - 0.75 - back,
      f,
    )
  // The fronts run up to the underside of the counter.
  const low = 4.2,
    all = top - 0.12 - low
  const doors = w > 36 ? 24 : w - 1
  const at = -w / 2 + 0.5 + doors / 2
  const flat = (x: number, y: number, a: number, b: number) =>
    k.add(
      g,
      molded(
        k,
        a - 0.12,
        b - 0.12,
        b < 7
          ? [
              [0, -0.75],
              [0.05, 0],
            ]
          : [
              [0, -0.75],
              [0.04, 0],
              [2.1, 0],
              [2.12, -0.28],
            ],
      ),
      f,
      x,
      y,
      front,
    )
  flat(at, low + all - 3, doors, 6)
  for (const side of [-1, 1]) {
    flat(at + (side * doors) / 4, low + (all - 6) / 2, doors / 2, all - 6)
    knob(k, g, at + side * 1.4, low + all - 8.3, front, 0.62)
  }
  if (w > 36) {
    const wide = w - 1 - doors,
      x = w / 2 - 0.5 - wide / 2
    for (const [n, tall] of [6, (all - 6) / 2, (all - 6) / 2].entries()) {
      const y = low + all - [3, 6 + tall / 2, 6 + tall * 1.5][n]
      flat(x, y, wide, tall)
      knob(k, g, x, y, front, 0.62)
    }
  }
  const bx = w > 36 ? at + 1.2 : 0
  k.add(
    g,
    pierced(k, `vanity-top:${w}`, w, d, 1.25, [{ x: bx, z: 1, w: 16.6, d: 11.4, r: 1.8 }]),
    k.quartz(),
    0,
    top + 1.25,
    0,
  )
  k.box(g, 0, top + 3.1, back + 0.45, w, 3.7, 0.8, k.quartz(), 0.08)
  const basin: Slice[] = [
    { y: 0, w: 17.2, d: 12, p: 7 },
    { y: -2.5, w: 16.6, d: 11.4, p: 6 },
    { y: -4.6, w: 14.6, d: 9.8, p: 4.4 },
    { y: -5.4, w: 10.4, d: 6.8, p: 3.2 },
    { y: -5.6, w: 0.1, d: 0.1 },
  ]
  k.add(g, loft(k, 'undermount', basin, 48), 'china', bx, top + 0.05, 1)
  k.cylinder(g, bx, top - 5.45, 1, 1, 0.2, 'steel')
  // The same widespread nickel tap in both bathrooms.
  const tap = top + 1.25
  k.box(g, bx, tap + 0.2, -6.6, 2.1, 0.4, 2.1, 'steel', 0.12)
  const spout = tube(
    k,
    'wide-spout',
    [
      [0, 0, 0],
      [0, 3.4, 0.1],
      [0, 5.3, 1.2],
      [0, 5.5, 3],
      [0, 4.6, 4.7],
    ],
    0.62,
    22,
  )
  k.add(g, spout, 'steel', bx, tap, -6.6)
  for (const side of [-1, 1]) {
    k.box(g, bx + side * 4.4, tap + 0.2, -6.6, 1.9, 0.4, 1.9, 'steel', 0.12)
    k.cylinder(g, bx + side * 4.4, tap + 1.4, -6.6, 0.55, 2.2, 'steel', 1.3)
    k.box(g, bx + side * 5.4, tap + 2.7, -6.6, 3, 0.4, 0.8, 'steel', 0.18).rotation.z = side * 0.14
  }
  // Mirror: a stained frame with a bevelled inner lip around the glass.
  const mw = w * 0.83,
    mh = h * 0.34,
    my = h * 0.673
  const frame: Step[] = [
    [0, -1],
    [0, -0.12],
    [0.12, 0],
    [2.1, 0],
    [2.4, -0.45],
    // Down to the glass, so its reflection meets it.
    [2.4, -0.95],
  ]
  k.add(g, molded(k, mw + 4.8, mh + 4.8, frame, true), 'black', 0, my, back + 1.55)
  const glass = k.add(
    g,
    k.geometry('mirror-plane', () => new T.PlaneGeometry(1, 1)),
    'mirrored',
    0,
    my,
    back + 0.6,
  )
  glass.scale.set(mw + 0.4, mh + 0.4, 1)
  reflects(glass)
  // Three frosted shades in clear outer glass on a nickel bar.
  const ly = h * 0.935 + 0.6
  k.cylinder(g, 0, ly, back + 0.5, 2.6, 0.9, 'steel').rotation.x = lean
  k.cylinder(g, 0, ly, back + 1.8, 0.4, 2.6, 'steel').rotation.x = lean
  k.cylinder(g, 0, ly + 0.4, back + 3.2, 0.45, w > 36 ? 22 : 14, 'steel').rotation.z = lean
  for (const x of w > 36 ? [-9, 0, 9] : [-5.6, 5.6]) {
    k.cylinder(g, x, ly - 0.7, back + 3.2, 1.2, 1, 'steel')
    k.cylinder(g, x, ly - 4, back + 3.2, 1.75, 5.4, 'bulb')
    k.cylinder(g, x, ly - 1.4, back + 3.2, 2.45, 0.35, 'steel')
    k.cylinder(g, x, ly - 6.8, back + 3.2, 2.1, 0.4, 'steel')
  }
}

// Half-bath vanity: raised-panel doors, a one-piece top with its bowl molded in, and an oval mirror.
export function washstand(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h } = i
  const top = 32.6,
    front = d / 2 - 1.2,
    back = -d / 2
  k.box(g, 0, 2, back + (d - 4.6) / 2, w - 1, 4, d - 4.6, 'trim')
  k.box(g, 0, (top - 1) / 2, back + (front - 0.75 - back) / 2, w - 1, top - 9, front - 0.75 - back, 'trim')
  for (const side of [-1, 1])
    k.box(
      g,
      side * (w / 2 - 0.9),
      top - 2.6,
      back + (front - 0.75 - back) / 2,
      0.8,
      5.2,
      front - 0.75 - back,
      'trim',
    )
  k.add(
    g,
    molded(k, w - 1.2, 6, [
      [0, -0.75],
      [0.12, 0],
    ]),
    'trim',
    0,
    top - 3.1,
    front,
  )
  for (const side of [-1, 1]) {
    face(k, g, (side * (w - 1)) / 4, 4.4 + (top - 11.2) / 2, front, (w - 1) / 2, top - 11.2, 'ivory')
    knob(k, g, side * 2, top - 9.4, front, 0.62, 'iron')
  }
  k.add(
    g,
    pierced(k, `molded-top:${w}`, w, d, 1.5, [{ x: 0, z: 1.6, w: 17.4, d: 12.2, r: 5 }], 0.6),
    'cultured',
    0,
    top + 1.5,
    0,
  )
  k.box(g, 0, top + 3.2, back + 0.45, w, 3.9, 0.85, 'cultured', 0.2)
  const bowl: Slice[] = [
    { y: 0, w: 17.4, d: 12.2, p: 5 },
    { y: -0.35, w: 16.8, d: 11.6, p: 4.6 },
    { y: -3, w: 14.8, d: 9.8, p: 3.6 },
    { y: -4.7, w: 11.4, d: 7.2, p: 3 },
    { y: -5.2, w: 0.1, d: 0.1 },
  ]
  k.add(g, loft(k, 'molded-bowl', bowl, 48), 'cultured', 0, top + 1.45, 1.6)
  k.cylinder(g, 0, top - 3.5, 1.6, 1.05, 0.2, 'steel')
  k.cylinder(g, 0, top - 3.38, 1.6, 0.7, 0.12, 'graphite')
  const deck = top + 1.5
  k.box(g, 0, deck + 0.35, -7, 6.6, 0.7, 2.1, 'steel', 0.3)
  const spout = tube(
    k,
    'centre-spout',
    [
      [0, 0, 0],
      [0, 2.6, 0.1],
      [0, 3.6, 1.1],
      [0, 3.3, 3],
      [0, 2.4, 4.3],
    ],
    0.58,
    18,
  )
  k.add(g, spout, 'steel', 0, deck + 0.5, -7)
  for (const side of [-1, 1]) {
    k.cylinder(g, side * 2.5, deck + 1.5, -7, 0.55, 1.7, 'steel', 1.35)
    k.box(g, side * 3.9, deck + 2.6, -6.9, 3, 0.45, 0.6, 'steel', 0.2).rotation.z = side * 0.2
  }
  // White oval mirror over the tap: a rolled outer edge, a groove, a broad hollow and a raised lip at the glass.
  const my = h * 0.7244
  const oval = ([inset, y]: [number, number]): Slice => ({
    y,
    w: 20.8 - inset * 2,
    d: 31.1 - inset * 2.28,
  })
  const profile: [number, number][] = [
    [0.05, 0],
    [0, 0.5],
    [0.1, 0.86],
    [0.3, 1.04],
    [0.5, 0.98],
    [0.6, 0.8],
    [0.68, 0.8],
    [0.8, 0.98],
    [1.1, 0.9],
    [1.4, 0.84],
    [1.62, 0.9],
    [1.76, 1.06],
    [1.9, 1.04],
    [2.02, 0.86],
    [2.06, 0.3],
  ]
  const rim = loft(k, 'oval-frame', profile.map(oval), 88)
  k.add(g, rim, 'trim', 0, my, back).rotation.x = lean
  const glass = k.geometry('oval-glass', () => new T.CircleGeometry(0.5, 72))
  const pane = k.add(g, glass, 'mirrored', 0, my, back + 0.34)
  pane.scale.set(16.8, 26.5, 1)
  reflects(pane)
}

// Front-loading pair: one folded cabinet, a sloped control band and a chrome-ringed porthole.
export function laundryMachine(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h } = i
  const wash = i.kind === 'washer'
  const front = d / 2 - 2.6
  k.box(g, 0, h / 2 + 0.3, -1.7, w, h - 0.8, d - 3.8, 'inox', 0.9)
  k.box(g, 0, h - 0.25, -2.4, w - 3, 0.5, d - 7, 'inox', 0.24)
  for (const x of [-1, 1])
    for (const z of [-1, 1]) k.cylinder(g, x * (w / 2 - 2.5), 0.35, z * (d / 2 - 4), 0.9, 0.7, 'black')
  const band: Step[] = [
    [0, -1.6],
    [0.1, -0.5],
    [0.5, -0.1],
    [1, 0],
  ]
  const panel = new T.Group()
  panel.position.set(0, h - 4.4, front + 1.1)
  panel.rotation.x = -0.1
  g.add(panel)
  k.add(panel, molded(k, w - 0.1, 7.6, band), 'inox', 0, 0, 0)
  if (wash) {
    k.add(
      panel,
      molded(k, 8.4, 6.4, [
        [0, -0.2],
        [0.08, 0.05],
      ]),
      'inox',
      -8.7,
      0,
      0.02,
    )
    k.box(panel, -8.7, -1.3, 0.04, 5.4, 1.5, 0.12, 'black', 0.05)
  }
  const dial = new T.Group()
  dial.position.set(-0.2, -0.1, 0.05)
  dial.rotation.x = lean
  panel.add(dial)
  k.cylinder(dial, 0, 0.05, 0, 2.5, 0.1, 'black')
  const arc = k.geometry('dial-light', () =>
    new T.TorusGeometry(2.62, 0.09, 6, 30, 2.4).rotateX(-lean).rotateY(0.6),
  )
  k.add(dial, arc, wash ? 'dialBlue' : 'dialGold', 0, 0.1, 0)
  k.cylinder(dial, 0, 0.55, 0, 2.05, 0.95, 'steel', 1.06)
  k.cylinder(dial, 0, 1.05, 0, 1.75, 0.12, 'steel')
  k.box(dial, 0, 1.2, 0, 0.5, 0.3, 3.1, 'steel', 0.12)
  k.box(panel, 7.3, 0, 0.05, 8.6, 4.6, 0.12, 'screen', 0.06)
  for (let n = 0; n < 4; n++)
    for (let j = 0; j < 3; j++) k.box(panel, 4.1 + n * 2.1, 1.3 - j * 1.25, 0.12, 1.1, 0.14, 0.01, 'slate')
  for (const y of [1, -1]) k.box(panel, 12.35, y, 0.05, 0.95, 1.2, 0.1, 'inox', 0.1)
  const sheet: Step[] = [
    [0, -1],
    [0.1, -0.3],
    [0.5, 0],
  ]
  k.add(g, molded(k, w - 0.1, h - 8.6, sheet), 'inox', 0, (h - 8.6) / 2 + 0.7, front + 0.6)
  const door = new T.Group()
  door.position.set(0, h * 0.45, front + 0.6)
  door.rotation.x = lean
  g.add(door)
  const ring = k.geometry(
    'porthole',
    () =>
      new T.LatheGeometry(
        [
          [10.4, 0],
          [10.3, 0.9],
          [9.8, 1.5],
          [9, 1.75],
          [8.2, 1.55],
          [7.7, 1],
          [7.3, 0.35],
        ].map(([a, b]) => new T.Vector2(a, b)),
        k.tabletWalk ? 40 : 64,
      ),
  )
  k.add(door, ring, 'steel', 0, 0, 0)
  const glass = k.geometry(
    'porthole-glass',
    () =>
      new T.LatheGeometry(
        [
          [7.6, 0.8],
          [6.6, 1],
          [4, 0.75],
          [0.01, 0.6],
        ].map(([a, b]) => new T.Vector2(a, b)),
        k.tabletWalk ? 32 : 48,
      ),
  )
  k.add(door, glass, 'screen', 0, 0, 0)
  k.box(g, w / 2 - 3.6, h * 0.45, front + 1.9, 1.1, 5.4, 0.5, 'iron', 0.2)
}

export function rollingCart(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h } = i
  const paint: Tone = 'cartGreen'
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      k.cylinder(g, x * (w / 2 - 0.5), h * 0.51, z * (d / 2 - 1.4), 0.38, h - 3, paint)
      k.cylinder(g, x * (w / 2 - 0.5), 1, z * (d / 2 - 1.4), 0.95, 0.65, 'graphite').rotation.z = lean
    }
    const grip = tube(
      k,
      `cart-grip:${d}`,
      [
        [0, -2.6, -d / 2 + 1.4],
        [0, -0.5, -d / 2 + 1.6],
        [0, 0, -d / 2 + 3.2],
        [0, 0, d / 2 - 3.2],
        [0, -0.5, d / 2 - 1.6],
        [0, -2.6, d / 2 - 1.4],
      ],
      0.38,
      26,
    )
    k.add(g, grip, paint, x * (w / 2 - 0.5), h - 0.4, 0)
  }
  for (const y of [4, 15.5, h - 7]) {
    const tray: Slice[] = [
      { y: 0, w: w - 1.6, d: d - 0.4, p: 12 },
      { y: -3, w: w - 1.8, d: d - 0.6, p: 12 },
      { y: -3.05, w: 0.1, d: 0.1 },
    ]
    k.add(g, loft(k, `cart-in:${w}:${d}`, tray, 44), paint, 0, y + 3.4, 0)
    const shell: Slice[] = [
      { y: 0, w: w - 1.7, d: d - 0.5, p: 12 },
      { y: 3.4, w: w - 1.4, d: d - 0.2, p: 12 },
    ]
    k.add(g, loft(k, `cart-out:${w}:${d}`, shell, 44), paint, 0, y, 0)
  }
  k.box(g, 0, h - 3.2, 0, w - 1.2, 0.6, d - 0.1, 'bamboo', 0.12)
  for (const [x, y] of [
    [-3, 7.8],
    [2.2, 7.8],
    [-0.4, 19.4],
  ]) {
    k.cylinder(g, x, y - 1.6, 0.6, 2.2, 4.1, 'white').rotation.x = lean
    k.cylinder(g, x, y - 1.6, 2.68, 0.8, 0.06, 'oat').rotation.x = lean
  }
}

export function footStool(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h } = i
  // The seat edge curls around the front of the toilet.
  const top = k.geometry(`foot-stool:${w}:${d}`, () => {
    const s = new T.Shape()
    s.moveTo(-w / 2, -d / 2)
    s.lineTo(w / 2, -d / 2)
    s.lineTo(w / 2, d / 2)
    s.lineTo(5.2, d / 2)
    s.absarc(0, d / 2, 5.2, 0, Math.PI, true)
    s.lineTo(-w / 2, d / 2)
    s.closePath()
    for (const side of [-1, 1])
      for (let n = 0; n < 4; n++) {
        const slot = new T.Path()
        const x = side * 7.9,
          y = -d / 2 + 2.6 + n * 2.6
        slot.moveTo(x - 2, y - 0.13)
        slot.lineTo(x + 2, y - 0.13)
        slot.lineTo(x + 2, y + 0.13)
        slot.lineTo(x - 2, y + 0.13)
        slot.closePath()
        s.holes.push(slot)
      }
    return new T.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false, curveSegments: 22 }).rotateX(-lean)
  })
  k.add(g, top, 'bamboo', 0, h - 0.6, 0)
  for (const side of [-1, 1]) {
    for (const z of [-1, 1])
      k.box(g, side * (w / 2 - 0.4), (h - 0.6) / 2, z * (d / 2 - 0.9), 0.6, h - 0.6, 1.7, 'bamboo', 0.1)
    k.box(g, side * (w / 2 - 0.4), h - 1.9, 0, 0.58, 2.6, d - 2, 'bamboo', 0.08)
  }
  k.box(g, 0, h - 1.9, d / 2 - 0.4, w - 1.4, 2.6, 0.58, 'bamboo', 0.08)
}

export function trashCan(k: Kit, g: T.Object3D, i: Item) {
  const { w, h } = i
  k.add(
    g,
    loft(k, `bin-out:${w}:${h}`, [
      { y: 0, w: w * 0.8, d: w * 0.8 },
      { y: 0.4, w: w * 0.84, d: w * 0.84 },
      { y: h - 0.5, w: w * 0.98, d: w * 0.98 },
      { y: h, w, d: w },
    ]),
    i.finish,
    0,
    0,
    0,
  )
  k.add(
    g,
    loft(
      k,
      `bin-in:${w}:${h}`,
      [
        { y: h, w: w - 0.2, d: w - 0.2 },
        { y: 1, w: w * 0.8, d: w * 0.8 },
        { y: 0.9, w: 0.1, d: 0.1 },
      ],
      40,
    ),
    'black',
    0,
    0,
    0,
  )
}

export function paperHolder(k: Kit, g: T.Object3D, i: Item) {
  const back = -i.d / 2 + 0.25
  for (const side of [-1, 1]) {
    k.cylinder(g, side * 3.5, 2.9, back + 0.25, 1.1, 0.5, 'steel').rotation.x = lean
    k.cylinder(g, side * 3.5, 2.9, back + 1.4, 0.45, 2.3, 'steel').rotation.x = lean
  }
  k.cylinder(g, 0, 2.9, back + 2.3, 0.28, 7, 'steel').rotation.z = lean
  k.cylinder(g, 0, 2.3, back + 2.3, 2.1, 4.1, 'white').rotation.z = lean
  k.box(g, 0, 0.6, back + 4.3, 4, 3, 0.05, 'white')
}

export function towelRail(k: Kit, g: T.Object3D, i: Item, towels: [Tone, number, number][]) {
  const { w, h, d } = i
  const back = -d / 2 + 0.25,
    y = h - 1.2,
    z = back + 2.7
  for (const side of [-1, 1]) {
    k.cylinder(g, side * (w / 2 - 1.1), y, back + 0.25, 1.1, 0.5, 'steel').rotation.x = lean
    k.cylinder(g, side * (w / 2 - 1.1), y, back + 1.5, 0.42, 2.6, 'steel').rotation.x = lean
  }
  k.cylinder(g, 0, y, z, 0.4, w - 2.2, 'steel').rotation.z = lean
  for (const [tone, x, wide] of towels)
    draped(
      k,
      g,
      `towel:${wide}:${h}`,
      [x, y + 0.02, z],
      wide,
      h - 2,
      h - 4.5,
      k.mat(tone, 'terry'),
      wide > 13 ? 3 : 2,
    )
}

// The painted face stands a quarter inch inside the room's nominal edge.
const paint = 0.25

// Decora rockers, a duplex outlet, and other small plates on the wall.
export function wallPlate(k: Kit, g: T.Object3D, i: Item) {
  const { w, h } = i
  const back = -i.d / 2 + paint
  k.add(
    g,
    molded(k, w, h, [
      [0, -0.2],
      [0.03, -0.06],
      [0.14, 0],
    ]),
    'white',
    0,
    h / 2,
    back + 0.24,
  )
  if (i.kind === 'outlet') {
    for (const y of [-1, 1]) {
      const at = h / 2 + y * 0.78
      k.add(
        g,
        loft(
          k,
          'duplex',
          [
            { y: 0, w: 1.32, d: 1.12, p: 3 },
            { y: 0.06, w: 1.26, d: 1.06, p: 3 },
            { y: 0.07, w: 0.1, d: 0.1 },
          ],
          22,
        ),
        'white',
        0,
        at,
        back + 0.23,
      ).rotation.x = lean
      for (const x of [-0.25, 0.25]) k.box(g, x, at + 0.12, back + 0.31, 0.08, 0.3, 0.01, 'graphite')
      k.cylinder(g, 0, at - 0.28, back + 0.31, 0.09, 0.02, 'graphite').rotation.x = lean
    }
    return
  }
  const gangs = w > 4 ? [-0.906, 0.906] : [0]
  // Older switches with a small toggle standing out of a slot.
  if (i.finish === 'steel') {
    for (const x of gangs) {
      k.box(g, x, h / 2, back + 0.27, 0.44, 0.98, 0.06, 'mist')
      k.box(g, x, h / 2 + 0.16, back + 0.5, 0.36, 0.42, 0.62, 'white', 0.1).rotation.x = -0.5
      for (const y of [-1.2, 1.2])
        k.cylinder(g, x, h / 2 + y, back + 0.27, 0.13, 0.05, 'mist').rotation.x = lean
    }
    return
  }
  for (const x of gangs) {
    k.box(g, x, h / 2, back + 0.25, 1.36, 2.7, 0.05, 'mist')
    k.box(g, x, h / 2, back + 0.31, 1.3, 2.62, 0.14, 'white', 0.05).rotation.x = 0.045
  }
}

export function ceilingGrille(k: Kit, g: T.Object3D, i: Item) {
  const { w, d } = i
  const tone: Tone = i.finish === 'graphite' ? 'night' : 'white'
  const frame = k.add(
    g,
    molded(
      k,
      w,
      d,
      [
        [0, -0.5],
        [0.15, -0.12],
        [0.5, 0],
        [1.1, 0],
        [1.2, -0.2],
      ],
      true,
    ),
    tone,
    0,
    0,
    0,
  )
  frame.rotation.x = lean
  k.box(g, 0, 0.42, 0, w - 2, 0.1, d - 2, 'graphite')
  const count = Math.round((d - 2.4) / 0.75)
  for (let n = 0; n < count; n++)
    k.box(g, 0, 0.2, -d / 2 + 1.5 + (n * (d - 3)) / (count - 1), w - 2.3, 0.1, 0.5, tone).rotation.x = 0.5
}

export function floorRegister(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h } = i
  k.box(g, 0, h * 0.3, 0, w - 1.4, h * 0.5, d - 1, 'graphite')
  for (const z of [-1, 1]) k.box(g, 0, h / 2, z * (d / 2 - 0.35), w, h, 0.7, 'steel', 0.06)
  for (const x of [-1, 1]) k.box(g, x * (w / 2 - 0.4), h / 2, 0, 0.8, h, d, 'steel', 0.06)
  for (let n = 1; n < 15; n++)
    k.box(g, -w / 2 + 0.6 + (n * (w - 1.2)) / 15, h / 2, 0, 0.26, h * 0.8, d - 1.2, 'steel')
}

export function thermostat(k: Kit, g: T.Object3D, i: Item) {
  const { w, h } = i
  const back = -i.d / 2 + paint
  // White cover plate, then the body with its colour screen a little above the middle.
  k.box(g, 0, h / 2, back + 0.14, w, h, 0.28, 'white', 0.1)
  const wide = w - 0.85,
    tall = h - 0.6
  k.box(g, 0.08, h / 2, back + 0.58, wide, tall, 0.7, 'white', 0.24)
  const face = back + 0.94,
    y = h / 2 + 0.12,
    sw = wide - 0.7,
    sh = tall - 1.15
  k.box(g, 0.08, y, face, sw, sh, 0.03, 'screen', 0.01)
  for (let n = 0; n < 4; n++)
    k.box(
      g,
      0.08 + (n - 1.5) * (sw / 4),
      y + sh / 2 - 0.13,
      face + 0.02,
      sw / 4 - 0.06,
      0.2,
      0.01,
      n ? 'blueberry' : 'navy',
    )
  // Indoor temperature, the two set points and the status lines.
  for (const [x, dy, a, b] of [
    [-0.02, 0.18, 0.34, 0.52],
    [0.4, 0.18, 0.34, 0.52],
    [1.28, 0.36, 0.42, 0.26],
    [1.28, -0.42, 0.42, 0.26],
  ])
    k.box(g, 0.08 + (x * sw) / 3.6, y + (dy * sh) / 2.3, face + 0.02, a, b, 0.01, 'water')
  for (const dy of [0.5, 0.3, 0, -0.42, -0.66])
    k.box(g, 0.08 - sw * 0.33, y + (dy * sh) / 2.3, face + 0.02, sw * 0.24, 0.07, 0.01, 'powder')
  for (const dy of [0.06, -0.72])
    k.box(g, 0.08 + sw * 0.355, y + (dy * sh) / 2.3, face + 0.02, sw * 0.2, 0.17, 0.01, 'blueberry')
  k.box(g, 0.08 + sw * 0.04, y - sh * 0.36, face + 0.02, sw * 0.3, 0.26, 0.01, 'teal')
}

// Uplighter: a flared glass bowl seated in a nickel cup, and a small glass bell on a crook arm partway up the pole.
export function torchiere(k: Kit, g: T.Object3D, { h }: Item) {
  const round = (rows: [number, number][]): Slice[] => rows.map(([y, w]) => ({ y, w, d: w }))
  const seat = h - 4.3
  const base = [
    [0, 11],
    [0.5, 11],
    [0.95, 10.2],
    [1.2, 3.6],
    [1.8, 1.5],
  ] as [number, number][]
  k.add(g, loft(k, 'lamp-base', round(base), 44), 'steel', 0, 0, 0)
  k.cylinder(g, 0, seat / 2, 0, 0.5, seat - 2, 'steel')
  const cup = [
    [-2.9, 1.05],
    [-2.6, 1.9],
    [-1.8, 2],
    [-1.4, 1.5],
    [-0.7, 1.9],
    [0.15, 4.2],
    [0.4, 4.2],
  ] as [number, number][]
  k.add(g, loft(k, 'lamp-cup', round(cup), 26), 'steel', 0, seat, 0)
  const bowl = [
    [0, 3.4],
    [0.35, 6],
    [1.2, 8.4],
    [2.3, 10.6],
    [3.4, 13.2],
    [4.1, 14.9],
    [4.3, 15.2],
    [4.24, 14.8],
  ] as [number, number][]
  k.add(g, loft(k, 'lamp-bowl', round(bowl), 48), 'frost', 0, seat, 0)
  const inside = [
    [4.24, 14.8],
    [3.3, 12.7],
    [2.2, 10.1],
    [1.2, 7.9],
    [0.6, 5],
    [0.5, 0.1],
  ] as [number, number][]
  k.add(g, loft(k, 'lamp-bowl-in', round(inside), 48), 'bulb', 0, seat, 0)
  // The crook leaves a clamp on the pole, rises beside it and turns over into the socket of the small shade.
  // It reaches out from the wall behind the lamp, a little toward the shelves: 65 degrees round from the side.
  const arm = new T.Group()
  arm.rotation.y = -0.79
  g.add(arm)
  const clamp = h * 0.66
  k.cylinder(g, 0, clamp, 0, 0.85, 1.1, 'steel')
  k.box(arm, 0.95, clamp, 0, 1.5, 0.5, 0.5, 'steel', 0.1)
  const crook = tube(
    k,
    'lamp-crook',
    [
      [1.6, -0.5, 0],
      [1.6, 2.6, 0.1],
      [1.8, 5, 0.5],
      [3, 6.6, 1.1],
      [4.4, 5.9, 1.7],
      [5, 4.2, 2],
    ],
    0.27,
    30,
  )
  k.add(arm, crook, 'steel', 0, clamp, 0)
  const shade = new T.Group()
  shade.position.set(5, clamp + 4.4, 2)
  shade.rotation.set(-0.12, 0, 0.38)
  arm.add(shade)
  k.cylinder(shade, 0, -0.5, 0, 0.85, 1.5, 'steel')
  const bell = [
    [-5.4, 6.1],
    [-5.1, 5.7],
    [-4, 4.4],
    [-2.8, 3.7],
    [-1.7, 3.1],
    [-1, 1.9],
    [-1.15, 1.6],
    [-1.8, 2.8],
    [-2.9, 3.4],
    [-4, 4.1],
    [-5.3, 5.8],
  ] as [number, number][]
  k.add(shade, loft(k, 'lamp-bell', round(bell), 34), 'frost', 0, 0, 0)
  k.cylinder(shade, 0, -3, 0, 0.8, 1.9, 'bulb')
}

// A ring on a round plate, with a hand towel pulled through it.
export function towelRing(k: Kit, g: T.Object3D, { h, d }: Item) {
  const back = -d / 2 + 0.25,
    y = h - 1.4,
    z = back + 1.9
  k.cylinder(g, 0, y, back + 0.25, 1.3, 0.5, 'steel').rotation.x = lean
  k.cylinder(g, 0, y, back + 1.1, 0.5, 1.8, 'steel').rotation.x = lean
  const ring = k.geometry('towel-ring', () => new T.TorusGeometry(3, 0.2, 10, 40))
  k.add(g, ring, 'steel', 0, y - 3, z)
  draped(k, g, `ring:${h}`, [0, y - 5.9, z], 7.4, y - 6.4, y - 9, k.mat('dusk', 'terry'), 2)
}

// Deep-pile bath mat: an uneven top that rounds off at a soft, ragged edge.
export function shagMat(k: Kit, g: T.Object3D, { w, d, h }: Item) {
  const geometry = k.geometry(`shag:${w}:${d}:${h}`, () => {
    const nx = Math.round(w / 0.55),
      nz = Math.round(d / 0.55)
    const mat = new T.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2)
    const p = mat.attributes.position as T.BufferAttribute
    const rng = seeded(41)
    for (let n = 0; n < p.count; n++) {
      const x = p.getX(n),
        z = p.getZ(n)
      const edge = Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z))
      const pile = Math.sqrt(1 - (1 - Math.min(1, edge / 1.3)) ** 2)
      p.setXYZ(
        n,
        x + (rng() - 0.5) * 0.5,
        edge < 0.01 ? 0.02 : h * pile * (0.62 + 0.38 * rng()),
        z + (rng() - 0.5) * 0.5,
      )
    }
    mat.computeVertexNormals()
    return mat
  })
  k.add(g, geometry, k.printed('shag'), 0, 0, 0)
}

// Return-air grille: a pressed steel frame around two columns of level slats.
export function returnGrille(k: Kit, g: T.Object3D, { w, h, d }: Item) {
  const rim = 1.5,
    column = (w - rim * 2 - 0.8) / 2
  k.box(g, 0, h / 2, -d / 2 + 0.2, w - 1, h - 1, 0.2, 'charcoal')
  const frame: Step[] = [
    [0, -d + 0.1],
    [0.02, -0.2],
    [0.16, 0],
    [rim - 0.15, 0],
    [rim, -0.3],
  ]
  k.add(g, molded(k, w, h, frame, true), 'white', 0, h / 2, d / 2)
  k.box(g, 0, h / 2, d / 2 - 0.25, 0.8, h - rim * 2, 0.4, 'white')
  const rows = Math.floor((h - rim * 2) / 0.52)
  const at = Array.from({ length: rows * 2 }, (_, n): [V3] => [
    [(n % 2 ? 1 : -1) * (column / 2 + 0.4), rim + 0.3 + Math.floor(n / 2) * 0.52, d / 2 - 0.36],
  ])
  const slats = gather(k, `slats:${w}:${h}`, () => new T.BoxGeometry(column, 0.07, 0.5).rotateX(0.75), at)
  k.add(g, slats, 'white', 0, 0, 0)
}

// Slope counter stool: one curved shell of leather over a frame of thin black rods. The legs meet two rods on
// the floor, which run in to a short bar between them.
export function wireStool(k: Kit, g: T.Object3D, i: Item, leather: T.Material) {
  const { w, d, h } = i
  const seat = h * 0.722
  const shell = k.geometry(`slope:${w}:${d}:${h}`, () => {
    const a = k.tabletWalk ? 16 : 30,
      b = k.tabletWalk ? 18 : 34
    const position: number[] = [],
      uv: number[] = [],
      index: number[] = []
    // From the front lip, back across the seat and up the low back in one curve.
    const bend = 0.6
    const profile = (t: number): [number, number] => {
      if (t < bend) {
        const s = t / bend
        const lip = Math.max(0, 1 - s / 0.14)
        return [d * (0.47 - 0.7 * s), seat - 1.1 * Math.sin(s * Math.PI) - 1.7 * lip * lip]
      }
      const s = (t - bend) / (1 - bend)
      return [d * (-0.23 - 0.24 * Math.sin(s * lean)), seat + (h - seat) * (0.12 * s + 0.88 * s * s)]
    }
    const point = (u: number, t: number, out: number): V3 => {
      const [z, y] = profile(t)
      const side = Math.abs(u) ** 3,
        back = Math.max(0, (t - 0.45) / 0.55)
      // The upper corners of the back are well rounded, and so are the front ones.
      const top = Math.max(0, (t - 0.86) / 0.14),
        front = Math.max(0, 1 - t / 0.1)
      const wide = (w / 2) * (1 - 0.02 * back) * (1 - 0.17 * top * top - 0.05 * front * front)
      const curl = side * 2.7 * Math.sin(Math.min(1, t / 0.45) * lean) * (1 - 0.75 * back)
      const wrap = side * back * 3.2
      return [u * wide, y + curl - side * top * top * 1.5 - out * (1 - back), z + wrap - out * back]
    }
    for (const out of [0, 0.7]) {
      const base = position.length / 3
      for (let j = 0; j <= b; j++)
        for (let n = 0; n <= a; n++) {
          const p = point((n / a) * 2 - 1, j / b, out)
          position.push(...p)
          uv.push(p[0] / 26, (j / b) * 1.1)
        }
      for (let j = 0; j < b; j++)
        for (let n = 0; n < a; n++) {
          const p = base + j * (a + 1) + n,
            q = p + a + 1
          if (out) index.push(p, q, p + 1, p + 1, q, q + 1)
          else index.push(p, p + 1, q, p + 1, q + 1, q)
        }
    }
    const row = a + 1,
      half = (b + 1) * row
    const edge = (p: number, q: number) => index.push(p, p + half, q, q, p + half, q + half)
    for (let j = 0; j < b; j++) {
      edge((j + 1) * row, j * row)
      edge(j * row + a, (j + 1) * row + a)
    }
    for (let n = 0; n < a; n++) {
      edge(n, n + 1)
      edge(b * row + n + 1, b * row + n)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(index)
    geo.computeVertexNormals()
    return geo
  })
  // The maker's charcoal leather is a dark brown-gray.
  k.add(g, shell, i.finish === 'charcoal' ? k.mat('saddle', 'leather') : leather, 0, 0, 0)
  const x = w * 0.41,
    f = d * 0.38,
    r = -d * 0.36,
    rod = 0.27,
    joint = 2.6
  const line = (key: string, points: V3[], steps: number) =>
    k.add(g, tube(k, `slope-${key}:${w}:${d}:${h}`, points, rod, steps, 8), 'black', 0, 0, 0)
  for (const side of [-1, 1]) {
    // One bent rod makes both legs of a side and runs under the seat between them.
    line(
      `legs${side}`,
      [
        [side * x, rod, f],
        [side * (x - 0.5), seat * 0.5, f - 0.4],
        [side * (x - 1), seat - 3, f - 0.8],
        [side * (x - 1.2), seat - 1.8, f - 2],
        [side * (x - 1.3), seat - 1.9, 0],
        [side * (x - 1.2), seat - 1.8, r + 2],
        [side * (x - 1), seat - 3, r + 0.8],
        [side * (x - 0.5), seat * 0.5, r + 0.4],
        [side * x, rod, r],
      ],
      64,
    )
    // On the floor, rods run in from both feet to one joint.
    line(
      `floor${side}`,
      [
        [side * x, rod, f],
        [side * joint, rod, (f + r) / 2],
        [side * x, rod, r],
      ]
        .flatMap(([a, y, z], n, all): V3[] =>
          n === 1
            ? [[a, y, z]]
            : [
                [a, y, z],
                [(a + all[1][0]) / 2, y, (z + all[1][2]) / 2],
              ],
        )
        // Out along one rod, back along the other.
        .map((p, n, all) => (n === 3 ? all[4] : n === 4 ? all[3] : p)),
      24,
    )
  }
  k.cylinder(g, 0, rod, (f + r) / 2, rod, joint * 2, 'black').rotation.z = lean
  k.cylinder(g, 0, h * 0.25, f - 0.2, rod, x * 2 - 0.4, 'black').rotation.z = lean
}
