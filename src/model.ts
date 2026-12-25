import { z } from 'zod'

// Coordinates are inches, quantized to exact binary fractions. +z is down the plan, toward the rear yard.
export const snap = (n: number) => Math.round(n * 16) / 16
export const uid = () => crypto.randomUUID()
export const levels = ['main', 'lower', 'upper', 'yard', 'front'] as const
export type Level = (typeof levels)[number]
export type Scope = Level | 'all'
export type Mode = 'plan' | 'orbit' | 'walk'
export const levelNames = {
  main: 'Main floor',
  lower: 'Downstairs',
  upper: 'Upstairs',
  yard: 'Backyard',
  front: 'Front yard',
  all: 'Whole property',
}
export const kinds = {
  box: 'Custom item',
  sofa: 'Sofa',
  chair: 'Lounge chair',
  armless: 'Armless seat',
  ottoman: 'Ottoman',
  console: 'Side console',
  table: 'Table',
  round: 'Round table',
  martiniTable: 'Wood-rimmed glass table',
  shagreenTable: 'Shagreen end table',
  seat: 'Dining chair',
  stool: 'Stool',
  rug: 'Rug',
  shelf: 'Bookcase',
  low: 'Cabinet',
  bed: 'Bed',
  platform: 'Bed frame',
  mattress: 'Mattress',
  headboard: 'Upholstered headboard',
  bedBench: 'Upholstered bench',
  dogBed: 'Bolstered dog bed',
  treadmill: 'Treadmill',
  dresser: 'Dresser and mirror',
  mirror: 'Framed floor mirror',
  sideTable: 'Glass-shelf nightstand',
  nightstand: 'Bedside drawers',
  uprightLight: 'Philips Hue Signe floor lamp',
  hueGo: 'Philips Hue Go',
  floodlight: 'Twin floodlight',
  clockRadio: 'Clock radio',
  chargingStand: 'Wireless charging stand',
  calla: 'Philips Hue Calla bollard',
  gardenSpot: 'Philips Hue Lily spotlight',
  compactDock: 'Roomba i3+ and Clean Base',
  bookRow: 'Books on a ledge',
  printer: 'Laser printer',
  printerTable: 'Printer table',
  plant: 'Plant',
  lamp: 'Lamp',
  island: 'Island',
  induction: 'Two-zone induction cooktop',
  counter: 'Counter',
  worktop: 'Butcher-block worktop',
  microwave: 'Countertop microwave',
  airFryer: 'Basket air fryer',
  oven: 'Built-in oven',
  fridge: 'Refrigerator',
  appliance: 'Appliance',
  sink: 'Sink',
  fire: 'Fireplace',
  tv: 'Television',
  stand: 'AV stand',
  mediaConsole: 'Open media console',
  floorstander: 'Floorstanding speaker',
  centerChannel: 'Horizontal center speaker',
  xbox: 'Game console · Series X',
  shield: 'Media player · Shield TV Pro',
  streamer: 'Music streamer · NODE 2',
  ps5: 'Game console · PS5 Digital',
  powerAmp: 'Power amplifier',
  speaker: 'Stand speaker',
  speakerBox: 'Speaker',
  ceiling: 'Ceiling speaker',
  sub: 'Subwoofer',
  unit: 'AV component',
  vinyl: 'Turntable',
  panel: 'Wall panel',
  vent: 'Vent',
  tree: 'Tree',
  hibiscus: 'Rose of Sharon hibiscus',
  roseBush: 'Rose bush',
  bedPlant: 'Planting bed',
  flowers: 'Flowering plant',
  firepit: 'Fire pit',
  path: 'Path',
  tub: 'Bath',
  toilet: 'Toilet',
  wardrobe: 'Wardrobe',
  desk: 'Workstation',
  drawerDesk: 'Double pedestal desk',
  monitor: 'Desktop monitor',
  raptor: 'Monitor with wide base',
  pcTower: 'PC tower',
  paSpeaker: 'PA speaker',
  speakerStands: 'Folded speaker stands',
  carton: 'Cardboard box',
  tote: 'Storage tote',
  studWall: 'Open stud wall',
  satellite: 'Desktop speaker',
  downSub: 'Down-firing subwoofer',
  portedSub: 'Ported down-firing subwoofer',
  instruments: 'Guitar rack',
  officeChair: 'Desk chair',
  soji: 'Haworth Soji chair',
  nas: 'Network storage',
  router: 'Mesh Wi-Fi router',
  battery: 'Battery backup',
  gameShelf: 'Game shelf',
  curtainCloset: 'Curtained closet',
  dome: 'Ceiling light',
  shower: 'Tub & shower',
  rainShower: 'Tub & rain shower',
  towelBar: 'Towel bar & towel',
  towelRing: 'Towel ring & hand towel',
  bathShelf: 'Open bathroom shelves',
  bodyScale: 'Body scale',
  wallShelf: 'Floating shelf',
  wallArt: 'Framed art',
  wallSwitch: 'Wall switch',
  vanity: 'Vanity with mirror',
  skylight: 'Skylight',
  recordRack: 'Vinyl record rack',
  chinaCabinet: 'Game and china cabinet',
  utilityRack: 'Metal storage rack',
  purifier: 'Air purifier',
  detector: 'Smoke detector',
  wallCabinet: 'Wall cabinets',
  chandelier: 'Chandelier',
  workbench: 'Workbench',
  overhead: 'Overhead storage',
  sedan: 'Sedan',
  washer: 'Front-loading washer',
  dryer: 'Front-loading dryer',
  washstand: 'Sink & round mirror',
  dishwasher: 'Dishwasher',
  keyboard: 'Digital piano',
  grill: 'Grill & pillars',
  spirit: 'Weber Spirit II',
  cart: 'Wheeled bin',
  spa: 'Spa',
  canopy: 'Patio canopy',
  shed: 'Garden shed',
  gravel: 'Gravel path',
  gravelBed: 'Raised gravel bed',
  circle: 'Round gravel pad',
  bench: 'Stone seat',
  retaining: 'Curved retaining wall',
  terrace: 'Planted terrace with block wall',
  stringLights: 'Hanging string lights',
  propane: 'Propane tank',
  hammock: 'Hammock',
  birdFeeder: 'Bird feeder camera',
  boulder: 'Boulder',
  furnace: 'Furnace',
  utilityStand: 'Raised equipment stand',
  tank: 'Water heater',
  heatPump: 'Outdoor heat pump',
  lineCover: 'Heat pump line cover',
  banjo: 'Banjo on stand',
  acoustic: 'Acoustic on stand',
  cutaway: 'Cutaway acoustic on stand',
  twelve: '12-string on stand',
  electric: 'Electric guitar on stand',
  semiHollow: 'Semi-hollow on stand',
  bouzouki: 'Bouzouki on stand',
  doormat: 'Doormat',
  guitarStand: 'Three-way guitar stand',
  plantShelf: 'Plant shelf',
  robotDock: 'Robot vacuum & dock',
  tilePad: 'Flush hearth tile',
  litterBox: 'Automatic litter box',
  gasFire: 'Gas fire pit',
  tiles: 'Wall tile',
  outlet: 'Outlet',
  coAlarm: 'Plug-in CO alarm',
  nestAlarm: 'Nest Protect alarm',
  cubeShelf: 'Cube shelf',
  growLight: 'Hanging plant light',
  poleLamp: 'Pole lamp',
  thermostat: 'Thermostat',
  register: 'Floor register',
  fan: 'Exhaust fan',
  paperHolder: 'Toilet paper holder',
  bin: 'Trash can',
  footstool: 'Toilet stool',
  toaster: 'Toaster oven',
  wineRack: 'Wine rack',
  fiberBox: 'Fiber internet box',
  pipes: 'Pipes along a wall',
  hangingPot: 'Hanging plant',
  torchiere: 'Floor lamp',
  adirondack: 'Adirondack chair',
  ramp: 'Boarded ramp',
  flagstone: 'Stepping stone',
  spaSteps: 'Two-step spa stool',
  shrub: 'Shrub',
}
export const finishes = [
  'ivory',
  'oat',
  'slate',
  'walnut',
  'mahogany',
  'oak',
  'teak',
  'black',
  'sage',
  'pine',
  'rust',
  'brass',
  'steel',
  'natural',
  'espresso',
  'mocha',
  'navy',
  'charcoal',
  'platinum',
  'maple',
  'spruce',
  'blueberry',
  'cherry',
  'graphite',
  'stone',
  'blueGray',
  'powder',
  'rose',
  'golden',
  'teal',
  'taupe',
  'greige',
  'denim',
  'smoke',
  'cement',
  'violet',
  'cobalt',
] as const
// Wall keys follow the original front-up survey, not geographic bearings.
export const sideNames = { N: 'West (front)', E: 'North', S: 'East (rear)', W: 'South' }
export const sideKeys = ['N', 'E', 'S', 'W'] as const
export type Side = (typeof sideKeys)[number]
const id = z.string().regex(/^[a-zA-Z0-9_-]+$/)
const label = z.string().trim().min(1).max(160)
const length = z.number().min(-20000).max(20000).transform(snap)
const size = length.refine((v) => v > 0, 'Must be positive')
const nonnegative = length.refine((v) => v >= 0, 'Cannot be negative')
const rect = z.object({ x: length, z: length, w: size, d: size })
const picture = z
  .string()
  .max(1500000)
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/)
const spot = z.tuple([z.number(), z.number()])
// Heights on a square grid, in inches above the room's own level. The ground is read between its points.
const field = z.object({
  x: z.number(),
  z: z.number(),
  step: size,
  cols: z.number().int().min(2).max(400),
  heights: z.array(z.number()).min(4).max(20000),
})
const outline = z.array(spot).min(3).max(300)
const ground = z.object({
  base: field,
  // Planting beds lying on that surface, as outlines in room coordinates.
  beds: z.array(outline).default([]),
  // Areas held above or below the ground beside them.
  levels: z
    .array(
      z.object({
        edge: outline,
        field,
        floor: z.enum(['mulch', 'gravel', 'grass', 'pavers', 'aggregate', 'broken']).default('mulch'),
        // Low shrubs grow here, one to about this many square inches.
        plants: size.optional(),
      }),
    )
    .default([]),
  // Block walls in room coordinates, with the height of the cap at each point.
  walls: z
    .array(
      z.object({
        line: z
          // A fourth number is the height of the ground in front, so blocks below it are left out.
          .array(z.array(z.number()).min(3).max(4))
          .min(2)
          .max(80),
        depth: size.default(10),
        foot: z.number(),
        // Whole courses are left out where the top falls, instead of following its slope.
        steps: z.boolean().optional(),
        // Long flat blocks for a planting bed, small tumbled ones for seats and patio walls, or a plain foundation.
        // Gray ones hold the front lawn, and pale ones its beds.
        // Timber is painted boards on edge.
        block: z
          .enum(['long', 'tumbled', 'plain', 'facet', 'round', 'gray', 'pale', 'timber'])
          .default('long'),
      }),
    )
    .default([]),
})
const opening = z.object({
  id,
  name: label,
  kind: z.enum([
    'door',
    'window',
    'glass',
    'open',
    'garage',
    'closet',
    'curtained',
    'linen',
    'alcove',
    'storage',
    'slider',
    'fireplace',
    'niche',
  ]),
  off: nonnegative,
  w: size,
  h: size,
  sill: nonnegative.default(0),
  flap: z.boolean().default(false),
  acoustic: z.boolean().optional(),
  slideRight: z.boolean().optional(),
  glazed: z.boolean().optional(),
  curtain: z.boolean().optional(),
  frosted: z.boolean().optional(),
  shade: z.union([z.boolean(), z.number().min(0).max(1)]).optional(),
  // How far a fabric roller shade is let down, as a share of the opening.
  roller: z.number().min(0).max(1).optional(),
  recess: nonnegative.default(0),
  bay: z.object({ stair: id, left: nonnegative, right: nonnegative }).optional(),
  atEnd: z.boolean().optional(),
  hingeEnd: z.boolean().default(false),
  outward: z.boolean().default(false),
  // Degrees a door opens when something hangs on the wall behind it. It closes again once you're inside.
  swing: z.number().min(30).max(90).optional(),
  // One tall shallow panel instead of two.
  single: z.boolean().optional(),
  // The far side stands in bare drywall: no casing, a black seal, and a metal sill over a concrete curb.
  raw: z.boolean().optional(),
})
const wall = z.object({
  side: z.enum(sideKeys),
  inset: nonnegative.optional(),
  from: nonnegative.default(0),
  to: size.optional(),
  h: size.optional(),
  style: z.enum(['solid', 'rail', 'fence', 'aluminum', 'privacy', 'bank']).default('solid'),
  backRoom: id.optional(),
  // Distance to the finished face on the other side, where the wall is drawn at its real depth.
  thick: size.optional(),
  street: z.boolean().optional(),
  siding: z.boolean().optional(),
  // An outside wall that stands in from the edge of the room. There is open air behind it.
  open: z.boolean().optional(),
  // A board fence between posts: how far along the wall each one is, how far inside the wall line, and the
  // height of the boards there. A fourth number marks a joint with no post of its own.
  fence: z
    .object({
      posts: z.array(z.array(z.number()).min(3).max(4)).min(2).max(60),
      // Each panel is level and the next one steps up, instead of following the slope.
      level: z.boolean().optional(),
      // Height of the older horizontal boards along the foot.
      kick: size.optional(),
      wood: z.enum(['golden', 'brown', 'weathered', 'dark']).default('golden'),
    })
    .optional(),
  openings: z.array(opening).default([]),
})
const room = rect.extend({
  id,
  name: label,
  viewerName: label.optional(),
  level: z.enum(levels),
  y: length,
  h: size,
  floor: z.enum([
    'wood',
    'media',
    'tile',
    'carpet',
    'deck',
    'grass',
    'mulch',
    'stone',
    'concrete',
    'walnut',
    'cork',
    'pavers',
    'cedar',
    'plankTile',
    'softPlank',
    'aggregate',
    'gravel',
  ]),
  paint: z.enum(['plaster', 'slate', 'night', 'clay', 'gypsum', 'mist', 'adirondack']).optional(),
  ceiling: z.enum(['trim', 'plaster', 'night', 'clay', 'adirondack']).optional(),
  // Front-to-back rise. Negative where the ceiling falls toward the back wall.
  ceilingRise: length.optional(),
  // A peak part way back: the ceiling rises up to it, then drops to the back wall.
  ridge: z.object({ at: size, drop: size }).optional(),
  // Dropped undersides over recesses, in room coordinates and height above the floor.
  // One marked front hangs across the room from its front wall, and its face looks toward the back.
  // One marked raised is no drop at all: outside, the roof over that part is as low as its height, but inside the
  // walls and the ceiling carry on as in the rest of the room.
  // One marked boxed has a face on every side.
  soffits: z
    .array(
      rect.extend({
        h: size,
        front: z.boolean().optional(),
        boxed: z.boolean().optional(),
        raised: z.boolean().optional(),
      }),
    )
    .optional(),
  notch: z.object({ corner: z.enum(['NW', 'NE', 'SE', 'SW']), w: size, d: size }).optional(),
  // Corners cut off at an angle.
  chamfers: z
    .array(
      z.object({ corner: z.enum(['NW', 'NE', 'SE', 'SW']), w: size, d: size, rail: z.boolean().optional() }),
    )
    .max(4)
    .optional(),
  // Solid wall ends and half walls standing in the room. No height means up to the ceiling.
  posts: z.array(rect.extend({ h: size.optional() })).optional(),
  walls: z.array(wall).default([]),
  round: nonnegative.default(0),
  note: z.string().default(''),
  widthLabel: label.default('Width'),
  depthLabel: label.default('Depth'),
  rightLine: label.optional(),
  streetDrop: nonnegative.optional(),
  lawnSlope: z.object({ rise: size, run: size }).optional(),
  // Lower ground behind the notch, easing up to this room's level over its depth.
  bank: z.object({ w: size, d: size, drop: size }).optional(),
  ground: ground.optional(),
  spans: z.array(z.object({ name: label, side: z.enum(sideKeys), off: nonnegative, len: size })).default([]),
  readings: z
    .array(
      z.object({
        label,
        len: size,
        reference: z.enum(['front', 'rear', 'edge', 'unknown']).default('unknown'),
      }),
    )
    .default([]),
  view: z.tuple([z.number(), z.number(), z.number()]).optional(),
})
const flight = z.object({
  id,
  name: label,
  low: id,
  high: id,
  x: length,
  z: length,
  up: z.enum(sideKeys),
  w: size,
  run: size,
  count: z.number().int().min(1).max(80),
  rail: nonnegative.default(0),
  head: size.optional(),
  landing: size.optional(),
  turn: z.enum(['left', 'right']).optional(),
  door: id.optional(),
  matchPath: z.boolean().optional(),
  // How far the landing lies below the floor behind the door.
  drop: nonnegative.optional(),
  // How far the landing runs on past each side of the flight. It starts at the corner of the room behind it, or
  // that far from it. The top step can be a strip as wide as the flight, level with the landing.
  porch: z
    .object({ left: nonnegative, right: nonnegative, from: length.optional(), step: nonnegative.optional() })
    .optional(),
  enclosed: z.boolean().optional(),
  // The top riser meets the upper floor, so there is one tread fewer than there are risers.
  flush: z.boolean().optional(),
  splitWith: id.optional(),
  inset: nonnegative.optional(),
  guard: z.enum(['both', 'left', 'right', 'none']).optional(),
  // How far up the run the half wall starts, where the lowest steps are open.
  guardFrom: nonnegative.optional(),
  finish: z.enum(['carpet', 'deck', 'stone', 'wood', 'pavers', 'block']).optional(),
  // A capped half wall beside the bottom step, reaching past it into the lower room.
  footWall: z.object({ reach: nonnegative, w: size, h: size }).optional(),
  // The framed print on the wall above a descending flight.
  artwork: picture.optional(),
})
const piece = rect.extend({
  id,
  name: label,
  kind: z.enum(Object.keys(kinds) as [keyof typeof kinds, ...(keyof typeof kinds)[]]),
  room: id,
  h: size,
  y: nonnegative.default(0),
  r: z.number().default(0),
  finish: z.enum(finishes).default('oat'),
  gap: nonnegative.default(0),
  group: id.optional(),
  note: z.string().default(''),
  spec: z.boolean().default(false),
  proposed: z.boolean().default(false),
  inventoryId: id.optional(),
  inside: id.optional(),
  under: id.optional(),
  canopy: size.optional(),
  species: z
    .enum([
      'redCedar',
      'maple',
      'weepingCherry',
      'conifer',
      'azalea',
      'bleedingHeart',
      'bugloss',
      'butterflyBush',
      'columbine',
      'coralBells',
      'delphinium',
      'gerbera',
      'hedge',
      'petunia',
      'rhododendron',
      'rose',
      'salvia',
    ])
    .optional(),
  // How much higher the far end of a string of lights hangs.
  rise: length.optional(),
  arm: size.optional(),
  // Degrees above level that a spotlight points.
  aim: z.number().min(-90).max(90).optional(),
  screens: z.union([z.literal(2), z.literal(3)]).optional(),
  paperMm: z.tuple([size, size]).optional(),
  relief: z.boolean().optional(),
  throwBlanket: z.boolean().optional(),
  sidePillow: z.boolean().optional(),
  clothGrille: z.boolean().optional(),
  covered: z.boolean().optional(),
  // Cabinet fronts from left to right as you face them: width in inches and what is there.
  fronts: z
    .array(z.string().regex(/^\d+(\.\d+)?:[a-zA-Z0-9]+$/))
    .max(16)
    .optional(),
  // Front edge of a terrace as fractions of its footprint, left to right.
  path: z
    .array(z.tuple([z.number(), z.number()]))
    .min(2)
    .max(24)
    .optional(),
  artwork: picture.optional(),
  // Photographed spines: x, y, setback, width, height, depth, four corners in the artwork, edge colour.
  spines: z.array(z.array(z.number()).length(11)).max(400).optional(),
})
const layout = z.object({ id, name: label, items: z.array(piece), showCars: z.boolean().default(true) })
export const inventoryNameLimit = 512
export const categories = [
  'Home audio',
  'TV & gaming',
  'Electronics',
  'Smart home & lighting',
  'Instruments & pro audio',
  'Furniture',
  'Appliances',
  'Home systems',
  'Art & decor',
  'Board games',
  'Media',
  'Outdoor & tools',
  'Sports & aviation',
] as const
const record = z.object({
  id,
  name: z.string().trim().min(1).max(inventoryNameLimit),
  qty: z.number().int().positive(),
  room: id.optional(),
  product: z
    .object({
      w: z.number().positive(),
      d: z.number().positive().optional(),
      h: z.number().positive(),
      unit: z.enum(['in', 'mm']),
      finish: label.optional(),
      basis: label,
      source: z.url({ protocol: /^https$/ }),
    })
    .optional(),
  bggId: z
    .string()
    .regex(/^[1-9]\d*$/)
    .optional(),
  bggType: z.enum(['Game', 'Expansion']).optional(),
  bggCheck: z.enum(['entry', 'repeat', 'status']).optional(),
  discogs: z
    .object({
      releaseId: z.string().regex(/^[1-9]\d*$/),
      artist: label,
      edition: label,
      format: z.string().trim().min(1).max(512),
      label: z.string().trim().min(1).max(512),
    })
    .optional(),
  shelf: z.string().max(160).optional(),
  serial: z.string().default(''),
  purchased: z.string().default(''),
  paidCents: z.number().int().nonnegative().optional(),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .optional(),
  purchasedFrom: label.optional(),
  orderNumber: label.optional(),
  purchaseNote: label.optional(),
  category: z.enum(categories).optional(),
  // What one new unit costs in a store, looked up because no purchase price is known. Never shown as paid.
  retail: z
    .object({
      cents: z.number().int().positive(),
      seller: label,
      source: z.url({ protocol: /^https$/ }),
      checked: z.iso.date(),
      basis: z.enum(['new', 'similar', 'list']),
      note: label.optional(),
    })
    .optional(),
  model: z.string().default(''),
  evidence: z
    .array(
      z.object({
        ext: z.enum(['jpg', 'png', 'pdf']),
        content: z.string().regex(/^[A-Za-z0-9+/]+=*$/),
      }),
    )
    .default([]),
})
const check = z.object({ value: length, independent: length.optional() })
const project = z.object({
  version: z.literal(1),
  name: label,
  rooms: z.array(room).min(1),
  stairs: z.array(flight),
  layouts: z.array(layout).min(1),
  selectedLayout: id.optional(),
  gameCollection: z
    .string()
    .regex(/^https:\/\/boardgamegeek\.com\/collection\/user\/[\w.-]+(?:\?[\w=&%-]+)?$/)
    .optional(),
  inventory: z.array(record).default([]),
  checks: z.record(z.string(), check).default({}),
  // Square feet in the county's public record: what the model adds up to can be compared with it, and the lot is
  // taken from it.
  publicRecord: z
    .object({ finished: size.optional(), garage: nonnegative.optional(), lot: size.optional() })
    .optional(),
})
export type Room = z.infer<typeof room>
export type Item = z.infer<typeof piece>
export type Kind = Item['kind']
export type Stair = z.infer<typeof flight>
export type Wall = z.infer<typeof wall>
export type Opening = z.infer<typeof opening>
export type Layout = z.infer<typeof layout>
export type Project = z.infer<typeof project>
export type Asset = z.infer<typeof record>
// Imported games and records have an obvious category; everything else is set by hand.
export const categoryOf = (a: Asset) =>
  a.category ?? (a.bggId ? 'Board games' : a.discogs ? 'Media' : undefined)
