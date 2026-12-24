# Step 2 of 4, run by Blender. Bakes daylight, lamps and sun apart from each other, on every wall, floor and ceiling, on a
# grid of points in the air, and as a view all round from the middle of each room.
import bpy
import sys
import json
import time
import math
import os
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
args = sys.argv[sys.argv.index('--') + 1:]
variant = args[0]
jobs = args[1].split(',')
spp = int(args[2]) if len(args) > 2 else 256
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work') + '/'
K = 0.0254
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
pr.compute_device_type = 'OPTIX'
pr.get_devices()
for d in pr.devices:
    d.use = d.type == 'OPTIX'
sc.cycles.device = 'GPU'
sc.cycles.max_bounces = 10
sc.cycles.diffuse_bounces = 8
sc.cycles.glossy_bounces = 3
sc.cycles.transparent_max_bounces = 8
sc.cycles.sample_clamp_indirect = 6
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.cycles.use_adaptive_sampling = False
data = json.load(open(here + variant + '.json'))
raw = np.fromfile(here + variant + '.bin', np.float32).reshape(-1, 5)
plan = json.load(open(here + 'plan.json'))
def conv(p): return np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1) * K


flat = {'drywall': (.55, .40, .25), 'tile': (.72, .68, .58), 'stone': (.42, .40, .37), 'pavers': (.30, .29, .27), 'cork': (.40, .28, .17), 'cedar': (.40, .23, .09), 'mulch': (.08, .045, .025), 'meadow': (.5, .44, .33), 'shagreen': (.5, .45, .38), 'painting': (.3, .3, .3),
        'bond': (.50, .53, .53), 'stack': (.50, .53, .53), 'mosaic': (.55, .56, .53), 'grid': (.015, .04, .015), 'quartz': (.82, .81, .77), 'outdoor': (.03, .07, .16), 'bathMat': (.7, .66, .55), 'palmPrint': (.6, .6, .5), 'bandPrint': (.35, .38, .35), 'patches': (.50, .52, .58)}
sky_mats = []
lamp_mats = []


def material(n, m):
    name = m['name']
    mat = bpy.data.materials.new(f'{n}-{name}')
    mat.use_nodes = True
    nt = mat.node_tree
    b = nt.nodes['Principled BSDF']
    c = tuple(min(.86, v) for v in m['color'][:3])
    if name in ('sky-pane', 'frosted') or m['type'] == 'MeshBasicMaterial':
        nt.nodes.clear()
        e = nt.nodes.new('ShaderNodeEmission')
        o = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(e.outputs[0], o.inputs[0])
        e.inputs[0].default_value = (.80, .90, 1, 1)
        e.inputs[1].default_value = 0
        if name in ('sky-pane', 'frosted'):
            sky_mats.append((e, 1.0 if name == 'sky-pane' else .55))
        return mat
    b.inputs['Roughness'].default_value = max(.15, m['rough'])
    b.inputs['Metallic'].default_value = m['metal']
    f = here + m['map'] + '.webp'
    if m['map'] in flat:
        c = tuple(a * b2 for a, b2 in zip(c, flat[m['map']]))
        b.inputs['Base Color'].default_value = (*c, 1)
    elif m['map'] and os.path.exists(f):
        im = bpy.data.images.load(f, check_existing=True)
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = im
        uv = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (m['repeat'][0], m['repeat'][1], 1)
        mp.inputs['Rotation'].default_value = (0, 0, m['spin'])
        mx = nt.nodes.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        mx.blend_type = 'MULTIPLY'
        mx.inputs[0].default_value = 1
        mx.inputs[7].default_value = (*c, 1)
        nt.links.new(uv.outputs['UV'], mp.inputs[0])
        nt.links.new(mp.outputs[0], t.inputs[0])
        nt.links.new(t.outputs[0], mx.inputs[6])
        nt.links.new(mx.outputs[2], b.inputs['Base Color'])
    else:
        b.inputs['Base Color'].default_value = (*c, 1)
    if name == 'bulb' or name.startswith('diffuser'):
        b.inputs['Emission Color'].default_value = (*[min(1, v / max(m['emit'])) for v in m['emit']], 1)
        b.inputs['Emission Strength'].default_value = 0
        lamp_mats.append((b, 5.0 if name == 'bulb' else 3.0))
    return mat


