// Shingled roofs laid out in inches, and the two-level roof over the garage.
import * as T from 'three'
import type { Point } from './model.ts'
import { lantern } from './porch.ts'
import { color, type Kit } from './surfaces.ts'
import { trim } from './yard.ts'

type P2 = [number, number]

// Three-tab shingles: a foot to a tab and five inches to a course.
export function roofing(k: Kit) {
  if (!k.shades.has('roofing'))
    k.shades.set(
      'roofing',
      new T.MeshStandardMaterial({
        map: k.texture('shingles', 1 / 96, 1 / 80),
        normalMap: k.texture('pavingN', 1 / 40, 1 / 40),
        normalScale: new T.Vector2(0.5, 0.5),
        color: color('roofing'),
        roughness: 1,
      }),
    )
  return k.shades.get('roofing')!
}

// A slab with its courses running along the eave.
export function roofSlab(
  k: Kit,
  g: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  thick: number,
  d: number,
  eave: 'x' | 'z',
) {
  const size = [w, thick, d].map((n) => n.toFixed(2))
  const slab = k.geometry(`roof:${size}:${eave}`, () => {
    const box = new T.BoxGeometry(w, thick, d)
    const { uv, position, normal } = box.attributes
    for (let n = 0; n < uv.count; n++) {
      // The cut edges take one plain spot of the texture.
      const flat = Math.abs(normal.getY(n)) > 0.5
      const [a, b] = flat ? [position.getX(n), position.getZ(n)] : [3, 2]
      uv.setXY(n, eave === 'x' ? a : b, eave === 'x' ? b : a)
    }
    return box
  })
  return k.add(g, slab, roofing(k), x, y, z)
}

function gutter(k: Kit, g: T.Object3D, x: number, y: number, from: number, to: number, out: number) {
  const mid = (from + to) / 2,
    long = to - from
  k.box(g, x, y, mid, 1.4, 5, long, 'trim')
  k.box(g, x + out * 2.55, y - 0.6, mid, 4.4, 3.65, long, 'trim', 0.45)
  k.box(g, x + out * 4.6, y + 1.25, mid, 0.82, 0.78, long + 0.5, 'trim', 0.2)
}

// A downspout that leaves the gutter, crosses back to the wall and runs down it.
function downspout(k: Kit, g: T.Object3D, from: [number, number, number], wall: P2, bottom: number) {
  const [x, top, z] = from
  const drop = top - 11
  k.box(g, x, top - 3, z, 2.8, 6, 2.8, 'trim', 0.25)
  const [dx, dz] = [wall[0] - x, wall[1] - z]
  const flat = Math.hypot(dx, dz)
  const link = k.box(
    g,
    (x + wall[0]) / 2,
    (top - 5 + drop) / 2,
    (z + wall[1]) / 2,
    2.8,
    2.8,
    Math.hypot(flat, top - 5 - drop) + 2,
    'trim',
    0.25,
  )
  link.rotation.set(Math.atan2(top - 5 - drop, flat), Math.atan2(dx, dz), 0, 'YXZ')
  k.box(g, wall[0], (drop + bottom) / 2, wall[1], 2.8, drop - bottom, 2.8, 'trim', 0.25)
}

function squares(outline: T.Vector2[]) {
  const step = 14
  const [xs, ys] = [outline.map((p) => p.x), outline.map((p) => p.y)]
  const cells: T.Vector2[][] = []
  const shape = outline.map((p) => ({ x: p.x, z: p.y }))
  for (let a = Math.min(...xs); a < Math.max(...xs); a += step)
    for (let b = Math.min(...ys); b < Math.max(...ys); b += step) {
      const sides: ((p: Point) => number)[] = [
        (p) => p.x - a,
        (p) => a + step - p.x,
        (p) => p.z - b,
        (p) => b + step - p.z,
      ]
      const cell = sides.reduce(trim, shape).map((p) => new T.Vector2(p.x, p.z))
      if (cell.length > 2 && T.ShapeUtils.area(cell) > 0.01) cells.push(cell)
    }
  return cells
}

