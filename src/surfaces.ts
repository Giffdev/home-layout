import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import maps from './finishMaps.json' with { type: 'json' }
import type { Room } from './model.ts'

// Scene swatches describe physical materials; the editor chrome has its own theme.
const swatches = {
  ivory: [239, 233, 218],
  oat: [196, 178, 151],
  taupe: [146, 127, 110],
  slate: [90, 99, 104],
  walnut: [135, 91, 63],
  mahogany: [112, 58, 42],
  redwood: [152, 92, 70],
  oak: [196, 157, 115],
  black: [32, 33, 35],
  // Matte black plastic, without the gray cast of painted wood.
  jet: [21, 21, 22],
  sage: [113, 132, 92],
  rust: [193, 105, 62],
  brass: [213, 170, 105],
  // Dark metal of an end table, measured beside a white chair.
  bronze: [88, 73, 58],
  steel: [207, 213, 217],
  natural: [218, 207, 182],
  plaster: [202, 200, 192],
  adirondack: [116, 133, 143],
  mist: [187, 196, 197],
  trim: [240, 238, 230],
  stone: [186, 181, 174],
  concrete: [198, 193, 183],
  soil: [92, 72, 54],
  leaf: [83, 109, 67],
  pine: [53, 78, 55],
  golden: [211, 158, 67],
  graphite: [55, 59, 63],
  fabric: [147, 149, 139],
  glass: [167, 203, 211],
  screen: [15, 20, 26],
  night: [47, 48, 51],
  ash: [211, 193, 165],
  water: [189, 215, 214],
  porcelain: [244, 244, 238],
  metal: [47, 45, 43],
  orange: [231, 133, 59],
  moss: [141, 156, 105],
  espresso: [86, 56, 40],
  mocha: [99, 81, 71],
  maple: [177, 120, 67],
  spruce: [255, 213, 147],
  navy: [28, 56, 112],
  // Metallic car paint, measured where the garage light falls on it.
  cobalt: [9, 50, 132],
  blueberry: [47, 98, 164],
  cherry: [152, 44, 27],
  rose: [193, 69, 100],
  blueGray: [101, 120, 137],
  powder: [155, 180, 207],
  teal: [50, 148, 148],
  bark: [98, 83, 69],
  frosted: [177, 202, 211],
  charcoal: [50, 51, 55],
  platinum: [188, 191, 195],
  clay: [172, 125, 84],
  gypsum: [170, 145, 110],
  cedar: [178, 137, 87],
  // Bare boards in a dim shed.
  pineBoard: [128, 104, 74],
  // Reddish brown going gray, measured against snow in the same shade.
  agedTeak: [180, 149, 131],
  violet: [150, 60, 232],
  plum: [104, 62, 110],
  // Petals.
  iris: [104, 88, 176],
  orchid: [188, 122, 178],
  burgundy: [82, 45, 48],
  butter: [245, 217, 104],
  larkspur: [74, 98, 168],
  eggshell: [226, 225, 220],
  fog: [190, 197, 199],
  fogPad: [176, 183, 186],
  navyKnit: [118, 142, 170],
  navyMesh: [66, 72, 86],
  nasCase: [58, 59, 62],
  cork: [182, 154, 123],
  saddle: [98, 80, 68],
  pavers: [161, 159, 153],
  teak: [200, 141, 87],
  flooring: [151, 104, 75],
  composite: [163, 105, 72],
  shingle: [101, 110, 121],
  enamel: [20, 28, 35],
  appliance: [82, 85, 88],
  upholstery: [112, 103, 92],
  charcoalCloth: [67, 72, 81],
  tweed: [215, 206, 185],
  cone: [117, 115, 113],
  mapleCone: [210, 176, 120],
  smoked: [60, 65, 67],
  grille: [51, 53, 56],
  tray: [138, 145, 150],
  ceramic: [234, 231, 221],
  iron: [50, 51, 53],
  daylight: [231, 242, 255],
  bulb: [255, 226, 182],
  white: [255, 255, 255],
  pool: [62, 143, 157],
  pewter: [113, 116, 118],
  almond: [207, 192, 168],
  utilityDoor: [238, 235, 215],
  cement: [148, 144, 136],
  wrap: [136, 142, 148],
  sheathing: [216, 184, 132],
  limeCase: [186, 200, 52],
  kraft: [178, 147, 110],
  studs: [168, 116, 74],
  hammock: [116, 128, 170],
  mint: [128, 196, 174],
  shade: [171, 166, 158],
  onyx: [84, 86, 90],
  sling: [66, 88, 112],
  tangerine: [206, 118, 62],
  fern: [111, 151, 122],
  amber: [58, 28, 13],
  // Dark green glass with wine in it.
  bottle: [15, 19, 14],
  bamboo: [250, 208, 148],
  cartGreen: [134, 156, 118],
  greige: [140, 136, 132],
  // Lighter than they look: the terry scan takes these back down to the towels' measured gray and green.
  seafoam: [203, 223, 207],
  dusk: [157, 166, 181],
  denim: [52, 78, 114],
  terracotta: [134, 72, 52],
  siding: [119, 124, 127],
  roofing: [214, 217, 224],
  honey: [222, 138, 70],
  stain: [146, 101, 88],
  aggregate: [226, 226, 230],
  ebony: [34, 33, 33],
  stainless: [158, 157, 154],
  inox: [106, 103, 99],
  basin: [172, 174, 176],
  china: [243, 243, 239],
  cultured: [240, 236, 224],
  mirrored: [205, 210, 212],
  frost: [238, 234, 224],
  lime: [146, 230, 120],
  dialBlue: [70, 160, 235],
  dialGold: [236, 184, 70],
  wine: [126, 58, 34],
  forest: [40, 58, 46],
  shedGray: [154, 156, 157],
  smoke: [95, 94, 93],
  asphalt: [92, 92, 94],
  railBlack: [40, 37, 33],
  spaPanel: [150, 137, 119],
  tarp: [124, 119, 108],
} satisfies Record<string, [number, number, number]>
export type Tone = keyof typeof swatches
export function color(tone: Tone) {
  const [r, g, b] = swatches[tone]
  return new T.Color().setRGB(r / 255, g / 255, b / 255, T.SRGBColorSpace)
}

export function seeded(seed: number) {
  let state = seed + 1
  return () => {
    state = (state * 48271) % 2147483647
    return state / 2147483647
  }
}

type Scan = keyof typeof maps
export type Fabric = 'velvet' | 'wool' | 'linen' | 'terry' | 'leather' | 'flecked'
// Inches are the size of the scanned swatch.
const fabrics: Record<
  Fabric,
  { map: Scan; normal: Scan; relief: number; inches: number; roughness: number }
> = {
  velvet: { map: 'velvet', normal: 'velvetN', relief: 0.3, inches: 11, roughness: 0.86 },
  wool: { map: 'wool', normal: 'woolN', relief: 0.42, inches: 10.7, roughness: 0.98 },
  linen: { map: 'linen', normal: 'linenN', relief: 0.36, inches: 10.7, roughness: 0.96 },
  terry: { map: 'terry', normal: 'terryN', relief: 0.62, inches: 14, roughness: 1 },
  flecked: { map: 'flecked', normal: 'linenN', relief: 0.5, inches: 9, roughness: 1 },
  leather: { map: 'leather', normal: 'leatherN', relief: 0.4, inches: 15.7, roughness: 0.5 },
}
type Pattern =
  | 'mulch'
  | 'meadow'
  | 'shadow'
  | 'shagreen'
  | 'tile'
  | 'stone'
  | 'pavers'
  | 'cork'
  | 'cedar'
  | 'drywall'
  | 'strands'
  | 'punched'
  | 'sunflower'
  | Sprig
  | Laid
  | `${Laid}Relief`
type Laid =
  | 'bond'
  | 'stack'
  | 'mosaic'
  | 'grid'
  | 'quartz'
  | 'outdoor'
  | 'bathMat'
  | 'shag'
  | 'palmPrint'
  | 'bandPrint'
  | 'patches'
  | 'floral'
  | 'shakes'
  | 'scrolls'
  | 'aggregate'
  | 'laps'
  | 'strings'
  | 'patioStone'
  | 'patioPebble'
const isLaid = (type: string): type is Laid | `${Laid}Relief` =>
  /^(bond|stack|mosaic|grid|quartz|outdoor|bathMat|shag|palmPrint|bandPrint|patches|floral|shakes|scrolls|aggregate|laps|strings|patioStone|patioPebble)(Relief)?$/.test(
    type,
  )
// Foliage drawn on a clear sheet, for plants the scans don't cover.
type Sprig = 'cedarSpray' | 'weeping'
const isSprig = (type: string): type is Sprig => type === 'cedarSpray' || type === 'weeping'
const isScan = (type: Pattern | Scan): type is Scan => Object.hasOwn(maps, type)

