"""Nachbearbeitung und Schnitt: Überstrahlung, Vignette, feines Korn, dann Filme fürs Web.
python post.py BILDORDNER NAME BREITE HÖHE [entwurf]"""
import sys, os, glob, subprocess, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
src, name, W, H = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); draft = len(sys.argv) > 5
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE+'/film'; os.makedirs(OUT, exist_ok=True); cv2.setNumThreads(1)
fs = sorted(glob.glob(src+'/*.jpg')+glob.glob(src+'/*.png')); print(len(fs), 'Bilder')
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); d = np.hypot((xx/W-.5)*1.05, (yy/H-.5)*1.0); VIG = (1-.36*np.clip((d-.30)/.45, 0, 1)**1.7)[..., None]
def frame(i):
    im = cv2.imread(fs[i]).astype(np.float32)/255; im = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA if im.shape[1] > W else cv2.INTER_CUBIC) if im.shape[1] != W else im
    lin = np.power(np.clip(im, 0, 1), 2.2); s = cv2.resize(lin, (W//4, H//4), interpolation=cv2.INTER_AREA); b = s*np.clip((s.max(2, keepdims=True)-.72)/.28, 0, 1); k = max(W, H)/1920
    gl = .55*cv2.GaussianBlur(b, (0, 0), 3*k)+.30*cv2.GaussianBlur(b, (0, 0), 11*k)+.15*cv2.GaussianBlur(b, (0, 0), 34*k); lin = lin+.20*cv2.resize(gl, (W, H), interpolation=cv2.INTER_LINEAR)
    lin *= VIG; o = np.power(np.clip(lin, 0, None), 1/2.2); o = np.where(o > .86, .86+.14*np.tanh((o-.86)/.14), o)                         # Lichter weich auslaufen lassen
    g = np.random.default_rng(i).standard_normal((H//2, W//2)).astype(np.float32); g = cv2.resize(g, (W, H), interpolation=cv2.INTER_LINEAR)[..., None]; o = o+g*.0075*(1-.5*o); return (np.clip(o, 0, 1)*255+.5).astype(np.uint8)
raw = f'{OUT}/{name}_roh.mkv'
p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8', '-pix_fmt', 'yuv420p', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', raw], stdin=subprocess.PIPE)
with ThreadPoolExecutor(4) as ex:
    for a in range(0, len(fs), 16):
        for im in ex.map(frame, range(a, min(a+16, len(fs)))): p.stdin.write(im.tobytes())
p.stdin.close(); p.wait()
cv2.imwrite(f'{OUT}/{name}_ende.png', frame(len(fs)-1))