// One plane of a roof from its outline in plan. The courses run level and climb away from the eave.
function pitched(
  k: Kit,
  g: T.Object3D,
  key: string,
  outline: P2[],
  height: (x: number, z: number) => number,
  eave: 'x' | 'z',
  pitch: number,
) {
  const slab = (part: string, from: number, thick: number) =>
    k.geometry(`pitched:${key}:${part}`, () => {
      const flat = outline.map(([x, z]) => new T.Vector2(x, -z))
      if (T.ShapeUtils.area(flat) < 0) flat.reverse()
      const position: number[] = [],
        uv: number[] = []
      const long = Math.hypot(1, pitch)
      // The boards underneath come in squares, because some of them face the open air and others the attic.
      const cells = part === 'under' ? squares(flat) : [flat]
      const put = (p: T.Vector2, drop: number, face: boolean) => {
        const [x, z] = [p.x, -p.y]
        position.push(x, height(x, z) - drop, z)
        // The cut edges take one plain spot of the texture.
        if (!face) uv.push(3, 2)
        else if (eave === 'z') uv.push(z, x * long)
        else uv.push(x, z * long)
      }
      for (const cell of cells)
        for (const [a, b, c] of T.ShapeUtils.triangulateShape(cell, [])) {
          for (const n of [a, b, c]) put(cell[n], from, true)
          for (const n of [a, c, b]) put(cell[n], from + thick, true)
        }
      flat.forEach((p, n) => {
        const q = flat[(n + 1) % flat.length]
        for (const [v, drop] of [
          [p, from + thick],
          [q, from + thick],
          [q, from],
          [p, from + thick],
          [q, from],
          [p, from],
        ] as const)
          put(v, drop, false)
      })
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geo.computeVertexNormals()
      return geo
    })
  k.add(g, slab('top', 0, 1.6), roofing(k), 0, 0, 0)
  k.add(g, slab('under', 1.6, 2.2), 'siding', 0, 0, 0)
}

// White boards hung along the front edge of a roof, listed from left to right. They meet in mitered joints, and
// their outer ends are cut upright.
function fascia(k: Kit, g: T.Object3D, key: string, line: P2[], z: number, deep: number) {
  const boards = k.geometry(`fascia:${key}`, () => {
    const foot = line.map(([x, y], n): P2 => {
      // Straight down from each board that ends here.
      const [a, b] = [n - 1, n + 1].flatMap((m): P2[] => {
        const next = line[m]
        if (!next) return []
        const long = Math.hypot(next[0] - x, next[1] - y) * (m - n)
        return [[(next[1] - y) / long, (x - next[0]) / long]]
      })
      if (!b) return [x, y + deep / a[1]]
      const reach = deep / (1 + a[0] * b[0] + a[1] * b[1])
      return [x + (a[0] + b[0]) * reach, y + (a[1] + b[1]) * reach]
    })
    const shape = new T.Shape([...line, ...foot.reverse()].map(([x, y]) => new T.Vector2(x, y + 0.5)))
    return new T.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: false }).translate(0, 0, -0.8)
  })
  k.add(g, boards, 'trim', 0, 0, z)
}

// A wall of painted shingles with any outline, facing the street or, turned, facing north.
function shingles(k: Kit, g: T.Object3D, key: string, outline: P2[], at: number, turned = false) {
  const wall = k.geometry(`shingles:${key}`, () => {
    const shape = new T.Shape(outline.map(([u, y]) => new T.Vector2(u, y)))
    const solid = new T.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: false })
    const { uv, position } = solid.attributes
    // Courses stay level with those on the other walls, which repeat every 160 in from the entry floor.
    for (let n = 0; n < uv.count; n++) uv.setXY(n, position.getX(n) + 400, position.getY(n) + 320)
    return solid
  })
  const mesh = k.add(g, wall, k.cladding('shakes'), turned ? at + 0.9 : 0, 0, turned ? 0 : at - 0.9)
  if (turned) mesh.rotation.y = -Math.PI / 2
}

type Garage = {
  // Outside faces of its side walls.
  south: number
  north: number
  // The wall with the doors, the gable set back above it, the front of the upper floor, and the front door's wall.
  front: number
  gable: number
  upper: number
  porch: number
  ground: number
  // Where its side walls end under the upper roof, and the boards over the space beside the front door.
  top: number
  lid: number
  door: { from: number; to: number; head: number }
}

