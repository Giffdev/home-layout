import * as T from 'three'
import type { Item, Room } from './model.ts'
import { seeded, type Kit } from './surfaces.ts'
import { gather, knob, loft, molded, tiled, tube, type Step, type V3 } from './forms.ts'
import { baseUnits, frenchDoors, ovenFront, sinkTop, toasterOven, wallUnits } from './cabinets.ts'
import * as fixture from './fixtures.ts'
import {
  batteryBackup,
  carton,
  coAlarm,
  computerDesk,
  cubeShelf,
  diskStation,
  growLight,
  meshRouter,
  barrelSpeaker,
  nestAlarm,
  paSpeaker,
  pcTower,
  poleLamp,
  printerTable,
  soji,
  speakerStands,
  studWall,
  tote,
  wasteBin,
} from './gear.ts'
import {
  chargingStand,
  clockRadio,
  fiberBox,
  floodlight,
  gardenSpot,
  lineCover,
  pipes,
  wedgeLegTable,
  wineRack,
} from './homeware.ts'
import { guitarStand, instrument, isInstrument } from './instruments.ts'
import { realSpines } from './realSpines.ts'
import { sculpted } from './sculpted.ts'
import { gardenShed } from './gardenShed.ts'
import * as yard from './yardItems.ts'

// Built-ins, appliances, plumbing and small wall fixtures, drawn in inches from the item's floor centre.
// Returns false for anything the general furniture code should draw.
export function fitted(k: Kit, g: T.Group, i: Item, r: Room, fabric: T.Material): boolean {
  const { w, d, h, finish: f, kind } = i
  if (isInstrument(kind)) {
    instrument(k, g, i)
    return true
  }
  switch (kind) {
    case 'wallSwitch':
    case 'outlet':
      if (i.y < 10 && kind === 'wallSwitch') return false
      fixture.wallPlate(k, g, i)
      return true
    case 'clockRadio':
      clockRadio(k, g, i)
      return true
    case 'wineRack':
      wineRack(k, g, i)
      return true
    case 'fiberBox':
      fiberBox(k, g, i)
      return true
    case 'pipes':
      pipes(k, g, i)
      return true
    case 'chargingStand':
      chargingStand(k, g, i)
      return true
    case 'gardenSpot':
      gardenSpot(k, g, i)
      return true
    case 'floodlight':
      floodlight(k, g, i)
      return true
    case 'lineCover':
      lineCover(k, g, i)
      return true
    case 'martiniTable':
      wedgeLegTable(k, g, i)
      return true
    case 'soji':
      soji(k, g, i)
      return true
    case 'nas':
      diskStation(k, g, i, w > 9 ? 5 : 4)
      return true
    case 'router':
      meshRouter(k, g, i)
      return true
    case 'satellite':
      barrelSpeaker(k, g, i)
      return true
    case 'nestAlarm':
      nestAlarm(k, g, i)
      return true
    case 'coAlarm':
      coAlarm(k, g, i)
      return true
    case 'cubeShelf':
      cubeShelf(k, g, i)
      return true
    case 'growLight':
      growLight(k, g, i, r)
      return true
    case 'poleLamp':
      poleLamp(k, g, i)
      return true
    case 'battery':
      batteryBackup(k, g, i)
      return true
    case 'drawerDesk':
      computerDesk(k, g, i)
      return true
    case 'pcTower':
      pcTower(k, g, i)
      return true
    case 'paSpeaker':
      paSpeaker(k, g, i)
      return true
    case 'speakerStands':
      speakerStands(k, g, i)
      return true
    case 'carton':
      carton(k, g, i)
      return true
    case 'tote':
      tote(k, g, i)
      return true
    case 'studWall':
      studWall(k, g, i)
      return true
    case 'printerTable':
      printerTable(k, g, i)
      return true
    case 'thermostat':
      fixture.thermostat(k, g, i)
      return true
    case 'console':
      if (r.floor !== 'media') return false
      couchConsole(k, g, i)
      return true
    case 'register':
      if (f === 'graphite') fixture.ceilingGrille(k, g, i)
      else fixture.floorRegister(k, g, i)
      return true
    case 'fan':
      fixture.ceilingGrille(k, g, i)
      return true
    case 'paperHolder':
      fixture.paperHolder(k, g, i)
      return true
    case 'bin':
      if (Math.abs(w - d) > 1) wasteBin(k, g, i)
      else fixture.trashCan(k, g, i)
      return true
    case 'footstool':
      fixture.footStool(k, g, i)
      return true
    case 'doormat': {
      k.box(g, 0, h / 2, 0, w, h, d, 'black', 0.1)
      const face = k.add(
        g,
        k.geometry('doormat', () => new T.PlaneGeometry()),
        k.doormat(),
        0,
        h + 0.02,
        0,
      )
      face.scale.set(w, d, 1)
      face.rotation.x = -Math.PI / 2
      return true
    }
    case 'guitarStand':
      guitarStand(k, g, i)
      return true
    case 'towelRing':
      fixture.towelRing(k, g, i)
      return true
    case 'vent':
      if (h < w) return false
      fixture.returnGrille(k, g, i)
      return true
    case 'bookRow':
      return realSpines(k, g, i)
    case 'chair':
      if (f !== 'ivory') return false
      armchair(k, g, i, fabric)
      return true
    case 'torchiere':
      fixture.torchiere(k, g, i)
      return true
    case 'washstand':
      fixture.washstand(k, g, i)
      return true
    case 'washer':
    case 'dryer':
      fixture.laundryMachine(k, g, i)
      return true
    case 'vanity':
      fixture.vanityUnit(k, g, i)
      return true
    case 'bathShelf':
      fixture.rollingCart(k, g, i)
      return true
    case 'towelBar':
      fixture.towelRail(
        k,
        g,
        i,
        f === 'teal'
          ? [
              ['dusk', -6.1, 12],
              ['seafoam', 5.7, 11],
            ]
          : r.level === 'upper'
            ? [
                ['tangerine', -5.6, 9],
                ['blueGray', 5.4, 10],
              ]
            : [['slate', 2, 15]],
      )
      return true
    case 'shower':
    case 'rainShower':
      fixture.tubAlcove(k, g, i)
      return true
    case 'toilet':
      fixture.toilet(k, g, i)
      fixture.flush(k, g, i, r.level === 'upper')
      return true
    case 'stool':
      fixture.wireStool(k, g, i, fabric)
      return true
    case 'toaster':
      toasterOven(k, g, i)
      return true
    case 'oven':
      ovenFront(k, g, i)
      return true
    case 'fridge':
      frenchDoors(k, g, i)
      return true
    case 'worktop':
      k.box(g, 0, h / 2, 0, w, h, d, k.butcherBlock(), 0.16)
      return true
    case 'tiles':
      k.box(g, 0, h / 2, -0.05, w, h, d - 0.1, 'mist')
      tiled(k, g, [0, h / 2, d / 2], w, h, k.wallTile('stack'), [32, 24], [i.x % 32, 12])
      return true
    case 'wallCabinet':
      if (!i.fronts) return false
      wallUnits(k, g, i)
      return true
    case 'low':
    case 'sink':
      if (!i.fronts) return false
      baseUnits(k, g, i, -d / 2, d / 2 - (kind === 'sink' ? 0.75 : 0), kind === 'sink' ? h - 1.5 : h)
      if (kind === 'sink') sinkTop(k, g, i)
      return true
    case 'island':
      if (!i.fronts) return false
      // The cabinets back onto a painted half wall. The block carries on over it, to the stools.
      baseUnits(k, g, i, d / 2 - 26.6, d / 2 - 1, h - 1.5)
      k.box(g, 0, h - 0.75, 0, w, 1.5, d, k.butcherBlock(), 0.16)
      return true
    case 'rug':
      if (f === 'denim') {
        fixture.shagMat(k, g, i)
        return true
      }
      if (f !== 'navy' && f !== 'sage' && f !== 'graphite') return false
      k.box(
        g,
        0,
        h / 2,
        0,
        w,
        h,
        d,
        f === 'navy'
          ? k.printed('outdoor')
          : f === 'sage'
            ? k.printed('bathMat')
            : k.mat('graphite', 'terry'),
      )
      return true
    case 'seat':
      if (f === 'teak') slingChair(k, g, i)
      else diningChair(k, g, i, fabric)
      return true
    case 'wallShelf':
      if (r.floor !== 'cork') return false
      k.box(g, 0, h / 2, 0, w, h, d, 'ebony', 0.1)
      growlers(k, g, i)
      return true
    case 'chinaCabinet':
      if (!i.spines) return false
      glassCabinet(k, g, i)
      return true
    case 'hangingPot':
      hangingPot(k, g, i)
      return true
    case 'shed':
      gardenShed(k, g, i)
      return true
    case 'ramp':
      yard.shedRamp(k, g, i)
      return true
    case 'heatPump':
      // A tall cube is the older kind that blows upward.
      if (d > w * 0.6) return false
      yard.sideDischarge(k, g, i)
      return true
    case 'gasFire':
    case 'firepit':
      yard.firePit(k, g, i)
      return true
    case 'adirondack':
      yard.adirondack(k, g, i)
      return true
    case 'spaSteps':
      yard.spaSteps(k, g, i)
      return true
    case 'flagstone':
      yard.flagstone(k, g, i)
      return true
    case 'hammock':
      yard.hammock(k, g, i)
      return true
    case 'birdFeeder':
      yard.birdFeeder(k, g, i)
      return true
    case 'boulder':
      yard.boulder(k, g, i)
      return true
    case 'canopy':
      yard.pergola(k, g, i)
      return true
    case 'spa':
      if (!i.covered) return false
      yard.coveredSpa(k, g, i)
      return true
    case 'shrub':
    case 'roseBush':
    case 'hibiscus':
      yard.shrub(k, g, i)
      return true
    default:
      return false
  }
}

