# Böden, Wände und Teppiche aus freien Fotoscans (CC0, siehe QUELLEN.md).
# Aufruf: python -I flaechen.py <Ordner der entpackten Scans> <Ordner mavrodiev-Texturen> <Zielordner> [Namen ...]
# Jede Fläche wird aus einzelnen Brettern, Platten oder Stoffstücken neu zusammengesetzt und auf die Farbe des Zimmers abgestimmt.
# Farbe ist als Wurzel gespeichert (spart Streifen im Dunkeln). Relief: x, y der Neigung (ebenfalls als Wurzel, damit auch zarte Wellen bleiben) und die Höhe.
import sys, os, json, numpy as np, cv2
from scipy import ndimage as nd
FIT, MAV, OUT = sys.argv[1:4]; ONLY = sys.argv[4:]; os.makedirs(OUT, exist_ok=True)
LUM = np.array([.2126, .7152, .0722], np.float32)
lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4).astype(np.float32)
load = lambda p: lin(cv2.imread(p, cv2.IMREAD_COLOR)[..., ::-1].astype(np.float32) / 255)
fit = lambda n, t='t0': load(f'{FIT}/{n}/{t}.png')
hexc = lambda h: lin(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255)
def tone(a, c, g=1., s=.6, ref=None):
    """Foto auf die Zielfarbe ziehen: Helligkeitsverlauf mit Stärke g und Farbspiel mit Stärke s bleiben erhalten"""
    L = np.maximum(a @ LUM, 1e-4); m = L.mean() if ref is None else ref; q = a / L[..., None]; q = q / q.reshape(-1, 3).mean(0); r = np.clip(L / m, .02, 6) ** g; o = hexc(c) * r[..., None] * q ** s; return o * (hexc(c) @ LUM) / max((o @ LUM).mean(), 1e-5)
def noise(n, sx, sy, seed):
    """Kachelbares Rauschen, sx/sy Weichheit in Bildpunkten, auf -1..1 gestreckt"""
    r = np.random.default_rng(seed).standard_normal(n).astype(np.float32); f = nd.gaussian_filter(r, (sy, sx), mode='wrap'); return f / (3 * f.std())
def normal(h, px, k=1.):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px[0]) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px[1]) * k; l = np.sqrt(gx * gx + gy * gy + 1); return np.stack([-gx / l, gy / l], -1)
def webp(name, a, q):
    b = np.clip(a * 255 + .5, 0, 255).astype(np.uint8); p = f'{OUT}/{name}.webp'; cv2.imwrite(p, b[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, q]); print(f'{name:18s} {b.shape[1]}x{b.shape[0]} {os.path.getsize(p) / 1024:6.0f} KB', flush=True)
