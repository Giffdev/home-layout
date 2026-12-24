// Things standing in the yard, drawn from the footage in real inches around the item's own floor center.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Item } from './model.ts'
import { gather, tube, type V3 } from './forms.ts'
import { blockWall } from './masonry.ts'
import { Kit, seeded, type Tone } from './surfaces.ts'
import { foliage } from './planting.ts'
import { rampSides } from './shedPlan.ts'
import { gardenBlock, Lumber, type RGB } from './yard.ts'

export const mossy: RGB = [104, 95, 70],
  gray: RGB = [126, 117, 100]
// Boards on two side rails, from the front edge of the landing down to the mulch. The ramp heads off at an angle
// past the big tree, so its boards stay parallel to the landing while their ends step sideways.
export function shedRamp(k: Kit, g: T.Group, { w, d, h }: Item) {
  const wood = new Lumber(77)
  const { north, south } = rampSides({ w, d, h })
  const on = ([a, b]: [V3, V3], t: number, dx = 0, dy = 0): V3 => [
    a[0] + (b[0] - a[0]) * t + dx,
    a[1] + (b[1] - a[1]) * t + dy,
    a[2] + (b[2] - a[2]) * t,
  ]
  const slab = (from: number, to: number, out: number, low: number, high: number) =>
    [low, high].flatMap((y) => [
      on(south, to, -out, y),
      on(north, to, out, y),
      on(north, from, out, y),
      on(south, from, -out, y),
    ])
  const rows = 15
  for (let n = 0; n < rows; n++)
    wood.solid(slab(n / rows, (n + 1) / rows - 0.005, 0.7, -1.4, 0), n % 4 === 1 ? mossy : gray, 0.18)
  for (const side of [north, south])
    wood.solid(
      [-7, -1.4]
        .flatMap((y) => [
          on(side, 1, -0.75, y + 2),
          on(side, 1, 0.75, y + 2),
          on(side, 0, 0.75, y),
          on(side, 0, -0.75, y),
        ])
        .map((p, n): V3 => (n % 4 < 2 && n > 3 ? [p[0], p[1] - 2, p[2]] : p)),
      [116, 96, 74],
      0.1,
    )
  wood.mesh(k, g, `ramp:${w}:${d}:${h}`)
}

