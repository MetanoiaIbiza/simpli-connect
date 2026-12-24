"""Übernimmt die echten SIMPLI-Bauteile aus den CAD-Dateien (GLB) und macht sie handytauglich.

Aufruf:  python -I src/blender/import_parts.py <Ordner mit den GLB-Dateien> <Korpus.blend> <Zielordner>
         Die Originaldateien und die fertige .blend liegen absichtlich nicht in diesem öffentlichen Repository.
Jedes Teil wird aus dem CAD-Netz herausgelöst, verschweißt, auf wenige Dreiecke gebracht, an seine
Achse gesetzt und bekommt den Umgebungsschatten eingebacken. Nichts wird nachgebaut, außer den
Lochbildern und Beschlägen der Funktionswand: Sie fehlen im CAD und folgen den Aufbauvideos.
Koordinaten: x = Breite, y = Höhe, z = Tiefe (vorne +z), Meter.
"""
import bpy, bmesh, json, math, os, struct, sys
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

A = [a for a in sys.argv[1:] if not a.startswith('-')]
SRC, KORPUS, OUT = A[-3], A[-2], os.path.abspath(A[-1]); os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
P, D, Y0, W80, W40 = .38, .19, .0473, .75, .38                     # Raster: Ebene, halbe Tiefe, unterste Achse, Breiten

# ---------- GLB lesen ----------
def rotation(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def load(path):
    """Alle Netze einer GLB-Datei in Weltlage: [(Name, Punkte, Dreiecke)]"""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); o = 20+n; data = b[o+8:o+8+struct.unpack('<I', b[o:o+4])[0]]
    T = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; K = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(T[a['componentType']]); k = K[a['type']]
        return np.ndarray((a['count'], k), t, data, v.get('byteOffset', 0)+a.get('byteOffset', 0), (v.get('byteStride') or t.itemsize*k, t.itemsize)).copy()
    out = []
    def walk(i, M):
        nd = j['nodes'][i]; L = np.eye(4)
        if 'matrix' in nd: L = np.array(nd['matrix'], float).reshape(4, 4).T
        else:
            L[:3, :3] = rotation(nd.get('rotation', (0, 0, 0, 1))) * np.array(nd.get('scale', (1, 1, 1))); L[:3, 3] = nd.get('translation', (0, 0, 0))
        M = M @ L
        if 'mesh' in nd:
            for pr in j['meshes'][nd['mesh']]['primitives']:
                v = acc(pr['attributes']['POSITION']).astype(float); f = acc(pr['indices']).reshape(-1, 3).astype(int) if 'indices' in pr else np.arange(len(v)).reshape(-1, 3)
                if np.linalg.det(M[:3, :3]) < 0: f = f[:, ::-1]
                out.append((nd.get('name') or '', v @ M[:3, :3].T + M[:3, 3], f))
        for c in nd.get('children', ()): walk(c, M)
    for r in j['scenes'][j.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    return out
def pieces(path):
    """Netze in ihre zusammenhängenden Teile zerlegen"""
    out = []
    for _, v, f in load(path):
        _, w = np.unique(np.round(v/1e-5).astype(np.int64), axis=0, return_inverse=True); F = w.reshape(-1)[f]; lab = np.arange(F.max()+1)
        while True:
            m = lab[F].min(1); new = lab.copy()
            for c in range(3): np.minimum.at(new, F[:, c], m)
            new = new[new]
            if (new == lab).all(): break
            lab = new
        L = lab[F[:, 0]]
        for u in np.unique(L): out.append((v, f[L == u]))
    return [(v[(k := np.unique(f))], np.searchsorted(k, f)) for v, f in out]
def pick(ps, tri, mid, tol=.004):
    """Das Teil mit mindestens tri Dreiecken, dessen Mitte bei mid liegt (None = egal)"""
    hit = [q for q in ps if len(q[1]) >= tri and all(m is None or abs((q[0][:, i].min()+q[0][:, i].max())/2-m) < tol for i, m in enumerate(mid))]
    if not hit: raise SystemExit(f'Teil nicht gefunden: {tri} {mid}')
    return max(hit, key=lambda q: len(q[1]))
move = lambda q, x=0, y=0, z=0: (q[0]+np.array([x, y, z]), q[1])
def turn(q, a, ax='y'):
    c, s = math.cos(a), math.sin(a); R = {'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax]
    return q[0] @ np.array(R).T, q[1]
def center(q, axes='xyz'):
    v = q[0].copy()
    for a in axes: i = 'xyz'.index(a); v[:, i] -= (v[:, i].min()+v[:, i].max())/2
    return v, q[1]
def join(*qs):
    v, f, n = [], [], 0
    for a, b in qs: v.append(a); f.append(b+n); n += len(a)
    return np.concatenate(v), np.concatenate(f)

# ---------- Blender ----------
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
def to_bm(q):
    bm = bmesh.new(); vs = [bm.verts.new((a[0], -a[2], a[1])) for a in q[0]]
    for t in q[1]:
        try: bm.faces.new([vs[i] for i in t])
        except ValueError: pass
    return bm
def from_me(me):
    me.calc_loop_triangles(); v = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); t = np.empty(len(me.loop_triangles)*3, np.int64); me.loop_triangles.foreach_get('vertices', t)
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1), t.reshape(-1, 3)
def evaluated(ob):
    return bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()), preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get())
