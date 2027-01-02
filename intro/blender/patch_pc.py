"""Bringt korrigierte Bewegungen (Held, Punkt, Kameras, Verfolger, breitere Wand) in eine schon gebaute intro.blend.
blender -b intro.blend -P patch_pc.py -- neu.blend      act.py, cam.py, scene.py und words.py liegen im selben Ordner.
Die alte Datei bleibt unverändert."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cam import *
out = sys.argv[sys.argv.index('--')+1]; s = C.scene; NF = s.frame_end; frames = list(range(0, NF+1)); tt = [f/FPS for f in frames]; O = bpy.data.objects; KEEP = 120      # davor bleibt alles, wie es war
def old(idb):
    d = {(f.data_path, f.array_index): f for l in idb.animation_data.action.layers for st in l.strips for b in st.channelbags for f in b.fcurves}; g = lambda p, i, f: d[(p, i)].evaluate(f) if (p, i) in d else (getattr(idb, p)[i])
    return [Matrix.LocRotScale(Vector([g('location', i, f) for i in range(3)]), Quaternion([g('rotation_quaternion', i, f) for i in range(4)]), Vector([g('scale', i, f) for i in range(3)])) for f in range(KEEP)]
def again(o, ms): ms = old(o)+list(ms)[KEEP:]; o.animation_data_clear(); bake(o, ms, frames)
H = [hero(t) for t in tt]; again(O['Held'], [h[0] for h in H])
p = [p for p in layout([(0, -1, 1)]) if p.front]; o = [o for o in O if o.parent == O['Held'] and o.data.name.startswith(p[0].mesh)]; assert len(p) == 1 and len(o) == 1, (p, o)
again(o[0], [p[0].m @ flap_pose(h[1]) if h[1] > 1e-4 else p[0].m for h in H])
for name, r0 in (('dot', 0), ('ring', 1)):
    ms = []
    for t in tt: x = t-DOT; k = 1e-5 if x <= 0 else (1+.9*math.exp(-9*x)*math.sin(x*22))*ss(x, 0, .10); k *= 1+(.10 if r0 else .05)*math.sin(x*7.5); k *= 1-ss(t, T0-.20, T0-.06); k = max(k, 1e-5); ms.append(T(X(29), -D+.02, Y0+4.5*P) @ Sc(k, k, k))
    again(O[name], ms)
v = O['Verfolger']; off = Vector((-1.5, -3.0, 3.4)); q = (Vector((0, 0, .1))-off).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); again(v, [Matrix.Translation(Vector(hero_smooth(t))+off) @ q for t in tt])
for name, tall in (('Quer', False), ('Hoch', True)):
    K = path(tall, frames); c = O[name]; c.animation_data_clear(); bake(c, [Matrix.Translation(a) @ b.to_matrix().to_4x4() for a, b, *_ in K], frames)
    c.data.animation_data_clear(); curves(c.data, {('lens', 0): [k[2] for k in K], ('dof.aperture_fstop', 0): [k[3] for k in K], ('dof.focus_distance', 0): [k[4] for k in K]}, frames)
for n in ('Boden', 'Wand'):
    for w in O[n].data.vertices: w.co.x = math.copysign(135, w.co.x)
for w in O['Wand'].data.vertices: w.co.y = math.copysign(60, w.co.y)      # im Hochformat sah man sonst das Ende der Wand
bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); print('KORREKTUR FERTIG', out, os.path.getsize(out)//1024, 'KB', flush=True)
