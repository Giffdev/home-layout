import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import * as T from 'three'
import { createViewer, homeNetwork, viewerProject } from '../lan.mjs'
import { readProject } from '../src/model.ts'
import { floorHeight, itemIssues, navigation, roomBeyond } from '../src/geometry.ts'
import { garageFront } from '../src/roofs.ts'
import { shedPlan } from '../src/shedPlan.ts'
import { makeWorld } from '../src/scene.ts'
import { Kit, color } from '../src/surfaces.ts'
import { lightPlan, shellKey, wallFace } from '../src/lightPlan.ts'

const fixture = {
  name: 'hidden title',
  version: 1,
  selectedLayout: 'active',
  inventory: [
    {
      id: 'hidden-asset',
      name: 'hidden item',
      product: {
        w: 30,
        d: 14,
        h: 12,
        unit: 'in',
        basis: 'hidden configuration',
        source: 'https://example.org/hidden',
      },
      qty: 1,
      serial: 'hidden serial',
      paidCents: 120740,
      purchasedFrom: 'hidden seller',
      purchaseNote: 'hidden shipping details',
      category: 'Electronics',
      retail: {
        cents: 777700,
        seller: 'hidden shop',
        source: 'https://example.org/hidden',
        checked: '2026-12-24',
        basis: 'new',
      },
      discogs: {
        releaseId: '654321',
        artist: 'hidden artist',
        edition: '2024',
        format: 'Vinyl',
        label: 'hidden label',
      },
      currency: 'AUD',
      orderNumber: '000452',
      purchased: '10/07/2019',
    },
  ],
  rooms: [
    {
      id: 'room',
      name: 'hidden personal label',
      viewerName: 'Office',
      level: 'upper',
      floor: 'carpet',
      x: 0,
      z: 0,
      y: 64,
      w: 100,
      d: 120,
      h: 96,
      note: 'hidden note',
      readings: [{ label: 'hidden endpoints', len: 5 }],
    },
  ],
  stairs: [],
  layouts: [
    { id: 'old', name: 'hidden plan', items: [] },
    {
      id: 'active',
      name: 'hidden option',
      items: [
        {
          id: 'hidden-item',
          kind: 'chair',
          name: 'hidden name',
          room: 'room',
          w: 32,
          d: 28,
          h: 34,
          x: 25,
          z: 40,
          inventoryId: 'hidden-asset',
          note: 'hidden item note',
        },
      ],
    },
  ],
}

test('only the saved layout and display data are sent to a viewer', () => {
  const snapshot = viewerProject({ ...fixture, publicRecord: { finished: 1234, garage: 432, lot: 6543 } })
  assert.doesNotMatch(
    JSON.stringify(snapshot),
    /hidden|inventory|readings|checks|serial|evidence|paidCents|purchased|orderNumber|currency|discogs|product|category|retail|7777|1234|432|654321/,
  )
  const loaded = readProject(snapshot)
  assert.deepEqual(loaded.publicRecord, { lot: 6543 })
  assert.equal(
    viewerProject({ ...fixture, publicRecord: { finished: 1234, garage: 432 } }).publicRecord,
    undefined,
  )
  assert.equal(loaded.rooms[0].name, 'Office')
  assert.equal(loaded.layouts[0].items[0].kind, 'chair')
  assert.equal(loaded.layouts.length, 1)
  assert.deepEqual(loaded.inventory, [])
  assert.throws(() => homeNetwork('0.0.0.0'), /private IPv4/)
  assert.throws(() => homeNetwork('127.0.0.1'), /private IPv4/)
})

test('a displayed print and shelf relationship survive anonymization without private names or IDs', () => {
  const input = structuredClone(fixture)
  const shapes = input.layouts[1].items
  const image = 'data:image/jpeg;base64,/9j/2Q=='
  shapes.push({ ...shapes[0], id: 'private-picture', kind: 'wallArt', paperMm: [841, 594], artwork: image })
  shapes.push({ ...shapes[0], id: 'private-shelf', kind: 'bathShelf' })
  shapes.push({ ...shapes[0], id: 'private-scale', kind: 'bodyScale', inside: 'private-shelf' })
  const view = viewerProject(input)
  assert.doesNotMatch(JSON.stringify(view), /private-|hidden|120740|000452/)
  const [, picture, shelf, scale] = readProject(view).layouts[0].items
  assert.deepEqual(picture.paperMm, [841, 594])
  assert.equal(picture.artwork, image)
  assert.equal(scale.inside, shelf.id)
})

test('illustrated game boxes, side grilles and the loose sofa pillow need no inventory records in a guest copy', () => {
  const input = structuredClone(fixture)
  const items = input.layouts[1].items
  const image = 'data:image/jpeg;base64,/9j/2Q=='
  const path = [
    [-0.5, 0.1],
    [0.5, -0.4],
  ]
  const spine = [-12, 4, 0.2, 2.5, 11, 10, 0.01, 0.02, 0.2, 0.9, 4210752]
  for (const kind of ['chinaCabinet', 'gameShelf', 'speakerBox', 'sofa', 'spa', 'terrace', 'bookRow'])
    items.push({
      ...items[0],
      kind,
      id: kind,
      artwork: image,
      clothGrille: true,
      sidePillow: true,
      covered: true,
      path,
      spines: [spine],
      fronts: ['15:doorR'],
    })
  const guest = viewerProject(input)
  const [, cabinet, bookcase, side, sofa, spa, terrace, books] = readProject(guest).layouts[0].items
  assert.equal(cabinet.artwork, image)
  assert.equal(bookcase.artwork, image)
  assert.equal(side.artwork, undefined)
  assert.deepEqual(cabinet.spines, [spine])
  assert.deepEqual([books.artwork, books.spines], [image, [spine]])
  assert.equal(side.spines, undefined)
  assert.deepEqual(cabinet.fronts, ['15:doorR'])
  assert.equal(side.clothGrille, true)
  assert.equal(sofa.sidePillow, true)
  assert.equal(spa.covered, true)
  assert.equal(sofa.covered ?? sofa.path, undefined)
  assert.deepEqual(terrace.path, path)
  assert.doesNotMatch(JSON.stringify(guest), /hidden|inventory|gameCollection|bggId|discogs|purchaseNote/)
})

test('the hall sees cream around a single silver-knob door, but the bathroom side stays blue', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  project.layouts[1].items = []
  const bath = project.rooms[0]
  Object.assign(bath, {
    paint: 'adirondack',
    walls: [
      { side: 'E', backRoom: 'hall', openings: [{ id: 'bath-door', kind: 'door', off: 5, w: 30, h: 80 }] },
    ],
  })
  project.rooms.push({ ...bath, id: 'hall', x: 100, d: 40, walls: [], paint: 'plaster' })
  const doc = readProject(viewerProject(project))
  const world = makeWorld(doc, [], 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const hit = (x, dir, y, z) =>
    new T.Raycaster(new T.Vector3(x, 64 + y, z), new T.Vector3(dir, 0, 0), 0, 32).intersectObjects(
      world.scene.children,
      true,
    )[0].object
  for (const [x, dir, tone] of [
    [82, 1, 'adirondack'],
    [118, -1, 'plaster'],
  ]) {
    assert.ok(hit(x, dir, 90, 20).material.color.equals(color(tone)))
    const knob = hit(x, dir, 36.45, 31.4)
    assert.equal(knob.geometry.type, 'SphereGeometry')
    assert.ok(knob.material.color.equals(color('steel')))
  }
  assert.equal(
    world.scene
      .getObjectsByProperty('type', 'Group')
      .filter((o) => o.userData.pick?.id === 'bath-door' && o.parent.userData.pick?.type === 'room').length,
    1,
  )
})

test('the landing cap stops behind the theater wall beside the garage door', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const input = structuredClone(fixture)
  input.rooms = [
    {
      id: 'slab',
      name: 'Garage',
      level: 'lower',
      floor: 'concrete',
      paint: 'gypsum',
      x: 0,
      z: 0,
      w: 180,
      d: 140,
      y: -21,
      h: 116,
    },
    {
      id: 'media',
      name: 'Theater',
      level: 'lower',
      floor: 'media',
      x: 0,
      z: 140,
      w: 180,
      d: 110,
      y: 0,
      h: 96,
      walls: [
        { side: 'N', backRoom: 'slab', openings: [{ id: 'door', kind: 'door', off: 60, w: 30, h: 80 }] },
      ],
    },
  ]
  input.stairs = [
    {
      id: 'steps',
      low: 'slab',
      high: 'media',
      name: 'Landing',
      up: 'E',
      x: 25,
      z: 102,
      w: 38,
      run: 32,
      count: 3,
      landing: 36,
      turn: 'right',
      guard: 'left',
      door: 'door',
    },
  ]
  input.layouts[1].items = []
  const doc = readProject(viewerProject(input))
  const world = makeWorld(doc, [], 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const hit = (z, dz) =>
    new T.Raycaster(new T.Vector3(95.25, 34, z), new T.Vector3(0, 0, dz), 0, 22).intersectObjects(
      world.scene.children,
      true,
    )[0].object.material.color
  assert.ok(hit(154, -1).equals(color('night')))
  assert.ok(hit(99, 1).equals(color('trim')))
})

