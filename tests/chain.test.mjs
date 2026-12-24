// Möbel mit beliebig vielen Ecken nach innen und außen: Lage der Reihen, Teile, Verbinder und Stückliste
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createEngine, PARTS, centre, solids, W80, W40 } from '../src/web/engine.js'; import * as D from '../src/web/design.js'; import { cuts, runs, place, runOf, box, hull, first, hanging, flags, HOST, HEAD } from '../src/web/chain.js';
import { getCornerChainGeometry } from '../src/domain/corner-config.mjs';
let s = 23; const rnd = n => (s = (s * 48271) % 2147483647) % n, wide = q => q.w === 80 ? W80 : W40;
const cell = w => { const m = rnd(3) ? 0 : 1 + rnd(3), l = D.carouselTypes(w, m); return { t: l[rnd(l.length)], c: rnd(7), m }; }, col = () => { const w = rnd(3) ? 80 : 40; return { w, cells: Array.from({ length: 1 + rnd(4) }, () => cell(w)) }; }, row = n => Array.from({ length: 1 + rnd(n) }, col);
const field = (k, a, b) => ({ w: 40, k, cells: Array.from({ length: Math.max(a.cells.length, b.cells.length) + (rnd(4) ? 0 : 1) }, () => ({ t: 4, c: rnd(7), m: 0 })) });
/** Trägt einen direkten Anschluss: 80 cm breit, nichts, was sich vor die Ecke schiebt, mindestens so hoch wie der andere Schenkel */
const carry = (q, side) => { q.w = 80; const l = [1, 2, 3, 4, 9, 12]; while (q.cells.length < side.cells.length) q.cells.push({}); q.cells.forEach(m => Object.assign(m, { t: l[rnd(l.length)], c: rnd(7), m: 0 })); };
/** Zufälliges Möbel mit l Ecken links und r Ecken rechts der Grundreihe, null, wenn es sich selbst im Weg steht. direct: so viele von 10 Ecken haben kein Eckfeld */
export function chain(l, r, direct = 0) {
  const cols = row(3), corner = (near, next, left) => { const far = left ? next.at(-1) : next[0]; if (rnd(10) >= direct) return [field(rnd(2) ? left ? 'l' : true : left ? 'L' : 'R', near, far)]; const j = rnd(4); far.j = j | (left ? 4 : 0); j & 2 ? carry(far, near) : carry(near, far); return []; };
  for (let i = 0; i < r; i++) { const next = row(3); cols.push(...corner(cols.at(-1), next, false), ...next); } for (let i = 0; i < l; i++) { const next = row(3); cols.unshift(...next, ...corner(cols[0], next, true)); }
  const d = { cols }; if (cols.length > D.MAX_COLS || !D.valid(d)) return null; if (rnd(2)) { const l = D.lowSpots(d); if (l.length) cols[l[rnd(l.length)]].cells.push({ t: D.LOW, c: rnd(7), m: 0 }); } return D.valid(d) ? d : null;
}
/** n gültige Möbel mit bis zu fünf Ecken. direct: jedes hat mindestens eine Ecke ohne Eckfeld */
function* many(n, direct = false) { for (let i = 0, tries = 0; i < n; tries++) { assert.ok(tries < n * 900, `nur ${i} von ${n}`); const l = rnd(3), d = chain(l, Math.max(l ? 0 : 1, rnd(4)), direct ? 7 : 0); if (d && (!direct || cuts(d).some(k => k.field < 0))) { i++; yield d; } } }
const near = (a, b, e = 1e-6) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < e);

