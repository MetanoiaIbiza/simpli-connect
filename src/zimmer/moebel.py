# Möbel, Pflanzen und Deko für die Zimmer, aus freien 3D-Scans (CC0, siehe QUELLEN.md) und eigenen Modellen.
# Aufruf: python -I moebel.py <Ordner der entpackten Scans> <Zielordner> [Namen ...]
# Je Stück: verdichtetes Netz, Schatten in den Ecken je Punkt (mit Strahlen gerechnet) und der weiche Schatten, den es auf den Boden legt.
import bpy, bmesh, sys, os, json, math, base64, numpy as np
from mathutils import Vector, Matrix, noise as mn
from mathutils.bvhtree import BVHTree
SRC, OUT = sys.argv[1:3]; ONLY = sys.argv[3:]; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(7)

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def scan(id):
    """Scan laden, Lage einrechnen"""
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{id}/m.glb'); new = [o for o in bpy.data.objects if o not in old]; r = []
    for o in new:
        if o.type == 'MESH': o.data = o.data.copy(); o.data.transform(o.matrix_world); r.append(o)
    for o in r: o.parent = None; o.matrix_world = Matrix.Identity(4)
    return {o.name.split('.')[0]: o for o in r}
def thin(o, n):
    """Netz ausdünnen auf etwa n Dreiecke"""
    t = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if t <= n: return o
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n / t; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o
def obj(name, v, f, uv=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v], [], [tuple(q) for q in f]); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    if uv is not None: l = me.uv_layers.new(); idx = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', idx); l.data.foreach_set('uv', np.asarray(uv, np.float32)[idx].ravel())
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def move(o, x=0, y=0, z=0, s=1, rz=0): o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(s, 4)); return o

DIRS = []
for i in range(72): a = i * 2.399963; r = math.sqrt((i + .5) / 72); DIRS.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)))
def tris(o):
    me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles); lp = np.empty(n * 3, int); me.loop_triangles.foreach_get('loops', lp); mi = np.empty(n, int); me.loop_triangles.foreach_get('material_index', mi); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); no = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', no); uv = np.zeros(len(me.loops) * 2, np.float32)
    if me.uv_layers: me.uv_layers[0].data.foreach_get('uv', uv)
    return co.reshape(-1, 3)[vi][lp], no.reshape(-1, 3)[lp], uv.reshape(-1, 2)[lp], mi
def fine(o, m):
    """Lange Kanten teilen, damit der Schatten in den Ecken Platz hat"""
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.triangulate(b, faces=b.faces)
    for _ in range(4):
        e = [e for e in b.edges if e.calc_length() > m]
        if not e: break
        bmesh.ops.subdivide_edges(b, edges=e, cuts=1); bmesh.ops.triangulate(b, faces=b.faces)
    b.to_mesh(o.data); b.free(); return o