test('a public walk shows siding outside the theater, preserves the dark interior and leaves the window clear', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  const room = project.rooms[0]
  Object.assign(room, {
    level: 'lower',
    floor: 'media',
    ceilingRise: 16,
    walls: [
      {
        side: 'S',
        siding: true,
        openings: [{ id: 'rear', kind: 'window', off: 35, w: 30, h: 48, sill: 30 }],
      },
    ],
  })
  const doc = readProject(viewerProject(project))
  for (const touch of [false, true]) {
    const world = makeWorld(doc, [], 'all', true, undefined, undefined, undefined, touch)
    t.after(() => world.dispose())
    world.scene.updateMatrixWorld(true)
    const ray = new T.Raycaster()
    const hit = (x, y, z, dy, dz) => {
      ray.set(new T.Vector3(room.x + x, room.y + y, room.z + z), new T.Vector3(0, dy, dz))
      return ray.intersectObjects(world.scene.children, true).find((h) => h.object.parent.visible)
    }
    assert.ok(hit(15, 49, 142, 0, -1).object.material.color.equals(color('siding')))
    assert.ok(hit(15, 49, 105, 0, 1).object.material.color.equals(color('night')))
    assert.ok(hit(56, 49, 142, 0, -1).object.material.color.equals(color('glass')))
    assert.equal(hit(50, 66, 30, 1, 0).point.y, room.y + 84)
    assert.equal(hit(50, 66, 90, 1, 0).point.y, room.y + 92)
  }
})

test('outside viewing is opt-in, read-only, refreshed from disk and revocable without losing LAN access', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'home-layout-'))
  const path = join(dir, 'test.json')
  const doc = structuredClone(fixture)
  const room = doc.rooms[0]
  room.viewerName = 'Grass </script> & fence'
  room.floor = 'grass'
  room.level = 'yard'
  room.lawnSlope = { rise: 30, run: 66, note: 'hidden measurements' }
  await writeFile(path, JSON.stringify(doc))
  let local = false,
    enabled = false
  const server = createViewer(
    path,
    '<html><body></body></html>',
    () => local,
    () => enabled,
  )
  t.after(async () => {
    server.close()
    await rm(path)
    await rm(dir, { recursive: true })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = `http://127.0.0.1:${server.address().port}`
  const get = () => fetch(origin)
  assert.equal((await get()).status, 403)
  enabled = true
  const response = await get()
  assert.equal(response.status, 200)
  assert.match(response.headers.get('cache-control'), /no-store/)
  const page = await response.text()
  assert.match(page, /home-layout-viewer/)
  assert.doesNotMatch(page, /inventory|hidden|purchaseNote|home-layout-local|Grass <\/script>/)
  const snapshot = JSON.parse(
    page.match(/<script id="saved-walkthrough" type="application\/json">(.*?)<\/script>/s)[1],
  )
  assert.deepEqual(snapshot, JSON.parse(JSON.stringify(viewerProject(doc))))
  assert.deepEqual(readProject(snapshot).rooms[0].lawnSlope, { rise: 30, run: 66 })
  for (const path of ['/project', '/sharing', '/sharing/public', '/view', '/walkthrough.html']) {
    assert.equal((await fetch(origin + path)).status, 404)
    assert.equal((await fetch(origin + path, { method: 'PUT' })).status, 404)
  }
  room.viewerName = 'Updated label'
  await writeFile(path, JSON.stringify(doc))
  assert.match(await (await get()).text(), /Updated label/)
  enabled = false
  assert.equal((await get()).status, 403)
  local = true
  assert.equal((await get()).status, 200)
})

test('touch walk keeps the sliding patio door and hinged door moving after batching', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  project.rooms[0].walls = [
    { side: 'S', openings: [{ id: 'slide', kind: 'slider', off: 10, w: 80, h: 80, slideRight: true }] },
    { side: 'N', openings: [{ id: 'entry', kind: 'door', off: 35, w: 30, h: 78, acoustic: true }] },
  ]
  const doc = readProject(viewerProject(project))
  const world = makeWorld(doc, doc.layouts[0].items, 'all', true, undefined, undefined, undefined, true)
  t.after(() => world.dispose())
  const leaf = (id) => {
    let found
    world.scene.traverse((obj) => {
      if (obj.isGroup && obj.parent?.userData.pick?.id === id && !found) found = obj
    })
    assert.ok(found)
    return found
  }
  const slide = leaf('slide'),
    entry = leaf('entry')
  const closedSlide = slide.matrixWorld.clone(),
    closedEntry = entry.matrixWorld.clone()
  const move = (z) => world.cut(new T.Vector3(), new T.Vector3(60, 125, z))
  move(115)
  assert.equal(slide.matrixWorld.elements[12] - closedSlide.elements[12], -40)
  assert(entry.matrixWorld.equals(closedEntry))
  move(6)
  assert(slide.matrixWorld.equals(closedSlide))
  assert(!entry.matrixWorld.equals(closedEntry))
})

test('a gate opens through the fence in either direction of travel, with no fixed boards across its path', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  Object.assign(project.rooms[0], {
    level: 'yard',
    floor: 'mulch',
    y: 0,
    lawnSlope: { rise: 18, run: 70 },
    walls: [
      { side: 'N', style: 'fence', h: 60, openings: [{ id: 'gate', kind: 'door', off: 40, w: 42, h: 60 }] },
    ],
  })
  project.rooms.push({
    id: 'approach',
    name: 'Drive',
    x: 0,
    y: 0,
    z: -100,
    w: 100,
    d: 100,
    h: 80,
    level: 'front',
    floor: 'grass',
    streetDrop: 15,
  })
  const doc = readProject(viewerProject(project))
  const move = navigation(doc, [])
  assert.equal(move({ x: 18, z: 0 }, 0), undefined)
  assert.equal(move({ x: 61, z: 0 }, 0).y, 0)
  assert.equal(floorHeight(doc.rooms[0], 50), 0)
  assert.equal(floorHeight(doc.rooms[0], 120), 18)
  for (const touch of [false, true]) {
    const world = makeWorld(doc, [], 'all', true, undefined, undefined, undefined, touch)
    t.after(() => world.dispose())
    const crosses = (z, x = 61) => {
      world.cut(new T.Vector3(), new T.Vector3(61, 61, z))
      world.scene.updateMatrixWorld(true)
      const ray = new T.Raycaster(new T.Vector3(x, 28, -8), new T.Vector3(0, 0, 1), 0, 16)
      return ray.intersectObjects(world.scene.children, true).length > 0
    }
    assert.ok(crosses(-90))
    assert.ok(crosses(-10, 18))
    assert.equal(crosses(-10), false)
    assert.equal(crosses(22), false)
    assert.ok(crosses(90))
  }
})