// One large fan behind a round wire guard on the left, a louvered panel on the right, and a cover over the pipes.
export function sideDischarge(k: Kit, g: T.Group, { w, d, h }: Item) {
  const feet = 2.6,
    tall = h - feet,
    face = d / 2
  for (const x of [-1, 1]) {
    k.box(g, x * w * 0.36, feet / 2, 0, 3, feet, d + 1.6, 'metal', 0.3)
    k.box(g, x * w * 0.36, 0.35, d / 2 + 1.2, 3.4, 0.7, 2.4, 'metal', 0.2)
  }
  k.box(g, 0, feet + tall / 2, 0, w, tall, d - 0.5, 'china', 0.8)
  k.box(g, 0, h - 0.6, 0, w + 0.4, 1.2, d, 'china', 0.5)
  k.box(g, 0, feet + 0.8, 0, w + 0.2, 1.6, d - 0.1, 'platinum', 0.3)
  const x = -w * 0.17,
    y = feet + tall * 0.5,
    r = Math.min(tall * 0.42, w * 0.31)
  const dark = k.cylinder(g, x, y, face - 0.2, r, 0.3, 'black')
  dark.rotation.x = Math.PI / 2
  const rim = k.geometry(`fan-rim:${r.toFixed(2)}`, () => new T.TorusGeometry(r * 1.02, 0.42, 8, 64))
  k.add(g, rim, 'china', x, y, face)
  const blade = k.geometry(`fan-blade:${r.toFixed(2)}`, () => {
    const shape = new T.Shape()
    shape.moveTo(r * 0.16, -r * 0.1)
    shape.bezierCurveTo(r * 0.5, -r * 0.42, r * 0.86, -r * 0.3, r * 0.9, r * 0.04)
    shape.bezierCurveTo(r * 0.76, r * 0.26, r * 0.44, r * 0.2, r * 0.14, r * 0.14)
    shape.closePath()
    return new T.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }).rotateY(-0.02)
  })
  for (let n = 0; n < 3; n++)
    k.add(g, blade, 'graphite', x, y, face + 0.02).rotation.z = (n * Math.PI * 2) / 3 + 0.4
  k.cylinder(g, x, y, face + 0.1, r * 0.2, 0.4, 'graphite').rotation.x = Math.PI / 2
  // The guard: close rings, held by spokes.
  const guard = k.geometry(`fan-guard:${r.toFixed(2)}`, () => {
    const position: number[] = [],
      index: number[] = []
    const ring = (radius: number, thick: number, z: number) => {
      const base = position.length / 3
      for (let n = 0; n <= 60; n++) {
        const a = (n * Math.PI) / 30
        for (const q of [radius - thick, radius + thick]) position.push(q * Math.cos(a), q * Math.sin(a), z)
      }
      for (let n = 0; n < 60; n++) {
        const a = base + n * 2
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
    for (let n = 1; n <= 10; n++) ring((r * n) / 10, 0.05, 0.62 - 0.5 * (n / 10) ** 6)
    for (let n = 0; n < 8; n++) {
      const a = (n * Math.PI) / 4 + 0.39,
        base = position.length / 3
      const [c, s] = [Math.cos(a), Math.sin(a)]
      for (const [q, side] of [
        [r * 0.08, -0.14],
        [r * 0.08, 0.14],
        [r * 1.06, -0.14],
        [r * 1.06, 0.14],
      ])
        position.push(q * c - side * s, q * s + side * c, 0.66)
      index.push(base, base + 2, base + 1, base + 1, base + 2, base + 3)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2))
    geo.setIndex(index)
    geo.computeVertexNormals()
    return geo
  })
  k.add(g, guard, 'platinum', x, y, face + 0.15)
  k.cylinder(g, x, y, face + 0.8, r * 0.12, 0.3, 'platinum').rotation.x = Math.PI / 2
  // Right-hand panel with its louvers, seam and badge.
  const px = w * 0.355
  k.box(g, w * 0.215, feet + tall / 2, face - 0.24, 0.16, tall - 3, 0.12, 'platinum')
  const slots: [V3, V3][] = Array.from({ length: 9 }, (_, n) => [
    [px, feet + tall * 0.34 + n * 1.5, face - 0.18],
    [w * 0.22, 0.42, 0.12],
  ])
  k.add(
    g,
    gather(k, `louvers:${w}`, () => new T.BoxGeometry(), slots),
    'graphite',
    0,
    0,
    0,
  )
  k.box(g, px, feet + tall * 0.86, face - 0.18, w * 0.13, 1.1, 0.12, 'platinum')
  // Pipe cover, and the white line cover back to the wall. The run along the house is part of the house.
  k.box(g, w / 2 + 1.6, feet + tall * 0.34, -d * 0.12, 3.4, tall * 0.42, d * 0.46, 'china', 0.5)
  const wall = -24.6
  k.box(g, w / 2 + 1.8, tall * 0.65, (wall - d * 0.2) / 2, 2.6, 5.2, -wall - d * 0.2, 'trim', 0.5)
}

// A round of garden block under a flat cap, filled with lava rock around a steel burner.
export function firePit(k: Kit, g: T.Group, { w, h }: Item) {
  const r = w / 2
  const depth = 8.5
  const loop = Array.from({ length: 22 }, (_, n) => {
    const a = (-n * Math.PI * 2) / 22
    return { x: (r - depth / 2) * Math.cos(a), z: (r - depth / 2) * Math.sin(a) }
  })
  const foot = 5
  blockWall(k, g, `pit:${w}:${h}`, loop, {
    height: h + foot,
    depth,
    closed: true,
    tint: gardenBlock,
    finish: 'tumbled',
    bow: 0.4,
    seed: 91,
  }).position.y = -foot
  k.cylinder(g, 0, h - 4.4, 0, r - depth + 0.4, 1, 'metal')
  const random = seeded(167)
  const rocks: [V3, V3][] = Array.from({ length: 190 }, (_, n) => {
    const q = (r - depth - 1) * Math.sqrt(random()),
      a = n * 2.4,
      s = 0.9 + random() * 1.3
    return [
      [Math.cos(a) * q, h - 3.6 + random() * 0.9, Math.sin(a) * q],
      [s * 1.2, s * (0.7 + random() * 0.4), s],
    ]
  })
  k.add(
    g,
    gather(k, `lava:${w}`, () => new T.IcosahedronGeometry(1), rocks),
    'charcoal',
    0,
    0,
    0,
  )
  const burner = k.geometry(`burner:${w}`, () =>
    new T.TorusGeometry(r * 0.42, 0.55, 8, 48).rotateX(Math.PI / 2),
  )
  k.add(g, burner, 'steel', 0, h - 2.5, 0)
}

