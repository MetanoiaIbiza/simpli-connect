# Ausblick aus dem Fenster: Ausschnitte aus freien Panoramafotos (CC0, siehe QUELLEN.md), leicht unscharf wie auf einem Foto des Zimmers.
# Aufruf: python -I ausblick.py <Ordner mit den Panoramen> <Zielordner>   (Blenders Python, liest .hdr)
# Gespeichert ist die Wurzel der Helligkeit, 1 entspricht dem Doppelten der mittleren Helligkeit am Horizont mal Stufe.
import bpy, sys, os, numpy as np
SRC, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True)
AZ, LO, HI = 116, -34, 40 # Blickfeld in Grad
def blur(a, s):
    r = int(s * 3 + 1); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    for ax in (0, 1): p = np.pad(a, [(r, r) if i == ax else (0, 0) for i in range(3)], 'edge'); a = sum(w * np.take(p, np.arange(i, i + a.shape[ax]), ax) for i, w in enumerate(k))
    return a
for name, src, az, gain, soft, sat, day in [('wiese', 'shady_patch', 105, 1, 1.3, .8, 1), ('hof', 'residential_garden', 70, 1, 1.2, .85, 1), ('park', 'killesberg_park', 190, 1, 1.3, .8, 1), ('herbst', 'tiergarten', 60, 1, 1.3, .9, 1), ('baum', 'greenwich_park_02', 300, 1, 1.3, .8, 1), ('stadt', 'hansaplatz', 190, 1, 1.6, .9, 0)]:
    im = bpy.data.images.load(f'{SRC}/{src}/environment_4k.hdr'); W, H = im.size; a = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(H, W, 4)[..., :3]; bpy.data.images.remove(im)
    x0 = int((az - AZ / 2) / 360 * W); a = np.roll(a, -x0, 1)[int((90 + LO) / 180 * H):int((90 + HI) / 180 * H), :int(AZ / 360 * W)]; h, w = a.shape[:2]
    mid = np.median(a[int(h * .40):int(h * .62)].mean(-1)); a = np.minimum(a / max(mid, 1e-6), 60 if not day else 9); a = blur(a, soft * w / 1024) ; L = a.mean(-1, keepdims=True); a = np.maximum(L + (a - L) * sat, 0)
    if day: a = a / (1 + a * .12) * .62
    else: a = a * .30; a = a / (1 + a * .25)
    N, M = 1024, 640; o = bpy.data.images.new(name, w, h, float_buffer=True); b = np.ones((h, w, 4), np.float32); b[..., :3] = a; o.pixels.foreach_set(b.ravel()); o.scale(N, M); b = np.empty(N * M * 4, np.float32); o.pixels.foreach_get(b); b = b.reshape(M, N, 4); b[..., :3] = np.sqrt(np.clip(b[..., :3] / 2, 0, 1)); q = bpy.data.images.new(name + 'q', N, M); q.colorspace_settings.name = 'Non-Color'; q.pixels.foreach_set(b.ravel()); q.filepath_raw = f'{OUT}/ausblick-{name}.png'; q.file_format = 'PNG'; q.save(); print(name, w, h, round(float(mid), 4), 'Mittel', np.round(a.reshape(-1, 3).mean(0), 3), flush=True)