def mesh(name, co, uv=None, mat=None, quads=False):
    k = 4 if quads else 3
    n = len(co)
    me = bpy.data.meshes.new(name)
    me.vertices.add(n)
    me.vertices.foreach_set('co', co.astype(np.float32).ravel())
    me.loops.add(n)
    me.loops.foreach_set('vertex_index', np.arange(n, dtype=np.int32))
    me.polygons.add(n // k)
    me.polygons.foreach_set('loop_start', np.arange(0, n, k, dtype=np.int32))
    try:
        me.polygons.foreach_set('loop_total', np.full(n // k, k, np.int32))
    except Exception:
        pass
    if uv is not None:
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype(np.float32).ravel())
    me.update(calc_edges=True)
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    if mat:
        me.materials.append(mat)
    return o


groups = {}
for m in data['meshes']:
    groups.setdefault(m['m'], []).append(raw[m['from'] // 5:m['from'] // 5 + m['n']])
solid = []
for i, parts in groups.items():
    m = data['mats'][i]
    if m['opacity'] < .6:
        continue
    a = np.concatenate(parts)
    mesh(f'm{i}', conv(a[:, :3]), a[:, 3:], material(i, m))
    solid.append(a[:, :3])
print('scene built', len(groups), 'materials', sum(len(s) for s in solid) // 3, 'tris')
w = bpy.data.worlds.new('sky')
sc.world = w
w.use_nodes = True
nt = w.node_tree
bg = nt.nodes['Background']
et = nt.nodes.new('ShaderNodeTexEnvironment')
et.image = bpy.data.images.load(here + 'daylight.webp')
nt.links.new(et.outputs[0], bg.inputs[0])
w.cycles.sampling_method = 'AUTOMATIC'
s = data['sun']
sun = bpy.data.lights.new('sun', 'SUN')
sun.angle = math.radians(1.2)
so = bpy.data.objects.new('sun', sun)
sc.collection.objects.link(so)
d = np.array(s['t']) - np.array(s['p'])
so.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat('-Z', 'Y').to_euler()
sun.color = (1, .945, .86)
lamps = []
for l in plan['lamps']:
    y = l['y']
    r = .07
    e = 0
    if l['kind'] == 'dome':
        y -= 3.5
        e = 60 if l['media'] else 85
        r = .13
    elif l['kind'] == 'fill':
        e = 120 if l.get('big') else 24
        r = .45
    elif l['kind'] == 'chandelier':
        y += 9
        e = 70
        r = .2
    elif l['kind'] in ('vanity', 'washstand'):
        y += l['h'] * .93
        e = 26
        r = .12
    elif l['kind'] == 'hueGo':
        y += 3
        e = 2.5
    elif l['kind'] == 'uprightLight':
        y += l['h'] * .55
        e = 0 if l.get('finish') == 'violet' else 9
    elif l['kind'] == 'torchiere':
        y += l['h'] + 3
        e = 22
    else:
        y += l['h'] * .86
        e = 16
    x, z = l['x'], l['z']
    if l['kind'] in ('vanity', 'washstand'):
        a = math.radians(l['r'])
        off = l['d'] * .05
        x += -math.sin(a) * off
        z += math.cos(a) * off
    L = bpy.data.lights.new(l['kind'], 'POINT')
    L.shadow_soft_size = r
    L.color = (1, .80, .60)
    o = bpy.data.objects.new(l['kind'], L)
    sc.collection.objects.link(o)
    o.location = (x * K, -z * K, y * K)
    lamps.append((L, e))


def lights(kind):
    bg.inputs[1].default_value = 1.0 if kind == 'sky' else 0
    for e, k in sky_mats:
        e.inputs[1].default_value = k if kind == 'sky' else 0
    sun.energy = 1.0 if kind.startswith('sun') else 0
    for L, e in lamps:
        L.energy = e if kind == 'lamp' else 0
    for b, k in lamp_mats:
        b.inputs['Emission Strength'].default_value = k * .35 if kind == 'lamp' else 0


def receiver(name, co, uv, w, h):
    im = bpy.data.images.new(name, w, h, alpha=False, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    t = mat.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = im
    mat.node_tree.nodes.active = t
    mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.8, .8, .8, 1)
    o = mesh(name, co, uv, mat, True)
    for a in (
        'visible_diffuse',
        'visible_glossy',
        'visible_transmission',
        'visible_shadow',
            'visible_volume_scatter'):
        setattr(o, a, False)
    return o, im


def bake(o, im, direct, indirect, n):
    for x in sc.collection.objects:
        x.select_set(False)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    sc.cycles.samples = n
    bk = sc.render.bake
    bk.use_pass_direct = direct
    bk.use_pass_indirect = indirect
    bk.use_pass_color = False
    bk.margin = 0
    bk.use_clear = True
    bpy.ops.object.bake(
        type='DIFFUSE',
        pass_filter=(
            {'DIRECT'} if direct else set()) | (
            {'INDIRECT'} if indirect else set()),
        margin=0,
        use_clear=True)
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], 4)[:, :, :3].copy()


def denoise(a, panels):
    # Each surface is denoised alone, padded with its own edge, so neighbours in the atlas never mix.
    ds = bpy.data.scenes.new('dn')
    ds.use_nodes = True
    nt = ds.node_tree
    nt.nodes.clear()
    ds.render.engine = 'BLENDER_WORKBENCH'
    ii = nt.nodes.new('CompositorNodeImage')
    dn = nt.nodes.new('CompositorNodeDenoise')
    dn.use_hdr = True
    out = nt.nodes.new('CompositorNodeComposite')
    nt.links.new(ii.outputs[0], dn.inputs[0])
    nt.links.new(dn.outputs[0], out.inputs[0])
    ds.render.image_settings.file_format = 'OPEN_EXR'
    ds.render.image_settings.color_depth = '32'
    ds.view_settings.view_transform = 'Raw'
    ds.render.filepath = here + 'dn.exr'
    r = a.copy()
    pad = 12
    for p in panels:
        x, y, w, h = p['at']
        t = a[y:y + h, x:x + w]
        dead = t.sum(-1) < .004
        q = np.pad(t, ((pad, pad), (pad, pad), (0, 0)), mode='edge')
        H, W = q.shape[:2]
        ds.render.resolution_x = W
        ds.render.resolution_y = H
        ds.render.resolution_percentage = 100
        im = bpy.data.images.new('dn', W, H, alpha=True, float_buffer=True)
        im.colorspace_settings.name = 'Non-Color'
        im.pixels.foreach_set(np.concatenate(
            [q, np.ones((H, W, 1), np.float32)], 2).astype(np.float32).ravel())
        im.update()
        ii.image = im
        bpy.ops.render.render(write_still=True, scene=ds.name)
        o = bpy.data.images.load(here + 'dn.exr', check_existing=False)
        o.colorspace_settings.name = 'Non-Color'
        b = np.empty(W * H * 4, np.float32)
        o.pixels.foreach_get(b)
        b = b.reshape(H, W, 4)[pad:-pad, pad:-pad, :3]
        b = np.where(dead[..., None], t, b)
        r[y:y + h, x:x + w] = b
        bpy.data.images.remove(o)
        bpy.data.images.remove(im)
    bpy.data.scenes.remove(ds)
    return r


def three(im_o, label, n):
    for kind in ('sky', 'lamp', 'sun'):
        t = time.time()
        lights(kind)
        a = bake(*im_o, True, True, n)
        if kind == 'sun':
            a = np.maximum(0, a - bake(*im_o, True, False, 64))
        if label == 'panels':
            a = denoise(a, plan['panels'])
        np.save(here + f'{variant}-{label}-{kind}.npy', a.astype(np.float32))
        print(
            label,
            kind,
            'mean',
            a.mean().round(4),
            'max',
            a.max().round(2),
            f'{time.time()-t:.0f}s',
            flush=True)


if 'panels' in jobs:
    W, H = plan['atlas']
    co = []
    uv = []
    for p in plan['panels']:
        o, u, v, n = (np.array(p[k], float) for k in 'ouvn')
        o = o + n * .32
        q = [o, o + u, o + u + v, o + v]
        x, y, w2, h2 = p['at']
        t = [(x, y), (x + w2, y), (x + w2, y + h2), (x, y + h2)]
        if np.dot(np.cross(u, v), n) < 0:
            q = q[::-1]
            t = t[::-1]
        co += q
        uv += [(a / W, b / H) for a, b in t]
    three(receiver('panels', conv(np.array(co)), np.array(uv), W, H), 'panels', spp)
if 'volume' in jobs:
    I = 1.5
    cells = []
    for zi, z in enumerate(plan['zones']):
        g = z['grid']
        ax = [np.linspace(z['min'][k] + I, z['max'][k] - I, g[k]) for k in range(3)]
        X, Y, Z = np.meshgrid(*ax, indexing='ij')
        cells.append(np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1))
    C = np.concatenate(cells)
    N = len(C)
    dirs = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float)
    W = 640
    H = math.ceil(N * 6 / W)
    quads = []
    uvs = []
    for k, dn in enumerate(dirs):
        a = np.array([0, 1, 0], float) if abs(dn[1]) < .5 else np.array([1, 0, 0], float)
        b = np.cross(dn, a)
        h = .4
        q = np.stack([C - a * h - b * h, C + a * h - b * h, C + a * h + b * h, C - a * h + b * h], 1)
        if np.dot(np.cross(a, b), dn) < 0:
            q = q[:, ::-1]
        idx = np.arange(N) + k * N
        px = idx % W
        py = idx // W
        e = np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float)
        uvs.append(np.stack([(px[:, None] + e[None, :, 0]) / W, (py[:, None] + e[None, :, 1]) / H], 2))
        quads.append(q)
    Q = np.concatenate(quads).reshape(-1, 3)
    U = np.concatenate(uvs).reshape(-1, 2)
    three(receiver('volume', conv(Q), U, W, H), 'volume', spp)
    P = np.concatenate(solid)
    t = BVHTree.FromPolygons([tuple(p) for p in P.tolist()], [(i, i + 1, i + 2)
                             for i in range(0, len(P), 3)], epsilon=0)
    gold = [Vector((math.cos(2.39996 * i) * math.sqrt(1 - (1 - 2 * (i + .5) / 14)**2), 1 - 2 * (i + .5) /
                   14, math.sin(2.39996 * i) * math.sqrt(1 - (1 - 2 * (i + .5) / 14)**2))) for i in range(14)]
    back = np.zeros(N, np.float32)
    for i, c in enumerate(C.tolist()):
        v = Vector(c)
        b = 0
        for g in gold:
            hit = t.ray_cast(v, g, 600)
            if hit[0] is not None and hit[1].dot(g) > 0:
                b += 1
        back[i] = b / 14
    np.save(here + f'{variant}-cells-back.npy', back)
    print('cells inside solids', int((back > .3).sum()), 'of', N)
