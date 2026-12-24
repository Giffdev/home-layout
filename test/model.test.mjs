import test from 'node:test'
import assert from 'node:assert/strict'
import { homeArea, roomArea } from '../src/area.ts'
import { previewGames } from '../src/boardGames.ts'
import {
  alignStairs,
  applyReading,
  confidence,
  feet,
  fork,
  laserLength,
  parseLength,
  priceCents,
  readProject,
  setRoomDimension,
} from '../src/model.ts'
import {
  ceilingHeight,
  flightBox,
  floorHeight,
  gaps,
  inside,
  itemIssues,
  navigation,
  openingOutline,
  roomFrame,
  roomIssues,
  roomOutline,
  stairHeight,
  stairPath,
  bayHeight,
  stairUnderside,
  storageBay,
  sliderParts,
  walkStart,
  wallFaces,
  wallPoint,
} from '../src/geometry.ts'

const fixture = () =>
  readProject({
    version: 1,
    name: 'Survey',
    rooms: [
      {
        id: 'bottom',
        name: 'Lower',
        floor: 'wood',
        level: 'lower',
        x: 0,
        z: 0,
        y: -42,
        w: 180,
        d: 140,
        h: 96,
        walls: [{ side: 'N', openings: [{ id: 'door', name: 'Door', kind: 'door', w: 30, h: 80, off: 60 }] }],
      },
      { id: 'top', name: 'Landing', floor: 'wood', level: 'main', x: 235, z: 0, y: 0, w: 80, d: 140, h: 96 },
    ],
    stairs: [
      {
        id: 'flight',
        name: 'Flight',
        low: 'bottom',
        high: 'top',
        up: 'E',
        x: 180,
        z: 20,
        w: 32,
        run: 55,
        count: 6,
      },
    ],
    layouts: [
      {
        id: 'base',
        name: 'Original',
        items: [
          { id: 'a', name: 'Seat', room: 'bottom', kind: 'chair', x: 50, z: 66, w: 34, d: 26, h: 29 },
          { id: 'b', name: 'Table', room: 'bottom', kind: 'table', x: 92, z: 66, w: 30, d: 26, h: 29 },
          { id: 'rug', name: 'Rug', room: 'bottom', kind: 'rug', x: 82, z: 69, w: 110, d: 81, h: 0.25 },
        ],
      },
    ],
    inventory: [{ id: 'one', name: 'Seat', qty: 1, serial: '00123' }],
  })

test('receipt amounts retain exact cents, distinguish missing from zero and reject malformed grouping', () => {
  assert.equal(priceCents(' 1,207.40 '), 120740)
  assert.equal(priceCents('51.6'), 5160)
  assert.equal(priceCents('0'), 0)
  assert.equal(priceCents('  '), undefined)
  for (const bad of ['1,27.00', '2.312', '-1', '1e3', '1 USD', '9999999999999999'])
    assert.throws(() => priceCents(bad))
})

test('imperial input preserves fractions across save and display', () => {
  for (const n of [-42.5, 0, 0.0625, 9.5, 29, 109.9375, 115.8125, 301.5])
    assert.equal(parseLength(feet(n)), n)
  assert.equal(parseLength(`9' 7 13/16"`), 115.8125)
  assert.equal(parseLength('2′5″'), 29)
  for (const bad of ['', `8.8'`, '6/0', 'x42', '3 3', '-']) assert.equal(parseLength(bad), null)
})

test('an independent reading cannot certify a changed or out-of-tolerance opening', () => {
  const p = fixture()
  p.checks['door.w'] = { value: 30, independent: 30.25 }
  assert.equal(confidence(p, 'door.w', 30, 0.25), 'Checked')
  assert.equal(confidence(p, 'door.w', 29, 0.25), 'Estimated')
  p.checks['door.w'].independent = 30.3125
  assert.equal(confidence(p, 'door.w', 30, 0.25), 'Recheck')
})

test('front-referenced readings include the braced D5 body once, never when measured from an edge', () => {
  const p = fixture(),
    r = p.rooms[0]
  const shot = { label: 'Span', len: 125.5, reference: 'front' }
  r.readings.push(shot)
  applyReading(p, r, 0, 'd')
  assert.equal(r.d, 130)
  const restored = readProject(JSON.parse(JSON.stringify(p)))
  applyReading(restored, restored.rooms[0], 0, 'd')
  assert.equal(restored.rooms[0].d, 130)
  assert.equal(restored.rooms[0].readings[0].len, 125.5)
  for (const reference of ['rear', 'edge']) assert.equal(laserLength({ ...shot, reference }), 125.5)
  shot.reference = 'unknown'
  assert.equal(laserLength(shot), null)
  assert.throws(() => applyReading(p, r, 0, 'd'), /reference/)
  assert.equal(r.d, 130)
})

test('a door-linked flight stays centered, tops out at the landing and follows an offset edit', () => {
  const p = fixture(),
    [lo, hi] = p.rooms,
    s = p.stairs[0]
  const wall = lo.walls.pop()
  hi.walls.push(wall)
  hi.x = 40
  hi.z = 100
  hi.w = 140
  s.door = 'door'
  s.run = 25
  s.landing = 33
  s.w = 34
  alignStairs(p)
  assert.deepEqual(flightBox(s), { x: 98, z: 42, w: 34, d: 58 })
  assert.equal(stairHeight(s, { x: 115, z: 42 }, lo.y, hi.y), lo.y)
  assert.equal(stairHeight(s, { x: 115, z: 68 }, lo.y, hi.y), hi.y)
  wall.openings[0].off += 11
  alignStairs(p)
  assert.equal(s.x + s.w / 2, 126)
  const walk = navigation(p, [])
  assert.equal(walk({ x: 126, z: 99 }, hi.y).y, hi.y)
  assert.equal(walk({ x: 126, z: 102 }, hi.y).room.id, hi.id)
  assert.match(itemIssues({ ...p.layouts[0].items[0], x: 126, z: 54 }, lo, [], p.stairs)[0], /Blocks/)
})

