# Traces the light of a project and stores it for the walkthrough.
#   python tools/light/trace.py Home.studio.json --blender "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe"
# Needs Blender 4.5, an NVIDIA card with OptiX, and Pillow. The result goes to private/roomLight.json, which Git ignores
# and the build picks up. It fits one set of walls: trace again after changing rooms, doors or stairs.
import argparse
import glob
import os
import subprocess
import sys
import time

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.abspath(os.path.join(here, '..', '..'))
options = argparse.ArgumentParser(description='Traces the light of a project.')
options.add_argument('project')
options.add_argument('--blender', default='blender', help='path to Blender 4.5')
options.add_argument('--samples', default='1024', help='more is slower and less grainy')
options.add_argument('--out', default=os.path.join(root, 'private', 'roomLight.json'))
options = options.parse_args()


def run(name, command):
    start = time.time()
    r = subprocess.run(command, capture_output=True, text=True, encoding='utf-8', errors='replace')
    said = (r.stdout + r.stderr).splitlines()
    print(f'{name:28s} {time.time() - start:5.0f} s', flush=True)
    # Blender reports success even when a script fails.
    if r.returncode or any('Traceback' in line for line in said):
        print('\n'.join(said[-25:]))
        sys.exit(1)


os.makedirs(os.path.dirname(os.path.abspath(options.out)), exist_ok=True)
run('Exporting the rooms', ['node', os.path.join(here, 'export.mjs'), os.path.abspath(options.project)])
bake = [options.blender, '-b', '-noaudio', '-P', os.path.join(here, 'bake.py'), '--']
run('Tracing with furniture', bake + ['full', 'panels,volume,probes', options.samples])
run('Tracing without furniture', bake + ['bare', 'panels', options.samples])
# Blender brings its own Python with NumPy.
own = glob.glob(os.path.join(os.path.dirname(options.blender), '*', 'python', 'bin', 'python*'))
run('Mixing', [own[0] if own else sys.executable, os.path.join(here, 'combine.py')])
run('Packing', [sys.executable, os.path.join(here, 'pack.py'), os.path.abspath(options.out)])
print('Wrote', options.out)
