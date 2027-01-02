"""Kamerafahrt in einem Take. Schlüssel: Zeit, Ort, Blickpunkt, Brennweite, Blende, Schärfepunkt (None = Held)"""
from act import *
def hermite(keys, t):
    """weiche Kurve durch Schlüssel [(t, Vektor)], Steigung begrenzt, damit nichts überschwingt"""
    n = len(keys)
    if t <= keys[0][0]: return keys[0][1]
    if t >= keys[-1][0]: return keys[-1][1]
    i = max(k for k in range(n-1) if keys[k][0] <= t); (t0, a), (t1, b) = keys[i], keys[i+1]; h = t1-t0; x = (t-t0)/h
    def slope(k):
        if k == 0 or k == n-1: return np.zeros_like(a)
        d0 = (keys[k][1]-keys[k-1][1])/(keys[k][0]-keys[k-1][0]); d1 = (keys[k+1][1]-keys[k][1])/(keys[k+1][0]-keys[k][0]); w0, w1 = keys[k+1][0]-keys[k][0], keys[k][0]-keys[k-1][0]
        m = (d0*w0+d1*w1)/(w0+w1); lim = 3*np.minimum(np.abs(d0), np.abs(d1)); return np.where(d0*d1 <= 0, 0, np.sign(m)*np.minimum(np.abs(m), lim))
    m0, m1 = slope(i), slope(i+1); return a*(2*x**3-3*x*x+1)+m0*h*(x**3-2*x*x+x)+b*(-2*x**3+3*x*x)+m1*h*(x**3-x*x)
def hero_smooth(t):
    """Heldenort, über 0,5 s geglättet: die Kamera hüpft nicht mit"""
    s = np.zeros(3); w = 0
    for k in range(-7, 8): g = math.exp(-(k/4)**2); s += g*np.array(hero(max(0, t+k*.05+.06))[0].translation); w += g
    return s/w
z5 = TOP(5); node = np.array([X(4), -D, z5+Y0+P]); hx = X(3); gx = X(29); mid = X(15)
def keys(tall):
    """follow = Anteil, mit dem Ort und Blick dem Helden folgen (Versatz statt fester Punkt)"""
    K = []; add = lambda t, p, tg, lens, f, fol=0., foc=None: K.append((t, p, tg, lens, f, fol, foc))
    A = lambda t, p, tg, lens, f, foc=None: add(t, p, tg, lens, f, 0., foc)
    F = lambda t, p, tg, lens, f: add(t, p, tg, lens, f, 1.)
    if not tall:
        A(0, node+(.055, -.27, .075), node+(-.050, 0, .002), 50, 7, node); A(1.02, node+(.165, -.215, .035), node+(.004, 0, 0), 50, 6, node)
        F(1.72, (1.05, -2.25, .55), (0, 0, .20), 34, 2.0); F(START-.05, (.35, -2.65, .26), (.05, 0, .16), 34, 2.0)
        F(HOPS[1]['t0'], (1.75, -3.45, -.50), (.18, 0, -.16), 32, 2.0); F(HOPS[4]['t0'], (.55, -3.75, -.95), (.50, 0, -.28), 32, 2.0); F(HOPS[6]['t0'], (-.60, -4.1, -.55), (.80, 0, -.40), 32, 2.0); F(HOPS[7]['t0']+.05, (-.15, -4.75, -.75), (.80, 0, -.34), 32, 2.0)
        A(LAND+.1, (X(25.5), -4.5, 1.05), (X(27.4), 0, 1.22), 32, 2.0); A(LEAP-.1, (X(26.9), -3.5, .55), (X(27.6), 0, 1.10), 32, 2.0)
        A(LEAP+.50, (X(29)+.95, -3.7, 1.35), (X(28.3), 0, 1.93), 31, 1.8); A(T0, (X(29)+2.2, -2.6, 2.10), (X(28.4), 0, 1.74), 32, 1.8)
        if TURM:                                                                                 # nah am Turm entlang nach oben, wie in der Vorlage
            for dt, x, y, z, tx, tz, lens in ((0.3, 1.15, -2.35, 1.32, 0.02, 0.42, 35), (1.05, 0.8, -2.45, 1.48, 0, 0.62, 35), (1.85, -0.45, -2.5, 1.45, 0, 0.93, 35), (2.65, -0.8, -2.45, 1.22, 0, 1.33, 35), (3.45, -0.6, -3.8, 1.98, 0, 1.6, 35)): A(S0+dt, (X(29)+x, y, z), (X(29)+tx, 0, tz), lens, 3.2, (X(29), -.32, tz))
            A(S0+3.78, (X(29)-1.0, -6.5, 1.95), (X(29)-1.2, 0, 1.60), 35, 3.4, (X(29)-1.2, -.2, 1.6))      # Rückzug weich einleiten
        else: A(T0+.42, (X(29)+2.9, -3.6, 2.2), (X(24.5), 0, 1.35), 32, 2.4, (X(24), 0, 1.5))
        A(JUMP+.1, (X(26), -12.2, 1.7), (X(16.5), 0, 1.60), 35, 4, (mid, 0, 1.5)); A(LANDED+.1, (X(17), -15.6, 1.75), (mid, 0, 2.02), 39, 5, (mid, 0, 2)); A(END, (mid, -14.8, 1.95), (mid, 0, 2.06), 39, 5, (mid, 0, 2))
    else:
        A(0, node+(.050, -.30, .080), node+(-.018, 0, -.012), 52, 7, node); A(1.02, node+(.150, -.24, .040), node+(.004, 0, 0), 52, 6, node)
        F(1.72, (.95, -2.7, .55), (0, 0, .10), 40, 2.0); F(START-.05, (.30, -3.1, .30), (.0, 0, .02), 40, 2.0)
        F(HOPS[1]['t0'], (1.45, -4.1, -.65), (.08, 0, -.52), 40, 2.0); F(HOPS[4]['t0'], (.5, -4.4, -.95), (.20, 0, -.66), 40, 2.0); F(HOPS[6]['t0'], (-.6, -4.5, -.60), (.34, 0, -.58), 40, 2.0); F(HOPS[7]['t0']+.05, (-.1, -4.9, -.80), (.46, 0, -.62), 40, 2.0)
        A(LAND+.1, (X(26), -5.0, .95), (X(27.2), 0, 1.15), 40, 2.0); A(LEAP-.1, (X(27.2), -4.9, .60), (X(27.2), 0, 1.20), 40, 2.0)
        A(LEAP+.50, (X(29)+.9, -4.1, 1.35), (X(28.4), 0, 1.85), 40, 1.8); A(T0, (X(29)+2.1, -3.1, 2.0), (X(28.7), 0, 1.66), 40, 1.8)
        if TURM:                                                                                 # nah am Turm entlang nach oben, wie in der Vorlage
            for dt, x, y, z, tx, tz, lens in ((0.3, 1.15, -2.95, 1.55, 0.02, 0.72, 38), (1.05, 0.8, -2.95, 1.62, 0, 0.84, 38), (1.85, -0.45, -2.85, 1.55, 0, 1.0, 40), (2.65, -0.8, -2.85, 1.3, 0, 1.26, 40), (3.45, -0.6, -4.33, 1.98, 0, 1.42, 40)): A(S0+dt, (X(29)+x, y, z), (X(29)+tx, 0, tz), lens, 3.2, (X(29), -.32, tz))
            A(S0+3.78, (X(29)-1.0, -7.4, 1.95), (X(29)-.66, 0, 1.50), 38.5, 3.4, (X(29)-1.2, -.2, 1.6))      # Rückzug weich einleiten
        else: A(T0+.42, (X(29)+3.2, -3.9, 2.4), (X(26.5), 0, 1.3), 38, 2.4, (X(25), 0, 1.5))
        A(JUMP+.1, (X(27), -14, 1.9), (X(21.5), 0, 1.7), 34, 4, (mid, 0, 1.5)); A(LANDED+.1, (X(16.5), -20.2, 2.0), (mid, 0, 2.10), 28.4, 5, (mid, 0, 2)); A(END, (mid, -19.6, 2.1), (mid, 0, 2.15), 28.8, 5, (mid, 0, 2))
    return K
