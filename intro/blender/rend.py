"""python rend.py intro.blend Quer|Hoch Breite Höhe Samples Ziel Bilder(a-b:s oder a,b,c) [blur]"""
import bpy, sys, time, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
a = sys.argv[1:]; bpy.ops.wm.open_mainfile(filepath=a[0]); s = bpy.context.scene; s.camera = bpy.data.objects[a[1]]; r = s.render; r.resolution_x, r.resolution_y, r.resolution_percentage = int(a[2]), int(a[3]), 100; s.cycles.samples = int(a[4]); s.cycles.adaptive_threshold = .05; r.use_motion_blur = len(a) < 8 or a[7] == '1'
if '-' in a[6]: x, st = (a[6].split(':')+['1'])[:2]; b, e = x.split('-'); fr = range(int(b), int(e)+1, int(st))
else: fr = [int(x) for x in a[6].split(',')]
os.makedirs(a[5], exist_ok=True); t = time.time()
if len(a) > 8: r.threads_mode = 'FIXED'; r.threads = int(a[8])
for f in fr: s.frame_set(f); r.filepath = f'{a[5]}/{f:04d}.png'; bpy.ops.render.render(write_still=True)
print('fertig', len(fr), 'Bilder', round((time.time()-t)/len(fr), 2), 's je Bild')
