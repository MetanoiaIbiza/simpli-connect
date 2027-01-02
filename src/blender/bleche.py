"""Bleche und Beschläge, die im CAD fehlen oder dort offen sind: Fronten mit Innenblech, Funktionswand, Klemmschraube,
Klappenbeschlag und Scharnier. Kommt ohne Blender aus.

Aufruf:  python -I src/blender/bleche.py [parts.bin] [ao.webp]
         setzt die Teile in src/assets/parts.bin ein, alle anderen Netze bleiben Byte für Byte gleich.
         import_parts.py ruft einbauen() als letzten Schritt auf, es gibt also nur diese eine Quelle.
Maße:    Der Querschnitt der Fronten wird am CAD-Blech gemessen und übernommen. Die Funktionswand folgt dem Bohrplan
         (aus Fotos, ±3 mm) und den Aufbaufilmen, ebenso die Beschläge. Keine Bohrschablone.
Koordinaten: x = Breite, y = Höhe, z = Tiefe (vorne +z), Meter.
"""
import json, math, os, struct, sys
import numpy as np

SIZE = 1536                                                            # Kantenlänge der Schattenkarte
WEISS, SCHWARZ = (2/SIZE, 2/SIZE), (7/SIZE, 2/SIZE)
def grau(a): return (5.5-min(1, max(0, float(a))))/SIZE, 2/SIZE        # zwischen weißem und schwarzem Fleck liegt jeder Grauwert

# ---------- parts.bin lesen und schreiben (Gegenstück: src/web/parts.js) ----------
def lies(pfad):
    b = open(pfad, 'rb').read(); n = struct.unpack('<I', b[:4])[0]; o = 4+n; out = []
    for k in json.loads(b[4:o]): m = k['v']*14+k['i']*2; m += -m % 4; out.append((k, b[o:o+m])); o += m
    assert o == len(b); return out
def schreib(teile, pfad):
    j = json.dumps([k for k, _ in teile], separators=(',', ':')).encode(); j += b' '*(-len(j) % 4)
    open(pfad, 'wb').write(struct.pack('<I', len(j))+j+b''.join(b for _, b in teile))
def netz(teil):
    k, b = teil; V, I = k['v'], k['i']; q = np.frombuffer(b, '<u2', V*5).reshape(-1, 5)/65535; lo, hi = np.array(k['lo']), np.array(k['hi'])
    return lo+q[:, :3]*(hi-lo), np.frombuffer(b, '<u2', I, V*10).reshape(-1, 3).astype(int), q[:, 3:], (np.frombuffer(b, 'u1', V*4, V*10+I*2).reshape(-1, 4)[:, :3].astype(float)-127)/127
def packe(name, v, f, uv, n):
    lo, hi = v.min(0), v.max(0); q = np.concatenate([np.round((v-lo)/np.maximum(hi-lo, 1e-9)*65535), np.round(np.clip(uv, 0, 1)*65535), np.round(n*127)+127], 1).astype(np.int64)
    u, inv = np.unique(q, axis=0, return_inverse=True); i = inv.reshape(-1)[f].ravel(); assert len(u) < 65536
    b = u[:, :5].astype('<u2').tobytes()+i.astype('<u2').tobytes()+np.concatenate([u[:, 5:], np.zeros((len(u), 1), np.int64)], 1).astype('u1').tobytes()
    return {'n': name, 'v': len(u), 'i': len(i), 'lo': [round(float(x), 6) for x in lo], 'hi': [round(float(x), 6) for x in hi]}, b+b'\0'*(-len(b) % 4)

# ---------- Ebenes Vieleck mit Löchern in Dreiecke zerlegen ----------
def ohren(ring, loecher=()):
    """Löcher anbinden, dann Ohren abschneiden, das mit der kürzesten Schnittkante zuerst. Liefert Punktnummern in ring + Löcher"""
    flaeche = lambda p: sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1]))/2
    P = [tuple(map(float, p)) for p in ring]; lauf = list(range(len(P)))
    if flaeche(P) < 0: lauf.reverse()
    kreuz = lambda a, b, c: (P[b][0]-P[a][0])*(P[c][1]-P[a][1])-(P[b][1]-P[a][1])*(P[c][0]-P[a][0]); L = []
    for h in loecher:
        h = [tuple(map(float, p)) for p in h]; o = list(range(len(P), len(P)+len(h))); P += h
        L.append(o[::-1] if flaeche(h) > 0 else o)
    def schneidet(a, b, c, d):                                         # kreuzen oder berühren sich ab und cd, außer in gemeinsamen Endpunkten?
        if {P[a], P[b]} & {P[c], P[d]}: return False
        r, s, t, u = kreuz(a, b, c), kreuz(a, b, d), kreuz(c, d, a), kreuz(c, d, b); return r*s <= 1e-24 and t*u <= 1e-24
    while L:                                                           # kürzeste freie Brücke zum nächsten Loch
        best = None
        for h in L:
            kanten = [(r[i], r[(i+1) % len(r)]) for r in [lauf]+L for i in range(len(r))]
            for i, a in enumerate(lauf):
                for j, b in enumerate(h):
                    d = math.dist(P[a], P[b])
                    if (best is None or d < best[0]) and not any(schneidet(a, b, c, e) for c, e in kanten): best = d, h, i, j
        _, h, i, j = best; L.remove(h); lauf = lauf[:i+1]+h[j:]+h[:j+1]+lauf[i:]
    out = []
    while len(lauf) > 3:
        n, best = len(lauf), None
        for i in range(n):
            a, b, c = lauf[i-1], lauf[i], lauf[(i+1) % n]
            if kreuz(a, b, c) <= 1e-13: continue
            d = math.dist(P[a], P[c])
            if best and d >= best[0]: continue
            ecken = {P[a], P[b], P[c]}
            if any(P[k] not in ecken and kreuz(a, b, k) >= -1e-13 and kreuz(b, c, k) >= -1e-13 and kreuz(c, a, k) >= -1e-13 for k in lauf): continue
            best = d, i
        if best is None: raise ValueError(f'Vieleck nicht zerlegbar, {n} Punkte übrig')
        i = best[1]; out.append((lauf[i-1], lauf[i], lauf[(i+1) % n])); lauf.pop(i)
    if kreuz(*lauf) > 1e-13: out.append(tuple(lauf))
    return out