def path(tall, frames):
    K = keys(tall); V = lambda x: np.array(x, float); out = []
    # alles in absolute Punkte umrechnen: mitlaufende Schlüssel bekommen den Heldenort je Bild
    for f in frames:
        t = f/FPS; h = hero_smooth(t); kp, kt, kf = [], [], []
        for (tk, p, tg, lens, fs, fol, foc) in K:
            kp.append((tk, V(p)+fol*h)); kt.append((tk, V(tg)+fol*h)); hh = V(hero(t)[0].translation)+(0, -D, .2); kf.append((tk, hh if foc is None else V(foc)))
        pos, tgt, foc = hermite(kp, t), hermite(kt, t), hermite(kf, t); lens = math.exp(hermite([(k[0], np.array(math.log(k[3]))) for k in K], t)); fs = math.exp(hermite([(k[0], np.array(math.log(k[4]))) for k in K], t))
        a = .0045*ss(t, 1.2, 2)*(1-.75*ss(t, T0, LANDED)); pos = pos+V((math.sin(t*2.1)+.5*math.sin(t*4.7+1), .4*math.sin(t*1.7+2), math.sin(t*2.6+.5)+.4*math.sin(t*5.3)))*a*2.2     # ruhige Hand
        for tt, amp in ((T0, .020), (LANDED+.10, .05)): x = t-tt; pos = pos+V((.3*math.sin(x*61), 0, math.sin(x*47)))*amp*math.exp(-7*x)*(x > 0)
        q = (Vector(tgt)-Vector(pos)).to_track_quat('-Z', 'Y'); fwd = (Vector(tgt)-Vector(pos)).normalized(); out.append((Vector(pos), q, lens, fs, max(.05, (Vector(foc)-Vector(pos)).dot(fwd))))
    return out
def bake_camera(name, tall, frames):
    c = bpy.data.cameras.new(name); o = bpy.data.objects.new(name, c); C.scene.collection.objects.link(o); o.rotation_mode = 'QUATERNION'; c.sensor_width = 36; c.sensor_height = 36; c.sensor_fit = 'VERTICAL' if tall else 'HORIZONTAL'; c.clip_start = .02; c.clip_end = 200; c.dof.use_dof = True; c.dof.aperture_blades = 9
    P_ = path(tall, frames); bake(o, [Matrix.Translation(p) @ q.to_matrix().to_4x4() for p, q, *_ in P_], frames)
    curves(c, {('lens', 0): [k[2] for k in P_], ('dof.aperture_fstop', 0): [k[3] for k in P_], ('dof.focus_distance', 0): [k[4] for k in P_]}, frames); return o