export function productSize(p: NonNullable<Asset['product']>) {
  return `${p.w} W${p.d === undefined ? '' : ` × ${p.d} D`} × ${p.h} H ${p.unit}`
}
export type Rect = z.infer<typeof rect>
export type Ground = z.infer<typeof ground>
export type Field = z.infer<typeof field>
export type Point = { x: number; z: number }
export type Selection = { type: 'room' | 'item' | 'stair' | 'opening'; id: string }
export type Reading = Room['readings'][number]
export const outside = (room: Room) => room.level === 'yard' || room.level === 'front'
export const monitorCount = (item: Pick<Item, 'screens' | 'w'>) => item.screens ?? (item.w >= 60 ? 3 : 2)

export function priceCents(text: string) {
  const value = text.trim()
  if (!value) return undefined
  const match = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(value)
  if (!match)
    throw new Error('Use a nonnegative purchase amount such as 1,250.00. Enter currency separately.')
  const cents = Number(match[1].replaceAll(',', '') + (match[2] ?? '').padEnd(2, '0'))
  if (!Number.isSafeInteger(cents)) throw new Error('Purchase amount is too large.')
  return cents
}
export const isCloset = (o: Opening) =>
  o.kind === 'closet' ||
  o.kind === 'curtained' ||
  o.kind === 'linen' ||
  o.kind === 'alcove' ||
  o.kind === 'storage'

