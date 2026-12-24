// The garden shed and its ramp as floors and lines. The drawing and the walking rules both read them from here,
// so a visitor is stopped by the walls he sees and nothing else.
import type { Item, Point } from './model.ts'

// Inches around the middle of the shed, as it was measured. Heights hang from the ridge.
export const shedPlan = {
  at: { x: 213.5, z: 959.75 },
  size: { w: 171, d: 141.5 },
  ridge: 187,
  // The garden shed and its landing stand higher than the playhouse, which has a porch on its south side.
  floor: 38.6,
  play: 27.5,
  loft: 104.4,
  // A low section faces the house. The playhouse stands behind it, with the landing in the corner between them.
  front: 889,
  tall: 933,
  back: 1030.5,
  west: 128,
  step: 202.7,
  seam: 229,
  east: 297,
  landing: { x: 137.4, z: 888.6 },
  porch: { x: 79.5, y: 25, from: 984, to: 1022.5, rail: 50 },
  doors: [
    { id: 'shed-door', x: 202.7, z: 911.5, w: 29.7, h: 81, foot: 38.6 },
    { id: 'shed-side-door', x: 128, z: 1007.95, w: 24.4, h: 64.3, foot: 27.5 },
  ],
  // Little stairs to the loft: two treads and a landing along the back wall, then five more toward the street.
  // Tops and centers. The treads above the landing run across its width.
  stairs: {
    first: {
      z: [1001.1, 1022.4],
      treads: [
        { x: 187.2, y: 35.9 },
        { x: 194.1, y: 45.2 },
      ],
    },
    landing: { x: [198, 223], z: [999.6, 1024.4], y: 52.8 },
    second: [
      { z: 994, y: 61.2 },
      { z: 988, y: 69.4 },
      { z: 984, y: 78.1 },
      { z: 979.5, y: 86.9 },
      { z: 975, y: 95.6 },
    ],
    // The opening in the loft floor.
    well: { x: 198, z: 972.4 },
    deep: 6.5,
  },
} as const

export type WalkShape = {
  floors: { shape: Point[]; y: (p: Point) => number }[]
  // Without a foot, a line stops everyone below its top.
  lines: { a: Point; b: Point; half: number; top: [number, number]; foot?: number }[]
}

// From the item's own plan, in inches around its middle, to the yard.
const placed = (i: Pick<Item, 'r'>, at: Point) => {
  const turn = (i.r * Math.PI) / 180
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  return (x: number, z: number): Point => ({ x: at.x + x * c - z * s, z: at.z + z * c + x * s })
}
export function shedSpot(i: Item, at: Point) {
  const put = placed(i, at)
  return (x: number, z: number) =>
    put(((x - shedPlan.at.x) * i.w) / shedPlan.size.w, ((z - shedPlan.at.z) * i.d) / shedPlan.size.d)
}

// Roof surfaces by distance toward the backyard. Each roof has its ridge over the middle of its own section.
export const shedLow = (z: number) => 119 + (Math.min(z, 2 * 959.75 - z) - 881) * 0.5
export const shedHigh = (z: number) => 187 - Math.abs(z - 981.75) * 0.46
// Height a branch has to stay above, anywhere in the yard.
export function shedCover(i: Item, at: Point, base: number) {
  const { ridge, front, tall, back, west, step, seam, east } = shedPlan
  const turn = (i.r * Math.PI) / 180
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  const [sx, sz] = [shedPlan.size.w / i.w, shedPlan.size.d / i.d]
  return (px: number, pz: number) => {
    const [dx, dz] = [px - at.x, pz - at.z]
    const x = shedPlan.at.x + (dx * c + dz * s) * sx,
      z = shedPlan.at.z + (dz * c - dx * s) * sz
    let y = -Infinity
    if (z > front - 12 && z < back + 14) {
      if (x > step - 12 && x < east + 13) y = shedLow(z)
      if (z > tall - 14 && x > west - 12 && x < seam + 10) y = Math.max(y, shedHigh(z))
      if (z > tall && x > 95 && x <= west - 12) y = 130
    }
    return base + i.h - ridge + y + 9
  }
}

