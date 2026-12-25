"""Schichten für den Übergang aus den Rendern von layers.py: gleiche Nachbearbeitung wie der Film, Schriftzug mit Alpha.
Über das Studio gelegt ergibt der Schriftzug genau das letzte Filmbild.   python plates.py quer|hoch Ziel [Filmende.png]"""
import sys, os, numpy as np, cv2
from PIL import Image
n, dst = sys.argv[1], sys.argv[2]; os.makedirs(dst, exist_ok=True); HERE = os.path.dirname(os.path.abspath(__file__)); L = HERE+'/out/layers/'
rd = lambda f: cv2.imread(f, cv2.IMREAD_UNCHANGED).astype(np.float32)/65535
w, s = rd(L+n+'_wort.png'), rd(L+n+'_studio.png'); H, W = w.shape[:2]; OH, OW = s.shape[:2]; y0, x0 = (OH-H)//2, (OW-W)//2
yy, xx = np.mgrid[0:OH, 0:OW].astype(np.float32); d = np.hypot(((xx-x0)/W-.5)*1.05, (yy-y0)/H-.5); VIG = (1-.36*np.clip((d-.30)/.45, 0, 1)**1.7)[..., None]; k = max(W, H)/1920
def post(im, vig):
    lin = np.power(np.clip(im, 0, 1), 2.2); h, b = im.shape[:2]; q = cv2.resize(lin, (b//4, h//4), interpolation=cv2.INTER_AREA); g = q*np.clip((q.max(2, keepdims=True)-.72)/.28, 0, 1)
    gl = .55*cv2.GaussianBlur(g, (0, 0), 3*k)+.30*cv2.GaussianBlur(g, (0, 0), 11*k)+.15*cv2.GaussianBlur(g, (0, 0), 34*k); lin = (lin+.20*cv2.resize(gl, (b, h), interpolation=cv2.INTER_LINEAR))*vig
    o = np.power(np.clip(lin, 0, None), 1/2.2); return np.clip(np.where(o > .86, .86+.14*np.tanh((o-.86)/.14), o), 0, 1)
V = VIG[y0:y0+H, x0:x0+W]; a = w[..., 3:]; mid = s[y0:y0+H, x0:x0+W, :3]
F = post(w[..., :3]*a+mid*(1-a), V); S = post(s[..., :3], VIG); M = S[y0:y0+H, x0:x0+W]           # F = fertiges Bild, S = Studio ohne Schriftzug
A = np.where(a > .004, a, 0); C = np.clip(np.where(A > 0, (F-(1-A)*M)/np.maximum(A, 1e-3), 0), 0, 1)      # der Lichtschein um die Buchstaben bleibt beim Film und verblasst in der Überblendung
print(n, 'Abweichung mittel', round(float(np.abs(C*A+(1-A)*M-F).mean())*255, 3))
E8 = np.random.default_rng(1).random(S.shape[:2]+(1,))-.5; S8 = np.clip(S*255+E8, 0, 255).round().astype(np.uint8)
leer = rd(L+n+'_leer.png')[..., :3]; leer = post(leer, cv2.resize(VIG[..., 0], leer.shape[1::-1], interpolation=cv2.INTER_AREA)[..., None]); Image.fromarray((np.clip(leer, 0, 1)*255+.5).astype(np.uint8)[..., ::-1]).save(f'{dst}/intro-{n}-leer.webp', quality=86, method=6)
# Farbe unter durchsichtigen Pixeln auslaufen lassen, sonst gibt es beim Verkleinern dunkle Säume
P = np.concatenate([C*A, A], 2); fill = C.copy(); lev = P
for z in (4, 16, 64):
    q = cv2.resize(cv2.resize(P, (W//z, H//z), interpolation=cv2.INTER_AREA), (W, H), interpolation=cv2.INTER_LINEAR); m = (A[..., 0] < .004) & (fill.max(2) == 0) & (q[..., 3] > .01); fill[m] = (q[..., :3]/np.maximum(q[..., 3:], 1e-3))[m]
rgba = np.concatenate([np.clip(fill, 0, 1)[..., ::-1], A], 2); os.makedirs(dst, exist_ok=True)
Image.fromarray((rgba*255+.5).astype(np.uint8), 'RGBA').save(f'{dst}/intro-{n}-wort.webp', quality=88, alpha_quality=92, method=6, exact=True)
Image.fromarray(S8[..., ::-1]).save(f'{dst}/intro-{n}-studio.webp', quality=86, method=6)
for f in ('wort', 'studio', 'leer'): print(f, os.path.getsize(f'{dst}/intro-{n}-{f}.webp')//1024, 'KB')
cv2.imwrite(f'{HERE}/rev/{n}_F.png', (F*255+.5).astype(np.uint8))
if len(sys.argv) > 3: e = cv2.imread(sys.argv[3]).astype(np.float32); e = cv2.resize(e, (W, H)); print('gegen Film', np.abs(e-F*255).mean(), np.abs(cv2.GaussianBlur(e, (0, 0), 6)-cv2.GaussianBlur(F*255, (0, 0), 6)).max())
