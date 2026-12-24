import * as T from 'three'
import { nearShape, terraceEdge, terraceOutline } from './geometry.ts'
import { blockWall } from './masonry.ts'
import type { Item, Point } from './model.ts'
import { Kit, seeded, type Tone } from './surfaces.ts'
import { loft } from './forms.ts'
import { sculpted, speciesSize, type Species } from './sculpted.ts'
import { yardTree } from './trees.ts'

// One draw call per plant. Curved sprays radiate from the branches, so they
// still have volume in the overhead view and when the camera walks past.
export function foliage(
  k: Kit,
  g: T.Group,
  kind: 'leaves' | 'firSpray' | 'blade' | 'cedarSpray' | 'weeping',
  count: number,
) {
  const blade = kind === 'blade'
  const shape = k.geometry('spray-' + kind, () => {
    const geo = new T.PlaneGeometry(1, 1, blade ? 4 : 1, blade ? 8 : 3).translate(0, 0.5, 0)
    const pos = geo.attributes.position
    for (let n = 0; n < pos.count; n++) {
      const x = pos.getX(n),
        t = pos.getY(n)
      pos.setZ(n, (blade ? 0.51 : 0.26) * t * t + (blade ? 0.19 : 0.09) * Math.abs(x))
    }
    geo.computeVertexNormals()
    return geo
  })
  const mesh = new T.InstancedMesh(shape, k.foliage(kind), count)
  mesh.count = 0
  mesh.castShadow = mesh.receiveShadow = true
  k.instances.add(mesh)
  g.add(mesh)
  const part = new T.Object3D()
  const tint = new T.Color()
  return (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw: number,
    pitch: number,
    roll: number,
    light: number,
  ) => {
    part.position.set(x, y, z)
    part.rotation.set(pitch, yaw, roll, 'YXZ')
    part.scale.set(w, h, h)
    part.updateMatrix()
    mesh.setMatrixAt(mesh.count, part.matrix)
    mesh.setColorAt(mesh.count, tint.setRGB(light, light, light * 0.89))
    mesh.count++
  }
}

function branch(
  k: Kit,
  g: T.Group,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  radius: number,
) {
  const delta = new T.Vector3(dx, dy, dz)
  const stem = k.cylinder(g, x + dx / 2, y + dy / 2, z + dz / 2, radius, delta.length(), 'bark', 1.91)
  stem.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize())
}

export function houseplant(
  k: Kit,
  g: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  finish: Tone,
  seed: number,
  // How far leaves may reach to the sides, and toward the back and front.
  side = w * 0.62,
  depth = side,
) {
  const slender = h / w > 1.9
  const species: Species = slender
    ? 'ficus'
    : (['philodendron', 'calathea', 'birdsnest', 'philodendron'] as const)[Math.abs(seed) % 4]
  const radius = Math.min(w * (slender ? 0.32 : 0.36), h * 0.24)
  const pot = Math.min(h * 0.4, radius * 1.9)
  const clay = finish === 'rust' || finish === 'maple'
  const body = loft(
    k,
    `pot:${radius.toFixed(2)}:${pot.toFixed(2)}:${clay}`,
    [
      { y: 0, w: radius * 1.36, d: radius * 1.36 },
      { y: pot * 0.04, w: radius * 1.46, d: radius * 1.46 },
      ...(clay
        ? [
            { y: pot * 0.74, w: radius * 1.84, d: radius * 1.84 },
            { y: pot * 0.76, w: radius * 2.02, d: radius * 2.02 },
          ]
        : [{ y: pot * 0.5, w: radius * 1.86, d: radius * 1.86 }]),
      { y: pot * 0.98, w: radius * 2.04, d: radius * 2.04 },
      { y: pot, w: radius * 1.98, d: radius * 1.98 },
      { y: pot * 0.98, w: radius * 1.84, d: radius * 1.84 },
      { y: pot * 0.9, w: radius * 1.8, d: radius * 1.8 },
      { y: pot * 0.89, w: 0.1, d: 0.1 },
    ],
    30,
  )
  k.add(g, body, finish, x, y, z)
  k.cylinder(g, x, y + pot * 0.9, z, radius * 0.9, 0.06, 'soil')
  // The scans are measured from their lowest leaf, which can hang below the soil.
  const hang = { philodendron: 0.2, ficus: 0.02, birdsnest: 0.02, calathea: 0.02 }[species]
  const [wide] = speciesSize(species)
  const tall = (h - pot * 0.9) / (1 - hang)
  const spread = Math.max(tall * 0.62, Math.min(tall * 1.25, (w * 1.12) / wide))
  if (slender) k.cylinder(g, x, y + pot * 0.9 + tall * 0.3, z, Math.max(0.14, w * 0.022), tall * 0.6, 'bark')
  // Turn and size the scan, then ease leaves that would pass through a wall or a neighbour back inside.
  const leaves = k.geometry(
    `houseplant:${[species, seed, spread, tall, side, depth].map((v) => (typeof v === 'number' ? v.toFixed(2) : v)).join(':')}`,
    () => {
      const geo = sculpted(k, species).clone()
      geo.scale(spread, tall, spread).rotateY(seed * 1.7)
      const { position } = geo.attributes
      for (let n = 0; n < position.count; n++)
        position.setXYZ(
          n,
          side * Math.tanh(position.getX(n) / side),
          position.getY(n),
          depth * Math.tanh(position.getZ(n) / depth),
        )
      geo.computeVertexNormals()
      return geo
    },
  )
  k.add(g, leaves, k.leafage(species), x, y + pot * 0.9 - tall * hang, z)
}