def emit(name, parts, floor=True, reach=.55, soft=1., con=.75):
    """parts: [(Objekt, Materialnummer oder None, Gruppe, rau, metallisch, Farbe)]. Schreibt name.json"""
    P, N, T, G, X, C = [], [], [], [], [], []; names = []
    for o, slot, g, rough, metal, col in parts:
        p, n, t, mi = tris(o); k = np.repeat(mi == slot, 3) if slot is not None else np.ones(len(p), bool); p, n, t = p[k], n[k], t[k]
        if g not in names: names.append(g)
        P.append(p); N.append(n); T.append(t); G.append(np.full(len(p), names.index(g))); X.append(np.tile([rough, metal], (len(p), 1))); C.append(np.tile(col, (len(p), 1)))
    P, N, T, G, X, C = map(np.concatenate, (P, N, T, G, X, C)); order = np.argsort(np.repeat(G.reshape(-1, 3)[:, 0], 3), kind='stable'); P, N, T, G, X, C = (a[order] for a in (P, N, T, G, X, C))
    lo, hi = P.min(0), P.max(0); bvh = BVHTree.FromPolygons([tuple(v) for v in P], [(i, i + 1, i + 2) for i in range(0, len(P), 3)])
    key = np.concatenate([np.round(P * 5000), np.round(N * 60), np.round(T * 8000), G[:, None], np.round(C * 255), np.round(X * 99)], 1).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); p, n, t, x, c = P[first], N[first], T[first], X[first], C[first]; n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
    ao = np.empty(len(p))
    for i in range(len(p)):
        nn = Vector(n[i]); o = Vector(p[i]) + nn * .003; a = nn.orthogonal().normalized(); b = nn.cross(a); s = 0.; rot = rng.random() * 6.283; cr, sr = math.cos(rot), math.sin(rot)
        for dx, dy, dz in DIRS[::1 if len(p) < 9000 else 2]:
            d = a * (dx * cr - dy * sr) + b * (dx * sr + dy * cr) + nn * dz; h = bvh.ray_cast(o, d, reach); q = h[3] if h[3] is not None else reach
            if floor and d.z < -.02: q = min(q, max(0., o.z / -d.z) * 1.6)
            s += min(1., q / reach) ** .6
        ao[i] = s / len(DIRS[::1 if len(p) < 9000 else 2])
    pair = np.unique(np.sort(np.concatenate([inv.reshape(-1, 3)[:, k] for k in ([0, 1], [1, 2], [2, 0])]), 1), axis=0)
    for _ in range(3): # Punkte, die in einem anderen Teil stecken, nehmen den Wert der sichtbaren Nachbarn an
        bad = ao < .10; s, c0 = np.zeros(len(p)), np.zeros(len(p))
        for a, b in ((0, 1), (1, 0)): ok = ~bad[pair[:, b]]; np.add.at(s, pair[ok, a], ao[pair[ok, b]]); np.add.at(c0, pair[ok, a], 1)
        fix = bad & (c0 > 0); ao[fix] = s[fix] / c0[fix] * .7
    ao = np.clip(ao * soft + (1 - soft), 0, 1); con_ = None
    if floor:
        S = 40; r = float(np.abs(np.concatenate([lo[:2], hi[:2]])).max()) + .22; g = np.zeros((S, S))
        for j in range(S):
            for i in range(S):
                o = Vector(((i + .5) / S * 2 * r - r, r - (j + .5) / S * 2 * r, .002)); s = 0.
                for dx, dy, dz in DIRS: h = bvh.ray_cast(o, Vector((dx, dy, dz)), 1.1); s += 1. if h[3] is None else min(1., h[3] / 1.1) ** .5
                g[j, i] = 1 - s / len(DIRS)
        con_ = {'r': round(r, 4), 'n': S, 'd': base64.b64encode(np.clip(g * con * 255, 0, 255).astype(np.uint8).tobytes()).decode()}
    # Blender: z oben. Seite: y oben
    q = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1); m = np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1); l3, h3 = q.min(0), q.max(0); e = np.maximum(h3 - l3, 1e-5); t0, t1 = t.min(0), t.max(0); te = np.maximum(t1 - t0, 1e-5); idx = inv.astype(np.uint32); b = lambda a: base64.b64encode(a.tobytes()).decode(); gs = G; grp = []
    for i, nme in enumerate(names): k = np.nonzero(gs == i)[0]; grp.append([nme, int(k[0]), int(len(k))])
    d = {'n': len(q), 'lo': [round(float(v), 5) for v in l3], 'e': [round(float(v), 5) for v in e], 't0': [round(float(v), 5) for v in t0], 'te': [round(float(v), 5) for v in te], 'p': b(np.round((q - l3) / e * 65535).astype(np.uint16)), 'm': b(np.concatenate([np.round(m * 127), np.zeros((len(m), 1))], 1).astype(np.int8)), 't': b(np.round((t - t0) / te * 65535).astype(np.uint16)), 'x': b(np.stack([ao * 255, x[:, 0] * 255, x[:, 1] * 255, ao * 0 + 255], 1).round().astype(np.uint8)), 'c': b(np.concatenate([np.sqrt(np.clip(c, 0, 1)) * 255, np.full((len(c), 1), 255)], 1).round().astype(np.uint8)), 'i': b(idx.astype(np.uint16) if len(q) < 65536 else idx), 'w': 2 if len(q) < 65536 else 4, 'g': grp, 'con': con_}
    f = f'{OUT}/{name}.json'; json.dump(d, open(f, 'w'), separators=(',', ':')); print(f'{name:16s} {len(q):6d} Punkte {len(idx) // 3:6d} Dreiecke {os.path.getsize(f) / 1024:5.0f} KB  {np.round(h3 - l3, 2)} ao {ao.mean():.2f} uv {np.round(t0, 2)} {np.round(t1, 2)}', flush=True)

