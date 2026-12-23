"""Kleinteile für den Shop: dieselben CAD-Netze wie in import_parts.py, aber fein genug für Nahaufnahmen.

Aufruf:  python -I src/blender/import_details.py <Ordner mit den GLB-Dateien> <Zieldatei detail.bin>
Der Schatten in Löchern und Ecken steckt je Eckpunkt in der Texturkoordinate: Sie wandert auf der
Schattenkarte vom weißen auf den schwarzen Fleck (siehe import_parts.py), eine eigene Karte braucht es nicht.
"""
import os, sys
A = [a for a in sys.argv[1:] if not a.startswith('-')]; SRC, FILE = A[-2], os.path.abspath(A[-1])
sys.argv = ['x', SRC, '', os.path.dirname(FILE)]  # die Werkzeuge kommen aus import_parts.py, bis dort die Teile beginnen
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'import_parts.py'), encoding='utf-8').read().split('# ---------- CAD-Teile holen')[0])
from mathutils.bvhtree import BVHTree

C = {n: (v, f) for n, v, f in load(f'{SRC}/corner/components.glb')}
finish('eckin_k', slim(C['inner'], 1000, flat=2), 34); finish('eckout_k', slim(C['outer'], 1000, flat=2), 34)
finish('winkel_c', center(slim(join(*[(v, f) for _, v, f in load(f'{SRC}/corner/glass-corner.glb')]), 900, flat=2)), 34)
finish('stopfen_c', slim(move(C['cap'], y=-Y0-P), 420, flat=2), 34); finish('hals_c', slim(move(C['post-top'], y=-Y0-P), 651, flat=1), 34)
lk = center(pick(pieces(f'{SRC}/corner/insert-wide-locked.glb'), 200, (-.0367, .3986, .2011))); a, b, c = (lk[0][lk[1][:, i]] for i in range(3))
finish('zylinder_s', lk if np.cross(b-a, c-a)[:, 2].sum() > 0 else (lk[0], lk[1][:, ::-1]), 34)

rng = np.random.default_rng(7); n = 160; u, w = rng.random(n), rng.random(n); RAYS = np.stack([np.sqrt(u)*np.cos(2*math.pi*w), np.sqrt(u)*np.sin(2*math.pi*w), np.sqrt(1-u)], 1)
for ob in OBJ.values():
    me = ob.data; me.calc_loop_triangles(); tree = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(t.vertices) for t in me.loop_triangles]); size = max(ob.dimensions); uv = me.uv_layers.new(name='ao'); seen = {}
    for l, nr in zip(me.loops, me.corner_normals):
        N = Vector(nr.vector); k = (l.vertex_index, *(round(x, 2) for x in N))
        if k not in seen:
            T = N.orthogonal().normalized(); B = N.cross(T); p = me.vertices[l.vertex_index].co+N*size*.004
            hit = [tree.ray_cast(p, T*x+B*y+N*z, size*.9)[3] for x, y, z in RAYS]; seen[k] = 1-sum(1-min(1, d/(size*.9))**.6 for d in hit if d is not None)/n
        uv.data[l.index].uv = ((4.5+1-seen[k])/SIZE, 2/SIZE)
pack(OBJ, FILE)