export function tree(k: Kit, g: T.Group, i: Item, lie?: Parameters<Kit['shadow']>[6], over?: Kit['roofAt']) {
  const { w, h, d } = i
  const spread = i.canopy ?? w
  const random = seeded(Math.round(i.x + i.z + 512))
  if (i.species) return yardTree(k, g, i, lie, over)
  const pine = i.finish === 'pine'
  const size = i.canopy ? Math.min(w, d) : w * 0.153
  k.cylinder(g, 0, h * 0.451, 0, size * 0.134, h * 0.902, 'bark', 3.73)
  k.shadow(g, 0, 0.41, 0, spread * 0.91, spread * 0.84)
  if (pine) {
    const count = k.tabletWalk ? 152 : 242
    const sprig = foliage(k, g, 'firSpray', count)
    for (let n = 0; n < count; n++) {
      const t = (n + random()) / count,
        angle = n * 2.4 + random() * 0.62
      const rad = spread * (0.09 + 0.356 * (1 - t)) * (0.82 + 0.19 * random())
      const y = h * (0.255 + t * 0.712)
      const a = Math.sin(angle),
        b = Math.cos(angle)
      if (n % 5 === 0) branch(k, g, 0, y, 0, rad * a * 0.68, -rad * 0.12, rad * b * 0.68, size * 0.017)
      sprig(
        a * size * 0.12,
        y,
        b * size * 0.12,
        rad * (0.46 + random() * 0.37),
        rad,
        angle,
        1.31 + random() * 0.63 - 0.39 * t - (t > 0.94 ? 0.65 : 0),
        random() * 0.99 - 0.5,
        0.63 + random() * 0.75 + t * 0.39,
      )
    }
    return
  }
  const arms = k.tabletWalk ? 18 : 26
  const clusters = k.tabletWalk ? 6 : 9
  const sprig = foliage(k, g, 'leaves', arms * clusters * 2)
  for (let j = 0; j < arms; j++) {
    const t = (j + 0.5) / arms,
      a = j * 2.4
    const rad = spread * (0.084 + 0.232 * Math.sin((t * Math.PI) / 2 + 0.82)) * (0.83 + 0.14 * random())
    const x = rad * Math.sin(a),
      z = rad * Math.cos(a)
    const base = h * (0.394 + 0.312 * t),
      y = h * (0.558 + 0.304 * t)
    branch(k, g, 0, base, 0, x, y - base, z, size * (0.034 + 0.032 * (1 - t)))
    for (const dir of [-1, 1]) {
      const length = spread * (0.065 + random() * 0.062),
        angle = a + dir * 1.27
      const dx = Math.sin(angle) * length,
        dz = Math.cos(angle) * length
      branch(k, g, x, y, z, dx, length, dz, size * 0.022)
      for (let n = 0; n < clusters; n++) {
        const b = n * 2.39 + angle
        const l = spread * (0.104 + random() * 0.125)
        sprig(
          x + dx * 0.61,
          y + length * 0.61,
          z + dz * 0.61,
          l,
          l,
          b,
          random() * 1.94 - 0.16,
          random() - 0.5,
          0.49 + random() * 0.68 + t * 0.19,
        )
      }
    }
  }
}

function soilBed(k: Kit, g: T.Group, { w, d, y }: Item, depth: number) {
  k.box(g, 0, (depth - y) / 2, 0, w, depth + y, d, 'soil', 1.3)
  const patch = k.geometry(`mulch-${w}-${d}`, () => {
    const geo = new T.PlaneGeometry(w, d)
    const { position, uv } = geo.attributes
    for (let j = 0; j < position.count; j++) uv.setXY(j, position.getX(j), position.getY(j))
    return geo
  })
  k.add(g, patch, k.floor('mulch'), 0, depth + 0.02, 0).rotation.x = -Math.PI / 2
}

