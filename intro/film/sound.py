"""Ton zum Logo-Intro, vollständig berechnet (keine fremden Aufnahmen). Zeiten kommen aus events.json."""
import json, os, sys, wave, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
HERE = os.path.dirname(os.path.abspath(__file__)); E = json.load(open(HERE+'/events.json')); EV = E['events']; SR = 48000; END = E['end']; CUT = E['frames']/E['fps']; TAIL = 2.8; N = int((CUT+TAIL)*SR); dry = np.zeros((N+SR*4, 2)); wet = np.zeros_like(dry); R = np.random.default_rng(7)
tm = lambda d: np.arange(int(d*SR))/SR
hz = lambda n: 440*2**((n-69)/12)
at = lambda k: [e['t'] for e in EV if e['kind'] == k]
def filt(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(o, hi, 'low', fs=SR, output='sos'), x)
    return x
def put(x, t, g=1., pan=0., rev=.25):
    i = int(t*SR); 
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), len(dry)-i); a = (pan+1)*np.pi/4; s = np.stack([x[:n]*np.cos(a), x[:n]*np.sin(a)], 1)*g*1.2; dry[i:i+n] += s; wet[i:i+n] += s*rev
def env(t, a, d): return np.minimum(1, t/a)*np.exp(-np.maximum(0, t-a)/d)
def click(size=1., bright=1., seed=0):
    """Rohr auf Verbinder: kurzer Knacks, dann metallisches Nachklingen"""
    r = np.random.default_rng(seed); t = tm(.35); y = filt(r.standard_normal(len(t)), 1800, 11000)*np.exp(-t/.0035)*.9
    for f, a, d in ((1720, .30, .030), (2680, .34, .045), (4130, .26, .034), (6240, .17, .022), (8800, .10, .014)): y += a*np.sin(2*np.pi*f/size*(1+.012*r.standard_normal())*t+r.random()*6)*np.exp(-t/(d*size))*bright
    return y+np.sin(2*np.pi*190/size*t)*np.exp(-t/.018)*.5
def thud(f=70, d=.16, g=1., noise=.35):
    t = tm(d*6); return g*np.sin(2*np.pi*(f*t+f*.55*.03*(1-np.exp(-t/.03))))*np.exp(-t/d)*np.minimum(1, t/.002)+noise*filt(R.standard_normal(len(t)), 90, 900)*np.exp(-t/.030)
def wood(n, g=1., d=.34):
    """Marimba: Grundton, 4. und 10. Teilton"""
    t = tm(1.6); f = hz(n); return g*(np.sin(2*np.pi*f*t)*np.exp(-t/d)+.28*np.sin(2*np.pi*f*3.99*t)*np.exp(-t/(d*.28))+.09*np.sin(2*np.pi*f*10.1*t)*np.exp(-t/(d*.09))+.12*filt(R.standard_normal(len(t)), 600, 5000)*np.exp(-t/.006))*np.minimum(1, t/.0012)
def bell(n, d=1.1, g=1.):
    t = tm(d*4); f = hz(n); return g*sum(a*np.sin(2*np.pi*f*k*t+k)*np.exp(-t/(d*q)) for k, a, q in ((1, .6, 1), (2.001, .28, .6), (3.01, .13, .4), (5.42, .08, .2)))*np.minimum(1, t/.002)
def whoosh(d, f0, f1, peak=.55, bw=1.6, seed=0):
    r = np.random.default_rng(seed); n = int(d*SR); x = r.standard_normal(n+4096); out = np.zeros(n); B = 1024; w = np.hanning(2*B); fr = np.fft.rfftfreq(2*B, 1/SR)
    for i in range(0, n-2*B, B): q = i/n; fc = f0*(f1/f0)**q; m = np.exp(-(np.log2(np.maximum(fr, 20)/fc)/bw*2)**2); out[i:i+2*B] += np.fft.irfft(np.fft.rfft(x[i:i+2*B]*w)*m)*w
    q = np.arange(n)/n; e = np.where(q < peak, (q/peak)**2.2, np.clip((1-q)/(1-peak), 0, 1)**1.6); return out*e*3.
def chirp(f0, f1, d, g=1., vib=0.):
    """kleine Stimme des Helden: Quietschen des Scharniers, freundlich"""
    t = tm(d); q = t/d; f = f0*(f1/f0)**(q*q*(3-2*q))*(1+vib*np.sin(2*np.pi*22*t)); p = 2*np.pi*np.cumsum(f)/SR; return g*(np.sin(p)+.32*np.sin(2*p+.4)+.14*np.sin(3*p))*np.sin(np.pi*np.clip(q, 0, 1))**.6