def slim(q, target, flat=4, weld=3e-5, guard=None):
    """Verschweißen, ebene Bereiche zusammenfassen, dann Kanten einklappen bis target Dreiecke"""
    bm = to_bm(q); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=weld)
    me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('t', me); scene.collection.objects.link(ob)
    if flat: m = ob.modifiers.new('d', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(flat)
    ob.modifiers.new('t', 'TRIANGULATE'); n = len(from_me(evaluated(ob))[1])
    if n > target: m = ob.modifiers.new('c', 'DECIMATE'); m.ratio = target/n
    out = from_me(evaluated(ob)); bpy.data.objects.remove(ob); return out
OBJ = {}; COUNT = {}; SIZE = 1536  # Kantenlänge der Schattenkarte
def finish(name, q, angle=38, before=None):
    bm = to_bm(q); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < math.radians(angle)
    for f in bm.faces: f.smooth = True
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob)
    m = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60; new = evaluated(ob); ob.modifiers.clear(); ob.data = new; new.name = name
    OBJ[name] = ob; COUNT[name] = (before or 0, len(q[1])); return ob
def pack(objs, path):
    """Schreibt die Teile kompakt weg, gelesen werden sie von src/web/parts.js"""
    head, blob, total = [], [], 0
    for n, ob in objs.items():
        me = ob.data; me.calc_loop_triangles(); L = len(me.loops); c = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', c); c = c.reshape(-1, 3); vi = np.empty(L, np.int64); me.loops.foreach_get('vertex_index', vi)
        nr = np.empty(L*3); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3); uv = np.empty(L*2); me.uv_layers['ao'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        ps = c[vi][:, [0, 2, 1]]*[1, 1, -1]; nr = nr[:, [0, 2, 1]]*[1, 1, -1]; lo, hi = ps.min(0), ps.max(0)
        q = np.concatenate([np.round((ps-lo)/np.maximum(hi-lo, 1e-9)*65535), np.round(np.clip(uv, 0, 1)*65535), np.round(nr*127)+127], 1).astype(np.int64); u, inv = np.unique(q, axis=0, return_inverse=True)
        t = np.empty(len(me.loop_triangles)*3, np.int64); me.loop_triangles.foreach_get('loops', t); idx = inv.reshape(-1)[t]; assert len(u) < 65536; total += len(t)//3
        head.append({'n': n, 'v': len(u), 'i': len(idx), 'lo': [round(float(x), 6) for x in lo], 'hi': [round(float(x), 6) for x in hi]}); blob += [u[:, :5].astype('<u2').tobytes(), idx.astype('<u2').tobytes(), np.concatenate([u[:, 5:], np.zeros((len(u), 1), np.int64)], 1).astype(np.uint8).tobytes(), b'\0'*(-(len(u)*14+len(idx)*2) % 4)]
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' '*(-len(j) % 4); open(path, 'wb').write(struct.pack('<I', len(j))+j+b''.join(blob))
    return total

# ---------- Einfache Körper für alles, was im CAD fehlt ----------
def box(c, s):
    v = np.array([[c[0]+s[0]*x/2, c[1]+s[1]*y/2, c[2]+s[2]*z/2] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)])
    f = [(0,1,3),(0,3,2),(4,6,7),(4,7,5),(0,4,5),(0,5,1),(2,3,7),(2,7,6),(0,2,6),(0,6,4),(1,5,7),(1,7,3)]; return v, np.array(f)
def disc(c, r, n=8, up='x', s=1):
    a = np.arange(n)*2*math.pi/n; u, w = np.cos(a)*r, np.sin(a)*r; v = np.stack([np.zeros(n), u, w], 1)
    f = np.array([(0, i, i+1) if s > 0 else (0, i+1, i) for i in range(1, n-1)]); return v+np.array(c), f
