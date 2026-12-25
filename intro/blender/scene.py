"""SIMPLI CONNECT, Logo-Intro: Szene, Bauteile, Bewegung, Kamera (Blender 5.x, Cycles).
Blender-Achsen: x nach rechts, -y zum Betrachter, z nach oben. Meter."""
import bpy, math, os, sys, random
import numpy as np
from mathutils import Matrix, Vector, Quaternion, Euler
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from words import SIMPLI, CONNECT, place, U
from farben import FARBEN, JE_BUCHSTABE, simpli_farben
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
def materials(wave_center=(0, 0, 0)):
    # Pulverlack: jedes Modul hat seine Farbe (Objekteigenschaft 'farbe'). SIMPLI ist weiß, bis die Welle vom Helden aus hindurchläuft
    m, b, nt = mat('lack', rough=.38, coat=.10); L = nt.links.new; N = nt.nodes.new
    at = N('ShaderNodeAttribute'); at.attribute_type = 'OBJECT'; at.attribute_name = 'word'
    geo = N('ShaderNodeNewGeometry'); vd = N('ShaderNodeVectorMath'); vd.operation = 'DISTANCE'; L(geo.outputs['Position'], vd.inputs[0]); vd.inputs[1].default_value = wave_center
    r = N('ShaderNodeValue'); r.name = 'welle'; r.outputs[0].default_value = -1; WAVE['node'] = r; WAVE['tree'] = nt
    d = math_node(nt, 'SUBTRACT', r.outputs[0], vd.outputs['Value'])                       # >0: Welle ist durch
    past = math_node(nt, 'MULTIPLY_ADD', d, 14, .5, True)
    simpli = math_node(nt, 'COMPARE', at.outputs['Fac'], 0, .1)
    f = math_node(nt, 'ADD', math_node(nt, 'MULTIPLY', simpli, past), math_node(nt, 'SUBTRACT', 1, simpli), None, True)
    fa = N('ShaderNodeAttribute'); fa.attribute_type = 'OBJECT'; fa.attribute_name = 'farbe'
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(f, mx.inputs['Factor']); mx.inputs['A'].default_value = lin(FARBEN['weiss']); L(fa.outputs['Color'], mx.inputs['B']); L(mx.outputs['Result'], b.inputs['Base Color'])
    g = math_node(nt, 'POWER', math_node(nt, 'SUBTRACT', 1, math_node(nt, 'MULTIPLY', math_node(nt, 'ABSOLUTE', d), 3.2, None, True)), 3)
    em = math_node(nt, 'MULTIPLY', math_node(nt, 'MULTIPLY', g, simpli), 5.); L(em, b.inputs['Emission Strength'])
    gl = N('ShaderNodeMix'); gl.data_type = 'RGBA'; gl.inputs['Factor'].default_value = .5; gl.inputs['A'].default_value = lin('#ffcf3a'); L(fa.outputs['Color'], gl.inputs['B']); L(gl.outputs['Result'], b.inputs['Emission Color'])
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
    combo('screw', [('head', I4)]); combo('tube40x', [('tube40', I4)])
    combo('screwlong', [('head', I4), ('thread', I4)])
    combo('leiter20', [('seg20', T(0, 0, -LOW/2)), ('cap', T(0, 0, LOW/2))]+[('plug', T(0, s*D, LOW/2)) for s in (-1, 1)])      # Aufsatz SIM001B, ein Teil
    combo('base', [('base', I4)]+[('foot', T(0, s*D)) for s in (-1, 1)])
    combo('side', [('side', I4)]); combo('wall', [('wall', I4), ('wallh', I4)])
    combo('flap', [('front', Sc(1.012, 1, 1)), ('hfront', I4), ('strip', T(-.342)), ('strip', T(.342) @ QZ), ('bracket', T(-(.375-.0235), .025, -.135)), ('bracket', T(.375-.0235, .025, -.135) @ QZ)])
    combo('door', [('door', I4), ('hdoor', I4), ('strip', T(-.1575))])
    combo('lever', [('plate', I4)])
    turm_kit()
FLAP_A, FLAP_FWD, FLAP_UP, FLAP_P = 1.536, .058, .0135, .181
def flap_pose(v):
    a = v*FLAP_A; c, s = math.cos(a), math.sin(a); dy, dz = FLAP_P, .004
    y = FLAP_UP*(1-c)-FLAP_P+c*dy-s*dz; z = D+FLAP_FWD*s-.004+s*dy+c*dz
    return T(0, -(z-D), y) @ Rx(a)
def door_pose(v, right=False):
    s = 1. if right else -1.; piv = Vector((s*.1822, -.009, 0)); return Matrix.Translation(piv) @ Rz(s*v*1.52) @ Matrix.Translation(-piv)