const cedar: RGB = [130, 108, 88]
// Fan-backed chair with a sloping slatted seat and wide flat arms. It faces +z.
export function adirondack(k: Kit, g: T.Group, { w, d, h }: Item) {
  const wood = new Lumber(Math.round(g.position.x * 3) + 900)
  const half = w / 2
  for (const side of [-1, 1]) {
    // The long side rail runs from the front of the seat down to the ground behind.
    wood.place.makeRotationX(-0.3).setPosition(side * (half - 5.6), 8.6, -1)
    wood.box(0, 0, 0, 1, 4.6, d - 1, cedar)
    wood.place.identity()
    wood.box(side * (half - 4.4), 10.6, d / 2 - 4.4, 1, 21.2, 4.4, cedar)
    wood.box(side * (half - 3.3), 17.8, d / 2 - 4.4, 2.6, 5, 1, cedar)
    wood.place.makeRotationX(-0.03).setPosition(side * (half - 3.2), 21.7, 0.6)
    wood.box(0, 0, 0, 5.6, 0.95, d * 0.8, cedar)
    wood.place.identity()
    wood.box(side * (half - 3.6), 16, -d * 0.3, 1, 11.4, 2.6, cedar)
  }
  const seat = w - 12
  for (let n = 0; n < 6; n++) {
    const t = n / 5
    wood.place.makeRotationX(-0.3).setPosition(0, 15.6 - t * 5.2, d / 2 - 4.6 - t * 17)
    wood.box(0, 0, 0, seat + 2.4, 0.9, 3.1, cedar)
  }
  wood.place.identity()
  wood.box(0, 12.6, d / 2 - 2.6, seat + 2.4, 5.4, 0.95, cedar)
  // Seven back slats spread like a fan, the middle one tallest.
  const tilt = new T.Matrix4().makeRotationX(-0.42)
  const base = new T.Matrix4().makeTranslation(0, 8.8, -d * 0.18)
  for (let n = -3; n <= 3; n++) {
    const long = h * 0.86 - Math.abs(n) ** 1.7 * 0.95
    wood.place
      .copy(base)
      .multiply(tilt)
      .multiply(new T.Matrix4().makeRotationZ(-n * 0.036))
    const x = n * (seat / 7.4)
    wood.board(x - 1.15, x + 1.15, -0.42, 0.42, [0], [long], cedar)
  }
  for (const [y, wide] of [
    [5, seat],
    [18.5, seat + 3.4],
  ]) {
    wood.place.copy(base).multiply(tilt)
    wood.box(0, y, -0.95, wide, 2.6, 1, cedar)
  }
  wood.mesh(k, g, `adirondack:${w}:${d}:${h}:${Math.round(g.position.x)}`)
}

// A flat stone with worn corners, or a square paver, sunk level with the lawn.
export function flagstone(k: Kit, g: T.Group, i: Item) {
  const square = i.finish !== 'stone'
  const random = seeded(Math.round(i.x * 7 + i.z))
  const slab = k.geometry(`flag:${i.w}:${i.d}:${i.x}`, () => {
    const count = square ? 4 : 10
    const edge = Array.from({ length: count }, (_, n) => {
      if (square) return new T.Vector2([-1, 1, 1, -1][n] * (i.w / 2), [-1, -1, 1, 1][n] * (i.d / 2))
      const a = (n / count) * Math.PI * 2 + (random() - 0.5) * 0.4
      const r =
        (Math.abs(Math.cos(a)) ** 3 + Math.abs(Math.sin(a)) ** 3) ** (-1 / 3) * (0.86 + random() * 0.14)
      return new T.Vector2((Math.cos(a) * r * i.w) / 2, (Math.sin(a) * r * i.d) / 2)
    })
    const geo = new T.ExtrudeGeometry(new T.Shape(edge), {
      depth: 2.4,
      bevelThickness: 0.25,
      bevelSize: 0.25,
      bevelOffset: -0.25,
      bevelSegments: 2,
    }).rotateX(-Math.PI / 2)
    const { uv, position } = geo.attributes
    if (square) {
      // One whole stone from the paving sheet, darkened and greened a little by moss.
      const [c, q] = [Math.floor(random() * 4), Math.floor(random() * 4)]
      const [t, warm] = i.finish === 'cement' ? [0.43 + random() * 0.07, 0.93] : [0.74 + random() * 0.16, 1]
      const tone = new Float32Array(position.count * 3)
      for (let n = 0; n < uv.count; n++) {
        uv.setXY(
          n,
          18 * c + 9 + (position.getX(n) / i.w) * 16.6,
          12 * q + 6 + (position.getZ(n) / i.d) * 10.6,
        )
        tone.set([(t * 0.93) / warm, t, t * 0.8], n * 3)
      }
      geo.setAttribute('color', new T.BufferAttribute(tone, 3))
    } else for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) / 34 + i.x / 34, uv.getY(n) / 34)
    return geo
  })
  k.add(g, slab, square ? k.paving('pavers') : k.tint('stone', 0.84), 0, i.h - 2.6, 0)
}