export function adjoiningRooms(doc: Project, r: Room) {
  return r.rightLine
    ? doc.rooms.filter(
        (other) => other.id !== r.id && other.level === r.level && other.rightLine === r.rightLine,
      )
    : []
}

export function minWidth(doc: Project, r: Room) {
  return Math.max(0, ...adjoiningRooms(doc, r).map((other) => other.x - r.x)) + 1
}

// The D5 diagram marks 115 mm between its front and rear references. Never
// accumulate the correction in len: it is the original display value.
export function laserLength({ len, reference }: Reading) {
  if (reference === 'unknown') return null
  return reference === 'front' ? snap(len + 115 / 25.4) : len
}

export function applyReading(doc: Project, room: Room, index: number, axis: 'w' | 'd' | 'h') {
  const value = laserLength(room.readings[index])
  if (value === null) throw new Error('Identify the meter reference before using this distance.')
  if (axis === 'w' && value < minWidth(doc, room))
    throw new Error('That span would cross the adjoining room. Check both endpoints.')
  setRoomDimension(doc, room, axis, value)
  doc.checks[`${room.id}.${axis}`] = { value }
}

// A linked flight meets the door. A full-width porch follows the walk's edges instead of the door center.
export function alignStairs(doc: Project) {
  for (const stair of doc.stairs) {
    const low = doc.rooms.find((r) => r.id === stair.low)!
    const high = doc.rooms.find((r) => r.id === stair.high)!
    if (stair.turn && (!stair.door || !stair.landing))
      throw new Error(`A turn needs a landing and doorway: ${stair.name}.`)
    if (stair.door) {
      const wall = high.walls.find((w) => w.openings.some((o) => o.id === stair.door))
      const opening = wall?.openings.find((o) => o.id === stair.door)
      if (!wall || opening?.kind !== 'door') throw new Error(`Check the landing door for ${stair.name}.`)
      const exit = ({ N: 'S', S: 'N', E: 'W', W: 'E' } as const)[wall.side]
      stair.up = stair.turn ? sideKeys[(sideKeys.indexOf(exit) + (stair.turn === 'right' ? 3 : 1)) % 4] : exit
      const pad = stair.landing ?? 0
      const depth = stair.turn ? stair.w : stair.run + pad
      // For a quarter turn, center the landing, not the flight, on the door.
      const runBeforePad = stair.turn && (stair.up === 'E' || stair.up === 'S') ? stair.run : 0
      const offset = opening.off + (opening.w - (stair.turn ? pad : stair.w)) / 2 - runBeforePad
      stair.x = snap(high.x + (wall.side === 'W' ? -depth : wall.side === 'E' ? high.w : offset))
      stair.z = snap(high.z + (wall.side === 'N' ? -depth : wall.side === 'S' ? high.d : offset))
      if (stair.porch) {
        const axis = wall.side === 'N' || wall.side === 'S' ? 'x' : 'z'
        stair[axis] = snap(high[axis] + (stair.porch.from ?? 0) + stair.porch.left)
      }
      if (stair.matchPath) {
        if (stair.turn) throw new Error(`A full-width path needs a straight flight: ${stair.name}.`)
        if (wall.side === 'N' || wall.side === 'S') {
          stair.x = low.x
          stair.w = low.w
        } else {
          stair.z = low.z
          stair.w = low.d
        }
      }
    } else if (stair.inset !== undefined) {
      const end = stair.up === 'E' || stair.up === 'S'
      const axis = stair.up === 'E' || stair.up === 'W' ? 'x' : 'z'
      const dim = axis === 'x' ? 'w' : 'd'
      stair[axis] = end ? low[axis] + low[dim] - stair.inset : high[axis] + high[dim]
      stair.run = Math.max(1, (end ? high[axis] : low[axis] + stair.inset) - stair[axis])
    }
  }
}

