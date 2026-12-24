// Writes "Sample home.studio.json": an invented single-story house, to try the planner with.
//
//   node sample/build.mjs
//
// Everything is in inches. Looking out at the street from inside, x runs from left to right, z runs toward the back yard
// behind you, and y is up. A room's x and z are its front left corner; its items are placed from that corner, at their own
// middle. r turns an item: 0 has its back to the street, 90 to the right, 180 to the back yard, 270 to the left.
import { writeFile } from 'node:fs/promises'
import { readProject } from '../src/model.ts'

const wall = (side, rest = {}, openings = []) => ({ side, ...rest, openings })
const opening = (id, kind, off, w, h, sill = 0, rest = {}) => ({
  id,
  name: rest.name ?? id,
  kind,
  off,
  w,
  h,
  sill,
  ...rest,
})
const window = (id, off, w, h, sill, rest) =>
  opening(id, 'window', off, w, h, sill, { name: 'Window', ...rest })
const door = (id, name, off, rest) => opening(id, 'door', off, 30, 80, 0, { name, ...rest })
// Two finished walls with studs between them.
const partition = { thick: 4.5 }

const inside = { level: 'main', y: 0, h: 102 }
const flat = (step, cols, rows) => ({ base: { x: 0, z: 0, step, cols, heights: Array(cols * rows).fill(0) } })
const posts = (length, height) =>
  Array.from({ length: Math.round(length / 96) + 1 }, (_, n, all = Math.round(length / 96)) => [
    Math.round((length * n) / all),
    0,
    height,
  ])

const rooms = [
  {
    ...inside,
    id: 'living',
    name: 'Living room',
    x: 0,
    z: 0,
    w: 228,
    d: 186,
    floor: 'wood',
    view: [196, 160, 300],
    walls: [
      wall('N', { street: true }, [window('living-front', 66, 96, 60, 24)]),
      wall('W', { siding: true }),
      wall('E', { ...partition, backRoom: 'hall' }, [opening('living-opening', 'open', 96, 78, 84)]),
    ],
  },
  {
    ...inside,
    id: 'hall',
    name: 'Hall',
    x: 232.5,
    z: 0,
    w: 66,
    d: 186,
    floor: 'wood',
    view: [36, 40, 180],
    walls: [
      wall('N', { street: true }, [opening('front-door', 'door', 8, 36, 80, 0, { name: 'Front door' })]),
    ],
  },
  {
    ...inside,
    id: 'dining',
    name: 'Dining area',
    x: 0,
    z: 186,
    w: 132,
    d: 150,
    floor: 'wood',
    view: [112, 20, 215],
    walls: [
      wall('W', { siding: true }, [window('dining-side', 36, 66, 48, 32)]),
      wall('S', { siding: true }, [opening('deck-slider', 'slider', 30, 72, 80, 0, { name: 'Deck slider' })]),
    ],
  },
  {
    ...inside,
    id: 'kitchen',
    name: 'Kitchen',
    x: 132,
    z: 186,
    w: 166.5,
    d: 150,
    floor: 'tile',
    view: [30, 12, 140],
    walls: [wall('S', { siding: true }, [window('sink-window', 34, 42, 36, 44)])],
  },
  {
    ...inside,
    id: 'bedroom',
    name: 'Bedroom',
    x: 303,
    z: 0,
    w: 177,
    d: 121.5,
    floor: 'carpet',
    view: [40, 72, 60],
    walls: [
      wall('N', { street: true }, [window('bedroom-front', 58, 66, 50, 34, { shade: 0.3 })]),
      wall('E', { siding: true }),
      wall('W', { ...partition, backRoom: 'hall' }, [door('bedroom-door', 'Bedroom door', 82)]),
      wall('S', { ...partition, backRoom: 'bath' }),
    ],
  },
  {
    ...inside,
    id: 'bath',
    name: 'Bathroom',
    x: 303,
    z: 126,
    w: 177,
    d: 60.5,
    floor: 'plankTile',
    paint: 'mist',
    ceiling: 'plaster',
    view: [28, 24, 110],
    walls: [
      wall('E', { siding: true }),
      wall('W', { ...partition, backRoom: 'hall' }, [door('bath-door', 'Bathroom door', 12)]),
      wall('S', { ...partition, backRoom: 'study' }),
    ],
  },
  {
    ...inside,
    id: 'study',
    name: 'Study',
    x: 303,
    z: 191,
    w: 177,
    d: 145,
    floor: 'carpet',
    view: [34, 60, 130],
    walls: [
      wall('E', { siding: true }, [window('study-side', 48, 54, 48, 34)]),
      wall('S', { siding: true }, [window('study-back', 64, 66, 48, 34)]),
      wall('W', { ...partition, backRoom: 'kitchen' }, [door('study-door', 'Study door', 8)]),
    ],
  },
  {
    id: 'deck',
    name: 'Deck',
    level: 'yard',
    floor: 'deck',
    x: 0,
    z: 336,
    w: 192,
    d: 132,
    y: -1,
    h: 96,
    chamfers: [{ corner: 'SE', w: 26, d: 26 }],
    view: [96, 24, 180],
  },
  {
    id: 'patio',
    name: 'Patio',
    level: 'yard',
    floor: 'pavers',
    x: -140,
    z: 336,
    w: 140,
    d: 132,
    y: -6,
    h: 96,
  },
  {
    id: 'garden',
    name: 'Back garden',
    level: 'yard',
    floor: 'grass',
    x: -140,
    z: 336,
    w: 774,
    d: 480,
    y: -6,
    h: 96,
    notch: { corner: 'NW', w: 332, d: 132 },
    ground: flat(80, 11, 7),
    view: [430, 420, 330],
    walls: [
      wall('S', { style: 'fence', h: 66, fence: { posts: posts(774, 66), wood: 'golden' } }),
      wall('W', { style: 'fence', h: 66, from: 0, fence: { posts: posts(480, 66), wood: 'golden' } }),
      wall('E', { style: 'fence', h: 66, fence: { posts: posts(480, 66), wood: 'golden' } }),
    ],
  },
  {
    id: 'side-path',
    name: 'Side path',
    level: 'yard',
    floor: 'gravel',
    x: -140,
    z: 0,
    w: 140,
    d: 336,
    y: -6,
    h: 96,
  },
  {
    id: 'side-lawn',
    name: 'Side lawn',
    level: 'yard',
    floor: 'grass',
    x: 480,
    z: 0,
    w: 154,
    d: 336,
    y: -6,
    h: 96,
    ground: flat(80, 4, 6),
  },
  {
    id: 'driveway',
    name: 'Driveway',
    level: 'front',
    floor: 'concrete',
    x: -140,
    z: -300,
    w: 140,
    d: 300,
    y: -6,
    h: 96,
    view: [118, 40, 140],
  },
  {
    id: 'front-lawn',
    name: 'Front lawn',
    level: 'front',
    floor: 'grass',
    x: 0,
    z: -300,
    w: 634,
    d: 300,
    y: -6,
    h: 96,
    ground: flat(80, 9, 5),
    view: [270, 40, 180],
  },
]

