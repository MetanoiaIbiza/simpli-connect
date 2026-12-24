"""Ablauf: alle Bewegungen als Funktionen der Zeit (Sekunden), dazu die Ereignisse für den Ton."""
from scene import *
TURM = os.environ.get('TURM', '80'); TURM = '' if TURM == '0' else TURM; TURM_ZEIT = 3.54
G = 30.; TOP = lambda r: Y0+r*P+CAP
PADS = [(3, 5, 0), (6, 5, 1), (9, 5, 2), (12, 4, 2), (15, 5, 2), (18, 5, 3), (21, 5, 3), (24, 5, 4), (26.16, 1, 4)]     # (Einheit, Reihen darunter, Buchstabe)
BASE = Y0+5*P+LOW+CAP                               # SIMPLI steht am Ende auf CONNECT
EV = []
def ev(t, kind, **k): EV.append(dict(t=round(t, 4), kind=kind, **k))

# --- Zeitplan ---
BORN = 1.78; WAKE = 1.95; START = 2.62; CONTACT = .085
HOPS = []; t = START
for k in range(len(PADS)-1):
    (ua, ra, la), (ub, rb, lb) = PADS[k], PADS[k+1]; za, zb = TOP(ra), TOP(rb); up = max(0, zb-za)+(.30 if k < 7 else .20)
    tu = math.sqrt(2*up/G); td = math.sqrt(2*(up+za-zb)/G); HOPS.append(dict(t0=t, tu=tu, a=tu+td, ua=ua, ub=ub, za=za, zb=zb, lb=lb, rb=rb, up=up)); t += tu+td
    ev(t, 'hop', k=k, u=ub, last=k == 7); LAND = t; t += CONTACT
LEAP = LAND+1.16; AIR = 1.02; T0 = LEAP+AIR         # Sprung in die Lücke, Einrasten
DOT = LAND+.12; ev(DOT, 'dot'); ev(LEAP, 'leap'); ev(T0, 'dock')
WAVE_T = .72; WAVE_R = 12.4
SHOW = TURM_ZEIT if TURM else 0.                    # Funktionsturm: so viel länger bleibt SIMPLI nach dem Einrasten stehen
JUMP = T0+.98+SHOW; GW = 17.; WUP = BASE+.50; WTU = math.sqrt(2*WUP/GW); WTD = math.sqrt(2*.50/GW); WAIR = WTU+WTD; LAG = .042
LANDED = JUMP+WAIR; END_LAND = LANDED+5*LAG
WINK = END_LAND+.78; END = WINK+1.05
ev(JUMP, 'jump'); 
for i in range(6): ev(LANDED+(5-i)*LAG, 'land', i=i)
ev(WINK, 'wink'); ev(END, 'end')

# --- der Funktionsturm: letztes I, von unten nach oben, oben sitzt der Held mit seiner Klappe ---
# Vorlage: grüner Tower in farbwechsel-studio.mp4 (80 x 200 cm): von unten nach oben geht jede Funktion einmal auf und wieder zu, während die nächste schon beginnt
TURM_ART = {'80': ['schublade', 'doppel', 'tueren', 'klappeoben'], '40': ['schloss', 'offen', 'tuerr', 'tuerl']}.get(TURM, []); S0 = T0+.42; AUF, ZU = .42, .34
# (Reihe, Front): (auf, zu) in Sekunden ab S0. Reihe 4 ist der Held; seine Klappe geht erst auf, wenn die Klappe darunter wieder zu ist, offen stießen beide zusammen
TURM_PLAN = {'80': {(0, 0): (0, .80), (1, 0): (.52, 1.22), (1, 1): (.98, 1.66), (2, 0): (1.50, 2.30), (2, 1): (1.56, 2.34), (3, 0): (2.14, 2.86), (4, 0): (3.02, 3.76)}, '40': {(0, 0): (0, .95), (2, 1): (.85, 1.80), (3, 0): (1.75, 2.70), (4, 0): (2.75, 3.76)}}.get(TURM, {})
TURM_AUF = {q: S0+a for q, (a, z) in TURM_PLAN.items()}; TURM_ZU = {q: S0+z for q, (a, z) in TURM_PLAN.items()}
def turm_v(r, k, t):
    """Öffnung 0..1 der Front k in Reihe r"""
    if (r, k) not in TURM_AUF or not TURM: return 0.
    a, z = TURM_AUF[r, k], TURM_ZU[r, k]; x = t-a-AUF*.72; return s5(t, a, a+AUF)*(1-s5(t, z, z+ZU))+(0 if x <= 0 else .030*math.exp(-9*x)*math.sin(x*26))*(1-ss(t, z-.1, z))