# ---------- Fronten, Auszüge und Hebel für den Funktionsturm, Maße wie im Baukern der Website ----------
def turm_kit():
    w = 1.012; st = [('strip', T(-.342)), ('strip', T(.342) @ QZ)]; sl = lambda z: [('slideI', T(-.379, D, z)), ('slideI', T(.379, D, z) @ QZ)]
    combo('lade', [('front', Sc(w, 1, 1)), ('hfront', I4), ('body', T(0, .1887, -.0991) @ Sc(w, 1, 1))]+st+sl(-.1474))
    combo('ladeh', [('fhalf', Sc(w, 1, 1)), ('hhalf', I4), ('body', T(0, .1887, -.0078) @ Sc(w, 1, 1))]+[(n, m @ Sc(1, 1, .485)) for n, m in st]+sl(-.05715))
    combo('tuer', [('door', I4), ('hdoor', I4), ('strip', T(-.1575))]); combo('tuers', [('door', I4), ('hdoor', I4), ('strip', T(-.1575)), ('lock', I4)])
    for n in ('slideO', 'slideC', 'hinge', 'plate', 'bar', 'joint'): combo('t_'+n, [(n, I4)])
W3 = lambda x, y, z: Vector((x, -z, y))               # Achsen des Baukerns (y nach oben, z nach vorn) in Blender-Achsen
def flap_point(v, y, z):
    a = v*FLAP_A; c, s = math.cos(a), math.sin(a); dy, dz = y+FLAP_P, z+.004; return FLAP_UP*(1-c)-FLAP_P+c*dy-s*dz, D+FLAP_FWD*s-.004+s*dy+c*dz
def elbow(a, c, l1, l2):
    """Gelenk zweier Stäbe, wie im Baukern: knickt nach unten"""
    dy, dz = c[0]-a[0], c[1]-a[1]; d = max(1e-6, math.hypot(dy, dz)); k = clamp((l1*l1-l2*l2+d*d)/(2*d), -l1, l1); h = math.sqrt(max(0, l1*l1-k*k)); return a[0]+dy/d*k+ELB*(-dz/d)*h, a[1]+dz/d*k+ELB*(dy/d)*h
ELB = -1
def hebel(over, right):
    """[(Netz, Lage(v))] der Klappenbeschläge an einer Wand, ab Fachmitte an der Naht"""
    m, sx, out = (-1. if over else 1.), (-1. if right else 1.), [('t_plate', lambda v: Sc(-1. if right else 1., 1, -1. if over else 1.))]
    def stab(x, a, b):
        L = math.hypot(b[0]-a[0], b[1]-a[1]); return Matrix.Translation(W3(sx*x, a[0]*m, a[1])) @ Rx(math.atan2(b[1]-a[1], (b[0]-a[0])*m)) @ Sc(1, 1, L)
    for x, ay, az, cy, l in ((.0190, -.150, .128, -.147, .080), (.0218, -.128, .150, -.123, .080)):
        A = (ay, az); Cc = lambda v, cy=cy: flap_point(v, cy, -.030); J = lambda v, A=A, Cc=Cc, l=l: elbow(A, Cc(v), l, .073)
        out += [('t_bar', lambda v, x=x, A=A, J=J: stab(x, A, J(v))), ('t_bar', lambda v, x=x, J=J, Cc=Cc: stab(x+.0027, J(v), Cc(v)))]
        out += [('t_joint', lambda v, x=x+k*.001, q=q: Matrix.Translation(W3(sx*x, q(v)[0]*m, q(v)[1]))) for k, q in enumerate((lambda v, A=A: A, J, Cc))]
    if over:                                              # Gasfeder drückt die Klappe nach oben
        A = (.165, .160); B = lambda v: flap_point(v, -.090, -.012)
        def rohr(v, lo):
            b = B(v); L = math.hypot(b[0]-A[0], b[1]-A[1]); u = ((b[0]-A[0])/L, (b[1]-A[1])/L); q = .10 if lo else L-(L-.19)/2; r = .65 if lo else .32
            return Matrix.Translation(W3(sx*.030, (A[0]+u[0]*q)*m, A[1]+u[1]*q)) @ Rx(math.atan2(u[1], u[0]*m)) @ Ry(PI/2) @ Sc(.564 if lo else max(.02, L-.19)/.3544, r, r)
        out += [('tube40x', lambda v: rohr(v, True)), ('tube40x', lambda v: rohr(v, False))]
    return out