test('front steps span the concrete path even when the door is off-center', () => {
  const p = fixture(),
    [walk, entry] = p.rooms,
    flight = p.stairs[0]
  const wall = walk.walls.pop()
  entry.walls.push(wall)
  Object.assign(entry, { x: 0, z: 140 })
  Object.assign(walk, { x: 2, w: 65, level: 'front', floor: 'concrete' })
  Object.assign(wall.openings[0], { off: 9, w: 36 })
  Object.assign(flight, { door: 'door', matchPath: true, landing: 30 })
  alignStairs(p)
  assert.deepEqual(flightBox(flight), { x: 2, z: 55, w: 65, d: 85 })
  setRoomDimension(p, walk, 'w', 69)
  const reopened = readProject(p)
  assert.equal(reopened.stairs[0].w, 69)
  assert.equal(reopened.rooms[1].walls[0].openings[0].w, 36)
  assert.equal(navigation(reopened, [])({ x: 60, z: 125 }, entry.y)?.y, entry.y)
})

test('a lawn stops at the walk, and the path and its cutout stay flush after resizing', () => {
  const p = fixture(),
    [path, lawn] = p.rooms
  Object.assign(path, { x: 0, z: 40, w: 35, d: 60, level: 'front', floor: 'concrete', walls: [] })
  Object.assign(lawn, {
    x: 0,
    z: 0,
    w: 170,
    d: 100,
    level: 'front',
    floor: 'grass',
    notch: { corner: 'SW', w: 35, d: 60 },
  })
  assert.equal(inside(lawn, { x: 25, z: 49 }), false)
  assert.equal(inside(lawn, { x: 25, z: 35 }), true)
  assert.deepEqual(roomIssues(lawn, p), [])
  setRoomDimension(p, path, 'w', 44)
  setRoomDimension(p, path, 'd', 71)
  assert.ok(roomOutline(lawn).some((pt) => pt.x === 44 && pt.z === 29))
  assert.equal(path.z + path.d, lawn.z + lawn.d)
  assert.deepEqual(roomIssues(path, p), [])
  path.w += 1
  assert.match(roomIssues(lawn, p)[0], /overlaps/)
})

test('stacked floors may share their footprint but not usable room height', () => {
  const p = fixture(),
    [lo, hi] = p.rooms
  Object.assign(hi, { x: 40, z: 0, d: 35, y: lo.y + lo.h - 12 })
  lo.ceilingRise = 20
  assert.deepEqual(roomIssues(hi, p), [])
  hi.z = 95
  assert.match(roomIssues(hi, p)[0], /overlaps/)
})

test('floors may only share the corners cut out of either one', () => {
  const doc = fixture()
  const [a, b] = doc.rooms
  b.level = a.level
  Object.assign(a, { x: 0, z: 0, y: 0, w: 100, d: 100, notch: { corner: 'SE', w: 40, d: 50 } })
  Object.assign(b, { x: 60, z: 30, y: 0, w: 80, d: 80, notch: { corner: 'NW', w: 40, d: 20 } })
  const overlaps = () => roomIssues(a, doc).filter((issue) => issue.startsWith('Floor overlaps'))
  assert.deepEqual(overlaps(), [])
  b.notch.d = 15
  assert.equal(overlaps().length, 1)
})

test('a doorway through a wall drawn at its real depth can be walked, but the wall beside it cannot', () => {
  const doc = fixture()
  const [a, b] = doc.rooms
  doc.stairs = []
  Object.assign(a, { x: 0, z: 0, y: 0, level: 'main', w: 100, d: 100 })
  Object.assign(b, { x: 0, z: 104.5, y: 0, w: 100, d: 100 })
  const door = { ...a.walls[0].openings[0], off: 30, w: 30 }
  a.walls = [{ ...a.walls[0], side: 'S', thick: 4.5, openings: [door] }]
  const walk = navigation(doc, [])
  const cross = (x) => [90, 97, 101, 103, 107, 115].map((z) => walk({ x, z }, 0)?.room.id)
  assert.deepEqual(cross(45), [a.id, a.id, a.id, a.id, b.id, b.id])
  assert.equal(cross(80)[2], undefined)
})

test('garage stairs rise along the wall, turn on a level platform and lead through the doorway', () => {
  const p = fixture(),
    [lo, hi] = p.rooms,
    s = p.stairs[0]
  hi.walls.push(lo.walls.pop())
  Object.assign(hi, { x: 0, z: 140, w: 180 })
  Object.assign(s, { run: 32, w: 38, landing: 36, turn: 'right', door: 'door', guard: 'left' })
  alignStairs(p)
  assert.deepEqual(stairPath(s), [
    { x: 25, z: 121 },
    { x: 75, z: 121 },
    { x: 75, z: 140 },
  ])
  const walk = navigation(p, [])
  for (const sign of [1, -1]) {
    const points = []
    for (let x = 20; x <= 75; x++) points.push({ x, z: 121 })
    for (let z = 122; z <= 146; z++) points.push({ x: 75, z })
    if (sign < 0) points.reverse()
    let y = sign > 0 ? lo.y : hi.y
    for (const pt of points) {
      const hit = walk(pt, y)
      assert.ok(hit)
      assert.ok((hit.y - y) * sign >= 0)
      if (pt.x >= 57) assert.equal(hit.y, hi.y)
      y = hit.y
    }
    assert.equal(y, sign > 0 ? hi.y : lo.y)
  }
  assert.equal(walk({ x: 75, z: 103 }, hi.y), undefined)
  assert.equal(walk({ x: 75, z: 100 }, lo.y), undefined)
  assert.equal(walk({ x: 95, z: 121 }, lo.y), undefined)
  assert.equal(walk({ x: 75, z: 88 }, lo.y)?.room.id, lo.id)
  assert.equal(walk({ x: 92, z: 121 }, hi.y), undefined)
  s.run = 27
  hi.walls[0].openings[0].off += 10
  alignStairs(p)
  assert.deepEqual(stairPath(s).at(-1), { x: 85, z: 140 })
})