if TURM:
    for q, t in TURM_AUF.items(): ev(t, 'auf', r=q[0], k=q[1], art='klappe' if q[0] == 4 else TURM_ART[q[0]]); ev(TURM_ZU[q]+ZU, 'zu', r=q[0], k=q[1], art='klappe' if q[0] == 4 else TURM_ART[q[0]])

def burst(x, a, d=.30):
    if x <= 0 or x > d*1.5: return 0.
    return a*math.sin(PI*x/d)**.8 if x < d else a*.2*math.sin(PI*(x-d)/(d*.5))
def ring(x, a, f=5.2, k=9.):
    """gedämpfte Feder, beginnt mit Stauchung"""
    return 0. if x <= 0 else -a*math.exp(-k*x)*math.sin(2*PI*f*x)*1.35
def squash(sz): return Sc(1/math.sqrt(sz), 1/math.sqrt(sz), sz)

# --- Buchstaben von SIMPLI ---
LET, WID = place(SIMPLI)
CEN = [X(x0+w/2) for (_, x0, _), (_, w, _) in zip(LET, SIMPLI)]
def letter_z(i, t):
    x = t-(JUMP+(5-i)*LAG)
    if x <= 0: return 0.
    if x < WTU: return WUP-GW*(WTU-x)**2/2
    if x < WAIR: return WUP-GW*(x-WTU)**2/2
    return BASE
def letter(i, t):
    """Lage des Buchstabens in der Welt: Hocke, Sprung, Landung, Druck beim Aufkommen des Helden"""
    j = JUMP+(5-i)*LAG; sz = 1.; tilt = 0.
    for h in HOPS:
        if h['lb'] == i: sz += ring(t-(h['t0']+h['a']), .028 if h['rb'] > 1 else .012)
    if i == 5: sz += ring(t-T0, .06, 4.6, 8)
    if i == 4: sz += ring(t-LEAP, -.012)
    c = ss(t, j-.34, j-.07)
    if t < j: sz -= .085*c*(1-ss(t, j-.07, j))-.05*ss(t, j-.07, j)
    elif t < j+WAIR: x = (t-j)/WAIR; sz += .05*(1-ss(x, 0, .55))+.03*ss(x, .75, 1); tilt = math.radians(1.6)*math.sin(2*PI*x)*(1 if i % 2 else -1)
    else: sz += ring(t-j-WAIR, .075, 4.4, 8.5)
    return T(CEN[i], 0, letter_z(i, t)) @ Ry(tilt) @ squash(sz) @ T(-CEN[i], 0, 0)
def wave_r(t): return -1. if t < T0 else WAVE_R*((t-T0+.02)/WAVE_T)**1.2
def wave_at(d): return T0-.02+WAVE_T*(d/WAVE_R)**(1/1.2)

def flap_simpli(i, r, u, t, seed):
    v = 0.
    for h in HOPS:
        if h['lb'] == i and abs(u-h['ub']) < 2.6 and r < h['rb']: dl = h['rb']-1-r; v = max(v, burst(t-(h['t0']+h['a'])-.02-dl*.05, .30*.72**dl))
    d = math.hypot(X(u)-X(29), (r-4)*P); v = max(v, burst(t-wave_at(d)+.05, .62, .42))
    v = max(v, burst(t-(JUMP+(5-i)*LAG+WAIR)-seed*.05, .20+.10*seed, .28)); return v

# --- der Held ---
def edge_tilt(a, half=.38):
    """Kippen um die untere linke (a>0) oder rechte Kante"""
    s = -1 if a > 0 else 1; return T(s*half, 0, 0) @ Ry(-a) @ T(-s*half, 0, 0)
def clear(m):
    """hält den Helden aus dem Stamm des L heraus: so weit nach rechts, dass keine Ecke hineinragt"""
    lo = min((m @ Vector((x, y, z)))[0] for x in (-.38, .38) for y in (-D, D) for z in (0, P)); return T(max(0, X(25)+.004-lo), 0, 0) @ m