// Molded steps up to the spa: two treads between curved side panels.
export function spaSteps(k: Kit, g: T.Group, i: Item) {
  const { w, d, h } = i
  const side = k.geometry(`spa-steps:${w}:${d}:${h}`, () => {
    // Drawn from the back of the panel forward, as seen from its left.
    const shape = new T.Shape()
    shape.moveTo(d / 2, 0)
    shape.lineTo(d / 2, h)
    shape.lineTo(1.5, h)
    shape.quadraticCurveTo(-1.5, h, -1.5, h * 0.76)
    shape.quadraticCurveTo(-1.5, h * 0.53, -4, h * 0.53)
    shape.lineTo(-d / 2 + 3, h * 0.53)
    shape.quadraticCurveTo(-d / 2, h * 0.53, -d / 2, h * 0.3)
    shape.lineTo(-d / 2, 0)
    shape.lineTo(-d / 2 + 4, 0)
    shape.quadraticCurveTo(0, h * 0.34, d / 2 - 4, 0)
    shape.closePath()
    return new T.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: false }).rotateY(Math.PI / 2)
  })
  const tone = k.mat(i.finish)
  for (const x of [-w / 2, w / 2 - 1.6]) k.add(g, side, tone, x, 0, 0)
  for (const [top, from, to] of [
    [h, -d / 2, 0.6],
    [h * 0.53, 0.8, d / 2 - 0.6],
  ]) {
    k.box(g, 0, top - 0.5, (from + to) / 2, w - 1, 1.6, to - from, tone, 0.6)
    k.box(g, 0, top - h * 0.24, to - 1.4, w - 3, h * 0.44, 0.8, tone, 0.2)
    // Ribs on the tread.
    for (let n = 1; n < 6; n++)
      k.box(g, 0, top + 0.33, from + ((to - from) * n) / 6, w - 5, 0.16, 0.7, k.tint(i.finish, 0.72))
  }
}

// Broken granite: flat faces struck off a rough ball.
export function boulder(k: Kit, g: T.Group, i: Item) {
  const random = seeded(Math.round(i.w * 31 + i.d * 17 + i.x))
  const rock = k.geometry(`rock:${i.id}`, () => {
    const form = new T.IcosahedronGeometry(1, 5)
    const cuts = Array.from({ length: 13 }, (_, n) => {
      const y = 1 - (2 * (n + 0.5)) / 13,
        a = n * 2.4 + random() * 1.1
      const q = Math.sqrt(1 - y * y)
      return { n: new T.Vector3(q * Math.cos(a), y, q * Math.sin(a)), d: 0.7 + random() * 0.26 }
    })
    const { position } = form.attributes
    const p = new T.Vector3()
    for (let n = 0; n < position.count; n++) {
      p.fromBufferAttribute(position, n).normalize()
      const reach = Math.min(1.06, ...cuts.map((c) => (p.dot(c.n) > 0.05 ? c.d / p.dot(c.n) : 9)))
      const rough = 1 + 0.018 * Math.sin(p.x * 21 + p.z * 13) + 0.014 * Math.sin(p.y * 31 + p.x * 9)
      p.multiplyScalar(reach * rough)
      position.setXYZ(n, (p.x * i.w) / 1.7, p.y * i.h * 0.68, (p.z * i.d) / 1.7)
    }
    form.computeVertexNormals()
    const { uv, normal } = form.attributes
    const at = [position.getX, position.getY, position.getZ].map(
      (read) => (n: number) => read.call(position, n) / 26,
    )
    for (let n = 0; n < uv.count; n += 3) {
      const facing = [normal.getX(n), normal.getY(n), normal.getZ(n)].map(Math.abs)
      const [a, b] = [0, 1, 2].filter((axis) => axis !== facing.indexOf(Math.max(...facing)))
      for (let j = n; j < n + 3; j++) uv.setXY(j, at[a](j), at[b](j))
    }
    return form
  })
  k.add(g, rock, i.finish === 'stone' ? k.granite() : k.tint(i.finish, 0.8), 0, i.h * 0.34, 0)
}