// Three glass doors over two shelves, with photographed boxes behind them where the item has them.
function glassCabinet(k: Kit, g: T.Group, i: Item) {
  const { w, d, h } = i
  const wood = 'espresso'
  const board = 1.18,
    gap = (h * 0.953 - board - 2.5) / 3
  for (const x of [-1, 1])
    for (const z of [-1, 1]) k.box(g, x * (w / 2 - 1.4), 1.3, z * (d / 2 - 1.5), 2, 2.6, 2, wood, 0.1)
  for (const x of [-1, 1]) k.box(g, x * (w / 2 - 0.5), h / 2 + 0.6, -0.4, 1, h - 2.6, d - 0.8, wood, 0.08)
  for (const x of [-1, 1]) k.box(g, (x * w) / 6, h / 2 + 0.6, -0.8, 1.1, h - 4, d - 2.4, wood)
  k.box(g, 0, h / 2 + 0.6, -d / 2 + 0.3, w - 1.6, h - 3, 0.5, wood)
  for (let n = 0; n < 3; n++)
    k.box(g, 0, 2.5 + n * gap + board / 2, -0.8, w - 1.6, board, d - 2.4, wood, 0.05)
  k.box(g, 0, h - 0.7, 0, w, 1.4, d, wood, 0.16)
  realSpines(k, g, i)
  const door: Step[] = [
    [0, -0.85],
    [0, -0.05],
    [0.05, 0],
    [1.75, 0],
    [1.85, -0.12],
    [2, -0.8],
  ]
  const wide = (w - 1) / 3,
    tall = h - 4.4
  for (const n of [-1, 0, 1]) {
    k.add(g, molded(k, wide - 0.14, tall, door, true), wood, n * wide, 2.7 + tall / 2, d / 2 - 0.05)
    k.box(g, n * wide, 2.7 + tall / 2, d / 2 - 0.5, wide - 3.6, tall - 3.6, 0.12, k.clearGlass())
    knob(k, g, n * wide + (n < 1 ? 1 : -1) * (wide / 2 - 1), 2.7 + tall * 0.56, d / 2 - 0.05, 0.42, 'iron')
  }
  // Striped planter, a blue lava lamp and three candles.
  const at = -w * 0.38,
    front = 2.8
  const pot = (y: number, tallness: number, a: number, b: number) =>
    loft(k, `striped:${y}`, [
      { y: 0, w: a, d: a },
      { y: tallness, w: b, d: b },
    ])
  for (const [y, tallness, a, b, tone] of [
    [0, 1.7, 5, 5.5, 'powder'],
    [1.7, 0.9, 5.5, 5.8, 'golden'],
    [2.6, 0.9, 5.8, 6.1, 'ceramic'],
    [3.5, 1.2, 6.1, 6.4, 'cherry'],
    [4.7, 2.4, 6.4, 6.9, 'ceramic'],
  ] as const)
    k.add(g, pot(y, tallness, a, b), tone, at, h + y, front)
  k.cylinder(g, at, h + 6.7, front, 3.2, 0.2, 'soil')
  const plant = k.add(g, sculpted(k, 'birdsnest'), k.leafage('birdsnest'), at, h + 6.7, front)
  plant.scale.set(4.4, 9.5, 4.4)
  plant.rotation.y = 0.8
  const lamp = w * 0.13
  k.add(
    g,
    loft(k, 'lava-base', [
      { y: 0, w: 4, d: 4 },
      { y: 4.4, w: 2.2, d: 2.2 },
      { y: 5, w: 2.7, d: 2.7 },
    ]),
    'steel',
    lamp,
    h,
    0,
  )
  k.add(
    g,
    loft(k, 'lava-glass', [
      { y: 5, w: 2.7, d: 2.7 },
      { y: 7.6, w: 3.3, d: 3.3 },
      { y: 12.6, w: 1.9, d: 1.9 },
    ]),
    'dialBlue',
    lamp,
    h,
    0,
  )
  k.cylinder(g, lamp, h + 13.4, 0, 0.6, 1.7, 'steel', 1.6)
  for (const [x, z, tallness] of [
    [0.24, 1.6, 3.4],
    [0.29, -0.8, 4.6],
    [0.34, 1.4, 2.8],
  ])
    k.cylinder(g, w * x, h + tallness / 2, z, 1.4, tallness, 'ceramic')
}