def hero(t):
    """(Lage in der Welt, Klappe 0..1)"""
    u, r, _ = PADS[0]; z = TOP(5)
    if t < START:                                     # wacht auf: Blinzeln, strecken, umsehen
        x = t-WAKE; sz = 1+ring(t-BORN, .05, 5, 9); v = 0; yaw = tilt = 0.
        v = max(burst(x-.04, .16, .16), burst(x-.26, .30, .22)); sz += .05*math.sin(PI*clamp((x-.05)/.42)); yaw = math.radians(-15)*(ss(x, .06, .22)-ss(x, .40, .56)); tilt = math.radians(5)*(ss(x, .24, .36)-ss(x, .46, .58))
        c = ss(t, START-.17, START-.03); sz -= .17*c*(1-ss(t, START-.03, START))
        return T(X(u), 0, z) @ edge_tilt(tilt) @ Rz(yaw) @ squash(sz), v
    for k, h in enumerate(HOPS):
        x = t-h['t0']; n = HOPS[k+1]['t0'] if k+1 < len(HOPS) else LAND+.085
        if x < h['a']:
            q = x/h['a']; z = h['za']+h['up']-G*(h['tu']-x)**2/2; vz = abs(h['tu']-x)*G; sz = 1+min(.09, .012*vz)
            big = k == 7; th = math.radians(13 if not big else 20)*math.sin(2*PI*q**.85); yaw = math.radians(13)*math.sin(PI*q)*(1 if k % 2 else -.55)
            v = (.05+.42*ss(q, .45, .8))*(1-ss(q, .93, 1.)) if not big else .62*ss(q, .3, .6)*(1-ss(q, .94, 1))
            xx = X(mix(h['ua'], h['ub'], q)) if not big else mix(X(h['ua']), X(h['ub'])+.05*math.sin(PI*q), 1-(1-min(1, q/.55))**2)      # erst über die Kante, dann fallen
            return T(xx, 0, z) @ T(0, 0, .2) @ Ry(-th) @ T(0, 0, -.2) @ Rz(yaw) @ squash(sz), v
        if t < n:
            q = (t-h['t0']-h['a'])/(n-h['t0']-h['a']); a = .15 if k < 7 else .24; return T(X(h['ub']), 0, h['zb']) @ squash(1-a*math.sin(PI*q)), .06*math.sin(PI*q)
    if t < LEAP:                                      # sieht die Lücke, sieht dich an, geht in die Hocke
        x = t-LAND; u, r, _ = PADS[-1]; sz = 1-ring(x-.085, -.05, 4.8, 8)
        tilt = math.radians(12)*(s5(x, .20, .40)-s5(x, .62, .76)); tilt += math.radians(2.6)*math.sin(2*PI*(x-.42)*7)*ss(x, .42, .46)*(1-ss(x, .56, .62)); yaw = math.radians(20)*(s5(x, .16, .36)-s5(x, .60, .76))-math.radians(9)*(s5(x, .60, .76)-s5(x, .92, 1.02))
        v = max(.20*(ss(x, .24, .34)-ss(x, .56, .64)), burst(x-.74, .26, .17)); c = s5(x, .86, 1.06); g = ss(x, 1.10, 1.16); sz -= .27*c*(1-g)-.06*g
        return clear(T(X(u), 0, TOP(r)) @ edge_tilt(tilt) @ Rz(yaw) @ squash(sz)), v
    if t < T0:                                        # großer Sprung, in der Mitte fast angehalten
        s = (t-LEAP)/AIR; q = s+.135*math.sin(2*PI*s); za, zd, za2 = TOP(1), 4*P, 4*P+.80; ta = .60
        z = za2-(za2-za)*((ta-q)/ta)**2 if q < ta else za2-(za2-zd)*((q-ta)/(1-ta))**2; x = mix(X(PADS[-1][0]), X(29), ss(q, 0, .80)); yaw = 2*PI*s5(q, .04, .66)
        th = math.radians(12)*math.sin(2*PI*q)*(1-q); sz = 1+.07*(1-ss(q, .05, .4))+.05*ss(q, .8, 1.); v = .70*ss(q, .18, .5)*(1-ss(q, .80, .985))
        return T(x, 0, z) @ T(0, 0, .2) @ Ry(-th) @ T(0, 0, -.2) @ Rz(yaw) @ squash(sz), v
    v = max(turm_v(4, 0, t) if TURM else burst(t-T0-.10, .34, .30), burst(t-(JUMP+WAIR)-.02, .30, .28)); x = t-WINK; v = max(v, .60*(ss(x, 0, .13)-ss(x, .30, .38)), burst(x-.44, .10, .12)); b = -.07*(ss(x, -.12, 0)-ss(x, 0, .10))+.09*(ss(x, 0, .12)-ss(x, .30, .42))
    return letter(5, t) @ T(X(29), 0, 4*P) @ squash(1+b), v

# --- Geburt des Helden: letzte Schraube zuerst in Nahaufnahme, dann alles auf einmal ---
_B = {}
def birth(p, k):
    """(Einrastzeit, Flugdauer, Startversatz, Startdrehung), je Leiter nur einmal"""
    if p.kind == 'ladder':
        if p.cell not in _B: _B[p.cell] = birth1(p)
        return _B[p.cell]
    return birth1(p)
