"""Baut alle SIMPLI-Bauteile in Blender und backt den Umgebungsschatten.

Aufruf:  python src/blender/build_parts.py src/assets
Koordinaten im Skript: x = Breite, y = Höhe, z = Tiefe (vorne +z), Meter.
"""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix

OUT = os.path.abspath(sys.argv[-1]); os.makedirs(OUT, exist_ok=True)
W80, W40, H, H20, PZ, R = .77, .40, .40, .20, .185, .0095   # Rastermaße
GAP = .011
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
B = lambda v: Vector((v[0], -v[2], v[1]))                    # Web-Achsen nach Blender

def finish(name, bm, smooth=True):
    me = bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = smooth
    return ob

def panel(name, w, h, t, axis, r=.016, recess=.007, bevel=.0014):
    """Gekantetes Blech: runde Ecken, weiche Kante, Rückseite als Wanne. axis = Richtung der Sichtseite."""
    bm = bmesh.new(); pts = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(6):
            a = math.radians(a0 + 18*i); pts.append((cx + r*math.cos(a), cy + r*math.sin(a)))
    def ring(inset, d):
        kx, ky = (w-2*inset)/w, (h-2*inset)/h
        return [bm.verts.new((x*kx, y*ky, d)) for x, y in pts]
    k = bevel*.3
    prof = [(bevel, t/2), (k, t/2-k), (0, t/2-bevel), (0, -t/2+bevel*.6), (bevel*.6, -t/2)]
    if recess: prof += [(.0032, -t/2), (.0040, -t/2+.0006), (.0040, -t/2+recess)]
    rings = [ring(*p) for p in prof]
    n = len(pts)
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i+1) % n], b[(i+1) % n], b[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    # lokale (u, v, n) auf Weltachsen legen
    M = {'+z': ((1,0,0),(0,1,0),(0,0,1)), '+y': ((1,0,0),(0,0,-1),(0,1,0)), '+x': ((0,0,-1),(0,1,0),(1,0,0)), '-x': ((0,0,1),(0,1,0),(-1,0,0))}[axis]
    for v in bm.verts:
        u = v.co.copy(); v.co = B([sum(M[j][i]*u[j] for j in range(3)) for i in range(3)])
    ob = finish(name, bm)
    m = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.keep_sharp = False; m.weight = 90
    apply(ob); return ob

def apply(ob):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    ob.modifiers.clear(); ob.data = me

def rod(bm, a, b, r, seg=14, chamfer=0):
    a, b = Vector(a), Vector(b); d = (b-a).normalized(); up = Vector((0,1,0)) if abs(d.y) < .9 else Vector((1,0,0))
    s = d.cross(up).normalized(); t = d.cross(s); L = (b-a).length
    prof = [(0, r)] if not chamfer else [(0, r-chamfer), (chamfer, r)]
    prof = prof + [(L-p, q) for p, q in reversed(prof)]
    rings = [[bm.verts.new(B(a + d*p + (s*math.cos(2*math.pi*i/seg) + t*math.sin(2*math.pi*i/seg))*q)) for i in range(seg)] for p, q in prof]
    for x, y in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((x[i], x[(i+1) % seg], y[(i+1) % seg], y[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1])

def box(bm, c, s):
    vs = [bm.verts.new(B((c[0]+s[0]*x/2, c[1]+s[1]*y/2, c[2]+s[2]*z/2))) for x in (-1,1) for y in (-1,1) for z in (-1,1)]
    for f in ((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)): bm.faces.new([vs[i] for i in f])

def parts(name, fn, angle=40):
    bm = bmesh.new(); fn(bm); ob = finish(name, bm)
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me)
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < math.radians(angle)
    bm.to_mesh(me); bm.free(); return ob

P = {}                                                          # Name -> Objekt
sd = 2*PZ - 2*GAP                                               # lichte Tiefe
for tag, w in (('80', W80), ('40', W40)):
    P['shelf'+tag] = panel('shelf'+tag, w-2*GAP, sd, .014, '+y', recess=.006)
    P['back'+tag]  = panel('back'+tag, w-2*GAP, H-2*GAP, .012, '+z', recess=.005)
    P['gshelf'+tag] = panel('gshelf'+tag, w-2*GAP, sd, .006, '+y', recess=0, r=.012)
    P['gback'+tag]  = panel('gback'+tag, w-2*GAP, H-2*GAP, .005, '+z', recess=0, r=.012)
    def tube(bm, w=w):
        L = w/2 - R*.6
        rod(bm, (-L,0,0), (L,0,0), R*.92, 16)
        for s in (-1, 1): rod(bm, (s*(L-.013),0,0), (s*(L-.002),0,0), R*1.02, 16, .0015)
    P['tube'+tag] = parts('tube'+tag, tube)
    def clips(bm, w=w):
        for x in (-1, 1):
            for z in (-1, 1): box(bm, (x*(w/2-GAP-.010), 0, z*(sd/2-.010)), (.020, .010, .020))
    P['clips'+tag] = parts('clips'+tag, clips)
P['side']  = panel('side', sd, H-2*GAP, .008, '-x', recess=.003)  # Sichtseite aussen, Wanne innen
P['gside'] = panel('gside', sd, H-2*GAP, .005, '-x', recess=0, r=.012)

def wall(bm):                                                   # Funktionswand mit Umkantung und Schlitzen
    box(bm, (0,0,0), (.0016, H-.030, sd-.006))
    for z in (-1, 1): box(bm, (.004,0,z*(sd/2-.004)), (.008, H-.030, .0016))
    for y in (-.10, 0, .10): box(bm, (.0016,y,-.02), (.0022, .010, sd*.72))
P['wall'] = parts('wall', wall)
def hinge(bm):                                                  # Klappenbeschlag
    box(bm, (.005,-.150,.140), (.008,.050,.030)); box(bm, (.008,-.142,.118), (.006,.014,.060))
    rod(bm, (.002,-.160,.150), (.016,-.160,.150), .008, 14, .001); rod(bm, (.002,-.138,.100), (.014,-.138,.100), .006, 14, .001)
P['hinge'] = parts('hinge', hinge)

def handle(bm, L, y, vertical=False, x=0):
    z, zb = .008+.020, .006
    if vertical:
        rod(bm, (x,-L/2,z), (x,L/2,z), .0052, 14, .0012)
        for s in (-1,1): rod(bm, (x,s*L*.42,zb), (x,s*L*.42,z), .0036, 10)
    else:
        rod(bm, (-L/2,y,z), (L/2,y,z), .0052, 14, .0012)
        for s in (-1,1): rod(bm, (s*L*.42,y,zb), (s*L*.42,y,z), .0036, 10)
fw, fh = W80-2*GAP-.003, H-2*GAP-.003
P['front']  = panel('front', fw, fh, .016, '+z', recess=.012, r=.014)
P['fhalf']  = panel('fhalf', fw, H/2-GAP-.0045, .016, '+z', recess=.012, r=.012)
P['door']   = panel('door', .3715, fh, .016, '+z', recess=.012, r=.014)
P['hfront'] = parts('hfront', lambda bm: handle(bm, .56, fh/2-.034))
P['hhalf']  = parts('hhalf', lambda bm: handle(bm, .56, (H/2-GAP-.0045)/2-.030))
P['hdoor']  = parts('hdoor', lambda bm: handle(bm, .26, 0, True, .3715/2-.034))

def tray(h):                                                    # Schubladenkorpus, Front bei z=0
    def f(bm):
        d, w, t, y0 = .335, W80-.070, .0022, -h/2+.012
        yh = h-.040
        box(bm, (0,y0,-d/2-.008), (w,t,d)); box(bm, (0,y0+yh/2,-d-.008), (w,yh,t))
        for s in (-1,1):
            box(bm, (s*w/2,y0+yh/2,-d/2-.008), (t,yh,d)); box(bm, (s*(w/2+.004),y0+yh+.001,-d/2-.008), (.012,t,d))
            box(bm, (s*(w/2+.008),y0+.030,-d/2-.008), (.010,.028,d))
    return f
P['body']  = parts('body', tray(fh)); P['bhalf'] = parts('bhalf', tray(H/2-GAP-.0045))
P['damper'] = parts('damper', lambda bm: (rod(bm, (0,0,0), (0,.62,0), .0065, 12, .001), rod(bm, (0,.55,0), (0,1,0), .0032, 10)))

def seg(h):
    def f(bm):
        for z in (-PZ, PZ): rod(bm, (0,0,z), (0,h,z), R, 18)
        rod(bm, (0,h,-PZ+R*.6), (0,h,PZ-R*.6), R*.92, 14)
    return f
P['seg40'] = parts('seg40', seg(H)); P['seg20'] = parts('seg20', seg(H20))
def base(bm):
    for z in (-PZ, PZ): rod(bm, (0,-.030,z), (0,0,z), R, 18, .0012)
    rod(bm, (0,0,-PZ+R*.6), (0,0,PZ-R*.6), R*.92, 14)
P['base'] = parts('base', base)
P['foot'] = parts('foot', lambda bm: [(rod(bm, (0,-.045,z), (0,-.030,z), .0085, 16, .0015)) for z in (-PZ, PZ)])
def cap(bm):
    for z in (-PZ, PZ): rod(bm, (0,0,z), (0,.016,z), R, 18, .0028)
P['cap'] = parts('cap', cap)

# ---------- Raum-Requisiten ----------
def plant(bm):
    import random; rnd = random.Random(7)
    for k in range(26):
        a, lean, L = k*2.399, .25+.75*rnd.random(), .55+.5*rnd.random(); w = .035+.03*rnd.random(); prev = None
        for i in range(9):
            t = i/8; rr = .02 + lean*L*.62*t**1.5; y = .36 + L*(t - .42*lean*t*t)
            c = Vector((math.cos(a)*rr, y, math.sin(a)*rr)); s = Vector((-math.sin(a),0,math.cos(a)))*w*math.sin(math.pi*min(1,t*.93+.05))**.8
            cur = [bm.verts.new(B(c-s)), bm.verts.new(B(c+Vector((0,-.010*math.sin(math.pi*t),0)))), bm.verts.new(B(c+s))]
            if prev: [bm.faces.new((prev[j],prev[j+1],cur[j+1],cur[j])) for j in (0,1)]
            prev = cur
def leaf_finish():
    bm = bmesh.new(); plant(bm); return finish('plant', bm)
P['plant'] = leaf_finish()
def lathe(prof, seg=40):
    def f(bm):
        rs = [[bm.verts.new(B((q*math.cos(2*math.pi*i/seg), y, q*math.sin(2*math.pi*i/seg)))) for i in range(seg)] for q, y in prof]
        for a, b in zip(rs, rs[1:]):
            for i in range(seg): bm.faces.new((a[i],a[(i+1)%seg],b[(i+1)%seg],b[i]))
    return f
P['pot'] = parts('pot', lathe([(.001,0),(.115,0),(.125,.01),(.155,.36),(.158,.375),(.148,.375),(.140,.33),(.001,.33)]))
P['lampshade'] = parts('lampshade', lathe([(.02,.20),(.06,.198),(.13,.16),(.19,.08),(.21,0),(.206,0),(.186,.078),(.127,.156),(.02,.19)], 56))
def stem(bm):
    pts = [Vector((0,.02,0))]
    for i in range(33):
        a = math.pi*i/32; pts.append(Vector((.42-.42*math.cos(a), 1.45+.42*math.sin(a)*1.0, 0)))
    pts.append(Vector((.84,1.32,0)))
    for a, b in zip(pts, pts[1:]): rod(bm, a, b, .009, 12)
    rod(bm, (0,0,0), (0,.025,0), .15, 48, .004)
P['lampstem'] = parts('lampstem', stem, 60)

# ---------- Gemeinsamer UV-Atlas + Schatten ----------
PAINT = ['shelf80','back80','shelf40','back40','side','front','fhalf','door','body','bhalf','wall']
bpy.ops.object.select_all(action='DESELECT')
for n in PAINT:
    P[n].data.uv_layers.new(name='ao'); P[n].select_set(True)
bpy.context.view_layer.objects.active = P[PAINT[0]]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.004, area_weight=0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')
for n, ob in P.items():
    if n not in PAINT:
        uv = ob.data.uv_layers.new(name='ao')
        for l in uv.data: l.uv = (.0005, .0005)

SIZE = 1024
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 96; scene.cycles.use_denoising = False
scene.world = bpy.data.worlds.new('w'); scene.world.light_settings.distance = .55
scene.render.bake.margin = 6; scene.render.bake.use_clear = True
RZ = lambda a: Matrix.Rotation(a, 4, 'Y')                        # Drehung um die Tiefenachse
def bake(occluders, targets):
    """occluders/targets: (Name, Position, Matrix). Rückgabe: Bild als Graustufen, 1 wo nichts gebacken wurde."""
    acc = np.ones((SIZE, SIZE), np.float32)
    for o in P.values(): o.hide_render = True
    tmp = []
    for n, pos, rot in occluders + targets:
        o = P[n].copy(); o.data = P[n].data.copy(); scene.collection.objects.link(o); o.hide_render = False
        o.matrix_world = Matrix.Translation(B(pos)) @ rot; tmp.append(o)
    bpy.context.view_layer.update()
    for o in tmp[len(occluders):]:
        img = bpy.data.images.new('ao', SIZE, SIZE, float_buffer=True); img.generated_color = (1,1,1,1)
        mat = bpy.data.materials.new('m'); mat.use_nodes = True
        node = mat.node_tree.nodes.new('ShaderNodeTexImage'); node.image = img; mat.node_tree.nodes.active = node
        o.data.materials.clear(); o.data.materials.append(mat)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        scene.render.bake.use_clear = False
        bpy.ops.object.bake(type='AO')
        a = np.empty(SIZE*SIZE*4, np.float32); img.pixels.foreach_get(a); acc = np.minimum(acc, a[::4].reshape(SIZE, SIZE))
        bpy.data.images.remove(img)
    for o in tmp: bpy.data.objects.remove(o)
    return acc
I = Matrix.Identity(4); ao = np.ones((SIZE, SIZE), np.float32)
def frame(w, tag):
    f = [('base',(s*w/2,0,0),I) for s in (-1,1)] + [('seg40',(s*w/2,0,0),I) for s in (-1,1)]
    return f + [('tube'+tag,(0,y,z),I) for y in (0,H) for z in (-PZ,PZ)]
for tag, w in (('80', W80), ('40', W40)):
    s, b = 'shelf'+tag, 'back'+tag
    sides = [('side',(-w/2+.005,H/2,0),I), ('side',(w/2-.005,H/2,0),RZ(math.pi))]
    ao = np.minimum(ao, bake(frame(w,tag)+[(s,(0,H,0),I),sides[1]], [(s,(0,0,0),I),(b,(0,H/2,-PZ),I)] + (sides[:1] if tag=='80' else [])))
    ao = np.minimum(ao, bake(frame(w,tag)+[(s,(0,0,0),I),(b,(0,H/2,-PZ),I)]+sides, [(s,(0,H,0),I)]))
fr = frame(W80,'80')
ao = np.minimum(ao, bake(fr+[('hfront',(0,H/2,PZ),I)], [('front',(0,H/2,PZ),I)]))
ao = np.minimum(ao, bake(fr+[('hhalf',(0,.3,PZ),I)], [('fhalf',(0,.3,PZ),I)]))
ao = np.minimum(ao, bake(fr+[('hdoor',(-.19,H/2,PZ),I)], [('door',(-.19,H/2,PZ),I)]))
for n in ('body','bhalf','wall'): ao = np.minimum(ao, bake([], [(n,(0,0,0),I)]))
ao[:4,:4] = 1
# leichtes Glätten gegen Rauschen
k = np.array([1,4,6,4,1], np.float32)/16
for ax in (0,1): ao = sum(np.roll(ao, i-2, ax)*k[i] for i in range(5))
img = bpy.data.images.new('atlas', SIZE, SIZE); img.colorspace_settings.name = 'Non-Color'
px = np.ones((SIZE,SIZE,4), np.float32); px[...,:3] = np.clip(ao,0,1)[...,None]; img.pixels.foreach_set(px.ravel())
img.filepath_raw = OUT+'/ao.png'; img.file_format = 'PNG'; img.save()

for o in P.values(): o.hide_render = False; o.data.materials.clear()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT+'/parts.glb', export_format='GLB', export_materials='NONE', export_yup=True, export_apply=False, export_animations=False)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'simpli-parts.blend'), compress=True)
print('Teile:', len(P), 'Dreiecke:', sum(len(p.vertices)-2 for o in P.values() for p in o.data.polygons), 'AO min/mean', ao.min(), ao.mean())