// Four-post pergola top: capitals, doubled beams, rafters with curved tails, and cloth slung between them.
export function pergola(k: Kit, g: T.Group, { w, d, h }: Item) {
  const paint: Tone = 'smoke'
  const beam = 5.5
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const [px, pz] = [x * (w / 2 - 2.75), z * (d / 2 - 2.75)]
      k.box(g, px, 0.7, pz, 7.4, 1.4, 7.4, paint, 0.2)
      k.box(g, px, 2.6, pz, 6.5, 2.6, 6.5, paint, 0.2)
    }
  for (const z of [-1, 1])
    for (const side of [-1, 1])
      k.box(g, 0, 4 + beam / 2, z * (d / 2 - 2.75) + side * 3.6, w + 15, beam, 1.5, paint, 0.1)
  const tail = k.geometry(`rafter:${d}:${h}`, () => {
    const tall = h - 4 - beam + 1.6,
      long = d / 2 + 9
    const shape = new T.Shape()
    shape.moveTo(-long, tall)
    shape.lineTo(long, tall)
    shape.bezierCurveTo(long, tall * 0.5, long - 3, 0.6, long - 8, 0)
    shape.lineTo(-long + 8, 0)
    shape.bezierCurveTo(-long + 3, 0.6, -long, tall * 0.5, -long, tall)
    return new T.ExtrudeGeometry(shape, { depth: 1.5, bevelEnabled: false }).rotateY(Math.PI / 2)
  })
  const count = 7
  for (let n = 0; n < count; n++) k.add(g, tail, paint, (n / (count - 1) - 0.5) * (w - 7) - 0.75, 3 + beam, 0)
  // Loops of cloth from rod to rod, all the way back.
  const span = d - 11
  const cloth = k.geometry(`slung:${w}:${d}`, () => {
    const wide = w * 0.65
    const sheet = new T.PlaneGeometry(wide, span, 6, 98).rotateX(-Math.PI / 2)
    const { position, uv } = sheet.attributes
    for (let n = 0; n < position.count; n++) {
      const t = position.getZ(n) / span + 0.5,
        x = position.getX(n) / wide
      const drop = Math.abs(Math.sin(t * Math.PI * 7)) ** 0.75
      position.setY(n, -9.5 * drop * (0.86 + 0.14 * Math.cos(x * 9 + Math.floor(t * 7) * 2)))
      position.setZ(n, position.getZ(n) + 1.6 * Math.sin(t * Math.PI * 14) * drop)
      uv.setXY(n, (x * wide) / 9, (t * span * 1.7) / 9)
    }
    sheet.computeVertexNormals()
    return sheet
  })
  // Pushed back to the north side, over about two thirds of the frame.
  k.add(g, cloth, k.awning(), w * 0.13, 4.4, 0)
}

