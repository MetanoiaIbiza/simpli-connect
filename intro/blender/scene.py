"""SIMPLI CONNECT, Logo-Intro: Szene, Bauteile, Bewegung, Kamera (Blender 5.x, Cycles).
Blender-Achsen: x nach rechts, -y zum Betrachter, z nach oben. Meter."""
import bpy, math, os, sys, random
import numpy as np
from mathutils import Matrix, Vector, Quaternion, Euler
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from words import SIMPLI, CONNECT, place, U
P, D, Y0 = .38, .19, .0473; LOW = .20; CAP = .0185
FPS = 30
C, PI = bpy.context, math.pi
X = lambda u: u*U
I4 = Matrix.Identity(4)
def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def Rz(a): return Matrix.Rotation(a, 4, 'Z')
def Rx(a): return Matrix.Rotation(a, 4, 'X')
def Ry(a): return Matrix.Rotation(a, 4, 'Y')
def Sc(x, y, z): return Matrix.Diagonal((x, y, z, 1))
QZ = Ry(PI)                                       # halbe Drehung um die Tiefenachse
clamp = lambda x, a=0., b=1.: a if x < a else b if x > b else x
def ss(x, a=0., b=1.): x = clamp((x-a)/(b-a)); return x*x*(3-2*x)
def s5(x, a=0., b=1.): x = clamp((x-a)/(b-a)); return x*x*x*(x*(6*x-15)+10)
mix = lambda a, b, t: a+(b-a)*t
def out3(x): x = clamp(x); return 1-(1-x)**3
rnd = random.Random(11)