def pad(notes, d, a, rl, hi=1500, seed=0):
    r = np.random.default_rng(seed); t = tm(d); y = np.zeros((len(t), 2))
    for n in notes:
        for k in range(5): f = hz(n)*(1+.0032*(k-2)); p = r.random()*6.28; s = sum(np.sin(2*np.pi*f*h*t+p*h)/h**1.25 for h in range(1, 9)); pn = (k-2)/2.6; y[:, 0] += s*(1-pn)/2; y[:, 1] += s*(1+pn)/2
    e = np.minimum(1, t/a)**1.5*np.clip((d-t)/rl, 0, 1)**1.4; return np.stack([filt(y[:, c], 60, hi) for c in (0, 1)], 1)/len(notes)/3*e[:, None]
def padput(x, t, g, rev=.5): i = int(t*SR); n = min(len(x), len(dry)-i); dry[i:i+n] += x[:n]*g; wet[i:i+n] += x[:n]*g*rev

hops, dot, leap, dock, jump, wink = at('hop'), at('dot')[0], at('leap')[0], at('dock')[0], at('jump')[0], at('wink')[0]; lands = sorted((e['t'], e['i']) for e in EV if e['kind'] == 'land'); first = lands[0][0]
# 1 Nahaufnahme: Rohr gleitet heran, rastet ein, Schraube dreht sich fest
padput(pad((38, 45, 50), 3.2, .5, 1.6, 700, 1), 0, .16); put(whoosh(.56, 900, 3200, .85, 1.1, 2), .0, .10, -.5, .4); put(click(1.15, 1, 3), .53, .62, .05, .5); put(thud(120, .05, .6), .53, .5, 0, .3)
SIM = [(.30+.05*k, 1.42+.05*k) for k in range(6)]; CON = [(.38+.05*k, 1.50+.05*k) for k in range(7)]      # (Start, Ankunft) je Buchstabe nach dem Filmende
for k in range(17): q = k/16; put(click(.62-.10*q, .5, 40+k)[:int(.03*SR)]*np.hanning(int(.03*SR)*2)[int(.03*SR):], .66+.42*(1-(1-q)**1.35), .10+.10*q, .25-.2*q, .25)
put(click(.8, 1.2, 9), 1.10, .55, .02, .5); put(bell(86, .5), 1.10, .05, 0, .6)
# 2 der Held setzt sich zusammen
for k in range(13): q = k/12; put(click(1.25-.55*q+.15*R.random(), .9, 60+k), 1.24+.40*q**.9+.012*R.random(), .20+.12*q, R.uniform(-.6, .6), .35)
put(whoosh(.6, 500, 2600, .8, 1.5, 5), 1.16, .16, .2, .4); put(thud(105, .10), 1.78, .80, 0, .3); put(click(1.5, .8, 77), 1.78, .55, 0, .4); put(wood(62, .5), 1.78, .30, 0, .5)
put(chirp(620, 980, .11), 1.99, .085, 0, .5); put(chirp(760, 1420, .17, 1, .02), 2.21, .10, 0, .5)          # Blinzeln
# 3 die Hüpfer: Melodie in D, der letzte fällt tief
tune = (74, 76, 71, 78, 81, 83, 86, 62)
for k, (t, n) in enumerate(zip(hops, tune)):
    p = -.45+.12*k; put(whoosh(.24, 700, 1900, .4, 1.2, 20+k), t-.35 if k < 7 else t-.46, .07, p-.08, .3); put(chirp(330+22*k, 560+30*k, .07), (t-.36) if k < 7 else t-.50, .035, p, .3)
    put(wood(n, 1, .30), t, .36, p, .55); put(wood(n-12, 1, .24), t, .16, p, .4); put(thud(92, .07), t, .42 if k < 7 else .85, p, .22); put(click(1.35, .55, 100+k), t+.004, .16, p, .35)
    for j in range(3): put(click(1.6-.2*j, .4, 130+k*3+j), t+.05+.05*j, .045, p, .3)
