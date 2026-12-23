# Farben und Relief der Möbel, Pflanzen und Vasen: aus den freien Scans, auf die Farbwelt der Zimmer abgestimmt.
# Aufruf: python -I stoffe.py <Ordner der entpackten Scans> <Zielordner> [Namen ...]
# name.webp: Farbe als Wurzel gespeichert. name-n.webp: Neigung x, y und Rauheit.
import sys, os, numpy as np, cv2
from scipy import ndimage as nd
FIT, OUT = sys.argv[1:3]; ONLY = sys.argv[3:]; os.makedirs(OUT, exist_ok=True); LUM = np.array([.2126, .7152, .0722], np.float32)
lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4).astype(np.float32)
raw = lambda id, i: cv2.imread(f'{FIT}/{id}/t{i}.png', cv2.IMREAD_COLOR)[..., ::-1].astype(np.float32) / 255
hexc = lambda h: lin(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255)
def tone(a, c, g=1., s=.6, mask=None):
    L = np.maximum(a @ LUM, 1e-4); w = np.ones_like(L) if mask is None else mask; m = np.exp((np.log(L) * w).sum() / w.sum()); q = a / L[..., None]; q = q / ((q * w[..., None]).reshape(-1, 3).sum(0) / w.sum()); return hexc(c) * (np.clip(L / m, .03, 5) ** g)[..., None] * q ** s
def put(name, a, size, q):
    b = np.clip(cv2.resize(a.astype(np.float32), (size, size), interpolation=cv2.INTER_AREA) * 255 + .5, 0, 255).astype(np.uint8); p = f'{OUT}/{name}.webp'; cv2.imwrite(p, b[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, q]); print(f'{name:22s} {size} {os.path.getsize(p) / 1024:5.0f} KB', flush=True)
def colour(name, a, size, q=80): put(name, np.sqrt(np.clip(a, 0, 1)), size, q)
def relief(name, id, i, size, k=1., q=86, r=(0., 1.)):
    n = raw(id, i); o = raw(id, i + 2)[..., 1]; xy = np.clip((n[..., :2] * 2 - 1) * k, -1, 1); put(name + '-n', np.dstack([xy * .5 + .5, np.clip(r[0] + o * r[1], 0, 1)]), size, q)
smooth = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def armlehn():
    w = lin(raw('chair.arm-modern', 1)); relief('sessel-holz', 'chair.arm-modern', 0, 512)
    for n, c, g, s in (('nordic', '#c4a57c', .8, .5), ('bauhaus', '#1b1a1a', .45, .2), ('mid', '#6b472f', 1., .7), ('mono', '#26221f', .5, .2)): colour(f'sessel-holz-{n}', tone(w, c, g, s), 512, 82)
    relief('sessel-polster', 'chair.arm-modern', 3, 1024, 1., 84); colour('sessel-leder', tone(lin(raw('chair.arm-modern', 4)), '#8a4d27', .62, .3), 1024, 80)
def klassisch():
    a = lin(raw('chair.arm-classic', 1)); L = nd.gaussian_filter(a @ LUM, 1.0); m = smooth(L, .10, .22); f, h = tone(a, '#24423a', .55, .1, m + 1e-3), tone(a, '#1d1714', .8, .5, 1 - m + 1e-3); colour('sessel-klassik', f * m[..., None] + h * (1 - m[..., None]), 1024, 80); n = raw('chair.arm-classic', 0); o = raw('chair.arm-classic', 2)[..., 1]; put('sessel-klassik-n', np.dstack([n[..., :2], np.clip(o * (.35 + .65 * m), 0, 1)]), 1024, 84)
def tische():
    a = lin(raw('table.side-low', 1)); relief('tisch-holz', 'table.side-low', 0, 512)
    for n, c in (('nordic', '#c9ab84'), ('mid', '#6e4a32')): colour(f'tisch-holz-{n}', tone(a, c, 1.1, .6), 1024, 80)
    relief('tisch-hoch', 'table.side-tall', 0, 512); colour('tisch-hoch', tone(lin(raw('table.side-tall', 1)), '#2f1f18', .9, .7), 512, 84)
    a = lin(raw('table.coffee-rect', 1)); sat = (a.max(-1) - a.min(-1)) / np.maximum(a.max(-1), 1e-3); m = smooth(nd.gaussian_filter(sat, 1), .32, .5); colour('tisch-beton', tone(a, '#2a2624', .6, .2, m + 1e-3) * m[..., None] + tone(a, '#8f8c87', 1.1, .3, 1 - m + 1e-3) * (1 - m[..., None]), 1024, 80); relief('tisch-beton', 'table.coffee-rect', 0, 512)
def pflanzen():
    for id, n, w in (('plant.floor-tall', 'hoch', 0), ('plant.floor-02', 'breit', 0)):
        N = [raw(id, i) for i in range(6)]; green = [float((lin(N[i])[..., 1] - lin(N[i])[..., 0]).mean()) for i in (1, 4)]; L = 1 if green[0] > green[1] else 4; T = 5 - L; print(n, 'Laub', L, 'Topf', T)
        a = lin(N[L]); g = (a @ LUM)[..., None]; colour(f'laub-{n}', np.clip(g + (a - g) * .92, 0, 1) * 1.04, 1024, 82); relief(f'laub-{n}', id, L - 1, 512); relief(f'topf-{n}', id, T - 1, 512); a = lin(N[T]); hue = a[..., 0] / np.maximum(a @ LUM, 1e-3); clay = smooth(nd.gaussian_filter(hue, 1.5), 1.45, 1.75)
        for v, c, k in (('ton', None, 0), *((('weiss', '#d9d2c6', .55), ('dunkel', '#2b2725', .5), ('sand', '#c2ab90', .6), ('beton', '#6f6c68', .7)) if n == 'hoch' else (('blau', '#264a8c', .45),))): colour(f'topf-{n}-{v}', a if c is None else tone(a, c, k, .15, clay + 1e-3) * clay[..., None] + a * (1 - clay[..., None]), 512, 82)
def klein():
    colour('pflanze-klein', lin(raw('plant.table', 1)), 512, 84); relief('pflanze-klein', 'plant.table', 0, 512); relief('vase', 'decor.vase-ceramic', 0, 256); colour('vase-messing', lin(raw('decor.vase-brass', 1)), 512, 84); relief('vase-messing', 'decor.vase-brass', 0, 512)
JOBS = {'armlehn': armlehn, 'klassisch': klassisch, 'tische': tische, 'pflanzen': pflanzen, 'klein': klein}
for n in ONLY or JOBS: JOBS[n]()