# ---------- Netz aus Flächen aufbauen ----------
class Netz:
    def __init__(s): s.t = []
    def drei(s, p, n, uv=WEISS, glatt=None):
        """Dreieck p, das nach n zeigt. uv: ein Wert oder je Ecke einer. glatt: eigene Normalen je Ecke"""
        p = np.array(p, float); g = np.cross(p[1]-p[0], p[2]-p[0])
        if np.linalg.norm(g) < 1e-13: return
        uv = [uv]*3 if np.ndim(uv) == 1 else list(uv); glatt = list(glatt) if glatt is not None else [None]*3
        if g@np.array(n, float) < 0: p = p[[0, 2, 1]]; uv = [uv[i] for i in (0, 2, 1)]; glatt = [glatt[i] for i in (0, 2, 1)]
        s.t.append((p, uv, glatt))
    def vier(s, a, b, c, d, n, uv=WEISS, glatt=None):
        uv = [uv]*4 if np.ndim(uv) == 1 else list(uv); glatt = list(glatt) if glatt is not None else [None]*4
        for i in ((0, 1, 2), (0, 2, 3)): s.drei([(a, b, c, d)[k] for k in i], n, [uv[k] for k in i], [glatt[k] for k in i])
    def band(s, a, b, n, uva=None, uvb=None, na=None, nb=None, zu=False):
        """Streifen zwischen zwei gleich langen Linien. n: Richtung oder Funktion(Mitte)"""
        m = len(a)
        for i in range(m if zu else m-1):
            j = (i+1) % m; r = n(sum(np.array(q, float) for q in (a[i], a[j], b[j], b[i]))/4) if callable(n) else n
            s.vier(a[i], a[j], b[j], b[i], r, WEISS if uva is None else (uva[i], uva[j], uvb[j], uvb[i]), None if na is None else (na[i], na[j], nb[j], nb[i]))
    def eben(s, ring, loecher, hebe, n, uv=WEISS):
        """Vieleck mit Löchern, hebe legt die 2D-Punkte in den Raum. Seine Normale bleibt überall gerade"""
        P = [p for r in [ring, *loecher] for p in r]; n = np.array(n, float); n /= np.linalg.norm(n)
        for t in ohren(ring, loecher): s.drei([hebe(P[i]) for i in t], n, [uv(P[i]) for i in t] if callable(uv) else uv, [n]*3)
    def quader(s, lo, hi, fase=0):
        """Kasten, auf der Seite +x mit gefasten Längskanten"""
        x0, y0, z0 = lo; x1, y1, z1 = hi; q = [(x0, y0), (x1-fase, y0), (x1, y0+fase), (x1, y1-fase), (x1-fase, y1), (x0, y1)] if fase else [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        s.prisma(q, lambda p, z: (p[0], p[1], z), z0, z1, (0, 0, 1))
    def prisma(s, q, hebe, a, b, achse, loecher=()):
        """Querschnitt q (mit Löchern) von a nach b gezogen"""
        achse = np.array(achse, float); s.eben(q, loecher, lambda p: hebe(p, b), achse); s.eben(q, loecher, lambda p: hebe(p, a), -achse)
        for k, r in enumerate([q, *loecher]):
            fl = sum(u[0]*w[1]-w[0]*u[1] for u, w in zip(r, [*r[1:], r[0]])); sg = (1 if fl > 0 else -1)*(1 if k == 0 else -1)
            for u, w in zip(r, [*r[1:], r[0]]):
                m = ((u[0]+w[0])/2+(w[1]-u[1])*sg, (u[1]+w[1])/2-(w[0]-u[0])*sg); s.vier(hebe(u, a), hebe(w, a), hebe(w, b), hebe(u, b), np.subtract(hebe(m, a), np.add(hebe(u, a), hebe(w, a))/2))
    def stab(s, a, b, r, n=10, boden=True):
        """Runder Stab von a nach b"""
        a, b = np.array(a, float), np.array(b, float); d, u, w = achsen(b-a); ring = [u*math.cos(t)*r+w*math.sin(t)*r for t in kreis(n)]
        s.band([a+q for q in ring], [b+q for q in ring], lambda m: m-a-d*((m-a)@d), zu=True)
        for c, e in ((b, d), (a, -d)) if boden else ((b, d),):
            for i in range(1, n-1): s.drei([c+ring[0], c+ring[i], c+ring[i+1]], e)
    def kopf(s, c, d, r, h, n=12, tief=0, kreuz=.52, rund=.72, unten=True):
        """Schraubenkopf: c = Mitte der Auflage, d = Blickseite, mit Kreuzschlitz"""
        c = np.array(c, float); d, u, w = achsen(d); P = lambda q, k: c+u*q[0]+w*q[1]+d*k; K = lambda rr: [(math.cos(t)*rr, math.sin(t)*rr) for t in kreis(n)]; aus = lambda m: m-c-d*((m-c)@d)
        ringe = [(r, 0), (r, h*.42), (r*.90, h*.74), (r*rund, h)]
        for (ra, ha), (rb, hb) in zip(ringe, ringe[1:]): s.band([P(q, ha) for q in K(ra)], [P(q, hb) for q in K(rb)], lambda m: aus(m)+d*.0005, zu=True)
        a, b = r*kreuz, r*.13; X = [(a, -b), (a, b), (b, b), (b, a), (-b, a), (-b, b), (-a, b), (-a, -b), (-b, -b), (-b, -a), (b, -a), (b, -b)]
        s.eben(K(r*rund), [X], lambda q: P(q, h), d)
        if tief:
            for p, q in zip(X, X[1:]+X[:1]): s.vier(P(p, h), P(q, h), P(q, h-tief), P(p, h-tief), P((0, 0), 0)-P(((p[0]+q[0])/2, (p[1]+q[1])/2), 0), [grau(.45), grau(.45), SCHWARZ, SCHWARZ])
        s.eben(X, [], lambda q: P(q, h-tief), d, SCHWARZ)
        if unten:
            for i in range(1, n-1): s.drei([P(K(r)[0], 0), P(K(r)[i], 0), P(K(r)[i+1], 0)], -d)
    def fertig(s, winkel=30):
        """Kanten bis zum Winkel glätten, große Flächen ziehen die Normale zu sich. Liefert Punkte, Dreiecke, uv, Normalen"""
        T = np.array([t[0] for t in s.t]); F = len(T); g = np.cross(T[:, 1]-T[:, 0], T[:, 2]-T[:, 0]); A = np.linalg.norm(g, axis=1); g = g/A[:, None]
        _, w = np.unique(np.round(T.reshape(-1, 3)/1e-6).astype(np.int64), axis=0, return_inverse=True); w = w.reshape(F, 3); kante = {}
        for t in range(F):
            for i in range(3): a, b = w[t, i], w[t, (i+1) % 3]; kante.setdefault((min(a, b), max(a, b)), []).append((t, i))
        chef = list(range(3*F))
        def oben(i):
            while chef[i] != i: chef[i] = chef[chef[i]]; i = chef[i]
            return i
        for (a, b), z in kante.items():
            if len(z) != 2 or g[z[0][0]]@g[z[1][0]] < math.cos(math.radians(winkel)): continue
            (t, i), (u, j) = z
            for p, q in (((t, i), (u, (j+1) % 3)), ((t, (i+1) % 3), (u, j))) if w[t, i] == w[u, (j+1) % 3] else (((t, i), (u, j)), ((t, (i+1) % 3), (u, (j+1) % 3))): chef[oben(3*p[0]+p[1])] = oben(3*q[0]+q[1])
        N = np.zeros((3*F, 3))
        for t in range(F):
            for i in range(3):
                e, f = T[t, (i+1) % 3]-T[t, i], T[t, (i+2) % 3]-T[t, i]; N[oben(3*t+i)] += g[t]*A[t]*math.acos(max(-1, min(1, e@f/np.linalg.norm(e)/np.linalg.norm(f))))
        n = np.array([N[oben(i)] if s.t[i//3][2][i % 3] is None else s.t[i//3][2][i % 3] for i in range(3*F)], float); n /= np.linalg.norm(n, axis=1, keepdims=True)
        return T.reshape(-1, 3), np.arange(3*F).reshape(-1, 3), np.array([q for t in s.t for q in t[1]], float), n
def achsen(d):
    d = np.array(d, float); d /= np.linalg.norm(d); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (0, 1, 0)); u /= np.linalg.norm(u); return d, u, np.cross(d, u)
kreis = lambda n: [2*math.pi*(i+.5)/n for i in range(n)]
def langloch(mitte, breit, lang, n=6):
    """Linienzug mit halbrunden Enden, gestreckt entlang der zweiten Achse"""
    r, h = breit/2, (lang-breit)/2; return [(mitte[0]+r*math.cos(t), mitte[1]+h+r*math.sin(t)) for t in np.linspace(0, math.pi, n+1)]+[(mitte[0]+r*math.cos(t), mitte[1]-h+r*math.sin(t)) for t in np.linspace(math.pi, 2*math.pi, n+1)]
def offen(v, f):
    """Kanten, an denen nicht genau zwei Dreiecke gegenläufig hängen: bei einem geschlossenen Blech keine"""
    _, w = np.unique(np.round(v/1e-6).astype(np.int64), axis=0, return_inverse=True); z = {}
    for t in w.reshape(-1)[f]:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): z[(a, b)] = z.get((a, b), 0)+1
    return sum(1 for (a, b), k in z.items() if k != 1 or z.get((b, a), 0) != 1)

# ---------- Fronten: Außenblech mit umgelegtem Rand wie im CAD, dahinter das plane Innenblech ----------
def schatten(alt, karte):
    """Gebackener Schatten des alten Blechs: liest ihn am nächsten Punkt einer Fläche ab, die in dieselbe Richtung zeigt"""
    v, f, uv, _ = alt; a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; g = np.cross(b-a, c-a); g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-15); aus = ((a+b+c)/3-(v.min(0)+v.max(0))/2)
    def bei(p, n):
        q = (g@n > .75) & ((aus*g).sum(1) > 0); A, B, C, U = a[q], b[q]-a[q], c[q]-a[q], uv[f[q]]; d = p-A
        bb, bc, cc, db, dc = (B*B).sum(1), (B*C).sum(1), (C*C).sum(1), (d*B).sum(1), (d*C).sum(1); D = np.maximum(bb*cc-bc*bc, 1e-18); s, t = np.clip((cc*db-bc*dc)/D, 0, 1), np.clip((bb*dc-bc*db)/D, 0, 1); k = np.maximum(s+t, 1); s, t = s/k, t/k
        i = np.argmin(((A+B*s[:, None]+C*t[:, None]-p)**2).sum(1)); u = U[i, 0]*(1-s[i]-t[i])+U[i, 1]*s[i]+U[i, 2]*t[i]; x, y = u*SIZE-.5; x0, y0 = int(x), int(y); fx, fy = x-x0, y-y0; K = karte
        return (K[y0, x0]*(1-fx)+K[y0, x0+1]*fx)*(1-fy)+(K[y0+1, x0]*(1-fx)+K[y0+1, x0+1]*fx)*fy
    return lambda p, n, t: float(np.mean([bei(np.array(p)+np.array(t)*d, np.array(n, float)) for d in (-.004, -.002, 0, .002, .004)]))
def schale(alt, karte):
    v, f, uv, _ = alt; lo, hi = v.min(0), v.max(0); N = Netz(); R = .0006; z0 = lo[2]; tief = v[:, 2] < hi[2]-.0075
    wand = {(1, 0): hi[0]-v[tief, 0].max(), (-1, 0): v[tief, 0].min()-lo[0], (0, 1): hi[1]-v[tief, 1].max(), (0, -1): v[tief, 1].min()-lo[1]}           # so weit ist der Rand eingezogen
    knick = v[np.abs(v[:, 0]-(hi[0]-wand[1, 0])) < 8e-5, 2].max(); rand = v[v[:, 2] < hi[2]-.002]; eck = {(x, y): (rand[:, 0]*x+rand[:, 1]*y).max() for x in (-1, 1) for y in (-1, 1)}   # dort beginnt die Schräge, so weit reichen die Ecken
    stufen = lambda d: [(0, hi[2]), (0, hi[2]-.0006), (.0001, hi[2]-.00084), (.0005, hi[2]-.00104), (d, knick), (d, z0+R), (d+R, z0)]                   # Querschnitt: eingerückt, Höhe z
    T = (0, .03, .15, .5, .85, .97, 1); lese = schatten(alt, karte); aussen, innen, enden = [], [], {}
    for e, t in (((1, 0), (0, 1)), ((0, 1), (-1, 0)), ((-1, 0), (0, -1)), ((0, -1), (1, 0))):                                                           # rechts, oben, links, unten: einmal herum
        E, Q = np.array([*e, 0.]), np.array([*t, 0.]); voll = {(1, 0): hi[0], (-1, 0): -lo[0], (0, 1): hi[1], (0, -1): -lo[1]}[e]; linien = []
        for i, z in stufen(wand[e]):
            w = voll-i; a, b = (-(eck[tuple(np.subtract(e, t))]-w), eck[tuple(np.add(e, t))]-w); linien.append([E*w+Q*(a+(b-a)*k)+(0, 0, z) for k in T])
        st = stufen(wand[e]); schr = np.array([st[3][1]-st[4][1], -(st[4][0]-st[3][0])]); schr /= np.hypot(*schr); nn = lambda q: E*q[0]+np.array([0, 0, q[1]])
        norm = [((1, 0), (1, 0)), ((1, 0), (.80, -.60)), ((.80, -.60), (.45, -.89)), (schr, schr), ((1, 0), (1, 0)), ((1, 0), (0, -1))]
        hell = [[lese(p, nn((1, 0) if k != 4 and k != 3 else schr if k == 3 else (1, 0)), Q) for p in l] for k, l in enumerate(linien)]
        for k, (p, q) in enumerate(norm): N.band(linien[k], linien[k+1], nn(p)+nn(q), [grau(x) for x in hell[k]], [grau(x) for x in hell[k+1]] if k < 5 else [WEISS]*len(T), [nn(p)]*len(T), [nn(q)]*len(T))
        aussen += linien[0]; innen += linien[-1]; enden[e] = (linien, hell)
    for e, t in (((1, 0), (0, 1)), ((0, 1), (-1, 0)), ((-1, 0), (0, -1)), ((0, -1), (1, 0))):                                                           # die vier schrägen Ecken schließen
        (A, ha), (B, hb) = enden[e], enden[t]
        for k in range(len(A)-1): N.vier(A[k][-1], B[k][0], B[k+1][0], A[k+1][-1], (e[0]+t[0], e[1]+t[1], 0), [grau(ha[k][-1]), grau(hb[k][0]), grau(hb[k+1][0]), grau(ha[k+1][-1])], [np.array([e[0]+t[0], e[1]+t[1], 0])/math.sqrt(2)]*4)
    m = np.array([(lo[0]+hi[0])/2, (lo[1]+hi[1])/2, z0]); unten = np.array([0, 0, -1.])
    for p, q in zip(innen, innen[1:]+innen[:1]): N.drei([p, q, m], unten, WEISS, [unten]*3)                                                            # das Innenblech
    # Außenfläche: Form wie bisher, der gebackene Schatten hängt linear an x und y. Die Löcher der Griffschrauben werden echte kleine Mulden
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; g = np.cross(b-a, c-a); g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-15); q = (g[:, 2] > .99) & (np.minimum(np.minimum(a[:, 2], b[:, 2]), c[:, 2]) > hi[2]-2e-4); F = f[q]; k = np.unique(F)
    X, *_ = np.linalg.lstsq(np.c_[v[k, :2], np.ones(len(k))], uv[k], rcond=None); assert np.abs(np.c_[v[k, :2], np.ones(len(k))]@X-uv[k]).max()*SIZE < .05; karteXY = lambda p: tuple(np.array([p[0], p[1], 1])@X)
    _, w = np.unique(np.round(v/1e-6).astype(np.int64), axis=0, return_inverse=True); w = w.reshape(-1); ort = {w[i]: v[i] for i in k}; K = {(w[t[i]], w[t[(i+1) % 3]]) for t in F for i in range(3)}; weiter = {x: y for x, y in K if (y, x) not in K}; mulden = []
    while weiter:
        s, l = next(iter(weiter)), []
        while s in weiter: l.append(ort[s]); s = weiter.pop(s)
        l = np.array(l); d = np.ptp(l, axis=0).max()
        if d < .012: mulden.append(((l.min(0)+l.max(0))/2, d/2))
    loch = [[(c[0]+r*math.cos(t), c[1]+r*math.sin(t)) for t in kreis(10)] for c, r in mulden]; oben = np.array([0, 0, 1.])
    P = [tuple(p[:2]) for p in aussen]; P += [p for l in loch for p in l]
    for t in ohren([tuple(p[:2]) for p in aussen], loch): N.drei([(*P[i], hi[2]) for i in t], oben, [karteXY(P[i]) for i in t], [oben]*3)
    for (c, r), l in zip(mulden, loch):
        N.band([(*p, hi[2]) for p in l], [(*p, hi[2]-.004) for p in l], lambda p: (c[0]-p[0], c[1]-p[1], 0), [grau(.4)]*10, [SCHWARZ]*10, zu=True); N.eben(l, [], lambda p: (*p, hi[2]-.004), oben, SCHWARZ)
    return N.fertig(), {'Löcher': len(mulden), 'eingezogen mm': {str(k): round(x*1e3, 2) for k, x in wand.items()}, 'Ecken mm': {str(k): round(x*1e3, 2) for k, x in eck.items()}}