for j, n in enumerate((50, 57, 66)): put(wood(n, 1, .5), hops[7]+.03*j, .20, .4, .5)
padput(pad((50, 57, 62, 66), hops[6]-1.7, .4, .5, 900, 4), 2.3, .07)
# 4 die Lücke: der Punkt leuchtet, der Held schaut hin
put(bell(93, 1.0), dot, .13, .45, .8); put(bell(100, .8), dot+.07, .06, .5, .8); put(chirp(520, 900, .16, 1, .03), dot+.12, .09, .3, .5); put(chirp(900, 700, .09), dot+.36, .06, .3, .5); put(chirp(700, 1350, .13), dot+.52, .09, .3, .5)
padput(pad((45, 52, 57, 61), leap-hops[7]+.2, .5, .4, 800, 5), hops[7]+.1, .10); put(whoosh(.30, 260, 420, .8, 1.0, 31), leap-.30, .10, .3, .3)
# 5 der große Sprung: Zeit fast angehalten, dann einrasten
put(chirp(420, 1500, .20), leap, .08, .3, .6); put(whoosh(.45, 500, 3200, .3, 1.4, 33), leap-.02, .30, .3, .5); air = dock-leap
r = whoosh(air+.02, 240, 5200, .97, 1.5, 34); put(r, leap, .20, 0, .5); padput(pad((57, 61, 64, 69, 71), air+.05, air*.9, .05, 2600, 6), leap, .20, .7)
for q in (.36, .58): put(thud(55, .11, 1, .05), leap+air*q, .45, 0, .3); put(wood(69, 1, .10), leap+air*q, .14, 0, .5)
put(click(1.7, 1, 200), dock, 1.0, .1, .5); put(click(.95, 1.2, 201), dock+.055, .75, .1, .5); put(thud(54, .30), dock, 1.25, 0, .25); put(thud(110, .10), dock, .7, 0, .3)
# 6 die gelbe Welle: Akkord, Klappen laufen nach links weg
padput(pad((38, 50, 57, 62, 66, 69), first-dock+.2, .03, .45, 2400, 7), dock, .58, .6)
for j, n in enumerate((62, 66, 69, 74, 78, 81, 86, 90)): put(bell(n, .7), dock+.055*j, .17, .5-.14*j, .7)
for k in range(26): q = k/25; put(click(1.6-.5*R.random(), .5, 220+k), dock+.05+.62*q**.85, .12*(1-.45*q), .5-1.2*q, .4)
put(whoosh(.85, 4200, 900, .2, 1.4, 36), dock, .16, -.1, .5)
# 6b der Funktionsturm: jede Front hat ihr Geräusch und einen Ton, die Melodie steigt mit der Kamera nach oben
auf = sorted((e['t'], e['art'], e['k']) for e in EV if e['kind'] == 'auf'); zu = sorted((e['t'], e['art'], e['k']) for e in EV if e['kind'] == 'zu')
for j, (t, art, k) in enumerate(auf):
    if art in ('schublade', 'doppel'): put(whoosh(.40, 380, 1100, .45, 1.0, 600+j), t, .20, .15, .3); put(click(1.5, .5, 620+j), t+.36, .22, .15, .3); put(thud(125, .05, .7), t+.37, .30, .15, .2)      # Schub rollt aus und schlägt weich an
    elif art in ('tueren', 'tuerl', 'tuerr', 'schloss'): put(click(1.0, .8, 620+j), t, .20, -.15+.3*k, .3); put(whoosh(.34, 600, 1500, .4, 1.2, 600+j), t, .10, -.3+.6*k, .4)
    else: put(click(1.2, .7, 620+j), t, .22, .1, .3); put(whoosh(.42, 500, 1700, .5, 1.3, 600+j), t, .15, .1, .4); put(click(1.8, .4, 640+j), t+.38, .16, .1, .4)
    if k == 0 or art == 'doppel': n = (62, 66, 69, 74, 74, 78, 86)[min(j, 6)]; put(wood(n, 1, .34), t+.10, .30, .1, .5); put(bell(n+12, .7), t+.12, .05, .2, .7)