AUSZUG, AUSZUG_O, AUSZUG_U = .285, .27, .15
def turm_fach(art, w):
    """Front und Beschläge eines Fachs ab Fachmitte: [(Netz, Lage(v), Art, Nummer der Front)]. art: klappe, klappeoben, doppel, schublade, tueren, tuerl, tuerr, schloss, offen"""
    h = X(w)/2; out = []; add = lambda n, f, kd='innen', k=0: out.append((n, f, kd, k)); zug = lambda y: T(0, -y, 0)
    def wand(kids):
        for s in (-1, 1):
            for n, f, k in kids(s): add(n, lambda v, f=f, s=s: T(s*h) @ f(v), 'innen', k)
    if art in ('klappe', 'klappeoben'):
        o = art == 'klappeoben'; add('flap', lambda v: T(0, -D, 0) @ (QZ if o else I4) @ (flap_pose(v) if v > 1e-4 else I4), 'front'); wand(lambda s: [(n, f, 0) for n, f in hebel(o, s > 0)])
    if art in ('schublade', 'doppel'):
        rows = [(-.1474, AUSZUG, 0)] if art == 'schublade' else [(-.1474, AUSZUG_U, 0), (.0361, AUSZUG_O, 1)]
        if art == 'schublade': add('lade', lambda v: T(0, -D-v*AUSZUG, 0), 'front')
        else:
            for k, (y, zz) in enumerate(((-.09025, AUSZUG_U), (.09325, AUSZUG_O))): add('ladeh', lambda v, y=y, zz=zz: T(0, -D-v*zz, y), 'front', k)
        wand(lambda s: [q for y, zz, k in rows for q in (('t_slideO', lambda v, y=y: T(0, 0, y) @ (QZ if s > 0 else I4), k), ('t_slideC', lambda v, y=y, zz=zz: T(0, -v*zz/2, y) @ (QZ if s > 0 else I4), k))])
    if art in ('tueren', 'tuerl', 'tuerr', 'schloss'):
        q = .1863 if w == 2 else 0; br = Sc(1.012, 1, 1) if w == 2 else I4       # im 80er so breit wie die anderen Fronten, 3 mm Fuge in der Mitte
        for s in ((-1, 1) if art == 'tueren' else (1,) if art == 'tuerr' else (-1,)):
            add('tuers' if art == 'schloss' else 'tuer', lambda v, s=s: T(s*q, -D, 0) @ door_pose(v, s > 0) @ (QZ if s > 0 else I4) @ br, 'front', int(s > 0))
            for y in (-1, 1): add('t_hinge', lambda v, s=s, y=y: T(s*h, -.166, y*.155) @ (QZ if s > 0 else I4))
    return out

def leiter(n, unten, kappe):
    """Eine Leiter ist ein fertiges Teil: n Fächer hoch (40 bis 200 cm), Ursprung in der Mitte. unten = 'fuss', 'stopfen' oder None"""
    h = n*P/2; it = [('seg40', T(0, 0, k*P-h)) for k in range(n)]
    if unten: it += [('base', T(0, 0, -h))]+[('foot', T(0, s*D, -h)) if unten == 'fuss' else ('plug', T(0, s*D, -h-.012) @ Rx(PI)) for s in (-1, 1)]
    if kappe: it += [('cap', T(0, 0, h))]+[('plug', T(0, s*D, h)) for s in (-1, 1)]
    name = 'leiter%d_%s%s' % (n*40, unten or 'offen', '_kappe' if kappe else ''); combo(name, it); return name
class Part:
    __slots__ = ('mesh', 'm', 'kind', 'cell', 'front', 'letter', 'ob', 'seed', 'pivot')
    def __init__(s, mesh, m, kind, cell=None, front=None): s.mesh, s.m, s.kind, s.cell, s.front, s.ob, s.pivot = mesh, m, kind, cell, front, None, None; s.seed = rnd.random()
def layout(cells, feet=True, open_top=None, stack=None, split=False, turm=None):
    """Fächer nach Bauteilen, Regeln wie im Baukern der Website. cells = [(Reihe, a, b)], Einheiten"""
    out = []; S = set(cells); byrow = {}
    for r, a, b in cells: byrow.setdefault(r, []).append((a, b))
    L = {}                                                                                   # Leitern: Naht -> Reihen
    for r, a, b in cells: L.setdefault(a, set()).add(r); L.setdefault(b, set()).add(r)
    for x, rows in L.items():
        for r in sorted(rows):
            if r-1 in rows: continue
            n = 1
            while r+n in rows: n += 1
            m = T(X(x), 0, Y0+(r+n/2)*P); low = 'fuss' if r == 0 and feet else 'stopfen'; top = r+n not in (open_top, stack)          # stack: darauf kommt ein Aufsatz, also ohne Kappen
            out.append(Part(leiter(n, None if split else low, top), m, 'ladder', (r, x)))
            if split: q = Part('base', T(X(x), 0, Y0+r*P), 'ladder', (r, x)); q.pivot = m; out.append(q)                  # Held: Füße verschwinden beim Einrasten, fliegen aber fest an der Leiter mit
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
        if turm:                                                                               # Funktionsturm: Fronten und Beschläge kommen aus turm_fach
            for s in (a, b): out.append(Part('wall', T(X(s), 0, zm) @ (QZ if s == b else I4), 'wall', (r, a, b)))
        elif w == 2:                                                                           # 80er: Klappe, beidseitig Funktionswand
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
def make(p, parent, word, farbe='weiss'):
    o = bpy.data.objects.new(p.mesh, MESH[p.mesh]); C.scene.collection.objects.link(o); o.rotation_mode = 'QUATERNION'; o.parent = parent; o.matrix_local = p.m; o['word'] = float(word); o['farbe'] = lin(FARBEN[farbe])[:3]; p.ob = o; return o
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