# ---------- Funktionswand, Lage der linken Wand: +x zeigt ins Fach, x = 0 ist die Achse der Leiter ----------
# Rechts steht dasselbe Blech, um 180 Grad um die Hochachse gedreht. Beide Wände stehen an der mittleren Leiter Rücken an Rücken.
XV, XH = .0072, .00615                                                 # glatte Sichtseite, Rückseite
FENSTER, FENSTER_Y = (.1384, -.0752), .1687                            # Öffnungen für die zwei Klemmschrauben: vorn, hinten
PLAN = {                                                               # Bohrplan: Abstand von der linken Kante, Höhe über der Unterkante, mm
    'A1': ((347.3, 323.8), (347.8, 292.6), (333.5, 323.6), (333.8, 292.9)), 'A2': ((32.1, 324.3), (31.3, 292.7), (18.4, 324.1), (17.4, 292.9)),
    'B1': ((352.8, 221.2), (334.4, 221.3), (333.9, 202.4), (335.9, 186.1)), 'B2': ((31.1, 221.6), (12.0, 221.3), (30.9, 202.8), (28.5, 186.3)),
    'C1': ((347.9, 76.6), (333.8, 76.5), (347.8, 45.3), (333.3, 45.0), (351.9, 38.1), (333.5, 37.9), (342.5, 22.0), (333.0, 19.4)),
    'C2': ((30.8, 78.1), (16.8, 78.1), (31.3, 46.6), (17.1, 46.9), (31.0, 39.5), (12.5, 39.9), (31.1, 21.4), (22.2, 24.1)),
    'D': ((253.8, 221.0), (253.7, 37.7), (111.0, 221.2), (110.0, 38.4)), 'E': ((52.1, 37.7),)}
