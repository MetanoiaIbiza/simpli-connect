// Brücke zum C++-Kern
export const MESHES = ['shelf80','back80','shelf40','back40','side','front','fhalf','door','body','wall','wallh',
  'gshelf80','gback80','gshelf40','gback40','gside',
  'tube80','tube40','seg40','seg20','base','cap','plug','conn','cin','cout','head','thread',
  'clipS80','clipB80','clipS40','clipB40','clipG','hfront','hhalf','hdoor','strip','lock',
  'plate','plater','bar','joint','bracket','hinge','slideO','slideC','slideI','foot'];
export const PARTS = ['base','seg40','seg20','cap','tube80','tube40','shelf80','shelf40','back80','back40','side','wall','flap','flapup','drawh','drawf','door'];
/** Raster der echten Bauteile in Metern: Spaltenbreiten, Ebene, halbe Tiefe, Achse der untersten Rohre */
export const W80 = .75, W40 = .38, H = .38, Z = .19, Y0 = .0473;

export async function createEngine(bytes) {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const x = instance.exports, buf = x.memory.buffer, N = x.max_instances();
  const view = (ptr, n) => new Float32Array(buf, ptr, n);
  const e = {
    x, N, io: view(x.mem_io(), 64), count: new Int32Array(buf, x.mem_cnt(), MESHES.length), events: view(x.mem_events(), 256 * 5),
    meshes: MESHES.map((name, k) => ({ name, k, matrix: view(x.mem_mtx(k), N * 16), color: view(x.mem_col(k), N * 3), ext: view(x.mem_ext(k), N * 4), vel: view(x.mem_vel(k), N * 3) })),
    /** Raster aus dem Entwurf in den Kern schreiben */
    setGrid(d, x0) {
      const rows = gridRows(d);
      x.grid_begin(d.cols.length, rows.length, x0);
      d.cols.forEach((c, i) => x.grid_col(i, c.w === 80 ? 1 : 0));
      x.grid_corner(d.cols.findIndex(c => c.k === 'l'), d.cols.findIndex(c => c.k === true));
      rows.forEach((low, r) => x.grid_row(r, low ? 1 : 0));
      d.cols.forEach((c, i) => {
        c.cells.forEach((m, r) => x.grid_cell(r, i, c.k ? 1 : m.t, m.c, m.m));
        if (d.ext && c.cells.length === rows.length - 1) { const m = c.cells.at(-1); x.grid_cell(rows.length - 1, i, 1, m.c, m.m); }
      });
    },
  };
  return e;
}
/** Ebenen von unten nach oben; true = 20-cm-Aufsatz */
export function gridRows(d) {
  const n = Math.max(0, ...d.cols.map(c => c.cells.length));
  return [...Array(n).fill(false), ...(d.ext ? [true] : [])];
}