test('an inset fireplace remains solid and a slider opens only on its clear side', () => {
  const p = fixture(),
    [room] = p.rooms
  const door = room.walls[0].openings[0]
  door.kind = 'slider'
  let walk = navigation(p, [])
  assert.ok(walk({ x: 67, z: 1 }, room.y))
  assert.equal(walk({ x: 82, z: 1 }, room.y), undefined)
  door.kind = 'fireplace'
  walk = navigation(p, [])
  assert.equal(walk({ x: 67, z: 1 }, room.y), undefined)
  assert.ok(walk({ x: 67, z: 8 }, room.y))
  room.notch = { corner: 'SE', w: 55, d: 50 }
  assert.equal(inside(room, { x: 140, z: 129 }), false)
  assert.equal(inside(room, { x: 16, z: 129 }), true)
})

test('a right-sliding rear leaf moves its handle to the fixed side and opens on the aisle side', () => {
  const p = fixture(),
    r = p.rooms[0],
    wall = r.walls[0],
    o = wall.openings[0]
  wall.side = 'S'
  Object.assign(o, { kind: 'slider', slideRight: true, off: 47, w: 84 })
  const { handle, travel } = sliderParts(wall, o)
  const nav = navigation(p, [])
  assert.ok(handle > 100 && handle + travel < 90)
  // The pull is part of the frame at the very edge, so stand just inside it.
  assert.equal(nav(wallPoint(r, wall, handle - 6), r.y)?.room.id, r.id)
  assert.equal(nav(wallPoint(r, wall, handle + travel - 6), r.y), undefined)
  assert.equal(nav(wallPoint(r, wall, o.off + o.w + 2), r.y), undefined)
})

test('chair seats fit below a table, but a leg, chair back or raised seat still collides', () => {
  const p = fixture(),
    r = p.rooms[0],
    [chair, table] = p.layouts[0].items
  Object.assign(table, { x: 80, z: 80, w: 38, d: 63, h: 30 })
  Object.assign(chair, { kind: 'seat', x: 58, z: 66, w: 18, d: 20, h: 37, r: 270 })
  assert.deepEqual(itemIssues(chair, r, [chair, table]), [])
  assert.deepEqual(itemIssues(table, r, [chair, table]), [])
  for (const change of [{ z: 55 }, { x: 69 }, { y: 10 }]) {
    assert.match(itemIssues({ ...chair, ...change }, r, [table])[0], /Overlaps/)
  }
  // The legs of the teak table stand at its corners, so a chair can be anywhere between them.
  Object.assign(table, { finish: 'teak', w: 73, d: 40, h: 29.5 })
  Object.assign(chair, { x: 63, z: 57, w: 25, d: 25, h: 38, r: 0 })
  assert.deepEqual(itemIssues(chair, r, [chair, table]), [])
  assert.match(itemIssues({ ...chair, x: 57 }, r, [table])[0], /Overlaps/)
})

test('an overhanging peninsula only admits the lower part of the stool within its real seating recess', () => {
  const p = fixture(),
    [dining, kitchen] = p.rooms,
    [stool, island] = p.layouts[0].items
  Object.assign(kitchen, { x: dining.w, z: 0, level: dining.level, y: dining.y })
  Object.assign(island, { room: kitchen.id, kind: 'island', x: 16, z: 75, w: 60, d: 32, h: 36, r: 270 })
  Object.assign(stool, {
    under: island.id,
    kind: 'stool',
    x: dining.w - 4,
    z: 75,
    w: 17,
    d: 18,
    h: 35,
    r: 270,
  })
  const check = () => itemIssues(stool, dining, [stool, island], [], p.rooms)
  assert.deepEqual(check(), [])
  stool.x += 3
  assert.match(check()[0], /Beyond/)
  stool.x -= 3
  island.z += 40
  assert.match(check()[0], /Beyond/)
})

test('a common wall stays straight when either room is resized, including from a rear-reference reading', () => {
  const p = fixture(),
    [left, right] = p.rooms
  right.level = left.level
  right.x = 100
  right.z = left.d
  left.rightLine = right.rightLine = 'Shared'
  setRoomDimension(p, left, 'w', 180.5)
  assert.equal(right.w, 80.5)
  right.readings.push({ label: 'Wall', len: 85.375, reference: 'rear' })
  applyReading(p, right, 0, 'w')
  assert.equal(left.w, 185.375)
  setRoomDimension(p, right, 'x', 102)
  assert.equal(left.x + left.w, right.x + right.w)
  assert.throws(() => setRoomDimension(p, left, 'w', 90), /adjoining/)
  assert.equal(left.w, 187.375)
})

test('both closet types occupy the partition rather than consuming office floor space', () => {
  const p = fixture(),
    [r] = p.rooms,
    wall = r.walls[0],
    opening = wall.openings[0]
  for (const [side, kind, edge, back] of [
    ['E', 'closet', 180, 202],
    ['W', 'curtained', 0, -22],
  ]) {
    wall.side = side
    Object.assign(opening, { kind, w: 41, off: 0, recess: 22 })
    assert.deepEqual(
      openingOutline(r, wall, opening).map((v) => v.x),
      [edge, back, back, edge],
    )
    assert.equal(roomFrame(r).w, r.w + 22)
    assert.equal(inside(r, { x: back, z: 20 }), false)
    const walk = navigation(p, [])
    assert.ok(walk(wallPoint(r, wall, 20, 8), r.y))
    assert.equal(walk(wallPoint(r, wall, 20), r.y), undefined)
  }
})