def rod(a, b, r, n=12, cap=True):
    a, b = np.array(a, float), np.array(b, float); d = b-a; d /= np.linalg.norm(d); u = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u)
    t = np.arange(n)*2*math.pi/n; ring = np.outer(np.cos(t), u)*r+np.outer(np.sin(t), w)*r; v = np.concatenate([a+ring, b+ring])
    f = [q for i in range(n) for q in ((i, (i+1) % n, n+(i+1) % n), (i, n+(i+1) % n, n+i))]
    if cap: f += [(0, i+1, i) for i in range(1, n-1)] + [(n, n+i, n+i+1) for i in range(1, n-1)]
    return v, np.array(f)

def section(q, ax, c, tol=.00025):
    """Querschnitt eines CAD-Netzes in der Ebene ax=c als geschlossene, vereinfachte Linienzüge"""
    T = q[0][q[1]]; d = T[:, :, ax]-c; o = [i for i in range(3) if i != ax]; adj = {}; key = lambda p: tuple(np.round(p[o]*1e5).astype(int))
    for t, e in zip(T, d):
        x = [t[a]+(t[b]-t[a])*(e[a]/(e[a]-e[b])) for a, b in ((0, 1), (1, 2), (2, 0)) if (e[a] < 0) != (e[b] < 0)]
        if len(x) == 2 and (k := key(x[0])) != (m := key(x[1])): adj.setdefault(k, []).append(m); adj.setdefault(m, []).append(k)
    seen, out = set(), []
    for s in adj:
        if s in seen: continue
        L = [s]; seen.add(s)
        while (n := [x for x in adj[L[-1]] if x not in seen]): seen.add(n[0]); L.append(n[0])
        L = [np.array(p)/1e5 for p in L]
        while len(L) > 3:
            h = []
            for i in range(len(L)):
                a, b, c2 = L[i-1], L[i], L[(i+1) % len(L)]; e = c2-a; n = np.hypot(*e); h.append(abs(e[0]*(b-a)[1]-e[1]*(b-a)[0])/n if n > 1e-9 else np.hypot(*(b-a)))
            if min(h) > tol: break
            L.pop(int(np.argmin(h)))
        if len(L) > 2: out.append(np.array(L))
    return sorted(out, key=lambda L: -len(L))
def prism(L, ax, lo, hi):
    """Querschnitt längs der Achse ax von lo bis hi ziehen, mit geschlossenen Enden"""
    n = len(L); area = sum(L[i-1][0]*L[i][1]-L[i][0]*L[i-1][1] for i in range(n)); L = L if area > 0 else L[::-1]; o = [i for i in range(3) if i != ax]; v = np.zeros((2*n, 3))
    for k, c in enumerate((lo, hi)): v[k*n:(k+1)*n, o] = L; v[k*n:(k+1)*n, ax] = c
    cap = [tuple(t) for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in L]])]; f = [q for i in range(n) for q in ((i, (i+1) % n, n+(i+1) % n), (i, n+(i+1) % n, n+i))]
    for a, b, c in cap:
        if (L[b][0]-L[a][0])*(L[c][1]-L[a][1])-(L[c][0]-L[a][0])*(L[b][1]-L[a][1]) < 0: b, c = c, b
        f += [(a, c, b), (n+a, n+b, n+c)]
    f = np.array(f); return v, f if ax != 1 else f[:, ::-1]
def extrude(q, ax, c, tol=.00025, keep=1, ends=None):
    lo, hi = ends or (q[0][:, ax].min(), q[0][:, ax].max()); return join(*[prism(L, ax, lo, hi) for L in section(q, ax, c, tol)[:keep]])
def thread(r0, r1, a, b, pitch, n=10):
    """Gewinde längs x als echte Schraubenlinie, damit man das Eindrehen sieht (gröber als im CAD)"""
    k = int((b-a)/pitch*n); v = []; f = []
    for i in range(k+n+1):
        t = i*2*math.pi/n
        for r, s in ((r0, 0), (r1, .5)): v.append((min(b, max(a, a+pitch*(i/n-1+s))), r*math.cos(t), r*math.sin(t)))
    for i in range(k): f += [(2*i, 2*i+2, 2*i+1), (2*i+1, 2*i+2, 2*i+3), (2*i+1, 2*i+3, 2*i+2*n), (2*i+3, 2*i+2*n+2, 2*i+2*n)]
    e = len(v)-2; caps = [(0, 2*i+2, 2*i) for i in range(1, n-1)] + [(e, e-2*i-2, e-2*i) for i in range(1, n-1)]
    return np.array(v), np.array(f+caps)

# ---------- CAD-Teile holen und an ihre Achse setzen ----------
C = {n: (v, f) for n, v, f in load(f'{SRC}/corner/components.glb')}
size = lambda q: len(q[1])
def real(name, q, target, angle=38, extra=(), **k): return finish(name, join(slim(q, target, **k), *extra), angle, size(q))
pair = lambda q: join(move(q, z=-D), move(q, z=D))