export function shedWalk(i: Item, at: Point, base: number): WalkShape {
  const { front, tall, back, west, step, seam, east, landing, porch, doors, stairs } = shedPlan
  const put = shedSpot(i, at)
  const lift = base + i.h - shedPlan.ridge
  const inside = lift + shedPlan.floor,
    play = lift + shedPlan.play,
    loft = lift + shedPlan.loft
  const line = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    top: number | [number, number],
    half = 0.5,
    foot?: number,
  ) => ({
    a: put(x0, z0),
    b: put(x1, z1),
    half,
    top: (typeof top === 'number' ? [top, top] : top) as [number, number],
    foot,
  })
  const wall = (x0: number, z0: number, x1: number, z1: number) => line(x0, z0, x1, z1, loft + 90)
  const above = (x0: number, z0: number, x1: number, z1: number) =>
    line(x0, z0, x1, z1, loft + 80, 0.5, loft + 60)
  const flat = (x0: number, z0: number, x1: number, z1: number, y: number) => ({
    shape: [put(x0, z0), put(x1, z0), put(x1, z1), put(x0, z1)],
    y: () => y,
  })
  const [main, side] = doors
  const { first, second, well, deep } = stairs
  const top = stairs.landing,
    half = deep / 2
  return {
    floors: [
      {
        shape: [
          put(step, front),
          put(east, front),
          put(east, back),
          put(seam, back),
          put(seam, tall),
          put(step, tall),
        ],
        y: () => inside,
      },
      flat(landing.x, landing.z, step, tall, inside - 0.6),
      flat(west, tall, seam, back, play),
      flat(porch.x, tall, west, back, lift + porch.y),
      ...first.treads.map((t) => flat(t.x - half, first.z[0], t.x + half + 0.4, first.z[1], lift + t.y)),
      flat(top.x[0] - 0.6, top.z[0], top.x[1], top.z[1], lift + top.y),
      // A step reaches back over the open gap below it.
      ...second.map((t) => flat(top.x[0], t.z - half, top.x[1], t.z + half + 2.6, lift + t.y)),
      {
        shape: [
          put(west, tall),
          put(seam, tall),
          put(seam, well.z),
          put(well.x, well.z),
          put(well.x, back),
          put(west, back),
        ],
        y: () => loft,
      },
    ],
    lines: [
      wall(step, front, east, front),
      wall(east, front, east, back),
      wall(east, back, west, back),
      wall(west, back, west, side.z + side.w / 2),
      wall(west, side.z - side.w / 2, west, tall),
      wall(west, tall, seam, tall),
      wall(seam - 2, tall, seam - 2, back),
      wall(step, tall, step, main.z + main.w / 2),
      wall(step, main.z - main.w / 2, step, front),
      // The edges of the landing stop someone standing below it, and no one on it.
      line(landing.x, landing.z, step, landing.z, inside - 0.6),
      line(landing.x, landing.z, landing.x, tall, inside - 0.6),
      // Rails around the porch, with one opening.
      line(porch.x + 0.5, tall + 3, west, tall + 3, lift + porch.rail),
      line(porch.x + 0.5, tall + 3, porch.x + 0.5, porch.from, lift + porch.rail),
      line(porch.x, back - 5.5, west, back - 5.5, lift + porch.rail),
      // The sides of the stairs follow their slope, so they hold back only someone on the floor below.
      line(first.treads[0].x - half, first.z[0], top.x[0], first.z[0], [
        lift + first.treads[0].y,
        lift + top.y,
      ]),
      line(top.x[0], top.z[0], top.x[1], top.z[0], lift + top.y),
      line(top.x[0], top.z[0], well.x, well.z, [lift + top.y, loft]),
      line(well.x, 980, seam, 980, lift + 77),
      // These hold back only someone in the loft: beside the opening, over the door, and where the roof comes low.
      above(well.x, well.z, well.x, back),
      above(west, side.z - side.w, west, side.z + side.w),
      above(west, tall + 8, seam, tall + 8),
      above(west, back - 8, seam, back - 8),
    ],
  }
}

type P3 = [number, number, number]
// Top and foot of each side of the ramp, in parts of the item's size. It heads off at an angle, past a tree.
export function rampSides({ w, d, h }: Pick<Item, 'w' | 'd' | 'h'>) {
  const north: [P3, P3] = [
    [w / 2, h, d / 2],
    [w * 0.022, -0.8, -d / 2],
  ]
  const south: [P3, P3] = [
    [w * -0.051, h, d / 2],
    [-w / 2, 0.6, d * -0.207],
  ]
  return { north, south }
}

export function rampWalk(i: Item, at: Point, base: number): WalkShape {
  const put = placed(i, at)
  const { north, south } = rampSides(i)
  const corners = [south[0], north[0], north[1], south[1]].map(([x, y, z]) => ({ ...put(x, z), y: base + y }))
  const [a, b, c, d] = corners
  // Height on the triangle under a point, or on the nearer one just outside it.
  const on = ([p, q, r]: typeof corners, at: Point) => {
    const area = (q.x - p.x) * (r.z - p.z) - (r.x - p.x) * (q.z - p.z)
    const u = ((q.x - at.x) * (r.z - at.z) - (r.x - at.x) * (q.z - at.z)) / area,
      v = ((r.x - at.x) * (p.z - at.z) - (p.x - at.x) * (r.z - at.z)) / area
    const w = 1 - u - v
    return { y: u * p.y + v * q.y + w * r.y, out: Math.max(0, -u, -v, -w) }
  }
  const side = (top: (typeof corners)[number], foot: (typeof corners)[number]) => ({
    a: top,
    b: foot,
    half: 0.5,
    top: [top.y, foot.y] as [number, number],
  })
  return {
    floors: [
      {
        shape: corners,
        y: (p) => {
          const [one, two] = [on([a, b, c], p), on([a, c, d], p)]
          return one.out <= two.out ? one.y : two.y
        },
      },
    ],
    lines: [side(b, c), side(a, d)],
  }
}