for j, (t, art, k) in enumerate(zu): put(thud(150, .045, .8), t-.03, .26, .1, .2); put(click(1.4, .6, 660+j), t-.02, .20, .1, .3)
if auf: put(chirp(620, 1240, .15, 1, .02), auf[-1][0]+.20, .08, .2, .5)                                      # der Held macht seine Klappe selbst auf
# 7 alles springt hoch, CONNECT fliegt zusammen
put(whoosh(.36, 220, 380, .85, .9, 41), jump-.34, .16, 0, .3); put(thud(60, .16), jump, .6, 0, .3); put(thud(180, .06, 1, .8), jump, .55, 0, .3); put(whoosh(first-jump-.02, 600, 3000, .28, 1.7, 42), jump-.06, .55, 0, .4)
for k in range(90): q = R.random()**.8; put(click(.8+.8*R.random(), .8, 300+k), jump+.04+.60*q, .09+.09*q, R.uniform(-.9, .9), .4)
for j, n in enumerate((62, 64, 66, 69, 71, 74, 76, 78)): put(wood(n, 1, .2), jump+.24+j*.048, .15+.02*j, -.7+.2*j, .5)
# 8 Landung Buchstabe für Buchstabe, Schlussakkord
for k, (t, i) in enumerate(lands): put(thud(78-3*k, .15), t, .62, .6-.24*(5-i), .25); put(click(1.7, .8, 400+k), t, .34, -.6+.24*i, .4); put(wood((74, 78, 81, 86, 90, 93)[k], 1, .5), t, .26, -.6+.24*i, .6)
last = lands[-1][0]; put(thud(36.71, .45), last, .8, 0, .2); put(thud(73.42, .35), last, .5, 0, .2); padput(pad((38, 45, 50, 57, 62, 66, 69, 76), END-first+1.4, .05, 1.9, 2100, 8), first, .46, .7)
for j, n in enumerate((62, 69, 74, 78, 81, 86)): put(bell(n, 1.3), last+.02*j, .085, -.4+.16*j, .8)
# 9 Zwinkern
put(chirp(900, 1560, .10), wink, .10, .5, .5); put(chirp(1500, 1050, .09), wink+.30, .06, .5, .5); put(bell(98, .9), wink+.13, .11, .5, .9); put(bell(105, .7), wink+.18, .05, .6, .9)
# 10 Übergang zur Seite: Kamera zieht zurück, die Buchstaben fliegen ins Logo (Zeiten wie in player/intro.js)
SOLO = 'solo' in sys.argv                             # python sound.py solo: Film allein, ohne Übergang
if not SOLO:
    c = CUT; put(whoosh(1.35, 160, 1500, .50, 1.7, 51), c+.02, .85, 0, .5); put(whoosh(1.10, 2600, 700, .45, 1.3, 52), c+.55, .22, -.4, .5); padput(pad((50, 57, 62, 66, 69), 2.5, .9, 1.1, 1700, 9), c, .34, .7)
    for k in range(7):                                  # beide Zeilen lösen sich von links nach rechts
        for w_, (row, n) in enumerate(((SIM, (74, 76, 78, 81, 83, 86, 0)), (CON, (62, 64, 66, 69, 71, 74, 78)))):
            if k < len(row): a, b = row[k]; put(wood(n[k], 1, .16), c+a, .17, -.5+.16*k, .6); put(click(1.7+.05*k, .35, 500+10*k+w_), c+b, .15, -.55+.03*k, .5)
    put(thud(73.42, .16), c+2.06, .42, -.4, .3); put(click(1.5, .6, 520), c+2.06, .20, -.4, .5); put(bell(86, 1.0), c+2.06, .10, -.4, .9); put(bell(93, .9), c+2.12, .07, -.3, .9)
# Raum, Mischung
t = tm(2.6); ir = np.stack([filt(R.standard_normal(len(t))*np.exp(-t/.42), 180, 6500) for _ in (0, 1)], 1); ir[:int(.012*SR)] = 0; ir /= np.sqrt((ir**2).sum(0)); mix = dry+.62*np.stack([fftconvolve(wet[:, c], ir[:, c])[:len(dry)] for c in (0, 1)], 1)
mix = mix[:N]; mix = np.stack([filt(mix[:, c], 28) for c in (0, 1)], 1); mix *= .92/np.quantile(np.abs(mix), .9992); mix = np.tanh(mix*1.05)/np.tanh(1.05)*.92; mix *= .93/np.abs(mix).max()
g = int(CUT*SR); f = int(.75*SR); h = int(.10*SR); duck = np.ones(N); duck[g-f:g] = 1-.9*(np.linspace(0, 1, f)**1.6); duck[g:g+h] = np.linspace(.1, 1, h)
mix *= 1 if SOLO else duck[:, None]; f = int(.55*SR); mix[-f:] *= (np.linspace(1, 0, f)**1.4)[:, None]; mix[:240] *= np.linspace(0, 1, 240)[:, None]
w = wave.open(HERE+('/ton_solo.wav' if SOLO else '/ton.wav'), 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype('<i2').tobytes()); w.close()
rms = [round(20*np.log10(np.sqrt((mix[int(a*SR):int((a+.5)*SR)]**2).mean())+1e-6), 1) for a in np.arange(0, CUT+TAIL-.5, .5)]; print('Länge', round(N/SR, 2), 'Spitze', round(np.abs(mix).max(), 2), 'Pegel je 0,5 s', rms)