// Tile, printed cloth and stone tops. Relief sheets use the same layout with raised tile and low grout.
function laidPattern(type: Laid, relief: boolean, ctx: CanvasRenderingContext2D, size: number) {
  const rng = seeded(19)
  const paint = (r: number, g: number, b: number, height: number) =>
    (ctx.fillStyle = relief ? `rgb(${height},${height},${height})` : `rgb(${r},${g},${b})`)
  if (type === 'bond' || type === 'stack') {
    // Eight 4 x 12 tiles across 32 inches, two high.
    paint(217, 211, 198, 70)
    ctx.fillRect(0, 0, size, size)
    const w = size / 8,
      h = size / 2
    for (let c = 0; c < 8; c++)
      for (let r = -1; r < 3; r++) {
        const light = 0.965 + rng() * 0.07
        const y = r * h + (type === 'bond' && c % 2 ? h / 2 : 0)
        paint(186 * light, 192 * light, 192 * light, 205)
        ctx.fillRect(c * w + 1, y + 1.4, w - 2, h - 2.8)
      }
  } else if (type === 'mosaic') {
    paint(212, 206, 192, 60)
    ctx.fillRect(0, 0, size, size)
    const colours = [
      [170, 182, 183],
      [221, 219, 211],
      [196, 202, 198],
      [186, 196, 196],
      [208, 206, 197],
    ]
    const columns = 19,
      w = size / columns
    for (let c = 0; c < columns; c++) {
      let y = -rng() * 90
      while (y < size) {
        const h = 44 + rng() * 130
        const [r, g, b] = colours[Math.floor(rng() * colours.length)]
        paint(r, g, b, 175 + rng() * 60)
        ctx.fillRect(c * w + 1.6, y + 1.6, w - 3.2, h - 3.2)
        y += h
      }
    }
  } else if (type === 'grid') {
    paint(17, 48, 27, 128)
    ctx.fillRect(0, 0, size, size)
    paint(76, 131, 68, 128)
    for (let n = 0; n < 14; n++) {
      ctx.fillRect((n * size) / 14, 0, 4.2, size)
      ctx.fillRect(0, (n * size) / 14, size, 4.2)
    }
  } else if (type === 'quartz') {
    paint(238, 236, 230, 128)
    ctx.fillRect(0, 0, size, size)
    ctx.lineCap = 'round'
    for (let n = 0; n < 15; n++) {
      ctx.strokeStyle = `rgba(168,163,154,${0.08 + rng() * 0.2})`
      ctx.lineWidth = 0.6 + rng() * 2.4
      let x = rng() * size,
        y = rng() * size
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let j = 0; j < 12; j++) ctx.lineTo((x += rng() * 44 - 8), (y += rng() * 40 - 16))
      ctx.stroke()
    }
  } else if (type === 'outdoor') {
    paint(41, 70, 116, 128)
    ctx.fillRect(0, 0, size, size)
    for (const [at, thick, tone] of [
      [0.035, 0.012, 1],
      [0.062, 0.03, 0],
      [0.105, 0.012, 1],
    ]) {
      ctx.strokeStyle = tone ? 'rgb(203,190,158)' : 'rgb(92,120,158)'
      ctx.lineWidth = thick * size
      ctx.strokeRect(at * size * 0.75, at * size, size * (1 - at * 1.5), size * (1 - at * 2))
    }
  } else if (type === 'shakes') {
    // Eight courses of square-butt shingles, 64 by 40 in.
    paint(214, 214, 214, 150)
    ctx.fillRect(0, 0, size, size)
    const across = size / 64,
      course = size / 8
    for (let row = 0; row < 8; row++) {
      const edges = [rng() * 5]
      while (edges[edges.length - 1] < 57 + edges[0]) edges.push(edges[edges.length - 1] + 3.4 + rng() * 5.2)
      edges.push(64 + edges[0])
      const y = row * course
      for (let n = 1; n < edges.length; n++) {
        const t = 205 + rng() * 38,
          x = edges[n - 1] * across,
          w = (edges[n] - edges[n - 1]) * across
        const grain = Array.from({ length: 7 }, () => [rng(), rng()])
        for (const wrap of [0, -size]) {
          if (relief) {
            const slant = ctx.createLinearGradient(0, y, 0, y + course)
            slant.addColorStop(0, 'rgb(96,96,96)')
            slant.addColorStop(1, 'rgb(188,188,188)')
            ctx.fillStyle = slant
          } else paint(t, t, t, 0)
          ctx.fillRect(x + wrap, y, w, course)
          for (const [a, b] of grain) {
            ctx.fillStyle = relief ? 'rgba(0,0,0,0.05)' : `rgba(30,34,38,${0.03 + b * 0.07})`
            ctx.fillRect(x + wrap + a * w, y, 1 + b * 2, course)
          }
          paint(58, 60, 62, 20)
          ctx.fillRect(x + wrap, y, 1.5, course)
        }
      }
      // The shadow each course throws on the one below it.
      paint(74, 76, 79, 40)
      ctx.fillRect(0, y, size, 2.6)
    }
  } else if (type === 'laps') {
    // Eight four-inch reveals of bevel siding, eight feet long.
    const course = size / 8
    for (let row = 0; row < 8; row++) {
      const y = row * course,
        t = 226 + rng() * 14
      if (relief) {
        const slant = ctx.createLinearGradient(0, y, 0, y + course)
        slant.addColorStop(0, 'rgb(70,70,70)')
        slant.addColorStop(1, 'rgb(200,200,200)')
        ctx.fillStyle = slant
      } else paint(t, t, t, 0)
      ctx.fillRect(0, y, size, course)
      for (let n = 0; n < 46; n++) {
        const at = y + 5 + rng() * (course - 6)
        ctx.fillStyle = relief ? 'rgba(0,0,0,0.04)' : `rgba(32,36,40,${0.015 + rng() * 0.04})`
        ctx.fillRect(rng() * size - 60, at, 60 + rng() * 260, 1)
      }
      if (row % 3 === 1) {
        paint(120, 122, 125, 60)
        ctx.fillRect(rng() * size, y, 1.2, course)
      }
      paint(70, 73, 77, 24)
      ctx.fillRect(0, y, size, 3.6)
      paint(150, 152, 155, 60)
      ctx.fillRect(0, y + 3.6, size, 2.2)
    }
  } else if (type === 'strings') {
    // Stringy bark, about 21 in around by 30 in high: ridges that split and join as they climb.
    paint(116, 112, 108, 40)
    ctx.fillRect(0, 0, size, size)
    ctx.lineCap = 'round'
    for (let n = 0; n < 420; n++) {
      const x = rng() * size,
        y = rng() * size,
        long = 120 + rng() * 260,
        wide = 3 + rng() * 9,
        t = 0.72 + rng() * 0.5,
        sway = rng() * 6.28
      for (const pass of [0, 1]) {
        if (pass) paint(214 * t, 208 * t, 200 * t, 120 + t * 90)
        else paint(48, 44, 40, 18)
        ctx.strokeStyle = ctx.fillStyle
        ctx.lineWidth = pass ? wide * 0.66 : wide
        for (const [dx, dy] of [
          [0, 0],
          [size, 0],
          [-size, 0],
          [0, size],
          [0, -size],
        ]) {
          ctx.beginPath()
          for (let j = 0; j <= 8; j++)
            ctx.lineTo(
              x + dx + Math.sin(j * 0.5 + sway) * 3 + (pass ? -1 : 0.8),
              y + dy + (j / 8 - 0.5) * long,
            )
          ctx.stroke()
        }
      }
    }
    for (let n = 0; n < 2600; n++) {
      const t = rng()
      ctx.fillStyle = relief
        ? `rgba(0,0,0,${0.1 + t * 0.2})`
        : `rgba(${t > 0.5 ? '250,244,232' : '30,26,22'},${0.05 + rng() * 0.12})`
      ctx.fillRect(rng() * size, rng() * size, 1 + rng() * 1.5, 4 + rng() * 34)
    }
  } else if (type === 'aggregate') {
    // Washed pebbles in mortar, 30 in across.
    paint(104, 95, 82, 70)
    ctx.fillRect(0, 0, size, size)
    const stones = [
      [198, 182, 152],
      [168, 150, 122],
      [216, 206, 184],
      [142, 126, 104],
      [184, 178, 168],
      [128, 122, 114],
      [206, 176, 138],
    ]
    for (let n = 0; n < 3600; n++) {
      const [r, g, b] = stones[Math.floor(rng() * stones.length)]
      const t = 0.86 + rng() * 0.2,
        x = rng() * size,
        y = rng() * size,
        a = 3 + rng() * 4.4,
        turn = rng() * 3.14
      paint(r * t, g * t, b * t, 150 + rng() * 70)
      for (const [dx, dy] of [
        [0, 0],
        [size, 0],
        [0, size],
        [size, size],
      ]) {
        const [px, py] = [x > a * 2 ? x : x + dx, y > a * 2 ? y : y + dy]
        ctx.beginPath()
        ctx.ellipse(px, py, a, a * (0.62 + (n % 5) * 0.07), turn, 0, 6.29)
        ctx.fill()
      }
    }
  } else if (type === 'patioStone') {
    // Four paving stones each way, 18 by 12 in, worn at the edges, with moss in the joints between them.
    paint(70, 67, 54, 45)
    ctx.fillRect(0, 0, size, size)
    const w = size / 4,
      joint = size / 460
    const stones = [
      [176, 167, 150],
      [168, 160, 145],
      [182, 171, 151],
      [163, 157, 145],
      [173, 161, 141],
    ]
    for (let c = 0; c < 4; c++)
      for (let q = 0; q < 4; q++) {
        const [r, g, b] = stones[Math.floor(rng() * stones.length)]
        const t = 0.93 + rng() * 0.11
        paint(r * t, g * t, b * t, 190 + rng() * 22)
        ctx.fillRect(c * w + joint, q * w + joint * 1.5, w - joint * 2, w - joint * 3)
        if (relief) continue
        for (const [wide, strength] of [
          [9, 0.08],
          [4, 0.14],
        ]) {
          ctx.strokeStyle = `rgba(58,56,40,${strength})`
          ctx.lineWidth = wide
          ctx.strokeRect(c * w + joint, q * w + joint * 1.5, w - joint * 2, w - joint * 3)
        }
      }
    for (let n = 0; n < 15000; n++) {
      const t = rng()
      ctx.fillStyle = relief
        ? `rgba(${t > 0.5 ? '255,255,255' : '0,0,0'},0.13)`
        : t > 0.56
          ? `rgba(232,224,206,${0.08 + rng() * 0.16})`
          : `rgba(48,44,36,${0.08 + rng() * 0.18})`
      const a = 1 + rng() * 2.4
      ctx.fillRect(rng() * size, rng() * size, a, a * 1.4)
    }
    if (!relief)
      for (let n = 0; n < 420; n++) {
        const along = rng() * size,
          line = Math.floor(rng() * 5) * w + (rng() - 0.5) * 11
        const [x, y] = rng() < 0.5 ? [along, line] : [line, along]
        ctx.fillStyle = `rgba(92,96,56,${0.06 + rng() * 0.17})`
        ctx.beginPath()
        ctx.ellipse(x, y, 3 + rng() * 9, 2 + rng() * 6, rng() * 3.1, 0, 6.29)
        ctx.fill()
      }
  } else if (type === 'patioPebble') {
    // Small gray river pebbles set close together in concrete, 26 in across.
    paint(70, 71, 66, 60)
    ctx.fillRect(0, 0, size, size)
    const stones = [
      [116, 122, 122],
      [94, 101, 102],
      [142, 145, 140],
      [80, 85, 84],
      [158, 155, 144],
      [124, 112, 104],
      [130, 125, 110],
      [104, 108, 104],
    ]
    const inch = size / 26
    for (let n = 0; n < 4300; n++) {
      const [r, g, b] = stones[Math.floor(rng() * stones.length)]
      const t = 0.84 + rng() * 0.26,
        x = rng() * size,
        y = rng() * size,
        a = inch * (0.15 + rng() * 0.17),
        turn = rng() * 3.14
      paint(r * t, g * t, b * t, 150 + rng() * 80)
      for (const [dx, dy] of [
        [0, 0],
        [size, 0],
        [0, size],
        [size, size],
      ]) {
        ctx.beginPath()
        ctx.ellipse(
          x > a * 2 ? x : x + dx,
          y > a * 2 ? y : y + dy,
          a,
          a * (0.6 + (n % 5) * 0.08),
          turn,
          0,
          6.29,
        )
        ctx.fill()
      }
    }
  } else if (type === 'scrolls') {
    // Rubber mat: worn scrollwork around an oval, with the deck showing through the openings.
    paint(98, 70, 62, 40)
    ctx.fillRect(0, 0, size, size)
    const sx = size / 30,
      sy = size / 18
    const curl = (x: number, y: number, r: number, turn: number, dir: number) => {
      ctx.beginPath()
      for (let n = 0; n <= 26; n++) {
        const a = turn + dir * n * 0.27,
          q = r * (1 - n / 31)
        ctx.lineTo((x + q * Math.cos(a)) * sx, (y + q * Math.sin(a)) * sy)
      }
      ctx.stroke()
    }
    ctx.lineCap = 'round'
    for (const [wide, tone] of [
      [15, 'rgb(38,40,42)'],
      [6, 'rgb(84,80,79)'],
    ] as const) {
      ctx.lineWidth = wide
      ctx.strokeStyle = tone
      ctx.strokeRect(0.45 * sx, 0.45 * sy, 29.1 * sx, 17.1 * sy)
      for (let col = 0; col < 7; col++)
        for (let row = 0; row < 4; row++) {
          const x = 2.7 + col * 4.1,
            y = 2.7 + row * 4.2
          curl(x, y, 1.9, (col + row) * 1.6, (col + row) % 2 ? 1 : -1)
          curl(x + 1.5, y + 1.7, 1.2, col * 2.2 + row, (col + row) % 2 ? -1 : 1)
        }
    }
    ctx.fillStyle = 'rgb(40,42,44)'
    ctx.beginPath()
    ctx.ellipse(15 * sx, 9 * sy, 8.4 * sx, 2.75 * sy, 0, 0, 6.29)
    ctx.fill()
    ctx.lineWidth = 5
    ctx.strokeStyle = 'rgb(86,82,80)'
    ctx.stroke()
    ctx.save()
    ctx.translate(15 * sx, 9.1 * sy)
    ctx.scale(sx / sy, 1)
    ctx.fillStyle = 'rgb(96,92,90)'
    ctx.font = `600 ${2.5 * sy}px Georgia, serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('WELCOME', 0, 0)
    ctx.restore()
  } else if (type === 'floral') {
    // Rows of small orange flowers on off-white cotton, two feet to a repeat.
    const inch = size / 24
    paint(226, 220, 207, 128)
    ctx.fillRect(0, 0, size, size)
    for (let row = 0; row < 8; row++)
      for (let n = 0; n < 8; n++) {
        const x = (n * 3 + (row % 2) * 1.5 + 0.7) * inch,
          y = (row * 3 + 1.5) * inch
        paint(...(((row + n) % 3 ? [196, 98, 58] : [170, 74, 48]) as [number, number, number]), 128)
        for (let petal = 0; petal < 5; petal++) {
          const a = petal * 1.257 + rng() * 0.5
          ctx.beginPath()
          ctx.ellipse(
            x + Math.cos(a) * 0.55 * inch,
            y + Math.sin(a) * 0.55 * inch,
            0.52 * inch,
            0.34 * inch,
            a,
            0,
            7,
          )
          ctx.fill()
        }
        paint(120, 112, 78, 128)
        ctx.fillRect(x - 0.12 * inch, y + 0.8 * inch, 0.24 * inch, 0.8 * inch)
        paint(232, 196, 120, 128)
        ctx.beginPath()
        ctx.arc(x, y, 0.26 * inch, 0, 7)
        ctx.fill()
      }
  } else if (type === 'patches') {
    // Soft blue-gray cloth. Indigo bands run right across it, with faint gray blocks between them.
    const inch = size / 48
    const block = (x: number, y: number, w: number, h: number, tone: [number, number, number]) => {
      const t = rng() * 8 - 4
      paint(tone[0] + t, tone[1] + t, tone[2] + t, 128)
      ctx.fillRect(x * inch, y * inch, w * inch, h * inch)
    }
    block(0, 0, 48, 48, [148, 153, 166])
    for (const y of [0, 24]) {
      block(0, y + 1.9, 48, 3, [161, 166, 178])
      block(0, y, 48, 1.9, [87, 87, 106])
      block(0, y + 10, 48, 1.6, [93, 93, 112])
      for (let n = 0; n < 4; n++) {
        const x = n * 12 + rng() * 2
        block(x + 1.6, y + 5.2, 5.6, 3.9, [118, 122, 135])
        block(x + 1, y + 14, 6.6, 5.2, [121, 125, 138])
        block(x + 8.4, y + 15, 2.8, 3.2, [163, 168, 180])
        if (n % 2) block(n * 12, y + 20.4, 12, 1.2, [128, 132, 146])
      }
    }
  } else if (type === 'shag') {
    // Long pile lying in loose swirls: dark between the strands, pale where they catch the light.
    ctx.fillStyle = 'rgb(24, 38, 58)'
    ctx.fillRect(0, 0, size, size)
    ctx.lineCap = 'round'
    const strand = size / 170
    for (let n = 0; n < 15000; n++) {
      const x = rng() * size,
        y = rng() * size
      const lie = Math.sin(x / 71) + Math.cos(y / 57) + Math.sin((x + y) / 93) + (rng() - 0.5) * 1.5
      const t = (n / 15000) * 0.5 + rng() * 0.55 + 0.12 * Math.sin(x / 47) * Math.cos(y / 61)
      ctx.strokeStyle = `rgb(${24 + 62 * t}, ${40 + 78 * t}, ${62 + 96 * t})`
      ctx.lineWidth = strand * (0.6 + rng() * 0.7)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + Math.cos(lie) * strand * 5, y + Math.sin(lie) * strand * 5)
      ctx.stroke()
    }
  } else if (type === 'palmPrint') {
    paint(232, 228, 214, 128)
    ctx.fillRect(0, 0, size, size)
    for (let n = 0; n < 11; n++) {
      const x = rng() * size,
        y = rng() * size,
        turn = rng() * 6.28
      for (let j = -5; j <= 5; j++) {
        if (n % 2) paint(66, 110, 72, 128)
        else paint(104, 142, 84, 128)
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(turn + j * 0.24)
        ctx.beginPath()
        ctx.ellipse(0, -62, 7, 58 - Math.abs(j) * 4, 0, 0, 6.29)
        ctx.fill()
        ctx.restore()
      }
    }
  } else if (type === 'bandPrint') {
    paint(222, 214, 196, 128)
    ctx.fillRect(0, 0, size, size)
    ctx.save()
    ctx.translate(size / 2, size / 2)
    ctx.rotate(0.72)
    for (const [at, thick, r, g, b] of [
      [-300, 90, 92, 158, 160],
      [-196, 34, 34, 47, 84],
      [-120, 60, 206, 148, 62],
      [-40, 26, 34, 47, 84],
      [22, 84, 116, 176, 172],
      [128, 30, 206, 148, 62],
      [186, 96, 40, 92, 104],
    ]) {
      paint(r, g, b, 128)
      ctx.fillRect(-size, at, size * 2, thick)
    }
    ctx.restore()
  } else {
    paint(228, 222, 206, 128)
    ctx.fillRect(0, 0, size, size)
    paint(38, 74, 40, 200)
    for (let n = 0; n < 4; n++) ctx.fillRect(0, size * (0.2 + n * 0.042), size, size * 0.02)
    paint(28, 38, 84, 210)
    ctx.fillRect(size * 0.2, size * 0.58, size * 0.62, size * 0.055)
  }
}

// The stem starts at the foot of the sheet, where the spray joins its branch.
function sprig(type: Sprig, ctx: CanvasRenderingContext2D, size: number) {
  const rng = seeded(73)
  ctx.lineCap = 'round'
  if (type === 'cedarSpray') {
    // Flat fronds of overlapping scales, each side shoot shorter than the last.
    const shoot = (x: number, y: number, angle: number, length: number, depth: number) => {
      const steps = Math.ceil(length / 9)
      let a = angle
      for (let n = 0; n < steps; n++) {
        const t = n / steps
        a += (rng() - 0.5) * 0.07 + (depth ? 0 : 0.004)
        const nx = x + Math.sin(a) * 9,
          ny = y - Math.cos(a) * 9
        const light = 0.6 + 0.42 * t + rng() * 0.3
        ctx.strokeStyle =
          depth === 0 && t < 0.4
            ? 'rgb(88,70,48)'
            : `rgb(${(68 * light) | 0},${(94 * light) | 0},${(50 * light) | 0})`
        ctx.lineWidth = depth === 0 ? 4 - 1.4 * t : depth === 1 ? 4 - 1.2 * t : 3.6 - 1 * t
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(nx, ny)
        ctx.stroke()
        x = nx
        y = ny
        // Side shoots leave by turns, and hang a little unevenly.
        if (depth < 2 && n > (depth ? 0 : 1) && (depth || n % 2 === 0))
          for (const side of depth ? [n % 2 ? 1 : -1] : [-1, 1])
            shoot(
              x,
              y,
              a + side * (0.62 + rng() * 0.24 - 0.2 * t),
              (depth ? 20 : 78) * (1 - t * 0.72) * (0.62 + rng() * 0.55),
              depth + 1,
            )
      }
    }
    // One twig carries several of these fronds, so a single sheet never reads as one big leaf.
    const stem = (t: number): [number, number] => [
      size * (0.5 + 0.09 * Math.sin(t * 4.2)),
      size * (0.99 - 0.9 * t),
    ]
    ctx.strokeStyle = 'rgb(84,66,46)'
    ctx.lineWidth = 5
    ctx.beginPath()
    for (let n = 0; n <= 20; n++) ctx.lineTo(...stem(n / 22))
    ctx.stroke()
    for (let n = 0; n < 15; n++) {
      const t = 0.12 + (0.86 * n) / 14
      const side = n % 2 ? 1 : -1
      const [x, y] = stem(Math.min(t, 0.95))
      shoot(
        x,
        y,
        n === 14 ? 0.1 : side * (0.95 - 0.5 * t + rng() * 0.35),
        size * (0.3 + rng() * 0.14) * (1.12 - 0.35 * t),
        0,
      )
    }
    return
  }
  // Three long weeping twigs with narrow, pointed leaves hanging from both sides.
  for (const [x0, long] of [
    [0.3, 0.94],
    [0.52, 1],
    [0.74, 0.86],
  ]) {
    const x = (y: number) => x0 * size + 9 * Math.sin(y / 71 + x0 * 9)
    ctx.strokeStyle = 'rgb(88,66,46)'
    ctx.lineWidth = 3
    ctx.beginPath()
    for (let y = 0; y < size * long - 26; y += 8) ctx.lineTo(x(y), size - y)
    ctx.stroke()
    for (let y = 14; y < size * long - 30; y += 15) {
      const side = Math.round(y / 15) % 2 ? 1 : -1
      const length = 44 + rng() * 24,
        turn = side * (0.35 + rng() * 0.6)
      const light = 0.76 + rng() * 0.5
      ctx.save()
      ctx.translate(x(y), size - y)
      ctx.rotate(turn)
      ctx.fillStyle = `rgb(${(92 * light) | 0},${(116 * light) | 0},${(54 * light) | 0})`
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(11, -length * 0.42, 0, -length)
      ctx.quadraticCurveTo(-11, -length * 0.42, 0, 0)
      ctx.fill()
      ctx.restore()
    }
  }
}

function makeTexture(type: Pattern, w: number, d: number) {
  const canvas = document.createElement('canvas')
  const size = type === 'shadow' ? 128 : 512
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const rng = seeded(42)
  const fill = (tone: Tone, m = 1) => (ctx.fillStyle = color(tone).multiplyScalar(m).getStyle())
  if (type === 'shadow') {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    for (const [at, a] of [
      [0, 0.55],
      [0.5, 0.35],
      [0.82, 0.09],
      [1, 0],
    ])
      grad.addColorStop(at, `rgba(${swatches.black.join(',')},${a})`)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
  } else if (type === 'drywall') {
    fill('gypsum', 1.02)
    ctx.fillRect(0, 0, size, size)
    // Joint compound over the seams and screws, thin at the edges and never quite straight.
    const mud = (alpha: number) => (ctx.fillStyle = `rgba(214,209,196,${alpha})`)
    const drift = () => {
      const [a, b, c] = [rng() * 6, rng() * 6, rng() * 6]
      return (t: number) =>
        0.5 * Math.sin(t * 0.0245 + a) + 0.3 * Math.sin(t * 0.0613 + b) + 0.2 * Math.sin(t * 0.147 + c)
    }
    for (const n of [0, 256, 512])
      for (const upright of [true, false]) {
        const left = drift(),
          right = drift()
        for (const [grow, alpha] of [
          [1.3, 0.3],
          [1, 0.45],
          [0.72, 0.6],
        ]) {
          mud(alpha)
          const half = (upright ? 9 : 15) * grow
          for (let j = 0; j < size; j += 2) {
            const from = n - half - left(j) * 4,
              to = n + half + right(j) * 4
            if (upright) ctx.fillRect(from, j, to - from, 2)
            else ctx.fillRect(j, from, 2, to - from)
          }
        }
        if (upright) continue
        for (let j = 20; j < size; j += 85)
          for (const y of [n + 48, n + 104]) {
            for (const [r, alpha] of [
              [9, 0.25],
              [7, 0.45],
              [4.6, 0.6],
            ]) {
              mud(alpha)
              ctx.beginPath()
              ctx.ellipse(j + rng() * 3, y + rng() * 4, r * 0.8, r * (1 + rng() * 0.7), rng() * 0.4, 0, 6.29)
              ctx.fill()
            }
          }
      }
  } else if (type === 'punched') {
    // A round steel grille seen whole: a plain rim around rows of small holes, darkest over the driver.
    fill('white', 0.74)
    ctx.fillRect(0, 0, size, size)
    const middle = size / 2,
      pitch = size / 54
    for (let row = 0; row < 63; row++)
      for (let n = 0; n < 55; n++) {
        const x = (n + (row % 2) / 2) * pitch,
          y = row * pitch * 0.866
        const out = Math.hypot(x - middle, y - middle) / middle
        if (out > 0.94) continue
        const shade = out < 0.13 ? 104 : out < 0.78 ? 66 : 92
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`
        ctx.beginPath()
        ctx.arc(x, y, pitch * 0.33, 0, 6.29)
        ctx.fill()
      }
  } else if (type === 'sunflower') {
    // Small round holes in spirals, from the edge of a button out to the corners.
    fill('white')
    ctx.fillRect(0, 0, size, size)
    ctx.fillStyle = 'rgb(84,84,88)'
    for (let n = 230; n < 2700; n++) {
      const r = 0.0138 * Math.sqrt(n) * size,
        a = n * 2.39996
      ctx.beginPath()
      ctx.arc(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r, size * 0.0062, 0, 6.29)
      ctx.fill()
    }
  } else if (type === 'strands') {
    // Oriented strand board: long flat flakes pressed together, mostly along the sheet.
    fill('sheathing')
    ctx.fillRect(0, 0, size, size)
    for (let n = 0; n < 3400; n++) {
      ctx.save()
      ctx.translate(rng() * size, rng() * size)
      ctx.rotate((rng() - 0.5) * (rng() < 0.75 ? 0.9 : 3.1))
      fill('sheathing', rng() < 0.12 ? 0.5 : 0.74 + rng() * 0.5)
      ctx.globalAlpha = 0.4 + rng() * 0.55
      ctx.fillRect(0, 0, 9 + rng() * 34, 2 + rng() * 8)
      ctx.restore()
    }
  } else if (type === 'mulch') {
    fill('espresso', 0.8)
    ctx.fillRect(0, 0, size, size)
    const chips = ['walnut', 'bark', 'espresso', 'soil', 'flooring', 'mocha'] as const
    for (let n = 0; n < 14500; n++) {
      ctx.save()
      ctx.translate(rng() * size, rng() * size)
      ctx.rotate(rng() * Math.PI)
      const length = 3 + rng() * 14
      fill(chips[n % chips.length], 0.5 + rng() * 0.83)
      ctx.fillRect(-length / 2, -1.2, length, 1.4 + rng() * 2.4)
      ctx.restore()
    }
  } else if (type === 'shagreen') {
    fill('oat', 0.74)
    ctx.fillRect(0, 0, size, size)
    for (let row = 0; row < 84; row++) {
      for (let col = 0; col < 80; col++) {
        const x = ((col + (row % 2) * 0.5 + rng() * 0.3) * size) / 80
        const y = ((row + 0.4 + rng() * 0.3) * size) / 84
        fill('porcelain', 0.65 + rng() * 0.6)
        ctx.beginPath()
        ctx.ellipse(x, y, 2.1 + rng(), 2.2 + rng(), rng() * Math.PI, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else if (type === 'meadow') {
    fill('natural')
    ctx.fillRect(0, 0, size, size)
    for (const [y, tone] of [
      [0, 'golden'],
      [59, 'ivory'],
      [81, 'natural'],
      [295, 'glass'],
      [325, 'ivory'],
      [344, 'oat'],
      [379, 'ivory'],
      [386, 'walnut'],
      [467, 'oat'],
    ] as const) {
      ctx.fillStyle = color(tone)
        .lerp(color('ivory'), tone === 'walnut' ? 0.28 : 0.12)
        .getStyle()
      ctx.beginPath()
      ctx.moveTo(0, size)
      for (let x = 0; x <= size; x += 4)
        ctx.lineTo(x, y + Math.sin(x * 0.029 + y) * 4 + Math.cos(x * 0.067) * 2 + rng() * 2)
      ctx.lineTo(size, size)
      ctx.fill()
    }
  } else if (isSprig(type)) {
    sprig(type, ctx, size)
  } else if (isLaid(type)) {
    laidPattern(type.replace('Relief', '') as Laid, type.endsWith('Relief'), ctx, size)
  } else {
    const tone = type === 'tile' ? 'ivory' : type
    fill(tone)
    ctx.fillRect(0, 0, size, size)
    if (type === 'tile' || type === 'stone' || type === 'pavers' || type === 'cork') {
      for (let x = 0; x < 512; x += 128)
        for (let y = 0; y < 512; y += 128) {
          fill(tone, 0.86 + rng() * 0.11)
          ctx.fillRect(x, y, type === 'cork' ? 127 : 126, type === 'cork' ? 127 : 126)
        }
    }
    if (type === 'cedar' || type === 'cork') {
      for (let n = 0; n < 13000; n++) {
        fill(rng() < 0.52 ? 'walnut' : 'ash')
        ctx.globalAlpha = rng() * 0.38
        ctx.fillRect(rng() * size, rng() * size, 1 + rng() * (type === 'cedar' ? 11 : 2), 1 + rng() * 2)
      }
    }
  }
  if (type !== 'shadow' && !isSprig(type) && !type.endsWith('Relief')) {
    const data = ctx.getImageData(0, 0, size, size)
    const intensity =
      type === 'meadow' ? 38 : type === 'outdoor' || type === 'bathMat' ? 26 : isLaid(type) ? 5 : 12
    for (let i = 0; i < data.data.length; i += 4) {
      const noise = (rng() - 0.5) * intensity
      for (let c = 0; c < 3; c++) data.data[i + c] += noise
    }
    ctx.putImageData(data, 0, 0)
  }
  const tex = new T.CanvasTexture(canvas)
  if (!type.endsWith('Relief')) tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(w, d)
  tex.anisotropy = 4
  return tex
}

export class Kit {
  // Seconds on the clock of a fire, and what it lights.
  readonly burn = { value: 0 }
  readonly fires: T.Object3D[] = []
  private readonly repaint?: () => void
  private readonly report?: (reason: string) => void
  readonly tabletWalk: boolean
  // Parts are measured and textured at their real size when the walk is assembled.
  readonly trueScale: boolean
  // Bounced light is stored for these rooms, so paint needs no added glow of its own.
  baked = false
  // Roofs that yard trees have to keep clear of: the lowest height for a branch at a point.
  roofAt?: (x: number, z: number) => number
  constructor(
    repaint?: () => void,
    report?: (reason: string) => void,
    tabletWalk = false,
    trueScale = false,
  ) {
    this.trueScale = trueScale
    this.repaint = repaint
    this.report = report
    this.tabletWalk = tabletWalk
  }
  meshes = new Map<string, T.BufferGeometry>()
  instances = new Set<T.InstancedMesh>()
  shades = new Map<string, T.Material>()
  textures = new Map<string, T.Texture>()
  // Scans still being decoded.
  loading = 0
  texture(type: Pattern | Scan, x = 1, z = 1, upright = false) {
    const key = `${type}:${x}:${z}:${upright}`
    if (!this.textures.has(key)) {
      if (isScan(type)) {
        this.loading++
        const tex = new T.TextureLoader().load(
          maps[type],
          () => {
            this.loading--
            if (this.textures.has(key)) this.repaint?.()
          },
          undefined,
          () => {
            if (this.textures.has(key)) this.report?.(`Unable to load the bundled ${type} texture.`)
          },
        )
        if (!type.endsWith('N')) tex.colorSpace = T.SRGBColorSpace
        if (type === 'studioLight' || type === 'daylight') tex.mapping = T.EquirectangularReflectionMapping
        else {
          tex.wrapS = tex.wrapT = T.RepeatWrapping
          tex.repeat.set(x, z)
          if (upright) tex.rotation = Math.PI / 2
          tex.anisotropy = this.tabletWalk ? 2 : 4
        }
        this.textures.set(key, tex)
      } else this.textures.set(key, makeTexture(type, x, z))
    }
    return this.textures.get(key)!
  }
  floor(finish: Room['floor']) {
    if (finish === 'deck') return this.mat('teak')
    const key = 'floor-' + finish
    if (!this.shades.has(key)) {
      const scans: Record<typeof finish, [Scan | Pattern, Scan, number, number, Tone, number]> = {
        wood: ['planks', 'planksN', 67, 0.25, 'oak', 0.55],
        walnut: ['strips', 'stripsN', 54, 0.35, 'white', 0.4],
        media: ['planks', 'planksN', 67, 0.22, 'natural', 0.5],
        carpet: ['carpet', 'carpetN', 28, 0.46, 'white', 0.96],
        grass: ['grass', 'grassN', 92, 0.63, 'white', 1],
        concrete: ['paving', 'pavingN', 82, 0.53, 'white', 0.88],
        mulch: ['mulch', 'barkN', 65, 0.96, 'white', 1],
        tile: ['tile', 'plasterN', 48, 0.24, 'white', 0.55],
        stone: ['stone', 'stoneN', 48, 0.31, 'white', 0.79],
        pavers: ['pavers', 'pavingN', 96, 0.42, 'white', 0.87],
        cork: ['cork', 'weaveN', 72, 0.42, 'white', 0.77],
        cedar: ['cedar', 'grainN', 72, 0.46, 'white', 0.81],
        plankTile: ['plankTile', 'plankTileN', 50, 0.5, 'white', 0.55],
        aggregate: ['aggregate', 'pavingN', 30, 0.6, 'aggregate', 0.95],
        gravel: ['aggregate', 'pavingN', 54, 0.9, 'aggregate', 1],
        softPlank: ['softPlank', 'plankTileN', 48, 0.45, 'white', 0.6],
      }
      const [map, normal, size, strength, tone, roughness] = scans[finish]
      this.shades.set(
        key,
        new T.MeshStandardMaterial({
          color: color(tone),
          roughness,
          map: this.texture(map, 1 / size, 1 / size),
          normalMap: this.texture(normal, 1 / size, 1 / size),
          normalScale: new T.Vector2(strength, strength),
        }),
      )
    }
    return this.shades.get(key)!
  }
  ceiling(tone: Tone) {
    if (tone !== 'plaster' && tone !== 'adirondack' && tone !== 'trim') return this.mat(tone)
    const key = tone + '-ceiling'
    if (!this.shades.has(key)) {
      // Counter the brown floor bounce on downward faces without changing the base paint.
      const paint = this.mat(tone).clone()
      if (paint instanceof T.MeshStandardMaterial) {
        this.drywall(paint)
        paint.roughness = 0.82
        if (this.baked) paint.emissiveIntensity = 0
        else if (tone === 'adirondack') {
          // Cancel the warm floor bounce so the ceiling keeps the same blue as the walls.
          paint.color.multiply(new T.Color(0.82, 1.02, 1.34))
          paint.emissive = color(tone)
          paint.emissiveIntensity = 0.1
        } else {
          paint.emissive = color('daylight')
          paint.emissiveIntensity = 0.217
        }
      }
      this.shades.set(key, paint)
    }
    return this.shades.get(key)!
  }
  // Sky light falls straight down a skylight well, so its painted sides read brighter than the room.
  well(tone: Tone) {
    const key = tone + '-well'
    if (!this.shades.has(key)) {
      const paint = this.mat(tone).clone()
      if (paint instanceof T.MeshStandardMaterial && !this.baked) {
        paint.emissive = color(tone).lerp(color('daylight'), 0.12)
        paint.emissiveIntensity = 0.46
      }
      this.shades.set(key, paint)
    }
    return this.shades.get(key)!
  }
  clearGlass() {
    if (!this.shades.has('clear-glass'))
      this.shades.set(
        'clear-glass',
        new T.MeshStandardMaterial({
          color: color('porcelain'),
          roughness: 0.04,
          transparent: true,
          opacity: 0.032,
          depthWrite: false,
          side: T.DoubleSide,
          envMapIntensity: 2.4,
        }),
      )
    return this.shades.get('clear-glass')!
  }
  // Draws nothing, but keeps the sun off what is behind it.
  unseen() {
    if (!this.shades.has('unseen'))
      this.shades.set(
        'unseen',
        new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }),
      )
    return this.shades.get('unseen')!
  }
  // By day a small window is dark from outside. This is only that side of it: from inside it is clear.
  dimGlass() {
    if (!this.shades.has('dim-glass'))
      this.shades.set(
        'dim-glass',
        new T.MeshStandardMaterial({
          color: color('slate'),
          roughness: 0.03,
          metalness: 0.35,
          transparent: true,
          opacity: 0.93,
          depthWrite: false,
          envMapIntensity: 2.6,
        }),
      )
    return this.shades.get('dim-glass')!
  }
  insectScreen() {
    if (!this.shades.has('insect-screen'))
      this.shades.set(
        'insect-screen',
        new T.MeshStandardMaterial({
          color: color('steel'),
          roughness: 1,
          transparent: true,
          opacity: 0.3,
          depthWrite: false,
        }),
      )
    return this.shades.get('insect-screen')!
  }
  clearBulb() {
    if (!this.shades.has('clear-bulb'))
      this.shades.set(
        'clear-bulb',
        new T.MeshStandardMaterial({ color: color('platinum'), roughness: 0.07, envMapIntensity: 2.2 }),
      )
    return this.shades.get('clear-bulb')!
  }
  awning() {
    if (!this.shades.has('awning')) {
      const cloth = this.mat('natural', true).clone()
      if (cloth instanceof T.MeshStandardMaterial) {
        cloth.side = T.DoubleSide
        cloth.color.lerp(color('rose'), 0.17)
      }
      this.shades.set('awning', cloth)
    }
    return this.shades.get('awning')!
  }
  sky() {
    if (!this.shades.has('sky-pane'))
      this.shades.set('sky-pane', new T.MeshBasicMaterial({ color: color('daylight') }))
    return this.shades.get('sky-pane')!
  }
  masonry(finish: 'split' | 'garden' | 'tumbled' | 'facet' | 'round' | 'stack' = 'split') {
    if (finish !== 'split' && finish !== 'stack') {
      if (!this.shades.has('garden-block'))
        this.shades.set(
          'garden-block',
          new T.MeshStandardMaterial({
            map: this.texture('paving', 0.6, 0.6),
            normalMap: this.texture('stoneN', 1.4, 1.4),
            normalScale: new T.Vector2(0.34, 0.34),
            vertexColors: true,
            roughness: 1,
          }),
        )
      return this.shades.get('garden-block')!
    }
    if (!this.shades.has('masonry'))
      this.shades.set(
        'masonry',
        new T.MeshStandardMaterial({
          map: this.texture('stoneGrain'),
          normalMap: this.texture('stoneN'),
          normalScale: new T.Vector2(0.95, 0.95),
          color: color('stone'),
          roughness: 0.98,
          vertexColors: true,
        }),
      )
    return this.shades.get('masonry')!
  }
  butcherBlock() {
    if (!this.shades.has('butcher'))
      this.shades.set(
        'butcher',
        new T.MeshStandardMaterial({
          map: this.texture('block'),
          color: new T.Color(0.64, 0.66, 0.84),
          normalMap: this.texture('grainN'),
          normalScale: new T.Vector2(0.25, 0.25),
          roughness: 0.39,
        }),
      )
    if (this.trueScale) this.shades.get('butcher')!.userData.inches = 44
    return this.shades.get('butcher')!
  }
  // Glazed wall tile and the glass-and-marble strip mosaic.
  wallTile(type: 'bond' | 'stack' | 'mosaic', shade = 1) {
    const key = `tile-${type}-${shade}`
    if (!this.shades.has(key))
      this.shades.set(
        key,
        new T.MeshStandardMaterial({
          map: this.texture(type),
          bumpMap: this.texture(`${type}Relief`),
          bumpScale: 0.6,
          color: new T.Color(shade, shade, shade),
          roughness: type === 'mosaic' ? 0.24 : 0.14,
          envMapIntensity: 1.15,
        }),
      )
    return this.shades.get(key)!
  }
  // Painted cedar on the outside walls: five-inch courses of shingles, or bevel siding with a
  // four-inch reveal. UVs are in inches.
  cladding(type: 'shakes' | 'laps', tone: Tone = 'siding') {
    const key = tone === 'siding' ? type : `${type}-${tone}`
    if (!this.shades.has(key)) {
      const [w, h] = type === 'shakes' ? [64, 40] : [96, 32]
      const boards = new T.MeshStandardMaterial({
        map: this.texture(type, 1 / w, 1 / h),
        bumpMap: this.texture(`${type}Relief`, 1 / w, 1 / h),
        bumpScale: 1.1,
        color: color(tone),
        roughness: 0.96,
      })
      // It faces the weather, however close behind it a room lies.
      boards.userData.daylight = true
      this.shades.set(key, boards)
    }
    return this.shades.get(key)!
  }
  doormat() {
    if (!this.shades.has('doormat'))
      this.shades.set(
        'doormat',
        new T.MeshStandardMaterial({ map: this.texture('scrolls'), roughness: 0.92 }),
      )
    return this.shades.get('doormat')!
  }
  curtain(type: 'grid' | 'patches' | 'floral') {
    const key = `curtain-${type}`
    if (!this.shades.has(key)) {
      this.shades.set(
        key,
        new T.MeshStandardMaterial({
          map: this.texture(type),
          roughness: type === 'grid' ? 0.42 : 0.95,
          side: T.DoubleSide,
        }),
      )
    }
    return this.shades.get(key)!
  }
  quartz() {
    if (!this.shades.has('quartz'))
      this.shades.set(
        'quartz',
        new T.MeshStandardMaterial({ map: this.texture('quartz'), roughness: 0.16, envMapIntensity: 1.05 }),
      )
    return this.shades.get('quartz')!
  }
  leafage(species: 'philodendron' | 'ficus' | 'birdsnest' | 'calathea') {
    const key = `leafage-${species}`
    if (!this.shades.has(key))
      this.shades.set(
        key,
        new T.MeshStandardMaterial({
          map: this.texture(species),
          side: T.DoubleSide,
          shadowSide: T.DoubleSide,
          roughness: 0.55,
        }),
      )
    return this.shades.get(key)!
  }
  printed(type: 'outdoor' | 'bathMat' | 'shag' | 'palmPrint' | 'bandPrint') {
    const key = `printed-${type}`
    if (!this.shades.has(key))
      this.shades.set(
        key,
        new T.MeshStandardMaterial({
          map: this.texture(type),
          normalMap: this.texture(type === 'bathMat' || type === 'shag' ? 'terryN' : 'weaveN', 6, 6),
          normalScale: new T.Vector2(0.7, 0.7),
          roughness: 1,
        }),
      )
    return this.shades.get(key)!
  }
  tumbler(tint: number) {
    const key = `tumbler-${tint}`
    if (!this.shades.has(key))
      this.shades.set(
        key,
        new T.MeshStandardMaterial({
          color: tint ? new T.Color(0.3, 0.46, 0.44) : new T.Color(0.05, 0.12, 0.34),
          roughness: 0.08,
          transparent: true,
          opacity: tint ? 0.26 : 0.6,
          depthWrite: false,
          side: T.DoubleSide,
          envMapIntensity: 1.8,
        }),
      )
    return this.shades.get(key)!
  }
  pebble(size: number) {
    const key = `pebble-${size}`
    if (!this.shades.has(key))
      this.shades.set(
        key,
        new T.MeshStandardMaterial({
          map: this.texture('pebbles', size, size),
          normalMap: this.texture('stoneN', size, size),
          roughness: 0.99,
        }),
      )
    return this.shades.get(key)!
  }
  foliage(type: 'blade' | 'leaves' | 'firSpray' | Sprig) {
    if (!this.shades.has(type))
      this.shades.set(
        type,
        new T.MeshStandardMaterial({
          map: this.texture(type),
          side: T.DoubleSide,
          alphaTest: 0.42,
          roughness: 0.91,
          color: this.baked && type === 'blade' ? new T.Color(0.62, 0.66, 0.6) : color('white'),
          emissive: color('pine'),
          emissiveIntensity: this.baked && type === 'blade' ? 0.02 : type === 'blade' ? 0.17 : 0.07,
          shadowSide: T.DoubleSide,
        }),
      )
    return this.shades.get(type)!
  }
  // Bare strand board, on shapes that carry their own size.
  sheathing() {
    if (!this.shades.has('strands'))
      this.shades.set(
        'strands',
        new T.MeshStandardMaterial({ map: this.texture('strands'), roughness: 0.92 }),
      )
    return this.shades.get('strands')!
  }
  // Bare boards outdoors. Each one carries its own color, so a single material serves fences, decks and chairs.
  lumber() {
    if (!this.shades.has('lumber'))
      this.shades.set(
        'lumber',
        new T.MeshStandardMaterial({
          map: this.texture('grain'),
          normalMap: this.texture('grainN'),
          normalScale: new T.Vector2(0.3, 0.3),
          vertexColors: true,
          roughness: 0.87,
        }),
      )
    return this.shades.get('lumber')!
  }
  // Bark in long strings, as on a cedar, or a scan of furrowed, mossy bark. The tree adds its own color.
  bark(type: 'strings' | 'furrows') {
    const key = `bark-${type}`
    if (!this.shades.has(key))
      this.shades.set(
        key,
        type === 'furrows'
          ? new T.MeshStandardMaterial({
              map: this.texture('bark'),
              normalMap: this.texture('barkN'),
              normalScale: new T.Vector2(1.5, 1.5),
              vertexColors: true,
              roughness: 1,
            })
          : new T.MeshStandardMaterial({
              map: this.texture(type),
              bumpMap: this.texture(`${type}Relief`),
              bumpScale: 2.2,
              vertexColors: true,
              roughness: 1,
            }),
      )
    return this.shades.get(key)!
  }
  // Single blades standing in the lawn, lit like the ground they grow from.
  sward() {
    if (!this.shades.has('sward'))
      this.shades.set(
        'sward',
        new T.MeshStandardMaterial({
          color: new T.Color(0.16, 0.225, 0.062),
          roughness: 1,
          side: T.DoubleSide,
        }),
      )
    return this.shades.get('sward')!
  }
  // Lawn and mulch over uneven ground, with worn and damp patches stored on the surface itself.
  turf(type: 'grass' | 'mulch') {
    const key = `turf-${type}`
    if (!this.shades.has(key)) {
      const [size, normal, relief] =
        type === 'grass' ? ([92, 'grassN', 0.7] as const) : ([58, 'barkN', 0.9] as const)
      this.shades.set(
        key,
        new T.MeshStandardMaterial({
          map: this.texture(type, 1 / size, 1 / size),
          normalMap: this.texture(normal, 1 / size, 1 / size),
          normalScale: new T.Vector2(relief, relief),
          vertexColors: true,
          roughness: 1,
        }),
      )
    }
    return this.shades.get(key)!
  }
  // Worn paving outdoors. Damp, moss and the dry strip beside the house are stored on the sheet itself.
  paving(type: 'aggregate' | 'pavers' | 'river' | 'washed') {
    const key = `paving-${type}`
    if (!this.shades.has(key)) {
      // The stones are 18 by 12 in, with their long side across the house.
      // Loose river rock is the same pebbles, over an inch across.
      const [sheet, wide, deep, relief] = (
        {
          pavers: ['patioStone', 72, 48, 0.7],
          aggregate: ['patioPebble', 26, 26, 0.7],
          river: ['patioPebble', 74, 74, 2.4],
          // The front walk and the driveway.
          washed: ['aggregate', 30, 30, 0],
        } as const
      )[type]
      this.shades.set(
        key,
        new T.MeshStandardMaterial({
          map: this.texture(sheet, 1 / wide, 1 / deep),
          ...(relief
            ? { bumpMap: this.texture(`${sheet}Relief`, 1 / wide, 1 / deep), bumpScale: relief }
            : {
                normalMap: this.texture('pavingN', 1 / wide, 1 / deep),
                normalScale: new T.Vector2(0.6, 0.6),
              }),
          vertexColors: true,
          roughness: 0.96,
        }),
      )
    }
    return this.shades.get(key)!
  }
  // Broken pieces of paving. Their color is stored on each piece.
  slab() {
    if (!this.shades.has('slab'))
      this.shades.set(
        'slab',
        new T.MeshStandardMaterial({
          map: this.texture('stoneGrain', 1, 1),
          normalMap: this.texture('stoneN', 1, 1),
          normalScale: new T.Vector2(0.6, 0.6),
          vertexColors: true,
          roughness: 0.96,
        }),
      )
    return this.shades.get('slab')!
  }
  granite() {
    if (!this.shades.has('granite'))
      this.shades.set(
        'granite',
        new T.MeshStandardMaterial({
          map: this.texture('stoneGrain', 1.3, 1.3),
          normalMap: this.texture('stoneN', 0.8, 0.8),
          normalScale: new T.Vector2(0.55, 0.55),
          color: new T.Color(0.36, 0.36, 0.31),
          roughness: 0.97,
        }),
      )
    return this.shades.get('granite')!
  }
  stone() {
    if (!this.shades.has('fieldstone'))
      this.shades.set(
        'fieldstone',
        new T.MeshStandardMaterial({
          map: this.texture('stoneGrain'),
          normalMap: this.texture('stoneN'),
          normalScale: new T.Vector2(0.71, 0.71),
          color: color('stone'),
          roughness: 0.96,
        }),
      )
    return this.shades.get('fieldstone')!
  }
  spaWater() {
    if (!this.shades.has('pool-water'))
      this.shades.set(
        'pool-water',
        new T.MeshStandardMaterial({
          color: color('pool'),
          roughness: 0.14,
          metalness: 0.18,
          envMap: this.texture('daylight'),
          envMapIntensity: 1.4,
          bumpMap: this.texture('ripples', 2, 2),
          bumpScale: 0.19,
          transparent: true,
          opacity: 0.77,
          depthWrite: false,
        }),
      )
    return this.shades.get('pool-water')!
  }
  binding(g: T.Group, index: number, x: number, y: number, z: number, w: number, h: number) {
    if (!this.shades.has('bindings'))
      this.shades.set(
        'bindings',
        new T.MeshStandardMaterial({ map: this.texture('bindings'), roughness: 0.55 }),
      )
    const cover = this.add(g, this.tile(index, 8, 4), this.shades.get('bindings')!, x, y, z)
    cover.scale.set(w, h, 1)
    return cover
  }
  tile(index: number, columns: number, rows: number) {
    return this.geometry(`tile:${columns}:${rows}:${index}`, () => {
      const plane = new T.PlaneGeometry(1, 1)
      const uv = plane.attributes.uv
      for (let j = 0; j < uv.count; j++)
        uv.setXY(
          j,
          ((index % columns) + uv.getX(j)) / columns,
          (Math.floor(index / columns) + uv.getY(j)) / rows,
        )
      return plane
    })
  }
  spines(g: T.Group, key: string, titles: string[], x: number, y: number, z: number, w: number, h: number) {
    const atlas = document.createElement('canvas')
    atlas.width = Math.min(2048, titles.length * 32)
    atlas.height = 768
    const ctx = atlas.getContext('2d')!
    const step = atlas.width / titles.length
    ctx.fillStyle = color('natural').getStyle()
    ctx.font = '600 17px "Segoe UI", sans-serif'
    ctx.textBaseline = 'middle'
    titles.forEach((title, j) => {
      ctx.save()
      ctx.translate(step * (j + 0.5), atlas.height - 39)
      ctx.rotate(-Math.PI / 2)
      ctx.fillText(title, 0, 0, atlas.height - 122)
      ctx.restore()
    })
    const map = new T.CanvasTexture(atlas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const labels = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
    this.shades.set(key, labels)
    this.textures.set(key, map)
    const sheet = this.add(
      g,
      this.geometry('spine-face', () => new T.PlaneGeometry(1, 1)),
      labels,
      x,
      y,
      z,
    )
    sheet.scale.set(w, h, 1)
    sheet.castShadow = sheet.receiveShadow = false
  }
  shagreen(tone: Tone) {
    const key = `shagreen-${tone}`
    if (!this.shades.has(key)) {
      const map = this.texture('shagreen')
      this.shades.set(
        key,
        new T.MeshStandardMaterial({
          color: color(tone),
          map,
          bumpMap: map,
          bumpScale: 0.045,
          roughness: 0.64,
        }),
      )
    }
    return this.shades.get(key)!
  }
  diffuser(tone: Tone) {
    const key = `diffuser-${tone}`
    if (!this.shades.has(key)) {
      this.shades.set(
        key,
        new T.MeshStandardMaterial({
          color: color(tone).lerp(color('porcelain'), 0.28),
          emissive: color(tone),
          emissiveIntensity: 1.12,
          roughness: 0.47,
        }),
      )
    }
    return this.shades.get(key)!
  }
  pierced(type: 'punched' | 'sunflower') {
    if (!this.shades.has(type))
      this.shades.set(type, new T.MeshStandardMaterial({ map: this.texture(type), roughness: 0.6 }))
    return this.shades.get(type)!
  }
  board() {
    if (!this.shades.has('board'))
      this.shades.set('board', new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }))
    return this.shades.get('board')!
  }
  painting(image: string) {
    if (!this.shades.has(image)) {
      const texture = new T.TextureLoader().load(
        image,
        () => {
          if (this.textures.has(image)) this.repaint?.()
        },
        undefined,
        () => {
          if (this.textures.has(image))
            this.report?.('Cannot display the saved painting. Check the image in this project.')
        },
      )
      texture.colorSpace = T.SRGBColorSpace
      texture.anisotropy = 4
      this.textures.set(image, texture)
      this.shades.set(
        image,
        new T.MeshStandardMaterial({
          map: texture,
          roughness: 0.64,
          emissive: color('white'),
          emissiveMap: texture,
          emissiveIntensity: this.baked ? 0.05 : 0.16,
        }),
      )
    }
    return this.shades.get(image)!
  }
  // Sprayed and flattened texture under the paint, as on the walls and ceilings of the house.
  private drywall(surface: T.MeshStandardMaterial) {
    surface.normalMap = this.texture('knockdownN', 2, 2)
    surface.normalScale.setScalar(0.34)
    if (this.trueScale) {
      surface.normalMap = this.texture('knockdownN')
      surface.userData.inches = 27
      surface.userData.inPlace = true
    }
  }
  // A lighter or darker board cut from the same material.
  tint(tone: Tone, amount: number, vertical = false) {
    const key = `${tone}-${amount}-${vertical}`
    if (!this.shades.has(key)) {
      const surface = this.mat(tone, false, vertical).clone()
      if (surface instanceof T.MeshStandardMaterial) surface.color.multiplyScalar(amount)
      this.shades.set(key, surface)
    }
    return this.shades.get(key)!
  }
  mat(tone: Tone, cloth: boolean | Fabric = false, upright = false) {
    const vertical = upright && !this.trueScale
    const key = tone + (cloth ? (cloth === true ? '-cloth' : `-${cloth}`) : vertical ? '-vertical' : '')
    if (!this.shades.has(key)) {
      const surface = new T.MeshStandardMaterial({ color: color(tone), roughness: 0.82 })
      const grain = (
        diff: Scan,
        normal: Scan,
        amount: number,
        across = 1,
        inches?: number,
        // How much longer the figure is drawn out along the grain.
        stretch = 1,
      ) => {
        const repeat = this.trueScale && inches ? 1 : across
        if (this.trueScale && inches) surface.userData.inches = inches
        surface.map = this.texture(diff, repeat / stretch, repeat, vertical)
        surface.normalMap = this.texture(normal, repeat / stretch, repeat, vertical)
        surface.normalScale.setScalar(amount)
      }
      if (cloth) {
        const fabric = cloth === true ? undefined : fabrics[cloth]
        if (fabric) grain(fabric.map, fabric.normal, fabric.relief, 1.35, fabric.inches)
        else grain('weave', 'weaveN', 0.54, 1.35, 9)
        surface.roughness = fabric?.roughness ?? 0.97
      } else if (tone === 'spruce') {
        grain('grain', 'grainN', 0.05, 1, 30)
        surface.roughness = 0.29
      } else if (
        [
          'maple',
          'oak',
          'walnut',
          'mahogany',
          'redwood',
          'espresso',
          'flooring',
          'teak',
          'composite',
          'mocha',
          'cedar',
          'pineBoard',
          'agedTeak',
          'studs',
          'ebony',
          'bamboo',
          'wine',
          'honey',
        ].includes(tone)
      ) {
        // Weathered teak has a fine straight grain and no polish left.
        if (tone === 'agedTeak') grain('grain', 'grainN', 0.1, 1, 11, 4)
        else grain('grain', 'grainN', 0.16, 1, 26)
        surface.roughness =
          tone === 'teak' ||
          tone === 'oak' ||
          tone === 'bamboo' ||
          ['redwood', 'pineBoard', 'studs'].includes(tone)
            ? 0.62
            : tone === 'mahogany' || tone === 'wine'
              ? 0.24
              : tone === 'ebony'
                ? 0.46
                : tone === 'agedTeak'
                  ? 0.78
                  : 0.38
      } else if (tone === 'stain') {
        // Solid stain on boards: the grain is felt more than seen.
        surface.normalMap = this.texture('grainN')
        surface.normalScale.setScalar(0.4)
        surface.roughness = 0.78
      } else if (tone === 'plaster' || tone === 'adirondack') {
        // Keep the paint swatch independent of the tint and UV scale of the plaster scan.
        this.drywall(surface)
        if (tone === 'plaster' && !this.baked) {
          surface.emissive = color(tone)
          surface.emissiveIntensity = 0.12
        }
      } else if (tone === 'gypsum') {
        surface.map = this.texture('drywall')
        surface.color.copy(color('white'))
        surface.roughness = 1
      } else if (tone === 'trim' || tone === 'utilityDoor') {
        // Satin enamel on woodwork: smooth, without the wall's drywall texture.
        surface.roughness = 0.44
      } else if (tone === 'clay' || tone === 'night') {
        this.drywall(surface)
        surface.roughness = 0.72
      } else if (['blueGray', 'mist', 'siding'].includes(tone)) {
        grain('plasterGrain', 'plasterN', 0.21, 2)
        if (tone !== 'mist') surface.roughness = 1
      } else if (['stone', 'concrete', 'pavers', 'cement'].includes(tone)) {
        grain('plasterGrain', 'pavingN', 0.66)
      } else if (tone === 'bark') {
        grain('bark', 'barkN', 0.75)
        surface.color.copy(color('white'))
      } else if (tone === 'shingle') {
        grain('shingles', 'pavingN', 0.54, 3)
      } else if (['stainless', 'inox', 'basin', 'onyx', 'platinum'].includes(tone)) {
        // Sheet metal: a clean satin face that takes the room's reflections.
        surface.roughness = tone === 'onyx' ? 0.22 : tone === 'basin' ? 0.3 : 0.33
        surface.metalness = tone === 'platinum' ? 0.62 : tone === 'basin' ? 0.4 : 0.78
        surface.envMapIntensity = 1.35
      } else if (tone === 'amber' || tone === 'bottle') {
        surface.roughness = 0.1
        surface.envMapIntensity = 1.3
      } else if (tone === 'china' || tone === 'cultured') {
        surface.roughness = tone === 'china' ? 0.1 : 0.2
        surface.envMapIntensity = 0.95
      } else if (tone === 'mirrored') {
        surface.roughness = 0.04
        surface.metalness = 0.95
        surface.envMapIntensity = 1.1
      } else if (['lime', 'dialBlue', 'dialGold', 'frost', 'violet'].includes(tone)) {
        surface.emissive = color(tone)
        surface.emissiveIntensity = tone === 'frost' ? 0.25 : 1.1
        surface.roughness = 0.4
      } else if (['steel', 'brass', 'bronze', 'metal', 'appliance', 'iron'].includes(tone)) {
        surface.map = this.texture('brushed')
        surface.roughness = tone === 'steel' ? 0.26 : 0.36
        surface.metalness = tone === 'appliance' ? 0.59 : 0.64
        surface.envMapIntensity = 1.45
      } else if (tone === 'screen' || tone === 'enamel' || tone === 'ceramic' || tone === 'water') {
        surface.roughness = tone === 'water' ? 0.08 : 0.23
        surface.metalness = tone === 'screen' ? 0.3 : 0.12
        surface.envMapIntensity = 0.86
      } else if (tone === 'bulb') {
        surface.emissive = color('bulb')
        surface.emissiveIntensity = this.baked ? 3.4 : 1.65
      }
      if (tone === 'smoked') {
        surface.roughness = 0.14
        surface.transparent = true
        surface.opacity = 0.74
        surface.depthWrite = false
        surface.metalness = 0.18
      }
      if (tone === 'glass') {
        surface.roughness = 0.3
        surface.transparent = true
        surface.opacity = 0.08
        surface.envMapIntensity = 1.6
        surface.depthWrite = false
      }
      if (tone === 'frosted') {
        surface.emissive = color('powder')
        surface.emissiveIntensity = 0.32
        surface.roughness = 0.6
        surface.normalMap = this.texture('pavingN', 3, 3)
        surface.normalScale.setScalar(0.71)
      }
      if (tone === 'orange' || tone === 'porcelain') {
        surface.emissive = color(tone)
        surface.emissiveIntensity = tone === 'orange' ? 0.65 : 0.06
      }
      this.shades.set(key, surface)
    }
    return this.shades.get(key)!
  }
  geometry(key: string, make: () => T.BufferGeometry) {
    if (!this.meshes.has(key)) this.meshes.set(key, make())
    return this.meshes.get(key)!
  }
  add(
    parent: T.Object3D,
    shape: T.BufferGeometry,
    material: Tone | T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const mesh = new T.Mesh(shape, typeof material === 'string' ? this.mat(material) : material)
    mesh.position.set(x, y, z)
    mesh.receiveShadow = true
    mesh.castShadow = !mesh.material.transparent
    parent.add(mesh)
    return mesh
  }
  box(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material: Tone | T.Material,
    radius = 0,
  ) {
    if (this.tabletWalk && radius <= 0.2) radius = 0
    const shape =
      radius > 0
        ? this.geometry(
            `r:${w}:${h}:${d}:${radius}`,
            () =>
              new RoundedBoxGeometry(
                w,
                h,
                d,
                this.tabletWalk || radius < 0.24 ? 1 : 2,
                Math.min(radius, w / 2, h / 2, d / 2),
              ),
          )
        : material === 'gypsum'
          ? this.geometry(`board:${w}:${h}:${d}`, () => {
              const panel = new T.BoxGeometry()
              const { uv, normal } = panel.attributes
              for (let n = 0; n < uv.count; n++) {
                const span = normal.getX(n) ? d : w
                const height = normal.getY(n) ? d : h
                uv.setXY(n, (uv.getX(n) * span + 13) / 96, (uv.getY(n) * height + 3) / 96)
              }
              return panel
            })
          : this.geometry('block', () => new T.BoxGeometry())
    const vertical =
      typeof material === 'string' &&
      h > w &&
      h > d &&
      ['walnut', 'mahogany', 'espresso', 'oak', 'maple', 'teak', 'composite', 'mocha', 'ebony'].includes(
        material,
      )
    const mesh = this.add(parent, shape, vertical ? this.mat(material, false, true) : material, x, y, z)
    if (!radius) mesh.scale.set(w, h, d)
    return mesh
  }
  // The same carpet, at the same scale, as the floors. Box faces map to inches here, not to 0..1.
  carpet(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, radius = 0) {
    const shape = this.geometry(`carpet:${w}:${h}:${d}:${radius}:${z}`, () => {
      const pad = radius
        ? new RoundedBoxGeometry(w, h, d, this.tabletWalk ? 1 : 3, Math.min(radius, h / 2, d / 2))
        : new T.BoxGeometry(w, h, d)
      const { position, normal, uv } = pad.attributes
      for (let n = 0; n < uv.count; n++) {
        const side = Math.abs(normal.getX(n)) > 0.7
        const flat = Math.abs(normal.getY(n)) > 0.7
        uv.setXY(
          n,
          side ? position.getZ(n) : position.getX(n),
          (flat ? position.getZ(n) : position.getY(n)) + z,
        )
      }
      return pad
    })
    return this.add(parent, shape, this.floor('carpet'), x, y, z)
  }
  acousticPanel(parent: T.Group, w: number, h: number, d: number) {
    this.box(parent, 0, h / 2, -d * 0.02, w, h, d * 0.96, 'porcelain', 0.14)
    for (let n = 0; n < 21; n++) {
      const length = h * (0.29 + 0.52 * Math.abs(Math.sin(n * 1.17 + 0.2)))
      this.box(parent, (n - 10) * w * 0.042, h / 2, d * 0.48, w * 0.018, length, d * 0.04, 'night', 0.025)
    }
  }
  cylinder(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    material: Tone | T.Material,
    base = 1,
  ) {
    const mesh = this.add(
      parent,
      this.geometry('cy' + base, () => new T.CylinderGeometry(1, base, 1, this.tabletWalk ? 18 : 28)),
      material,
      x,
      y,
      z,
    )
    mesh.scale.set(r, h, r)
    return mesh
  }
  // Soft contact shade. On uneven ground it needs the ground's height below each point, or it would hang
  // in the air on the low side.
  shadow(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    lie?: { key: string; at: (x: number, z: number) => number },
  ) {
    if (!this.shades.has('shadow'))
      this.shades.set(
        'shadow',
        new T.MeshBasicMaterial({ map: this.texture('shadow'), transparent: true, depthWrite: false }),
      )
    const mesh = this.add(
      parent,
      this.geometry(lie ? `shade:${lie.key}` : 'flat', () => {
        const sheet = lie ? new T.PlaneGeometry(1, 1, 9, 9) : new T.PlaneGeometry()
        const { position } = sheet.attributes
        for (let n = 0; lie && n < position.count; n++)
          position.setZ(n, lie.at(position.getX(n) * w * 1.52, -position.getY(n) * d * 1.52))
        return sheet
      }),
      this.shades.get('shadow')!,
      x,
      y,
      z,
    )
    mesh.castShadow = mesh.receiveShadow = false
    mesh.scale.set(w * 1.52, d * 1.52, 1)
    mesh.rotation.x = -Math.PI / 2
  }
  dispose() {
    for (const mesh of this.instances) mesh.dispose()
    this.instances.clear()
    for (const g of this.meshes.values()) g.dispose()
    for (const m of this.shades.values()) m.dispose()
    for (const t of this.textures.values()) t.dispose()
    this.textures.clear()
  }
}
