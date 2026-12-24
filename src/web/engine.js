// Brücke zum C++-Kern
import { COLORS, LOW, lifted, corners } from './design.js';
export const MESHES = ['shelf80','back80','shelf40','back40','side','front','fhalf','door','body','wall','wallh',
  'gshelf80','gback80','gshelf40','gback40','gside',
  'tube80','tube40','seg40','seg20','base','cap','plug','conn','cin','cout','head','thread',
  'clipS80','clipB80','clipS40','clipB40','clipG','hfront','hhalf','hdoor','strip','lock',
  'plate','plater','bar','joint','bracket','hinge','slideO','slideC','slideI','foot','rolle_c','rolle_b','bremse_b','teller_c','teller_b'];
export const PARTS = ['base','seg40','seg20','cap','tube80','tube40','shelf80','shelf40','back80','back40','side','wall','flap','flapup','drawh','drawf','door'];
/** Raster der echten Bauteile in Metern: Spaltenbreiten, Ebene, halbe Tiefe, Achse der untersten Rohre */
export const W80 = .75, W40 = .38, H = .38, H20 = .20, Z = .19, Y0 = .0473;
/** So viel höher steht das Möbel auf Stellfüßen (1) und Rollen (2) als auf den schwarzen Füßen (0), und die Achse der untersten Rohre dazu */
export const LIFT = [0, .0282, .0427], base = d => Y0 + LIFT[d.foot || 0];
/** Höhe eines Fachs und einer ganzen Spalte in Metern. Ein 20er-Aufsatz ist niedriger. */
export const high = m => m.t === LOW ? H20 : H, rise = c => c.cells.length * H - (lifted(c) ? H - H20 : 0);

export async function createEngine(bytes) {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const x = instance.exports, buf = x.memory.buffer;
  const view = (ptr, n) => new Float32Array(buf, ptr, n);
  const e = {
    x, io: view(x.mem_io(), 64), count: new Int32Array(buf, x.mem_cnt(), MESHES.length), events: view(x.mem_events(), 256 * 5),
    meshes: MESHES.map((name, k) => { const N = x.max_instances(k); return { name, k, matrix: view(x.mem_mtx(k), N * 16), color: view(x.mem_col(k), N * 3), ext: view(x.mem_ext(k), N * 4), vel: view(x.mem_vel(k), N * 3) }; }),
    /** Raster aus dem Entwurf in den Kern schreiben. from = [x, z, m/s]: Von dort aus läuft ein Wechsel der Füße sichtbar durchs Möbel, sonst gilt er sofort. */
    setGrid(d, x0, from) {
      x.set_feet(d.foot || 0, ...(from || [0, 0, 0]));
      x.grid_begin(d.cols.length, Math.max(0, ...d.cols.map(c => c.cells.length)), x0);
      d.cols.forEach((c, i) => x.grid_col(i, c.w === 80 ? 1 : 0));
      x.grid_corner(d.cols.findIndex(c => c.k === 'l'), d.cols.findIndex(c => c.k === true));
      d.cols.forEach((c, i) => c.cells.forEach((m, r) => { const low = m.t === LOW; x.grid_cell(r, i, c.k || low ? 1 : m.t, m.c, m.m, low ? 1 : 0); }));
    },
  };
  return e;
}
/** Lackfarben in linearen Werten, für jeden Kern gleich */
export const palette = e => COLORS.forEach((q, i) => { const n = parseInt(q.hex.slice(1), 16); e.x.set_palette(i, ...[n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; })); });
/** Linker Rand der abgewickelten Reihe, so dass das Möbel mittig steht */
export const centre = d => { const [l, r] = corners(d), a = Math.max(0, l), s = q => q.reduce((n, c) => n + (c.w === 80 ? W80 : W40), 0); return -s(d.cols.slice(0, a)) - s(d.cols.slice(a, r < 0 ? undefined : r + 1)) / 2; };
/** Echte Außenmaße in Metern: Breite, Höhe, Tiefe ohne Griffe. Das Raster zählt von Achse zu Achse, dazu kommen Rohre und Schraubköpfe. */
export const outer = e => { e.x.bounds(); return [e.io[3] - e.io[0] + .0236, e.io[4], e.io[5] - e.io[2] - .01]; };
/** Umrisse der Spalten auf dem Boden, von links nach rechts und um die Ecken herum: [x0, x1, z0, z1, Höhe, Spalte] */
export function solids(d, x0) {
  const [l, r] = corners(d), wide = q => q.w === 80 ? W80 : W40, X = c => d.cols.slice(0, c).reduce((n, q) => n + wide(q), x0), at = (c, x, z) => r >= 0 && c > r ? [X(r + 1) - Z - z, Z + x - X(r + 1)] : c < l ? [X(l) + Z + z, Z + X(l) - x] : [x, z];
  const seq = d.cols.map((_, c) => c), n = Math.max(0, l); return [...(n ? seq.slice(0, n + 1).reverse() : []), ...seq.slice(n)].map(c => { const q = d.cols[c], a = at(c, X(c), -Z), b = at(c, X(c) + wide(q), Z); return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]), base(d) + rise(q), c]; });
}
