"""Boden im Fotostudio der Bauansicht: python studioboden.py smooth_concrete_floor_diff_2k.jpg ../assets/zimmer/studio-boden.webp
Ein Graubild genügt. Die Rauheit des Scans läuft genau gegenläufig zur Helligkeit (Korrelation -0,97) und wird im Shader daraus abgeleitet."""
import sys
import numpy as np
from PIL import Image, ImageFilter
im = Image.open(sys.argv[1]).convert('L').resize((1024, 1024), Image.LANCZOS)
w = Image.new('L', (1152, 1152))  # am Rand herumgeführt, damit die Kachel nahtlos bleibt
for x in (-960, 64, 1088):
    for y in (-960, 64, 1088):
        w.paste(im, (x, y))
a = np.asarray(w.filter(ImageFilter.GaussianBlur(.8)).crop((64, 64, 1088, 1088))).astype(float)
Image.fromarray((np.clip(.5 + (a - a.mean()) / a.std() * .13, 0, 1) * 255).round().astype('uint8')).convert('RGB').save(sys.argv[2], quality=34, method=6)