// Covered spa: a slatted skirt under a molded lip, and two insulated halves folded over a lifter bar.
export function coveredSpa(k: Kit, g: T.Group, { w, d, h }: Item) {
  const skirt: Tone = 'spaPanel'
  const lip = h - 5.2
  k.box(g, 0, 0.4, 0, w - 4, 4.8, d - 4, 'iron', 0.6)
  k.box(g, 0, (lip + 2) / 2, 0, w - 3.2, lip - 2, d - 3.2, skirt, 2.4)
  const slats: [V3, V3][] = []
  for (const side of [-1, 1]) {
    for (let n = 0; n < 38; n++) {
      const t = (n + 0.5) / 38 - 0.5
      slats.push([
        [t * (w - 12), (lip + 2.6) / 2, side * (d / 2 - 1.5)],
        [(w - 12) / 38 - 0.3, lip - 4, 0.5],
      ])
      slats.push([
        [side * (w / 2 - 1.5), (lip + 2.6) / 2, t * (d - 12)],
        [0.5, lip - 4, (d - 12) / 38 - 0.3],
      ])
    }
    // Seams where the panels come off.
    k.box(g, -w * 0.07, (lip + 2.6) / 2, side * (d / 2 - 1.15), 0.5, lip - 4, 0.4, 'iron')
    k.box(g, side * (w / 2 - 1.15), (lip + 2.6) / 2, 0, 0.4, lip - 4, 0.5, 'iron')
  }
  k.add(
    g,
    gather(k, `slats:${w}:${d}:${h}`, () => new T.BoxGeometry(), slats),
    skirt,
    0,
    0,
    0,
  )
  k.box(g, 0, lip + 0.6, 0, w - 0.6, 3.2, d - 0.6, k.tint(skirt, 0.82), 1.4)
  // The cover drops over the lip and rises a little to its fold.
  k.box(g, 0, h - 2.6, 0, w + 0.8, 4.6, d + 0.8, 'tarp', 1.4)
  for (const side of [-1, 1]) {
    const half = k.box(g, 0, h + 0.7, side * (d / 4), w - 0.6, 3.4, d / 2 - 0.8, 'tarp', 1.1)
    half.rotation.x = side * 0.026
    for (const end of [-1, 1]) {
      k.box(g, end * w * 0.33, h - 4.6, side * (d / 2 + 0.55), 1.6, 5.4, 0.3, 'tarp', 0.1)
      k.box(g, end * w * 0.33, h - 7.4, side * (d / 2 - 0.3), 2.3, 1.6, 0.8, 'black', 0.2)
    }
  }
  // Lifter: a tube through the fold, with an arm down each side.
  k.cylinder(g, 0, h + 3.2, 0.4, 0.75, w + 7, 'black').rotation.z = Math.PI / 2
  for (const side of [-1, 1]) {
    const arm = k.box(g, side * (w / 2 + 2.8), h - 4.4, 7.4, 1.1, 1.5, 21, 'black', 0.3)
    arm.rotation.x = 0.8
    k.box(g, side * (w / 2 + 1.6), h - 12, 14.4, 2.6, 6, 4, 'black', 0.3)
  }
}

// Loose leafy shrub on thin stems, with flowers when its finish is a flower color.
export function shrub(k: Kit, g: T.Group, i: Item) {
  const { w, d, h } = i
  const random = seeded(Math.round(i.x * 3 + i.z))
  const flowers = i.finish === 'cherry' || i.finish === 'ivory' || i.finish === 'rose'
  const stems = Math.round((7 + w / 8) * (i.kind === 'shrub' ? 1 : 1.6))
  const count = k.tabletWalk ? 12 : 26
  const leaf = foliage(k, g, 'leaves', stems * count)
  const twigs: [V3, V3][] = []
  for (let n = 0; n < stems; n++) {
    const a = n * 2.4 + random(),
      reach = (0.2 + 0.8 * Math.sqrt(random())) * 0.4
    const tip: V3 = [Math.sin(a) * w * reach, h * (0.5 + random() * 0.38), Math.cos(a) * d * reach]
    k.add(
      g,
      tube(
        k,
        `twig:${i.id}:${n}`,
        [[tip[0] * 0.12, -1, tip[2] * 0.12], [tip[0] * 0.5, tip[1] * 0.55, tip[2] * 0.42], tip],
        0.24,
        6,
        5,
      ),
      'bark',
      0,
      0,
      0,
    )
    for (let j = 0; j < count; j++) {
      const t = 0.35 + (0.7 * j) / count,
        s = h * (0.06 + random() * 0.06) + 2.6
      leaf(
        tip[0] * t + (random() - 0.5) * w * 0.16,
        tip[1] * t + (random() - 0.4) * h * 0.14,
        tip[2] * t + (random() - 0.5) * d * 0.16,
        s,
        s,
        random() * 6.28,
        0.3 + random() * 1.5,
        random() - 0.5,
        0.5 + random() * 0.55,
      )
    }
    // Blooms sit at the ends of the stems, and some lower down.
    const petals = i.finish === 'ivory' ? 2.1 : 1.5
    if (flowers)
      for (const t of i.kind === 'shrub' ? [1.04] : [1.05, 0.86, 0.7])
        if (random() < 0.62)
          twigs.push([
            [tip[0] * t * 1.12, tip[1] * t + 2.6, tip[2] * t * 1.12],
            [petals, petals * 0.72, petals],
          ])
  }
  if (twigs.length)
    k.add(
      g,
      gather(k, `blooms:${i.id}`, () => new T.IcosahedronGeometry(1, 2), twigs),
      i.finish,
      0,
      0,
      0,
    )
}