test('the split stair has a capped divider with an open view between flights, not a full-height guard', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  project.rooms = [
    {
      id: 'entry',
      name: 'Entry',
      level: 'main',
      floor: 'walnut',
      x: 0,
      z: 0,
      y: 0,
      w: 80,
      d: 76,
      h: 108,
      ceilingRise: 8,
      ceiling: 'plaster',
    },
    { id: 'top', name: 'Top', level: 'upper', floor: 'carpet', x: -124, z: 0, y: 63, w: 60, d: 36, h: 96 },
    { id: 'low', name: 'Low', level: 'lower', floor: 'media', x: -124, z: 42, y: -42, w: 100, d: 34, h: 96 },
  ]
  project.stairs = [
    {
      id: 'up',
      low: 'entry',
      high: 'top',
      up: 'W',
      x: -64,
      z: 0,
      w: 36,
      run: 64,
      count: 9,
      rail: 3,
      finish: 'carpet',
      enclosed: true,
      splitWith: 'down',
    },
    {
      id: 'down',
      low: 'low',
      high: 'entry',
      up: 'E',
      x: -40,
      z: 42,
      w: 34,
      run: 40,
      count: 6,
      rail: 3,
      finish: 'carpet',
      guard: 'right',
      inset: 16,
    },
  ]
  project.layouts[1].items = []
  const doc = readProject(viewerProject(project))
  const world = makeWorld(doc, [], 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const hit = (origin, dir, stop) =>
    new T.Raycaster(new T.Vector3(...origin), new T.Vector3(...dir), 0, stop)
      .intersectObjects(world.scene.children, true)
      .find((h) => h.object.parent.visible)
  assert.equal(hit([-12, 67, 26], [0, 0, 1], 30), undefined)
  assert.ok(hit([-12, 25, 26], [0, 0, 1], 30))
  const cap = hit([-12, 80, 39], [0, -1, 0], 60)
  assert.ok(cap.point.y > 44 && cap.point.y < 48 && cap.object.material.color.equals(color('trim')))
  const grip = hit([-32, 80, 2], [0, -1, 0], 22)
  assert.ok(grip.object.material.color.equals(color('trim')))
  for (const x of [-63, -32, -1]) assert.equal(hit([x, 93, 17], [0, 1, 0], 70).point.y, 159)
  for (const height of [110, 132, 156])
    assert.ok(Math.abs(hit([-55, height, 18], [1, 0, 0], 60).point.x) < 0.001)
  const main = hit([9, 85, 18], [0, 1, 0], 40)
  assert.ok(main.object.material.color.equals(color('plaster')))
  assert.ok(Math.abs(main.point.y - (100 + (8 * 18) / 76)) < 0.001)
  const treads = [
    [-32, 100, 18],
    [-12, 60, 59],
  ].map((from) => hit(from, [0, -1, 0], 110).object.material)
  assert.equal(treads[0], treads[1], 'Both flights use one carpet')
})

test('the edge above a stairwell stays level below a tilted ceiling, and the lower flight ends in a capped half wall', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  const main = { level: 'main', floor: 'walnut', y: 0, ceilingRise: 18, ceiling: 'plaster' }
  project.rooms = [
    {
      ...main,
      id: 'entry',
      name: 'Entry',
      x: 0,
      z: 0,
      w: 80,
      d: 90,
      h: 116,
      walls: [
        {
          side: 'W',
          to: 80,
          openings: [{ id: 'gap', name: 'Stairs', kind: 'open', off: 0, w: 80, h: 93 }],
        },
      ],
    },
    { id: 'top', name: 'Top', level: 'upper', floor: 'carpet', x: -124, z: 0, y: 63, w: 60, d: 36, h: 96 },
    {
      id: 'low',
      name: 'Low',
      level: 'lower',
      floor: 'media',
      x: -124,
      z: 42,
      y: -42,
      w: 100,
      d: 48,
      h: 96,
      walls: [{ side: 'N' }],
    },
  ]
  const flight = { w: 34, rail: 3, finish: 'carpet' }
  project.stairs = [
    {
      ...flight,
      id: 'up',
      low: 'entry',
      high: 'top',
      up: 'W',
      x: -64,
      z: 0,
      run: 64,
      count: 9,
      enclosed: true,
      splitWith: 'down',
    },
    {
      ...flight,
      id: 'down',
      low: 'low',
      high: 'entry',
      up: 'E',
      x: -40,
      z: 42,
      run: 40,
      count: 6,
      guard: 'right',
      inset: 16,
      footWall: { reach: 6, w: 6, h: 52 },
    },
  ]
  project.layouts[1].items = [
    { id: 'sky', name: 'Skylight', kind: 'skylight', room: 'entry', x: 50, z: 40, w: 20, d: 24, h: 1, y: 98 },
  ]
  const doc = readProject(viewerProject(project))
  const world = makeWorld(doc, doc.layouts[0].items, 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const hit = (origin, dir, stop) =>
    new T.Raycaster(new T.Vector3(...origin), new T.Vector3(...dir), 0, stop)
      .intersectObjects(world.scene.children, true)
      .find((h) => h.object.parent.visible)
  // Looking out from the stairs, the wall starts at the same height on both sides.
  for (const z of [3, 31]) {
    assert.equal(hit([-30, 92.5, z], [1, 0, 0], 60), undefined)
    assert.ok(Math.abs(hit([-30, 93.5, z], [1, 0, 0], 60).point.x) < 0.5)
  }
  for (const z of [44, 74]) assert.ok(Math.abs(hit([-6, 60, z], [0, 1, 0], 50).point.y - 93) < 0.001)
  const cap = hit([-40, 50, 79], [0, -1, 0], 60)
  assert.ok(Math.abs(cap.point.y - 10) < 0.001 && cap.object.material.color.equals(color('pewter')))
  assert.ok(hit([-60, -20, 79], [1, 0, 0], 20).object.material.color.equals(color('night')))
  // The lower room's wall runs on beside the flight in one plane, one paint and one light.
  for (const x of [-60, -26, -22, -8]) {
    const { point, object } = hit([x, 10, 60], [0, 0, -1], 30)
    assert.ok(Math.abs(point.z - 42 - wallFace) < 0.01, `${x}: ${point.z}`)
    assert.ok(object.material.color.equals(color('night')))
  }
  assert.deepEqual(
    lightPlan(doc)
      .panels.filter((p) => p.n[2] === 1 && p.o[1] === -42)
      .map((p) => [p.o[0], p.o[0] + p.u[0]]),
    [[-124, 0]],
  )
  const walk = navigation(doc, [])
  assert.equal(walk({ x: -42, z: 79 }, -42), undefined)
  assert.ok(walk({ x: -62, z: 79 }, -42))
  // Nothing covers or frames the skylight: the first thing above it is the pane at the top of the well.
  const rim = hit([50, 60, 40], [0, 1, 0], 30)
  assert.equal(rim, undefined)
  assert.ok(hit([50, 60, 40], [0, 1, 0], 90).object.material instanceof T.MeshBasicMaterial)
  assert.ok(hit([35, 60, 40], [0, 1, 0], 50))
})

const twoRooms = () => {
  const project = structuredClone(fixture)
  const room = { level: 'upper', floor: 'walnut', y: 0, h: 96, z: 0, d: 120, w: 100 }
  project.rooms = [
    {
      ...room,
      id: 'near',
      name: 'Near',
      x: 0,
      posts: [
        { x: 40, z: 50, w: 4.5, d: 30 },
        { x: 70, z: 50, w: 4.5, d: 30, h: 34 },
      ],
    },
    {
      ...room,
      id: 'far',
      name: 'Far',
      x: 100,
      walls: [{ side: 'W', openings: [{ id: 'way', name: 'Way', kind: 'door', off: 10, w: 30, h: 80 }] }],
    },
  ]
  project.layouts[1].items = [
    { id: 'seat', name: 'Seat', kind: 'chair', room: 'far', x: 60, z: 80, w: 30, d: 30, h: 34 },
  ]
  return project
}

test('a wall end reaches the ceiling, a half wall stops at its height, and neither can be walked through', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = twoRooms()
  const doc = readProject(viewerProject(project))
  // Stored light has to fit the guest copy as well as the private file.
  assert.equal(shellKey(doc), shellKey(readProject(project)))
  const walk = navigation(doc, [])
  for (const x of [42, 72]) assert.equal(walk({ x, z: 65 }, 0), undefined)
  assert.ok(walk({ x: 57, z: 65 }, 0))
  const world = makeWorld(doc, [], 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const blocked = (y, x) =>
    new T.Raycaster(new T.Vector3(x - 8, y, 65), new T.Vector3(1, 0, 0), 0, 12).intersectObjects(
      world.scene.children,
      true,
    ).length > 0
  assert.ok(blocked(95, 42) && blocked(33, 72))
  assert.ok(!blocked(40, 72))
})

