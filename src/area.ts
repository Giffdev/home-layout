// Floor area as a listing gives it: finished levels out to the outside of their walls, with each flight of stairs
// counted once, on the floor it comes down from. The garage and everything outdoors are kept apart.
import { cutout, flightBox, openStrips, outerWall, roomOutline } from './geometry.ts'
import { outside, type Item, type Level, type Point, type Project, type Rect, type Room } from './model.ts'
import { shedPlan } from './shedPlan.ts'

// Partitions and the closets built between rooms are part of the floor. Anything wider than this is open air.
const partition = 26

export type AreaLine = { name: string; area: number }
export type HomeArea = {
  // Square feet of each finished level, and of all of them.
  levels: { level: Level; area: number }[]
  total: number
  garage: number
  // Outdoor areas, as drawn.
  outdoors: AreaLine[]
}

const squareFeet = (inches: number) => inches / 144
function polygon(points: Point[]) {
  return Math.abs(
    points.reduce((sum, p, n) => {
      const q = points[(n + 1) % points.length]
      return sum + (p.x * q.z - q.x * p.z) / 2
    }, 0),
  )
}

// Area in square inches of everything the pieces cover once the gaps between them are filled, and that area
// again with a wall added all the way round.
function footprint(pieces: Rect[], holes: Rect[], gap: number, wall: number) {
  const reach = Math.ceil(gap / 2),
    margin = reach + 2
  const [x0, z0] = [
    Math.min(...pieces.map((p) => p.x)) - margin,
    Math.min(...pieces.map((p) => p.z)) - margin,
  ]
  const across = Math.ceil(Math.max(...pieces.map((p) => p.x + p.w)) - x0) + margin,
    down = Math.ceil(Math.max(...pieces.map((p) => p.z + p.d)) - z0) + margin
  // One cell to the inch.
  let cells = new Uint8Array(across * down)
  const fill = (r: Rect, value: number) => {
    const [a, b] = [Math.round(r.x - x0), Math.round(r.x + r.w - x0)]
    for (let z = Math.round(r.z - z0); z < Math.round(r.z + r.d - z0); z++)
      cells.fill(value, z * across + a, z * across + b)
  }
  for (const p of pieces) fill(p, 1)
  for (const h of holes) fill(h, 0)
  // Spread one value outward by some cells, first along the rows and then along the columns.
  const spread = (value: number, by: number) => {
    for (const [lines, length, line, step] of [
      [down, across, across, 1],
      [across, down, 1, across],
    ]) {
      const next = cells.slice()
      for (let n = 0; n < lines; n++)
        for (const way of [1, -1]) {
          let since = Infinity
          for (let j = 0; j < length; j++) {
            const at = n * line + (way > 0 ? j : length - 1 - j) * step
            since = cells[at] === value ? 0 : since + 1
            if (since <= by) next[at] = value
          }
        }
      cells = next
    }
  }
  if (reach) {
    spread(1, reach)
    spread(0, reach)
  }
  let area = 0,
    edge = 0
  for (let at = across; at < cells.length - across; at++) {
    if (!cells[at]) continue
    area++
    for (const beside of [at - 1, at + 1, at - across, at + across]) if (!cells[beside]) edge++
  }
  return { area, whole: area + edge * wall + 4 * wall * wall }
}

const isGarage = (r: Room) => !outside(r) && r.floor === 'concrete'
export const roomArea = (r: Room) =>
  squareFeet(polygon(roomOutline(r)) - openStrips(r).reduce((sum, s) => sum + s.w * s.d, 0))

export function homeArea(doc: Project, items: Item[] = []): HomeArea {
  const find = (id: string) => doc.rooms.find((r) => r.id === id)
  const finished = doc.rooms.filter((r) => !outside(r) && !isGarage(r))
  const levels = (['main', 'lower', 'upper'] as const).flatMap((level) => {
    const rooms = finished.filter((r) => r.level === level)
    if (!rooms.length) return []
    const flights = doc.stairs
      .filter((s) => finished.some((r) => r.id === s.low) && find(s.high)?.level === level)
      .map(flightBox)
    // A corner cut out of a room is a closet or the stairs, so it stays in.
    return [{ level, area: squareFeet(footprint([...rooms, ...flights], [], partition, outerWall).whole) }]
  })
  const garage = doc.rooms
    .filter(isGarage)
    .reduce(
      (sum, r) =>
        sum + squareFeet(footprint([r], [cutout(r) ?? [], openStrips(r)].flat(), 0, outerWall).whole),
      0,
    )

  const shed = items.find((i) => i.kind === 'shed')
  const { front, tall, back, west, step, east, size } = shedPlan
  const sheds = shed
    ? squareFeet(
        ((east - step) * (tall - front) + (east - west) * (back - tall)) *
          (shed.w / size.w) *
          (shed.d / size.d),
      )
    : 0
  const open = (pick: (r: Room) => boolean) =>
    doc.rooms.filter((r) => outside(r) && pick(r)).reduce((sum, r) => sum + roomArea(r), 0)
  const hard = ['deck', 'pavers', 'concrete']
  const outdoors = [
    { name: 'Deck', area: open((r) => r.floor === 'deck') },
    { name: 'Patio', area: open((r) => r.floor === 'pavers') },
    { name: 'Shed and playhouse', area: sheds },
    { name: 'Back and side yards', area: open((r) => r.level === 'yard' && !hard.includes(r.floor)) - sheds },
    { name: 'Front yard', area: open((r) => r.level === 'front' && !hard.includes(r.floor)) },
    { name: 'Driveway', area: open((r) => r.level === 'front' && r.floor === 'concrete') },
  ].filter((line) => line.area > 1)
  return { levels, total: levels.reduce((sum, l) => sum + l.area, 0), garage, outdoors }
}