// A gable over the garage, and in front of it a lower one with its peak cut back over the doors. Both reach well
// out over the steps.
export function garageFront(k: Kit, g: T.Object3D, s: Garage) {
  const { south, north, front, gable, upper, ground } = s
  const middle = (south + north) / 2
  const big = { out: 30.2, pitch: 0.416, tip: s.top - 4.5, face: gable - 15.5 }
  const low = {
    out: 29.2,
    pitch: 0.429,
    tip: s.top - 56.5,
    face: front - 12.6,
    back: gable + 14,
    inner: 53.8,
  }
  // Distance in from the edge of a roof on either side.
  const from = (out: number, x: number) => Math.min(north + out - x, x - south + out)
  const over = (x: number) => big.tip + big.pitch * from(big.out, x)
  const beside = (x: number) => low.tip + low.pitch * from(low.out, x)
  const level = low.tip + low.pitch * (low.out + low.inner),
    apex = beside(middle)
  const lean = (apex - level) / (gable - low.face)
  const ahead = (z: number) => level + lean * (z - low.face)
  // Wall tops end inside the thickness of the roof, so no light shows along the joint.
  const below = 3

  for (const side of [-1, 1]) {
    const wall = side > 0 ? north : south
    const tip = wall + side * big.out,
      eave = wall + side * low.out,
      turn = wall - side * low.inner
    const name = side > 0 ? 'north' : 'south'
    pitched(
      k,
      g,
      `big-${name}`,
      [
        [tip, big.face],
        [middle, big.face],
        [middle, upper],
        [tip, upper],
      ],
      over,
      'z',
      big.pitch,
    )
    pitched(
      k,
      g,
      `low-${name}`,
      [
        [eave, low.face],
        [turn, low.face],
        [middle, gable],
        [wall, gable],
        [wall, low.back],
        [eave, low.back],
      ],
      beside,
      'z',
      low.pitch,
    )
    const t = over(tip)
    // Flat boards close the ends of both eaves beside the front door.
    for (const [x, y, z, out, pitch, tone] of [
      [tip, t, upper, big.out, big.pitch, 'siding'],
      [eave, beside(eave), low.back, low.out, low.pitch, 'siding'],
    ] as const) {
      const end = k.geometry(`eave-end:${x.toFixed(1)}:${z.toFixed(1)}`, () => {
        const shape = new T.Shape()
        shape.moveTo(0, -0.2)
        shape.lineTo(0, -7)
        shape.lineTo(out, out * pitch - 9.5)
        shape.lineTo(out, out * pitch - 0.2)
        shape.closePath()
        return new T.ExtrudeGeometry(shape, { depth: 1.1, bevelEnabled: false })
      })
      const board = k.add(g, end, tone, x, y, side > 0 ? z + 0.25 : z - 0.85)
      if (side > 0) board.rotation.y = Math.PI
    }
    gutter(k, g, tip, t - 2.2, big.face, upper, side)
    gutter(k, g, eave, beside(eave) - 2.2, low.face, low.back, side)
    downspout(k, g, [tip + side * 2.6, t - 3, big.face + 8], [wall + side * 1.9, gable + 3], beside(wall) + 1)
    downspout(
      k,
      g,
      [eave + side * 2.6, low.tip - 3, low.face + 6],
      [wall + side * 1.9, front + 3],
      ground + 3,
    )
    // Boards at the corners, and the ends of the beams that carry the front of the lower roof.
    k.box(
      g,
      wall - side * 2.7,
      (ground + 8 + beside(wall) - below) / 2,
      front - 1.2,
      5.4,
      beside(wall) - below - ground - 8,
      1.6,
      'trim',
    )
    k.box(
      g,
      wall - side * 2.2,
      (beside(wall) + over(wall) - below) / 2,
      gable - 1.2,
      4.4,
      over(wall) - beside(wall) - below,
      1.6,
      'trim',
    )
    k.box(
      g,
      turn - side * 1.4,
      level - 11.4,
      (low.face + front) / 2 + 1.2,
      5.4,
      8.4,
      front - low.face - 2,
      'trim',
      0.2,
    )
    lantern(k, g, wall - side * (side > 0 ? 12.1 : 6.1), ground + 78.1, front - 0.9, 4.1)
  }
  // The front plane of the lower roof, cut back from its level board to the gable behind it.
  const [left, right] = [south + low.inner, north - low.inner]
  pitched(
    k,
    g,
    'low-front',
    [
      [left, low.face],
      [right, low.face],
      [middle, gable],
    ],
    (_, z) => ahead(z),
    'x',
    lean,
  )
  const [a, b] = [south - big.out, north + big.out]
  fascia(
    k,
    g,
    'big',
    [
      [a, over(a)],
      [middle, over(middle)],
      [b, over(b)],
    ],
    big.face,
    6.4,
  )
  const [c, d] = [south - low.out, north + low.out]
  fascia(
    k,
    g,
    'low',
    [
      [c, beside(c)],
      [left, level],
      [right, level],
      [d, beside(d)],
    ],
    low.face,
    6,
  )

  const crest = (x: number) => Math.min(beside(x), ahead(front)) - below
  const bend = north + low.out - (ahead(front) - low.tip) / low.pitch
  const { door } = s
  shingles(
    k,
    g,
    'garage-front',
    [
      [south, ground + 8],
      [door.from, ground + 8],
      [door.from, door.head],
      [door.to, door.head],
      [door.to, ground + 8],
      [north, ground + 8],
      [north, crest(north)],
      [bend, crest(bend)],
      [south + north - bend, crest(bend)],
      [south, crest(south)],
    ],
    front,
  )
  shingles(
    k,
    g,
    'garage-gable',
    [
      [south, beside(south) - 6],
      [north, beside(north) - 6],
      [north, over(north) - below],
      [middle, over(middle) - below],
      [south, over(south) - below],
    ],
    gable,
  )
  shingles(
    k,
    g,
    'garage-north',
    [
      [front, ground],
      [s.porch, ground],
      [s.porch, s.lid],
      [upper, s.lid],
      [upper, over(north) - below],
      [gable, over(north) - below],
      [gable, beside(north) - below],
      [front, beside(north) - below],
    ],
    north - 0.9,
    true,
  )
  k.box(
    g,
    south - 0.45,
    (s.top + over(south) - below) / 2,
    (gable + upper) / 2,
    0.9,
    over(south) - below - s.top,
    upper - gable,
    'siding',
  )

  // White boards around the doors, with their upper corners cut, and along the foot of the wall over the concrete.
  const casing = k.geometry('garage-casing', () => {
    const w = 5.6
    const [a, b, h] = [door.from, door.to, door.head]
    const shape = new T.Shape(
      [
        [a - w, ground],
        [a, ground],
        [a, h],
        [b, h],
        [b, ground],
        [b + w, ground],
        [b + w, h + 0.8],
        [b + 0.8, h + w],
        [a - 0.8, h + w],
        [a - w, h + 0.8],
      ].map(([x, y]) => new T.Vector2(x, y)),
    )
    return new T.ExtrudeGeometry(shape, { depth: 2, bevelEnabled: false })
  })
  k.add(g, casing, 'trim', 0, 0, front - 2.4)
  for (const [a, b] of [
    [south, door.from - 5.6],
    [door.to + 5.6, north],
  ]) {
    k.box(g, (a + b) / 2, ground + 4, front - 0.4, b - a, 8, 1.6, 'concrete')
    k.box(g, (a + b) / 2, ground + 13.5, front - 1.2, b - a, 11, 1.5, 'trim')
  }

  // Eight-sided vent high in the gable.
  const vent = over(middle) - 19.5
  const plate = k.geometry('gable-vent', () =>
    new T.CylinderGeometry(10.4, 10.4, 1.6, 8).rotateY(Math.PI / 8),
  )
  k.add(g, plate, 'trim', middle, vent, gable - 1.6).rotation.x = Math.PI / 2
  for (let n = -3; n <= 3; n++)
    k.box(g, middle, vent + n * 2.2, gable - 2.5, 2 * Math.sqrt(66 - (n * 2.2) ** 2), 0.8, 0.5, 'slate')
}