test('a recess with a stepped back wall keeps its shape, depth and stored light in a guest copy', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = twoRooms()
  const [near, far] = project.rooms
  near.soffits = [
    { x: 0, z: 0, w: 18, d: 100, h: 80 },
    { x: 0, z: 0, w: 6, d: 100, h: 57 },
  ]
  far.walls[0].thick = 4.5
  far.walls.push({
    side: 'N',
    openings: [{ id: 'pane', name: 'Pane', kind: 'window', off: 20, w: 40, h: 40, sill: 40, roller: 0.43 }],
  })
  const doc = readProject(viewerProject(project))
  assert.equal(doc.rooms[1].walls[1].openings[0].roller, 0.43)
  assert.equal(shellKey(doc), shellKey(readProject(project)))
  for (const change of [(r) => (r.soffits[1].h = 56), (_, r) => (r.walls[0].thick = 5)]) {
    const moved = structuredClone(doc)
    change(...moved.rooms)
    assert.notEqual(shellKey(moved), shellKey(doc))
  }
  const world = makeWorld(doc, [], 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const { panels } = lightPlan(doc)
  // Each step of the wall is drawn where its stored light was traced.
  for (const [y, x] of [
    [90, 18],
    [70, 6],
    [30, 0],
  ]) {
    const [face] = new T.Raycaster(new T.Vector3(35, y, 60), new T.Vector3(-1, 0, 0), 0, 50).intersectObjects(
      world.scene.children,
      true,
    )
    if (x) assert.ok(Math.abs(face.point.x - x - wallFace) < 0.01, `${face.point.x} at ${y}`)
    if (x)
      assert.ok(
        panels.some(
          ({ o, v, n }) => n[0] === 1 && Math.abs(o[0] - x) < 0.01 && o[1] <= y && o[1] + v[1] >= y,
        ),
      )
    else assert.ok(!face || face.point.x < 1)
  }
  assert.equal(panels.filter(({ n, o }) => n[1] === -1 && (o[1] === 80 || o[1] === 57)).length, 2)
})

test('a recess built into a wall keeps its depth, ledge and stored light in a guest copy', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  project.rooms[0].y = 0
  project.rooms[0].walls = [
    {
      side: 'E',
      openings: [{ id: 'nook', name: 'Nook', kind: 'niche', off: 30, w: 60, sill: 31, h: 65, recess: 13.5 }],
    },
  ]
  const doc = readProject(viewerProject(project))
  const world = makeWorld(doc, [], 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const { panels } = lightPlan(doc)
  for (const [y, z, x] of [
    [60, 60, 113.5],
    [20, 60, 100],
    [60, 15, 100],
  ]) {
    const [face] = new T.Raycaster(new T.Vector3(50, y, z), new T.Vector3(1, 0, 0), 0, 90).intersectObjects(
      world.scene.children,
      true,
    )
    assert.ok(Math.abs(face.point.x - x + wallFace) < 0.01, `${face.point.x} at ${y}, ${z}`)
    assert.ok(
      panels.some(
        ({ o, u, v, n }) =>
          n[0] === -1 &&
          Math.abs(o[0] - x) < 0.01 &&
          o[1] <= y &&
          o[1] + v[1] >= y &&
          Math.min(o[2], o[2] + u[2]) <= z &&
          Math.max(o[2], o[2] + u[2]) >= z,
      ),
      `no stored light at ${y}, ${z}`,
    )
  }
  const [chair] = doc.layouts[0].items
  const books = { ...chair, kind: 'bookRow', x: 106.5, y: 31, z: 60, w: 40, d: 11, h: 20, r: 90 }
  assert.deepEqual(itemIssues(books, doc.rooms[0], [books]), [])
  assert.match(itemIssues({ ...books, y: 10 }, doc.rooms[0], [])[0], /Beyond the room/)
})

test('a door with something hung behind it stops short of it and closes once the viewer is inside', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  project.rooms[0].y = 0
  project.rooms[0].walls = [
    {
      side: 'E',
      openings: [
        { id: 'bath', name: 'Bath', kind: 'door', off: 60, w: 30, h: 80, hingeEnd: true, swing: 74 },
      ],
    },
  ]
  const world = makeWorld(readProject(viewerProject(project)), [], 'all', true)
  t.after(() => world.dispose())
  let leaf
  world.scene.traverse((o) => {
    if (o.isGroup && o.parent?.userData.pick?.id === 'bath') leaf ??= o
  })
  const turned = (x) => {
    world.cut(new T.Vector3(), new T.Vector3(x, 61, 75))
    return Math.round(Math.abs(T.MathUtils.radToDeg(leaf.rotation.y)))
  }
  assert.equal(turned(125), 74)
  assert.equal(turned(100), 74)
  assert.ok(turned(133) > 60)
  assert.equal(turned(67), 0)
})

test('a landing wider than its steps can be walked to its rails, and keeps its shape in a guest copy', () => {
  const project = structuredClone(fixture)
  const [house] = project.rooms
  Object.assign(house, { y: 0, level: 'main', walls: [] })
  house.walls = [
    {
      side: 'N',
      openings: [
        { id: 'front', name: 'Front', kind: 'door', off: 10, w: 36, h: 80, single: true, raw: true },
      ],
    },
    { side: 'E', inset: 6, open: true },
  ]
  house.soffits = [
    { x: 0, z: 0, w: 60, d: 20, h: 70, front: true },
    { x: 60, z: 60, w: 30, d: 20, h: 80, boxed: true },
  ]
  project.rooms.push({
    id: 'walk',
    name: 'Walk',
    level: 'front',
    floor: 'aggregate',
    x: 0,
    z: -200,
    y: -63,
    w: 90,
    d: 200,
    h: 100,
  })
  project.stairs = [
    {
      id: 'steps',
      name: 'Steps',
      low: 'walk',
      high: 'room',
      door: 'front',
      up: 'S',
      x: 0,
      z: 0,
      w: 40,
      run: 90,
      landing: 56,
      drop: 5,
      count: 10,
      rail: 3,
      guard: 'both',
      guardFrom: 12,
      porch: { left: 12, right: 30, from: 2, step: 11 },
    },
  ]
  const doc = readProject(viewerProject(project))
  const [steps] = doc.stairs
  assert.deepEqual([doc.rooms[0].walls[1].open, doc.rooms[0].soffits[0].front], [true, true])
  const [front] = doc.rooms[0].walls[0].openings
  assert.deepEqual(
    [front.single, front.raw, doc.rooms[0].soffits[1].boxed, steps.guardFrom],
    [true, true, true, 12],
  )
  assert.deepEqual(
    [steps.x, steps.z, steps.drop, steps.porch],
    [14, -146, 5, { left: 12, right: 30, from: 2, step: 11 }],
  )
  const move = navigation(doc, [])
  assert.equal(move({ x: 34, z: -30 }, 0).y, -5, 'a step down from the door')
  assert.equal(move({ x: 70, z: -30 }, -5).y, -5, 'the wide side of the landing')
  assert.equal(move({ x: 81, z: -30 }, -5), undefined, 'the rail along its side')
  assert.equal(move({ x: 70, z: -42 }, -5), undefined, 'the rail along its front')
  assert.equal(
    move({ x: 34, z: -50 }, -5).y,
    -5,
    'the strip at the head of the steps, level with the landing',
  )
  assert.ok(Math.abs(move({ x: 34, z: -101 }, -34).y + 34) < 0.1)
})

test('instruments on one stand hang together, and guests see their tops', () => {
  const project = structuredClone(fixture)
  const items = project.layouts[1].items
  const image = 'data:image/jpeg;base64,/9j/2Q=='
  const [seat] = items
  items.length = 0
  const at = (id, kind, x, rest) =>
    items.push({ ...seat, id, kind, x, z: 60, w: 15, d: 5, h: 40, y: 7, r: 0, ...rest })
  at('stand', 'guitarStand', 50, { w: 14, d: 14, h: 33, y: 0 })
  at('one', 'acoustic', 50, { z: 65, inside: 'stand', artwork: image })
  at('two', 'banjo', 53, { z: 67, inside: 'stand' })
  at('loose', 'electric', 58, { z: 66, y: 0 })
  const doc = readProject(viewerProject(project))
  const [stand, one, two, loose] = doc.layouts[0].items
  const issues = (i) => itemIssues(i, doc.rooms[0], doc.layouts[0].items)
  assert.equal(one.artwork, image)
  assert.equal(two.inside, stand.id)
  assert.deepEqual(
    issues(one).filter((s) => !s.includes('electric')),
    [],
  )
  assert.equal(issues(loose).length, 3)
})

test('a flush flight ends in a riser at the landing, one tread short of its riser count', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  project.rooms = [
    { id: 'entry', name: 'Entry', level: 'main', floor: 'walnut', x: 0, z: 0, y: 0, w: 80, d: 76, h: 108 },
    { id: 'top', name: 'Top', level: 'upper', floor: 'carpet', x: -130, z: 0, y: 63, w: 60, d: 36, h: 96 },
  ]
  project.stairs = [
    {
      id: 'up',
      low: 'entry',
      high: 'top',
      up: 'W',
      x: -70,
      z: 0,
      w: 36,
      run: 70,
      count: 8,
      flush: true,
      finish: 'carpet',
    },
  ]
  project.layouts[1].items = []
  const doc = readProject(viewerProject(project))
  const world = makeWorld(doc, [], 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const tread = (x) =>
    new T.Raycaster(new T.Vector3(x, 62, 18), new T.Vector3(0, -1, 0), 0, 64).intersectObjects(
      world.scene.children,
      true,
    )[0].point.y
  for (let n = 1; n <= 7; n++)
    assert.ok(Math.abs(tread(-10 * n + 5) - n * 7.875) < 0.3, `tread ${n}: ${tread(-10 * n + 5)}`)
})