const items = []
const put = (room, kind, name, x, z, w, d, h, rest = {}) =>
  items.push({ id: `${room}-${items.length + 1}`, name, kind, room, x, z, w, d, h, ...rest })

// Living room
put('living', 'rug', 'Wool rug', 92, 93, 96, 120, 0.25, { finish: 'greige' })
put('living', 'sofa', 'Three-seat sofa', 150, 93, 86, 37, 33, { r: 90, finish: 'slate', inventoryId: 'sofa' })
put('living', 'round', 'Coffee table', 92, 93, 36, 36, 17, { finish: 'walnut' })
put('living', 'chair', 'Reading chair', 78, 160, 31, 34, 33, { r: 170, finish: 'sage' })
put('living', 'mediaConsole', 'Media console', 11, 93, 60, 19, 23.375, { r: 270, finish: 'walnut' })
put('living', 'tv', 'Television', 6, 93, 57, 3, 33, { r: 270, y: 25, finish: 'black', inventoryId: 'tv' })
put('living', 'floorstander', 'Speaker · left', 10, 44, 11.5625, 14.625, 40.75, {
  r: 278,
  finish: 'walnut',
  inventoryId: 'speakers',
})
put('living', 'floorstander', 'Speaker · right', 10, 142, 11.5625, 14.625, 40.75, {
  r: 262,
  finish: 'walnut',
  inventoryId: 'speakers',
})
put('living', 'shelf', 'Bookcase', 24, 8, 36, 14, 72, { finish: 'walnut' })
put('living', 'torchiere', 'Floor lamp', 210, 18, 15, 15, 70, { finish: 'steel' })
put('living', 'plant', 'Fiddle-leaf fig', 184, 20, 22, 22, 60, { finish: 'ivory' })
put('living', 'wallArt', 'Framed print', 227, 46, 34, 1.5, 26, { r: 90, y: 50, finish: 'black' })
put('living', 'dome', 'Ceiling light', 114, 93, 14, 14, 4.5, { y: 97.5, finish: 'ivory' })

