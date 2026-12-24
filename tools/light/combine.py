# Step 3 of 4. Mixes the three kinds of light, exposes each room for
# itself and eases the joints between surfaces.
import numpy as np
import json
import math
import os
HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
P = json.load(open('work/plan.json'))
G = json.load(open('gains.json'))
ROOMS = {r['id']: r for r in P['ceilings']}
R, PR = 4.0, 8.0
def lum(a): return (a * np.array([.2126, .7152, .0722])).sum(-1, keepdims=True)
def calm(a, s): l = lum(a); return l + (a - l) * s


def mix(a, b, c): return G['sky'] * calm(a, G['skySat']) * np.array(G['skyTint']) + \
    G['lamp'] * calm(b, G['lampSat']) * np.array(G['lampTint']) + G['sun'] * calm(c, G['sunSat'])


# Each room is exposed for itself, part way, as a camera would when you walk in.
V = mix(*[np.load(f'work/full-volume-{k}.npy') for k in ('sky', 'lamp', 'sun')]).reshape(-1, 3)
_b = np.load('work/full-cells-back.npy')
V = V[:len(_b) * 6].reshape(6, len(_b), 3)
GAIN = []
_a = 0
for z in P['zones']:
    n = int(np.prod(z['grid']))
    ok = _b[_a:_a + n] < .3
    m = float(np.median(lum(V[:, _a:_a + n][:, ok])))
    _a += n
    GAIN.append(float(np.clip((G['target'] / max(m, 1e-3))**G['adapt'], .5, G['maxGain'])))
ix = {z['id']: n for n, z in enumerate(P['zones'])}
# Rooms open to each other share one exposure, so walls and ceilings meet
# without a step. Stairs sit between their two floors.
for group in P['groups']:
    share = float(np.exp(np.mean(np.log([GAIN[ix[k]] for k in group]))))
    for k in group:
        GAIN[ix[k]] = share
for f in P['flights']:
    if f['id'] in ix and f['low'] in ix and f['high'] in ix:
        GAIN[ix[f['id']]] = math.sqrt(GAIN[ix[f['low']]] * GAIN[ix[f['high']]])
for n in P['niches']:
    GAIN[ix[n['id']]] = GAIN[ix[n['room']]]
for k, by in G.get('rooms', {}).items():
    if k in ix:
        GAIN[ix[k]] *= by
print('exposure', {z['id']: round(g, 2) for z, g in zip(P['zones'], GAIN)})


def soft(x):
    # Keep dark corners, and roll off the bright patches beside windows and lamps the way a camera would.
    l = lum(x)
    k = G['knee']
    y = np.where(l > k, k + (l - k) / (1 + (l - k) / G['top']), l)
    y = np.sqrt(y * y + G['lift']**2)
    y = y**G['gamma'] * G['pivot']**(1 - G['gamma']) if G['gamma'] != 1 else y
    return np.where(l > 1e-3, x * (y / np.maximum(l, 1e-3)), y)


def blur(a, m, n=1):
    for _ in range(n):
        s = np.zeros_like(a)
        w = np.zeros(m.shape, np.float32)
        for dy, dx, k in ((0, 0, 4), (1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1)):
            r = np.roll(np.roll(a, dy, 0), dx, 1)
            q = np.roll(np.roll(m, dy, 0), dx, 1)
            s += r * (q * k)[..., None]
            w += q * k
        a = np.where(m[..., None] > 0, s / np.maximum(w, 1e-6)[..., None], a)
    return a


def smooth(a, m, sig):
    # Ceilings only carry broad light. Blurring them hides the grain left by the tracer.
    r = int(sig * 3)
    k = np.exp(-.5 * (np.arange(-r, r + 1) / sig)**2)
    q = a * m[..., None]
    w = m.astype(np.float32)
    for ax in (0, 1):
        pq = np.pad(q, [(r, r) if d == ax else (0, 0) for d in range(3)], mode='edge')
        pw = np.pad(w, [(r, r) if d == ax else (0, 0) for d in range(2)], mode='edge')
        s = np.zeros_like(q)
        t = np.zeros_like(w)
        for i, v in enumerate(k):
            c = [slice(None)] * 2
            c[ax] = slice(i, i + a.shape[ax])
            s += v * pq[tuple(c)]
            t += v * pw[tuple(c)]
        q, w = s, t
    return q / np.maximum(w, 1e-6)[..., None]