def wand():
    N = Netz(); U, O, K = -.1825, .18186, .180506; B = .1818; vor, hin = np.array([1., 0, 0]), np.array([-1., 0, 0])                                    # Unterkante, freie Oberkante, Biegekante oben und seitlich
    w = math.radians(27); ro = .0007; d, q = np.array([-math.cos(w), -math.sin(w)]), np.array([-math.sin(w), math.cos(w)]); start = np.array([XV-ro, B])+ro*q; ende = start+d*((start[0]-.0008)/-d[0]); ab = -.00105*q
    innen = start+ab; innen = innen+d*((innen[0]-XH)/-d[0]); BH = innen[1]; ya, yb = -.1765, .1735                                                        # seitlicher Falz: liegt am Pfosten an, oben und unten frei
    winkel = np.linspace(0, math.pi/2+w, 5); rund = lambda a: np.array([math.cos(a), math.sin(a)]); falz = [tuple(np.array([XV-ro, B])+ro*rund(a)) for a in winkel]+[tuple(ende), tuple(ende+ab), (XH, BH)]; kurz = [0]*5+[.005, .005, 0]
    richtung = [(rund(i), rund(j)) for i, j in zip(winkel, winkel[1:])]+[(q, q), (d, d), (-q, -q)]                                                       # Biegung, Falz außen, Kante, Falz innen
    for s in (1, -1):
        P = [[(x, e+c*k, s*z) for (x, z), k in zip(falz, kurz)] for e, c in ((ya, 1), (yb, -1))]
        for i, (m, n) in enumerate(richtung): m, n = np.array([m[0], 0, s*m[1]]), np.array([n[0], 0, s*n[1]]); N.vier(P[0][i], P[0][i+1], P[1][i+1], P[1][i], m+n, glatt=(m, n, n, m))
        for l, c in zip(P, (-1, 1)):
            r = [*falz, (XH, B)]; e = [*l, (XH, l[0][1], s*B)]
            for t in ohren(r): N.drei([e[i] for i in t], (0, c, 0))
    c = np.array([XV-.00135, K]); bogen = lambda r, n: [tuple(c+r*np.array([math.cos(a), math.sin(a)])) for a in np.linspace(0, math.radians(135), n)]; s2 = math.sqrt(.5)
    auf = bogen(.00135, 6); spitze = np.array([-.0049, auf[-1][1]-(auf[-1][0]+.0049)]); zu = spitze+.00105*np.array([s2, -s2]); lasche = [*auf, tuple(spitze), tuple(zu), *bogen(.0003, 4)[::-1]]; kurz = [0]*6+[.006, .006]+[0]*4; LASCHEN = ((-.0955, .0015), (.0935, .1785))
    for za, zb in LASCHEN:                                                                                                                              # oben zwei Laschen schräg nach hinten unten, sie fassen unter die Sprosse
        P = [[(x, y, e+f*k) for (x, y), k in zip(lasche, kurz)] for e, f in ((za, 1), (zb, -1))]; n = len(lasche)
        for i in range(n-1):
            u, r = [np.array([*(p-c if i < 5 else (-s2, s2) if i == 5 else (-s2, -s2) if i == 6 else (s2, -s2) if i == 7 else c-p), 0.]) for p in (np.array(lasche[i]), np.array(lasche[i+1]))]; u, r = u/np.linalg.norm(u), r/np.linalg.norm(r)
            N.vier(P[0][i], P[0][i+1], P[1][i+1], P[1][i], u+r, glatt=(u, r, r, u))
        for l, e in zip(P, (-1, 1)):
            for t in ohren(lasche): N.drei([l[i] for i in t], (0, 0, e))
    kerbe = lambda z: [(z+.00325, O), (z+.00325, O-.0025), (z+.00225, O-.0035), (z-.00225, O-.0035), (z-.00325, O-.0025), (z-.00325, O)]                # Platz für die Klemmschrauben der Wand dahinter
    schlitz = lambda a, b: [(a, O), (a, .1790), (b, .1790), (b, K)]
    (a1, b1), (a2, b2) = LASCHEN
    oben = [(B, .1765), (b2, K), None, *schlitz(a2-.001, a2)[::-1], *kerbe(-FENSTER[1]), *schlitz(b1+.001, b1), None, *schlitz(a1-.001, a1)[::-1], *kerbe(-FENSTER[0]), (-.1785, O), (-B, .1785)]
    voll = [(-.1798, U), (.1798, U), (B, U+.002), (B, ya), 'r', (B, yb), *oben, (-B, yb), 'l', (-B, ya), (-B, U+.002)]                                 # Umriss. None: dort hängt eine Lasche, r und l: dort der Falz
    R = {XV: [], XH: []}; letzter = None
    for p in [*voll, voll[0]]:
        if isinstance(p, tuple):
            if isinstance(letzter, tuple): m = np.array([p[1]-letzter[1], -(p[0]-letzter[0])]); N.vier((XV, letzter[1], letzter[0]), (XV, p[1], p[0]), (XH, p[1], p[0]), (XH, letzter[1], letzter[0]), (0, m[1], m[0]))
            for r in R.values(): r.append(p)
        elif p: s = 1 if p == 'r' else -1; R[XH] += [(s*BH, y) for y in ((ya, yb) if s > 0 else (yb, ya))]
        letzter = p
    fenster = [langloch((z, FENSTER_Y), .016, .021, 8) for z in FENSTER]; SICKEN = ((.0922, .0004, .2258), (-.0907, .0002, .2228)); sicke = lambda z, y, l, r: langloch((z, y), 2*r, l-.014+2*r, 6)
    hoch = lambda r: .0006*(1+math.cos(math.pi*r/.007)); schief = lambda r: .0006*math.pi/.007*math.sin(math.pi*r/.007)
    for x, n in ((XV, vor), (XH, hin)):
        N.eben(R[x][:-1], fenster+[sicke(*k, .007) for k in SICKEN], lambda p: (x, p[1], p[0]), n)
        for z, y, l in SICKEN:                                                                                                                         # Sicken, zum Fach hin gewölbt
            ringe = [sicke(z, y, l, r) for r in (.007, .0035, 1e-9)]; mitte = [(z, min(max(p[1], y-l/2+.007), y+l/2-.007)) for p in ringe[0]]; lage = lambda ps, r: [(x+hoch(r), p[1], p[0]) for p in ps]
            norm = lambda ps, r: [(lambda e: (np.array([1, *(e*schief(r))]) if r else np.array([1., 0, 0]))*n[0])((np.array([p[1]-m[1], p[0]-m[0]])/.007)) for p, m in zip(ps, mitte)]
            N.band(lage(ringe[0], .007), lage(ringe[1], .0035), n, na=norm(ringe[0], 0), nb=norm(ringe[0], .0035), zu=True); N.band(lage(ringe[1], .0035), lage(mitte, 0), n, na=norm(ringe[0], .0035), nb=norm(ringe[0], 0), zu=True)
    for l in fenster:
        m = np.mean(l, axis=0); N.band([(XV, y, z) for z, y in l], [(XH, y, z) for z, y in l], lambda p: (0, m[1]-p[1], m[0]-p[2]), zu=True)
    return N.fertig(38)
