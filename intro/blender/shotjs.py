"""Schreibt Kamera und Buchstabenlagen aus out/layers/*.json in den Abspieler.  python shotjs.py intro.js"""
import json, re, sys, os
H = os.path.dirname(os.path.abspath(__file__)); o = {}
for n in ('quer', 'hoch'):
    p = f'{H}/out/layers/{n}.json'; d = json.load(open(p if os.path.exists(p) and 'pos' in json.load(open(p)) else f'{H}/out/l2/{n}.json')); t = d['traeger']; w = [[[b[0], b[1], b[2], min(b[3], t[1])] for b in (c['box'] for c in d['wort'][0])], [[b[0], max(b[1], t[3]), b[2], b[3]] for b in (c['box'] for c in d['wort'][1])]]
    o[n] = dict(pos=d['pos'], blick=d['blick'], oben=d['oben'], tan=d['tan'], ueber=d['ueber'], fern=round(-d['pos'][1]-.2, 3), wort=w, traeger=t)
if __name__ == '__main__':
    s = open(sys.argv[1]).read(); s, n = re.subn(r'/\*SHOT\*/.*?/\*SHOT\*/', lambda m: '/*SHOT*/'+json.dumps(o, separators=(', ', ': '))+'/*SHOT*/', s, flags=re.S); assert n == 1; open(sys.argv[1], 'w').write(s)