// Growlers and a wooden box along the top of the shelf, with a puck light underneath.
function growlers(k: Kit, g: T.Group, { w, h }: Item) {
  const jug = [
    { y: 0, w: 4.6, d: 4.6 },
    { y: 0.5, w: 5, d: 5 },
    { y: 6, w: 5, d: 5 },
    { y: 8, w: 3.6, d: 3.6 },
    { y: 9.2, w: 1.7, d: 1.7 },
    { y: 10.4, w: 1.5, d: 1.5 },
    { y: 10.45, w: 0.1, d: 0.1 },
  ]
  for (const [at, size] of [
    [0.12, 0.62],
    [0.23, 1],
    [0.33, 0.88],
    [0.43, 0.94],
  ]) {
    const x = w * at
    k.add(g, loft(k, 'growler', jug, 28), 'amber', x, h, 0.4).scale.setScalar(size)
    k.cylinder(g, x, h + 10.7 * size, 0.4, 0.95 * size, 0.7 * size, 'ceramic')
    const ear = k.geometry('growler-ear', () => new T.TorusGeometry(1.1, 0.24, 7, 18))
    k.add(g, ear, 'amber', x + 1.75 * size, h + 8.4 * size, 0.4).scale.setScalar(size)
  }
  k.box(g, -w * 0.27, h + 2.4, 0, 13, 4.8, 5.4, 'cork', 0.1)
  k.cylinder(g, 0, -0.25, 1, 1.6, 0.5, 'white')
}