# Leiter: Im CAD liegt die Breite auf z und die Tiefe auf x, deshalb drehen sich Pfosten UND Sprosse um 90 Grad.
# Danach zeigen die Schraubenlöcher nach links und rechts (Vertiefung für den Schraubenkopf bei +x), die Front ist glatt.
across = lambda q: turn(q, math.pi/2)
def upright(n, target, y=0): return across(slim(move(C[n], y=-Y0-y), target, flat=6))
def tubes(ob):
    """Außenmantel der Pfosten: Normalen genau vom Rohr weg, sonst sieht man die Löcher auch vorn als Delle in der Spiegelung"""
    me = ob.data; co = np.array([v.co for v in me.vertices]); r = np.stack([co[:, 0], np.abs(co[:, 1])-D], 1); d = np.hypot(r[:, 0], r[:, 1]); mantle = (d > .00935) & (d < .0097); new = [tuple(c.vector) for c in me.corner_normals]
    for f in me.polygons:
        if all(mantle[i] for i in f.vertices) and abs(f.normal.z) < .5 and np.ptp(co[list(f.vertices), 1]) < .02:   # nicht die Sprosse
            for l, i in zip(f.loop_indices, f.vertices): n = Vector((r[i, 0], r[i, 1]*np.sign(co[i, 1]), 0)); new[l] = tuple(n.normalized())
    me.normals_split_custom_set(new)
post, rung = upright('post-section', 220), across(slim(C['ladder-rung'], 110, flat=6))
short = (np.where(post[0][:, [1]] > P/2, 1, 0)*np.array([0, .20-P, 0])+post[0], post[1])   # oben 18 cm kürzer, die Löcher bleiben rund
tubes(finish('base', join(pair(upright('post-base', 150)), rung), 38, 2*size(C['post-base'])+size(C['ladder-rung'])))
tubes(finish('seg40', join(pair(post), move(rung, y=P)), 38, 2*size(C['post-section'])+size(C['ladder-rung'])))
tubes(finish('seg20', join(pair(short), move(rung, y=.20)), 38))                          # Aufsatzleiter SIM001b: Sprosse 20 cm höher
tubes(finish('cap', pair(upright('post-top', 150, P)), 38, 2*size(C['post-top'])))
real('plug', move(C['cap'], y=-Y0-P), 130)
def upper(q, ax, c, keep_low=True):
    """Nur die Dreiecke auf einer Seite der Ebene behalten (Kopf oder Fuß ohne Gewinde)"""
    m = q[0][q[1]][:, :, ax]; return q[0], q[1][(m.max(1) <= c+1e-5) if keep_low else (m.min(1) >= c-1e-5)]
foot = move(C['foot'], y=-Y0); finish('foot', slim(upper(foot, 1, .0157-Y0), 130), 50, size(foot))                  # Gewinde: Teil 'thread'
real('conn', C['regular-t'], 140)
real('cin', C['inner'], 280); real('cout', C['outer'], 280)
# Schienen: hohl wie im CAD. Die 80er-Stange hat in der Mitte ein Loch auf nur einer Seite (Film „Gestell 05“), hier bei +z.
# Trägt sie eine Ecke ohne Eckfeld, ist sie dafür neben der Mitte ganz durchbohrt (tube80d, Lage wie im CAD-Teil rail80-drilled).
def bored(q, x, z0, r=.0035):
    """Rohr mit rundem Loch quer durch die Wand, gebohrt von z0 bis nach vorn"""
    def solid(q):
        bm = to_bm(q); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new('t', me); scene.collection.objects.link(ob); return ob
    a, b = solid(q), solid(rod((x, 0, z0), (x, 0, .02), r, 20)); m = a.modifiers.new('b', 'BOOLEAN'); m.object = b; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
    out = from_me(evaluated(a)); bpy.data.objects.remove(a); bpy.data.objects.remove(b); return out
def pipe(name, q, source):
    """Außen zeigen die Normalen genau vom Rohr weg, sonst sieht man neben dem Loch Knicke in der Spiegelung"""
    me = finish(name, q, 38, size(source)).data; new = [tuple(c.vector) for c in me.corner_normals]
    for f in me.polygons:
        co = [me.vertices[i].co for i in f.vertices]
        if abs(f.normal.x) < .5 and all(math.hypot(c.y, c.z) > .0092 for c in co):
            for l, c in zip(f.loop_indices, co): new[l] = tuple(Vector((0, c.y, c.z)).normalized())
    me.normals_split_custom_set(new)