def save(name, col, h, size, meters, q=78, nq=82, nk=1., ns=None, base=None):
    """h: Höhe in m. size: Bildpunkte der Farbe, ns: des Reliefs"""
    H, W = col.shape[:2]; n = normal(h, (meters[0] / W, meters[1] / H), nk); k = float(np.clip(.42 / max(np.percentile(np.abs(n), 99.3), 1e-4), 1, 60)); n = np.clip(n * k, -1, 1); n = np.sign(n) * np.sqrt(np.abs(n)); hh = np.clip((h - (np.median(h) if base is None else base)) / .002 * .5 + .5, 0, 1); b = np.dstack([n * .5 + .5, hh]).astype(np.float32); ns = ns or (size[0] // 2, size[1] // 2)
    webp(name, np.sqrt(np.clip(cv2.resize(col, size, interpolation=cv2.INTER_AREA), 0, 1)), q); webp(name + '-n', cv2.resize(b, ns, interpolation=cv2.INTER_AREA), nq); json.dump({'w': meters[0], 'h': meters[1], 'k': round(k, 2), 'a': [round(float(v), 4) for v in col.reshape(-1, 3).mean(0)]}, open(f'{OUT}/{name}.json', 'w'))
def at(img, x, y):
    """Weich abtasten, an den Rändern kachelnd; x, y in Bildpunkten"""
    H, W = img.shape[:2]; return np.dstack([nd.map_coordinates(img[..., c], [y, x], order=1, mode='grid-wrap') for c in range(img.shape[2])]) if img.ndim == 3 else nd.map_coordinates(img, [y, x], order=1, mode='grid-wrap')

# ---------- Holz ----------
def strips():
    """Die 13 echten Eichenbretter des Scans einzeln, entlang x gemasert, 2,34 m lang und 18 cm breit"""
    a = fit('floor.oak'); d = (a @ LUM).mean(1); n = 13; H = a.shape[0]; o = []
    for i in range(n):
        y0, y1 = i * H / n, (i + 1) * H / n; s = a[int(round(y0)) + 2:int(round(y1)) - 1]; o.append(cv2.resize(s, (2048, 160), interpolation=cv2.INTER_CUBIC))
    return np.stack(o)
def lay(ids, u, v, half, c, seed, g=1.15, s=.7, spread=.10, fibre=.10):
    """Bretter verlegen. ids Nummer, u längs, v quer zur Mitte (m), half halbe Breite"""
    S = strips(); R = np.random.default_rng(seed); n = int(ids.max()) + 1; pick = R.integers(0, 13, n); off = R.random(n) * 2.34; sh = (R.random(n) - .5) * max(0., .172 - 2 * half); fl = np.where(R.random(n) < .5, 1, -1); fl2 = np.where(R.random(n) < .5, 1, -1); gain = np.exp(R.normal(0, spread, n)); warm = R.normal(0, .035, n)
    x = ((u * fl2[ids] + off[ids]) % 2.34) / 2.34 * 2048; y = np.clip((v * fl[ids] + sh[ids]) / .18 * 160 + 80, 0, 159); big = S.reshape(13 * 160, 2048, 3); a = np.dstack([nd.map_coordinates(big[..., k], [np.clip(y + pick[ids] * 160, 0, 13 * 160 - 1), x], order=1, mode='grid-wrap') for k in range(3)]).astype(np.float32)
    N = 2048; f1 = noise((N, N), 34, .8, seed + 1); f2 = noise((N, N), 9, .7, seed + 2); ox, oy = R.random(n) * N, R.random(n) * N; fx, fy = (u / 1.1 * N + ox[ids]) % N, (v / 1.1 * N + oy[ids]) % N; fi = at(f1, fx, fy); po = at(f2, fx, fy); pore = np.clip((po - .28) * 2.2, 0, 1)
    a = tone(a, c, g, s); a *= (gain[ids] * (1 + fi * fibre) * (1 - pore * fibre * 1.6))[..., None]; a[..., 0] *= 1 + warm[ids]; a[..., 2] *= 1 - warm[ids]; tilt = (v / half) * R.normal(0, 1, n)[ids] * half * .0065; return a, -pore * .00009 + fi * .00005 + tilt
def seams(col, h, e, w=.0011, bev=.0032, dark=.70):
    """Fugen: e Abstand zum Brettrand (m)"""
    gap = np.clip((w - e) / (w * .7) + .3, 0, 1); b = np.clip(1 - e / bev, 0, 1); col = col * (1 - dark * gap)[..., None] * (1 - .16 * b * b)[..., None]; return col, h - b * b * .00055 - gap * .0012
def planks(name, c, seed, width=.18, rows=17, N=2048, **k):
    T = width * rows; y, x = np.mgrid[0:N, 0:N].astype(np.float32); u, vv = (x + .5) / N * T, (y + .5) / N * T; r = np.minimum((vv / width).astype(int), rows - 1); v = vv - (r + .5) * width; R = np.random.default_rng(seed + 9); j = R.random(rows) * T; cut = T * R.uniform(.42, .58, rows); uu = (u - j[r]) % T; two = uu > cut[r]; lu = np.where(two, uu - cut[r], uu); ln = np.where(two, T - cut[r], cut[r]); a, h = lay(r * 2 + two, uu, v, width / 2, c, seed, **k); e = np.minimum(np.minimum(width / 2 - np.abs(v), lu), ln - lu); a, h = seams(a, h, e); save(name, a, h, (N, N), (T, T), q=80, nq=88, ns=(1024, 1024))
def bones(name, c, seed, w=.09, k=24, N=2048, **o):
    T = w * k; n = 6; y, x = np.mgrid[0:N, 0:N].astype(np.float32); qx, qy = (x + .5) / N * k, (y + .5) / N * k; fx, fy = np.floor(qx), np.floor(qy); a = (qx - fy) % (2 * n); A = a < n; b = (qy - fx - 1) % (2 * n); lu = np.where(A, a, b); lv = np.where(A, qy - fy, qx - fx); i1 = (np.round((qx - fy - a) + fy) % k) * 131 + (fy % k) * 7 + 1; i2 = (fx % k) * 113 + (np.round((qy - fx - 1 - b) + fx) % k) * 11 + 40000
    ids = np.where(A, i1, i2).astype(int); _, ids = np.unique(ids, return_inverse=True); ids = ids.reshape(N, N); a, h = lay(ids, lu * w, (lv - .5) * w, w / 2, c, seed, **o); e = np.minimum(np.minimum(lv, 1 - lv), np.minimum(lu, n - lu)) * w; a, h = seams(a, h, e, .0008, .0026); save(name, a, h, (N, N), (T, T), q=80, nq=88, ns=(1024, 1024))
def panel(name, c, N=2048):
    """Nussbaumfurnier in gestürzten Bahnen, dazwischen Schattenfugen"""
    a = fit('wall.walnut'); a = np.concatenate([a, a[::-1]], 0)[:1024]; W, H, w = 1.92, 2.6, .48; y, x = np.mgrid[0:N, 0:N].astype(np.float32); px, py = (x + .5) / N * W, (y + .5) / N * H; i = (px / w).astype(int); l = px - i * w; m = np.where(i % 2 == 0, l, w - l); col = at(a, (m / 2.0 + np.array([.10, .10, .56, .56])[i]) * 512, py / 2.6 * 1024); R = np.random.default_rng(4); col = tone(col.astype(np.float32), c, 1.7, .6); f = noise((N, N), .7, 40, 5); po = np.clip((noise((N, N), .6, 7, 6) - .3) * 2, 0, 1)
    col *= (1 + f * .07 - po * .12)[..., None] * np.array([1, .95, 1.04, .98])[i][..., None]; e = np.minimum(l, w - l); gap = np.clip((.0035 - e) / .0012, 0, 1); b = np.clip(1 - e / .012, 0, 1); col *= (1 - .88 * gap)[..., None] * (1 - .22 * b * b)[..., None]; save(name, col, -po * .00005 - gap * .004 - b * b * .0004, (1536, 2048), (W, H), q=84, nq=88, ns=(768, 1024), base=0)

# ---------- Putz, Beton, Teppich ----------
def plaster(name, c, g=.55, s=.35, src='wall.plaster-clay', T=2.6, N=768, rough=1., blur=2.4):
    a = fit(src) if '/' not in src else load(f'{MAV}/{src}'); a = cv2.resize(a, (N, N), interpolation=cv2.INTER_CUBIC); a = nd.gaussian_filter(a, (blur, blur, 0), mode='wrap') if blur else a; a = a * (1 + noise((N, N), .7, .7, 11) * .02 + noise((N, N), 60, 60, 12) * .02)[..., None]; L = a @ LUM; soft = nd.gaussian_filter(L, 1.2, mode='wrap'); wave = noise((N, N), 26, 26, 3) * .0006 + noise((N, N), 7, 7, 8) * .00012; col = tone(np.maximum(a, 1e-4), c, g, s); save(name, col, (soft / soft.mean() - 1) * .0012 * rough + wave * rough, (N, N), (T, T), q=90, nq=90, ns=(512, 512))
def concrete(name, c, wall, N=2048):
    """Sichtbeton: Schaltafeln aus dem Scan, jede mit eigenem Ausschnitt und Ton, dazu Fugen, Ankerlöcher und Luftporen"""
    A = load(f'{MAV}/ambientCG/Concrete034/Concrete034_1K-JPG_Color.jpg'); B = load(f'{MAV}/PolyHaven/plaster_grey_04/plaster_grey_04_diff_1k.jpg'); W, H = 3.6, 2.7; y, x = np.mgrid[0:N, 0:N].astype(np.float32); px, py = (x + .5) / N * W, (y + .5) / N * H; R = np.random.default_rng(12 + wall)
    if wall: sx, sy = 1.2, .9; i, j = (px / sx).astype(int), (py / sy).astype(int); k = i + j * 3; ox, oy, gn, fl = R.random(9), R.random(9), np.exp(R.normal(0, .075, 9)), np.where(R.random(9) < .5, 1, -1); lx, ly = px - i * sx, py - j * sy
    else: sx, sy = 1.8, 2.7; i = (px / sx).astype(int); k = i; ox, oy, gn, fl = R.random(2), R.random(2), np.array([1.03, .97]), np.array([1, -1]); lx, ly = px - i * sx, py
    a = at(A, (px * fl[k] / 1.8 + ox[k]) * 1024, (py / 1.8 + oy[k]) * 1024); b = at(B, (px / 3.6) * 1024, (py / 2.7) * 1024); a = tone(a, c, 1.25 if wall else 1.0, .5); lb = b @ LUM; col = a * ((lb / lb.mean()) ** (.35 if wall else .55))[..., None]; col *= gn[k][..., None]; h = (nd.gaussian_filter(a @ LUM, 1) / (a @ LUM).mean() - 1) * .0004
    m = 900 if wall else 260; P = np.stack([R.random(m) * N, R.random(m) * N, R.gamma(1.6, .55, m) + .6], 1); pit = np.zeros((N, N), np.float32)
    for X, Y, r in P: cv2.circle(pit, (int(X), int(Y)), max(1, int(r)), float(.35 + .5 * R.random()), -1, cv2.LINE_AA)
    pit = nd.gaussian_filter(pit, .6); col *= (1 - .62 * pit)[..., None]; h -= pit * .0012; e = np.minimum(np.minimum(lx, sx - lx), np.minimum(ly, sy - ly)) if wall else np.minimum(lx, sx - lx); jo = np.clip((.0028 - e) / .0012, 0, 1); col *= (1 - (.66 if wall else .5) * jo)[..., None] * (1 - .10 * np.clip(1 - e / .05, 0, 1))[..., None]; h -= jo * .003
    if wall: dx, dy = np.abs(np.abs(lx - sx / 2) - sx * .25), np.abs(np.abs(ly - sy / 2) - sy * .28); d = np.hypot(dx, dy); ho = np.clip((.0125 - d) / .0012, 0, 1); rim = np.exp(-((d - .015) / .006) ** 2); col *= (1 - ho * (.60 + .25 * np.clip(1 - d / .012, 0, 1)))[..., None] * (1 - .12 * rim)[..., None]; h -= ho * .006
    save(name, np.clip(col, 0, 1), h, (2048, 1536), (W, H), q=82, nq=88, ns=(1024, 768), base=0)
def rug(name, c, src, T, g=1., s=.3, N=1024, depth=.0022, twist=0):
    a = fit(src) if '/' not in src else load(f'{MAV}/{src}'); a = cv2.resize(a, (N, N), interpolation=cv2.INTER_CUBIC); L = a @ LUM; L = L / nd.gaussian_filter(L, 40, mode='wrap'); a = a / np.maximum(a @ LUM, 1e-4)[..., None] * L[..., None]; f = noise((N, N), .8, .8, 2); col = tone(np.maximum(a, 1e-4), c, g, s) * (1 + f * .10)[..., None]; h = (np.clip(L, .3, 1.9) - 1) * depth + f * depth * .25; save(name, np.clip(col, 0, 1), h, (N, N), (T, T), q=72, nq=80, ns=(N // 2, N // 2), base=0)

JOBS = {
    'nordic-boden': lambda: planks('nordic-boden', '#c9b08f', 21, g=1.05, s=.55, spread=.075),
    'nordic-wand': lambda: plaster('nordic-wand', '#efece6', .28, .2),
    'nordic-teppich': lambda: rug('nordic-teppich', '#d9d1c4', 'floor.carpet-wool', .62, 1.5, .15),
    'bauhaus-wand': lambda: plaster('bauhaus-wand', '#eeece7', .22, .15),
    'bauhaus-teppich': lambda: rug('bauhaus-teppich', '#8f8b84', 'floor.carpet-wool', .55, 1.3, .15),
    'soft-wand': lambda: plaster('soft-wand', '#d3c5b3', .42, .35, 'PolyHaven/plaster_grey_04/plaster_grey_04_diff_1k.jpg', 3.4, 1024, 1.5, 0),
    'soft-boden': lambda: plaster('soft-boden', '#b7a896', 1.5, .5, T=3.0, rough=.4),
    'soft-teppich': lambda: rug('soft-teppich', '#e2d9ca', 'ambientCG/Carpet011/Carpet011_1K-JPG_Color.jpg', .9, .8, .05, depth=.0035),
    'mid-boden': lambda: bones('mid-boden', '#94704f', 33, g=1.2, s=.55, spread=.13),
    'mid-panel': lambda: panel('mid-panel', '#70503b'),
    'mid-teppich': lambda: rug('mid-teppich', '#b98f58', 'ambientCG/Carpet011/Carpet011_1K-JPG_Color.jpg', 1.0, .8, .05, depth=.003),
    'mono-boden': lambda: concrete('mono-boden', '#7f7d7a', 0),
    'mono-wand': lambda: concrete('mono-wand', '#a9a7a2', 1),
    'mono-teppich': lambda: rug('mono-teppich', '#a9a6a1', 'floor.carpet-wool', .62, 1.4, .1),
    'noir-boden': lambda: bones('noir-boden', '#4d3a2d', 45, g=1.1, s=.6, spread=.17),
    'noir-teppich': lambda: rug('noir-teppich', '#6a625b', 'ambientCG/Carpet011/Carpet011_1K-JPG_Color.jpg', .8, .7, .05, depth=.003),
}
for n in ONLY or JOBS: JOBS[n]()