// A small pot on cords with strands trailing to the sill: round pearls, or flatter leaves.
function hangingPot(k: Kit, g: T.Group, i: Item) {
  const { h } = i
  const pearls = i.finish === 'rust'
  const top = h - 22.5,
    pot = 4.8
  for (let n = 0; n < 3; n++) {
    const a = n * 2.094 + 0.5
    const cord = tube(
      k,
      `pot-cord:${h}:${n}`,
      [
        [Math.sin(a) * 3, top - 0.2, Math.cos(a) * 3],
        [Math.sin(a) * 1.6, top + 10.5, Math.cos(a) * 1.6],
        [0, h - 0.6, 0],
      ],
      0.09,
      8,
      5,
    )
    k.add(g, cord, pearls ? 'mocha' : 'natural', 0, 0, 0)
  }
  const bowl = loft(k, `hanging-pot:${h}`, [
    { y: 0, w: 2.6, d: 2.6 },
    { y: 0.4, w: 4.4, d: 4.4 },
    { y: 2.2, w: 5.9, d: 5.9 },
    { y: pot, w: 6.3, d: 6.3 },
    { y: pot, w: 5.7, d: 5.7 },
    { y: pot - 0.9, w: 5.5, d: 5.5 },
    { y: pot - 0.95, w: 0.1, d: 0.1 },
  ])
  k.add(g, bowl, pearls ? 'rust' : 'maple', 0, top - pot, 0)
  if (pearls) k.cylinder(g, 0, top - 0.9, 0, 3.17, 1.7, 'ceramic', 0.98)
  const random = seeded(Math.round(i.z))
  const beads: [V3, V3?][] = []
  for (let n = 0; n < 19; n++) {
    const a = n * 2.4 + random(),
      long = (top - 1) * (0.42 + random() * 0.56),
      r = 3.1 + random() * 0.5
    for (let y = 0; y < long; y += pearls ? 0.66 : 1.05) {
      const sway = Math.sin(y * 0.3 + n) * 0.22
      const size = (pearls ? 0.3 : 0.42) * (0.85 + random() * 0.35)
      beads.push([
        [
          Math.sin(a) * r + sway + (random() - 0.5) * 0.4,
          top - 0.1 - y,
          Math.cos(a) * r + (random() - 0.5) * 0.4,
        ],
        pearls ? [size, size, size] : [size * 1.1, size * 1.5, size * 0.5],
      ])
    }
  }
  for (let n = 0; n < 40; n++) {
    const a = random() * 6.28,
      r = random() * 2.9
    beads.push([
      [Math.sin(a) * r, top - 0.2 + random() * 0.5, Math.cos(a) * r],
      [0.36, 0.34, 0.36],
    ])
  }
  const strands = gather(k, `trail:${i.z}:${h}`, () => new T.OctahedronGeometry(1, 1), beads)
  k.add(g, strands, pearls ? 'moss' : 'leaf', 0, 0, 0)
}