// Hall
put('hall', 'doormat', 'Doormat', 26, 16, 30, 18, 0.375, { finish: 'charcoal' })
put('hall', 'console', 'Hall table', 7, 60, 40, 12, 32, { r: 270, finish: 'oak' })
put('hall', 'dome', 'Hall light', 33, 100, 12, 12, 4.5, { y: 97.5, finish: 'ivory' })
put('hall', 'nestAlarm', 'Smoke alarm', 33, 140, 5.3125, 5.3125, 1.5, { y: 100.5, finish: 'ivory' })

// Dining area
put('dining', 'rug', 'Flatweave rug', 64, 64, 104, 84, 0.25, { finish: 'navy' })
put('dining', 'table', 'Dining table', 64, 64, 72, 38, 30, { finish: 'oak', inventoryId: 'table' })
for (const x of [45, 83]) {
  put('dining', 'seat', 'Dining chair', x, 34, 19, 21, 33, { finish: 'oat' })
  put('dining', 'seat', 'Dining chair', x, 94, 19, 21, 33, { r: 180, finish: 'oat' })
}
put('dining', 'chandelier', 'Chandelier', 64, 64, 30, 30, 18, { y: 62 })
put('dining', 'plant', 'Snake plant', 14, 132, 15, 15, 38, { finish: 'rust' })

// Kitchen
const run = { r: 180, finish: 'ivory' }
put('kitchen', 'low', 'Drawers', 12, 137.5, 24, 25, 34.5, { ...run, fronts: ['24:drawers4'] })
put('kitchen', 'worktop', 'Butcher block', 12, 137.5, 24, 25, 1.5, { r: 180, y: 34.5, finish: 'maple' })
put('kitchen', 'sink', 'Sink and dishwasher', 55, 137.5, 62, 25, 36, {
  ...run,
  fronts: ['2:filler', '36:sinkDoors', '24:dishwasher'],
})
put('kitchen', 'low', 'Pull-out', 92, 137.5, 12, 25, 34.5, { ...run, fronts: ['12:pullout'] })
put('kitchen', 'worktop', 'Butcher block', 92, 137.5, 12, 25, 1.5, { r: 180, y: 34.5, finish: 'maple' })
put('kitchen', 'oven', 'Range', 113.5, 137.5, 30, 25, 36, { r: 180, finish: 'steel', inventoryId: 'range' })
put('kitchen', 'fridge', 'Refrigerator', 147.5, 132, 36, 34, 70, {
  r: 180,
  finish: 'charcoal',
  inventoryId: 'fridge',
})
put('kitchen', 'wallCabinet', 'Upper cabinets', 16, 143.5, 32, 13, 34, {
  ...run,
  y: 54,
  fronts: ['16:doorR', '16:doorL'],
})
put('kitchen', 'wallCabinet', 'Upper cabinets', 103.5, 143.5, 50, 13, 34, {
  ...run,
  y: 54,
  fronts: ['25:doorR', '25:doorL'],
})
put('kitchen', 'wallCabinet', 'Over the fridge', 147.5, 137.5, 36, 25, 16, {
  ...run,
  y: 72,
  fronts: ['18:doorR', '18:doorL'],
})
put('kitchen', 'island', 'Island', 78, 60, 66, 36, 36, {
  finish: 'navy',
  fronts: ['18:drawers4', '30:falseDoors', '18:pullout'],
})
for (const x of [62, 94]) put('kitchen', 'stool', 'Counter stool', x, 32, 17, 18, 34, { finish: 'charcoal' })
put('kitchen', 'wineRack', 'Wine rack', 99, 62, 13.1875, 12.625, 16.5, { r: 200, y: 36, finish: 'black' })
put('kitchen', 'toaster', 'Toaster oven', 14, 139, 17, 13, 10, { r: 180, y: 36, finish: 'steel' })
put('kitchen', 'dome', 'Kitchen light', 80, 70, 14, 14, 4.5, { y: 97.5, finish: 'ivory' })