if 'probes' in jobs:
    cam = bpy.data.cameras.new('c')
    cam.type = 'PANO'
    try:
        cam.panorama_type = 'EQUIRECTANGULAR'
    except Exception:
        cam.cycles.panorama_type = 'EQUIRECTANGULAR'
    co = bpy.data.objects.new('c', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    sc.render.resolution_x = 512
    sc.render.resolution_y = 256
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    sc.cycles.samples = 160
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'Raw'
    co.rotation_euler = (math.pi / 2, 0, 0)
    for zi, z in enumerate(plan['zones']):
        c = (np.array(z['min']) + np.array(z['max'])) / 2
        c[1] = z['min'][1] + min(58, (z['max'][1] - z['min'][1]) * .55)
        co.location = (c[0] * K, -c[2] * K, c[1] * K)
        out = []
        for kind in ('sky', 'lamp', 'sun'):
            lights(kind)
            sc.render.filepath = here + f'probe-{kind}.exr'
            bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(sc.render.filepath, check_existing=False)
            a = np.empty(512 * 256 * 4, np.float32)
            im.pixels.foreach_get(a)
            out.append(a.reshape(256, 512, 4)[:, :, :3].copy())
            bpy.data.images.remove(im)
        np.save(here + f'probe-{zi}.npy', np.stack(out))
        print('probe', z['id'], [round(float(o.mean()), 3) for o in out], flush=True)