// Low lounge chair with a tall rounded back, slim arms, and one plump seat and back cushion with sewn edges.
function armchair(k: Kit, g: T.Group, { w, d, h }: Item, fabric: T.Material) {
  const foot = 5.4,
    arm = 4.7,
    armTop = h * 0.7,
    seatTop = h * 0.53
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const leg = k.cylinder(g, x * (w / 2 - 3), foot / 2, z * (d / 2 - 3.2), 0.62, foot + 0.6, 'ebony', 1.7)
      leg.rotation.set(Math.PI + z * 0.09, 0, x * 0.09)
    }
  k.box(g, 0, foot + 3.1, 0.4, w - 1.2, 6.2, d - 2.4, fabric, 1.5)
  for (const side of [-1, 1])
    k.box(
      g,
      side * (w / 2 - arm / 2),
      (foot + 0.6 + armTop) / 2,
      0.9,
      arm,
      armTop - foot - 0.6,
      d - 2.4,
      fabric,
      2.2,
    )
  const shell = k.box(g, 0, (foot + h) / 2, -d / 2 + 3.2, w - 0.6, h - foot, 5.4, fabric, 2.6)
  shell.rotation.x = -0.09
  const inner = w - arm * 2 - 0.3
  const pad = (key: string, a: number, b: number, thick: number) =>
    loft(
      k,
      `pad:${key}:${a}:${b}:${thick}`,
      [
        { y: 0, w: a - 1.6, d: b - 1.6, p: 8 },
        { y: 0.35, w: a - 0.5, d: b - 0.5, p: 9 },
        { y: 0.72, w: a - 0.08, d: b - 0.08, p: 10 },
        { y: 0.9, w: a + 0.16, d: b + 0.16, p: 10 },
        { y: 1.08, w: a - 0.06, d: b - 0.06, p: 10 },
        { y: thick * 0.45, w: a, d: b, p: 10 },
        { y: thick - 1.75, w: a - 0.1, d: b - 0.1, p: 10 },
        { y: thick - 1.57, w: a + 0.1, d: b + 0.1, p: 10 },
        { y: thick - 1.39, w: a - 0.2, d: b - 0.2, p: 9 },
        { y: thick - 0.95, w: a - 1.4, d: b - 1.4, p: 7 },
        { y: thick - 0.5, w: a - 5, d: b - 5, p: 5 },
        { y: thick - 0.14, w: a * 0.5, d: b * 0.5, p: 3 },
        { y: thick, w: 0.1, d: 0.1 },
      ],
      72,
    )
  const deep = d - 8.6
  k.add(g, pad('seat', inner, deep, 6.4), fabric, 0, seatTop - 6.4, d / 2 - 0.9 - deep / 2)
  const tall = h - seatTop - 1.4
  const rest = k.add(g, pad('back', inner - 0.2, tall, 6), fabric, 0, seatTop + tall / 2 + 0.1, -d / 2 + 5.2)
  rest.rotation.x = Math.PI / 2 - 0.15
}

