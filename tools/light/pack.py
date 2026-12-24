# Step 4 of 4. Packs the result into the one file the app reads.
import base64
import io
import json
import os
import sys
from PIL import Image

out = os.path.abspath(sys.argv[1])
os.chdir(os.path.dirname(os.path.abspath(__file__)))
o = json.load(open('work/out.json'))
r = {k: o[k] for k in ('shell', 'layout', 'range', 'surfaceRange', 'probeRange', 'probeSize')}


# WebP keeps only a quarter of the color samples. Brightness and two doubled tints go side by side as gray, so
# none are lost.
def planes(im):
    w, h = im.size
    b = im.tobytes()
    y = bytearray(w * h)
    u = bytearray(w * h)
    v = bytearray(w * h)
    for n in range(w * h):
        R, G, B = b[3 * n], b[3 * n + 1], b[3 * n + 2]
        y[n] = (R + 2 * G + B + 2) >> 2
        u[n] = max(0, min(255, 128 + 2 * (R - G)))
        v[n] = max(0, min(255, 128 + 2 * (B - G)))
    s = Image.new('L', (3 * w, h))
    [s.paste(Image.frombytes('L', (w, h), bytes(q)), (k * w, 0)) for k, q in enumerate((y, u, v))]
    return s.convert('RGB')


for k, q in (('full', 97), ('bare', 93), ('air', 97), ('probes', 94)):
    if k not in o:
        r[k] = r.get('full', '')
        continue
    im = Image.frombytes('RGB', tuple(o[k]), open(f'work/out-{k}.raw', 'rb').read())
    im.save(f'work/view-{k}.png')
    im = im if k == 'probes' else planes(im)
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=q, method=6)
    r[k] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    print(k, im.size, len(b.getvalue()) // 1024, 'KB')
json.dump(r, open(out, 'w'), separators=(',', ':'))
print('wrote', out)
