// Der Verlauf eines Möbels um seine Ecken: Welche Spalten bilden eine Reihe, wohin zeigt sie, wo steht sie im Raum?
// Die Spalten stehen im Entwurf von links nach rechts abgewickelt. Die Grundreihe schaut nach vorn, an ihren Enden geht es über Ecken weiter, so oft man will.
// Wer vor dem Möbel steht und von links nach rechts daran entlanggeht, hat die Fronten immer rechts neben sich. Eine Ecke geht nach innen, wenn die Reihe dabei nach vorn abbiegt, sonst nach außen.
/** Breiten und halbe Tiefe in Metern (Raster der echten Teile) und in glatten cm */
export const REAL = { 80: .75, 40: .38, z: .19 }, CM = { 80: 80, 40: 40, z: 20 };
/** Laufrichtung [x, z] nach t Vierteldrehungen */
export const HEAD = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** Alle Ecken von links nach rechts. b: erste Spalte dahinter, left: liegt links der Grundreihe, out: geht nach außen, field: Spalte des Eckfelds oder -1, far: der äußere Schenkel trägt den direkten Anschluss.
 *  Im Entwurf steht k am Eckfeld: true rechts innen, 'l' links innen, 'R' rechts außen, 'L' links außen. Es gehört zu der Reihe, die näher an der Grundreihe liegt.
 *  Ohne Eckfeld steht j an der Spalte des äußeren Schenkels: 1 außen, 2 der äußere Schenkel trägt, 4 links. */
export const cuts = d => d.cols.flatMap((q, i) => {
  if (q.k) { const left = q.k === 'l' || q.k === 'L'; return [{ b: left ? i : i + 1, left, out: q.k === 'R' || q.k === 'L', field: i, far: false }]; }
  if (q.j === undefined) return []; const left = !!(q.j & 4); return [{ b: left ? i + 1 : i, left, out: !!(q.j & 1), field: -1, far: !!(q.j & 2) }];
});
const len = (l, u) => l.reduce((n, q) => n + u[q.w === 80 ? 80 : 40], 0);
/** Die Reihen von links nach rechts: Spalten from bis to, t Vierteldrehungen, X Anfang in der Abwicklung, (x, z) Anfang im Raum, len. R.base ist die Nummer der Grundreihe.
 *  x0: linker Rand der abgewickelten Reihe. Die Grundreihe steht in x so, wie sie abgewickelt läge; die hinterste Kante des ganzen Möbels liegt immer auf -z. */
export function runs(d, x0 = 0, u = REAL) {
  const C = cuts(d), base = C.filter(k => k.left).length, at = [0, ...C.map(k => k.b), d.cols.length], R = []; let X = x0;
  for (let i = 0; i < at.length - 1; i++) { const l = len(d.cols.slice(at[i], at[i + 1]), u); R.push({ from: at[i], to: at[i + 1], t: 0, X, x: X, z: 0, len: l }); X += l; }
  for (let i = base; i < C.length; i++) { const a = R[i], b = R[i + 1], s = (C[i].far ? 1 : -1) * u.z; b.t = a.t + (C[i].out ? 3 : 1) & 3; const A = HEAD[a.t], B = HEAD[b.t]; b.x = a.x + A[0] * (a.len + s) - B[0] * s; b.z = a.z + A[1] * (a.len + s) - B[1] * s; }
  for (let i = base - 1; i >= 0; i--) { const a = R[i + 1], b = R[i], s = (C[i].far ? 1 : -1) * u.z; b.t = a.t + (C[i].out ? 1 : 3) & 3; const A = HEAD[a.t], B = HEAD[b.t]; b.x = a.x - A[0] * s + B[0] * (s - b.len); b.z = a.z - A[1] * s + B[1] * (s - b.len); }
  const back = Math.min(...R.map(r => box(r, u)[2])) + u.z; if (Math.abs(back) > 1e-9) for (const r of R) r.z -= back; R.base = base; return R;
}
/** Standfläche einer Reihe: [x0, x1, z0, z1] */
export const box = (r, u = REAL) => { const [a, b] = HEAD[r.t], X = r.x + a * r.len, Z = r.z + b * r.len, w = Math.abs(b) * u.z, e = Math.abs(a) * u.z; return [Math.min(r.x, X) - w, Math.max(r.x, X) + w, Math.min(r.z, Z) - e, Math.max(r.z, Z) + e]; };
/** Standfläche des ganzen Möbels */
export const hull = (R, u = REAL) => R.map(r => box(r, u)).reduce((a, b) => [Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3])]);
/** Wie weit Reihe i am Anfang und am Ende in das Eckfeld hineinreicht, an dem sie hängt. C: cuts(d) */
export const into = (R, C, i, u = REAL) => [i > R.base && C[i - 1].field >= 0 ? 2 * u.z : 0, i < R.base && C[i].field >= 0 ? 2 * u.z : 0];
/** Standflächen der Reihen samt dem Eckfeld, an dem sie hängen, die Grundreihe zuerst: [x0, x1, z0, z1] */
export function plots(d, x0 = 0, u = REAL) {
  const R = runs(d, x0, u), C = cuts(d), f = i => { const r = R[i], [a, b] = HEAD[r.t], [s, e] = into(R, C, i, u); return box({ ...r, x: r.x - a * s, z: r.z - b * s, len: r.len + s + e }, u); };
  return [f(R.base), ...R.map((_, i) => i).filter(i => i !== R.base).map(f)];
}
/** Punkt der Abwicklung im Raum: x längs der Reihe, z nach vorn */
export const place = (r, x, z = 0) => { const [a, b] = HEAD[r.t]; return [r.x + a * (x - r.X) - b * z, r.z + b * (x - r.X) + a * z]; };
/** Nummer der Reihe, in der Spalte c steht */
export const runOf = (R, c) => R.findIndex(r => c >= r.from && c < r.to);
/** Erste Spalte der Grundreihe: Was davor steht, wächst nach links */
export const first = d => { const l = cuts(d).filter(k => k.left); return l.length ? l.at(-1).b : 0; };
/** Spalte, die an dieser Ecke ohne eigene Leiter hängt */
export const hanging = k => (k.field >= 0 || !k.far) === !k.left ? k.b : k.b - 1;
/** Kennung je Spalte für den Kern: Eckfeld; hängt links oder rechts an einer Ecke, dort geht es nach außen oder ohne Eckfeld weiter; trägt links oder rechts vor der Front einen direkten Anschluss. Jeweils links, das Doppelte heißt rechts. */
export const FIELD = 1, HANG = 2, OUT = 8, DIRECT = 32, HOST = 128;
export function flags(d) {
  const f = d.cols.map(q => q.k ? FIELD : 0);
  for (const k of cuts(d)) { const h = hanging(k), o = 2 * k.b - 1 - h; f[h] |= (HANG | (k.out ? OUT : 0) | (k.field < 0 ? DIRECT : 0)) * (h === k.b ? 1 : 2); if (k.field < 0 && !k.out) f[o] |= HOST * (o === k.b ? 1 : 2); }
  return f;
}
