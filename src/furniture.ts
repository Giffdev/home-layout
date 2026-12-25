import { digitalPiano } from './digitalPiano.ts'
import * as T from 'three'
import { roomba, ukulele } from './homeware.ts'
import { monitorCount, type Item, type Room } from './model.ts'
import {
  ceilingHeight,
  floorHeight,
  gardenPath,
  islandDepth,
  rad,
  retainingEdge,
  surface,
} from './geometry.ts'
import { loft, reflects } from './forms.ts'
import { blockWall } from './masonry.ts'
import { Kit, color, seeded, type Fabric, type Tone } from './surfaces.ts'
import { houseplant, plantingBed, terrace, tree } from './planting.ts'
import { cushion, throwBlanket, tufted } from './softFurnishings.ts'
import { realSpines } from './realSpines.ts'
import { fitted } from './fitted.ts'
import { sedan } from './car.ts'

export function furniture(k: Kit, i: Item, r: Room, records: string[] = [], clearSwitch = false) {
  const g = new T.Group(),
    { w, h, d, finish: f, kind } = i
  g.position.set(r.x + i.x, floorHeight(r, r.z + i.z, r.x + i.x) + i.y, r.z + i.z)
  g.rotation.y = -rad(i.r)
  g.userData.pick = { type: 'item', id: i.id }
  if (['dome', 'detector', 'ceiling'].includes(kind) && r.ceilingRise !== undefined) {
    // Flush fixtures sit on the slope of a pitched ceiling instead of hanging level below it.
    const z = r.z + i.z
    g.position.y = ceilingHeight(r, z) - h
    g.rotation.set(-Math.atan((ceilingHeight(r, z + 1) - ceilingHeight(r, z - 1)) / 2), 0, 0)
  }
  const covers: Partial<Record<Item['kind'], Fabric>> = {
    sofa: r.floor === 'media' ? 'wool' : 'velvet',
    armless: 'wool',
    ottoman: 'wool',
    chair: 'linen',
    seat: 'leather',
    stool: 'leather',
    headboard: 'velvet',
    bedBench: 'velvet',
    mattress: 'linen',
    bed: 'linen',
    towelBar: 'terry',
    dogBed: 'terry',
    rug: 'terry',
  }
  const fabric = k.mat(f, covers[kind] ?? true)
  const box = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    c: Tone | T.Material = f,
    round = 0,
  ) => k.box(g, x * w, y * h, z * d, w * sx, h * sy, d * sz, c, round)
  const cyl = (
    x: number,
    y: number,
    z: number,
    radius: number,
    ht: number,
    c: Tone | T.Material = f,
    base = 1,
  ) => k.cylinder(g, x * w, y * h, z * d, Math.min(w, d) * radius, h * ht, c, base)
  function legs(height: number, size = 1.65, c: Tone = 'walnut', inset = 0.405) {
    for (const a of [-inset, inset])
      for (const b of [-inset, inset]) k.box(g, w * a, (h * height) / 2, d * b, size, h * height, size, c)
  }
  const pull = (x: number, y: number, z: number, length: number, upright = false, tone: Tone = 'steel') => {
    const size = Math.min(0.46, length * 0.095)
    for (const sign of [-1, 1]) {
      const a = sign * length * 0.392
      k.box(
        g,
        x * w + (upright ? 0 : a),
        y * h + (upright ? a : 0),
        z * d + 0.33,
        size,
        size,
        0.75,
        tone,
        0.064,
      )
    }
    k.box(g, x * w, y * h, z * d + 0.84, upright ? size : length, upright ? length : size, size, tone, 0.12)
  }
  const shaker = (x: number, y: number, z: number, span: number, height: number, finish: Tone) => {
    box(x, y, z, span, height, 0.028, finish, 0.13)
    const stile = Math.min(2.14, span * w * 0.163, height * h * 0.18)
    for (const sign of [-1, 1]) {
      k.box(
        g,
        x * w + (sign * (span * w - stile)) / 2,
        y * h,
        (z + 0.019) * d,
        stile,
        height * h,
        0.023 * d,
        finish,
        0.09,
      )
      k.box(
        g,
        x * w,
        y * h + (sign * (height * h - stile)) / 2,
        (z + 0.019) * d,
        span * w - stile * 2,
        stile,
        0.023 * d,
        finish,
        0.09,
      )
    }
  }
  const pillow = (x: number, z: number, shade: Tone | T.Material, a: number) => {
    const mesh = cushion(
      k,
      g,
      x * w,
      h * 0.695,
      z * d,
      Math.min(17, w * 0.33),
      Math.min(17, h * 0.5),
      6.4,
      typeof shade === 'string' ? k.mat(shade, r.floor === 'media' ? 'wool' : 'velvet') : shade,
      true,
    )
    mesh.rotation.set(-0.25, a, a * 0.7)
  }
  const equipment = (x: number, y: number, z: number, radius: number, diaphragm: Tone = 'cone', yaw = 0) => {
    const assembly = new T.Group()
    assembly.position.set(w * x, h * y, d * z)
    assembly.rotation.y = yaw
    g.add(assembly)
    const disc = (r: number, depth: number, position: number, material: Tone) => {
      k.cylinder(assembly, 0, 0, position, radius * r, depth, material).rotation.x = Math.PI / 2
    }
    disc(1, 0.15, 0, 'iron')
    disc(0.936, 0.09, 0.095, 'metal')
    const rolled = k.geometry('driver-roll', () => new T.TorusGeometry(0.795, 0.091, 10, 46))
    k.add(assembly, rolled, 'black', 0, 0, 0.154).scale.set(radius, radius, Math.min(radius, 2.2))
    const membrane = k.geometry(
      'driver-cone',
      () => new T.LatheGeometry([new T.Vector2(0.725, 0.5), new T.Vector2(0.215, -0.5)], 46),
    )
    const cone = k.add(assembly, membrane, diaphragm, 0, 0, 0.19)
    cone.rotation.x = Math.PI / 2
    cone.scale.set(radius, 0.089, radius)
    k.add(
      assembly,
      k.geometry('driver-cap', () => new T.SphereGeometry(1, 28, 14)),
      radius < 1.4 ? 'steel' : 'graphite',
      0,
      0,
      0.18,
    ).scale.set(radius * 0.255, radius * 0.255, 0.153)
    if (radius >= 2.1)
      for (let n = 0; n < 6; n++) {
        const a = (n * Math.PI) / 3
        k.cylinder(
          assembly,
          Math.sin(a) * 0.94 * radius,
          Math.cos(a) * 0.94 * radius,
          0.142,
          0.067,
          0.042,
          'black',
        ).rotation.x = Math.PI / 2
      }
  }
  const lie = r.ground && {
    key: i.id,
    at: (x: number, z: number) => {
      const p = new T.Vector3(x, 0, z).applyEuler(g.rotation).add(g.position)
      return T.MathUtils.clamp(floorHeight(r, p.z, p.x) + i.y - g.position.y, -8, 6)
    },
  }
  // Flat stones lie along the slope of the ground. Pavers are set level.
  if (r.ground && kind === 'flagstone' && f === 'stone') {
    const at = (dx: number, dz: number) => floorHeight(r, r.z + i.z + dz, r.x + i.x + dx)
    const up = new T.Vector3(at(-8, 0) - at(8, 0), 16, at(0, -8) - at(0, 8)).normalize()
    g.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), up))
  }
  if (!surface(i) && i.y < 5 && !i.species) k.shadow(g, 0, lie ? 0.62 - i.y : 0.38, 0, w, d, lie)
  if (fitted(k, g, i, r, fabric)) return g
  switch (kind) {
    case 'wallSwitch':
      box(0, 0.5, -0.24, 1, 1, 0.52, 'white', 0.105)
      box(0, 0.5, 0.045, 0.41, 0.478, 0.124, 'mist', 0.037)
      box(0, 0.5, 0.131, 0.34, 0.428, 0.149, 'white', 0.042)
      box(0, 0.508, 0.312, 0.162, 0.115, 0.363, 'white', 0.046).rotation.x = -0.38
      for (const y of [0.139, 0.861]) cyl(0, y, 0.032, 0.12, 0.012, 'steel').rotation.x = Math.PI / 2
      break
    case 'robotDock': {
      box(0, 0.033, 0, 0.994, 0.066, 1, 'graphite', 0.46)
      box(0, 0.55, -0.276, 0.998, 0.9, 0.44, f, 0.65)
      for (const x of [-0.47, 0.47]) box(x, 0.178, -0.176, 0.054, 0.305, 0.565, f, 0.24)
      box(0, 0.628, -0.159, 1, 0.735, 0.644, f, 0.59)
      box(0, 0.629, 0.165, 0.932, 0.647, 0.009, 'screen', 0.075)
      box(0, 0.607, 0.173, 0.922, 0.011, 0.014, 'graphite')
      box(0, 0.934, 0.173, 0.91, 0.016, 0.014, 'steel')
      box(0, 0.39, 0.174, 0.176, 0.012, 0.007, 'steel')
      box(0, 0.993, -0.159, 0.012, 0.014, 0.548, 'metal')
      cyl(0, 0.147, 0.124, 0.458, 0.155, 'black')
      cyl(0, 0.226, 0.124, 0.449, 0.013, 'graphite')
      cyl(0, 0.235, 0.124, 0.413, 0.008, 'screen')
      box(0, 0.167, 0.489, 0.173, 0.043, 0.016, 'steel', 0.13)
      break
    }
    case 'tilePad': {
      const across = Math.max(1, Math.round(w / 12)),
        deep = Math.max(1, Math.round(d / 12))
      box(0, 0.2, 0, 1, 0.4, 1, 'stone')
      for (let x = 0; x < across; x++)
        for (let z = 0; z < deep; z++)
          box((x + 0.5) / across - 0.5, 0.7, (z + 0.5) / deep - 0.5, 0.985 / across, 0.6, 0.985 / deep, f)
      break
    }
    case 'litterBox': {
      box(0, 0.183, -0.058, 0.93, 0.356, 0.816, f, 2.27)
      box(0, 0.128, 0.339, 0.878, 0.164, 0.31, 'charcoal', 0.98)
      box(0, 0.23, 0.39, 0.789, 0.031, 0.218, 'graphite', 0.4)
      for (let j = 0; j < 8; j++) box(0, 0.25, 0.31 + j * 0.022, 0.714, 0.009, 0.009, 'black')
      const body = k.add(
        g,
        k.geometry('globe', () => new T.SphereGeometry(1, 48, 32)),
        f,
        0,
        0.633 * h,
        -0.111 * d,
      )
      body.scale.set(0.494 * w, 0.365 * h, 0.384 * d)
      const ring = k.add(
        g,
        k.geometry('litter-rim', () => new T.TorusGeometry(0.42, 0.062, 16, 64)),
        'charcoal',
        0,
        0.666 * h,
        0.244 * d,
      )
      ring.scale.set(w, 0.745 * h, d * 0.68)
      const door = cyl(0, 0.666, 0.256, 0.358, 0.047, 'screen')
      door.rotation.x = Math.PI / 2
      const opening = cyl(0, 0.666, 0.279, 0.326, 0.004, 'black')
      opening.rotation.x = Math.PI / 2
      box(0, 0.923, 0.241, 0.27, 0.018, 0.047, 'steel', 0.12)
      for (let n = 0; n < 5; n++)
        box(-0.096 + n * 0.048, 0.922, 0.268, 0.033, 0.009, 0.012, n < 4 ? 'blueberry' : 'screen')
      box(0, 0.115, 0.483, 0.52, 0.024, 0.025, 'metal', 0.13)
      for (const side of [-1, 1]) {
        box(0.415 * side, 0.311, -0.123, 0.063, 0.21, 0.541, 'charcoal', 0.71)
        box(0.487 * side, 0.588, -0.113, 0.019, 0.026, 0.19, 'graphite', 0.19)
      }
      break
    }
    case 'purifier': {
      legs(0.094, 0.94, 'black')
      box(0, 0.526, 0, 1, 0.935, 1, f, 1.42)
      box(0, 0.534, 0.498, 0.904, 0.818, 0.016, 'graphite', 0.12)
      for (const s of [-1, 1]) {
        box(s * 0.493, 0.53, 0, 0.018, 0.8, 0.82, 'graphite')
        for (let n = 0; n < 11; n++) box(s * 0.505, 0.52, (n - 5) * 0.067, 0.009, 0.673, 0.014, 'black')
      }
      cyl(0, 0.998, 0, 0.392, 0.011, 'black')
      for (let n = 0; n < 9; n++) box(0, 1.003, (n - 4) * 0.07, 0.54, 0.006, 0.018, 'metal')
      cyl(0, 0.74, 0.508, 0.136, 0.009, 'black').rotation.x = Math.PI / 2
      cyl(0, 0.74, 0.515, 0.111, 0.009, 'slate').rotation.x = Math.PI / 2
      break
    }
    case 'detector':
      cyl(0, 0.8, 0, 0.5, 0.4, 'porcelain')
      cyl(0, 0.41, 0, 0.441, 0.46, 'oat')
      cyl(0, 0.125, 0, 0.408, 0.25, 'trim')
      cyl(0, -0.012, 0, 0.094, 0.034, 'steel')
      break
    case 'chandelier': {
      // Brushed nickel arms with clear glass cylinders, hung on a chain from the ceiling above it.
      const roof = ceilingHeight(r, r.z + i.z) - r.y - i.y
      const reach = Math.min(w, d) / 2 - 2.4
      const stem = h * 0.86
      k.cylinder(g, 0, stem / 2 + 1.2, 0, 0.42, stem, 'steel')
      k.cylinder(g, 0, 1.6, 0, 1.15, 1.5, 'steel')
      k.cylinder(g, 0, 0.35, 0, 0.5, 0.9, 'steel')
      k.cylinder(g, 0, stem + 1.4, 0, 0.85, 0.7, 'steel')
      const glass = k.geometry('lamp-cylinder', () => new T.CylinderGeometry(1, 1, 1, 24, 1, true))
      const flame = k.geometry('candle-bulb', () => new T.SphereGeometry(1, 12, 10))
      for (let n = 0; n < 5; n++) {
        const a = (n * 2 * Math.PI) / 5,
          x = reach * Math.sin(a),
          z = reach * Math.cos(a)
        const arm = k.box(g, x / 2, 1.6, z / 2, 0.55, 0.55, reach, 'steel', 0.1)
        arm.rotation.y = a
        k.cylinder(g, x, 2.6, z, 0.42, 2.6, 'steel')
        k.cylinder(g, x, 4, z, 2.35, 0.42, 'steel')
        k.cylinder(g, x, 6, z, 0.42, 3.8, 'ivory')
        k.add(g, flame, 'bulb', x, 9.1, z).scale.set(0.62, 1.6, 0.62)
        for (const [size, tone] of [
          [2.15, k.clearGlass()],
          [2.1, k.clearGlass()],
        ] as const)
          k.add(g, glass, tone, x, 8.7, z).scale.set(size, 9.2, size)
      }
      const link = k.geometry('chain-link', () => new T.TorusGeometry(0.62, 0.11, 6, 14))
      const from = stem + 2.2,
        run = Math.max(0, roof - from - 1)
      const links = Math.ceil(run / 1.25)
      const chain = new T.InstancedMesh(link, k.mat('steel'), Math.max(1, links))
      k.instances.add(chain)
      const place = new T.Object3D()
      for (let n = 0; n < links; n++) {
        place.position.set(0, from + ((n + 0.5) * run) / links, 0)
        place.rotation.y = (n % 2) * (Math.PI / 2)
        place.updateMatrix()
        chain.setMatrixAt(n, place.matrix)
      }
      g.add(chain)
      k.cylinder(g, 0, roof - 0.45, 0, 2.6, 0.9, 'steel')
      break
    }
    case 'printer':
      box(0, 0.264, -0.03, 0.972, 0.528, 0.94, 'porcelain', 0.49)
      box(0, 0.176, 0.451, 0.937, 0.314, 0.016, 'ivory', 0.12)
      box(0, 0.242, 0.466, 0.376, 0.023, 0.023, 'slate', 0.12)
      box(-0.065, 0.408, 0.455, 0.642, 0.055, 0.018, 'trim')
      box(0, 0.636, -0.021, 1, 0.218, 0.947, 'black', 0.21)
      box(-0.089, 0.665, 0.456, 0.653, 0.083, 0.012, 'screen')
      box(0, 0.796, 0, 0.989, 0.107, 1, 'porcelain', 0.27)
      box(0.246, 0.695, 0.454, 0.309, 0.192, 0.047, 'metal', 0.16).rotation.x = -0.26
      box(0.246, 0.697, 0.475, 0.263, 0.145, 0.012, 'screen').rotation.x = -0.26
      box(-0.265, 0.918, -0.041, 0.425, 0.164, 0.816, 'ivory', 0.43)
      box(0.107, 0.861, -0.04, 0.629, 0.034, 0.757, 'graphite')
      box(0.158, 0.954, -0.04, 0.523, 0.045, 0.69, 'porcelain', 0.18)
      for (const z of [-0.305, 0.224]) box(0.042, 0.987, z, 0.307, 0.024, 0.048, 'mist')
      for (let j = 0; j < 11; j++) box(-0.41 + j * 0.042, 0.789, 0.468, 0.019, 0.013, 0.012, 'graphite')
      for (let j = 0; j < 7; j++) box(0.49, 0.195 + j * 0.019, -0.236, 0.015, 0.008, 0.289, 'slate')
      break
    case 'wallArt': {
      const edge = Math.min(w, h) * 0.037
      const printW = i.paperMm ? Math.min(w * 0.99, i.paperMm[0] / 25.4) : w - edge * 2
      const printH = i.paperMm ? Math.min(h * 0.99, i.paperMm[1] / 25.4) : h - edge * 2
      const rimX = (w - printW) / 2,
        rimY = (h - printH) / 2
      box(0, 0.5, -0.12, 1, 1, 0.76, f, 0.12)
      for (const sign of [-1, 1]) {
        k.box(g, (sign * (w - rimX)) / 2, h / 2, d * 0.38, rimX, h, d * 0.24, f, 0.06)
        k.box(g, 0, (h + sign * (h - rimY)) / 2, d * 0.38, printW, rimY, d * 0.24, f, 0.06)
      }
      const material = i.artwork ? k.painting(i.artwork) : k.mat('natural')
      if (i.relief && material instanceof T.MeshStandardMaterial && material.map) {
        material.displacementMap = material.map
        material.displacementScale = d * 0.18
        material.displacementBias = -d * 0.044
        material.bumpMap = material.map
        material.bumpScale = 0.1
      }
      const print = k.add(
        g,
        i.relief
          ? k.geometry('relief', () => new T.PlaneGeometry(1, 1, 100, 228))
          : k.geometry('picture', () => new T.PlaneGeometry()),
        material,
        0,
        h / 2,
        d * 0.32,
      )
      print.scale.set(printW, printH, 1)
      print.receiveShadow = print.castShadow = false
      break
    }
    case 'wallShelf':
      box(0, 0.5, 0, 1, 1, 1, f === 'ivory' ? 'trim' : f, 0.16)
      break
    case 'wallCabinet': {
      const display = r.floor === 'cork' && w > 70
      box(0, 0.5, -0.22, 0.996, 1, 0.534, f, 0.14)
      const n = Math.max(1, Math.round(w / 17))
      for (let j = 0; j < n; j++) {
        const px = (j + 0.5) / n - 0.5
        if (display && (j === 1 || j === n - 2)) {
          for (const sign of [-1, 1]) {
            box(px + (sign * 0.431) / n, 0.5, 0.226, 0.117 / n, 0.979, 0.454, f, 0.08)
            box(px, 0.5 + sign * 0.453, 0.241, 0.806 / n, 0.07, 0.412, f, 0.1)
          }
          for (let shelf = 0; shelf < 3; shelf++) {
            const base = 0.066 + shelf * 0.292
            box(px, base, 0.225, 0.827 / n, 0.019, 0.35, 'walnut', 0.05)
            for (const side of [-1, 0, 1]) {
              const tone: Tone = (['steel', 'porcelain', 'rust', 'brass', 'sage', 'navy'] as const)[
                (j + shelf + side) % 6
              ]
              const x = px + (side * 0.216) / n
              cyl(x, base + 0.081, 0.222, 0.113, 0.141, tone, 0.89)
              cyl(x, base + 0.156, 0.222, 0.119, 0.015, 'steel')
            }
          }
          box(px, 0.5, 0.406, 0.78 / n, 0.86, 0.019, 'smoked')
        } else {
          box(px, 0.5, 0.215, 0.986 / n, 1, 0.371, f, 0.09)
          shaker(px, 0.5, 0.414, 0.972 / n, 0.984, f)
        }
        pull(px + (j % 2 ? -0.365 : 0.365) / n, 0.21, 0.439, Math.min(5.21, h * 0.22), true)
      }
      box(0, 0.036, -0.013, 0.999, 0.07, 0.901, f, 0.14)
      box(0, 0.981, -0.013, 0.999, 0.036, 0.901, f, 0.12)
      if (display) box(0, 0.012, 0.223, 0.987, 0.02, 0.07, 'bulb', 0.06)
      break
    }
    case 'dishwasher':
      box(0, 0.5, -0.023, 1, 0.995, 0.949, f, 0.3)
      box(0, 0.88, 0.479, 0.89, 0.041, 0.055, 'steel', 0.35)
      box(0, 0.057, 0.456, 0.989, 0.11, 0.029, 'black')
      break
    case 'keyboard':
      digitalPiano(k, g, i)
      break
    case 'workbench': {
      // Plain lumber: a thick top on a frame of two-by-fours, open underneath.
      k.box(g, 0, h - 0.75, 0, w, 1.5, d, f, 0.12)
      for (const z of [-1, 1]) k.box(g, 0, h - 3.25, z * (d / 2 - 1.6), w - 1, 3.5, 1.5, 'studs')
      const spans = Math.max(1, Math.round(w / 56))
      for (let n = 0; n <= spans; n++)
        for (const z of [-1, 1])
          k.box(g, (n / spans - 0.5) * (w - 5), (h - 1.5) / 2, z * (d / 2 - 3.2), 3.5, h - 1.5, 1.5, 'studs')
      break
    }
    case 'overhead': {
      // A plywood deck on a lumber frame, hung from the ceiling on posts, with boxes on it.
      const deck = 6
      k.box(g, 0, deck - 0.4, 0, w, 0.8, d, f)
      for (const z of [-1, 1]) k.box(g, 0, deck / 2 - 0.4, z * (d / 2 - 0.75), w, deck - 0.8, 1.5, 'studs')
      for (const x of [-1, 0, 1])
        k.box(g, x * (w / 2 - 0.75), deck / 2 - 0.4, 0, 1.5, deck - 0.8, d - 3, 'studs')
      for (const x of [-1, 1]) k.box(g, x * (w / 2 - 2.6), h / 2, d / 2 + 0.75, 3.5, h, 1.5, 'studs')
      const room = Math.min(38, h - deck - 4)
      const n = Math.max(1, Math.floor(w / 19)),
        wide = (w - 9) / n
      for (let j = 0; j < n; j++) {
        const tall = Math.min(room, [21, 15, 26, 18][j % 4]),
          x = (j + 0.5) * wide - (w - 9) / 2
        k.box(
          g,
          x,
          deck + tall / 2,
          -d * 0.1,
          wide - 1.6,
          tall,
          d * 0.7,
          j % 3 === 1 ? 'slate' : 'kraft',
          0.2,
        )
        k.box(g, x, deck + tall + 0.03, -d * 0.1, 2.2, 0.05, d * 0.7, 'natural')
        if (j % 2 && tall + 11 < room)
          k.box(g, x, deck + tall + 5.5, -d * 0.12, wide * 0.72, 11, d * 0.5, 'kraft', 0.2)
      }
      break
    }
    case 'utilityStand':
      legs(0.91, 1.75, f, 0.45)
      box(0, 0.95, 0, 1, 0.1, 1, f, 0.2)
      for (const side of [-1, 1]) {
        box(0, 0.21, side * 0.45, 0.95, 0.09, 0.048, f)
        box(side * 0.45, 0.21, 0, 0.048, 0.09, 0.95, f)
      }
      break
    case 'tank':
      cyl(0, 0.481, 0, 0.5, 0.919, 'platinum')
      cyl(0, 0.928, 0, 0.504, 0.032, 'graphite')
      cyl(0, 0.026, 0, 0.504, 0.052, 'graphite')
      cyl(0, 0.968, 0, 0.109, 0.064, 'steel', 2.55)
      box(0, 0.62, 0.49, 0.41, 0.246, 0.04, 'ivory')
      box(0, 0.696, 0.517, 0.412, 0.037, 0.01, 'orange')
      box(0, 0.248, 0.484, 0.203, 0.111, 0.112, 'graphite', 0.39)
      for (const y of [0.31, 0.771]) cyl(0, y, 0, 0.506, 0.026, 'steel')
      break
    case 'furnace':
      box(0, 0.469, 0, 1, 0.938, 1, 'greige', 0.45)
      for (const y of [0.251, 0.688]) box(0, y, 0.493, 0.922, 0.402, 0.027, 'greige', 0.32)
      box(0.2, 0.61, 0.509, 0.24, 0.085, 0.006, 'golden')
      for (let n = 0; n < 11; n++) box(0, 0.104 + n * 0.021, 0.52, 0.792, 0.008, 0.01, 'black')
      box(0, 0.97, 0, 0.846, 0.064, 0.842, 'steel')
      break
    case 'heatPump':
      box(0, 0.485, 0, 0.986, 0.947, 0.986, f, 0.75)
      for (const side of [-1, 1]) {
        box(0, 0.511, side * 0.493, 0.845, 0.729, 0.011, 'graphite')
        box(side * 0.493, 0.511, 0, 0.011, 0.729, 0.845, 'graphite')
        for (let t = 0; t < 16; t++) {
          box(0, 0.163 + t * 0.045, side * 0.5, 0.85, 0.019, 0.016, 'steel')
          box(side * 0.5, 0.163 + t * 0.045, 0, 0.016, 0.019, 0.85, 'steel')
        }
      }
      cyl(0, 0.969, 0, 0.422, 0.053, 'metal')
      cyl(0, 0.999, 0, 0.119, 0.014, 'graphite')
      for (let j = 0; j < 9; j++) box(0, 0.997, 0, 0.778, 0.01, 0.013, 'steel').rotation.y = (j * Math.PI) / 9
      break
    case 'sedan':
      sedan(k, g, i)
      break
    case 'sofa':
    case 'chair':
    case 'armless':
    case 'ottoman': {
      const single = kind === 'chair',
        plain = kind === 'ottoman'
      const lounge = r.floor === 'media'
      const skin =
        f === 'slate' && lounge
          ? k.mat('white', 'flecked')
          : f === 'mocha'
            ? k.mat('upholstery', 'velvet')
            : fabric
      const feet = single ? 0.158 : lounge ? 0.057 : 0.11
      legs(feet, single ? 1.72 : 2.15, 'espresso')
      if (plain) {
        box(0, 0.291, 0, 1, 0.48, 1, skin, 1.54)
        cushion(k, g, 0, 0.73 * h, 0, w * 1.02, d * 1.02, h * 0.56, skin, false, true).rotation.x =
          -Math.PI / 2
        break
      }
      const height = single ? 0.51 : 0.53
      // Lounge pieces are pushed together, so their bases run to the edge.
      const snug = lounge ? 1 : 0.972
      box(
        0,
        feet + (height - 0.211 - feet) / 2,
        0,
        snug,
        height - 0.211 - feet,
        lounge ? 1 : 0.944,
        skin,
        1.39,
      )
      box(0, 0.296, 0, 0.969, 0.023, 0.944, skin, 0.32)
      if (f === 'mocha' && kind === 'sofa') {
        // One long bench seat and tight back, both sewn into channels, between slim square arms.
        const slim = Math.min(0.1, 5 / w)
        box(0, 0.57, -0.4, 1, 0.8, 0.17, skin, 2.2)
        for (const side of [-1, 1]) box(side * (0.5 - slim / 2), 0.53, 0.02, slim, 0.71, 0.95, skin, 2)
        const inner = 1 - slim * 2,
          channels = Math.max(5, Math.round((w * inner) / 9.5))
        k.box(g, 0, h * 0.33, d * 0.03, w * inner, h * 0.2, d * 0.86, skin, 1.4)
        const back = tufted(k, g, [0, h * 0.71, -d * 0.31], w * inner, h * 0.52, 3.4, channels, 0.52, skin)
        back.rotation.x = -0.12
        const seat = tufted(k, g, [0, h * 0.42, d * 0.085], w * inner, d * 0.78, 3, channels, 0.46, skin)
        seat.rotation.x = -Math.PI / 2
        // Its seams stay just in front of the base, whose edge would otherwise show through them.
        const lip = tufted(k, g, [0, h * 0.35, d * 0.462], w * inner, h * 0.24, 1.5, channels, 0.99, skin)
        lip.rotation.x = 0
        pillow(0.38, 0.0, 'forest', -0.26)
        pillow(-0.36, 0.0, 'forest', 0.3)
        break
      }
      const arm = kind === 'armless' ? 0 : Math.min(0.15, 6.5 / w)
      const count = kind === 'sofa' ? Math.max(2, Math.round(w / (lounge ? 42 : 33))) : 1
      box(0, 0.55, -0.415, 1, 0.707, 0.17, skin, 2.36)
      for (const side of [-1, 1])
        if (arm) {
          const at = side * (0.5 - arm / 2)
          box(at, 0.467, 0, arm, 0.564, 0.971, skin, single ? 1.85 : 2.59)
          box(at, 0.733, 0, arm * 0.976, 0.078, 0.945, skin, 1.27)
        }
      for (let j = 0; j < count; j++) {
        const seg = (1 - arm * 2) / count,
          x = (j - (count - 1) / 2) * seg
        const seat = cushion(
          k,
          g,
          x * w,
          h * (height - 0.11),
          d * 0.084,
          seg * w * 0.975,
          d * 0.794,
          h * (lounge ? 0.29 : 0.25),
          skin,
          false,
          lounge,
        )
        seat.rotation.x = -Math.PI / 2
        const back = cushion(
          k,
          g,
          x * w,
          h * 0.744,
          -d * 0.282,
          w * seg * 0.966,
          h * 0.493,
          d * 0.291,
          skin,
          lounge,
        )
        back.rotation.set(-0.166, 0.028 * Math.sin(j * 4), j * 0.012 - 0.007)
        if (!lounge && !single) {
          for (const offset of [-0.205, 0.205]) {
            const button = cyl(x + offset * seg, 0.764, -0.147, 0.011, 0.018, 'mocha')
            button.rotation.x = Math.PI / 2
          }
        }
      }
      if (kind === 'sofa') {
        if (i.sidePillow) {
          const side = cushion(
            k,
            g,
            -w * (0.5 - arm) + d * 0.063,
            h * 0.761,
            d * 0.101,
            d * 0.59,
            h * 0.45,
            d * 0.181,
            skin,
            true,
          )
          side.rotation.set(-0.21, 1.51, 0.044, 'YXZ')
        }
        pillow(i.sidePillow ? -0.216 : -0.29, -0.057, lounge ? k.printed('bandPrint') : 'pine', 0.21)
        pillow(0.294, -0.068, lounge ? 'fern' : 'pine', -0.293)
        if (lounge) {
          pillow(0.15, 0.02, 'tangerine', 0.118)
          pillow(0.02, 0.05, k.printed('palmPrint'), -0.12)
        }
      }
      if (single && i.throwBlanket) throwBlanket(k, g, w, h, d)
      break
    }
    case 'plantShelf': {
      legs(0.91, 1.2, f, 0.431)
      box(0, 0.23, 0, 0.934, 0.056, 0.632, f, 0.15)
      for (let n = -2; n <= 2; n++) box(0, 0.963, n * 0.201, 1, 0.074, 0.185, f, 0.21)
      break
    }
    case 'monitor':
    case 'raptor': {
      const wide = kind === 'raptor'
      const screenHeight = wide ? 0.741 : 0.675
      const panelCenter = 1 - screenHeight / 2
      box(0, 0.021, 0, wide ? 0.62 : 0.47, 0.042, 1, 'graphite', 0.24)
      if (wide) {
        box(0, 0.012, 0.491, 0.593, 0.012, 0.018, 'blueberry')
        box(0, 0.324, -0.366, 0.327, 0.565, 0.164, f, 0.23)
      } else {
        cyl(0, 0.045, -0.18, 0.196, 0.03, 'metal')
        box(0, 0.348, -0.18, 0.096, 0.61, 0.219, f, 0.35)
      }
      box(0, panelCenter, -0.178, 0.245, 0.19, 0.316, f, 0.32)
      box(0, panelCenter, 0.041, 1, screenHeight, wide ? 0.215 : 0.242, f, 0.24)
      box(0, panelCenter + 0.009, wide ? 0.15 : 0.164, 0.967, screenHeight - 0.047, 0.006, 'screen')
      box(0, 1.014 - screenHeight, wide ? 0.15 : 0.164, 0.054, 0.006, 0.007, 'steel')
      break
    }
    case 'downSub':
      legs(0.092, 0.76, 'metal', 0.383)
      box(0, 0.546, 0, 1, 0.908, 1, f, 0.58)
      cyl(0, 0.087, 0, 0.264, 0.025, 'graphite')
      box(0, 0.189, 0.499, 0.072, 0.041, 0.002, 'slate')
      break
    case 'portedSub':
      for (const side of [-1, 1])
        for (const end of [-1, 1]) cyl(side * 0.405, 0.064, end * 0.428, 0.056, 0.128, 'black', 0.59)
      box(0, 0.561, 0.011, 1, 0.878, 0.978, f, 0.49)
      cyl(0, 0.12, 0.04, 0.376, 0.033, 'iron')
      cyl(0, 0.105, 0.04, 0.336, 0.014, 'graphite')
      box(0, 0.398, -0.478, 0.637, 0.469, 0.044, 'iron', 0.15)
      cyl(0, 0.803, -0.474, 0.158, 0.031, 'charcoal').rotation.x = Math.PI / 2
      cyl(0, 0.803, -0.49, 0.107, 0.009, 'black').rotation.x = Math.PI / 2
      box(0, 0.173, 0.497, 0.094, 0.035, 0.009, 'metal', 0.051)
      break
    case 'desk': {
      legs(0.59, 2, 'metal')
      box(0, 0.596, 0, 1, 0.048, 1, f, 0.6)
      const count = monitorCount(i)
      const monitorWidth = Math.min((w * 0.978) / count, (h * 0.298 * 16) / 9)
      for (let j = 0; j < count; j++) {
        const a = j - (count - 1) / 2
        const arm = new T.Group()
        arm.position.set(a * monitorWidth * 1.015, 0, a === 0 ? -d * 0.29 : -d * 0.17)
        arm.rotation.y = -a * 0.31
        g.add(arm)
        k.box(arm, 0, h * 0.687, 0, 1, h * 0.174, 1, 'metal')
        k.box(arm, 0, h * 0.85, 0, monitorWidth, h * 0.298, 1.15, 'black', 0.33)
        k.box(arm, 0, h * 0.85, 0.59, monitorWidth * 0.962, h * 0.271, 0.08, 'screen')
        k.box(arm, monitorWidth * 0.417, h * 0.714, 0.646, 0.13, 0.066, 0.03, 'daylight')
      }
      box(0, 0.63, 0.22, 0.289, 0.02, 0.28, 'metal', 0.29)
      for (let n = 0; n < 5; n++)
        for (let j = 0; j < 15; j++)
          box((j - 7) * 0.0174, 0.644, 0.13 + 0.045 * n, 0.015, 0.008, 0.036, 'graphite')
      box(0.224, 0.638, 0.235, 0.046, 0.034, 0.161, 'black', 0.78)
      box(0.224, 0.657, 0.201, 0.007, 0.006, 0.036, 'slate', 0.12)
      break
    }
    case 'officeChair':
      cyl(0, 0.232, 0, 0.062, 0.408, 'metal')
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * 0.4
        box(0.211 * Math.sin(a), 0.076, 0.211 * Math.cos(a), 0.067, 0.045, 0.44, 'metal', 0.4).rotation.y = a
        cyl(0.419 * Math.sin(a), 0.036, 0.419 * Math.cos(a), 0.045, 0.063, 'black')
      }
      box(0, 0.423, 0, 0.862, 0.115, 0.853, fabric, 2.1)
      box(0, 0.737, -0.379, 0.81, 0.518, 0.135, fabric, 1.42).rotation.x = -0.133
      for (const x of [-0.435, 0.435]) {
        box(x, 0.515, 0, 0.053, 0.283, 0.095, 'steel')
        box(x, 0.63, 0.013, 0.135, 0.045, 0.478, 'graphite', 0.67)
      }
      break
    case 'chinaCabinet':
    case 'gameShelf':
    case 'utilityRack': {
      const utility = kind === 'utilityRack'
      const china = kind === 'chinaCabinet'
      const count = utility ? (h >= 84 ? 6 : 5) : china ? 4 : 3,
        post = utility ? 1.52 : 1.07
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          const px = (x * (w - post)) / 2,
            pz = (z * (d - post)) / 2
          k.box(g, px, h / 2, pz, post, h, post, 'metal')
          k.cylinder(g, px, 0.43, pz, post * 0.6, 0.86, 'black')
        }
      // The long game shelves have a third pair of uprights in the middle.
      if (kind === 'gameShelf')
        for (const z of [-1, 1]) k.box(g, 0, h / 2, (z * (d - post)) / 2, post, h, post, 'metal')
      const dx = w - post * 2,
        dy = h * 0.84
      if (china) {
        box(0, 0.526, -0.45, 0.978, 0.934, 0.071, f, 0.18)
        for (const side of [-1, 1]) {
          box(0.474 * side, 0.525, 0, 0.043, 0.943, 0.975, f, 0.14)
          box(0.151 * side, 0.524, 0, 0.023, 0.936, 0.92, f, 0.13)
        }
        box(0, 0.063, 0, 0.983, 0.062, 0.972, f, 0.3)
        box(0, 0.976, 0, 1, 0.047, 1, f, 0.17)
      } else
        for (const side of [-1, 1]) {
          k.box(g, 0, h * 0.53, -d / 2 + post, 0.64, Math.hypot(dx, dy), 0.4, 'metal').rotation.z =
            side * Math.atan2(dx, dy)
        }
      const thickness = Math.min(h * 0.044, 1.18),
        distance = ((china ? h * 0.953 : h) - thickness - 2.5) / (count - 1)
      const palette: Tone[] = ['sage', 'oat', 'rust', 'slate', 'ivory', 'golden', 'pine']
      const photographed = !utility && realSpines(k, g, i)
      for (let j = 0; j < count; j++) {
        const bottom = j * distance + 2.5
        k.box(g, 0, bottom + thickness / 2, 0, w - post, thickness, d - 0.6, f, 0.13)
        if (j === count - 1) break
        if (photographed) continue
        if (utility) {
          k.box(g, 0, bottom - 0.4, d * 0.46, w - 1, 1.2, 1.3, 'metal')
          for (let c = 0; c < 3; c++) {
            const bh = (distance - thickness) * (0.58 + ((c + 2 * j) % 4) * 0.105),
              cx = (c - 1) * w * 0.301
            k.box(
              g,
              cx,
              bottom + thickness + bh / 2,
              0,
              w * 0.275,
              bh,
              d * 0.86,
              j === 1 ? 'graphite' : (c + j) % 2 ? 'oak' : 'oat',
              0.36,
            )
            k.box(g, cx, bottom + thickness + bh / 2, d * 0.431, w * 0.046, bh, 0.075, 'ash')
            k.box(g, cx + w * 0.06, bottom + thickness + bh * 0.65, d * 0.433, w * 0.07, 2.1, 0.08, 'ivory')
          }
        } else
          for (let c = 0; c < 3; c++) {
            const cx = (c - 1) * w * 0.3
            const upright = (j + c) % 3 === 0 || (china && c === 1 && j === 2)
            const clearance = distance - thickness
            const bayWidth = w * (china ? 0.263 : 0.286)
            for (let n = 0; n < 4; n++) {
              const shade = palette[(n + 2 * j + 3 * c) % palette.length]
              const variation = 0.975 - 0.035 * ((n + c + 2 * j) % 4)
              const sx = upright ? bayWidth * 0.244 : bayWidth * variation
              const sy = upright ? clearance * variation : clearance * 0.234
              const x = upright ? cx + ((n - 1.5) * bayWidth) / 4 : cx
              const y = bottom + thickness + sy * (upright ? 0.5 : n + 0.5)
              const front = d * (0.433 - 0.004 * ((c + n) % 3))
              k.box(g, x, y, front - d * 0.394, sx, sy, d * 0.788, shade, 0.082)
              if (i.artwork) {
                // Four spines per bay, with the printed sheet starting at the top.
                const index = 4 * ((count - 2 - j) * 3 + c) + n
                const face = k.add(
                  g,
                  k.tile(index, 4, 3 * (count - 1)),
                  k.painting(i.artwork),
                  x,
                  y,
                  front + 0.011,
                )
                face.scale.set(upright ? sy : sx, upright ? sx : sy, 1)
                if (upright) face.rotation.z = Math.PI / 2
              } else {
                k.binding(
                  g,
                  (n * 7 + c + j * 3 + Math.round(i.x)) % 32,
                  x,
                  y,
                  front + 0.011,
                  sy,
                  sx,
                ).rotation.z = Math.PI / 2
              }
            }
          }
      }
      if (china) {
        box(0.309, 0.527, 0.466, 0.28, 0.843, 0.017, 'glass')
        for (const side of [-1, 1]) box(0.309 + side * 0.139, 0.527, 0.469, 0.012, 0.844, 0.04, f, 0.075)
        cyl(0.19, 0.544, 0.481, 0.031, 0.018, 'brass').rotation.x = Math.PI / 2
        houseplant(k, g, w * 0.37, h, 0, 7.2, 15.5, 'oat', 72)
        for (const [x, radius, tall, tone] of [
          [-0.282, 1.58, 7.8, 'teal'],
          [-0.181, 1.32, 5.23, 'blueberry'],
          [0.124, 2.17, 6.61, 'ceramic'],
        ] as const) {
          k.cylinder(g, w * x, h + tall * 0.306, 0, radius * 0.513, tall * 0.612, tone, 1.88)
          k.cylinder(g, w * x, h + tall * 0.806, 0, radius * 0.359, tall * 0.388, tone, 1.18)
        }
        for (let j = 0; j < 3; j++)
          cyl(
            -0.012 + j * 0.06,
            1.061,
            0.155,
            0.112,
            0.122 - j * 0.011,
            j === 0 ? 'ivory' : j === 1 ? 'brass' : 'mist',
          )
      }
      break
    }
    case 'recordRack': {
      const covers: Tone[] = ['slate', 'ivory', 'walnut', 'rust', 'black', 'oat', 'blueGray']
      const rand = seeded(33)
      for (const x of [-0.472, 0.472])
        for (const z of [-0.448, 0.448]) {
          box(x, 0.51, z, 0.044, 0.962, 0.056, 'metal')
          cyl(x, 0.023, z, 0.084, 0.018, 'black').rotation.z = Math.PI / 2
        }
      const photographed = realSpines(k, g, i)
      for (const row of [0, 1, 2]) {
        const y = 0.068 + row * 0.313
        box(0, y, 0, 0.94, 0.024, 0.92, 'metal')
        for (const z of [-0.441, 0.441]) box(0, y + 0.082, z, 0.96, 0.026, 0.056, 'black')
        for (const x of [-0.47, 0.47]) box(x, y + 0.085, 0, 0.044, 0.026, 0.9, 'black')
        if (photographed) continue
        const titles = records.slice(
          Math.floor((row * records.length) / 3),
          Math.floor(((row + 1) * records.length) / 3),
        )
        const total = titles.length || [39, 44, 41][row]
        const thickness = 0.861 / total
        for (let n = 0; n < total; n++) {
          const x = -0.43 + n * thickness
          const front = 0.407 + rand() * 0.003
          const cover = covers[Math.floor(rand() * covers.length)]
          const height = 0.222 + rand() * 0.009
          box(
            x + thickness / 2,
            y + 0.012 + height / 2,
            front - 0.407,
            thickness * (0.88 + rand() * 0.105),
            height,
            0.814,
            cover,
          )
          k.binding(
            g,
            Math.floor(rand() * 32),
            w * (x + thickness / 2),
            h * (y + 0.012 + height / 2),
            d * (front + 0.001),
            w * thickness * 0.89,
            h * height * 0.99,
          )
        }
        if (titles.length)
          k.spines(g, `spines-${i.id}-${row}`, titles, 0, h * (y + 0.127), 0.412 * d, 0.861 * w, h * 0.211)
      }
      break
    }
    case 'bodyScale':
      box(0, 0.34, 0, 0.975, 0.68, 0.975, 'graphite', 0.31)
      box(0, 0.8, 0, 1, 0.4, 1, f, 0.18)
      for (const axis of [0, Math.PI / 2]) box(0, 1.002, 0, 0.94, 0.01, 0.006, 'slate').rotation.y = axis
      cyl(0, 1.01, 0, 0.087, 0.018, 'steel')
      box(0, 1.008, -0.335, 0.324, 0.012, 0.132, 'screen', 0.05)
      break
    case 'skylight':
      // The ceiling draws the opening and its painted well.
      break
    case 'dome': {
      if (f === 'steel') {
        // Stepped nickel pan with a shallow glass bowl held by a small finial.
        cyl(0, 0.93, 0, 0.5, 0.14, 'steel')
        cyl(0, 0.82, 0, 0.455, 0.1, 'steel')
        const bowl = k.geometry(
          'dome-bowl',
          () =>
            new T.LatheGeometry(
              Array.from({ length: 13 }, (_, n) => {
                const a = (n / 12) * (Math.PI / 2)
                return new T.Vector2(Math.sin(a), 1 - Math.cos(a))
              }),
              36,
            ),
        )
        k.add(g, bowl, 'bulb', 0, h * 0.14, 0).scale.set(w * 0.415, h * 0.64, d * 0.415)
        cyl(0, 0.1, 0, 0.045, 0.12, 'steel')
        cyl(0, 0.02, 0, 0.025, 0.06, 'steel')
        break
      }
      cyl(0, 0.86, 0, 0.5, 0.28, 'steel')
      const glass = k.add(
        g,
        k.geometry('dome', () => new T.SphereGeometry(1, 28, 14)),
        'bulb',
        0,
        0.5 * h,
        0,
      )
      glass.scale.set(w * 0.46, h * 0.5, d * 0.46)
      cyl(0, 0.855, 0, 0.482, 0.08, 'trim')
      break
    }
    case 'curtainCloset':
      box(0, 0.5, -0.475, 1, 1, 0.05, 'oat')
      for (const a of [-0.486, 0.486]) box(a, 0.5, 0, 0.027, 1, 1, 'trim')
      box(0, 0.845, 0, 1, 0.035, 1, 'ivory')
      box(0, 0.77, 0, 1, 0.016, 0.068, 'metal')
      for (let n = 0; n < 12; n++)
        box(
          (n - 5.5) * 0.069,
          0.54,
          0.007,
          0.061,
          0.427,
          0.568,
          (['slate', 'ivory', 'walnut', 'oat'] as const)[n % 4],
          0.86,
        )
      for (const sign of [-1, 1])
        for (let n = 0; n < 8; n++) {
          const fold = cyl(sign * (0.492 - n * 0.023), 0.493, 0.441, 0.055, 0.98, n % 2 ? 'ivory' : 'oat')
          fold.scale.x = w * 0.023
        }
      box(0, 0.993, 0.435, 1, 0.017, 0.047, 'metal')
      break
    case 'instruments': {
      box(0, 0.073, 0, 0.99, 0.056, 0.7, 'metal')
      for (const a of [-1, 0, 1]) {
        const shade: Tone = a === 0 ? 'black' : a < 0 ? 'walnut' : 'oak'
        const u = a * 0.32
        for (const [y, rx, ry] of [
          [0.243, 0.151, 0.178],
          [0.411, 0.119, 0.126],
        ]) {
          const mesh = k.add(
            g,
            k.geometry('guitar', () => new T.SphereGeometry(1, 22, 16)),
            shade,
            w * u,
            h * y,
            0,
          )
          mesh.scale.set(w * rx, h * ry, d * 0.165)
        }
        box(u, 0.698, 0, 0.045, 0.478, 0.084, 'walnut')
        box(u, 0.942, 0, 0.067, 0.115, 0.145, shade, 0.49)
        box(u, 0.274, 0.17, 0.145, 0.019, 0.028, 'ivory')
        const hole = cyl(u, 0.366, 0.166, 0.112, 0.012, 'metal')
        hole.rotation.x = Math.PI / 2
        for (const offset of [-0.011, 0.011]) box(u + offset, 0.579, 0.178, 0.002, 0.606, 0.01, 'steel')
      }
      break
    }
    case 'table':
      legs(0.92, 2.8, f)
      box(0, 0.965, 0, 1, 0.07, 1, f, 0.3)
      for (const side of [-1, 1]) {
        box(side * 0.452, 0.862, 0, 0.022, 0.135, 0.86, f, 0.1)
        box(0, 0.862, side * 0.472, 0.86, 0.135, 0.012, f, 0.1)
      }
      break
    case 'shagreenTable': {
      const skin = k.shagreen(f)
      for (const side of [-1, 1]) {
        for (const end of [-1, 1]) box(0.475 * side, 0.49, 0.475 * end, 0.026, 0.98, 0.026, 'bronze', 0.1)
        for (const y of [0.082, 0.673, 0.953]) {
          box(0, y, side * 0.475, 0.95, 0.031, 0.022, 'bronze', 0.075)
          box(side * 0.475, y, 0, 0.022, 0.031, 0.95, 'bronze', 0.075)
        }
      }
      box(0, 0.985, 0, 1, 0.03, 1, 'glass', 0.14)
      box(0, 0.089, 0, 0.927, 0.042, 0.927, skin, 0.16)
      box(0, 0.555, -0.023, 0.926, 0.236, 0.882, skin, 0.18)
      box(0, 0.554, 0.449, 0.914, 0.221, 0.062, skin, 0.18)
      cyl(0, 0.597, 0.484, 0.023, 0.028, 'bronze').rotation.x = Math.PI / 2
      k.add(
        g,
        k.geometry('ring-pull', () => new T.TorusGeometry(1, 0.097, 8, 32)),
        'bronze',
        0,
        h * 0.555,
        d * 0.495,
      ).scale.setScalar(Math.min(w, h) * 0.045)
      break
    }
    case 'round':
      k.add(
        g,
        k.geometry('coffee-top', () => new T.CylinderGeometry(1, 0.984, 1, 84)),
        f,
        0,
        h * 0.966,
        0,
      ).scale.set(0.5 * w, h * 0.068, 0.5 * d)
      cyl(0, 0.891, 0, 0.411, 0.083, f, 0.95)
      cyl(0, 0.231, 0, 0.386, 0.041, f)
      for (const side of [-1, 1])
        for (const end of [-1, 1]) {
          k.cylinder(
            g,
            w * 0.271 * side,
            h * 0.466,
            d * 0.271 * end,
            w * 0.032,
            h * 0.916,
            f,
            0.68,
          ).rotation.set(-end * 0.067, 0, side * 0.067)
        }
      box(0.082, 1.032, 0.072, 0.298, 0.063, 0.212, 'blueGray', 0.16).rotation.y = -0.17
      box(0.082, 1.033, 0.072, 0.286, 0.046, 0.217, 'natural', 0.1).rotation.y = -0.17
      box(0.068, 1.083, 0.069, 0.256, 0.041, 0.186, 'oat', 0.13).rotation.y = 0.12
      cyl(-0.177, 1.009, -0.063, 0.064, 0.018, 'oat')
      cyl(-0.177, 1.114, -0.063, 0.044, 0.192, 'rust', 0.849)
      cyl(-0.177, 1.213, -0.063, 0.042, 0.012, 'ivory')
      cyl(-0.177, 1.219, -0.063, 0.037, 0.008, 'espresso')
      k.add(
        g,
        k.geometry('cup-handle', () => new T.TorusGeometry(1, 0.181, 7, 22)),
        'rust',
        -0.217 * w,
        h * 1.126,
        -0.063 * d,
      ).scale.setScalar(1.08)
      break
    case 'rug': {
      if (!k.shades.has('meadow'))
        k.shades.set(
          'meadow',
          new T.MeshStandardMaterial({
            map: k.texture('meadow'),
            normalMap: k.texture('carpetN', 4, 4),
            normalScale: new T.Vector2(0.62, 0.62),
            roughness: 1,
          }),
        )
      box(0, 0.5, 0, 1, 1, 1, f === 'natural' ? k.shades.get('meadow')! : fabric)
      break
    }
    case 'bedBench':
    case 'headboard': {
      const upright = kind === 'headboard'
      if (upright) box(0, 0.495, -0.18, 0.989, 0.985, 0.61, fabric, 0.89)
      else {
        legs(0.36, 1.49, 'espresso', 0.42)
        box(0, 0.43, 0, 0.985, 0.427, 0.959, fabric, 1.35)
      }
      const panels = upright ? 8 : 10
      for (let j = 0; j < panels; j++) {
        const x = (j + 0.5) / panels - 0.5
        if (upright) box(x, 0.5, 0.11, 0.994 / panels, 1, 0.78, fabric, 1.8)
        else box(x, 0.731, 0, 0.992 / panels, 0.538, 1, fabric, 2.45)
      }
      break
    }
    case 'sideTable': {
      const disc = k.geometry('table-glass', () => new T.CylinderGeometry(1, 1, 1, 64))
      k.add(g, disc, f, 0, h * 0.969, 0).scale.set(w * 0.5, h * 0.062, d * 0.5)
      const rim = k.geometry('oval-rim', () => new T.TorusGeometry(1, 0.028, 8, 64))
      for (const y of [0.135, 0.533]) {
        k.add(g, disc, 'glass', 0, y * h, 0).scale.set(w * 0.459, h * 0.025, d * 0.459)
        const rail = k.add(g, rim, 'walnut', 0, y * h, 0)
        rail.rotation.x = Math.PI / 2
        rail.scale.set(w * 0.463, d * 0.463, h * 0.56)
      }
      for (const end of [-1, 1])
        for (const side of [-1, 1]) {
          cyl(side * 0.323, 0.47, end * 0.327, 0.033, 0.94, 'walnut')
          cyl(side * 0.323, 0.035, end * 0.327, 0.034, 0.07, 'brass')
        }
      break
    }
    case 'nightstand':
      box(0, 0.525, 0, 1, 0.95, 1, f, 0.4)
      for (let j = 0; j < 3; j++) {
        box(0, 0.22 + j * 0.3, 0.502, 0.949, 0.274, 0.035, f, 0.18)
        box(0, 0.257 + j * 0.3, 0.53, 0.36, 0.03, 0.028, 'steel', 0.13)
      }
      break
    case 'compactDock':
      roomba(k, g, i)
      break
    case 'uprightLight': {
      cyl(0, 0.083, 0, 0.5, 0.166, 'charcoal')
      cyl(0, 0.583, 0, 0.105, 0.834, 'metal')
      box(0, 0.583, -0.1, 0.135, 0.825, 0.044, k.diffuser(f), 0.09)
      const light = new T.PointLight(color(f), 430, 46)
      light.position.set(0, h * 0.56, -d * 0.3)
      g.add(light)
      break
    }
    case 'hueGo': {
      const lens = k.diffuser(f)
      const bowl = k.geometry(
        'hue-bowl',
        () => new T.SphereGeometry(1, 36, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      )
      k.add(g, bowl, lens, 0, h * 0.937, 0).scale.set(w / 2, h * 0.936, d / 2)
      cyl(0, 0.965, 0, 0.49, 0.07, lens)
      const light = new T.PointLight(color(f), 95, 32)
      light.position.y = h
      g.add(light)
      break
    }
    case 'calla':
      cyl(0, 0.274, 0, 0.493, 0.548, 'charcoal')
      cyl(0, 0.742, 0, 0.484, 0.388, k.diffuser(f))
      cyl(0, 0.968, 0, 0.5, 0.064, 'graphite')
      break
    case 'bookRow': {
      const count = Math.max(1, Math.round(w / 2.2))
      const rng = seeded(9)
      for (let n = 0; n < count; n++) {
        const height = 0.47 + rng() * 0.53
        const shade = (['navy', 'charcoal', 'espresso', 'slate', 'natural'] as const)[n % 5]
        const x = (n + 0.5) / count - 0.5
        box(x, height / 2, 0, 0.955 / count, height, 0.97, shade, 0.05)
        box(x, height * 0.736, 0.49, 0.67 / count, 0.035, 0.013, 'oat')
      }
      break
    }
    case 'mirror': {
      box(0, 0.5, -0.16, 1, 1, 0.68, f, 0.44)
      box(0, 0.5, 0.185, 0.936, 0.956, 0.08, 'brass', 0.11)
      box(0, 0.5, 0.236, 0.906, 0.934, 0.047, 'black', 0.075)
      const glass = k.geometry('mirror-face', () => {
        const plane = new T.PlaneGeometry(1, 1)
        const shades = ['mist', 'glass', 'natural', 'stone'] as const
        plane.setAttribute(
          'color',
          new T.Float32BufferAttribute(
            shades.flatMap((t) => color(t).toArray()),
            3,
          ),
        )
        return plane
      })
      if (!k.shades.has('mirror'))
        k.shades.set(
          'mirror',
          new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.21, roughness: 0.12 }),
        )
      const face = k.add(g, glass, k.shades.get('mirror')!, 0, h / 2, d * 0.266)
      face.scale.set(w * 0.884, h * 0.919, 1)
      reflects(face)
      for (const side of [-1, 1]) {
        box(side * 0.464, 0.5, 0.327, 0.046, 0.977, 0.345, f, 0.24)
        box(0, 0.5 + side * 0.477, 0.327, 0.918, 0.031, 0.345, f, 0.24)
      }
      for (const x of [-0.15, -0.075])
        box(x, 0.574, 0.274, x < -0.1 ? 0.047 : 0.015, 0.592, 0.008, 'glass').rotation.z = -0.35
      break
    }
    case 'dresser':
      legs(0.07, 1.85, 'espresso', 0.43)
      box(0, 0.26, 0, 0.968, 0.409, 0.927, f, 0.38)
      for (const x of [-0.24, 0.24])
        for (let n = 0; n < 4; n++) {
          box(x, 0.121 + n * 0.098, 0.467, 0.469, 0.09, 0.028, f, 0.3)
          box(x, 0.134 + n * 0.098, 0.487, 0.159, 0.012, 0.024, 'steel', 0.16)
        }
      box(0, 0.474, 0, 1, 0.027, 1, f, 0.42)
      box(0, 0.741, -0.433, 0.836, 0.518, 0.068, 'steel', 0.32)
      reflects(box(0, 0.741, -0.388, 0.757, 0.45, 0.021, 'mist'))
      break
    case 'dogBed':
      box(0, 0.225, 0, 1, 0.45, 1, fabric, 2.6)
      box(0, 0.45, 0.026, 0.819, 0.26, 0.844, k.mat('sage', true), 2.4)
      for (const side of [-1, 1]) box(side * 0.412, 0.656, 0, 0.176, 0.672, 0.978, fabric, 2.4)
      box(0, 0.659, -0.402, 0.876, 0.682, 0.194, fabric, 2.3)
      box(0, 0.428, 0.417, 0.903, 0.386, 0.16, fabric, 1.8)
      break
    case 'treadmill':
      box(0, 0.067, 0, 0.964, 0.117, 0.999, 'graphite', 1.34)
      box(0, 0.122, -0.083, 0.59, 0.029, 0.805, 'black', 0.53)
      box(0, 0.143, 0.387, 0.938, 0.111, 0.211, f, 1.12)
      for (const side of [-1, 1]) {
        box(0.38 * side, 0.13, -0.085, 0.168, 0.022, 0.792, 'slate', 0.28)
        box(0.423 * side, 0.48, 0.277, 0.065, 0.75, 0.032, f, 0.41).rotation.x = -0.15
        box(0.423 * side, 0.79, 0.153, 0.077, 0.046, 0.226, f, 0.55)
      }
      box(0, 0.822, 0.203, 0.956, 0.083, 0.133, f, 0.81)
      box(0, 0.909, 0.257, 0.418, 0.18, 0.027, 'graphite', 0.5).rotation.x = 0.09
      box(0, 0.909, 0.24, 0.368, 0.14, 0.01, 'screen').rotation.x = 0.09
      box(0, 0.864, 0.176, 0.57, 0.013, 0.062, 'metal')
      for (const x of [-0.31, 0.31]) cyl(x, 0.866, 0.193, 0.053, 0.014, 'black')
      box(0, 0.877, 0.168, 0.108, 0.016, 0.032, 'cherry')
      break
    case 'platform': {
      legs(0.758, 3.2, f, 0.462)
      for (const side of [-1, 1]) {
        box(0, 0.845, 0.479 * side, 1, 0.31, 0.042, f, 0.49)
        box(0.478 * side, 0.845, 0, 0.044, 0.31, 0.924, f, 0.49)
      }
      box(0, 0.784, 0, 0.038, 0.164, 0.922, f)
      box(0, 0.36, 0, 0.039, 0.72, 0.041, f)
      for (let j = 0; j < 16; j++) box(0, 0.93, (j - 7.5) * 0.057, 0.918, 0.079, 0.041, 'ash', 0.15)
      break
    }
    case 'bed':
    case 'mattress': {
      if (kind === 'bed') {
        legs(0.384, 3.2, f, 0.462)
        box(0, 0.3792, 0, 1, 0.2016, 1, f, 1.5)
      }
      const off = kind === 'bed' ? 0.48 : 0
      box(0, (1 + off) / 2, 0, 1, 1 - off, 1, kind === 'mattress' ? fabric : k.mat('ivory', true), 2.75)
      if (kind === 'mattress') {
        for (const side of [-1, 1]) {
          const bedPillow = cushion(
            k,
            g,
            w * 0.237 * side,
            h * 1.19,
            -d * 0.348,
            w * 0.452,
            d * 0.257,
            h * 0.417,
            fabric,
            true,
          )
          bedPillow.rotation.set(-Math.PI / 2, 0.03 * side, 0)
          cushion(
            k,
            g,
            w * 0.224 * side,
            h * 1.713,
            -d * 0.301,
            w * 0.36,
            h * 1.485,
            d * 0.123,
            k.mat('charcoal', true),
            true,
          ).rotation.x = -0.29
        }
        const cover = k.mat('golden', true)
        const quilt = k.geometry(`quilt:${w}:${h}:${d}`, () => {
          const cloth = new T.PlaneGeometry(w * 1.11, d * 0.566, 64, 42)
          const points = cloth.getAttribute('position')
          for (let n = 0; n < points.count; n++) {
            const x = points.getX(n),
              z = points.getY(n)
            const fold = Math.exp(-(((z - d * 0.184 + Math.sin(x * 0.21) * 2) / 4) ** 2))
            const wrinkles = 0.33 * Math.sin(x * 0.43 + z * 0.15) + 0.32 * Math.cos(x * 0.71 - z * 0.31)
            const edge = Math.max(0, Math.abs(x) - w * 0.489, -z - d * 0.238)
            points.setXYZ(
              n,
              x,
              z + fold * Math.sin(x * 0.38),
              1.75 + fold * 3.1 + wrinkles - edge * edge * 0.32,
            )
          }
          cloth.computeVertexNormals()
          return cloth
        })
        k.add(g, quilt, cover, 0, h, d * 0.251).rotation.x = -Math.PI / 2
        box(0, 1.021, 0.25, 1, 0.09, 0.474, cover, 1.1)
        break
      }
      box(0, 1, 0.163, 1, 0.16, 0.641, k.mat('fabric', true), 1.65)
      box(0, 1.075, 0.305, 1, 0.105, 0.21, k.mat('sage', true), 0.86)
      for (const a of [-0.238, 0.238])
        box(a, 1.17, -0.325, 0.431, 0.365, 0.265, k.mat('ivory', true), 2.4).rotation.y = a * 0.18
      break
    }
    case 'shelf': {
      for (const side of [-1, 1])
        for (const end of [-1, 1]) box(side * 0.471, 0.5, end * 0.45, 0.033, 1, 0.064, 'iron', 0.089)
      for (const sign of [-1, 1])
        k.box(g, 0, h * 0.493, -0.436 * d, 0.52, Math.hypot(h * 0.917, w * 0.943), 0.29, 'iron').rotation.z =
          sign * Math.atan((w * 0.943) / (h * 0.917))
      const rand = seeded(Math.round(i.z * 28))
      const photographed = realSpines(k, g, i)
      for (let j = 0; j <= 5; j++) {
        const y = 0.03 + j * 0.19
        box(0, y, 0, 1, 0.019, 1, f, 0.14)
        if (photographed) {
          if (j === 5 && clearSwitch)
            houseplant(k, g, -w * 0.08, h * (y + 0.01), 0, 21, 27, 'black', 23, 13, d * 0.46)
          else if (j === 5) {
            // The ukulele stands on its side along the top, leaning back on the wall.
            ukulele(k, g, 4.4, h * (y + 0.0095), -d * 0.12)
          }
          if (j === 3 && !clearSwitch)
            houseplant(k, g, w * 0.36, h * (y + 0.0095), 1.6, 9.5, 11.6, 'navy', 91)
          continue
        }
        if (j === 5) {
          houseplant(k, g, -w * 0.23, h * (y + 0.01), 0, 7, 13.2, 'ceramic', 23)
          for (const [dx, ht] of [
            [0.11, 0.056],
            [0.23, 0.092],
            [0.344, 0.072],
          ])
            cyl(dx, y + 0.01 + ht / 2, 0, 0.1, ht, 'walnut', 1.14)
          break
        }
        const pattern = j % 2 === 0
        const bound = pattern ? 0.397 : 0.108
        let x = clearSwitch && j === 0 ? -0.194 : -0.427
        while (x < bound) {
          const span = Math.min(0.025 + rand() * 0.048, bound + 0.026 - x)
          const height = (0.087 + rand() * 0.069) * h
          const thick = (0.572 + rand() * 0.271) * d
          const tx = (x + span / 2) * w,
            ty = (y + 0.0095) * h + height / 2
          k.box(g, tx, ty, 0.028 * d, w * span * 0.964, height, thick, 'oat', 0.05)
          k.binding(
            g,
            Math.floor(rand() * 32),
            tx,
            ty,
            0.028 * d + thick / 2 + 0.015,
            w * span * 0.956,
            height,
          )
          x += span
        }
        if (!pattern && j === 1) houseplant(k, g, w * 0.282, (y + 0.0095) * h, 0.45, 6, 10.2, 'rust', 91)
        else if (!pattern)
          for (const e of [0, 1, 2]) {
            box(
              0.28,
              y + 0.026 + e * 0.033,
              0.02,
              0.264,
              0.029,
              0.72,
              (['espresso', 'rust', 'slate'] as const)[e],
              0.12,
            )
            k.binding(
              g,
              e * 7,
              w * 0.28,
              h * (y + 0.026 + e * 0.033),
              0.382 * d,
              h * 0.029,
              w * 0.264,
            ).rotation.z = Math.PI / 2
          }
      }
      break
    }
    case 'microwave':
      box(0, 0.516, 0, 1, 0.968, 1, f, 0.39)
      for (const side of [-1, 1]) box(0.389 * side, 0.018, 0, 0.062, 0.036, 0.731, 'graphite')
      box(-0.087, 0.504, 0.499, 0.798, 0.863, 0.012, 'graphite', 0.08)
      box(-0.087, 0.504, 0.506, 0.689, 0.58, 0.012, 'screen', 0.08)
      box(0.405, 0.78, 0.504, 0.15, 0.165, 0.015, 'screen')
      box(0.405, 0.79, 0.514, 0.094, 0.042, 0.01, 'sage')
      for (let row = 0; row < 6; row++)
        for (let col = -1; col <= 1; col++)
          box(0.405 + col * 0.045, 0.264 + row * 0.069, 0.507, 0.032, 0.037, 0.017, 'slate', 0.04)
      box(0.405, 0.14, 0.505, 0.149, 0.095, 0.023, 'charcoal', 0.09)
      break
    case 'airFryer':
      // Steel basket under a steel body, with a black rim between them and a black lid on top.
      for (const [part, tone, rows] of [
        [
          'basket',
          'platinum',
          [
            [0.045, 0.95],
            [0.07, 0.98],
            [0.44, 1],
          ],
        ],
        [
          'rim',
          f,
          [
            [0.012, 0.9],
            [0.05, 0.955],
            [0.441, 1.002],
            [0.49, 1.004],
            [0.5, 0.94],
            [0.54, 0.94],
          ],
        ],
        [
          'body',
          'platinum',
          [
            [0.54, 0.965],
            [0.75, 0.945],
            [0.92, 0.92],
          ],
        ],
        [
          'lid',
          f,
          [
            [0.915, 0.93],
            [0.955, 0.93],
            [0.985, 0.88],
            [1, 0.74],
            [1.0001, 0.01],
          ],
        ],
      ] as const)
        k.add(
          g,
          loft(
            k,
            `air-fryer-${part}:${w}:${d}:${h}`,
            rows.map(([y, s]) => ({ y: y * h, w: w * s, d: d * 0.9 * s, z: -0.05 * d, p: 5 })),
          ),
          tone,
          0,
          0,
          0,
        )
      box(0, 0.735, 0.385, 0.69, 0.35, 0.03, 'screen', 0.13)
      cyl(0, 0.69, 0.408, 0.066, 0.034, 'steel').rotation.x = Math.PI / 2
      box(0, 0.27, 0.42, 0.165, 0.42, 0.1, 'black', 0.3)
      box(0, 0.265, 0.478, 0.096, 0.4, 0.024, 'platinum', 0.14)
      for (const side of [-1, 1]) box(0.307 * side, 0.019, -0.04, 0.18, 0.038, 0.527, 'black')
      break
    case 'induction': {
      box(0, 0.5, 0, 1, 1, 1, 'screen', 0.19)
      for (const side of [-1, 1]) {
        const radius = Math.min(w * 0.195, d * 0.33) * (side > 0 ? 0.85 : 1)
        for (const scale of [1, 0.86]) {
          const ring = k.add(
            g,
            k.geometry('cook-zone', () => new T.TorusGeometry(1, 0.009, 6, 64)),
            'steel',
            side * w * 0.235,
            h + 0.024,
            -d * 0.068,
          )
          ring.scale.setScalar(radius * scale)
          ring.rotation.x = Math.PI / 2
        }
        box(side * 0.235, 1.025, 0.385, 0.158, 0.05, 0.011, 'slate')
        for (const offset of [-0.045, 0, 0.045]) cyl(side * 0.235 + offset, 1.06, 0.332, 0.009, 0.06, 'steel')
      }
      break
    }
    case 'island': {
      // Local +Z faces the kitchen. The slab overhangs a plain recessed stool side.
      const depth = islandDepth(d)
      const back = d * 0.46 - depth
      k.box(g, 0, h * 0.477, back + depth / 2, w * 0.966, h * 0.913, depth, f, 0.32)
      k.box(g, 0, h * 0.461, back - 0.13, w * 0.971, h * 0.922, 0.36, 'plaster')
      k.box(g, 0, h * 0.06, back - 0.34, w * 0.98, h * 0.12, 0.44, 'trim')
      box(0, 0.97, 0, 1, 0.06, 1, k.butcherBlock(), 0.53)
      const count = Math.max(2, Math.round(w / 19))
      for (let n = 0; n < count; n++) {
        const x = (n + 0.5) / count - 0.5
        shaker(x, 0.434, 0.453, 0.97 / count, 0.641, f)
        box(x, 0.85, 0.461, 0.97 / count, 0.154, 0.03, f, 0.16)
        pull(x, 0.851, 0.475, 4.8)
        pull(x - 0.346 / count, 0.649, 0.477, 4.83, true)
      }
      break
    }
    case 'low':
    case 'counter':
    case 'sink':
    case 'wardrobe':
    case 'console': {
      const kitchen = r.floor === 'cork' || kind === 'counter' || kind === 'sink'
      box(0, 0.05, 0, 0.87, 0.1, 0.8, 'metal')
      if (kind === 'sink') {
        box(0, 0.399, 0, 0.992, 0.654, 0.865)
        box(0, 0.806, -0.461, 0.992, 0.315, 0.059)
        box(0, 0.807, 0.403, 0.992, 0.316, 0.05)
      } else box(0, 0.505, 0, 0.966, 0.855, 0.91)
      const count = Math.max(1, Math.round(w / 19))
      for (let t = 0; t < count; t++) {
        const x = (t + 0.5) / count - 0.5
        if (kitchen) {
          shaker(x, 0.522, 0.443, 0.974 / count, 0.805, f)
          pull(x + (t % 2 ? -0.352 : 0.352) / count, 0.762, 0.468, 5.24, true)
        } else {
          box(x, 0.519, 0.463, 0.96 / count, 0.77, 0.041, f, 0.32)
          box(x, 0.81, 0.49, 0.23 / count, 0.021, 0.025, 'brass')
        }
      }
      if (kind === 'sink') {
        // Keep an actual hole through the counter to the two stainless basins.
        box(-0.311, 0.972, 0, 0.378, 0.056, 1, k.butcherBlock(), 0.23)
        box(0.411, 0.972, 0, 0.178, 0.056, 1, k.butcherBlock(), 0.23)
        box(0.1, 0.972, -0.45, 0.444, 0.056, 0.1, k.butcherBlock(), 0.16)
        box(0.1, 0.972, 0.449, 0.444, 0.056, 0.102, k.butcherBlock(), 0.16)
        for (const sign of [-1, 1]) {
          box(0.1, 1, sign * 0.371, 0.448, 0.013, 0.104, 'steel', 0.18)
          box(0.1, 0.865, sign * 0.357, 0.444, 0.266, 0.056, 'steel', 0.29)
        }
        for (const x of [-0.112, 0.051, 0.312]) {
          box(x, 0.87, 0, 0.022, 0.27, 0.712, 'steel', 0.68)
          box(x, 1, 0, 0.026, 0.013, 0.683, 'steel', 0.21)
        }
        for (const [x, span] of [
          [-0.031, 0.154],
          [0.181, 0.251],
        ]) {
          box(x, 0.756, 0, span, 0.043, 0.691, 'tray', 0.71)
          cyl(x, 0.779, 0, 0.07, 0.012, 'metal')
          cyl(x, 0.786, 0, 0.059, 0.005, 'steel')
          cyl(x, 0.79, 0, 0.044, 0.007, 'graphite')
          for (let n = 0; n < 6; n++)
            box(x, 0.795, 0, 0.029, 0.003, 0.004, 'steel').rotation.y = (n * Math.PI) / 6
        }
        const spout = k.geometry(
          `tap-${h}-${d}`,
          () =>
            new T.TubeGeometry(
              new T.CatmullRomCurve3(
                [
                  [0.19, -0.361],
                  [0.367, -0.358],
                  [0.423, -0.289],
                  [0.454, -0.185],
                  [0.442, -0.09],
                  [0.389, -0.023],
                  [0.305, -0.019],
                ].map(([y, z]) => new T.Vector3(0, y * h, z * d)),
              ),
              27,
              Math.min(0.56, d * 0.025),
              13,
              false,
            ),
        )
        k.add(g, spout, 'steel', w * 0.069, h, 0)
        cyl(0.069, 1.015, -0.362, 0.052, 0.024, 'steel')
        cyl(0.069, 1.122, -0.362, 0.034, 0.197, 'steel')
        cyl(0.069, 1.275, -0.019, 0.034, 0.089, 'steel', 1.25)
        cyl(0.069, 1.232, -0.019, 0.042, 0.014, 'iron')
        box(0.087, 1.137, -0.358, 0.012, 0.126, 0.016, 'steel', 0.16).rotation.z = -0.24
        cyl(0.247, 1.073, -0.36, 0.045, 0.13, 'pine')
        cyl(0.247, 1.157, -0.36, 0.024, 0.045, 'iron')
        box(0.235, 1.189, -0.36, 0.037, 0.01, 0.021, 'iron', 0.1)
        cyl(0.37, 1.084, 0.012, 0.079, 0.169, 'ceramic', 0.88)
        for (let j = -2; j <= 2; j++) {
          const stick = cyl(0.37 + j * 0.011, 1.203, j * 0.017, 0.009, 0.246, j % 2 ? 'walnut' : 'metal')
          stick.rotation.z = -j * 0.146
          box(
            0.37 + j * 0.027,
            1.318,
            j * 0.017,
            0.025,
            0.079,
            0.014,
            j % 2 ? 'walnut' : 'iron',
            0.19,
          ).rotation.z = -j * 0.146
        }
      } else box(0, 0.969, 0, 1, 0.062, 1, kind === 'counter' ? k.butcherBlock() : f, 0.41)
      break
    }
    case 'appliance':
      box(0, 0.5, -0.03, 1, 1, 0.94, f, 1)
      equipment(0, 0.456, 0.443, w * 0.322)
      box(0.17, 0.88, 0.46, 0.43, 0.079, 0.03, 'screen')
      break
    case 'fire':
      box(0, 0.41, -0.1, 0.9, 0.8, 0.72, 'stone')
      box(0, 0.09, 0.055, 1, 0.18, 0.88, 'ivory')
      box(0, 0.351, 0.274, 0.618, 0.416, 0.065, 'metal')
      box(0, 0.333, 0.315, 0.523, 0.272, 0.04, 'black')
      for (const a of [-0.155, 0, 0.153])
        box(a, 0.241, 0.35, 0.18, 0.06, 0.055, 'orange', 0.85).rotation.z = a
      for (const a of [-0.37, 0.37]) box(a, 0.39, 0.285, 0.117, 0.59, 0.2, 'trim')
      box(0, 0.692, 0.004, 1, 0.064, 0.96, 'trim', 0.51)
      box(0, 0.861, -0.33, 0.49, 0.277, 0.05, 'brass')
      box(0, 0.861, -0.295, 0.45, 0.239, 0.02, 'glass')
      break
    case 'tv':
      if (i.arm) {
        const arm = i.arm
        k.box(g, 0, h / 2, -arm, 5, h * 0.53, 1, 'metal', 0.23).rotation.y = rad(i.r)
        for (const end of [1, -1]) {
          const segment = k.box(
            g,
            arm * 0.135,
            h / 2,
            -arm * (0.5 + end * 0.25),
            1.4,
            2.7,
            arm * 0.565,
            'graphite',
            0.18,
          )
          segment.rotation.y = end * 0.495
        }
        k.cylinder(g, arm * 0.27, h / 2, -arm / 2, 1.16, 3.4, 'metal')
        k.box(g, 0, h / 2, -d * 0.55, w * 0.33, h * 0.44, 1.7, 'metal', 0.25)
      }
      box(0, 0.353, -0.12, 0.746, 0.635, 0.76, 'graphite', 0.51)
      box(0, 0.5, 0.365, 1, 1, 0.233, 'iron', 0.19)
      reflects(box(0, 0.502, 0.485, 0.987, 0.972, 0.016, 'screen'))
      box(0, 0.006, 0.486, 0.039, 0.004, 0.026, 'steel')
      box(0.022, 0.004, 0.49, 0.0023, 0.003, 0.017, 'cherry')
      break
    case 'floorstander':
    case 'centerChannel': {
      const tower = kind === 'floorstander'
      const span = tower ? 0.74 : 1
      if (tower) {
        for (const side of [-1, 1])
          for (const end of [-1, 1]) cyl(0.426 * side, 0.005, 0.427 * end, 0.033, 0.01, 'steel')
        box(0, 0.024, 0, 1, 0.028, 1, 'black', 0.33)
        box(0, 0.052, 0, 0.56, 0.051, 0.65, 'metal', 0.23)
      }
      const base = tower ? 0.07 : 0
      const middle = (1 + base) / 2
      box(0, middle - 0.009, -0.025, span, 0.982 - base, 0.915, f, 0.31)
      box(0, 0.991, -0.025, span, 0.018, 0.92, 'enamel', 0.08)
      box(0, middle, 0.433, span * 0.982, (1 - base) * 0.985, 0.034, 'black', 0.19)
      // The fitted cloth grille is on in the walkthrough. Keep a hint of the
      // midrange, woofer and tweeter contours behind the woven face.
      const grille = k.mat('grille', true)
      box(0, middle, 0.466, span * 0.95, (1 - base) * 0.958, 0.047, grille, 0.26)
      for (const [x, y, size] of tower
        ? [
            [0, 0.9, 0.103],
            [0, 0.758, 0.272],
            [0, 0.551, 0.272],
            [0, 0.345, 0.272],
            [0, 0.179, 0.151],
          ]
        : [
            [-0.303, 0.52, 0.31],
            [0, 0.677, 0.13],
            [0.303, 0.52, 0.31],
          ]) {
        const radius = (tower ? w : h) * size
        k.cylinder(g, x * w, y * h, d * 0.49, radius, 0.023, k.mat('night', true)).rotation.x = Math.PI / 2
      }
      box(0, base + 0.06, 0.492, tower ? 0.083 : 0.04, tower ? 0.016 : 0.059, 0.005, 'steel', 0.04)
      break
    }
    case 'mediaConsole':
      for (const side of [-1, 1]) box(0.465 * side, 0.49, 0, 0.054, 0.94, 0.94, f, 0.44)
      for (const y of [2.375 / 23.375, 12 / 23.375, 1]) {
        const width = y === 1 ? 1 : 0.89
        box(0, y - 0.012, 0, width, 0.024, 0.99, 'glass', 0.12)
        box(0, y - 0.012, 0.495, width, 0.024, 0.009, 'steel', 0.045)
        if (y !== 12 / 23.375) box(0, y - 0.056, 0.433, 0.95, 0.064, 0.055, f, 0.25)
      }
      break
    case 'powerAmp':
      box(0, 0.5, 0, 1, 1, 1, f, 0.26)
      for (const side of [-1, 1]) {
        for (let n = 0; n < 6; n++) box(side * (0.323 + n * 0.031), 0.5, 0.5, 0.014, 0.83, 0.004, 'graphite')
      }
      cyl(0, 0.55, 0.5, 0.052, 0.016, 'steel').rotation.x = Math.PI / 2
      break
    case 'xbox':
      box(0, 0.5, 0, 0.99, 1, 1, f, 0.19)
      box(0.092, 0.312, 0.5, 0.465, 0.014, 0.006, 'screen')
      cyl(-0.428, 0.811, 0.5, 0.038, 0.008, 'ivory').rotation.x = Math.PI / 2
      for (let col = -3; col <= 3; col++)
        for (let row = -3; row <= 3; row++)
          cyl(-0.496, 0.5 + row * 0.13, col * 0.13, 0.046, 0.011, 'screen').rotation.z = Math.PI / 2
      break
    case 'shield':
      box(0, 0.5, 0, 1, 1, 1, f, 0.18)
      box(0.06, 1, 0.08, 0.52, 0.022, 0.041, 'sage').rotation.y = -0.46
      box(0.245, 0.5, 0.5, 0.245, 0.13, 0.007, 'leaf')
      break
    case 'streamer':
      box(0, 0.05, 0, 0.86, 0.1, 0.82, 'graphite', 0.08)
      box(0, 0.54, 0, 1, 0.89, 1, f, 0.3)
      box(0, 0.52, 0, 1, 0.11, 1, 'screen', 0.08)
      box(0, 0.977, 0, 0.39, 0.032, 0.96, 'screen', 0.06)
      cyl(0, 0.996, 0, 0.108, 0.008, 'graphite')
      for (const sign of [-1, 1]) {
        box(sign * 0.13, 0.996, 0, 0.022, 0.008, 0.013, 'steel')
        box(0, 0.996, sign * 0.15, 0.024, 0.008, 0.012, 'steel')
      }
      box(0, 0.996, -0.15, 0.008, 0.008, 0.04, 'steel')
      box(0, 0.54, 0.498, 0.042, 0.038, 0.004, 'powder')
      cyl(0.375, 0.29, 0.491, 0.018, 0.045, 'screen').rotation.x = Math.PI / 2
      break
    case 'ps5':
      box(0, 0.495, 0, 0.935, 0.737, 0.926, 'black', 0.52)
      for (const sign of [-1, 1]) {
        box(0, 0.5 + sign * 0.363, 0, 0.776, 0.076, 1, 'porcelain', 0.12)
        for (const side of [-1, 1])
          box(0.437 * side, 0.5 + sign * 0.412, 0, 0.128, 0.078, 0.995, 'porcelain', 0.11).rotation.z =
            side * sign * 0.19
      }
      box(0.21, 0.52, 0.466, 0.11, 0.032, 0.012, 'steel')
      break
    case 'stand': {
      const wood: Tone = f === 'cherry' ? 'wine' : f
      for (const e of [-1, 1]) {
        box(e * 0.465, 0.499, 0.317, 0.052, 1, 0.089, wood, 0.52).rotation.x = -0.18
        box(e * 0.424, 0.5, -0.385, 0.03, 1, 0.09, 'metal')
      }
      for (const ht of [2 / 22, 11.5 / 22, 1]) {
        const depth = ht > 0.9 ? 15 / 20 : ht > 0.5 ? 16 / 20 : 18.25 / 20
        box(0, ht - 0.014, 0, ht > 0.9 ? 1 : 54.5 / 60, 0.028, depth, 'smoked', 0.16)
        box(0, ht - 0.014, depth / 2, ht > 0.9 ? 0.997 : 0.905, 0.022, 0.003, 'iron', 0.06)
        box(0, ht - 0.043, depth / 2 - 0.069, 0.92, 0.046, 0.045, wood)
      }
      box(0, 0.5, -0.44, 0.15, 0.91, 0.08, 'metal')
      break
    }
    case 'speaker': {
      const cabinetH = Math.min(h * 0.79, 425 / 25.4) / h
      const span = Math.min(w, 279 / 25.4) / w,
        deep = Math.min(d, 396 / 25.4) / d
      const foot = 1 - cabinetH
      for (const a of [-1, 1])
        for (const b of [-1, 1]) cyl(a * 0.409, 0.009, b * 0.409, 0.042, 0.018, 'steel')
      box(0, 0.028, 0, 1, 0.023, 1, 'enamel', 0.43)
      box(0, foot / 2 + 0.015, 0, 0.297, foot - 0.035, 0.36, 'iron', 0.53)
      box(0, foot / 2 + 0.015, 0.186, 0.139, foot - 0.048, 0.018, 'graphite', 0.12)
      box(0, foot - 0.012, 0, 0.688, 0.025, 0.682, 'iron', 0.31)
      // Dark front baffle and tweeter head, with curved finish panels on the two sides only.
      const across = w * span,
        long = d * deep,
        tall = h * cabinetH,
        base = h * foot
      const shell = (out: number, from: number) => {
        const shape = new T.Shape()
        const half = across / 2 + out,
          round = from ? 0.05 : 1.45
        shape.moveTo(-half + round, from - long / 2)
        shape.lineTo(half - round, from - long / 2)
        shape.quadraticCurveTo(half, from - long / 2, half, from - long / 2 + round)
        shape.bezierCurveTo(half, long * 0.12, half * 0.9, long * 0.36, half * 0.72, long / 2 + out)
        shape.lineTo(-half * 0.72, long / 2 + out)
        shape.bezierCurveTo(-half * 0.9, long * 0.36, -half, long * 0.12, -half, from - long / 2 + round)
        shape.quadraticCurveTo(-half, from - long / 2, -half + round, from - long / 2)
        const geo = new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 14 })
        const { uv } = geo.attributes
        for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getY(n) * 0.7, uv.getX(n) / 26)
        return geo
      }
      const cabinet = k.geometry(`stand-speaker-${across}-${long}`, () => shell(0, 0))
      const panels = k.geometry(`stand-speaker-sides-${across}-${long}`, () => shell(0.17, 2.3))
      const place = (shape: T.BufferGeometry, tone: Tone, from: number, height: number) => {
        const part = k.add(g, shape, tone, 0, base + tall * from, 0)
        part.rotation.x = -Math.PI / 2
        part.scale.z = tall * height
      }
      place(cabinet, 'graphite', 0, 0.762)
      place(panels, f, 0.012, 0.738)
      place(cabinet, 'enamel', 0.768, 0.232)
      const front = deep * 0.5
      const woofer = across * 0.335
      k.cylinder(g, 0, base + tall * 0.44, front * d + 0.05, woofer, 0.2, 'iron').rotation.x = Math.PI / 2
      k.cylinder(
        g,
        0,
        base + tall * 0.44,
        front * d + 0.12,
        woofer * 0.93,
        0.24,
        k.mat('grille', true),
      ).rotation.x = Math.PI / 2
      equipment(0, (base + tall * 0.885) / h, front, across * 0.118, 'steel')
      for (const side of [-1, 1])
        k.cylinder(
          g,
          side * across * 0.36,
          base + tall * 0.85,
          front * d + 0.03,
          0.19,
          0.12,
          'black',
        ).rotation.x = Math.PI / 2
      k.box(g, 0, base + tall * 0.085, front * d + 0.03, 0.95, 1.05, 0.05, 'porcelain', 0.2)
      break
    }
    case 'speakerBox':
      if (w > h * 1.7) {
        box(0, 0.51, -0.03, 1, 0.975, 0.931, 'enamel', 1.09)
        box(0, 0.51, 0.437, 0.967, 0.956, 0.053, 'enamel', 0.33)
        box(0, 0.513, 0.466, 0.204, 0.949, 0.012, 'graphite', 0.13)
        for (const a of [-0.292, 0.292]) equipment(a, 0.507, 0.462, h * 0.406)
        equipment(0, 0.331, 0.47, h * 0.181)
        equipment(0, 0.699, 0.47, h * 0.113, 'steel')
      } else {
        const cabinet = k.geometry(`bipole-${w}-${d}-${h}`, () => {
          const shape = new T.Shape()
          shape.moveTo(-w * 0.49, d * 0.49)
          shape.lineTo(-w * 0.49, d * 0.087)
          shape.lineTo(0, -d * 0.44)
          shape.lineTo(w * 0.49, d * 0.087)
          shape.lineTo(w * 0.49, d * 0.49)
          shape.closePath()
          return new T.ExtrudeGeometry(shape, {
            depth: h * 0.973,
            bevelEnabled: true,
            bevelSize: 0.104,
            bevelThickness: 0.079,
            bevelSegments: 2,
          })
        })
        k.add(g, cabinet, i.clothGrille ? 'black' : 'iron', 0, h * 0.013, 0).rotation.x = -Math.PI / 2
        const yaw = Math.atan2(d * 0.527, w * 0.49)
        for (const sign of [-1, 1]) {
          if (i.clothGrille) {
            const span = Math.hypot(w * 0.49, d * 0.527)
            k.box(
              g,
              sign * w * 0.245,
              h * 0.5,
              d * 0.1765 + 0.195,
              span,
              h * 0.968,
              0.156,
              k.mat('grille', true),
              0.077,
            ).rotation.y = yaw * sign
            continue
          }
          equipment(sign * 0.245, 0.407, 0.19, Math.min(h * 0.247, w * 0.18), 'mapleCone', yaw * sign)
          equipment(sign * 0.245, 0.782, 0.19, Math.min(h * 0.102, w * 0.095), 'steel', yaw * sign)
        }
      }
      break
    case 'sub':
      box(0, 0.511, -0.023, 1, 0.978, 0.946, 'enamel', 0.82)
      for (const a of [-1, 1])
        for (const b of [-1, 1]) cyl(a * 0.391, 0.018, b * 0.394, 0.052, 0.036, 'black')
      box(0, 0.902, 0.448, 0.896, 0.119, 0.021, 'iron', 0.13)
      for (let j = 0; j < 8; j++)
        cyl(-0.36 + j * 0.103, 0.903, 0.461, j === 2 ? 0.039 : 0.024, 0.029, 'graphite').rotation.x =
          Math.PI / 2
      equipment(0, 0.444, 0.454, Math.min(w, h) * 0.41, 'graphite')
      cyl(0, 0.444, 0.478, 0.239, 0.033, 'black', 0.88).rotation.x = Math.PI / 2
      break
    case 'vinyl': {
      for (const a of [-1, 1])
        for (const b of [-1, 1]) cyl(a * 0.376, 0.094, b * 0.321, 0.061, 0.188, 'metal')
      box(0, 0.28, 0, 1, 0.202, 1, f === 'black' ? 'enamel' : f, 0.19)
      cyl(-0.085, 0.392, 0, 0.421, 0.029, 'steel')
      cyl(-0.085, 0.457, 0, 0.421, 0.103, 'glass')
      cyl(-0.085, 0.518, 0, 0.411, 0.034, 'screen')
      const groove = k.geometry('groove', () => new T.TorusGeometry(1, 0.0021, 4, 80))
      for (let n = 0; n < 8; n++) {
        const line = k.add(g, groove, n % 2 ? 'iron' : 'graphite', -0.085 * w, 0.537 * h, 0)
        line.scale.setScalar(Math.min(w, d) * (0.147 + n * 0.035))
        line.rotation.x = Math.PI / 2
      }
      cyl(-0.085, 0.54, 0, 0.129, 0.006, 'rust')
      cyl(-0.085, 0.552, 0, 0.011, 0.04, 'steel')
      cyl(0.348, 0.519, -0.266, 0.07, 0.298, 'iron')
      cyl(0.348, 0.676, -0.266, 0.057, 0.039, 'steel')
      cyl(0.355, 0.687, -0.364, 0.047, 0.093, 'metal').rotation.x = Math.PI / 2
      const arm = k.cylinder(g, 0.32 * w, 0.668 * h, 0.031 * d, 0.098, 0.631 * d, 'steel', 1.31)
      arm.rotation.set(Math.PI / 2, 0, -0.088, 'YXZ')
      box(0.279, 0.644, 0.353, 0.043, 0.074, 0.074, 'iron', 0.12).rotation.y = -0.24
      box(0.278, 0.596, 0.361, 0.03, 0.045, 0.044, 'cherry')
      box(0, 0.982, 0, 0.985, 0.034, 0.975, 'glass', 0.054)
      for (const sign of [-1, 1]) {
        box(sign * 0.489, 0.672, 0, 0.007, 0.582, 0.969, 'glass')
        box(0, 0.672, sign * 0.486, 0.984, 0.582, 0.008, 'glass')
        box(0.34 * sign, 0.407, -0.486, 0.088, 0.15, 0.021, 'iron')
      }
      break
    }
    case 'unit': {
      const theater = r.floor === 'media'
      for (const a of [-1, 1])
        for (const b of [-1, 1]) cyl(a * 0.398, 0.047, b * 0.373, 0.048, 0.094, 'black')
      box(0, 0.545, -0.026, 0.986, 0.91, 0.946, 'black', 0.26)
      box(0, 0.545, 0.439, 1, 0.898, 0.036, 'iron', 0.092)
      for (let j = 0; j < 16; j++) box(0, 1.001, -0.31 + 0.039 * j, 0.78, 0.002, 0.011, 'screen')
      const left = theater ? -0.236 : 0
      box(left, 0.627, 0.459, 0.468, theater ? 0.555 : 0.327, 0.008, 'screen')
      for (const side of theater ? [1] : [-1, 1]) {
        cyl(0.364 * side, 0.54, 0.472, 0.077, 0.103, 'appliance').rotation.x = Math.PI / 2
        cyl(0.364 * side, 0.54, 0.492, 0.07, 0.029, 'graphite').rotation.x = Math.PI / 2
      }
      for (let n = 0; n < 6; n++)
        box((theater ? 0.064 : -0.153) + n * 0.051, 0.352, 0.464, 0.027, 0.024, 0.009, 'slate', 0.027)
      cyl(-0.431, 0.207, 0.464, 0.014, 0.033, 'slate').rotation.x = Math.PI / 2
      box(left, 0.614, 0.466, 0.139, 0.016, 0.003, 'powder')
      break
    }
    case 'ceiling': {
      // A speaker built into the ceiling. Only the round steel grille shows, and just its edge stands below the drywall.
      k.cylinder(g, 0, h / 2, 0, w / 2, h, 'platinum', 0.985)
      const face = k.geometry('speaker-grille', () => new T.CircleGeometry(0.5, 64))
      const grille = k.add(g, face, k.pierced('punched'), 0, -0.01, 0)
      grille.scale.set(w * 0.985, d * 0.985, 1)
      grille.rotation.x = Math.PI / 2
      break
    }
    case 'panel':
      k.acousticPanel(g, w, h, d)
      break
    case 'vent': {
      box(0, 0.5, 0, 1, 1, 0.95, 'ivory')
      for (let j = 1; j < 12; j++) box(j / 12 - 0.5, 0.5, 0.49, 0.38 / 12, 0.76, 0.09, 'black')
      break
    }
    case 'tree':
      tree(
        k,
        g,
        i,
        lie,
        k.roofAt &&
          ((x, z) => {
            const p = new T.Vector3(x, 0, z).applyEuler(g.rotation).add(g.position)
            return k.roofAt!(p.x, p.z) - g.position.y
          }),
      )
      break
    case 'bedPlant':
      plantingBed(
        k,
        g,
        i,
        r.ground &&
          ((x, z) => floorHeight(r, r.z + i.z + z, r.x + i.x + x) - floorHeight(r, r.z + i.z, r.x + i.x)),
      )
      break
    case 'plant':
      houseplant(k, g, 0, 0, 0, Math.min(w, d), h, f, Math.round(i.x + i.z), w * 0.56, d * 0.56)
      break
    case 'cart': {
      const body = k.geometry('tapered-bin', () => {
        const shape = new T.BoxGeometry()
        const pos = shape.attributes.position
        for (let j = 0; j < pos.count; j++) {
          if (pos.getY(j) < 0) {
            pos.setX(j, pos.getX(j) * 0.81)
            pos.setZ(j, pos.getZ(j) * 0.78)
          }
        }
        shape.computeVertexNormals()
        return shape
      })
      k.add(g, body, f, 0, h * 0.47, 0.037 * d).scale.set(w * 0.94, h * 0.91, d * 0.835)
      box(0, 0.912, 0.03, 0.994, 0.04, 0.903, f, 0.29)
      box(0, 0.935, 0.032, 0.974, 0.01, 0.89, 'graphite')
      box(0, 0.96, 0.032, 1, 0.043, 0.925, f, 0.52)
      for (const sign of [-1, 1]) {
        box(0.275 * sign, 0.985, 0.025, 0.043, 0.03, 0.72, f, 0.31)
        box(0.345 * sign, 0.915, -0.413, 0.116, 0.103, 0.134, f, 0.55)
        const radius = Math.min(w, d) * 0.17
        for (const [at, scale, thick, material] of [
          [0.435, 1, 0.128, 'black'],
          [0.487, 0.57, 0.026, 'graphite'],
          [0.495, 0.24, 0.01, 'steel'],
        ] as const)
          k.cylinder(g, at * w * sign, radius, -d * 0.309, radius * scale, w * thick, material).rotation.z =
            Math.PI / 2
      }
      cyl(0, 0.94, -0.457, 0.033, (w * 0.73) / h, 'black').rotation.z = Math.PI / 2
      box(0, 0.693, 0.445, 0.385, 0.138, 0.012, 'ivory', 0.17).rotation.x = 0.058
      for (const n of [-1, 0, 1]) box(0, 0.694 + 0.027 * n, 0.454, 0.255 - 0.04 * n, 0.01, 0.01, f)
      break
    }
    case 'spirit': {
      const hood = k.geometry('spirit-hood', () => {
        const profile = new T.Shape()
        profile.moveTo(-0.34, 0)
        profile.lineTo(-0.33, 0.065)
        profile.bezierCurveTo(-0.29, 0.204, -0.16, 0.231, 0.046, 0.231)
        profile.bezierCurveTo(0.244, 0.231, 0.329, 0.189, 0.34, 0.095)
        profile.lineTo(0.34, 0)
        profile.closePath()
        return new T.ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false })
      })
      const lid = k.add(g, hood, f, -w * 0.244, h * 0.75, -0.079 * d)
      lid.rotation.y = Math.PI / 2
      lid.scale.set(d, h, 0.488 * w)
      for (const side of [-1, 1]) {
        const cap = k.add(g, hood, 'graphite', side * w * 0.242 - w * 0.013, h * 0.749, -d * 0.079)
        cap.rotation.y = Math.PI / 2
        cap.scale.set(d, h * 1.01, w * 0.026)
        for (const end of [-1, 1]) {
          const base = side === -1 ? 0.1 : 0
          box(
            0.238 * side,
            0.321 + base / 2,
            end * 0.304 - 0.028,
            0.039,
            0.642 - base,
            0.08,
            'graphite',
            0.17,
          )
          box(0.238 * side, 0.464, end * 0.304 - 0.028, 0.044, 0.043, 0.092, 'black', 0.11)
        }
        for (const [x, size, mat] of [
          [-0.252, 1, 'black'],
          [-0.272, 0.67, 'slate'],
          [-0.282, 0.29, 'steel'],
        ] as const) {
          k.cylinder(
            g,
            x * w,
            0.1 * h,
            (side * 0.304 - 0.028) * d,
            0.1 * h * size,
            0.041 * w,
            mat,
          ).rotation.z = Math.PI / 2
        }
        box(0.378 * side, 0.731, -0.041, 0.244, 0.038, 0.746, 'steel', 0.48)
        box(0.378 * side, 0.69, 0.319, 0.242, 0.072, 0.048, 'graphite', 0.19)
        for (let j = 0; j < 3; j++)
          box(side * (0.422 + j * 0.028), 0.646, 0.336, 0.012, 0.04, 0.048, 'black', 0.1)
        box(0.186 * side, 0.811, 0.326, 0.032, 0.04, 0.186, 'graphite', 0.26)
      }
      box(0, 0.811, 0.423, 0.443, 0.033, 0.054, 'steel', 0.64)
      cyl(0, 0.977, -0.083, 0.052, 0.026, 'steel')
      cyl(0, 0.991, -0.083, 0.043, 0.008, 'black')
      box(0, 0.637, -0.04, 0.518, 0.211, 0.74, 'black', 2.4)
      box(0, 0.699, 0.345, 0.503, 0.102, 0.12, 'steel', 0.39)
      for (const x of [-0.158, 0, 0.158]) {
        cyl(x, 0.697, 0.417, 0.067, 0.026, 'graphite').rotation.x = Math.PI / 2
        cyl(x, 0.697, 0.458, 0.054, 0.047, 'black').rotation.x = Math.PI / 2
        box(x, 0.7, 0.495, 0.012, 0.039, 0.009, 'steel', 0.08)
      }
      cyl(-0.222, 0.7, 0.419, 0.019, 0.023, 'cherry').rotation.x = Math.PI / 2
      box(0, 0.491, -0.03, 0.264, 0.09, 0.443, 'graphite', 0.39)
      for (let n = 0; n < 9; n++) box(0, 0.151, -0.347 + 0.078 * n, 0.476, 0.033, 0.068, 'metal', 0.16)
      for (const z of [-0.33, 0.28]) box(0, 0.13, z, 0.491, 0.048, 0.04, 'graphite', 0.22)
      break
    }
    case 'grill':
      for (const side of [-1, 1]) {
        for (let j = 0; j < 6; j++)
          box(0.393 * side, 0.069 + j * 0.137, 0, 0.185, 0.132, 0.857, 'stone', 0.24)
        box(0.393 * side, 0.839, 0, 0.214, 0.051, 0.933, 'concrete', 0.35)
        box(0.144 * side, 0.325, 0, 0.279, 0.594, 0.749, 'metal', 0.5)
        box(0.065 * side, 0.377, 0.384, 0.019, 0.28, 0.05, 'steel')
      }
      box(0, 0.674, 0, 0.589, 0.099, 0.781, 'steel', 0.4)
      box(0, 0.849, -0.048, 0.584, 0.295, 0.699, 'graphite', 4)
      box(0, 0.833, 0.352, 0.476, 0.023, 0.05, 'steel')
      for (let j = -2; j <= 2; j++)
        cyl(j * 0.095, 0.674, 0.396, 0.044, 0.029, 'black').rotation.x = Math.PI / 2
      break
    case 'spa': {
      box(0, 0.064, 0, 0.936, 0.128, 0.936, 'iron', 2.12)
      box(0, 0.453, 0, 0.949, 0.72, 0.949, f, 3.5)
      for (const side of [-1, 1]) {
        for (let n = 0; n < 21; n++) {
          const at = (n - 10) * 0.0436
          box(at, 0.457, 0.473 * side, 0.042, 0.712, 0.009, f, 0.195)
          box(0.473 * side, 0.457, at, 0.009, 0.712, 0.042, f, 0.195)
        }
        box(0, 0.891, 0.449 * side, 1, 0.218, 0.102, 'ceramic', 2.9)
        box(0.449 * side, 0.891, 0, 0.102, 0.218, 0.863, 'ceramic', 2.9)
        box(0, 0.813, 0.354 * side, 0.813, 0.094, 0.152, 'mist', 1.41)
        for (const n of [-1, 0, 1]) {
          cyl(n * 0.245, 0.868, side * 0.35, 0.016, 0.02, 'steel')
          cyl(n * 0.245, 0.876, side * 0.35, 0.009, 0.01, 'iron')
        }
        for (const end of [-1, 1]) {
          cyl(side * 0.355, 0.836, end * 0.356, 0.083, 0.164, 'ceramic')
          box(0.282 * side, 0.975, 0.429 * end, 0.18, 0.049, 0.071, 'charcoal', 0.74)
        }
      }
      box(0, 0.799, 0, 0.781, 0.046, 0.781, 'water', 0.7)
      box(0, 0.918, 0, 0.806, 0.017, 0.806, k.spaWater(), 0.28)
      box(0, 0.995, -0.444, 0.164, 0.012, 0.052, 'graphite', 0.14)
      box(0, 1.002, -0.444, 0.065, 0.003, 0.039, 'screen')
      for (const sign of [-1, 1])
        for (let j = 0; j < 2; j++) cyl(sign * (0.046 + j * 0.02), 1.003, -0.444, 0.0065, 0.006, 'steel')
      break
    }
    case 'circle':
      cyl(0, 0.46, 0, 0.5, 0.84, 'stone')
      cyl(0, 0.87, 0, 0.487, 0.188, k.pebble(3))
      break
    case 'gravelBed': {
      box(0, 0.47, 0, 0.956, 0.94, 0.96, f, 0.38)
      const mat = k.pebble(1)
      box(0, 0.968, 0, 0.956, 0.064, 0.96, mat)
      for (const side of [-1, 1]) {
        box(side * 0.489, 0.5, 0, 0.022, 1, 1, 'slate', 0.12)
        box(0, 0.5, side * 0.49, 0.956, 1, 0.02, 'slate', 0.12)
      }
      break
    }
    case 'gravel': {
      const { border, stones } = gardenPath(w, d)
      const shape = (loop: typeof border) => new T.Shape(loop.map((p) => new T.Vector2(p.x, -p.z)))
      const path = k.geometry(`gravel:${w}:${d}`, () => new T.ShapeGeometry(shape(border)))
      k.add(g, path, k.pebble(1 / 42), 0, h * 0.42, 0).rotation.x = -Math.PI / 2
      for (const [n, stone] of stones.entries()) {
        const slab = k.geometry(
          `path-stone:${w}:${d}:${h}:${n}`,
          () => new T.ExtrudeGeometry(shape(stone), { depth: h * 0.58, bevelEnabled: false }),
        )
        k.add(g, slab, n % 3 === 2 ? 'concrete' : 'pavers', 0, h * 0.42, 0).rotation.x = -Math.PI / 2
      }
      break
    }
    case 'retaining': {
      const edge = retainingEdge(w, d)
      const line = new T.CatmullRomCurve3(edge.map((p) => new T.Vector3(p.x, 0, p.z)))
      const soil = k.geometry(`retained:${w}:${d}:${h}`, () => {
        const outline = line.getPoints(90).map((p) => new T.Vector2(p.x, -p.z))
        return new T.ExtrudeGeometry(new T.Shape(outline), { depth: h * 0.92, bevelEnabled: false })
      })
      k.add(g, soil, 'soil', 0, 0, 0).rotation.x = -Math.PI / 2
      blockWall(k, g, `garden:${w}:${d}:${h}`, edge, { height: h, depth: 11 })
      break
    }
    case 'terrace':
      terrace(k, g, i)
      break
    case 'stringLights': {
      // Unlit clear bulbs on a slack black cord. The item's height is how far the cord sags below a straight line
      // between its ends, and one end can be tied higher than the other.
      const climb = i.rise ?? 0
      const cord = new T.CatmullRomCurve3(
        Array.from({ length: 13 }, (_, n) => {
          const t = n / 6 - 1
          return new T.Vector3((t * w) / 2, h * t * t + (climb * (t + 1)) / 2, 0)
        }),
      )
      k.add(
        g,
        k.geometry(
          `cord:${w}:${h}:${climb}`,
          () => new T.TubeGeometry(cord, k.tabletWalk ? 16 : 30, 0.16, 5),
        ),
        'black',
        0,
        0,
        0,
      )
      const bulbs = Math.max(2, Math.round(w / 24))
      const glass = k.geometry('clear-bulb', () => new T.SphereGeometry(1, 14, 10))
      for (let n = 0; n < bulbs; n++) {
        const p = cord.getPoint((n + 0.5) / bulbs)
        k.cylinder(g, p.x, p.y - 1.05, 0, 0.62, 1.9, 'black')
        k.add(g, glass, k.clearBulb(), p.x, p.y - 3.15, 0).scale.set(1.12, 1.5, 1.12)
      }
      break
    }
    case 'propane': {
      const radius = Math.min(w, d) / 2
      k.cylinder(g, 0, h * 0.42, 0, radius, h * 0.44, 'porcelain')
      const dome = k.geometry('tank-end', () => new T.SphereGeometry(1, 28, 14))
      for (const y of [0.2, 0.64])
        k.add(g, dome, 'porcelain', 0, h * y, 0).scale.set(radius, h * 0.15, radius)
      k.cylinder(g, 0, h * 0.42, 0, radius * 1.004, h * 0.27, 'blueberry')
      k.cylinder(g, 0, h * 0.045, 0, radius * 0.72, h * 0.09, 'porcelain')
      k.cylinder(g, 0, h * 0.82, 0, radius * 0.24, h * 0.12, 'brass')
      for (const side of [-1, 1])
        k.box(g, side * radius * 0.52, h * 0.88, 0, 0.35, h * 0.22, radius * 0.9, 'porcelain', 0.12)
      k.box(g, 0, h * 0.985, 0, radius * 1.05, 0.5, 0.6, 'porcelain', 0.2)
      break
    }
    case 'bench':
      for (let n = 0; n < 3; n++) box(0, 0.149 + n * 0.279, 0, 0.947, 0.267, 0.883, 'stone', 0.34)
      box(0, 0.917, 0, 1, 0.157, 1, 'concrete', 0.36)
      break
    case 'path':
      for (let t = 0; t < 6; t++) box((t + 0.5) / 6 - 0.5, 0.5, 0, 0.138, 1, 0.97, 'stone', 0.49)
      break
    case 'lamp':
      cyl(0, 0.028, 0, 0.39, 0.056, 'brass')
      cyl(0, 0.425, 0, 0.04, 0.8, 'metal')
      cyl(0, 0.849, 0, 0.36, 0.301, 'ivory', 1.32)
      break
    case 'tub':
      box(0, 0.5, 0, 1, 1, 1, 'porcelain', 2)
      box(0, 1, 0, 0.88, 0.02, 0.746, 'water', 0.76)
      break
    default:
      box(0, 0.5, 0, 1, 1, 1, f, 0.54)
  }
  return g
}