def loecher():
    """Die kleinen Bohrungen als dunkle Scheiben auf beiden Seiten"""
    N = Netz()
    for gruppe in PLAN.values():
        for i, (u, h) in enumerate(gruppe):
            y, z = h/1e3-.1825, .1825-u/1e3; r = .004 if gruppe in (PLAN['B1'], PLAN['B2']) and i == 3 else .00175
            for x, s, n in ((XV+.00014, 1, 10 if r > .003 else 8), (XH-.00014, -1, 6)):
                if x > XV and any(abs(z-a) < .007 and abs(y-b) < l/2 for a, b, l in ((.0922, .0004, .2258), (-.0907, .0002, .2228))): x += .0012
                ring = [(x, y+r*math.cos(t), z+r*math.sin(t)) for t in kreis(n)]
                for k in range(1, n-1): N.drei([ring[0], ring[k], ring[k+1]], (s, 0, 0), SCHWARZ)
    return N.fertig()
def klemme():
    """Messing-Klemmschraube: schräg von unten durch das Fenster und die Lasche gegen die Sprosse. z = 0 ist die Mitte des Fensters"""
    N = Netz(); a = np.array([-.6157, .788, 0]); a /= np.linalg.norm(a); sitz = np.array([.0065, .170, 0]); N.kopf(sitz, -a, .0031, .0021, 14, tief=.0006, unten=False)
    _, u, w = achsen(-a); n = 7; ring = lambda s, r, k=n: [sitz+a*s+(u*math.cos(t)+w*math.sin(t))*r for t in kreis(k)]; um = lambda m: m-sitz-a*((m-sitz)@a)
    P = [(*(u*math.cos(t)+w*math.sin(t)),) for t in kreis(14)]; Q = [(*(u*math.cos(t)+w*math.sin(t)),) for t in kreis(n)]                            # Unterseite des Kopfs als Ring um den Schaft
    fl = lambda p: (np.dot(p, u), np.dot(p, w)); aus, ein = [fl(np.array(p)*.0031) for p in P], [fl(np.array(p)*.0018) for p in Q]; N.eben(aus, [ein], lambda p: sitz+u*p[0]+w*p[1], a)
    weit = [(0, .0018)]+[x for i in range(9) for x in ((.0008+i*.0013, .0019), (.0015+i*.0013, .0015))]+[(.0121, .0014)]
    for (s, r), (t, q) in zip(weit, weit[1:]): N.band(ring(s, r), ring(t, q), lambda m: um(m), zu=True)
    k = ring(.0121, .0014)
    for i in range(1, n-1): N.drei([k[0], k[i], k[i+1]], a)
    return N.fertig(34)