test('the main floor turns a sided corner down to the patio where it stands out past the rooms below', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  const rear = [{ side: 'S', siding: true, openings: [] }]
  const room = { floor: 'carpet', z: 0, walls: rear }
  project.rooms = [
    { ...room, id: 'den', name: 'Den', level: 'lower', x: -120, y: -42, w: 100, d: 100, h: 96 },
    { ...room, id: 'eat', name: 'Eat', level: 'main', x: 0, y: 0, w: 100, d: 130, h: 96 },
    { ...room, id: 'bed', name: 'Bed', level: 'upper', x: -120, y: 63, w: 100, d: 120, h: 96 },
  ]
  project.layouts[1].items = []
  const doc = readProject(viewerProject(project))
  const world = makeWorld(doc, [], 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const wall = (from, dir) =>
    new T.Raycaster(new T.Vector3(...from), new T.Vector3(...dir), 0, 60).intersectObjects(
      world.scene.children,
      true,
    )[0]
  const siding = color('siding')
  for (const y of [-37, 4, 50]) {
    const side = wall([-15, y, 116], [1, 0, 0])
    assert.ok(side.point.x > -1.2 && side.point.x < 0 && side.object.material.color.equals(siding))
    const back = wall([-10, y, 125], [0, 0, -1])
    assert.ok(back.point.z > 100 && back.point.z < 101.2 && back.object.material.color.equals(siding))
  }
})

test('an upper floor ends in a wall of its own over a lower roof that runs on past its back corner', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  const rear = [{ side: 'S', siding: true, openings: [] }]
  const room = { floor: 'carpet', z: 0, walls: rear }
  // Upstairs the front reaches out over the front door, and the back stops short of that line.
  const street = [{ side: 'N', street: true, openings: [] }]
  const entry = [
    {
      side: 'N',
      street: true,
      openings: [{ id: 'front', name: 'Front', kind: 'door', off: 20, w: 36, h: 80 }],
    },
  ]
  project.rooms = [
    { ...room, id: 'den', name: 'Den', level: 'lower', x: -180, y: -42, w: 174, z: 120, d: 100, h: 96 },
    { ...room, id: 'hall', name: 'Hall', level: 'main', x: 0, y: 0, w: 76, d: 116, h: 96, walls: entry },
    { ...room, id: 'eat', name: 'Eat', level: 'main', x: 0, y: 0, w: 200, z: 120, d: 124, h: 96 },
    {
      ...room,
      id: 'study',
      name: 'Study',
      level: 'upper',
      x: -180,
      y: 63,
      w: 174,
      z: -40,
      d: 100,
      h: 92,
      walls: street,
    },
    { ...room, id: 'bed', name: 'Bed', level: 'upper', x: -180, y: 63, w: 156, z: 64, d: 180, h: 92 },
    {
      ...room,
      id: 'drive',
      name: 'Drive',
      level: 'front',
      floor: 'concrete',
      x: -180,
      y: -42,
      w: 160,
      z: -200,
      d: 160,
      h: 96,
      walls: [],
    },
  ]
  project.stairs = [
    { id: 'up', low: 'hall', high: 'bed', up: 'W', x: -70, z: 70, w: 36, run: 70, count: 8, enclosed: true },
  ]
  project.layouts[1].items = []
  const doc = readProject(viewerProject(project))
  const world = makeWorld(doc, [], 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const look = (from, dir, far = 60) =>
    new T.Raycaster(new T.Vector3(...from), new T.Vector3(...dir), 0, far).intersectObjects(
      world.scene.children,
      true,
    )[0]
  const paint = (hit) => hit?.object.material.color
  // The inside of the bedroom ends at -24, and its wall stands 5.5 in further out.
  const side = look([10, 145, 236], [-1, 0, 0])
  assert.ok(Math.abs(side.point.x + 18.5) < 2, `side wall at ${side.point.x}`)
  const back = look([-40, 130, 290], [0, 0, -1])
  assert.ok(back.point.z > 243.9 && back.point.z < 245.2 && paint(back).equals(color('siding')))
  // Shingles of the lower roof lie past that corner on both sides of its line, behind the wall.
  for (const x of [-22, -12, 40]) assert.ok(look([x, 140, 262], [0, -1, 0]).point.y > 80, `no roof at ${x}`)
  assert.ok(!(look([-34, 140, 262], [0, -1, 0])?.point.y > 60), 'roof across the bedroom window')
  // From the floor below to the gutter there is siding all the way, with no white band and no inside face.
  for (let y = 58; y < 142; y += 4) {
    const hit = look([-60, y, 290], [0, 0, -1])
    assert.ok(paint(hit).equals(color('siding')), `at ${y}`)
  }
})

test('a bay under a lower roof keeps its full height inside, and its roof is only seen from outside', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  const door = { id: 'doors', name: 'Doors', kind: 'garage', off: 20, w: 160, h: 80 }
  const walls = [
    { side: 'N', street: true, h: 94, openings: [door] },
    { side: 'E', h: 94, to: 50, openings: [] },
    { side: 'W', h: 94, to: 50, openings: [] },
    { side: 'E', from: 50, openings: [] },
    { side: 'W', from: 50, openings: [] },
  ]
  project.rooms = [
    {
      id: 'garage',
      name: 'Garage',
      level: 'lower',
      floor: 'concrete',
      paint: 'gypsum',
      x: 0,
      z: 0,
      y: -60,
      w: 200,
      d: 240,
      h: 140,
      soffits: [{ x: 0, z: 0, w: 200, d: 50, h: 94, front: true, raised: true }],
      walls,
    },
    {
      id: 'drive',
      name: 'Drive',
      level: 'front',
      floor: 'concrete',
      x: 0,
      z: -200,
      y: -60,
      w: 200,
      d: 200,
      h: 96,
    },
  ]
  project.layouts[1].items = []
  const doc = readProject(viewerProject(project))
  const world = makeWorld(doc, [], 'all', true, undefined, undefined, undefined, false, true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  // The first shadow is drawn with everything in place.
  world.scene.traverse((o) => {
    if (o.isDirectionalLight) o.shadow.needsUpdate = false
  })
  const from = (here, at, dir) => {
    world.cut(new T.Vector3(), new T.Vector3(...at), here)
    return new T.Raycaster(new T.Vector3(...at), new T.Vector3(...dir))
      .intersectObjects(world.scene.children, true)
      .find((hit) => hit.object.visible)
  }
  // Inside: straight ahead to the front wall, and straight up to the ceiling right beside it.
  assert.ok(Math.abs(from('garage', [100, 60, 200], [0, 0, -1]).point.z - 0.25) < 0.1)
  assert.ok(Math.abs(from('garage', [100, 0, 10], [0, 1, 0]).point.y - 80) < 0.1)
  // Outside: a roof lower than that ceiling.
  const roof = from('drive', [100, 300, 10], [0, -1, 0]).point.y
  assert.ok(roof > 34 && roof < 80, `roof at ${roof}`)
})

test('a room is only drawn once the door to it starts to open', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const doc = readProject(viewerProject(twoRooms()))
  const world = makeWorld(
    doc,
    doc.layouts[0].items,
    'all',
    true,
    undefined,
    undefined,
    undefined,
    false,
    true,
  )
  t.after(() => world.dispose())
  world.scene.traverse((o) => {
    if (o instanceof T.DirectionalLight) o.shadow.needsUpdate = false
  })
  const chair = () => {
    let shown = false
    world.scene.traverseVisible((o) => {
      if (o instanceof T.Mesh && o.userData.room === 'far') shown = true
    })
    return shown
  }
  const ahead = new T.Vector3(1, 0, 0)
  world.cut(ahead, new T.Vector3(10, 61, 110), 'near')
  assert.equal(chair(), false)
  world.cut(ahead, new T.Vector3(80, 61, 25), 'near')
  assert.equal(chair(), true)
})