pipe('tube80', bored(C['rail80'], 0, 0), C['rail80']); pipe('tube80d', bored(C['rail80'], .0054, -.02), C['rail80-drilled']); pipe('tube40', C['rail40'], C['rail40'])
real('shelf80', C['plate80'], 460, 30); real('shelf40', C['plate40'], 460, 30)
hero = join(*[(v, f) for _, v, f in load(f'{SRC}/hero-assembly/end-screw.glb')])
hero = turn(hero, math.pi/2)  # Kopf zeigt nach +x
finish('head', slim(upper(hero, 0, .0086, False), 130), 50, size(hero))
finish('thread', thread(.0035, .0027, -.0406, .0092, .0024, 9), 50)                      # M7 der Schraube, auch für Bolzen und Fußgewinde

ins = lambda n: pieces(f'{SRC}/corner/insert-{n}.glb'); mid = Y0+P/2
flap, doors, locked, narrow, drawers = ins('wide-flap'), ins('wide-doors'), ins('wide-locked'), ins('narrow-door'), ins('wide-drawers')
at = lambda q, x=0, y=0, z=0: move(q, -x, -mid-y, -z)
real('back80', center(at(pick(flap, 1500, (-.0018, None, -.191)), z=-D), 'x'), 460, 30)
real('back40', center(at(pick(narrow, 1000, (None, None, -.191)), z=-D), 'x'), 460, 30)
real('side', center(at(pick(flap, 1500, (-.3758, None, None)), x=-W80/2), 'z'), 460, 30)
strips = lambda q: extrude(q, 1, (q[0][:, 1].min()+q[0][:, 1].max())/2)
F = pick(flap, 300, (.0004, .2377, .191)); real('front', center(at(F, z=D), 'x'), 300, 30)
H = pick(flap, 3000, (.0004, .3987, .2097)); S = pick(flap, 250, (.342, None, .1907)); S = center(at(S, z=D), 'x')
finish('hfront', extrude(center(at(H, z=D), 'x'), 0, .1), 38, size(H))
v, f = strips(S); finish('strip', (np.stack([v[:, 0], v[:, 1]-(v[:, 1].min()+v[:, 1].max())/2, v[:, 2].min()+(v[:, 2]-v[:, 2].min())*.86], 1), f), 38, size(S))   # Seitenprofil innen, endet knapp vor dem Blech
hy = (.33055, .14705); real('fhalf', center(move(pick(drawers, 400, (None, hy[0], .1911)), y=-hy[0], z=-D), 'x'), 300, 30)
G = center(move(pick(drawers, 3000, (None, .4003, .2099)), y=-hy[0], z=-D), 'x')
finish('hhalf', extrude(G, 0, .1), 38, size(G))
L = pick(doors, 350, (-.1843, .2376, .1911)); real('door', center(at(L, z=D), 'x'), 300, 30)
G = at(pick(doors, 7000, (-.0468, .2401, None)), x=-.1843, z=D); finish('hdoor', extrude(G, 1, 0), 38, size(G))
lk = slim(at(pick(locked, 200, (-.0367, .3986, .2011)), x=-.1840, z=D), 120); a, b, c = (lk[0][lk[1][:, i]] for i in range(3))
finish('lock', lk if np.cross(b-a, c-a)[:, 2].sum() > 0 else (lk[0], lk[1][:, ::-1]), 38, 245)

# Schublade: Korpus aus der Blender-Datei, Auszug aus dem CAD
with bpy.data.libraries.load(KORPUS) as (a, b): b.objects = ['EINZEL_KORPUS']
K = b.objects[0]; K.data.transform(K.matrix_basis); q = center(from_me(K.data))
finish('body', join(prism(section(q, 2, .02)[0], 2, -.1733, .1699), prism(section(q, 2, -.1739, .0006)[0], 2, -.1743, -.1733), box((0, .0571, -.1730), (.715, .009, .0010)), *[prism(L, 2, .1699, .1709) for L in section(q, 2, .1704, .0004)[:2]],
    box((0, -.0680, .17265), (.6576, .001, .0055)), box((0, -.0635, .1749), (.6576, .010, .001))), 30, size(q))
rail = lambda tri, x, y, z: move(pick(drawers, tri, (x, y, z), .006), x=W80/2, y=-.0899)
ro, rc, ri = rail(2000, -.3552, .0899, -.0055), rail(2700, -.3448, .0909, .0429), rail(1200, -.3437, .0898, -.0066)
finish('slideO', join(prism(section(ro, 2, .02)[0], 2, ro[0][:, 2].min(), ro[0][:, 2].max()), box((.0148, 0, -.005), (.0186, .019, .30)), box((.0295, 0, -.104), (.0030, .030, .096))), 30, size(ro))
def ball(c, r=.00245):
    t = (1+5**.5)/2; v = np.array([(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)], float); v *= r/np.linalg.norm(v[0])
    return v+np.array(c), np.array([(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)])