export function setRoomDimension(
  doc: Project,
  r: Room,
  key: 'w' | 'd' | 'h' | 'y' | 'x' | 'z' | 'round',
  value: number,
) {
  const old = r[key]
  if (key === 'h' && r.ceilingRise && value <= r.ceilingRise)
    throw new Error('The ceiling height must exceed its rise.')
  if (key === 'd' && r.lawnSlope && r.notch && value < r.lawnSlope.run + r.notch.d)
    throw new Error('Leave enough level ground for the offset at the house.')
  if (r.rightLine && (key === 'w' || key === 'x')) {
    const edge = key === 'w' ? r.x + value : value + r.w
    const neighbors = adjoiningRooms(doc, r)
    if (neighbors.some((n) => edge - n.x < 1 || edge - n.x > 20000))
      throw new Error('That position would cross the adjoining room. Check the shared wall.')
    for (const n of neighbors) n.w = edge - n.x
  }
  if (r.level === 'front' && r.floor === 'concrete' && (key === 'w' || key === 'd')) {
    const lawn = doc.rooms.find(
      (other) =>
        other.level === 'front' &&
        other.floor === 'grass' &&
        other.notch?.corner === 'SW' &&
        other.x === r.x &&
        other.z + other.d === r.z + r.d &&
        other.notch.w === r.w &&
        other.notch.d === r.d,
    )
    if (lawn?.notch) {
      if (value >= lawn[key]) throw new Error('The path would extend beyond the lawn.')
      lawn.notch[key] = value
      if (key === 'd') r.z += r.d - value
    }
  }
  r[key] = value
  if (key === 'h') {
    for (const l of doc.layouts)
      for (const item of l.items) {
        if (item.room === r.id && (isFixture(item) || item.kind === 'overhead') && item.y + item.h === old)
          item.y = Math.max(0, value - item.h)
      }
  }
  if (key !== 'w' && key !== 'd') return
  for (const wall of r.walls) {
    const axis = wall.side === 'E' || wall.side === 'W' ? 'd' : 'w'
    if (axis === key) for (const o of wall.openings) if (o.atEnd) o.off = Math.max(0, value - o.w)
  }
  for (const l of doc.layouts)
    for (const i of l.items) {
      if (i.room !== r.id || i.kind !== 'curtainCloset') continue
      const longitudinal = i.r % 180 !== 0
      const span = (key === 'd') === longitudinal ? i.w : i.d
      const coord = key === 'd' ? 'z' : 'x'
      if (i[coord] + span / 2 === old) i[coord] = snap(value - span / 2)
    }
}