// Square-backed dining chair: padded seat, and a frame that shows eight cream panels from behind.
function diningChair(k: Kit, g: T.Group, { w, d, h }: Item, fabric: T.Material) {
  const seat = 15.9
  for (const side of [-1, 1]) {
    k.box(g, side * (w / 2 - 0.9), seat / 2, d / 2 - 1.1, 1.5, seat, 1.5, 'espresso', 0.12)
    k.box(g, side * (w / 2 - 0.85), h * 0.5, -d / 2 + 1.5, 1.6, h, 1.6, 'espresso', 0.14).rotation.x = -0.075
  }
  k.box(g, 0, seat - 0.4, 0.2, w - 1.2, 2.3, d - 2, 'espresso', 0.12)
  const pad = loft(k, `chair-pad:${w}:${d}`, [
    { y: 0, w: w - 0.9, d: d - 2.4, p: 9 },
    { y: 0.7, w: w - 0.2, d: d - 1.7, p: 8 },
    { y: 1.9, w: w - 0.3, d: d - 1.8, p: 8 },
    { y: 2.7, w: w - 1.6, d: d - 3.1, p: 7 },
    { y: 3, w: w * 0.55, d: d * 0.55, p: 4 },
    { y: 3.05, w: 0.1, d: 0.1 },
  ])
  k.add(g, pad, fabric, 0, seat + 0.7, 0.6)
  const tall = h - seat - 4.4
  const back = new T.Group()
  back.position.set(0, h - 0.35 - tall / 2, -d / 2 + 1.05)
  back.rotation.x = -0.075
  g.add(back)
  k.box(back, 0, 0, 0.55, w - 3, tall - 2, 1.3, fabric, 0.42)
  for (const y of [tall / 2 - 0.8, -tall / 2 + 0.8])
    k.box(back, 0, y, 0.1, w - 2.6, 1.6, 1.4, 'espresso', 0.12)
  const cell = (tall - 3.2) / 4
  for (const n of [-1, 0, 1]) k.box(back, 0, n * cell, -0.25, w - 2.6, 1.2, 0.8, 'espresso', 0.08)
  k.box(back, 0, 0, -0.25, 2.9, tall - 1.4, 0.8, 'espresso', 0.08)
}

