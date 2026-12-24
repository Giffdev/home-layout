# Traced light

Walk looks best with light that was traced ahead of time: daylight through the windows, lamps, and soft shadows under
the furniture. Without it the app lights the rooms live, which works for any home but is flatter.

The light belongs to one set of walls. The app compares a key of the rooms with the one stored in the file, and quietly
goes back to live lighting when they differ. Moving furniture keeps the traced light and drops the furniture shadows.

## Trace your own home

You need [Blender 4.5](https://www.blender.org/download/lts/4-5/), an NVIDIA card with OptiX, and Python with Pillow.

```bash
python tools/light/trace.py Home.studio.json --blender "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe"
npm run build
```

The result goes to `private/roomLight.json`. Git ignores that folder, and the build uses the file when it is there. Your
rooms can be read from it, so keep it as private as the project itself. Set `SAMPLE_LIGHT=1` to build with the sample's
light instead.

## How it works

1. `export.mjs` builds the same scene as the app and writes its surfaces, lamps and room outlines.
2. `bake.py` runs in Blender. It bakes daylight, lamps and sun separately, for every wall, floor and ceiling, for a grid of
   points in the air, and as a view all round from the middle of each room.
3. `combine.py` mixes the three, exposes each room for itself the way a camera would, and eases the joints between
   surfaces. `gains.json` holds the balance.
4. `pack.py` packs everything into one file.