export function readProject(data: unknown): Project {
  const parsed = project.safeParse(data)
  if (!parsed.success) {
    const first = parsed.error.issues[0]
    throw new Error(`Not a valid Home Layout file. ${first.path.join('.')}: ${first.message}`)
  }
  const doc = parsed.data
  const identifiers = new Set(doc.rooms.map((r) => r.id))
  const unique = (values: string[]) => new Set(values).size === values.length
  if (
    !unique(
      [...doc.rooms, ...doc.stairs, ...doc.rooms.flatMap((r) => r.walls.flatMap((w) => w.openings))].map(
        (x) => x.id,
      ),
    ) ||
    !unique(doc.layouts.map((l) => l.id)) ||
    !unique(doc.inventory.map((a) => a.id))
  ) {
    throw new Error('A space, opening, layout or inventory record has a duplicate ID.')
  }
  for (const r of doc.rooms) {
    if ((r.ceilingRise && r.ceilingRise >= r.h) || (r.ridge && (r.ridge.at >= r.d || r.ridge.drop >= r.h)))
      throw new Error(`Check the ceiling rise in ${r.name}.`)
    if (
      r.lawnSlope &&
      (!['grass', 'mulch'].includes(r.floor) ||
        r.round ||
        r.streetDrop !== undefined ||
        (r.notch && (r.notch.corner.startsWith('S') || r.notch.d + r.lawnSlope.run > r.d)))
    )
      throw new Error(`A slope needs an unobstructed grass or mulch run: ${r.name}.`)
    if (r.walls.some((w) => w.backRoom && (w.backRoom === r.id || !identifiers.has(w.backRoom))))
      throw new Error(`Check the room on the other side of the wall in ${r.name}.`)
    for (const w of r.walls)
      for (const o of w.openings)
        if (
          o.bay &&
          (o.kind !== 'storage' || !w.inset || !o.recess || !doc.stairs.some((s) => s.id === o.bay?.stair))
        )
          throw new Error(`Check the storage recess and the flight above it in ${r.name}.`)
  }
  for (const s of doc.stairs) {
    if (!identifiers.has(s.low) || !identifiers.has(s.high) || s.low === s.high)
      throw new Error(`Check the endpoints of ${s.name}.`)
  }
  alignStairs(doc)
  for (const upper of doc.stairs) {
    if (!upper.splitWith) continue
    const lower = doc.stairs.find((s) => s.id === upper.splitWith)
    if (
      !lower ||
      lower.high !== upper.low ||
      upper.up !== 'W' ||
      lower.up !== 'E' ||
      lower.z <= upper.z + upper.w ||
      lower.x + lower.run !== upper.x + upper.run
    )
      throw new Error(`Check the shared landing and banister for ${upper.name}.`)
  }
  for (const l of doc.layouts) {
    if (!unique(l.items.map((i) => i.id)) || l.items.some((i) => !identifiers.has(i.room)))
      throw new Error(`Check item IDs and rooms in ${l.name}.`)
  }
  return doc
}