# ---------- Beschläge nach den Aufbaufilmen ----------
X0 = XV+.00023                                                         # Auflage auf der Funktionswand
def rundeck(z0, z1, y0, y1, r, n=3):
    """Rechteck mit runden Ecken"""
    return [(a+r*math.cos(t), b+r*math.sin(t)) for a, b, w in ((z1-r, y1-r, 0), (z0+r, y1-r, 90), (z0+r, y0+r, 180), (z1-r, y0+r, 270)) for t in np.radians(np.linspace(w, w+90, n+1))]
def platte():
    """Klappenbeschlag, Grundplatte: flach, zwei Langlöcher, vier halbrunde Aussparungen, in denen die Klemmschrauben frei bleiben.
    Lage der unteren Klappe links. Für die obere Klappe steht dieselbe Platte auf dem Kopf"""
    N = Netz(); A, E, a, e = -.1592, .1655, -.1688, -.1023; r = .003; rand = []                                                                          # z von bis, y Außenkante und Innenkante
    for z in (-.1365, -.046, .042, .139): rand += [(z-.0075, a)]+[(z+.0075*math.cos(t), a+.0039+.0075*math.sin(t)) for t in np.linspace(math.pi, 0, 8)]+[(z+.0075, a)]
    ecke = lambda z, y, w: [(z+r*math.cos(t), y+r*math.sin(t)) for t in np.radians(np.linspace(w, w+90, 4))]; quer = lambda z, y, l: [(z+v-y, y+u-z) for u, v in langloch((z, y), .0115, l)]
    ring = ecke(A+r, a+r, 180)+rand+ecke(E-r, a+r, 270)+ecke(E-r, e-r, 0)+ecke(A+r, e-r, 90); N.prisma(ring, lambda p, x: (x, p[1], p[0]), X0, X0+.0020, (1, 0, 0), [quer(.0685, -.1142, .1160), quer(-.0675, -.1142, .1140)])
    for z, y in ((.1508, -.1389), (-.1512, -.1393), (-.1513, -.1082)): N.kopf((X0+.0019, y, z), (1, 0, 0), .0036, .0016, 12, unten=False)                # drei Schrauben in die Wand
    for z, y in ((.128, -.150), (.150, -.128)): N.stab((X0, y, z), (X0+.015, y, z), .0055, 12)                                                           # Drehpunkte der Hebel
    N.stab((X0, -.118, .080), (X0+.013, -.118, .080), .004, 8); N.stab((X0, -.1275, -.047), (X0+.0095, -.1275, -.047), .0028, 8); N.kopf((X0+.0095, -.1275, -.047), (1, 0, 0), .0042, .0018, 12)
    p, q = np.array([X0+.008, -.118, .077]), np.array([X0+.008, -.1268, -.044]); m = 15
    for i in range(m): N.stab(p+(q-p)*(i/m), p+(q-p)*((i+.55)/m), .0042, 7)                                                                              # Zugfeder
    return N.fertig(34)