finish('slideC', join(prism(section(rc, 2, .02)[0], 2, rc[0][:, 2].min(), rc[0][:, 2].max()), *[ball((.0302, y, z)) for y in (-.0161, .0164) for z in np.arange(6)*.0123+.0577]), 60, size(rc))
finish('slideI', prism(section(ri, 2, .02)[0], 2, ri[0][:, 2].min(), ri[0][:, 2].max()), 40, size(ri))

# Glashalter der Scheiben, vier Winkel je Scheibe; 80er-Böden mit Stützleiste (glass-panel-geometry.mjs)
clip = slim(join(*[(v, f) for _, v, f in load(f'{SRC}/corner/glass-corner.glb')]), 200, flat=6); GH, SX = .00765791908788681, .006
def corners(w, d): return join(*[move(turn(clip, i*math.pi/2), x=x, z=z) for i, (x, z) in enumerate(((-w/2, d/2), (w/2, d/2), (w/2, -d/2), (-w/2, -d/2)))])
def flat(q, y): return move(q, y=y)
bar = join(box((0, -.0008, 0), (.012, .0015, .344)), *[join(box((0, -.002, z), (.003, .003, .019)), box((0, .001, z*1.02), (.003, .006, .003))) for z in (-.1815, .1815)])
for tag, w in (('80', .735), ('40', .365)):
    finish('clipS'+tag, join(flat(corners(w, .365), GH-SX/2), *([bar] if tag == '80' else [])))
    finish('clipB'+tag, move(turn(corners(w, .365), math.pi/2, 'x'), z=GH-SX/2)); finish('gshelf'+tag, move(box((0, 0, 0), (w, SX, .365)), y=GH+.0002)); finish('gback'+tag, move(box((0, 0, 0), (w, .365, SX)), z=GH+.0002))
finish('clipG', move(turn(corners(.365, .365), math.pi/2, 'z'), x=-GH+SX/2)); finish('gside', move(box((0, 0, 0), (SX, .365, .365)), x=-GH-.0002))

# ---------- Funktionswand: Blech aus dem CAD, Löcher und Sicken nach dem Aufbauvideo ----------
W = center(at(pick(drawers, 1300, (-.3638, .2322, None)), x=-W80/2), 'yz'); xi = np.sort(np.unique(np.round(W[0][:, 0], 5))); xo = xi[0]; BLACK = []
def holes():
    out = []; g = []
    for z in (.166, -.166):
        s = 1 if z > 0 else -1
        for y, dz, r in ((.158, 0, 2), (.158, .012, 2), (.133, 0, 2), (.133, .012, 2), (.062, 0, 1.6), (.050, 0, 1.6), (.050, .010, 1.6), (.034, 0, 3.4), (-.088, .012, 1.6), (-.100, 0, 1.6), (-.112, 0, 1.6), (-.128, .012, 1.6), (-.140, 0, 2), (-.140, .012, 2), (-.165, 0, 2), (-.165, .012, 2)): g.append((z-s*dz, y, r/1000))
    g += [(.03, -.135, .0022), (-.09, .03, .0018), (.05, .168, .0045), (-.07, .168, .0045)]
    for z, y, r in g: n = 6 if r < .0021 else 10; out += [disc((xo+.0015, y, z), r, n, s=1), disc((xo-.0002, y, z), r, n, s=-1)]
    return join(*out)
def bead(z, y=.012, h=.095, w=.0034, t=.0016):
    x = xo+.0011; v = np.array([(x, y-h, z), (x, y+h, z), (x, y-h+.006, z-w), (x, y+h-.006, z-w), (x, y-h+.006, z+w), (x, y+h-.006, z+w), (x+t, y-h+.012, z), (x+t, y+h-.012, z)])
    return v, np.array([(0,6,2),(2,6,7),(2,7,3),(3,7,1),(0,4,6),(4,5,7),(4,7,6),(5,1,7)])[:, ::-1]
Wh = holes(); finish('wall', join(slim(W, 240), bead(-.075), bead(.062)), 60, size(W)); finish('wallh', Wh)

# ---------- Beschläge nach den Aufbauvideos: Platte, Hebel, Winkel, Scharnier ----------
x0 = xo+.0032
def spring(a, b, r, n):
    a, b = np.array(a), np.array(b); return join(*[rod(a+(b-a)*(i/n), a+(b-a)*((i+.55)/n), r, 7) for i in range(n)])
