// Liest parts.bin: die Bauteile aus den CAD-Dateien, kompakt gespeichert von src/blender/import_parts.py, Bleche und Beschläge von src/blender/bleche.py
import { BufferGeometry, BufferAttribute } from 'three'; import { feet } from './feet.js';

const PAINT = new Set(['shelf80','back80','shelf40','back40','side','front','fhalf','door']);
const STEEL = new Set(['wall','body','plate','plater','bar','joint','bracket','hinge','cup','stay','slideO','slideC','slideI']);
/** Kleinteile werfen keinen eigenen Schatten und fehlen im Spiegelbild: spart dem Handy Arbeit, sichtbar ist es nicht */
export const SMALL = new Set(['wallh','plug','conn','cin','cout','head','thread','strip','lock','plate','plater','bar','joint','bracket','hinge','cup','clamp','stay','slideO','slideC','slideI']);
/** Woraus ein Bauteil besteht */
export const mat = n => n === 'strip' ? 'inlay' : n === 'clamp' ? 'messing' : PAINT.has(n) ? 'paint' : STEEL.has(n) ? 'steel' : n === 'foot' || n === 'wallh' || n.endsWith('_b') ? 'foot' : n.endsWith('_s') ? 'steel' : n.endsWith('_k') ? 'cast' : n[0] === 'g' ? 'glass' : 'chrome';

export function readParts(bytes) {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), out = {}; let o = 4 + n;
  for (const { n: name, v, i, lo, hi } of head) {
    const a = new Uint16Array(buf, o, v * 5), idx = new Uint16Array(buf, o + v * 10, i), nr = new Uint8Array(buf, o + v * 10 + i * 2, v * 4); o += Math.ceil((v * 14 + i * 2) / 4) * 4;
    const P = new Float32Array(v * 3), N = new Float32Array(v * 3), U = new Float32Array(v * 2);
    for (let k = 0; k < v; k++) {
      for (let c = 0; c < 3; c++) { P[k * 3 + c] = lo[c] + a[k * 5 + c] / 65535 * (hi[c] - lo[c]); N[k * 3 + c] = (nr[k * 4 + c] - 127) / 127; }
      U[k * 2] = a[k * 5 + 3] / 65535; U[k * 2 + 1] = 1 - a[k * 5 + 4] / 65535;
    }
    const g = out[name] = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('uv', new BufferAttribute(U, 2)); g.setIndex(new BufferAttribute(idx.slice(), 1));
  }
  if (out.foot) Object.assign(out, feet()); // die beiden anderen Füße gibt es nicht als CAD-Datei
  return out;
}
/** Spiegelbild an der Ebene x = 0, etwa für den rechten Klappenbeschlag */
export function mirrored(g) {
  const m = g.clone(); for (const k of ['position', 'normal']) { const a = m.attributes[k].array; for (let i = 0; i < a.length; i += 3) a[i] = -a[i]; }
  const x = m.index.array; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; return m;
}