test('the home viewer opens without input, never serves editor data, and reloads saved changes', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'home-layout-'))
  const path = join(dir, 'test.json')
  const doc = structuredClone(fixture)
  await writeFile(path, JSON.stringify(doc))
  let onSubnet = true
  const server = createViewer(
    path,
    '<html><body>Viewer</body></html>',
    (ip) => onSubnet && ip === '127.0.0.1',
  )
  t.after(async () => {
    server.close()
    await rm(path)
    await rm(dir, { recursive: true })
  })

  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = `http://127.0.0.1:${server.address().port}`
  const getView = () => fetch(`${origin}/view`, { method: 'POST', headers: { origin } })
  const html = await (await fetch(origin)).text()
  assert.match(html, /home-layout-viewer/)
  assert.doesNotMatch(html, /home-layout-local|hidden/)
  assert.equal((await fetch(`${origin}/project`)).status, 404)
  assert.equal((await fetch(`${origin}/project`, { method: 'PUT' })).status, 404)
  assert.equal((await fetch(`${origin}/sharing`)).status, 404)
  assert.equal(
    (await fetch(`${origin}/view`, { method: 'POST', headers: { origin: 'https://example.com' } })).status,
    403,
  )
  const response = await getView()
  assert.equal(response.status, 200)
  assert.match(response.headers.get('cache-control'), /no-store/)
  assert.deepEqual(await response.json(), JSON.parse(JSON.stringify(viewerProject(doc))))
  doc.layouts[1].items[0].x = 39
  await writeFile(path, JSON.stringify(doc))
  assert.equal((await (await getView()).json()).layouts[0].items[0].x, 39)
  onSubnet = false
  assert.equal((await fetch(origin)).status, 403)
  assert.equal((await getView()).status, 403)
})

test('a dug-out circle leaves an opening in the lawn, and guests get the ground, fences and trees as drawn', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  const flat = (height) => ({ x: 0, z: 0, step: 60, cols: 3, heights: Array(9).fill(height) })
  Object.assign(project.rooms[0], {
    level: 'yard',
    floor: 'grass',
    ground: {
      note: 'hidden survey remark',
      base: flat(3),
      beds: [],
      levels: [
        {
          edge: [
            [30, 40],
            [70, 40],
            [70, 90],
            [30, 90],
          ],
          field: flat(-9),
          floor: 'mulch',
        },
      ],
      walls: [],
    },
    walls: [
      {
        side: 'E',
        style: 'fence',
        fence: {
          wood: 'brown',
          posts: [
            [0, 12, 70],
            [120, 2, 90],
          ],
        },
      },
    ],
  })
  const item = { room: 'room', w: 20, d: 20, x: 20, z: 20, note: 'hidden source' }
  project.layouts[1].items = [
    { ...item, id: 'cedar', name: 'hidden tree', kind: 'tree', h: 300, species: 'redCedar', finish: 'pine' },
    { ...item, id: 'cord', name: 'hidden cord', kind: 'stringLights', h: 20, w: 90, rise: -14, x: 50 },
  ]
  const sent = viewerProject(project)
  assert.equal(JSON.stringify(sent).includes('hidden'), false)
  const doc = readProject(sent)
  assert.deepEqual(doc.rooms[0].ground.levels[0].edge[2], [70, 90])
  // A planted bed stays planted.
  const planted = structuredClone(project)
  planted.rooms[0].ground.levels[0].plants = 400
  assert.equal(viewerProject(planted).rooms[0].ground.levels[0].plants, 400)
  assert.deepEqual(doc.rooms[0].walls[0].fence.posts, project.rooms[0].walls[0].fence.posts)
  assert.equal(doc.layouts[0].items[0].species, 'redCedar')
  assert.equal(doc.layouts[0].items[1].rise, -14)
  assert.equal(floorHeight(doc.rooms[0], 60, 50), 64 - 9)

  const world = makeWorld(doc, doc.layouts[0].items, 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const top = (x, z) => {
    const ray = new T.Raycaster(new T.Vector3(x, 100, z), new T.Vector3(0, -1, 0), 0, 60)
    ray.camera = new T.PerspectiveCamera()
    const ground = ray.intersectObjects(world.scene.children, true).filter((h) => h.object.receiveShadow)
    return Math.max(...ground.map((h) => h.point.y))
  }
  // The cord comes down to its far end by as much as its item says.
  const cord = []
  world.scene.traverse((o) => {
    if (o.userData.pick?.id !== doc.layouts[0].items[1].id) return
    o.traverse((m) => {
      const at = m.isMesh && m.geometry.attributes.position
      for (let n = 0; at && n < at.count; n++)
        cord.push(new T.Vector3().fromBufferAttribute(at, n).applyMatrix4(m.matrixWorld))
    })
  })
  const end = (x) => Math.max(...cord.filter((p) => Math.abs(p.x - x) < 2).map((p) => p.y))
  assert.ok(Math.abs(end(5) - end(95) - 14) < 1.5)
  // The lawn's own height beside the circle, and only the lower floor inside it.
  assert.ok(Math.abs(top(80, 60) - 67) < 0.6)
  assert.ok(Math.abs(top(50, 60) - 55) < 0.6)
  // The side of the trunk that faces you is the side you see.
  const look = new T.Raycaster(new T.Vector3(-60, 107, 20), new T.Vector3(1, 0, 0), 0, 200)
  look.camera = new T.PerspectiveCamera()
  assert.ok(look.intersectObjects(world.scene.children, true)[0].point.x < 15)
  // The boards follow the slanted line, not the edge of the room.
  for (const [z, x] of [
    [20, 90],
    [100, 96],
  ]) {
    const ray = new T.Raycaster(new T.Vector3(72, 104, z), new T.Vector3(1, 0, 0), 0, 40)
    ray.camera = new T.PerspectiveCamera()
    const [hit] = ray.intersectObjects(world.scene.children, true)
    assert.ok(Math.abs(hit.point.x - x) < 3)
  }
})

test('one carpet runs through a doorway, and tile stops at a thin edge under its closed door', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  for (const floor of ['carpet', 'plankTile']) {
    const project = structuredClone(fixture)
    project.layouts[1].items = []
    const near = project.rooms[0]
    const door = { id: 'way', kind: 'door', off: 5, w: 30, h: 80 }
    Object.assign(near, { floor, walls: [{ side: 'E', thick: 4.5, openings: [door] }] })
    project.rooms.push({ ...near, id: 'hall', x: 104.5, floor: 'carpet', walls: [] })
    const doc = readProject(viewerProject(project))
    // The strip in the doorway is lit by the room past its door.
    assert.equal(roomBeyond(doc, doc.rooms[0], doc.rooms[0].walls[0].openings[0]), doc.rooms[1])
    const world = makeWorld(doc, [], 'all', true)
    t.after(() => world.dispose())
    world.scene.updateMatrixWorld(true)
    const under = (x) =>
      new T.Raycaster(new T.Vector3(x, 66, 20), new T.Vector3(0, -1, 0), 0, 6).intersectObjects(
        world.scene.children,
        true,
      )
    const beyond = under(130)[0].object.material
    assert.equal(under(102.5)[0].object.material, beyond)
    assert.equal(under(60)[0].object.material === beyond, floor === 'carpet')
    // Shared corners would leave a floor out of the stored light, with no shadows under the furniture.
    for (const x of [60, 102.5, 130]) assert.equal(under(x)[0].object.geometry.index, null)
    const strips = [99, 100, 100.1, 101, 103, 104].flatMap(under)
    assert.equal(
      strips.some((h) => h.object.material.color.equals(color('steel')) && h.point.y > 64.1),
      floor !== 'carpet',
    )
  }
})

test('a garden spotlight keeps its aim in a guest copy', () => {
  const project = structuredClone(fixture)
  project.layouts[1].items = [
    {
      id: 'lamp',
      name: 'hidden lamp',
      kind: 'gardenSpot',
      room: 'room',
      x: 20,
      z: 20,
      w: 3,
      d: 5,
      h: 8,
      aim: -30,
    },
  ]
  assert.equal(readProject(viewerProject(project)).layouts[0].items[0].aim, -30)
})