// Teak armchair with a woven blue seat and back stretched between the rails.
function slingChair(k: Kit, g: T.Group, { w, d, h }: Item) {
  for (const x of [-1, 1]) {
    const at = x * (w / 2 - 1.2)
    k.box(g, at, h * 0.33, d / 2 - 1.6, 1.7, h * 0.66, 1.7, 'agedTeak', 0.16)
    k.box(g, at, h * 0.5, -d / 2 + 2.1, 1.7, h, 1.8, 'agedTeak', 0.16).rotation.x = -0.12
    k.box(g, at, h * 0.45, 0, 1.3, 2.3, d - 4, 'agedTeak', 0.14)
    k.box(g, at, h * 0.67, 0.4, 2.5, 1, d - 2.4, 'agedTeak', 0.3)
  }
  for (const z of [-1, 1]) k.box(g, 0, h * 0.44, z * (d / 2 - 1.9), w - 3.6, 2.2, 1.1, 'agedTeak', 0.14)
  k.box(g, 0, h * 0.965, -d / 2 + 0.2, w - 3.4, 2.4, 1.1, 'agedTeak', 0.2)
  k.box(g, 0, h * 0.56, -d / 2 + 1.9, w - 3.4, 1.6, 0.9, 'agedTeak', 0.16)
  const cloth = k.mat('sling', 'linen')
  cloth.side = T.DoubleSide
  const sling = k.geometry('sling', () => {
    const sheet = new T.PlaneGeometry(1, 1, 10, 10)
    const { position } = sheet.attributes
    for (let n = 0; n < position.count; n++) {
      const x = position.getX(n) * 2,
        y = position.getY(n) * 2
      position.setZ(n, -0.9 * (1 - x * x) * (1 - y * y * 0.4))
    }
    sheet.computeVertexNormals()
    return sheet
  })
  const base = k.add(g, sling, cloth, 0, h * 0.505, 0.2)
  base.scale.set(w - 3.6, d - 3.6, 1)
  base.rotation.x = -Math.PI / 2
  const rest = k.add(g, sling, cloth, 0, h * 0.755, -d / 2 + 1.15)
  rest.scale.set(w - 3.6, h * 0.38, 0.8)
  rest.rotation.x = -0.12
}

// Storage console between couch sections: a cloth-covered box with a wood lid set down inside its lip.
function couchConsole(k: Kit, g: T.Object3D, i: Item) {
  const { w, d, h, finish } = i
  const cloth = k.mat('white', 'flecked')
  const feet = 2.4,
    lip = 1.05,
    drop = 0.35
  k.box(g, 0, (feet + h - 1.2) / 2, 0, w, h - 1.2 - feet, d, cloth, 0.5)
  for (const side of [-1, 1]) {
    k.box(g, side * (w / 2 - lip / 2), h - 1.6, 0, lip, 3.2, d, cloth, 0.42)
    k.box(g, 0, h - 1.6, side * (d / 2 - lip / 2), w - 0.4, 3.2, lip, cloth, 0.42)
    for (const end of [-1, 1])
      k.box(g, side * (w / 2 - 2), feet / 2, end * (d / 2 - 2), 2.4, feet, 2.4, 'black', 0.15)
  }
  k.box(g, 0, h - drop - 0.5, 0, w - lip * 2 + 0.1, 1, d - lip * 2 + 0.1, finish, 0.06)
}