test('a shared partition uses the adjacent finish and keeps a single door aligned on offset floors', () => {
  const p = fixture()
  const [theater, bath] = p.rooms
  const owner = theater.walls[0]
  Object.assign(owner, { side: 'W', backRoom: bath.id })
  Object.assign(bath, { x: -80, z: 25, d: 115, y: theater.y - 4, paint: 'clay' })
  const back = wallFaces(p, bath, p.rooms)[0]
  assert.equal(back.side, 'E')
  assert.equal(back.openings[0].kind, 'open')
  assert.equal(back.openings[0].sill + bath.y, theater.y)
  assert.deepEqual(wallPoint(bath, back, back.openings[0].off), wallPoint(theater, owner, 60))
  owner.openings[0].off += 8
  const isolated = wallFaces(p, bath, [bath])[0].openings[0]
  assert.equal(isolated.off, 43)
  assert.equal(isolated.kind, 'door')
  assert.equal(isolated.outward, true)
  assert.equal(owner.openings[0].outward, false)
})

test('a partial shared wall does not duplicate the doorway into a separate room', () => {
  const p = fixture()
  const [office, bath] = p.rooms
  Object.assign(office.walls[0], { side: 'S', backRoom: bath.id })
  Object.assign(bath, { x: 0, z: 140, w: 54 })
  const [borrowed] = wallFaces(p, bath, [bath])
  assert.equal(borrowed.to, 54)
  assert.deepEqual(borrowed.openings, [])
  assert.equal(office.walls[0].openings.length, 1)
})

test('a recessed bedroom closet is a blank full-height wall on the hall side', () => {
  const p = fixture()
  const [bedroom, hall] = p.rooms
  Object.assign(hall, { x: 0, z: -40, w: 120, d: 40, y: bedroom.y })
  Object.assign(bedroom.walls[0], { backRoom: hall.id, inset: 22 })
  Object.assign(bedroom.walls[0].openings[0], { kind: 'closet', recess: 22 })
  for (const shown of [p.rooms, [hall]]) {
    const [wall] = wallFaces(p, hall, shown)
    assert.equal(wallPoint(hall, wall, 0).z, bedroom.z)
    assert.equal(wall.openings.length, 0)
  }
})

test('a tall cabinet clears the high wall but not the low edge of a raked ceiling', () => {
  const p = fixture()
  const r = p.rooms[0]
  r.ceilingRise = 18
  const box = { ...p.layouts[0].items[0], h: 89, z: 90 }
  assert.equal(ceilingHeight(r, r.z), r.y + r.h - 18)
  assert.equal(ceilingHeight(r, r.z + r.d), r.y + r.h)
  assert.deepEqual(itemIssues(box, r, [box]), ['Above ceiling height'])
  assert.deepEqual(itemIssues({ ...box, z: 122 }, r, []), [])
  assert.throws(() => setRoomDimension(p, r, 'h', 16), /ceiling height/i)
})

test('the side lawn wraps the bathroom corner without covering the room or cutting off the grade', () => {
  const p = fixture()
  const r = p.rooms[0]
  Object.assign(r, {
    floor: 'grass',
    level: 'yard',
    notch: { corner: 'NE', w: 50, d: 60 },
    lawnSlope: { rise: 40, run: 75 },
    walls: [],
  })

  test('a fence follows a rising bank even when its far end is higher than its first post', () => {
    const p = fixture()
    Object.assign(p.rooms[0], {
      level: 'front',
      floor: 'grass',
      y: -64,
      lawnSlope: { rise: 64, run: 140 },
      walls: [{ side: 'E', style: 'fence', h: 60 }],
    })
    const walk = navigation(readProject(p), [])
    assert.equal(walk({ x: 175, z: 136 }, 0), undefined)
    assert.ok(walk({ x: 168, z: 136 }, 0))
  })
  const side = readProject(p).rooms[0]
  const walk = navigation(p, [])
  assert.equal(walk({ x: 143, z: 50 }, r.y), undefined)
  assert.equal(walk({ x: 143, z: 63 }, r.y).y, r.y)
  assert.ok(roomOutline(side).some((pt) => pt.x === 130 && pt.z === 60))
  assert.throws(() => setRoomDimension(p, r, 'd', 120), /level ground/)
})

test('a recessed open storage bay keeps the stairs behind it clear of high shelves', () => {
  const p = fixture(),
    r = p.rooms[0]
  r.walls = [
    {
      side: 'S',
      from: 115,
      inset: 42,
      openings: [{ id: 'bay', name: 'Storage', kind: 'storage', off: 131, w: 26, h: 58, recess: 38 }],
    },
  ]
  const doc = readProject(p),
    garage = doc.rooms[0]
  const shelf = { ...doc.layouts[0].items[0], kind: 'wallShelf', x: 171, z: 77, w: 16, d: 42, h: 1.5, y: 76 }
  assert.deepEqual(itemIssues(shelf, garage, [shelf]), [])
  assert.match(itemIssues({ ...shelf, z: 83 }, garage, [])[0], /Outside the usable floor/)
  const canWalk = navigation(doc, [])
  assert.equal(canWalk({ x: 144, z: 86 }, garage.y)?.room.id, r.id)
  assert.equal(canWalk({ x: 144, z: 99 }, garage.y), undefined)
})