// A quilted hammock between two trees. The higher hook is at +x. Blue on top, striped below, with white
// cords.
export function hammock(k: Kit, g: T.Group, { w, d, h }: Item) {
  const [bar, far] = [0.295 * w, -0.342 * w],
    [top, end] = [0.57 * h, 0.515 * h]
  const [from, to] = [far + 2.4, bar - 2.4],
    low = 0.375 * h,
    dip = 0.436
  // Height along the cloth: through both bars and the lowest point.
  const hang = (t: number) =>
    (end * (t - dip) * (t - 1)) / dip +
    (low * t * (t - 1)) / (dip * (dip - 1)) +
    (top * t * (t - dip)) / (1 - dip)
  const spot = (t: number, v: number, drop = 0): V3 => [
    from + (to - from) * t,
    hang(t) + 2.6 * ((v / (d / 2)) ** 2 - 1) * Math.sin(Math.PI * t) - drop,
    v,
  ]
  const sheet = (cols: number, rows: number, at: (a: number, b: number) => V3, up: boolean) => {
    const position: number[] = [],
      uv: number[] = [],
      index: number[] = []
    for (let r = 0; r <= rows; r++)
      for (let c = 0; c <= cols; c++) {
        position.push(...at(c / cols, r / rows))
        uv.push((c / cols) * 6, (r / rows) * 4)
        if (r < rows && c < cols) {
          const n = r * (cols + 1) + c
          const quad = [n, n + cols + 1, n + 1, n + 1, n + cols + 1, n + cols + 2]
          index.push(...(up ? quad : quad.reverse()))
        }
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(index)
    geo.computeVertexNormals()
    return geo
  }
  const size = `${w}:${d}:${h}`
  const puff = (a: number) => Math.sqrt(Math.abs(Math.sin(Math.PI * a)))
  k.add(
    g,
    k.geometry(`hammock:${size}`, () =>
      sheet(
        84,
        60,
        (t, r) => {
          const v = (r - 0.5) * d,
            [x, y, z] = spot(t, v)
          // The quilting lies flat along the hem.
          const flat = Math.min(1, (d / 2 - Math.abs(v)) / 3.5)
          return [x, y + 1.15 * flat * puff((x + v) / 9) * puff((x - v) / 9), z]
        },
        true,
      ),
    ),
    k.mat('hammock', 'linen'),
    0,
    0,
    0,
  )
  // Striped cloth underneath, one mesh for each color.
  const stripes: [Tone, number][] = [
    ['eggshell', 3.4],
    ['powder', 1],
    ['eggshell', 0.7],
    ['charcoal', 0.45],
    ['eggshell', 0.7],
    ['powder', 2.2],
  ]
  const wide = stripes.reduce((sum, [, n]) => sum + n, 0)
  for (const tone of ['eggshell', 'powder', 'charcoal'] as const) {
    const under = k.geometry(`hammock-under:${tone}:${size}`, () => {
      const parts: T.BufferGeometry[] = []
      for (let base = -d / 2; base < d / 2; base += wide) {
        let at = base
        for (const [name, n] of stripes) {
          const [a, b] = [at, Math.min(at + n, d / 2)]
          if (name === tone && b > a) parts.push(sheet(26, 1, (t, r) => spot(t, a + (b - a) * r, 0.5), false))
          at += n
        }
      }
      return mergeGeometries(parts)!
    })
    k.add(g, under, tone, 0, 0, 0)
  }
  for (const side of [-1, 1])
    k.add(
      g,
      tube(
        k,
        `hammock-hem:${side}:${size}`,
        Array.from({ length: 13 }, (_, n) => spot(n / 12, (side * d) / 2, 0.15)),
        0.42,
        40,
        6,
      ),
      'hammock',
      0,
      0,
      0,
    )
  for (const [x, y] of [
    [bar, top],
    [far, end],
  ])
    k.box(g, x, y, 0, 1.2, 2.1, 50, 'composite', 0.35)
  // Cords fan out from a ring to the holes in each bar, and lace the cloth to it.
  const cords = k.geometry(`hammock-cords:${size}`, () => {
    const parts: T.BufferGeometry[] = []
    const [a, b, up] = [new T.Vector3(), new T.Vector3(), new T.Vector3(0, 1, 0)]
    const cord = (p: V3, q: V3, r: number) => {
      a.set(...p)
      b.set(...q)
      const long = a.distanceTo(b)
      parts.push(
        new T.CylinderGeometry(r, r, long, 5, 1, true)
          .applyQuaternion(new T.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()))
          .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2),
      )
    }
    for (const [x, y, ring, high, t] of [
      [bar, top, w / 2 - 1.8, h - 3.4, 1],
      [far, end, 1.8 - w / 2, h * 0.81, 0],
    ])
      for (let n = 0; n < 13; n++) {
        const v = (n - 6) * 3.9
        cord([ring, high, 0], [x, y, v], 0.13)
        const edge = spot(t, (v * d) / 50)
        cord([x, y, v], [edge[0], edge[1] + 0.2, edge[2] - 1.1], 0.15)
        cord([x, y, v], [edge[0], edge[1] + 0.2, edge[2] + 1.1], 0.15)
      }
    return mergeGeometries(parts)!
  })
  k.add(g, cords, 'eggshell', 0, 0, 0)
  const ring = k.geometry('hammock-ring', () => new T.TorusGeometry(1.1, 0.2, 8, 24))
  for (const [x, y] of [
    [w / 2 - 1, h - 2.6],
    [1 - w / 2, h * 0.82],
  ]) {
    k.add(g, ring, 'steel', x, y, 0)
    k.box(g, x + Math.sign(x) * 0.9, y + 0.9, 0, 2.2, 0.5, 0.5, 'metal', 0.2)
  }
}

