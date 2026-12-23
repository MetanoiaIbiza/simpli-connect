"""Schichten des letzten Filmbilds für den Übergang: Schriftzug freigestellt und Studio mit Spiegelung ohne Schriftzug.
Das Studio hat rundum Überstand (OW x OH), die Bildmitte liegt genau auf dem Filmbild.
python layers.py intro_final.blend Quer|Hoch Breite Höhe Samples Ziel [wort,studio]"""
import bpy, sys, os, json, math
from bpy_extras.object_utils import world_to_camera_view as wcv
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
a = sys.argv[1:]; bpy.ops.wm.open_mainfile(filepath=a[0]); s = bpy.context.scene; tall = a[1] == 'Hoch'
if tall:                                                     # gleicher Rand wie im gerenderten Film
    for f in [f for l in bpy.data.objects['Hoch'].data.animation_data.action.layers for st in l.strips for b in st.channelbags for f in b.fcurves if f.data_path == 'lens']:
        for k in f.keyframe_points: x = min(1, max(0, (k.co.x-255)/38)); k.co.y *= 1-.07*x*x*(3-2*x)
        f.update()
r = s.render; cam = s.camera = bpy.data.objects[a[1]]; r.resolution_x, r.resolution_y, r.resolution_percentage = int(a[2]), int(a[3]), 100; s.cycles.samples = int(a[4]); s.cycles.adaptive_threshold = .02; r.use_motion_blur = False
s.frame_set(s.frame_end); out = a[5]; os.makedirs(out, exist_ok=True); n = a[1].lower()
from words import SIMPLI, CONNECT, place; from scene import X, Y0, P, LOW, CAP
def box(x0, x1, z0, z1):
    p = [wcv(s, cam, Vector((x, y, z))) for x in (x0, x1) for y in (-.215, .2) for z in (z0, z1)]; return [round(v, 5) for v in (min(q.x for q in p), 1-max(q.y for q in p), max(q.x for q in p), 1-min(q.y for q in p))]
base = Y0+5*P+LOW+CAP; L = []
for word, z in ((SIMPLI, base), (CONNECT, 0)):
    lets, _ = place(word); L.append([dict(z=c, box=box(X(x0)-.02, X(x0+wd)+.02, z-.01, z+Y0+5*P+(CAP if z else 0)+.012)) for (c, x0, _), (_, wd, _) in zip(lets, word)])
json.dump(dict(wort=L, traeger=box(-.02, X(30)+.02, Y0+5*P, base+.0)), open(f'{out}/{n}.json', 'w'))
# Kamera festhalten, damit Überstand möglich ist
mw, lens, foc = cam.matrix_world.copy(), cam.data.lens, cam.data.dof.focus_distance
for d in (cam, cam.data): d.animation_data_clear()
for c in list(cam.constraints): cam.constraints.remove(c)
cam.parent = None; cam.matrix_world = mw; cam.data.dof.focus_distance = foc
W, H = r.resolution_x, r.resolution_y; OW, OH = (2592, 1620) if not tall else (1620, 2592); k = max(OW, OH)/max(W, H); OW, OH = (OW*max(W, H)//1920, OH*max(W, H)//1920)
env = {'Boden', 'Wand'}; parts = [o for o in bpy.data.objects if o.type == 'MESH' and o.name not in env]
json.dump(dict(json.load(open(f'{out}/{n}.json')), pos=[round(v, 4) for v in mw.translation], blick=[round(v, 5) for v in mw.to_quaternion() @ Vector((0, 0, -1))], oben=[round(v, 5) for v in mw.to_quaternion() @ Vector((0, 1, 0))], tan=round(18/lens, 6), ueber=[OW/W, OH/H], fokus=[foc, cam.data.dof.focus_object and cam.data.dof.focus_object.name]), open(f'{out}/{n}.json', 'w'))
def shot(name, word, room, alpha, over):
    for o in parts: o.visible_camera = word
    for e in env: bpy.data.objects[e].visible_camera = room
    r.resolution_x, r.resolution_y = (OW, OH) if over else (W, H); cam.data.lens = lens*(max(W, H)/max(r.resolution_x, r.resolution_y))
    r.film_transparent = alpha; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if alpha else 'RGB'; r.image_settings.color_depth = '16'; r.filepath = f'{out}/{n}_{name}.png'; bpy.ops.render.render(write_still=True)
todo = a[6].split(',') if len(a) > 6 else ['wort', 'studio']
if 'wort' in todo: shot('wort', True, False, True, False)
if 'studio' in todo: shot('studio', False, True, False, True)
print('Schichten', n)
