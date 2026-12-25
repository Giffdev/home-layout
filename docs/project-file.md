# The project file

A home is one JSON file, usually named `Home.studio.json`. [`src/model.ts`](../src/model.ts) checks every field when a
file is opened, and says which one is wrong. A copy of the sample home is a good start. To write the file with a script
instead, begin with [`sample/build.mjs`](../sample/build.mjs).

## Measurements

Everything is in **inches**.

- Stand inside, looking out at the street. `x` runs from left to right along the front of the house. `z` runs from the
  street toward the back yard, behind you, and `y` is up.
- A room is measured inside its finished walls. Its `x`, `z` is the front left corner, seen the same way.
- `y` is the height of a floor. The entry is usually 0, a floor below it is negative.
- An item sits in a room. Its `x`, `z` is its own middle, counted from the room's corner, and `y` is how far it stands
  above that floor.
- `r` turns an item. With `0` its back is to the street, with `90` to the right, with `180` to the back yard, and with
  `270` to the left.

The sides of a room are `N` (street), `E` (right), `S` (back yard) and `W` (left). These are only names, and they
don't have to match a compass. _North up_ in the app puts the street on the left.

## Rooms

```json
{
  "id": "study",
  "name": "Study",
  "level": "main",
  "floor": "carpet",
  "x": 303,
  "z": 191,
  "y": 0,
  "w": 177,
  "d": 145,
  "h": 102,
  "walls": [
    {
      "side": "S",
      "siding": true,
      "openings": [
        { "id": "study-back", "name": "Window", "kind": "window", "off": 64, "w": 66, "h": 48, "sill": 34 }
      ]
    },
    {
      "side": "W",
      "thick": 4.5,
      "backRoom": "kitchen",
      "openings": [{ "id": "study-door", "name": "Study door", "kind": "door", "off": 8, "w": 30, "h": 80 }]
    }
  ]
}
```

- `level` is `main`, `upper`, `lower`, `front` (the street side of the lot) or `yard`.
- A side with no wall is open to the room beside it.
- Mark the front of the house with `street`, and its other outside walls with `siding`.
- A wall between two rooms belongs to one of them. Name the other in `backRoom`, and give its thickness in `thick`.
- `off` is where an opening starts, counted along the wall. Doors, sliders, windows, closets, open arches, fireplaces and
  recesses are all openings.
- `view` is where a visitor starts in Walk: `[x, z, heading]`, with heading `0` toward the street and `180` toward the
  back yard.

Sloped and dropped ceilings, stairs between levels, uneven ground, fences, planting beds and decks are described next to
their fields in `src/model.ts`.

## Layouts and items

The first layout is how the home is now. Moving furniture in the app starts a copy of it, so the original stays as it
was. `kinds` in `src/model.ts` lists what can be drawn; anything else can be a `box` of the right size.

Garden plants are items of kind `flowers` with a `species`, such as `rhododendron`, `rose`, `salvia` or `coralBells`. Their
`finish` colors the petals. `src/flowers.ts` draws them, always in bloom.

## Inventory

Records hold a name, category, room, model, serial number, seller, order number, purchase note and attachments. An item
points to its record with `inventoryId`. The read-only walkthrough never includes any of it.

`paidCents` is what was paid for all units of a record together. When that isn't known, `retail` can hold what one new
unit costs in a store: `cents` in US dollars, `seller`, `source` (a link), `checked` (the date) and `basis`, which is
`new`, `similar` for the current version of something no longer made, or `list` for a last list price. The app and the
spreadsheet label it as a store price, and a purchase price always takes over. `categories` in `src/model.ts` lists the
categories.

## Public record

`publicRecord` holds the county's figures in square feet: `finished`, `garage` and `lot`. The app shows them next to what
the model adds up to. The read-only walkthrough shows the lot, but not the other two. Leave `lot` out if you don't want
to share it.

## Check a home

```bash
node test/walkthrough.mjs Home.studio.json
```

It reports furniture that overlaps or blocks a door, rooms that don't fit together, stairs that can't be climbed, and
places a visitor can't reach on foot.