W = (1, 1, 1); lin = lambda h: tuple((lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))
def armlehn():
    o = list(scan('chair.arm-modern').values())[0]; move(o, rz=math.pi); emit('sessel-holz', [(o, 0, 'holz', .55, 0, W), (o, 1, 'polster', .9, 0, W)])
def klassisch():
    o = list(scan('chair.arm-classic').values())[0]; move(o, rz=math.pi); emit('sessel-klassik', [(o, None, 'stoff', .85, 0, W)])
def tub():
    """Eigener runder Sessel: Rückenschale, Sitzkissen, Sockel. Abwicklung in Metern, damit der Stoff überall gleich fein ist"""
    v, f, uv = [], [], []; B = 44; ends = 2.18; R = .315; TH = .128; E = .085; cut = [(1 - E + E * math.sin(k / 9 * math.pi / 2), math.cos(k / 9 * math.pi / 2)) for k in range(10)]; rings = [(-a, c) for a, c in cut[::-1]] + [((i / 84 * 2 - 1) * (1 - E), 1) for i in range(1, 84)] + cut; A = len(rings) - 1
    for s, cap in rings:
        th = s * ends; top = .70 - .13 * (abs(s) ** 2.2); bot = .085; hh, hw = (top - bot) / 2 * (.80 + .20 * cap), TH / 2 * max(cap, .012); cz = bot + (top - bot) / 2 * (1 if cap > .99 else .80 + .20 * cap) ; rr = R + .012 * math.cos(th)
        for j in range(B):
            a = j / B * 2 * math.pi; ca, sa = math.cos(a), math.sin(a); e = .42; x = hw * math.copysign(abs(ca) ** e, ca); z = hh * math.copysign(abs(sa) ** .30, sa); belly = .012 * (1 - (z / max(hh, 1e-4)) ** 2) * (1 if ca > 0 else .6); r = rr + x + math.copysign(belly, ca) * min(1, cap) + .035 * (z / .3) * (1 if True else 0); px, py = r * math.sin(th), r * math.cos(th); q = Vector((px, py, cz + z)); d = mn.noise(q * 5.5) * .004 + mn.noise(q * 13) * .0016; q += Vector((math.sin(th) * ca, math.cos(th) * ca, sa)) * d; v.append(q); uv.append((th * R, (a / (2 * math.pi)) * 1.45))
    for i in range(A):
        for j in range(B): k = (j + 1) % B; f.append((i * B + j, (i + 1) * B + j, (i + 1) * B + k, i * B + k))
    for i in (0, A): f.append(tuple(i * B + j for j in (range(B) if i else range(B - 1, -1, -1))))
    back = obj('schale', v, f, uv); v, f, uv = [], [], []; n, m = 64, 20
    for i in range(m + 1):
        t = i / m; a = t * math.pi; y = -math.cos(a); rad = math.sin(a) ** .30 if 0 < i < m else 0
        for j in range(n):
            p = j / n * 2 * math.pi; c, s = math.cos(p), math.sin(p); sq = (abs(c) ** 3.2 + abs(s) ** 3.2) ** (-1 / 3.2); r = .285 * sq * rad * .92; x, yy = r * c, r * s * 1.06 - .035; z = .325 + .098 * math.copysign(abs(y) ** .62, y) + (.024 * (1 - (r / .285) ** 2) if y > 0 else 0); q = Vector((x, yy, z)); q.z += mn.noise(q * 6) * .005; v.append(q); uv.append((x, yy + (0 if y > 0 else .7)) if abs(y) > .55 else (p * .29, z))
    for i in range(m):
        for j in range(n): k = (j + 1) % n; f.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    seat = obj('sitz', v, f, uv); v, f = [], []; n = 72
    for z, r in ((0, .30), (.085, .30)):
        for j in range(n): p = j / n * 2 * math.pi; v.append((r * math.cos(p), r * math.sin(p) - .01, z))
    for j in range(n): k = (j + 1) % n; f.append((j, k, n + k, n + j))
    base = obj('sockel', v, f, [(0, 0)] * len(v)); low = [back, seat]
    for o in low: o.data.update()
    emit('sessel-rund', [(back, None, 'polster', .97, 0, W), (seat, None, 'polster', .97, 0, W), (base, None, 'holz', .5, 0, lin('#2a221c'))])