export function inches(v: number) {
  const n = Math.round(Math.abs(v) * 16)
  let rem = n % 16,
    den = 16
  while (rem && rem % 2 === 0) {
    rem /= 2
    den /= 2
  }
  const whole = Math.floor(n / 16)
  return `${n && v < 0 ? '-' : ''}${whole || !rem ? whole : ''}${rem ? (whole ? ' ' : '') + rem + '/' + den : ''}"`
}

export function feet(v: number) {
  const n = Math.abs(snap(v))
  return n < 12 ? inches(v) : `${v < 0 ? '-' : ''}${Math.floor(n / 12)}' ${inches(n % 12)}`
}

export function parseLength(value: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/feet|ft\.?|[’′]/g, "'")
    .replace(/inches|in\.?|[”″]/g, '"')
  const parts = normalized.match(
    /^(-?)\s*(?:(\d+)\s*'\s*)?(?:(\d+(?:\.\d+)?|\.\d+)\s+)?(\d+\/\d+|\d+(?:\.\d+)?|\.\d+)?\s*"?$/,
  )
  if (!parts || (!parts[2] && !parts[3] && !parts[4]) || (parts[3] && !parts[4]?.includes('/'))) return null
  const [num, den] = (parts[4] || '0').split('/').map(Number)
  const result = snap(
    (Number(parts[2] || 0) * 12 + Number(parts[3] || 0) + num / (den ?? 1)) * (parts[1] ? -1 : 1),
  )
  return Number.isFinite(result) && Math.abs(result) <= 20000 ? result : null
}

