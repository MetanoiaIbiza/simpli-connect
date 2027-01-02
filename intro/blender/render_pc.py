"""Rendert das Logo-Intro auf der Grafikkarte. Aufruf:
blender -b intro.blend -P render_pc.py -- Quer 1920 1080 [Samples] [von bis]
Fertige Bilder werden uebersprungen, ein Abbruch kostet also nichts."""
import bpy, sys, os, time
a = sys.argv[sys.argv.index('--')+1:]; name, w, h = a[0], int(a[1]), int(a[2]); spp = int(a[3]) if len(a) > 3 else 160
s = bpy.context.scene; r = s.render; b, e = (int(a[4]), int(a[5])) if len(a) > 5 else (0, s.frame_end)
p = bpy.context.preferences.addons['cycles'].preferences; used = None
for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
    try: p.compute_device_type = t; p.get_devices()
    except Exception: continue
    g = [d for d in p.devices if d.type == t]
    if g:
        for d in p.devices: d.use = d.type == t
        used = t, [d.name for d in g]; break
print('GERAET', used, bpy.app.version_string, flush=True)
if not used: raise SystemExit('Keine Grafikkarte gefunden')
s.cycles.device = 'GPU'; s.cycles.samples = spp; s.cycles.adaptive_threshold = .015
try: s.cycles.denoising_use_gpu = True
except Exception: pass
s.camera = bpy.data.objects[name]; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.use_persistent_data = True; r.use_motion_blur = True; r.dither_intensity = 1.0
r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 98
out = os.path.join(os.path.dirname(bpy.data.filepath), 'bilder_'+name.lower()); os.makedirs(out, exist_ok=True); t0 = time.time(); n = 0
for f in range(b, e+1):
    path = os.path.join(out, '%04d.jpg' % f)
    if os.path.exists(path) and os.path.getsize(path) > 20000: continue
    s.frame_set(f); r.filepath = path+'.teil.jpg'; bpy.ops.render.render(write_still=True); os.replace(path+'.teil.jpg', path); n += 1
    print('BILD', name, f, 'von', e, '%.2f s je Bild' % ((time.time()-t0)/n), flush=True)
print('FERTIG', name, len([x for x in os.listdir(out) if x.endswith('.jpg') and 'teil' not in x]), 'Bilder', flush=True)