test('boards along a planting bed meet at every corner', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  const line = [
    [15, 20, 14],
    [20, 80, 14],
    [50, 100, 14],
    [90, 98, 14],
  ]
  Object.assign(project.rooms[0], {
    level: 'yard',
    floor: 'grass',
    ground: {
      base: { x: 0, z: 0, step: 60, cols: 3, heights: Array(9).fill(0) },
      beds: [],
      levels: [],
      walls: [{ line, depth: 3, foot: 2, block: 'timber' }],
    },
  })
  project.layouts[1].items = []
  const world = makeWorld(readProject(viewerProject(project)), [], 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  for (let n = 1; n < line.length; n++)
    for (let s = 0.01; s < 1; s += 0.01) {
      const [x, z] = [0, 1].map((k) => line[n - 1][k] + (line[n][k] - line[n - 1][k]) * s)
      const [hit] = new T.Raycaster(new T.Vector3(x, 64 + 40, z), new T.Vector3(0, -1, 0)).intersectObjects(
        world.scene.children,
        true,
      )
      assert.ok(Math.abs(hit.point.y - 78) < 0.3, `open at ${x}, ${z}`)
    }
})

// One item at the middle of an empty room, seen in its own inches.
const show = (t, item) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  Object.assign(project.rooms[0], { x: -200, z: -200, y: 0, w: 400, d: 400, level: 'main' })
  project.layouts[1].items = [{ id: 'one', name: 'hidden', room: 'room', x: 200, z: 200, ...item }]
  const doc = readProject(viewerProject(project))
  const world = makeWorld(doc, doc.layouts[0].items, 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const object = world.objects.get(doc.layouts[0].items[0].id)
  const hits = (from, way) =>
    new T.Raycaster(new T.Vector3(...from), new T.Vector3(...way)).intersectObject(object, true)
  return { object, hits, hit: (from, way) => hits(from, way)[0] }
}

test('boards on both sides of the garage roofs mirror each other', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const k = new Kit()
  garageFront(k, new T.Group(), {
    south: -120,
    north: 120,
    front: 0,
    gable: 60,
    upper: 90,
    porch: 90,
    ground: -100,
    top: 150,
    lid: 40,
    door: { from: 125, to: 165, head: 82 },
  })
  for (const key of ['fascia:big', 'fascia:low']) {
    const { position } = k.meshes.get(key).attributes
    const corners = Array.from({ length: position.count }, (_, n) => [position.getX(n), position.getY(n)])
    for (const [x, y] of corners)
      assert.ok(
        corners.some(([a, b]) => Math.hypot(a + x, b - y) < 0.01),
        `${key}: nothing opposite ${x}, ${y}`,
      )
  }
})

test('mirror glass fills its frame, and cabinet fronts reach the counter over them', (t) => {
  for (const [item, counter] of [
    [{ kind: 'vanity', w: 48, d: 22, h: 90 }, 34.8],
    [{ kind: 'washstand', w: 25, d: 19, h: 90 }, 32.6],
  ]) {
    const { object, hit } = show(t, item)
    const glass = new T.Box3().setFromObject(object.getObjectByName('reflecting'))
    const middle = glass.getCenter(new T.Vector3())
    // The first thing in front of the wall to either side of the glass is its frame.
    const rim = [-1, 1].map((side) => {
      for (let x = 0; x < item.w; x += 0.05) {
        const at = hit([middle.x + side * x, middle.y, 40], [0, 0, -1])
        if (at?.object.name !== 'reflecting') return x
      }
    })
    assert.ok(Math.abs(rim[0] - rim[1]) < 0.11, `${item.kind}: glass off center, ${rim}`)
    assert.ok(rim[0] <= (glass.max.x - glass.min.x) / 2 + 0.06, `${item.kind}: open beside the glass`)
    for (let y = counter - 8; y < counter + 1; y += 0.25)
      assert.ok(hit([6, y, 40], [0, 0, -1]).point.z > item.d / 2 - 3.2, `${item.kind}: open at ${y}`)
  }
})

test('the shed loft is one floor from wall to wall, open only over its stairs', (t) => {
  const { at, size, ridge, loft, west, seam, tall, back, stairs } = shedPlan
  const { hit } = show(t, { kind: 'shed', ...size, h: ridge })
  for (let x = west + 6; x < seam - 6; x += 1.5)
    for (let z = tall + 20; z < back - 20; z += 1.5) {
      if (x > stairs.well.x - 4 && z > stairs.well.z - 4) continue
      const { point } = hit([x - at.x, loft + 6, z - at.z], [0, -1, 0])
      assert.ok(point.y > loft - 0.4, `open at ${x}, ${z}`)
    }
})

test('a ceiling speaker lies almost flush behind its grille and gives no light', (t) => {
  const { object } = show(t, { kind: 'ceiling', w: 8.1875, d: 8.1875, h: 0.1875, y: 95.8125 })
  const { min, max } = new T.Box3().setFromObject(object, true)
  assert.ok(max.y <= 96.001 && min.y > 95.75)
  object.traverse((o) => {
    assert.ok(!o.isLight)
    if (o.isMesh) assert.ok(o.material.emissive.equals(new T.Color(0)) || !o.material.emissiveIntensity)
  })
})

test('solid shapes show their outside, not the inside of their far walls', (t) => {
  for (const item of [
    { kind: 'nestAlarm', w: 5.3125, d: 5.3125, h: 1.5, y: 60 },
    { kind: 'soji', w: 28, d: 27, h: 41 },
    { kind: 'stool', w: 19, d: 21.6875, h: 36, finish: 'charcoal' },
    { kind: 'satellite', w: 5.125, d: 7.125, h: 7.25, finish: 'black' },
    { kind: 'wineRack', w: 13.1875, d: 12.625, h: 16.5 },
    { kind: 'toilet', w: 18, d: 29, h: 28 },
    { kind: 'keyboard', w: 50.5, d: 11.4375, h: 25.5 },
    { kind: 'fiberBox', w: 5.25, d: 1.25, h: 10.125, y: 40 },
    { kind: 'table', w: 73, d: 40, h: 29.5, finish: 'teak' },
  ]) {
    const { object, hits } = show(t, item)
    // Rays also meet a surface from behind here, where it would not be drawn.
    object.traverse((o) => {
      if (o.isMesh && o.material.side === T.FrontSide) o.material.side = T.DoubleSide
    })
    const middle = (item.y ?? 0) + item.h / 2
    let seen = 0
    for (const [dx, dy, dz] of [
      [0, -0.4, 1],
      [0.9, 0.3, 0.4],
      [-0.9, 0.3, 0.4],
      [0, 0.2, -1],
    ])
      for (let a = -0.4437; a < 0.5; a += 0.0731)
        for (let b = -0.4519; b < 0.5; b += 0.0737) {
          const way = new T.Vector3(-dx, -dy, -dz).normalize()
          const across = new T.Vector3(way.z, 0, -way.x).normalize()
          const from = new T.Vector3(0, middle + b * item.h, 0)
            .addScaledVector(across, a * Math.max(item.w, item.d))
            .addScaledVector(way, -90)
          const found = hits(from.toArray(), way.toArray()).filter((h) => !h.object.material.transparent)
          if (!found.length) continue
          seen++
          // Cloth has a face on either side, in the same place.
          const near = found.filter((h) => h.distance < found[0].distance + 0.001)
          const out = near.map((h) => h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(way))
          assert.ok(Math.min(...out) < 0.02, `${item.kind}: seen from inside at ${found[0].point.toArray()}`)
        }
    assert.ok(seen > 60, `${item.kind}: ${seen}`)
  }
})