test('a walk-in bay opens to the left under the high treads without letting the camera enter shelves', () => {
  const p = fixture()
  const [garage, landing] = p.rooms
  Object.assign(garage, {
    y: -63,
    h: 116,
    walls: [
      {
        side: 'S',
        from: 115,
        inset: 50,
        openings: [
          {
            id: 'doorway',
            kind: 'storage',
            name: 'Storage',
            off: 124,
            w: 27,
            h: 80,
            recess: 44,
            bay: { stair: 'flight', left: 22, right: 8 },
          },
        ],
      },
    ],
  })
  Object.assign(landing, { x: 180, z: 0, y: 0 })
  p.rooms.push({ ...landing, id: 'hall', level: 'upper', x: 55, y: 63, w: 60 })
  Object.assign(p.stairs[0], { low: landing.id, high: 'hall', up: 'W', x: 115, z: 94, run: 65, count: 9 })
  const doc = readProject(p)
  const r = doc.rooms[0],
    w = r.walls[0],
    o = w.openings[0]
  const bay = storageBay(r, w, o)
  // Boarded in below the lowest corner of every step above it.
  for (let at = bay.from; at <= bay.to; at += 1) {
    const under = stairUnderside(doc.stairs[0], wallPoint(r, w, at), 0, 63)
    assert.ok(r.y + bayHeight(doc, r, w, o, at) < under - 6)
  }
  assert.equal(bay.to - o.off - o.w, 22)
  assert.deepEqual(roomIssues(r, doc), [])
  const walk = navigation(doc, [])
  for (let z = 78; z <= 112; z++) assert.equal(walk({ x: 138, z }, -63)?.room.id, r.id)
  for (let x = 138; x <= 159; x++) assert.equal(walk({ x, z: 112 }, -63)?.y, -63)
  assert.equal(walk({ x: 157, z: 97 }, -63), undefined)
  assert.equal(walk({ x: 138, z: 128 }, -63), undefined)
  assert.equal(walk({ x: 144, z: 110 }, 35)?.room.id, 'hall')
  o.h = 90
  assert.match(roomIssues(r, doc)[0], /under-stair clearance/)
  o.bay.stair = 'missing'
  assert.throws(() => readProject(doc), /storage recess/)
})

test('a collection import keeps owned copies and ignores private data, duplicates and wishlist rows', () => {
  const csv =
    '\uFEFFobjectname,objectid,collid,own,quantity,yearpublished,privatecomment,pricepaid\r\n' +
    '"Title, ""second""",41,12,1,2,2021,"one\r\ntwo",300\r\n' +
    'Title,41,13,1,,2021,,\r\nExpansion,42,14,1,1,2022,,\r\nLater,43,15,0,0,2023,,'
  const p = fixture()
  const result = previewGames(csv, p.inventory)
  assert.deepEqual(
    result.additions.map((a) => [a.name, a.bggId, a.qty]),
    [
      ['Title, "second"', '41', 2],
      ['Title', '41', 1],
      ['Expansion', '42', 1],
    ],
  )
  assert.equal(result.assumed, 1)
  assert.equal(result.excluded, 1)
  assert.deepEqual(
    result.additions.map((a) => a.bggCheck),
    ['repeat', 'repeat', undefined],
  )
  assert.doesNotMatch(JSON.stringify(result), /privatecomment|one\\r|300|Later/)
  p.inventory.push(...result.additions)
  Object.assign(p.inventory[1], { room: 'bottom', shelf: 'Window', qty: 3 })
  const reloaded = readProject(JSON.parse(JSON.stringify(p)))
  const again = previewGames(csv, reloaded.inventory)
  assert.equal(again.additions.length, 0)
  assert.deepEqual(again.conflicts, ['Title, "second"'])
  assert.equal(reloaded.inventory[1].shelf, 'Window')
  assert.equal(reloaded.inventory[1].qty, 3)
})

test('a malformed collection or unknown ownership never imports a partial list', () => {
  const first = 'objectname,objectid,own,quantity\nGame,9,1,1\n'
  assert.throws(() => previewGames('objectname,objectid\nGame,9', []), /own/)
  assert.throws(() => previewGames(first + 'Test,10,maybe,1', []), /ownership/)
  assert.throws(() => previewGames(first + 'Test,10,1,0', []), /quantity/)
  assert.throws(() => previewGames(first + '"Unclosed,10,1,1', []), /Invalid CSV/)
  assert.throws(() => previewGames(first + 'Other copy,9,1,1', []), /ambiguous/)
})

test('a driveway slopes from its street end to a level garage threshold', () => {
  const p = fixture()
  const r = p.rooms[0]
  r.streetDrop = 28
  r.walls = []
  const nav = navigation(p, [])
  let y = r.y - 28
  for (let z = r.z; z <= r.z + r.d; z++) {
    const hit = nav({ x: 45, z }, y)
    assert.ok(hit && hit.y >= y)
    y = hit.y
  }
  assert.equal(y, r.y)
})

test('the side path stays level through the screen and rises smoothly onto the back lawn in both directions', () => {
  const p = fixture()
  p.stairs = []
  Object.assign(p.rooms[0], { level: 'yard', floor: 'grass', lawnSlope: { rise: 40, run: 100 }, walls: [] })
  Object.assign(p.rooms[1], { level: 'yard', floor: 'grass', x: 0, z: 140, y: -2 })
  const walk = navigation(readProject(p), [])
  for (const up of [true, false]) {
    let y = up ? -42 : -2
    for (let n = 0; n <= 160; n++) {
      const z = up ? n : 160 - n
      const hit = walk({ x: 25, z }, y)
      assert.ok(hit)
      assert.ok(Math.abs(hit.y - y) <= 0.61)
      if (z <= 40) assert.equal(hit.y, -42)
      if (z === 90) assert.equal(hit.y, -22)
      if (z >= 140) assert.equal(hit.y, -2)
      y = hit.y
    }
  }
})