finish('plate', join(box((x0+.0012, -.1335, .008), (.0024, .096, .322)), box((x0+.0045, -.0875, .008), (.0066, .0018, .322)), box((x0+.0045, -.1795, .008), (.0066, .0018, .322)), spring((x0+.008, -.118, .078), (x0+.008, -.112, -.062), .0042, 15), rod((x0, -.118, .080), (x0+.013, -.118, .080), .004, 8), rod((x0, -.150, .128), (x0+.015, -.150, .128), .0055, 10), rod((x0, -.128, .150), (x0+.015, -.128, .150), .0055, 10),
    *[join(rod((x0+.0024, y, z), (x0+.0042, y, z), .0048, 8)) for y in (-.108, -.160) for z in (-.140, .155)]), 34)
finish('slots', join(*[box((x0+.0026, y, z), (.0004, h, l)) for y, z, h, l in ((-.100, -.085, .010, .080), (-.100, .030, .010, .070), (-.150, -.030, .018, .020), (-.150, .060, .018, .020), (-.150, -.110, .018, .020))]))
finish('bar', join(box((0, .5, 0), (.0026, 1, .0115))), 34)
finish('joint', join(rod((-.004, 0, 0), (.004, 0, 0), .0068, 12)), 34)
finish('bracket', join(box((0, 0, 0), (.0022, .040, .034)), box((.013, 0, .0165), (.026, .044, .0022)), rod((.018, .013, .0154), (.018, .013, .0190), .0038, 8), rod((.018, -.013, .0154), (.018, -.013, .0190), .0038, 8)), 34)
finish('hinge', join(box((.0095, 0, -.026), (.0030, .034, .044)), box((.013, 0, .002), (.012, .030, .016)), rod((.013, -.017, .012), (.013, .017, .012), .0042, 10), *[rod((.0108, y, z), (.0126, y, z), .0040, 8) for y in (-.0095, .0095) for z in (-.018, -.036)]), 34)

# ---------- Requisiten für die Raumansicht (keine SIMPLI-Teile) ----------
def lathe(prof, seg=36):
    v = [(q*math.cos(2*math.pi*i/seg), y, q*math.sin(2*math.pi*i/seg)) for q, y in prof for i in range(seg)]
    return np.array(v), np.array([t for k in range(len(prof)-1) for i in range(seg) for t in ((k*seg+i, (k+1)*seg+i, (k+1)*seg+(i+1) % seg), (k*seg+i, (k+1)*seg+(i+1) % seg, k*seg+(i+1) % seg))])
def plant():
    import random; rnd = random.Random(7); v, f = [], []
    for k in range(26):
        a, lean, L = k*2.399, .25+.75*rnd.random(), .55+.5*rnd.random(); w = .035+.03*rnd.random()
        for i in range(9):
            t = i/8; rr = .02+lean*L*.62*t**1.5; y = .36+L*(t-.42*lean*t*t); c = np.array([math.cos(a)*rr, y, math.sin(a)*rr]); s = np.array([-math.sin(a), 0, math.cos(a)])*w*math.sin(math.pi*min(1, t*.93+.05))**.8
            n = len(v); v += [c-s, c-[0, .010*math.sin(math.pi*t), 0], c+s]
            if i: f += [q for j in (0, 1) for q in ((n-3+j, n-2+j, n+1+j), (n-3+j, n+1+j, n+j))]
    return np.array(v), np.array(f)
finish('plant', plant(), 60); finish('pot', lathe([(.001, 0), (.115, 0), (.125, .01), (.155, .36), (.158, .375), (.148, .375), (.140, .33), (.001, .33)]))
bow = [(0, .02, 0)]+[(.42-.42*math.cos(math.pi*i/28), 1.45+.42*math.sin(math.pi*i/28), 0) for i in range(29)]+[(.84, 1.32, 0)]
finish('lampstem', join(*[rod(a, b, .009, 10) for a, b in zip(bow, bow[1:])], lathe([(.15, 0), (.15, .021), (.146, .025), (.001, .025)], 44)), 60)