// On uneven ground the plants stand in the soil that is already there. Low ones cover it like ivy.
export function plantingBed(k: Kit, g: T.Group, i: Item, lie?: (x: number, z: number) => number) {
  const { w, h, d } = i
  const random = seeded(Math.round(i.x + i.z + 512))
  const depth = lie ? 0 : h * 0.13
  if (!lie) soilBed(k, g, i, depth)
  const ivy = lie && h < 18
  const plants = Math.min(
    160,
    Math.max(Math.ceil(Math.max(w, d) / 13), Math.ceil((w * d) / (ivy ? 105 : 420))),
  )
  const count = k.tabletWalk ? 12 : 23
  const leaf = foliage(k, g, 'leaves', plants * count)
  for (let n = 0; n < plants; n++) {
    const u = (n + 0.5) / plants - 0.5,
      v = random() * 0.67 - 0.335
    const [x, z] = ivy
      ? [(random() - 0.5) * w, (random() - 0.5) * d]
      : [(w > d ? u : v) * w, (w > d ? v : u) * d]
    const ground = lie ? lie(x, z) : 0
    // Ivy stops at the edge of the bank it grows on.
    if (ivy && Math.abs(ground) > 15) continue
    const size = (h - depth) * (0.86 + random() * 0.69)
    for (let j = 0; j < count; j++) {
      const angle = j * 2.4 + random() * 0.47
      const t = j / count,
        radius = size * (0.6 + random() * 0.43)
      leaf(
        x,
        ground + depth - 0.22,
        z,
        radius * (0.72 + random() * 0.62),
        radius,
        angle,
        t * 1.13,
        random() - 0.55,
        0.45 + random() * 0.91,
      )
    }
    if (i.finish === 'cherry') {
      for (let b = 0; b < 4; b++) {
        const a = b * 2.4
        const blossom = k.add(
          g,
          k.geometry('rosebud', () => new T.SphereGeometry(1.07, 10, 7)),
          b % 2 ? 'rose' : 'cherry',
          x + Math.cos(a) * size * 0.29,
          ground + depth + size * 0.74,
          z + Math.sin(a) * size * 0.29,
        )
        blossom.scale.y = 0.86
      }
    }
  }
}

// Low leafy shrubs scattered through a bed, clear of its edges and standing in its soil.
export function shrubs(
  k: Kit,
  g: T.Group,
  bed: Point[],
  soil: (x: number, z: number) => number,
  count: number,
  seed: number,
) {
  const random = seeded(seed)
  const spots: Point[] = []
  const want = Math.min(70, count)
  const [x0, z0] = [Math.min(...bed.map((p) => p.x)), Math.min(...bed.map((p) => p.z))]
  const [w, d] = [Math.max(...bed.map((p) => p.x)) - x0, Math.max(...bed.map((p) => p.z)) - z0]
  for (let n = 0; n < want * 12 && spots.length < want; n++) {
    const p = { x: x0 + random() * w, z: z0 + random() * d }
    if (nearShape(bed, p, 0) && !bed.some((q, j) => nearShape([q, bed[(j + 1) % bed.length]], p, 13)))
      spots.push(p)
  }
  const leaves = k.tabletWalk ? 12 : 21
  const leaf = foliage(k, g, 'leaves', Math.max(1, spots.length) * leaves)
  for (const { x, z } of spots) {
    const size = 8 + random() * 9
    for (let j = 0; j < leaves; j++) {
      const radius = size * (0.6 + random() * 0.43)
      leaf(
        x,
        soil(x, z) - 0.2,
        z,
        radius * (0.72 + random() * 0.62),
        radius,
        j * 2.4 + random() * 0.47,
        (j / leaves) * 1.13,
        random() - 0.55,
        0.45 + random() * 0.91,
      )
    }
  }
}

// The wall, the soil and the planting all come from one outline, so they cannot drift apart.
export function terrace(k: Kit, g: T.Group, i: Item) {
  const outline = terraceOutline(i)
  const top = i.h - 3
  const flat = (points: typeof outline) => new T.Shape(points.map((p) => new T.Vector2(p.x, -p.z)))
  const smooth = new T.CatmullRomCurve3(terraceEdge(i).map((p) => new T.Vector3(p.x, 0, p.z)))
  const bed = [...smooth.getPoints(60).map((p) => ({ x: p.x, z: p.z })), ...outline.slice(-2)]
  const key = `${i.id}:${i.w}:${i.d}:${i.h}`
  const soil = k.geometry(`terrace-soil:${key}`, () => {
    const depth = Math.max(0.5, top - 0.1 + i.y)
    return new T.ExtrudeGeometry(flat(bed), { depth, bevelEnabled: false })
  })
  k.add(g, soil, 'soil', 0, -i.y, 0).rotation.x = -Math.PI / 2
  const cover = k.geometry(`terrace-mulch:${key}`, () => new T.ShapeGeometry(flat(bed)))
  k.add(g, cover, k.floor('mulch'), 0, top, 0).rotation.x = -Math.PI / 2
  blockWall(k, g, `terrace:${key}`, terraceEdge(i).reverse(), { height: i.h, depth: 9 })
  shrubs(k, g, bed, () => top, Math.ceil((i.w * i.d) / 900), Math.round(i.x + i.z + 512))
}