test('only ceiling-mounted storage follows a corrected garage ceiling height', () => {
  const p = fixture()
  const items = p.layouts[0].items
  Object.assign(items[0], { kind: 'overhead', y: 76, h: 20 })
  Object.assign(items[1], { kind: 'overhead', y: 60, h: 20 })
  setRoomDimension(p, p.rooms[0], 'h', 116)
  assert.equal(items[0].y, 96)
  assert.equal(items[1].y, 60)
})

test('both an end-mounted closet opening and a curtained unit stay flush after correcting wall length', () => {
  const p = fixture(),
    r = p.rooms[0]
  const o = r.walls[0].openings[0]
  Object.assign(o, { kind: 'closet', w: 41, off: 139, atEnd: true })
  const unit = p.layouts[0].items[0]
  Object.assign(unit, { kind: 'curtainCloset', x: 159.5, w: 41 })
  setRoomDimension(p, r, 'w', 191.125)
  assert.equal(o.off + o.w, 191.125)
  assert.equal(gaps(unit, r).right, 0)
  assert.equal(unit.w, 41)
})

test('rotation, swing and requested margins differ from literal overlaps; rugs do not block', () => {
  const p = fixture(),
    r = p.rooms[0],
    items = p.layouts[0].items,
    [a] = items
  assert.deepEqual(itemIssues(a, r, items), [])
  assert.equal(gaps({ ...a, r: 90 }, r).left, 37)
  assert.deepEqual(itemIssues({ ...a, gap: 11 }, r, items), ['Check clearance to Table'])
  assert.deepEqual(itemIssues({ ...a, x: 75 }, r, items), ['Overlaps Table'])
  assert.deepEqual(itemIssues({ ...a, x: 72, z: 18 }, r, items), ['Door swing obstructed'])
  assert.match(itemIssues({ ...a, w: 190 }, r, items)[0], /Beyond/)
  assert.match(roomIssues({ ...r, w: 80 }, p)[0], /opening/)
})

test('walking follows stairs both ways and respects solid wall sections and a door opening', () => {
  const p = fixture(),
    step = navigation(p, [])
  let y = -42
  for (let x = 171; x <= 245; x++) y = step({ x, z: 41 }, y).y
  assert.equal(y, 0)
  for (let x = 245; x >= 171; x--) y = step({ x, z: 41 }, y).y
  assert.equal(y, -42)
  assert.equal(step({ x: 4, z: 5 }, -42), undefined)
  assert.equal(step({ x: 75, z: 5 }, -42).room.id, 'bottom')
  assert.equal(step({ x: 195, z: 10 }, -42), undefined)
})

test('copies preserve the baseline, serial text and a single independent inventory on reopen', () => {
  const p = fixture()
  const variant = fork(p, 'base', 'Different placement')
  variant.items[0].x = 11
  p.selectedLayout = variant.id
  const restored = readProject(JSON.parse(JSON.stringify(p)))
  assert.equal(restored.layouts[0].items[0].x, 50)
  assert.equal(restored.layouts.find((l) => l.id === restored.selectedLayout).items[0].x, 11)
  assert.equal(restored.inventory.length, 1)
  assert.equal(restored.inventory[0].serial, '00123')
  restored.rooms.pop()
  assert.throws(() => readProject(restored), /endpoints/)
})

test('ground beside a patio stays level to its end, then climbs without a step to the garden behind', () => {
  const p = fixture()
  const yard = { level: 'yard', floor: 'grass', h: 80 }
  p.stairs = []
  p.layouts[0].items = []
  p.rooms = [
    { ...p.rooms[0], ...yard, id: 'side', x: 0, z: 0, w: 90, d: 200, y: -42, walls: [] },
    {
      ...p.rooms[0],
      ...yard,
      id: 'garden',
      x: 0,
      z: 160,
      w: 300,
      d: 260,
      y: -2,
      notch: { corner: 'NW', w: 200, d: 40 },
      bank: { w: 90, d: 96, drop: 40 },
      walls: [],
    },
  ]
  const [side, garden] = readProject(structuredClone(p)).rooms
  for (let z = 0; z <= 200; z += 10) assert.equal(floorHeight(side, z, 80), -42)
  assert.equal(floorHeight(garden, 200, 80), -42)
  assert.equal(floorHeight(garden, 296, 80), -2)
  assert.equal(floorHeight(garden, 210, 120), -2)
  const walk = navigation(p, [])
  let y = -42
  for (let z = 20; z <= 330; z += 2) y = walk({ x: 40, z }, y).y
  assert.equal(y, -2)
  assert.equal(roomOutline(garden, true).length, 8)
})

test('a curved terrace blocks its planted bed but leaves the lawn inside the curve open', () => {
  const p = fixture()
  p.stairs = []
  const bed = {
    ...p.layouts[0].items[0],
    kind: 'terrace',
    x: 90,
    z: 80,
    w: 140,
    d: 80,
    h: 18,
    path: [
      [-0.5, 0.2],
      [0, 0.1],
      [0.5, -0.5],
    ],
  }
  const walk = navigation(p, [bed])
  assert.equal(walk({ x: 90, z: 105 }, -42), undefined)
  assert.equal(walk({ x: 150, z: 70 }, -42), undefined)
  assert.ok(walk({ x: 40, z: 60 }, -42))
})

const grid = (x0, z0, cols, rows, height, step = 50) => ({
  x: 0,
  z: 0,
  step,
  cols,
  heights: Array.from({ length: cols * rows }, (_, n) =>
    height(x0 + (n % cols) * step, z0 + Math.floor(n / cols) * step),
  ),
})
const yard = (rooms) => {
  const p = fixture()
  const plain = { ...p.rooms[0], level: 'yard', floor: 'grass', h: 90, y: 0, walls: [] }
  p.stairs = []
  p.layouts[0].items = []
  p.rooms = rooms.map((r) => ({ ...plain, ...r }))
  return readProject(structuredClone(p))
}