export function confidence(p: Project, key: string, value: number, tolerance: number, spec = false) {
  const check = p.checks[key]
  if (!check || check.value !== value) return spec ? 'Published' : 'Estimated'
  if (check.independent === undefined) return 'Measured'
  return Math.abs(check.independent - value) <= tolerance ? 'Checked' : 'Recheck'
}

export const shelfDefaults: Partial<Record<Kind, [number, number, number]>> = {
  box: [36, 24, 36],
  sofa: [84, 38, 32],
  chair: [32, 34, 34],
  ottoman: [32, 32, 17],
  table: [56, 32, 30],
  rug: [60, 96, 0.25],
  fridge: [36, 33, 70],
  appliance: [24, 24, 34],
  bed: [64, 85, 24],
  headboard: [78, 4, 54],
  bedBench: [56, 17, 18],
  dogBed: [26, 29, 9],
  treadmill: [30, 70, 49],
  dresser: [60, 20, 73],
  mirror: [29, 3.25, 44],
  sideTable: [28, 18, 24],
  nightstand: [26, 21, 25],
  uprightLight: [4.375, 4.375, 57.375],
  hueGo: [5.875, 5.875, 3.125],
  floodlight: [12, 10, 9],
  clockRadio: [4.5, 4.5625, 4.5],
  wineRack: [13.1875, 12.625, 16.5],
  fiberBox: [5.3125, 1.3125, 10.125],
  pipes: [36, 1.625, 3],
  chargingStand: [2.9375, 4.8125, 4.5],
  calla: [4.125, 4.125, 9.9375],
  gardenSpot: [2.75, 5, 7.625],
  compactDock: [13.375, 19, 19.0625],
  bookRow: [42, 7, 11],
  printer: [17.75, 18.125, 16.25],
  printerTable: [24, 22, 24],
  tv: [48, 3, 28],
  stand: [55, 19, 20],
  mediaConsole: [56, 19, 23.375],
  floorstander: [11.5625, 14.625, 40.75],
  centerChannel: [21, 9.625, 7.875],
  xbox: [11.875, 5.9375, 5.9375],
  shield: [6.25, 3.875, 1],
  streamer: [8.6875, 5.75, 1.8125],
  ps5: [15.375, 10.25, 3.625],
  powerAmp: [17, 16.5, 7],
  shelf: [36, 16, 72],
  round: [32, 32, 18],
  martiniTable: [20, 20, 21],
  shagreenTable: [24, 23, 23],
  hibiscus: [56, 52, 78],
  roseBush: [42, 40, 42],
  flowers: [20, 20, 24],
  plant: [18, 18, 40],
  lamp: [15, 15, 62],
  desk: [60, 26, 49],
  drawerDesk: [72, 28, 30],
  monitor: [22.1875, 8.3125, 19.1875],
  raptor: [24.125, 7.4375, 19.25],
  pcTower: [8, 20, 19],
  paSpeaker: [12.625, 11.8125, 20.375],
  speakerStands: [44, 8, 5],
  carton: [18, 14, 12],
  tote: [26, 18, 15],
  studWall: [96, 1.5, 96],
  satellite: [5.125, 7.125, 7.25],
  downSub: [10.4375, 10.4375, 11.8125],
  portedSub: [14, 18, 19],
  officeChair: [25, 26, 42],
  soji: [28, 27, 41],
  nas: [7.8125, 8.75, 6.5625],
  router: [5.6875, 5.125, 11.5625],
  battery: [3.9375, 15, 14.5],
  coAlarm: [4.5, 1.75, 2.625],
  nestAlarm: [5.3125, 5.3125, 1.5],
  cubeShelf: [30, 15, 30],
  growLight: [3.5, 3.5, 9],
  poleLamp: [10, 10, 62],
  gameShelf: [55.125, 13.3125, 30.125],
  curtainCloset: [41, 22, 80],
  dome: [14, 14, 5],
  recordRack: [17.6875, 14.1875, 54.6875],
  chinaCabinet: [64, 15, 39],
  utilityRack: [60, 24, 84],
  shower: [60, 31, 81],
  rainShower: [60, 31, 82],
  towelBar: [26, 3.5, 29],
  towelRing: [8, 3.5, 30],
  bathShelf: [17, 16, 30],
  bodyScale: [12.75, 12.75, 1],
  wallShelf: [42, 9, 1.125],
  wallSwitch: [2.75, 0.625, 4.5],
  wallArt: [40, 1.5, 36],
  panel: [23, 1.5, 23],
  vanity: [48, 22, 84],
  skylight: [22, 27, 1],
  seat: [19, 21, 33],
  stool: [17, 17, 30],
  low: [48, 19, 30],
  speaker: [12, 14, 40],
  island: [66, 32, 36],
  induction: [22, 14, 0.375],
  worktop: [85.5, 25, 2],
  microwave: [22, 17, 13],
  airFryer: [12.375, 14.9375, 12.8125],
  oven: [30, 24, 34],
  workbench: [60, 26, 36],
  overhead: [72, 30, 20],
  sedan: [72, 192, 57],
  detector: [5, 5, 2],
  purifier: [15, 15, 23],
  washer: [27, 33, 38.75],
  dryer: [27, 32.375, 38.75],
  wallCabinet: [48, 13, 32],
  dishwasher: [24, 24, 34],
  chandelier: [34, 34, 33],
  keyboard: [50.5, 11.4375, 30],
  washstand: [30, 21, 76],
  spa: [96, 96, 35],
  canopy: [108, 108, 10],
  grill: [76, 30, 45],
  spirit: [52, 27, 44.5],
  cart: [25, 28, 42],
  shed: [96, 120, 105],
  gravel: [120, 60, 0.5],
  gravelBed: [44, 48, 6],
  circle: [132, 132, 0.5],
  bench: [24, 16, 18],
  retaining: [200, 216, 31],
  terrace: [240, 90, 18],
  stringLights: [180, 4, 12],
  propane: [12.5, 12.5, 18],
  hammock: [120, 55, 72],
  birdFeeder: [9.375, 6.75, 22],
  boulder: [26, 21, 15],
  tank: [24, 24, 64],
  utilityStand: [26, 26, 18],
  furnace: [24, 32, 80],
  heatPump: [36, 36, 36],
  lineCover: [48, 2.625, 5.25],
  banjo: [14, 16, 41],
  acoustic: [17, 16, 45],
  cutaway: [17, 16, 45],
  twelve: [17, 16, 47],
  electric: [15, 15, 43],
  semiHollow: [17, 16, 45],
  bouzouki: [14, 16, 44],
  doormat: [30, 18, 0.375],
  guitarStand: [22, 22, 33],
  plantShelf: [54, 12, 18],
  robotDock: [15, 18.6875, 19.1875],
  litterBox: [22, 27, 29.5],
  tilePad: [30, 60, 0.0625],
  gasFire: [46, 46, 16],
  adirondack: [30, 36, 39],
  ramp: [33, 65, 22],
  flagstone: [20, 15, 1.5],
  spaSteps: [27, 26, 16],
  shrub: [40, 40, 36],
}