def winkel():
    """Winkel zwischen Klappe und Hebeln: Lasche mit zwei Kreuzschlitzschrauben flach auf dem Innenblech, Schenkel mit den Drehpunkten"""
    N = Netz(); N.prisma(rundeck(-.0170, .0150, -.0200, .0200, .005), lambda p, x: (x, p[1], p[0]), -.0011, .0011, (1, 0, 0))
    N.prisma(rundeck(-.0011, .0260, -.0220, .0220, .004), lambda p, z: (p[0], p[1], z), .0154, .0176, (0, 0, 1))
    for y in (.0125, -.0125): N.kopf((.0150, y, .0155), (0, 0, -1), .0044, .0018, 12, unten=False)                                                        # die Köpfe zeigen ins Fach
    return N.fertig(34)
SCHARNIER_Y = (.126, -.120)                                            # Mitte der Lochgruppen A und C
def scharnier():
    """Topfscharnier, Seite an der Wand: Kreuzplatte mit vier Schrauben, Gehäuse, Arm über die Vorderkante. y = 0 ist die Mitte der Lochgruppe"""
    N = Netz(); N.prisma(rundeck(.1450, .1712, -.0222, .0222, .003), lambda p, x: (x, p[1], p[0]), X0, X0+.0014, (1, 0, 0)); N.prisma(rundeck(.1125, .1210, -.0078, .0078, .002), lambda p, x: (x, p[1], p[0]), X0, X0+.0014, (1, 0, 0))
    N.quader((X0, -.0074, .1195), (X0+.0120, .0074, .1752), .0012)
    for z in (.1295, .1600): N.kopf((X0+.0119, 0, z), (1, 0, 0), .0038, .0016, 12, unten=False)
    for z in (.1508, .1648):
        for y in (-.0157, .0157): N.kopf((X0+.0013, y, z), (1, 0, 0), .0034, .0015, 10, unten=False)
    weg = [(.1740, X0+.0105), (.1790, X0+.0112), (.1842, X0+.0187), (.1890, X0+.0203)]; dick = .0017; oben, unten = [], []                               # Arm: gekröpfter Streifen
    for i, (z, x) in enumerate(weg):
        t = np.array(weg[min(i+1, 3)])-np.array(weg[max(i-1, 0)]); t = t/np.hypot(*t); n = np.array([-t[1], t[0]])*dick/2; oben.append((z+n[0], x+n[1])); unten.append((z-n[0], x-n[1]))
    N.prisma(oben+unten[::-1], lambda p, y: (p[1], y, p[0]), -.0068, .0068, (0, 1, 0)); N.stab((X0+.0197, -.0074, .1890), (X0+.0197, .0074, .1890), .0021, 8)
    return N.fertig(30)