test('uneven ground meets the next space, and a raised bed can only be entered where nothing holds it back', () => {
  const rise = (x, z) => (z - 100) / 10 + x / 50
  const doc = yard([
    {
      id: 'lawn',
      name: 'Lawn',
      x: 0,
      z: 0,
      w: 200,
      d: 200,
      ground: {
        base: grid(0, 0, 5, 5, rise),
        levels: [
          {
            edge: [
              [120, 0],
              [200, 0],
              [200, 150],
              [120, 150],
            ],
            field: grid(0, 0, 5, 5, (x, z) => (z < 125 ? 24 : rise(x, z) + 6)),
          },
        ],
        walls: [
          {
            line: [
              [120, 0, 26],
              [120, 150, 26],
            ],
            depth: 8,
            foot: -12,
          },
        ],
      },
    },
    {
      id: 'back',
      name: 'Back',
      x: 0,
      z: 200,
      w: 200,
      d: 100,
      y: 4,
      ground: { base: grid(0, 200, 5, 3, (x, z) => rise(x, z) - 4) },
    },
  ])
  const [lawn, back] = doc.rooms
  assert.equal(floorHeight(lawn, 125, 75), 4)
  for (const x of [0, 37, 200])
    assert.ok(Math.abs(floorHeight(lawn, 200, x) - floorHeight(back, 200, x)) < 1e-9)
  assert.equal(floorHeight(lawn, 60, 160), 24)
  const walk = navigation(doc, [])
  // Below the wall, and stepping off the top of it.
  assert.equal(walk({ x: 112, z: 60 }, floorHeight(lawn, 60, 112)), undefined)
  assert.ok(walk({ x: 100, z: 60 }, floorHeight(lawn, 60, 100)))
  assert.equal(walk({ x: 105, z: 60 }, 24), undefined)
  // Round the open end, where the bed runs out level with the lawn.
  assert.equal(walk({ x: 160, z: 149 }, floorHeight(lawn, 152, 160)).room.id, 'lawn')
})

test('a fence off the edge of the yard stops visitors at its own line, and a cut deck corner is not floor', () => {
  const doc = yard([
    {
      id: 'deck',
      name: 'Deck',
      x: 0,
      z: 0,
      w: 200,
      d: 200,
      chamfers: [{ corner: 'SE', w: 30, d: 40, rail: true }],
      walls: [
        {
          side: 'W',
          style: 'fence',
          fence: {
            posts: [
              [0, 40, 60],
              [200, 0, 80],
            ],
          },
        },
      ],
    },
  ])
  const [deck] = doc.rooms
  assert.equal(roomOutline(deck).length, 5)
  assert.equal(inside(deck, { x: 192, z: 192 }), false)
  assert.equal(inside(deck, { x: 180, z: 170 }), true)
  const walk = navigation(doc, [])
  assert.equal(walk({ x: 40, z: 20 }, 0), undefined)
  assert.ok(walk({ x: 50, z: 20 }, 0))
  assert.ok(walk({ x: 20, z: 180 }, 0))
  // Inside the corner, but within reach of the rail across it.
  assert.equal(walk({ x: 182, z: 180 }, 0), undefined)
  assert.ok(walk({ x: 178, z: 165 }, 0))
})

test('a corner that is notched and cut keeps both shapes in its outline', () => {
  const [lawn] = yard([
    {
      id: 'lawn',
      name: 'Lawn',
      x: 0,
      z: 0,
      w: 300,
      d: 300,
      notch: { corner: 'NW', w: 120, d: 50 },
      chamfers: [
        { corner: 'NW', w: 30, d: 250 },
        { corner: 'SW', w: 300, d: 20 },
      ],
    },
  ]).rooms
  const outline = roomOutline(lawn)
  assert.ok(outline.some((p) => p.x === 30 && p.z === 50))
  assert.ok(outline.some((p) => p.x === 120 && p.z === 50))
  assert.equal(inside(lawn, { x: 14, z: 80 }), false)
  assert.equal(inside(lawn, { x: 40, z: 80 }), true)
  assert.equal(inside(lawn, { x: 60, z: 30 }), false)
  assert.equal(inside(lawn, { x: 10, z: 295 }), false)
})

test('things on sloping ground only collide where their real heights meet', () => {
  const doc = yard([
    {
      id: 'lawn',
      name: 'Lawn',
      x: 0,
      z: 0,
      w: 200,
      d: 200,
      ground: { base: grid(0, 0, 5, 5, (x) => x / 10) },
    },
  ])
  const [lawn] = doc.rooms
  const item = { room: 'lawn', kind: 'box', name: 'Post', w: 6, d: 6, r: 0, gap: 0, z: 100 }
  const roof = { ...item, id: 'roof', name: 'Roof', x: 100, w: 120, d: 60, h: 10, y: 80 }
  const issues = (post) => itemIssues(post, lawn, [roof, post], [], doc.rooms)
  // Both posts are 83 in tall. The low one stops under the roof and the high one runs into it.
  assert.deepEqual(issues({ ...item, id: 'low', x: 50, h: 83, y: 0 }), [])
  assert.deepEqual(issues({ ...item, id: 'high', x: 150, h: 83, y: 0 }), ['Overlaps Roof'])
  // A hammock may touch the tree it hangs from, but nothing else.
  const tree = { ...item, id: 'tree', kind: 'tree', name: 'Tree', x: 150, h: 200, y: 0 }
  const bed = { ...item, id: 'bed', kind: 'hammock', name: 'Hammock', x: 120, w: 80, d: 40, h: 60, y: 0 }
  assert.deepEqual(itemIssues(bed, lawn, [tree, bed], [], doc.rooms), [])
  assert.deepEqual(itemIssues(bed, lawn, [{ ...tree, kind: 'box' }, bed], [], doc.rooms), ['Overlaps Tree'])
})