def birth1(p):
    x, y, z = p.m.translation; kd = p.kind; r = rnd.random; s = 1 if x > .01 else -1
    if kd == 'ladder' and x > 0: return None
    if kd == 'rail' and y < 0 and z > .2: return (.60, .60, Vector((-.34, 0, 0)), Quaternion())
    if kd == 'screw' and y < 0 and z > .2 and x > 0: return (1.10, .62, Vector((.17, -.0, 0)), Quaternion((1, 0, 0), 26))
    d = {'ladder': 1.26, 'rail': 1.24, 'shelf': 1.38, 'back': 1.36, 'wall': 1.42, 'side': 1.50, 'screw': 1.62, 'front': 1.78}[kd]+r()*.07*(kd != 'front')
    o = {'ladder': (-1.5, .1, .5), 'rail': (-1.4*(1 if r() > .4 else -1), 0, .25), 'shelf': (-.2, .5, 1.5 if z > .2 else -.0), 'back': (.3, 1.6, .5), 'wall': (.15*s, .9, 1.0), 'side': (.55*s, 1.1, .5), 'screw': (.4*s, 0, 0), 'front': (-.55, -.85, .55)}[kd]
    if kd == 'shelf' and z < .2: o = (-1.3, .2, .1)
    ax = Vector((r()-.5, r()-.5, r()-.5)).normalized(); a = 1.5 if kd not in ('screw',) else 0; q = Quaternion(ax, a) if kd != 'screw' else Quaternion((1, 0, 0), 30*s)
    return (d, .62 if kd != 'screw' else .34, Vector(o), q)
def fly(m, b, t, pivot=None):
    """Flug zur Ruhelage m: Bogen, letzte Strecke gerade ins Gewinde. pivot: starr mit einem anderen Teil fliegen"""
    if b is None: return m
    if pivot: return fly(pivot, b, t) @ pivot.inverted() @ m
    td, dur, off, q = b; x = (t-(td-dur))/dur
    if x >= 1: return m
    if x <= 0: return m @ I4 if False else Matrix.Translation(m.translation+off) @ (q @ m.to_quaternion()).to_matrix().to_4x4() @ Sc(1e-4, 1e-4, 1e-4)
    e = 1-(1-x)**2.6; w = ss(x, 0, .22); rot = Quaternion().slerp(q, 1-ss(x, .1, .92)) if q.angle < 3 else Quaternion(q.axis, q.angle*(1-e))
    pos = m.translation+off*(1-e); return Matrix.Translation(pos) @ (rot @ m.to_quaternion()).to_matrix().to_4x4() @ Sc(w, w, w)

# --- CONNECT baut sich im Sprung zusammen ---
def assemble(p, beam=False):
    """Zuerst schwingt jede Leiter als ganzes Teil ein, sobald SIMPLI hoch genug ist, dann Stangen, Flächen, Schrauben und Fronten"""
    x, y, z = p.m.translation; r = rnd.random; kd = p.kind; row = p.cell[0] if p.cell else 5; side = 1 if x > X(15) else -1
    up = JUMP+(5-clamp(x/X(30)*6-.5, 0, 5))*LAG+(.08 if beam else 0)
    if kd == 'ladder': return (up+.38+r()*.035, .56+.06*r(), Vector((side*(1.6+2.2*r()), (-1 if r() < .6 else 1)*(1.6+2.4*r()), .10+.35*r())), Quaternion(Vector(((r()-.5)*.5, (r()-.5)*.5, side)).normalized(), 1.3+1.1*r()))
    td = up+.43+{'rail': 0, 'shelf': .05, 'back': .06, 'wall': .05, 'side': .08, 'screw': .10, 'front': .14}[kd]+row*.016+r()*.04; a = r()*2*PI
    o = {'front': Vector((side*(1+2*r()), -5.5-2.5*r(), .4+1.6*r())), 'back': Vector((side*2*r(), 5+2*r(), 1.5*r()))}.get(kd) or Vector((side*(2.5+4*r()), (r()-.5)*7, .4+2.4*r()))
    return (td, .46+.10*r(), o, Quaternion(Vector((r()-.5, r()-.5, r()-.5)).normalized(), 1.2+1.4*r()))
def flap_connect(t, seed, x): return burst(t-(LANDED+(5-x*5)*LAG)-.02-seed*.07, .16+.14*seed, .27)
if __name__ == '__main__':
    print('START %.2f LAND %.2f LEAP %.2f T0 %.2f JUMP %.2f LANDED %.2f WINK %.2f END %.2f' % (START, LAND, LEAP, T0, JUMP, LANDED, WINK, END), 'Bilder', END*FPS)