// Bird feeder with a camera behind its perch, screwed to a trunk, and the small panel that powers it. Faces +z.
export function birdFeeder(k: Kit, g: T.Group, { w, d, h }: Item) {
  const body = h * 0.52
  k.box(g, 0, body * 0.55, 0, w * 0.66, body * 0.86, d * 0.72, 'natural', 0.5)
  const roof = k.geometry(`feeder-roof:${w}:${d}`, () => {
    const shape = new T.Shape([
      new T.Vector2(-w / 2, 0),
      new T.Vector2(w / 2, 0),
      new T.Vector2(w / 2 - 0.3, 0.7),
      new T.Vector2(0.5, 3.1),
      new T.Vector2(-0.5, 3.1),
      new T.Vector2(0.3 - w / 2, 0.7),
    ])
    return new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2)
  })
  k.add(g, roof, 'mint', 0, body, 0.4)
  k.box(g, 0, 0.7, d * 0.18, w * 0.78, 1.4, d * 0.95, 'natural', 0.3)
  k.box(g, 0, 1.6, d * 0.56, w * 0.98, 0.6, 1, 'mint', 0.25)
  k.box(g, 0, body * 0.5, -d * 0.42, 1.8, 4, 2.6, 'white', 0.2)
  k.box(g, 0, body * 0.46, d * 0.37, 3.1, 4.6, 0.7, 'white', 0.9)
  k.box(g, 0, body * 0.46, d * 0.42, 2.5, 3.9, 0.7, 'black', 0.8)
  for (const y of [0.95, -0.7])
    k.cylinder(g, 0, body * 0.46 + y, d * 0.48, 0.62, 0.3, 'screen').rotation.x = Math.PI / 2
  const panel = new T.Group()
  panel.position.set(-w * 0.2, h - 3.4, 0.6)
  panel.rotation.set(-0.5, 0.12, 0.2)
  g.add(panel)
  k.box(panel, 0, 0, 0, w * 0.84, 6.6, 0.5, 'platinum', 0.12)
  k.box(panel, 0, 0, 0.22, w * 0.76, 5.9, 0.14, 'ebony')
  k.cylinder(g, -w * 0.12, h - 6.6, -d * 0.2, 0.5, 3.6, 'white')
}