test('a tank with a lever has it on its flank, and bottles stay inside the footprint of their rack', (t) => {
  // Upstairs tanks have a button on top instead.
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  Object.assign(project.rooms[0], { x: -200, z: -200, y: 0, w: 400, d: 400, level: 'lower' })
  const at = { name: 'hidden', room: 'room', x: 200, z: 200 }
  project.layouts[1].items = [{ ...at, id: 'one', kind: 'toilet', w: 18, d: 29, h: 28 }]
  const doc = readProject(viewerProject(project))
  const world = makeWorld(doc, doc.layouts[0].items, 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const steel = new T.Box3()
  world.objects.get(doc.layouts[0].items[0].id).traverse((o) => {
    if (o.isMesh && o.material.color.equals(color('steel'))) steel.expandByObject(o, true)
  })
  // Seen from the front, the tank reaches from -9 to 9.
  assert.ok(steel.min.x < -7.5 && steel.max.x < -4 && steel.min.y > 20, JSON.stringify(steel))

  const rack = { kind: 'wineRack', w: 13.1875, d: 12.625, h: 16.5 }
  const { min, max } = new T.Box3()
  // Its shade lies on the counter around it.
  show(t, rack).object.traverse((o) => {
    if (!o.isMesh || o.material instanceof T.MeshBasicMaterial) return
    const part = new T.Box3().setFromObject(o, true)
    min.min(part.min)
    max.max(part.max)
  })
  assert.ok(min.x > -6.8 && max.x < 6.8 && min.z > -6.4 && max.z < 6.4, JSON.stringify({ min, max }))
  assert.ok(min.y > -0.01 && Math.abs(max.y - rack.h) < 0.05)
})

test('a digital piano has 52 white and 36 black keys between the ends of its case', (t) => {
  const { hit } = show(t, { kind: 'keyboard', w: 50.5, d: 11.4375, h: 25.5 })
  // Across the back of the keys the black ones stand up. Along the front the white ones show a gap at every joint.
  const runs = (z, tall) => {
    let count = 0,
      last = false
    for (let x = -24.4; x < 24.4; x += 0.02) {
      const y = hit([x, 40, z], [0, -1, 0])?.point.y ?? 0
      const on = tall(y)
      if (on && !last) count++
      last = on
    }
    return count
  }
  assert.equal(
    runs(1.5, (y) => y > 25.1),
    36,
  )
  assert.equal(
    runs(4.5, (y) => y > 24.8),
    52,
  )
})

test('a return grille that reaches the floor has no baseboard running through it', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  Object.assign(project.rooms[0], { x: 0, z: 0, y: 0, w: 200, d: 200, walls: [{ side: 'W', openings: [] }] })
  project.layouts[1].items = [
    {
      id: 'one',
      name: 'hidden',
      room: 'room',
      kind: 'vent',
      x: 0.5,
      z: 80,
      w: 18,
      d: 1,
      h: 26,
      y: 0.75,
      r: 270,
    },
  ]
  const doc = readProject(viewerProject(project))
  const world = makeWorld(doc, doc.layouts[0].items, 'all', true)
  t.after(() => world.dispose())
  world.scene.updateMatrixWorld(true)
  const trim = color('trim')
  const board = (z) =>
    new T.Raycaster(new T.Vector3(30, 4, z), new T.Vector3(-1, 0, 0))
      .intersectObjects(world.scene.children, true)
      .some((h) => h.object.material.color?.equals(trim))
  assert.ok(board(69) && board(91))
  for (let z = 72; z < 89; z++) assert.ok(!board(z), `baseboard at ${z}`)
})

test('a parked car is as long, wide and tall as its entry says', (t) => {
  const item = { kind: 'sedan', w: 72.375, d: 192.6875, h: 56.875 }
  const { object, hit } = show(t, item)
  const { min, max } = new T.Box3()
  // Its shade lies on the floor around it.
  object.traverse((o) => {
    if (!o.isMesh || o.material instanceof T.MeshBasicMaterial) return
    const part = new T.Box3().setFromObject(o, true)
    min.min(part.min)
    max.max(part.max)
  })
  assert.ok(Math.abs(max.z - min.z - item.d) < 1, `long ${max.z - min.z}`)
  assert.ok(Math.abs(max.y - item.h) < 1 && Math.abs(min.y) < 0.5, `tall ${min.y} to ${max.y}`)
  // Widest below the windows, with the mirrors reaching out past that.
  const wide = Math.max(
    ...Array.from({ length: 29 }, (_, n) => hit([80, 28, n * 5 - 70], [-1, 0, 0]).point.x * 2),
  )
  assert.ok(Math.abs(wide - item.w) < 1, `wide ${wide}`)
  assert.ok(max.x - min.x > item.w + 6)
})

test('the teak chair and table fill their entries, and the arms pass under the apron', (t) => {
  const part = new T.Box3()
  const built = ({ w, d, h, ...item }) => {
    const { object, hit } = show(t, { finish: 'teak', w, d, h, ...item })
    const whole = new T.Box3()
    object.traverse((o) => {
      if (o.isMesh && !(o.material instanceof T.MeshBasicMaterial)) whole.union(part.setFromObject(o, true))
    })
    const { x, y, z } = whole.getSize(new T.Vector3())
    // The cap of the umbrella hole stands a little above the top.
    assert.ok(Math.abs(x - w) < 0.1 && Math.abs(y - h) < 0.3 && Math.abs(z - d) < 0.1, `${x}, ${y}, ${z}`)
    return hit
  }
  const chair = built({ kind: 'seat', w: 25, d: 25, h: 38 }),
    table = built({ kind: 'table', w: 73, d: 40, h: 29.5 })
  const arm = chair([11.4, 60, 5], [0, -1, 0]).point.y
  assert.ok(Math.abs(arm - 25.5) < 0.05, `arm ${arm}`)
  // Up from below, across the apron on the long side: nothing hangs lower than 26 in between the legs.
  const under = Array.from({ length: 40 }, (_, n) => table([10, 1, 10 + n / 4], [0, 1, 0])?.point.y ?? 99)
  assert.ok(Math.abs(Math.min(...under) - 26) < 0.05, `apron ${Math.min(...under)}`)
  assert.ok(table([35, 60, 18], [0, -1, 0]).point.y > 29.4 && table([35, -1, 18], [0, 1, 0]).point.y < 0.1)
})

test('each flowering plant keeps its form in a guest copy, and fills about the size it was entered with', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const plants = {
    azalea: [42, 40, 40],
    bleedingHeart: [30, 30, 28],
    bugloss: [22, 22, 24],
    butterflyBush: [60, 60, 66],
    columbine: [16, 16, 25],
    coralBells: [16, 16, 17],
    delphinium: [26, 26, 56],
    gerbera: [13, 13, 13],
    hedge: [18, 18, 17],
    petunia: [70, 8, 10],
    rhododendron: [46, 62, 48],
    rose: [90, 30, 52],
    salvia: [28, 26, 22],
  }
  const forms = new Set()
  for (const [species, [w, d, h]] of Object.entries(plants)) {
    const project = structuredClone(fixture)
    const item = { id: 'plant', name: 'hidden', kind: 'flowers', species, finish: 'rose', room: 'room' }
    project.layouts[1].items = [{ ...item, x: 100, z: 100, w, d, h }]
    const doc = readProject(viewerProject(project))
    const world = makeWorld(doc, doc.layouts[0].items, 'all', true)
    t.after(() => world.dispose())
    world.scene.updateMatrixWorld(true)
    const whole = new T.Box3(),
      part = new T.Box3()
    let points = 0
    world.scene.traverse((o) => {
      if (o.userData.pick?.id !== doc.layouts[0].items[0].id) return
      o.traverse((mesh) => {
        if (!mesh.isMesh || mesh.material instanceof T.MeshBasicMaterial) return
        whole.union(part.setFromObject(mesh, true))
        points += mesh.geometry.attributes.position.count * (mesh.count ?? 1)
      })
    })
    const { x, y, z } = whole.getSize(new T.Vector3())
    assert.ok(y > h * 0.75 && y < h * 1.35 + 9, `${species} is ${y} high`)
    assert.ok(x > w * 0.7 && x < w * 1.45 + 6 && z > d * 0.6 && z < d * 1.7 + 8, `${species} is ${x} by ${z}`)
    forms.add(points)
  }
  assert.equal(forms.size, Object.keys(plants).length)
})

test('no grass stands on a slab or leans over its edge', (t) => {
  t.mock.method(Kit.prototype, 'texture', () => new T.Texture())
  const project = structuredClone(fixture)
  Object.assign(project.rooms[0], {
    level: 'front',
    floor: 'grass',
    ground: {
      base: { x: 0, z: 0, step: 60, cols: 3, heights: Array(9).fill(0) },
      beds: [],
      levels: [
        {
          floor: 'aggregate',
          edge: [
            [30, 40],
            [70, 40],
            [70, 90],
            [30, 90],
          ],
          field: { x: 0, z: 0, step: 60, cols: 3, heights: Array(9).fill(0.5) },
        },
      ],
      walls: [],
    },
  })
  project.layouts[1].items = []
  const world = makeWorld(readProject(viewerProject(project)), [], 'all', true)
  t.after(() => world.dispose())
  const grass = []
  world.scene.traverse((o) => o.isInstancedMesh && grass.push(o))
  const matrix = new T.Matrix4(),
    tip = new T.Vector3()
  let blades = 0
  for (const mesh of grass)
    for (let n = 0; n < mesh.count; n++) {
      mesh.getMatrixAt(n, matrix)
      const { position } = mesh.geometry.attributes
      for (let v = 0; v < position.count; v++) {
        const { x, z } = tip.fromBufferAttribute(position, v).applyMatrix4(matrix)
        assert.ok(x < 30 || x > 70 || z < 40 || z > 90, `grass at ${x}, ${z}`)
        blades++
      }
    }
  assert.ok(blades > 100)
})