// Bedroom
put('bedroom', 'rug', 'Bedroom rug', 96, 66, 108, 84, 0.25, { finish: 'powder' })
put('bedroom', 'platform', 'Bed frame', 96, 75, 64, 84, 13, { r: 180, finish: 'walnut' })
put('bedroom', 'mattress', 'Queen mattress', 96, 75, 60, 80, 11, { r: 180, y: 13, finish: 'ivory' })
put('bedroom', 'headboard', 'Headboard', 96, 119.25, 64, 4, 50, { r: 180, finish: 'greige' })
put('bedroom', 'nightstand', 'Nightstand', 50, 110.5, 22, 20, 25, { r: 180, finish: 'walnut' })
put('bedroom', 'nightstand', 'Nightstand', 142, 110.5, 22, 20, 25, { r: 180, finish: 'walnut' })
put('bedroom', 'dresser', 'Dresser', 166.5, 44, 60, 20, 73, { r: 90, finish: 'walnut' })
put('bedroom', 'wardrobe', 'Wardrobe', 26, 12.5, 44, 24, 78, { finish: 'ivory' })
put('bedroom', 'dome', 'Bedroom light', 88, 60, 14, 14, 4.5, { y: 97.5, finish: 'ivory' })

// Bathroom
put('bath', 'vanity', 'Vanity and mirror', 66, 49.25, 42, 22, 84, { r: 180, finish: 'greige' })
put('bath', 'toilet', 'Toilet', 110, 45.75, 18, 29, 28, { r: 180, finish: 'ivory' })
put('bath', 'shower', 'Tub and shower', 161, 30.25, 60, 31, 92, { r: 90, finish: 'ivory' })
put('bath', 'towelBar', 'Towel bar', 70, 1.875, 26, 3.5, 29, { y: 22, finish: 'slate' })
put('bath', 'rug', 'Bath mat', 122, 18, 30, 20, 0.5, { finish: 'teal' })
put('bath', 'dome', 'Bathroom light', 80, 28, 12, 12, 4.5, { y: 97.5, finish: 'ivory' })

// Study
put('study', 'rug', 'Study rug', 96, 78, 96, 72, 0.25, { finish: 'stone' })
put('study', 'drawerDesk', 'Desk', 97, 128, 66, 28, 30, { r: 180, finish: 'walnut' })
put('study', 'monitor', 'Monitor · left', 84, 132, 22.1875, 8.3125, 19.1875, {
  r: 188,
  y: 30,
  finish: 'black',
  inventoryId: 'monitors',
})
put('study', 'monitor', 'Monitor · right', 110, 132, 22.1875, 8.3125, 19.1875, {
  r: 172,
  y: 30,
  finish: 'black',
  inventoryId: 'monitors',
})
put('study', 'officeChair', 'Desk chair', 97, 98, 25, 26, 42, { finish: 'black' })
put('study', 'shelf', 'Bookcase', 80, 8, 40, 15, 72, { finish: 'oak' })
put('study', 'shelf', 'Bookcase', 121, 8, 40, 15, 72, { finish: 'oak' })
put('study', 'acoustic', 'Acoustic guitar', 160, 26, 17, 16, 45, {
  r: 50,
  finish: 'spruce',
  inventoryId: 'guitar',
})
put('study', 'keyboard', 'Digital piano', 12, 92, 50, 16, 34, {
  r: 270,
  finish: 'black',
  inventoryId: 'piano',
})
put('study', 'plant', 'Rubber plant', 160, 126, 18, 18, 46, { finish: 'ivory' })
put('study', 'dome', 'Study light', 88, 72, 14, 14, 4.5, { y: 97.5, finish: 'ivory' })

// Outdoors
put('deck', 'table', 'Outdoor table', 70, 76, 64, 36, 29, { finish: 'teak' })
for (const x of [54, 86]) {
  put('deck', 'seat', 'Outdoor chair', x, 47, 20, 21, 34, { finish: 'teak' })
  put('deck', 'seat', 'Outdoor chair', x, 105, 20, 21, 34, { r: 180, finish: 'teak' })
}
put('patio', 'spirit', 'Gas grill', 66, 17, 52, 27, 44.5, { finish: 'black', inventoryId: 'grill' })
put('patio', 'adirondack', 'Garden chair', 34, 104, 30, 36, 39, { r: 330, finish: 'teal' })
put('patio', 'adirondack', 'Garden chair', 104, 104, 30, 36, 39, { r: 30, finish: 'teal' })
const tree = (room, name, species, x, z, h, canopy) =>
  put(room, 'tree', name, x, z, 16, 16, h, { species, canopy, finish: 'natural' })
