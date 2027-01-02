// Brücke zum C++-Kern
import { COLORS, LOW, lifted } from './design.js'; import { runs, flags, hull, place, runOf } from './chain.js';
export const MESHES = ['shelf80','back80','shelf40','back40','side','front','fhalf','door','body','wall','wallh',
  'gshelf80','gback80','gshelf40','gback40','gside',
  'tube80','tube80d','tube40','seg40','seg20','base','cap','plug','conn','cin','cout','head','thread',
  'clipS80','clipB80','clipS40','clipB40','clipG','hfront','hhalf','hdoor','strip','lock',
  'plate','plater','bar','joint','bracket','hinge','cup','clamp','stay','slideO','slideC','slideI','foot','rolle_c','rolle_b','bremse_b','teller_c','teller_b'];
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
      const R = runs(d, x0); if (R.length > 1) { R.forEach((r, i) => x.grid_run(i, r.from, r.to, r.t, i < R.base ? 1 : 0, r.X, r.x, r.z)); flags(d).forEach((f, c) => { if (f) x.grid_flag(c, f); }); }
      d.cols.forEach((c, i) => c.cells.forEach((m, r) => { const low = m.t === LOW; x.grid_cell(r, i, c.k || low ? 1 : m.t, m.c, m.m, low ? 1 : 0); }));
    },
  };
  return e;
}
/** Lackfarben in linearen Werten, für jeden Kern gleich */
export const palette = e => COLORS.forEach((q, i) => { const n = parseInt(q.hex.slice(1), 16); e.x.set_palette(i, ...[n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; })); });
/** Linker Rand der abgewickelten Reihe, so dass das Möbel mittig steht */
export const centre = d => { const [a, b] = hull(runs(d)); return -(a + b) / 2; };
/** Echte Außenmaße in Metern: Breite, Höhe, Tiefe ohne Griffe. Das Raster zählt von Achse zu Achse, dazu kommen Rohre und Schraubköpfe. */
export const outer = e => { e.x.bounds(); return [e.io[3] - e.io[0] + .0236, e.io[4], e.io[5] - e.io[2] - .01]; };
/** Umrisse der Spalten auf dem Boden, von links nach rechts und um die Ecken herum: [x0, x1, z0, z1, Höhe, Spalte] */
export function solids(d, x0) {
  const R = runs(d, x0), n = R[R.base].from, seq = d.cols.map((_, c) => c), X = [x0]; for (const q of d.cols) X.push(X.at(-1) + (q.w === 80 ? W80 : W40));
  return [...(n ? seq.slice(0, n + 1).reverse() : []), ...seq.slice(n)].map(c => { const r = R[runOf(R, c)], a = place(r, X[c], -Z), b = place(r, X[c + 1], Z), q = d.cols[c]; return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]), base(d) + rise(q), c]; });
}