export const isFixture = (item: Pick<Item, 'kind'>) =>
  ['dome', 'ceiling', 'skylight', 'detector', 'chandelier', 'nestAlarm', 'growLight'].includes(item.kind)

export function createItem(room: Room, kind: Kind, name: string, w: number, d: number, h: number): Item {
  return piece.parse({
    id: uid(),
    name,
    room: room.id,
    kind,
    x: snap(room.w / 2),
    z: snap(room.d / 2),
    w,
    d,
    h,
    y:
      kind === 'towelBar' || kind === 'towelRing'
        ? 22
        : kind === 'canopy'
          ? 84
          : isFixture({ kind }) || kind === 'overhead'
            ? Math.max(0, room.h - h)
            : kind === 'stringLights'
              ? 96
              : kind === 'wallSwitch' || kind === 'fiberBox'
                ? 42
                : kind === 'wallCabinet' || kind === 'wallShelf' || kind === 'wallArt'
                  ? 54
                  : 0,
    proposed: true,
  })
}

export function fork(p: Project, source: string, name: string) {
  const selected = p.layouts.find((l) => l.id === source)
  if (!selected) throw new Error('Choose an existing layout to copy.')
  const copy = { ...structuredClone(selected), id: uid(), name }
  for (const [key, check] of Object.entries(p.checks)) {
    if (key.startsWith(`${source}:`)) p.checks[copy.id + key.slice(source.length)] = { ...check }
  }
  p.layouts.push(copy)
  return copy
}