# ---------- Materialien ----------
def lin(h): return tuple(((c/12.92) if c <= .04045 else ((c+.055)/1.055)**2.4) for c in (int(h[i:i+2], 16)/255 for i in (1, 3, 5)))+(1,)
def mat(name, base=(.8, .8, .8, 1), metal=0, rough=.4, coat=0, spec=.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = base; b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12; b.inputs['Specular IOR Level'].default_value = spec
    return m, b, m.node_tree
def math_node(nt, op, a, b=None, c=None, cl=False):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = cl
    for i, v in enumerate((a, b, c)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: nt.links.new(v, n.inputs[i])
    return n.outputs[0]
MAT = {}; WAVE = {}
def materials(white='#f1f0ea', yellow='#f6c01b', wave_center=(0, 0, 0)):
    # Pulverlack: Farbe je Wort, gelbe Welle läuft vom Helden aus durch SIMPLI
    m, b, nt = mat('lack', rough=.38, coat=.10); L = nt.links.new; N = nt.nodes.new
    at = N('ShaderNodeAttribute'); at.attribute_type = 'OBJECT'; at.attribute_name = 'word'
    geo = N('ShaderNodeNewGeometry'); vd = N('ShaderNodeVectorMath'); vd.operation = 'DISTANCE'; L(geo.outputs['Position'], vd.inputs[0]); vd.inputs[1].default_value = wave_center
    r = N('ShaderNodeValue'); r.name = 'welle'; r.outputs[0].default_value = -1; WAVE['node'] = r; WAVE['tree'] = nt
    d = math_node(nt, 'SUBTRACT', r.outputs[0], vd.outputs['Value'])                       # >0: Welle ist durch
    past = math_node(nt, 'MULTIPLY_ADD', d, 14, .5, True)
    simpli = math_node(nt, 'COMPARE', at.outputs['Fac'], 0, .1); hero = math_node(nt, 'COMPARE', at.outputs['Fac'], 2, .1)
    f = math_node(nt, 'ADD', math_node(nt, 'MULTIPLY', simpli, past), hero, None, True)
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(f, mx.inputs['Factor']); mx.inputs['A'].default_value = lin(white); mx.inputs['B'].default_value = lin(yellow); L(mx.outputs['Result'], b.inputs['Base Color'])
    g = math_node(nt, 'POWER', math_node(nt, 'SUBTRACT', 1, math_node(nt, 'MULTIPLY', math_node(nt, 'ABSOLUTE', d), 3.2, None, True)), 3)
    em = math_node(nt, 'MULTIPLY', math_node(nt, 'MULTIPLY', g, simpli), 5.); L(em, b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = lin('#ffcf3a')
    tc = N('ShaderNodeTexCoord'); no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 900; no.inputs['Detail'].default_value = 2; L(tc.outputs['Object'], no.inputs['Vector'])
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .035; bp.inputs['Distance'].default_value = .0006; L(no.outputs['Fac'], bp.inputs['Height']); L(bp.outputs['Normal'], b.inputs['Normal'])
    MAT['paint'] = m
    m, b, nt = mat('chrom', (.86, .87, .89, 1), 1, .13); L = nt.links.new
    tc = nt.nodes.new('ShaderNodeTexCoord'); no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 60; L(tc.outputs['Object'], no.inputs['Vector'])
    L(math_node(nt, 'MULTIPLY_ADD', no.outputs['Fac'], .09, .07), b.inputs['Roughness']); MAT['chrome'] = m
    MAT['steel'] = mat('stahl', (.52, .54, .57, 1), .85, .38)[0]
    MAT['dark'] = mat('kunststoff', (.012, .012, .013, 1), 0, .45)[0]
    m, b, nt = mat('boden', (.0075, .0082, .0105, 1), 0, .2, spec=.6); L = nt.links.new
    tc = nt.nodes.new('ShaderNodeTexCoord'); no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .8; no.inputs['Detail'].default_value = 2; L(tc.outputs['Object'], no.inputs['Vector'])
    L(math_node(nt, 'MULTIPLY_ADD', no.outputs['Fac'], .05, .115), b.inputs['Roughness']); MAT['floor'] = m
    MAT['wall'] = mat('hintergrund', (.05, .062, .086, 1), 0, .95, spec=0)[0]
    for k, col, s in (('dot', '#ffc21f', 14), ('ring', '#ffc21f', 9), ('spark', '#ffd98a', 40)):
        m, b, nt = mat(k); b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = lin(col); b.inputs['Emission Strength'].default_value = s; MAT[k] = m
KIND = {**{k: 'paint' for k in ('shelf80','back80','shelf40','back40','side','front','fhalf','door')}, **{k: 'chrome' for k in ('tube80','tube40','seg40','seg20','base','cap','plug','conn','cin','cout','head','hfront','hhalf','hdoor','lock','thread')},
        **{k: 'steel' for k in ('body','wall','plate','bar','joint','bracket','hinge','slideO','slideC','slideI','strip')}, 'foot': 'dark', 'wallh': 'dark'}

# ---------- Bauteile ----------
SRC = {}; MESH = {}
def load(path):
    with bpy.data.libraries.load(path) as (a, b): b.objects = [o for o in a.objects if o in KIND]
    for o in b.objects: SRC[o.name] = o.data; o.data.materials.clear(); o.data.materials.append(MAT[KIND[o.name]])
def combo(name, items):
    """Mehrere Teile zu einem Netz verbinden, Materialien bleiben"""
    if name in MESH: return MESH[name]
    obs = []
    for n, m in items:
        o = bpy.data.objects.new('t', SRC[n].copy()); C.scene.collection.objects.link(o); o.matrix_world = m; obs.append(o)
    C.view_layer.update()
    if len(obs) > 1:
        with C.temp_override(active_object=obs[0], selected_editable_objects=obs, object=obs[0], selected_objects=obs): bpy.ops.object.join()
    o = obs[0]; me = o.data; me.transform(items[0][1]) ; me.name = name; bpy.data.objects.remove(o)
    MESH[name] = me; return me
def bevel_mesh(me): return me
RCONN, LCONN = Rz(-PI/2), Rz(PI/2)
def kit():
    """Vormontierte Baugruppen, damit die Szene leicht bleibt"""
    for w, tag in ((.76, '80'), (.38, '40')):
        k = w/(.75 if tag == '80' else .38); h = w/2
        combo('rail'+tag, [('tube'+tag, Sc(k, 1, 1)), ('conn', T(-h) @ LCONN), ('conn', T(h) @ RCONN)])
        combo('shelf'+tag, [('shelf'+tag, Sc(k, 1, 1))]); combo('back'+tag, [('back'+tag, Sc(k, 1, 1))])
    combo('screw', [('head', I4)])
    combo('screwlong', [('head', I4), ('thread', I4)])
    combo('seg40', [('seg40', I4)]); combo('seg20', [('seg20', I4)])
    combo('base', [('base', I4)]+[('foot', T(0, s*D)) for s in (-1, 1)])
    combo('bottom', [('base', I4)]+[('plug', T(0, s*D, -.012) @ Rx(PI)) for s in (-1, 1)])
    combo('cap', [('cap', I4)]+[('plug', T(0, s*D)) for s in (-1, 1)])
    combo('side', [('side', I4)]); combo('wall', [('wall', I4), ('wallh', I4)])
    combo('flap', [('front', Sc(1.012, 1, 1)), ('hfront', I4), ('strip', T(-.342)), ('strip', T(.342) @ QZ), ('bracket', T(-(.375-.0235), .025, -.135)), ('bracket', T(.375-.0235, .025, -.135) @ QZ)])
    combo('door', [('door', I4), ('hdoor', I4), ('strip', T(-.1575))])
    combo('lever', [('plate', I4)])
FLAP_A, FLAP_FWD, FLAP_UP, FLAP_P = 1.536, .058, .0135, .181
def flap_pose(v):
    a = v*FLAP_A; c, s = math.cos(a), math.sin(a); dy, dz = FLAP_P, .004
    y = FLAP_UP*(1-c)-FLAP_P+c*dy-s*dz; z = D+FLAP_FWD*s-.004+s*dy+c*dz
    return T(0, -(z-D), y) @ Rx(a)
def door_pose(v, right=False):
    s = 1. if right else -1.; piv = Vector((s*.1822, -.009, 0)); return Matrix.Translation(piv) @ Rz(s*v*1.52) @ Matrix.Translation(-piv)

class Part:
    __slots__ = ('mesh', 'm', 'kind', 'cell', 'front', 'letter', 'ob', 'seed', 'dirn')
    def __init__(s, mesh, m, kind, cell=None, front=None): s.mesh, s.m, s.kind, s.cell, s.front, s.ob = mesh, m, kind, cell, front, None; s.seed = rnd.random()
def layout(cells, feet=True, open_top=None):
    """Fächer nach Bauteilen, Regeln wie im Baukern der Website. cells = [(Reihe, a, b)], Einheiten"""
    out = []; S = set(cells); byrow = {}
    for r, a, b in cells: byrow.setdefault(r, []).append((a, b))
    L = {}                                                                                   # Leitern: Naht -> Reihen
    for r, a, b in cells: L.setdefault(a, set()).add(r); L.setdefault(b, set()).add(r)
    for x, rows in L.items():
        for r in sorted(rows):
            lv = Y0+r*P
            if r-1 not in rows: out.append(Part('base' if r == 0 and feet else 'bottom', T(X(x), 0, lv), 'ladder', (r, x)))
            out.append(Part('seg40', T(X(x), 0, lv), 'ladder', (r, x)))
            if r+1 not in rows and not (open_top is not None and r+1 == open_top): out.append(Part('cap', T(X(x), 0, lv+P), 'ladder', (r, x)))
    seen = set(); at = lambda r, a=None, b=None: any((a is None or q[0] == a) and (b is None or q[1] == b) for q in byrow.get(r, ()))
    for r, a, b in cells:
        w = b-a; tag = '80' if w == 2 else '40'; x = X((a+b)/2); y = Y0+r*P; zm = y+P/2
        for lv, own in ((r, 0), (r+1, 1)):
            if (lv, a, b) in seen or (open_top is not None and lv == open_top): continue
            seen.add((lv, a, b))
            left = any(q[1] == a for k in (lv, lv-1) for q in byrow.get(k, ())); right = any(q[0] == b for k in (lv, lv-1) for q in byrow.get(k, ()))
            for s in (-1, 1):
                out.append(Part('rail'+tag, T(x, s*D, Y0+lv*P), 'rail', (r, a, b)))
                if not left: out.append(Part('screw', T(X(a), s*D, Y0+lv*P) @ QZ, 'screw', (r, a, b)))
                if not right: out.append(Part('screw', T(X(b), s*D, Y0+lv*P), 'screw', (r, a, b)))
            out.append(Part('shelf'+tag, T(x, 0, Y0+lv*P), 'shelf', (r, a, b)))
        out.append(Part('back'+tag, T(x, D, zm), 'back', (r, a, b)))
        lf, rt = at(r, b=a), at(r, a=b)
        if w == 2:                                                                             # 80er: Klappe, beidseitig Funktionswand
            out.append(Part('wall', T(X(a), 0, zm), 'wall', (r, a, b))); out.append(Part('wall', T(X(b), 0, zm) @ QZ, 'wall', (r, a, b)))
            out.append(Part('flap', T(x, -D, zm), 'front', (r, a, b), 'flap'))
        else:
            out.append(Part('wall', T(X(a), 0, zm), 'wall', (r, a, b))); out.append(Part('door', T(x, -D, zm), 'front', (r, a, b), 'door'))
        if not lf: out.append(Part('side', T(X(a), 0, zm), 'side', (r, a, b)))
        if not rt or w == 1: 
            if not rt or not any(q[0] == b and q[1]-q[0] == 2 for q in byrow[r]): out.append(Part('side', T(X(b), 0, zm) @ (I4 if rt else QZ), 'side', (r, a, b)))
    return out

# ---------- Objekte und Schlüsselbilder ----------
def empty(name, parent=None, m=I4):
    o = bpy.data.objects.new(name, None); C.scene.collection.objects.link(o); o.rotation_mode = 'QUATERNION'
    if parent: o.parent = parent
    o.matrix_local = m; return o
def make(p, parent, word):
    o = bpy.data.objects.new(p.mesh, MESH[p.mesh]); C.scene.collection.objects.link(o); o.rotation_mode = 'QUATERNION'; o.parent = parent; o.matrix_local = p.m; o['word'] = float(word); p.ob = o; return o
def curves(idb, chans, frames):
    """chans = {(Pfad, Index): Werte}; lineare Schlüssel, unveränderte Bilder fallen weg"""
    if idb.animation_data is None: idb.animation_data_create()
    act = idb.animation_data.action
    if act is None: act = bpy.data.actions.new(idb.name); idb.animation_data.action = act
    fr = np.asarray(frames, float)
    for (path, i), v in chans.items():
        v = np.asarray(v, float); keep = np.ones(len(v), bool)
        if len(v) > 2: a = np.abs(np.diff(v)) < 1e-7; keep[1:-1] = ~(a[:-1] & a[1:])
        x, y = fr[keep], v[keep]
        if len(y) == 2 and abs(y[0]-y[1]) < 1e-7: x, y = x[:1], y[:1]
        fc = act.fcurve_ensure_for_datablock(idb, path, index=i); k = fc.keyframe_points; k.add(len(x)); co = np.empty(len(x)*2); co[::2] = x; co[1::2] = y
        k.foreach_set('co', co); k.foreach_set('interpolation', np.full(len(x), 1, np.int32)); fc.extrapolation = 'CONSTANT'; fc.update()
def bake(o, mats, frames):
    loc, rot, sca = [], [], []; pq = None
    for m in mats:
        l, q, s = m.decompose()
        if pq is not None and pq.dot(q) < 0: q = -q
        pq = q; loc.append(l); rot.append(q); sca.append(s)
    loc, rot, sca = np.array(loc), np.array(rot), np.array(sca)
    curves(o, {**{('location', i): loc[:, i] for i in range(3)}, **{('rotation_quaternion', i): rot[:, i] for i in range(4)}, **{('scale', i): sca[:, i] for i in range(3)}}, frames)