tree('garden', 'Maple', 'maple', 620, 330, 330, 230)
tree('garden', 'Cedar', 'redCedar', 90, 420, 420, 170)
tree('garden', 'Fir', 'conifer', 700, 120, 300, 130)
tree('front-lawn', 'Weeping cherry', 'weepingCherry', 480, 130, 150, 150)
put('garden', 'gasFire', 'Fire pit', 420, 210, 46, 46, 16, { finish: 'charcoal', inventoryId: 'firepit' })
put('garden', 'adirondack', 'Garden chair', 356, 232, 30, 36, 39, { r: 285, finish: 'ivory' })
put('garden', 'adirondack', 'Garden chair', 484, 232, 30, 36, 39, { r: 75, finish: 'ivory' })
for (const [n, x] of [250, 330, 410, 490].entries())
  put('garden', 'shrub', 'Shrub', x, 448, 44 - n * 2, 42, 36 + n * 3, { finish: 'pine' })
for (const x of [34, 92, 150])
  put('front-lawn', 'shrub', 'Shrub', x + 180 * (x > 100), 274, 38, 36, 30, { finish: 'pine' })
for (let n = 0; n < 8; n++)
  put('front-lawn', 'flagstone', 'Path stone', 258 + (n % 2) * 6, 278 - n * 34, 36, 26, 1.5, {
    r: n * 47,
    finish: 'stone',
  })
put('driveway', 'sedan', 'Family car', 70, 190, 72.375, 192.6875, 56.875, { r: 180, finish: 'steel' })

// Invented records, to show what the inventory keeps. No serial, price or shop here is real.
const record = (id, name, room, model, paid, purchased, rest = {}) => ({
  id,
  name,
  room,
  model,
  qty: 1,
  serial: `SAMPLE-${id.toUpperCase()}-001`,
  paidCents: paid * 100,
  currency: 'USD',
  purchased,
  purchasedFrom: 'Example Store',
  orderNumber: `EX-${1000 + paid}`,
  ...rest,
})
const inventory = [
  record('tv', 'Television · 65 in', 'living', 'Example OLED 65', 1499, '2024-11-29', {
    category: 'TV & gaming',
  }),
  record('speakers', 'Floorstanding speakers', 'living', 'Example Tower 40', 1180, '2023-05-14', {
    qty: 2,
    category: 'Home audio',
  }),
  record('sofa', 'Three-seat sofa', 'living', 'Example Harbor', 1650, '2022-08-03', {
    category: 'Furniture',
  }),
  record('table', 'Oak dining table', 'dining', 'Example Mill 72', 890, '2022-08-03', {
    category: 'Furniture',
  }),
  record('fridge', 'French door refrigerator', 'kitchen', 'Example Frost 28', 2199, '2021-03-20', {
    category: 'Appliances',
  }),
  record('range', 'Gas range', 'kitchen', 'Example Flame 30', 1349, '2021-03-20', { category: 'Appliances' }),
  record('monitors', 'Desktop monitors · 27 in', 'study', 'Example View 27', 640, '2025-01-11', {
    qty: 2,
    category: 'Electronics',
  }),
  record('guitar', 'Acoustic guitar', 'study', 'Example Dreadnought', 725, '2019-12-24', {
    category: 'Instruments & pro audio',
  }),
  record('piano', 'Digital piano', 'study', 'Example Stage 88', 999, '2020-06-07', {
    category: 'Instruments & pro audio',
  }),
  record('grill', 'Gas grill', 'patio', 'Example Ember 3', 579, '2023-06-18', {
    category: 'Outdoor & tools',
  }),
  record('firepit', 'Gas fire pit', 'garden', 'Example Hearth 46', 830, '2024-04-27', {
    category: 'Outdoor & tools',
  }),
]

const measured = (value) => ({ value })
const project = {
  version: 1,
  name: 'Sample home',
  rooms,
  stairs: [],
  layouts: [{ id: 'original', name: 'As it is', items }],
  inventory,
  checks: {
    'living.w': { value: 228, independent: 228.25 },
    'living.d': measured(186),
    'kitchen.w': measured(166.5),
    'study.w': measured(177),
  },
}
readProject(structuredClone(project))
const file = new URL('Sample home.studio.json', import.meta.url)
await writeFile(file, JSON.stringify(project, null, 2) + '\n')
console.log(`Wrote ${rooms.length} spaces, ${items.length} items and ${inventory.length} records.`)