def enc(x, r): return (np.sqrt(np.clip(x / r, 0, 1)) * 255 + .5).astype(np.uint8)


W, H = P['atlas']
out = {}
peak = 0
held = {}
# Coplanar surfaces that meet are traced and denoised apart. Ease both
# sides of each joint to a shared value so it doesn't show.


def stitch(T, M):
    K = 18
    def V3(a): return np.array(a, float)
    fix = [np.zeros_like(t) for t in T]
    heal = []
    pairs = set()
    geo = [(V3(q['o']), V3(q['u']), V3(q['v']), V3(q['n'])) for q in P['panels']]

    def take(k, pts):
        o, u, v, n = geo[k]
        d = pts - o
        a = d @ u / (u @ u)
        b = d @ v / (v @ v)
        h, w = M[k].shape
        i = np.clip(np.rint(a * (w - 1)), 0, w - 1).astype(int)
        j = np.clip(np.rint(b * (h - 1)), 0, h - 1).astype(int)
        return T[k][j, i], M[k][j, i] * ((a > -.002) & (a < 1.002) & (b > -.002)
                                         & (b < 1.002) & (np.abs(d @ n) < .15))

    def inner(k, edge, step):
        q = [take(k, edge + step * r) for r in (2.2, 3.3, 4.4, 5.5)]
        c = sum(m for _, m in q)
        return sum(t * m[:, None] for t, m in q) / np.maximum(c, 1)[:, None], c
    for a, (o, u, v, n) in enumerate(geo):
        h, w = M[a].shape
        for side in range(4):
            across, along = (u, v) if side < 2 else (v, u)
            L = (h if side < 2 else w)
            far = side % 2
            step = across / np.linalg.norm(across) * (-1 if far else 1)
            edge = o + across * far + along * np.linspace(0, 1, L)[:, None]
            A, ca = inner(a, edge, step)
            num = np.zeros((L, 3))
            den = np.zeros(L)
            if K > np.linalg.norm(across) / 2:
                reach = max(3, int(np.linalg.norm(across) / 2))
            else:
                reach = K
            for b, (ob, _, _, nb) in enumerate(geo):
                if b == a or n @ nb < .9999 or abs((edge[L // 2] - ob) @ nb) > 40:
                    continue
                B, cb = inner(b, edge, -step)
                r = np.log(np.maximum(B, 1e-3) / np.maximum(A, 1e-3)) / 2
                g = np.abs(r @ np.array([.2126, .7152, .0722])) * 2
                k = ((ca >= 3) & (cb >= 3)) * np.clip((.75 - g) / .25, 0, 1) * (den == 0)
                if k.any():
                    num += r * k[:, None]
                    den += k
                    pairs.add(tuple(sorted((P['zones'][P['panels'][i]['zone']]['id'], i) for i in (a, b))))
            if not den.any():
                continue
            e = np.arange(-9, 10)
            z = np.exp(-.5 * (e / 3.)**2)
            def sm(x): return np.convolve(np.pad(x, 9, mode='edge'), z, 'valid')
            d2 = sm(den)
            r = np.stack([sm(num[:, c]) for c in range(3)], -1) / np.maximum(d2,
                                                                             1e-6)[:, None] * np.minimum(d2 / z.sum() * 1.2, 1)[:, None]
            for d in range(min(reach, (w if side < 2 else h))):
                f = .5 * (1 + math.cos(math.pi * d / reach))
                at = (
                    slice(None),
                    w -
                    1 -
                    d if far else d) if side < 2 else (
                    h -
                    1 -
                    d if far else d,
                    slice(None))
                fix[a][at] += r * f
            heal.append((a, side, far, den > .5))
    for a, side, far, on in heal:
        h, w = M[a].shape
        deep = w if side < 2 else h
        if deep < 8:
            continue
        for d in (0, 1):
            i, j = (deep - 1 - d, deep - 3) if far else (d, 2)
            if side < 2:
                T[a][on, i] = T[a][on, j]
            else:
                T[a][i, on] = T[a][j, on]
    for t, f in zip(T, fix):
        t *= np.exp(f)
    return len(pairs)
# A doorway is a wall's thickness wide, so the floors on its two sides
# never touch. Ease them to a shared value around it.


# A doorway is a wall's thickness wide, so the floors on its two sides never touch, and both were traced beside a shut
# door that darkens them. Carry the light from further inside up to the doorway, then ease the two sides to a shared value
# along its whole width, so the floor runs through without a line.
def doorways(T, M, R=30., NEAR=14.):
    ids = [P['zones'][q['zone']]['id'] for q in P['panels']]
    fall = lambda t: .5 * (1 + np.cos(np.pi * np.clip(t, 0, 1)))
    for s in P.get('sills', []):
        lengthwise = s['w'] > s['d']
        start, size = (s['x'], s['w']) if lengthwise else (s['z'], s['d'])
        near, deep = (s['z'], s['d']) if lengthwise else (s['x'], s['w'])
        at = np.linspace(0, size, 60)
        found = []
        for room in (s['a'], s['b']):
            k = next(n for n, q in enumerate(P['panels']) if ids[n] == room and q['n'][1] > .99)
            q = P['panels'][k]
            h, w = M[k].shape
            x = q['o'][0] + q['u'][0] * np.linspace(0, 1, w)
            z = q['o'][2] + q['v'][2] * np.linspace(0, 1, h)
            # Work with the doorway along the columns, whichever way the wall runs.
            t = T[k] if lengthwise else T[k].transpose(1, 0, 2)
            along, across = (x, z) if lengthwise else (z, x)
            into = across - near - deep if across.mean() > near + deep / 2 else near - across
            along = along - start
            # Carry the light up to the doorway, away from its jambs.
            row = np.log(np.maximum(t[(into > NEAR - 1) & (into < NEAR + 4)], 1e-3)).mean(0)
            blend = fall((into - NEAR / 2) / (NEAR / 2))[:, None] * (into > -1)[:, None]
            blend = (blend * np.clip(np.minimum(along, size - along) / 3, 0, 1)[None, :])[..., None]
            t[:] = np.exp(np.log(np.maximum(t, 1e-3)) * (1 - blend) + row[None] * blend)
            edge = np.log(np.maximum(t[(into > 0) & (into < 3)], 1e-3)).mean(0)
            order = np.argsort(along)
            line = np.stack([np.interp(at, along[order], edge[order, c]) for c in range(3)], -1)
            # The jambs shade the outermost inches. Leave them out of the shared value.
            line = np.stack([np.interp(np.clip(at, 4, size - 4), at, line[:, c]) for c in range(3)], -1)
            found.append((t, into, along, line))
        shared = (found[0][3] + found[1][3]) / 2
        for t, into, along, line in found:
            gap = shared - line
            gain = np.stack([np.interp(along, at, gap[:, c]) for c in range(3)], -1)
            beside = np.maximum(np.maximum(-along, along - size), 0)
            far = np.hypot(beside[None, :], np.maximum(into, 0)[:, None])
            t *= np.exp(gain[None] * fall((far - 4) / (R - 4))[..., None])
        print('doorway', s['a'], s['b'], 'eased by', np.round(np.exp((shared - found[0][3]).mean(0)), 2))


for v in ('full', 'bare'):
    try:
        a = mix(*[np.load(f'work/{v}-panels-{k}.npy') for k in ('sky', 'lamp', 'sun')])
    except FileNotFoundError:
        continue
    img = np.zeros((H, W, 3), np.float32)
    T = []
    M = []
    for p in P['panels']:
        x, y, w, h = p['at']
        t = a[y:y + h, x:x + w].astype(np.float32)
        l = lum(t)[..., 0]
        # Texels swallowed by furniture or trim are black. Fill them from their
        # lit neighbours so edges don't smear.
        ok = l > .0025
        t = np.where(ok[..., None], t, 0)
        m = ok.astype(np.float32)
        # Under a sloping ceiling the cut-off texels carry on the wall's own
        # light, so its top edge doesn't look nibbled.
        room = ROOMS.get(P['zones'][p['zone']]['id'])
        if room and room.get('ceilingRise') is not None and abs(p['n'][1]) < .1 and p['v'][1] > 0:
            for i in range(w):
                z = p['o'][2] + p['u'][2] * i / (w - 1) - room['z']
                r = room.get('ridge')
                rise = room['ceilingRise']
                top = room['h'] - (rise * (1 - z / room['d']) if not r else rise * (1 - z / r['at'])
                                   if z <= r['at'] else r['drop'] * (z - r['at']) / (room['d'] - r['at']))
                j = int(np.floor((room['y'] + top - p['o'][1]) / p['v'][1] * (h - 1))) - 1
                if 2 < j < h:
                    t[j:, i] = t[j - 1, i]
                    m[j:, i] = 1
        for _ in range(3):
            g = np.zeros_like(t)
            c = np.zeros_like(m)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    q = np.pad(m, 1)[1 + dy:1 + dy + h, 1 + dx:1 + dx + w]
                    r = np.pad(t, ((1, 1), (1, 1), (0, 0)))[1 + dy:1 + dy + h, 1 + dx:1 + dx + w]
                    g += r * q[..., None]
                    c += q
            new = (m == 0) & (c > 0)
            t[new] = g[new] / c[new][..., None] * .6
            m[new] = 1
        t = blur(t, m, 1)
        if p['n'][1] < -.5:
            t = smooth(t, m, 5.5)
        T.append(soft(t * GAIN[p['zone']]))
        M.append(ok)
    print(v, 'joints', stitch(T, M))
    doorways(T, M)
    for p, t in zip(P['panels'], T):
        x, y, w, h = p['at']
        img[y:y + h, x:x + w] = t
        img[y - 2:y, x:x + w] = t[:1]
        img[y + h:y + h + 2, x:x + w] = t[-1:]
        img[y - 2:y + h + 2, x - 2:x] = img[y - 2:y + h + 2, x:x + 1]
        img[y - 2:y + h + 2, x + w:x + w + 2] = img[y - 2:y + h + 2, x + w - 1:x + w]
    peak = max(peak, float(np.percentile(img, 99.98)))
    held[v] = img
    out[v] = [W, H]
    print(v, 'mean', round(float(lum(img).mean()), 3))
SR = round(peak * 1.02, 3)
for v, img in held.items():
    enc(img, SR).tofile(f'work/out-{v}.raw')
a = mix(*[np.load(f'work/full-volume-{k}.npy') for k in ('sky', 'lamp', 'sun')]).reshape(-1, 3)
back = np.load('work/full-cells-back.npy')
N = len(back)
a = a[:N * 6].reshape(6, N, 3)
vw, vh, vd = P['volume']
vol = np.zeros((vd, vh, vw, 3), np.float32)
at = 0
for z in P['zones']:
    g = z['grid']
    n = g[0] * g[1] * g[2]
    c = a[:, at:at + n].reshape(6, *g, 3).astype(np.float32)
    bad = (back[at:at + n].reshape(g) > .3)
    at += n
    m = (~bad).astype(np.float32)
    c = c * m[None, ..., None]
    while (m == 0).any() and m.any():
        s = np.zeros_like(c)
        w = np.zeros_like(m)
        for ax in range(3):
            for d in (-1, 1):
                q = np.roll(m, d, ax)
                r = np.roll(c, d, ax + 1)
                e = [slice(None)] * 3
                e[ax] = 0 if d == 1 else -1
                q[tuple(e)] = 0
                s += r * q[None, ..., None]
                w += q
        new = (m == 0) & (w > 0)
        c[:, new] = s[:, new] / w[new][None, :, None]
        m[new] = 1
    c = soft(c * GAIN[P['zones'].index(z)])
    # A little blur between neighbouring samples hides single noisy cells.
    for ax in range(3):
        if g[ax] > 3:
            p = np.pad(c, [(1, 1) if k == ax + 1 else (0, 0) for k in range(5)], mode='edge')
            i = [slice(None)] * 5
            lo = list(i)
            hi = list(i)
            lo[ax + 1] = slice(0, -2)
            hi[ax + 1] = slice(2, None)
            c = .7 * c + .15 * (p[tuple(lo)] + p[tuple(hi)])
    X, Y, Z = z['cell']
    for k in range(6):
        ox = X + (k % 2) * g[0]
        oz = Z + (k // 2) * g[2]
        vol[oz:oz + g[2], Y:Y + g[1], ox:ox + g[0]] = c[k].transpose(2, 1, 0, 3)
AR = round(float(np.percentile(vol, 99.98)) * 1.02, 3)
enc(vol, AR).reshape(vd * vh, vw, 3).tofile('work/out-air.raw')
out['air'] = [vw, vd * vh]
print('air mean', round(float(lum(vol).mean()), 3))


def octa(n):
    e = (np.arange(n) + .5) / n * 2 - 1
    x, z = np.meshgrid(e, e)
    y = 1 - np.abs(x) - np.abs(z)
    neg = y < 0
    ox = np.where(neg, (1 - np.abs(z)) * np.where(x >= 0, 1, -1), x)
    oz = np.where(neg, (1 - np.abs(x)) * np.where(z >= 0, 1, -1), z)
    d = np.stack([ox, y, oz], -1)
    return d / np.linalg.norm(d, axis=-1, keepdims=True)


def lookup(img, d):
    h, w = img.shape[:2]
    bx, by, bz = d[..., 0], -d[..., 2], d[..., 1]
    # Blender panorama facing +y: longitude grows to the left of the image centre.
    lon = np.arctan2(bx, by)
    u = (lon / (2 * np.pi) + .5) * w - .5
    v = (np.arcsin(np.clip(bz, -1, 1)) / np.pi + .5) * h - .5
    x0 = np.floor(u).astype(int)
    y0 = np.clip(np.floor(v).astype(int), 0, h - 2)
    fx = (u - x0)[..., None]
    fy = np.clip(v - y0, 0, 1)[..., None]
    x1 = (x0 + 1) % w
    x0 = x0 % w
    return (img[y0, x0] * (1 - fx) + img[y0, x1] * fx) * (1 - fy) + \
        (img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x1] * fx) * fy


# One tile for each room, three to a row.
PW, PH = 414, 66 * math.ceil(len(P['zones']) / 3)
pro = np.zeros((PH, PW, 3), np.float32)
sm = 64
v, u = np.meshgrid((np.arange(32) + .5) / 32, (np.arange(sm) + .5) / sm, indexing='ij')
el = (v - .5) * np.pi
lo = (u - .5) * 2 * np.pi
L = np.stack([np.sin(lo) * np.cos(el), np.sin(el), -np.cos(lo) * np.cos(el)], -1).reshape(-1, 3)
sol = np.cos(el).reshape(-1)
for i, z in enumerate(P['zones']):
    s, l, n = np.load(f'work/probe-{i}.npy')
    e = np.minimum(mix(s, l, n), 40) * GAIN[i]
    e = soft(e) * 1.0
    small = e.reshape(32, 8, 64, 8, 3).mean((1, 3)).reshape(-1, 3)
    cx, cy = (i % 3) * 138, (i // 3) * 66
    for size, off, rough in ((64, 0, 0), (32, 66, .28), (16, 100, .5), (8, 118, .73), (8, 128, .96)):
        d = octa(size)
        if rough == 0:
            t = lookup(e, d)
        else:
            p = max(1.5, .5 / (rough**4))
            w = np.maximum(0, d.reshape(-1, 3) @ L.T)**p * sol
            t = ((w @ small) / np.maximum(w.sum(1, keepdims=True), 1e-9)).reshape(size, size, 3)
        b = np.zeros((size + 2, size + 2, 3), np.float32)
        b[1:-1, 1:-1] = t
        b[0, 1:-1] = t[0, ::-1]
        b[-1, 1:-1] = t[-1, ::-1]
        b[1:-1, 0] = t[::-1, 0]
        b[1:-1, -1] = t[::-1, -1]
        b[0, 0] = t[-1, -1]
        b[0, -1] = t[-1, 0]
        b[-1, 0] = t[0, -1]
        b[-1, -1] = t[0, 0]
        pro[cy:cy + size + 2, cx + off:cx + off + size + 2] = b
enc(pro, PR).tofile('work/out-probes.raw')
out['probes'] = [PW, PH]
ranges = dict(range=AR, surfaceRange=SR, probeRange=PR, probeSize=[PW, PH])
json.dump(dict(out, **ranges, shell=P['shell'], layout=P['layout']), open('work/out.json', 'w'))
print('probes ok', 'ranges', SR, AR)