# ---------- Gemeinsamer Atlas und gebackener Umgebungsschatten ----------
PAINT = ['shelf80', 'back80', 'shelf40', 'back40', 'side', 'front', 'fhalf', 'door', 'body', 'wall']; HOLES = {'slots': 'plate'}; DARK = ['wallh', 'slots']
bpy.ops.object.select_all(action='DESELECT')
for n in PAINT: OBJ[n].data.uv_layers.new(name='ao'); OBJ[n].select_set(True)
bpy.context.view_layer.objects.active = OBJ[PAINT[0]]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.003, area_weight=0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')
for n, ob in OBJ.items():
    if n in PAINT: continue
    x = (2/SIZE, 2/SIZE) if n not in DARK else (7/SIZE, 2/SIZE); uv = ob.data.uv_layers.new(name='ao')                       # weißer Fleck, schwarzer Fleck
    for l in uv.data: l.uv = x
    if n.startswith('tube'):                                                                                                 # im Rohr ist es dunkel
        for f in ob.data.polygons:
            for i in f.loop_indices:
                c = ob.data.vertices[ob.data.loops[i].vertex_index].co
                if abs(f.normal.x) < .9 and math.hypot(c.y, c.z) < .0092: uv.data[i].uv = (7/SIZE, 2/SIZE)
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 96; scene.cycles.use_denoising = False
scene.world = bpy.data.worlds.new('w'); scene.world.light_settings.distance = .55; scene.render.bake.margin = 8
I, HALF = Matrix.Identity(4), Matrix.Rotation(math.pi, 4, 'Y')                                                              # halbe Drehung um die Tiefenachse
def bake(occluders, targets):
    acc = np.ones((SIZE, SIZE), np.float32); tmp = []
    for o in OBJ.values(): o.hide_render = True
    for n, p, r in occluders+targets:
        o = OBJ[n].copy(); o.data = OBJ[n].data.copy(); scene.collection.objects.link(o); o.hide_render = False; o.matrix_world = Matrix.Translation((p[0], -p[2], p[1])) @ r; tmp.append(o)
    bpy.context.view_layer.update()
    for o in tmp[len(occluders):]:
        img = bpy.data.images.new('ao', SIZE, SIZE, float_buffer=True); img.generated_color = (1, 1, 1, 1); mat = bpy.data.materials.new('m'); mat.use_nodes = True
        node = mat.node_tree.nodes.new('ShaderNodeTexImage'); node.image = img; mat.node_tree.nodes.active = node; o.data.materials.clear(); o.data.materials.append(mat)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; scene.render.bake.use_clear = False; bpy.ops.object.bake(type='AO')
        a = np.empty(SIZE*SIZE*4, np.float32); img.pixels.foreach_get(a); acc = np.minimum(acc, a[::4].reshape(SIZE, SIZE)); bpy.data.images.remove(img)
    for o in tmp: bpy.data.objects.remove(o)
    return acc
ao = np.ones((SIZE, SIZE), np.float32)
frame = lambda w, t: [(n, (s*w/2, 0, 0), I) for s in (-1, 1) for n in ('base', 'seg40')]+[('tube'+t, (0, y, z), I) for y in (0, P) for z in (-D, D)]
for t, w in (('80', W80), ('40', W40)):
    s, b, sides = 'shelf'+t, 'back'+t, [('side', (-w/2, P/2, 0), I), ('side', (w/2, P/2, 0), HALF)]
    ao = np.minimum(ao, bake(frame(w, t)+[(s, (0, P, 0), I), sides[1]], [(s, (0, 0, 0), I), (b, (0, P/2, -D), I)]+(sides[:1] if t == '80' else [])))
    ao = np.minimum(ao, bake(frame(w, t)+[(s, (0, 0, 0), I), (b, (0, P/2, -D), I)]+sides, [(s, (0, P, 0), I)]))
fr = frame(W80, '80')
for h, f, p in (('hfront', 'front', (0, P/2, D)), ('hhalf', 'fhalf', (0, P/2+.093, D)), ('hdoor', 'door', (-.1837, P/2, D))): ao = np.minimum(ao, bake(fr+[(h, p, I)], [(f, p, I)]))
for n in ('body', 'wall'): ao = np.minimum(ao, bake([], [(n, (0, 0, 0), I)]))
k = np.array([1, 4, 6, 4, 1], np.float32)/16                                                                                 # leicht glätten gegen Rauschen
for ax in (0, 1): ao = sum(np.roll(ao, i-2, ax)*k[i] for i in range(5))
ao[:5, :5] = 1; ao[:5, 5:10] = 0
img = bpy.data.images.new('atlas', SIZE, SIZE); img.colorspace_settings.name = 'Non-Color'; px = np.ones((SIZE, SIZE, 4), np.float32); px[..., :3] = np.clip(ao, 0, 1)[..., None]; img.pixels.foreach_set(px.ravel())
img.filepath_raw = OUT+'/ao.png'; img.file_format = 'PNG'; img.save()

# ---------- Ausgabe: parts.bin (kompakt, siehe src/web/parts.js) und die Blender-Datei ----------
for a, b in HOLES.items():
    bpy.ops.object.select_all(action='DESELECT'); OBJ[a].select_set(True); OBJ[b].select_set(True); bpy.context.view_layer.objects.active = OBJ[b]; bpy.ops.object.join(); del OBJ[a]
total = pack(OBJ, OUT+'/parts.bin')
for o in OBJ.values(): o.hide_render = False; o.data.materials.clear()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'simpli-parts.blend'), compress=True)
print('Teile', len(OBJ), 'Dreiecke', total, 'Bytes', os.path.getsize(OUT+'/parts.bin'), 'Schatten min/mittel', ao.min(), ao.mean())