def topf():
    """Topfscharnier, Seite an der Tür: Platte mit zwei Schrauben und dem dunklen Topf. Liegt auf dem Innenblech, -z zeigt ins Fach"""
    N = Netz(); N.prisma(rundeck(-.0120, .0120, -.0250, .0250, .004), lambda p, z: (p[0], p[1], z), -.0015, .0002, (0, 0, 1)); K = lambda r, z, n=16: [(r*math.cos(t), r*math.sin(t), z) for t in kreis(n)]
    N.band(K(.0112, -.0015), K(.0108, -.0021), (0, 0, -1), zu=True); N.band(K(.0108, -.0021), K(.0098, -.0021), (0, 0, -1), zu=True); N.band(K(.0098, -.0021), K(.0092, -.0016), lambda m: (-m[0], -m[1], -.002), [grau(.5)]*16, [SCHWARZ]*16, zu=True)
    N.eben([p[:2] for p in K(.0092, 0)], [], lambda p: (*p, -.0016), (0, 0, -1), SCHWARZ)
    for y in (-.0190, .0190): N.kopf((0, y, -.0014), (0, 0, -1), .0036, .0015, 12, unten=False)
    return N.fertig(34)
def halter():
    """Dämpferhalter der oberen Klappe: Platte mit zwei Schrauben auf den Löchern C2.3 und C2.7 (rechts C1.4 und C1.8), daran Block und Bolzen für das untere Ende der Gasfeder. y = z = 0 ist die Mitte"""
    N = Netz(); N.prisma(rundeck(-.0088, .0088, -.0200, .0200, .0008, 1), lambda p, x: (x, p[1], p[0]), X0, X0+.0020, (1, 0, 0)); N.quader((X0+.0019, -.0070, -.0045), (X0+.0135, .0070, .0045), .0006); N.stab((X0+.0134, 0, 0), (X0+.0290, 0, 0), .0045, 12)
    for y in (-.0126, .0126): N.kopf((X0+.0019, y, 0), (1, 0, 0), .0036, .0016, 12, unten=False)
    return N.fertig(34)

# ---------- Einsetzen ----------
NEU = {'wand': ('wall', wand), 'loecher': ('wallh', loecher), 'platte': ('plate', platte), 'winkel': ('bracket', winkel), 'scharnier': ('hinge', scharnier), 'klemme': ('clamp', klemme), 'topf': ('cup', topf), 'halter': ('stay', halter)}
def einbauen(teile, karte):
    """teile: Liste aus lies(). karte: Schattenkarte, erste Zeile unten. Ersetzt die Fronten und Beschläge, neue Teile kommen ans Ende"""
    neu = {}; alt = {k['n']: (k, b) for k, b in teile}
    for n in ('front', 'door'):
        q = netz(alt[n])
        if offen(q[0], q[1]): (v, f, uv, nn), _ = schale(q, karte); neu[n] = packe(n, v, f, uv, nn)                                                       # schon geschlossene Fronten bleiben, wie sie sind
    for n, bau in NEU.values(): v, f, uv, nn = bau(); neu[n] = packe(n, v, f, uv, nn)
    return [neu.pop(k['n'], (k, b)) for k, b in teile]+list(neu.values())
if __name__ == '__main__':                                             # python3 -I src/blender/bleche.py [parts.bin] [ao.webp]
    from PIL import Image
    hier = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); pfad = sys.argv[1] if len(sys.argv) > 1 else os.path.join(hier, 'parts.bin'); bild = sys.argv[2] if len(sys.argv) > 2 else os.path.join(hier, 'ao.webp')
    alt = lies(pfad); vor = {k['n']: (k['i']//3, b) for k, b in alt}; neu = einbauen(alt, np.asarray(Image.open(bild).convert('L')).astype(float)[::-1]/255); schreib(neu, pfad)
    for k, b in neu:
        if vor.get(k['n'], (0, None))[1] != b: print(f"{k['n']:8} {k['i']//3:5} Dreiecke, vorher {vor.get(k['n'], (0,))[0]}")
    print('Teile', len(neu), 'Dreiecke', sum(k['i'] for k, _ in neu)//3, 'Bytes', os.path.getsize(pfad))