test('each half of the shed has its own door, and little stairs lead from the playhouse to its loft', () => {
  const p = fixture()
  const yard = {
    ...p.rooms[0],
    id: 'yard',
    level: 'yard',
    floor: 'grass',
    x: 900,
    z: 0,
    y: 0,
    w: 320,
    d: 320,
  }
  p.rooms.push({ ...yard, walls: [] })
  const item = { ...p.layouts[0].items[0], room: 'yard', y: 0, r: 0 }
  const items = [
    { ...item, id: 'hut', kind: 'shed', x: 150, z: 159.25, w: 171, d: 141.5, h: 163.6 },
    { ...item, id: 'slope', kind: 'ramp', x: 79.25, z: 72.35, w: 57.75, d: 31.5, h: 9.4 },
  ]
  const walk = navigation(p, items)
  const go = (points) => {
    let y = 0
    for (let n = 1; n < points.length; n++) {
      const [a, b] = [points[n - 1], points[n]]
      const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
      for (let j = 0; j <= steps; j++) {
        const at = [0, 1].map((k) => a[k] + ((b[k] - a[k]) * j) / steps)
        const hit = walk({ x: 900 + at[0], z: at[1] }, y)
        if (!hit) return { stopped: at }
        y = hit.y
      }
    }
    return { y }
  }
  // Heights in the shed hang from its ridge.
  const lift = 163.6 - 187
  const up = [
    [60, 45],
    [92, 88],
    [106, 111],
    [139, 111],
    [196, 111],
    [196, 160],
  ]
  const near = (y, height) => assert.ok(Math.abs(y - lift - height) < 0.01, `${y - lift}`)
  near(go(up).y, 38.6)
  // The wall between the two halves is solid.
  assert.ok(go([...up, [100, 190]]).stopped)
  const porch = [
    [2, 203],
    [40, 207],
    [90, 207],
  ]
  near(go(porch).y, 27.5)
  assert.ok(
    go([
      [2, 150],
      [40, 150],
    ]).stopped[0] < 16,
  )
  const loft = [...porch, [110, 211], [146, 211], [146, 160], [100, 160]]
  near(go(loft).y, 104.4)
  // Nobody walks off the edge of the opening upstairs, or out over the door.
  assert.ok(go([...loft, [100, 205], [150, 205]]).stopped[0] < 134.5)
  assert.ok(go([...loft, [100, 205], [50, 205]]).stopped[0] > 64.5)
  assert.ok(
    go([
      [196, 40],
      [196, 120],
    ]).stopped[1] < 90,
  )
  assert.ok(
    go([
      [20, 150],
      [100, 150],
    ]).stopped[0] < 65,
  )
})

test('floor area takes in the walls and counts a flight once, and leaves the garage and the yard out', () => {
  const room = (r) => ({ name: r.id, floor: 'wood', level: 'main', x: 0, y: 0, z: 0, d: 140, h: 96, ...r })
  const doc = readProject({
    version: 1,
    name: 'Plan',
    rooms: [
      // Two rooms with a partition between them, and one over the first with the stairs beside it.
      room({ id: 'living', w: 180 }),
      room({ id: 'kitchen', x: 184, w: 100 }),
      room({ id: 'bedroom', level: 'upper', y: 108, w: 120 }),
      room({ id: 'garage', level: 'lower', floor: 'concrete', x: 300, w: 240, d: 240 }),
      room({ id: 'deck', level: 'yard', floor: 'deck', z: 160, w: 120, d: 60 }),
      room({ id: 'lawn', level: 'yard', floor: 'grass', z: 240, w: 288, d: 200 }),
    ],
    stairs: [
      {
        id: 'flight',
        name: 'Flight',
        low: 'living',
        high: 'bedroom',
        up: 'W',
        x: 120,
        z: 0,
        w: 36,
        run: 55,
        count: 14,
      },
    ],
    layouts: [{ id: 'base', name: 'Original', items: [] }],
    inventory: [],
  })
  const { levels, total, garage, outdoors } = homeArea(doc)
  // Inside area, with a 5.5 in wall round its edge.
  const walled = (area, edge) => (area + edge * 5.5 + 4 * 5.5 ** 2) / 144
  const close = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a}, not ${b}`)
  assert.deepEqual(
    levels.map((l) => l.level),
    ['main', 'upper'],
  )
  close(levels[0].area, walled(284 * 140, 848))
  close(levels[1].area, walled(120 * 140 + 55 * 36, 630))
  close(total, levels[0].area + levels[1].area)
  close(garage, walled(240 * 240, 960))
  assert.deepEqual(outdoors, [
    { name: 'Deck', area: 50 },
    { name: 'Back and side yards', area: 400 },
  ])
  close(roomArea(doc.rooms[0]), 175)
})

test('a planted strip nobody can enter is looked at from the ground beside it', () => {
  const doc = yard([
    { id: 'lawn', name: 'Lawn', x: 0, z: 0, w: 200, d: 200 },
    { id: 'strip', name: 'Strip', x: 200, z: 0, w: 40, d: 200, view: [-50, 120, 90] },
  ])
  const [lawn, strip] = doc.rooms
  const walk = navigation(doc, [])
  assert.deepEqual(walkStart(strip, walk, doc.rooms), { x: 150, z: 120, room: lawn })
  // Without ground beside it, a visitor starts inside.
  assert.equal(walkStart(strip, walk).room, strip)
})
