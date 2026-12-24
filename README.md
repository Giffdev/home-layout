# 🏡 Home Layout

[![Live Demo](https://img.shields.io/badge/Live_Demo-home--layout--planner.vercel.app-2f6f5e)](https://home-layout-planner.vercel.app)
[![Tests](https://github.com/Giffdev/home-layout/actions/workflows/tests.yml/badge.svg)](https://github.com/Giffdev/home-layout/actions/workflows/tests.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Will that sofa fit? Home Layout is a to-scale 3D copy of your home that you can plan in, walk through, and keep an
insurance inventory with. It runs on your own computer, and your home stays in one file on your disk.

I built it for my own house. The home in this repository, and in the [live demo](https://home-layout-planner.vercel.app),
is invented, so you can try everything without seeing where I live.

![Walking through the living room of the sample home](docs/screenshots/walk-living.webp)

## What it does

- **Plan to the sixteenth of an inch.** Drag furniture on a floor plan, type exact positions, and measure between any two
  points. It warns you when something overlaps, blocks a door or leaves the room.
- **Walk through it.** Explore on foot in the browser, up and down the stairs and out into the yard, with a keyboard and
  mouse or on a phone or tablet.
- **Try before you buy.** Enter the outside size of an appliance or a piece of furniture, and see it standing in the room.
  Every idea gets its own layout, so the one you live with never changes.
- **Know what you own.** Keep models, serial numbers, receipts and prices in an inventory, link them to items in the
  rooms, and export a spreadsheet for your insurer.
- **Share it safely.** Make a read-only walkthrough for friends as one HTML file. Prices, serial numbers, notes and the
  names of your things stay on your computer.
- **See your square footage** by room, by floor and for the whole home, next to the public record if you add it.

| Plan                                                         | Inventory                                                        |
| ------------------------------------------------------------ | ---------------------------------------------------------------- |
| ![Floor plan of the sample home](docs/screenshots/plan.webp) | ![Inventory of the sample home](docs/screenshots/inventory.webp) |

| Study                                                             | Backyard                                                            |
| ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| ![The study in the sample home](docs/screenshots/walk-study.webp) | ![The backyard of the sample home](docs/screenshots/walk-yard.webp) |

## Try it on your computer

You need [Node.js](https://nodejs.org) 22.18 or newer.

```bash
git clone https://github.com/Giffdev/home-layout.git
cd home-layout
npm ci
npm run build
cp "sample/Sample home.studio.json" Home.studio.json
node server.mjs --file Home.studio.json --port 5187
```

Open http://127.0.0.1:5187. **Save** writes to `Home.studio.json` and keeps one previous version next to it.

The server only answers to your own computer. To walk through your home on another device on the same network, add
`--lan <your computer's address> --lan-port 5188`. That opens a second, read-only page without your inventory. It also
adds a **Connect** button to the app, where you can download the same thing as one HTML file.

## Make it your home

1. Measure your rooms. A laser measure is quick, and good to about 1/16 in.
2. Change the rooms and items in `Home.studio.json` to yours. [The project file](docs/project-file.md) explains the
   format, and [`sample/build.mjs`](sample/build.mjs) shows how to write one with a short script.
3. Check it with `node test/walkthrough.mjs Home.studio.json`.
4. Open it, and move things around until it looks like home.
5. If you have Blender and an NVIDIA card, [trace the light](docs/light.md) for a much more realistic walk.

There is no wall editor yet: rooms, doors and windows are typed into the file. Furniture is added and moved in the app.

## Keep it private

A model of your home shows where the doors are, and an inventory says what is behind them. Projects, spreadsheets,
receipts and traced light are in `.gitignore`, but look before you push. If you put a walkthrough online, use the
read-only copy from **Connect**, never the project file.

## Scripts

| Command                               | What it does                                                     |
| ------------------------------------- | ---------------------------------------------------------------- |
| `npm run build`                       | Checks the types and builds the app into one file, `bundle.html` |
| `npm run check`                       | Checks the types only                                            |
| `npm test`                            | Runs the tests                                                   |
| `npm run sample`                      | Rebuilds the sample home, and the demo page in `demo/`           |
| `node server.mjs --file <project>`    | Opens a project                                                  |
| `node test/walkthrough.mjs <project>` | Checks that a home can be walked, and that nothing overlaps      |

## How it's built

React 19, TypeScript and [Three.js](https://threejs.org), bundled by Vite and Parcel into a single HTML file with no
outside requests. Furniture, plants and surfaces are drawn by code from the size of each item. Light is traced in Blender,
then packed into the page. The server is one Node file without dependencies.

```
src/          The app: plan, walk, inventory and how things are drawn
sample/       The invented home
test/         Tests, and the walkthrough checker
tools/light/  Traces the light
docs/         The project file, and the light
```

## License

[MIT](LICENSE). Textures, plants and icons are listed in [CREDITS.md](CREDITS.md).