test('Jede Reihe steht dort, wo eure Originalregeln sie hinstellen', () => {
  let most = 0; for (const d of [...many(400), ...many(250, true)]) {
    const R = runs(d), g = getCornerChainGeometry(D.toCorner(d)), at = p => place({ ...R[0], X: 0 }, ...p), X = [0]; d.cols.forEach(q => X.push(X.at(-1) + wide(q))); most = Math.max(most, R.length);
    assert.equal(R.length, g.joints.length + 1); assert.ok(R.every((r, i) => r.to > r.from && (i ? R[i - 1].to === r.from : !r.from)) && R.at(-1).to === d.cols.length); assert.equal(R[R.base].t, 0); assert.equal(first(d), R[R.base].from);
    R.forEach((r, i) => { const own = g.columns.filter(c => c.run === i); d.cols.slice(r.from, r.to).forEach((q, j) => { const c = r.from + j, mid = place(r, (X[c] + X[c + 1]) / 2), want = q.k ? g.joints.find(k => k.corner && near(at(k.corner.center), mid, .001)) : own.shift(); assert.ok(want, `${D.encode(d)}: Spalte ${c} steht falsch`); if (!q.k) assert.ok(near(at(want.center), mid), `${D.encode(d)}: Spalte ${c}`); }); });
    const b = hull(R); assert.ok(Math.abs(b[2] + .19) < 1e-9, 'hinten steht es immer an derselben Linie'); assert.ok(Math.abs(centre(d) + (b[0] + b[1]) / 2) < 1e-9); const S = D.size(d); assert.equal(S.w % 20 + S.side % 20, 0, `${S.w} × ${S.side}`);
    assert.deepEqual(D.decode(D.encode(d)), d); assert.deepEqual(solids(d, 0).map(q => q[5]).sort((a, b) => a - b).filter((v, i, l) => v !== l[i - 1]), d.cols.map((_, i) => i));
  } assert.ok(most > 4, `höchstens ${most} Reihen`);
});
const engine = await createEngine(readFileSync(new URL('../src/assets/engine.wasm', import.meta.url))), MESH = Object.fromEntries(engine.meshes.map(m => [m.name, m])), n = k => engine.count[MESH[k].k];
const spot = (k, i, x, y, z) => { const m = MESH[k].matrix; return [0, 1, 2].map(j => m[i * 16 + j] * x + m[i * 16 + 4 + j] * y + m[i * 16 + 8 + j] * z + m[i * 16 + 12 + j]); }, all = (k, ...p) => Array.from({ length: n(k) }, (_, i) => spot(k, i, ...p)), rails = (...p) => [...all('tube80', ...p), ...all('tube80d', ...p)];
const settle = (d, x0 = 0) => { engine.setGrid(d, x0); engine.x.rebuild(3, 0, 0); for (let j = 0; j < 60; j++) engine.x.update(.05, 9); };
const usage = (items, label) => items.reduce((n, i) => n + (i.usage.find(u => u.label === label)?.quantity ?? 0), 0);
const same = (d, code = D.encode(d)) => {
  const { items, manufacturingRequirements: extra } = D.bom(d), u = l => usage(items, l), t = Object.fromEntries(PARTS.map((p, i) => [p, engine.x.count_type(i)])), j = u('Eckanschluss · je ein Innen- und Außenverbinder'), single = extra.filter(q => q.id.startsWith('corner-outer-connector')).reduce((n, q) => n + q.quantity, 0);
  assert.deepEqual([t.tube80 + t.tube40, t.shelf80 + t.shelf40, t.back80 + t.back40, t.side, t.door, t.drawh, t.drawf, t.flap + t.flapup, t.wall, t.base, n('cin'), n('cout')],
    [u('Verbindungsstangen'), u('Böden und Deckflächen'), u('Rückwände') + u('Rückwände am quadratischen Eckfeld'), u('Seitenwände'), u('Türen'), u('Schubladenfronten 20 cm'), u('Schubladenfronten 40 cm'), u('Klapptür inklusive Front und Scharnier'), u('Montage für Türen') + u('Montage für Doppelschubladen') + u('Montage für Einzelschubladen') + u('Montage für Klappen'), u('Regalleitern'), j, j + single], code);
};
test('Teile, Leitern und Eckverbinder = Stückliste, jedes Rohr endet an einem Holm, der innere Verbinder sitzt, wo drei Rohre zusammenkommen', () => {
  for (const d of [...many(250), ...many(250, true)]) {
    const code = D.encode(d), x0 = centre(d); settle(d, x0); same(d, code); engine.x.bounds(); const io = [...engine.io.subarray(0, 10)], b = hull(runs(d, x0)); assert.ok(near([io[0], io[3], io[2], io[5] - .03, io[9]], [...b, b[3] - .19], 1e-5), code);
    const posts = [...all('base', 0, 0, .19), ...all('base', 0, 0, -.19)], ends = [-1, 1].flatMap(q => [...rails(q * W80 / 2, 0, 0), ...all('tube40', q * W40 / 2, 0, 0)]), low = Math.min(...ends.map(p => p[1])), level = p => Math.abs(p[1] - low) < .01, flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]) < .002;
    // Ohne Eckfeld endet ein Rohr je Ebene am Mittelloch der tragenden Stange, das sitzt in euren CAD-Dateien 5 mm neben deren Mitte. Dort steckt ein gewöhnlicher Verbinder, daneben am Holm ein äußerer.
    const mids = rails(0, 0, 0), hole = p => mids.some(q => Math.abs(p[1] - q[1]) < .01 && Math.abs(Math.hypot(p[0] - q[0], p[2] - q[2]) - .005) < .001), planes = D.bom(d).manufacturingRequirements.filter(q => q.id.startsWith('corner-80-through-drilling')).reduce((n, q) => n + q.quantity, 0); assert.equal(ends.filter(hole).length, planes, `${code}: Mittellöcher`); assert.equal(all('conn', 0, 0, 0).filter(hole).length, planes, `${code}: Verbinder am Mittelloch`);
    for (const p of ends) assert.ok(posts.some(q => flat(p, q)) || hole(p), `${code}: ein Rohr hängt in der Luft`); for (const [k, want] of [['cin', 3], ['cout', 2]]) for (const p of all(k, 0, 0, 0).filter(level)) assert.equal(ends.filter(q => level(q) && flat(p, q)).length, want, `${code}: ${k}`);
    const walls = solids(d, x0); for (const [k, x] of [['door', 0], ['front', 0], ['fhalf', 0]]) all(k, x, 0, .15).forEach(p => assert.ok(!walls.some(w => p[0] > w[0] && p[0] < w[1] && p[2] > w[2] && p[2] < w[3] && p[1] < w[4]), `${code}: vor einer Front steht der andere Schenkel`));
    // Jeder Strahl von vorn trifft genau die Spalte, vor der er steht. Vor der einen Hälfte eines tragenden Moduls steht der andere Schenkel.
    const R = runs(d, x0), X = [x0], F = flags(d); d.cols.forEach(q => X.push(X.at(-1) + wide(q))); d.cols.forEach((q, c) => { if (q.k) return; const r = R[runOf(R, c)], [hx, hz] = HEAD[r.t], mid = (X[c] + X[c + 1]) / 2 + (F[c] & HOST ? .19 : F[c] & 2 * HOST ? -.19 : 0), a = place(r, mid, .26); assert.equal(engine.x.pick(a[0], .24, a[1], hz, 0, -hx), c, `${code}: Spalte ${c}`); });
  }
});
test('Das Gestell ist gesteckt wie in den Aufbaufilmen: Mittellöcher zeigen ins Fach, T-Verbinder mit der langen Rinne am Holm und der kurzen auf der Sprosse', () => {
  let bored = 0; for (const d of [...many(150), ...many(150, true)]) {
    const code = D.encode(d), dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])); settle(d, centre(d)); const mids = rails(0, 0, 0), posts = [...all('base', 0, 0, .19), ...all('base', 0, 0, -.19)];
    all('tube80', 0, 0, .38).forEach(p => assert.ok(mids.some(q => dist(p, q) < .001), `${code}: ein Mittelloch zeigt nicht zur anderen Stange des Fachs`));
    const ends = [-1, 1].flatMap(q => [...rails(q * W80 / 2, 0, 0), ...all('tube40', q * W40 / 2, 0, 0)]), holes = all('tube80d', .0054, 0, 0), planes = D.bom(d).manufacturingRequirements.filter(q => q.id.startsWith('corner-80-through-drilling')).reduce((n, q) => n + q.quantity, 0); bored += planes;
    assert.equal(holes.length, planes, `${code}: durchbohrte Stangen`); for (const p of holes) assert.ok(ends.some(q => dist(p, q) < .0005), `${code}: vor der Bohrung sitzt kein Rohr`);
    const at = all('conn', 0, 0, 0), along = all('conn', .1, 0, 0), short = all('conn', 0, -.38, 0), flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]) < .002;
    at.forEach((p, i) => { if (holes.some(q => dist(p, q) < .001)) return assert.ok(Math.abs(along[i][1] - p[1]) < 1e-4, `${code}: Rinne quer zur tragenden Stange`); // am Mittelloch liegt die lange Rinne auf der waagerechten Stange
      assert.ok(Math.abs(Math.abs(along[i][1] - p[1]) - .1) < 1e-4, `${code}: Rinne nicht am Holm`); assert.ok(posts.some(q => flat(q, p)) && posts.some(q => flat(q, short[i])), `${code}: kurzer Arm nicht auf der Sprosse`); });
  } assert.ok(bored > 100, `${bored} Bohrungen`);
});
/** Spiegelbild: Reihenfolge umgekehrt, linke Ecken werden rechte */
const MIRROR = { true: 'l', l: true, R: 'L', L: 'R' }, mirror = d => ({ cols: d.cols.map(c => ({ ...c, ...(c.k ? { k: MIRROR[c.k] } : {}), ...(c.j === undefined ? {} : { j: c.j ^ 4 }), cells: c.cells.map(m => ({ ...m, t: D.flip(m.t) })) })).reverse() });
test('Das Spiegelbild kostet gleich viel und steht gespiegelt', () => {
  let k = 0; for (const d of [...many(200), ...many(120, true)]) {
    if (d.cols.some(c => c.cells.some(m => m.t === 13))) continue; k++; const m = mirror(d); assert.deepEqual(D.cost(m), D.cost(d), D.encode(d));
    const spots = (d, s) => { settle(d, centre(d)); return ['tube80', 'tube80d', 'tube40', 'seg40', 'cin', 'cout', 'shelf80', 'shelf40', 'back80', 'back40', 'side', 'front', 'door', 'fhalf', 'foot'].flatMap(k => all(k, 0, 0, 0).map(p => [k, ...p.map((v, j) => Math.round((j ? v : v * s) * 437.3) + 0)].join(' '))).sort(); }; assert.deepEqual(spots(m, -1), spots(d, 1), D.encode(d));
  } assert.ok(k > 180);
});
test('Kurzcodes: G und H sind Eckfelder nach außen, K steht vor einem direkten Anschluss, linke Ecken kommen zuerst', () => {
  for (const [code, name, w, side] of [['A430G430A430', 'Eck-Sideboard', 120, 120], ['A430H430A430', 'Eck-Sideboard', 120, 120], ['A430C430A430G430A430', 'Z-Sideboard', 200, 160], ['A430G430A430G430A430', 'U-Sideboard', 120, 160], ['A430C430A430G430A430C430A430', 'Sideboard mit 3 Ecken', 240, 240],
    ['A430K0A430', 'Eck-Sideboard', 80, 120], ['A430K1A430', 'Eck-Sideboard', 80, 120], ['A430K2A430', 'Eck-Sideboard', 120, 80], ['A430K3A430', 'Eck-Sideboard', 120, 80], ['K4A430A430', 'Eck-Sideboard', 80, 120], ['K5A430A430', 'Eck-Sideboard', 80, 120], ['K6A430A430', 'Eck-Sideboard', 120, 80], ['K7A430A430', 'Eck-Sideboard', 120, 80]]) {
    const d = D.decode(code); assert.ok(d, code); assert.equal(D.encode(d), code); assert.equal(D.kind(d), name, code); assert.deepEqual([D.size(d).w, D.size(d).side], [w, side], code); assert.deepEqual(cuts(d).map(k => d.cols[hanging(k)].w), cuts(d).map(() => 80));
  }
  for (const code of ['A430C430A430D430A430', 'A430G430A430H430A430', 'K0A430', 'A430K4A430C430A430D430A430', 'A430C430C430A430', 'C430A430', 'A430G430']) assert.equal(D.decode(code), null, code); // rechts vor links, ohne Reihe davor oder dahinter
  assert.equal(D.decode('A430C430A430C430A430C430A430C430A430'), null, 'der Kreis schließt sich nicht');
});
test('Ohne Eckfeld: Darf das tragende Modul es nicht mehr sein, übernimmt das andere, und der Teilpreis nennt, was dazukommt', () => {
  const fix = (code, f) => { const d = D.decode(code); f(d.cols); D.mend(d); return D.valid(d) ? D.encode(d) : null; };
  assert.equal(fix('A430A430K0A430', c => { c[1].w = 40; }), 'A430B430K2A430'); assert.equal(fix('A430A430K1A430', c => { c[1].cells[0].t = 5; }), 'A430A530K3A430'); assert.equal(fix('K4A430A430A430', c => { c[1].cells[0].t = 7; }), 'K6A430A730A430'); // schmal oder mit Auszug trägt keiner
  assert.equal(fix('A430A430K1B430', c => { c[1].w = 40; }), null); assert.equal(fix('A430A530K2A430', c => { c[2].cells[0].t = 5; }), null); // dann kann es auch das andere nicht
  for (const d of many(60, true)) { const code = D.encode(d); D.mend(d); assert.equal(D.encode(d), code); }
  assert.deepEqual(D.asked(D.decode('A430C430A430')), []); assert.equal(D.cost(D.decode('A430C430A430')).open, false);
  const d = D.decode('A430430A430430K0A430430'); assert.deepEqual(D.asked(d), [['Durchgangsbohrung an 80er-Stange', 3], ['Einzelner Außenverbinder für Durchgangsanschluss', 3], ['Normalverbinder für Durchgangsanschluss', 3]]); assert.ok(D.cost(d).open && D.cost(d).sum > 0); // je Ebene einer, dazu der Boden
});
test('Tauschen am Eckmöbel: Jeder Vorschlag ergibt ein gültiges Möbel zum genannten Preis, und was fehlt, passt wirklich nicht', () => {
  let seen = 0, less = 0; for (const d of [...many(40), ...many(20, true)]) { if (!D.roomy(d)) continue; const code = D.encode(d), was = D.cost(d).sum; d.cols.forEach((q, c) => q.cells.forEach((m, r) => {
    const l = new Map(D.swaps(d, r, c)), all = D.carouselTypes(q.w, m.m); if (q.k || m.t === D.LOW) return assert.equal(l.size, 0, code); assert.equal(l.get(m.t), 0, code); seen++; if (l.size < all.length) less++;
    for (const t of all) { const n = D.clone(d); n.cols[c].cells[r].t = t; D.mend(n); assert.equal(l.has(t), D.valid(n) && D.roomy(n), `${code}: ${r} ${c} ${t}`); if (l.has(t)) assert.equal(l.get(t), Math.round((D.cost(n).sum - was) * 100) / 100, `${code}: ${r} ${c} ${t}`); }
  })); assert.equal(D.encode(d), code); } assert.ok(seen > 300 && less > 40, `${seen} Stellen, ${less} mit kürzerer Liste`);
});