def pflanze_a():
    s = scan('plant.floor-tall'); pot, leaf, stem, peb = (s['potted_plant_01_' + k] for k in ('pot', 'leaves', 'stem', 'pebbles')); thin(peb, 1500); emit('pflanze-hoch', [(leaf, None, 'laub', .5, 0, W), (stem, None, 'topf', .85, 0, W), (peb, None, 'topf', .95, 0, W), (pot, None, 'topf', .8, 0, W)], reach=.35, soft=.85)
    lo = min(v.co.z for v in stem.data.vertices); a = move(leaf, z=-lo); b = move(stem, z=-lo); emit('zweige', [(a, None, 'laub', .5, 0, W), (b, None, 'topf', .85, 0, W)], floor=False, reach=.25, soft=.8)
def pflanze_b():
    s = scan('plant.floor-02'); pot, leaf, dirt = (s['potted_plant_02_' + k] for k in ('pot', 'leaves', 'dirt')); thin(dirt, 1500); emit('pflanze-breit', [(leaf, None, 'laub', .42, 0, W), (dirt, None, 'topf', .95, 0, W), (pot, None, 'topf', .8, 0, W)], reach=.35, soft=.85)
def tisch(): o = fine(list(scan('table.side-low').values())[0], .10); emit('tisch-holz', [(o, None, 'holz', .5, 0, W)])
def tisch_hoch(): o = list(scan('table.side-tall').values())[0]; fine(thin(o, 3200), .12); emit('tisch-hoch', [(o, None, 'holz', .42, 0, W)])
def vase(): o = list(scan('decor.vase-ceramic').values())[0]; emit('vase', [(o, None, 'keramik', .22, 0, W)], reach=.2, con=.6)
def vase_b(): o = list(scan('decor.vase-brass').values())[0]; thin(o, 5200); emit('vase-messing', [(o, None, 'messing', .3, 1, W)], reach=.2, con=.6)
def kaktus(): s = scan('plant.table'); emit('pflanze-klein', [(o, None, 'alles', .6, 0, W) for o in s.values()], reach=.12, con=.6)
def beton_tisch(): o = fine(thin(list(scan('table.coffee-rect').values())[0], 3000), .14); emit('tisch-beton', [(o, None, 'holz', .6, 0, W)])
def buch(w, h, t, g, z, rot, x, y):
    """Ein liegendes Buch: Leineneinband mit rundem Rücken, Seitenblock mit feinen Lagen"""
    r = []; b = .0028
    def box(x0, x1, y0, y1, z0, z1, bev=.0009, n=5):
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.data.transform(Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1))); m = o.modifiers.new('b', 'BEVEL'); m.width = bev; m.segments = 2; s = o.modifiers.new('s', 'SUBSURF'); s.subdivision_type = 'SIMPLE'; s.levels = 1; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; me.polygons.foreach_set('use_smooth', [False] * len(me.polygons)); return o
    r.append((box(0, w, 0, h, 0, b), g, .85)); r.append((box(0, w, 0, h, t - b, t), g, .85)); r.append((box(.002, w - .004, .003, h - .003, b, t - b, .0004), 'seiten', .95)); v, f = [], []; n = 12
    for yy in np.linspace(0, h, 9):
        for i in range(n + 1): a = math.pi / 2 + i / n * math.pi; v.append((.0015 + math.cos(a) * t * .26, yy, t / 2 + math.sin(a) * t / 2))
    for j in range(8):
        for i in range(n): k = j * (n + 1) + i; f.append((k, k + n + 1, k + n + 2, k + 1))
    r.append((obj('ruecken', v, f, [(0, 0)] * len(v)), g, .85))
    for o, c, q in r: move(o, -w / 2, -h / 2, 0); move(o, x, y, z, 1, rot)
    return [(o, None, c, q, 0, W) for o, c, q in r]
def buecher():
    p = []; z = 0
    for i, (w, h, t) in enumerate([(.225, .30, .031), (.20, .265, .024), (.165, .225, .019)]): p += buch(w, h, t, f'buch{i}', z, [.05, -.16, .24][i], [0, .006, -.004][i], [0, .004, .01][i]); z += t + .0004
    emit('buecher', p, reach=.12, con=.7)
JOBS = {'armlehn': armlehn, 'klassisch': klassisch, 'tub': tub, 'pflanze_a': pflanze_a, 'pflanze_b': pflanze_b, 'tisch': tisch, 'tisch_hoch': tisch_hoch, 'vase': vase, 'vase_b': vase_b, 'kaktus': kaktus, 'beton_tisch': beton_tisch, 'buecher': buecher}
for n in ONLY or JOBS: reset(); JOBS[n]()
