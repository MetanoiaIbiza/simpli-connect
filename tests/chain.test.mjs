// Möbel mit beliebig vielen Ecken nach innen und außen: Lage der Reihen, Teile, Verbinder und Stückliste
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createEngine, PARTS, centre, solids, W80, W40 } from '../src/web/engine.js'; import * as D from '../src/web/design.js'; import { cuts, runs, place, runOf, box, hull, first, hanging, HEAD } from '../src/web/chain.js';
import { getCornerChainGeometry } from '../src/domain/corner-config.mjs';
let s = 23; const rnd = n => (s = (s * 48271) % 2147483647) % n, wide = q => q.w === 80 ? W80 : W40;
const cell = w => { const m = rnd(3) ? 0 : 1 + rnd(3), l = D.carouselTypes(w, m); return { t: l[rnd(l.length)], c: rnd(7), m }; }, col = () => { const w = rnd(3) ? 80 : 40; return { w, cells: Array.from({ length: 1 + rnd(4) }, () => cell(w)) }; }, row = n => Array.from({ length: 1 + rnd(n) }, col);
const field = (k, a, b) => ({ w: 40, k, cells: Array.from({ length: Math.max(a.cells.length, b.cells.length) + (rnd(4) ? 0 : 1) }, () => ({ t: 4, c: rnd(7), m: 0 })) });
/** Zufälliges Möbel mit l Ecken links und r Ecken rechts der Grundreihe, null, wenn es sich selbst im Weg steht */
export function chain(l, r) {
  const cols = row(3); for (let i = 0; i < r; i++) { const next = row(3); cols.push(field(rnd(2) ? true : 'R', cols.at(-1), next[0]), ...next); } for (let i = 0; i < l; i++) { const next = row(3); cols.unshift(...next, field(rnd(2) ? 'l' : 'L', next.at(-1), cols[0])); }
  const d = { cols }; if (cols.length > D.MAX_COLS || !D.valid(d)) return null; if (rnd(2)) { const l = D.lowSpots(d); if (l.length) cols[l[rnd(l.length)]].cells.push({ t: D.LOW, c: rnd(7), m: 0 }); } return D.valid(d) ? d : null;
}
/** n gültige Möbel mit bis zu fünf Ecken */
function* many(n) { for (let i = 0, tries = 0; i < n; tries++) { assert.ok(tries < n * 400, `nur ${i} von ${n}`); const l = rnd(3), d = chain(l, Math.max(l ? 0 : 1, rnd(4))); if (d) { i++; yield d; } } }
const near = (a, b, e = 1e-6) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < e);

test('Jede Reihe steht dort, wo eure Originalregeln sie hinstellen', () => {
  let most = 0; for (const d of many(400)) {
    const R = runs(d), g = getCornerChainGeometry(D.toCorner(d)), at = p => place({ ...R[0], X: 0 }, ...p), X = [0]; d.cols.forEach(q => X.push(X.at(-1) + wide(q))); most = Math.max(most, R.length);
    assert.equal(R.length, g.joints.length + 1); assert.ok(R.every((r, i) => r.to > r.from && (i ? R[i - 1].to === r.from : !r.from)) && R.at(-1).to === d.cols.length); assert.equal(R[R.base].t, 0); assert.equal(first(d), R[R.base].from);
    R.forEach((r, i) => { const own = g.columns.filter(c => c.run === i); d.cols.slice(r.from, r.to).forEach((q, j) => { const c = r.from + j, mid = place(r, (X[c] + X[c + 1]) / 2), want = q.k ? g.joints.find(k => near(at(k.corner.center), mid, .001)) : own.shift(); assert.ok(want, `${D.encode(d)}: Spalte ${c} steht falsch`); if (!q.k) assert.ok(near(at(want.center), mid), `${D.encode(d)}: Spalte ${c}`); }); });
    const b = hull(R); assert.ok(Math.abs(b[2] + .19) < 1e-9, 'hinten steht es immer an derselben Linie'); assert.ok(Math.abs(centre(d) + (b[0] + b[1]) / 2) < 1e-9); const S = D.size(d); assert.equal(S.w % 20 + S.side % 20, 0, `${S.w} × ${S.side}`);
    assert.deepEqual(D.decode(D.encode(d)), d); assert.deepEqual(solids(d, 0).map(q => q[5]).sort((a, b) => a - b).filter((v, i, l) => v !== l[i - 1]), d.cols.map((_, i) => i));
  } assert.ok(most > 4, `höchstens ${most} Reihen`);
});
const engine = await createEngine(readFileSync(new URL('../src/assets/engine.wasm', import.meta.url))), MESH = Object.fromEntries(engine.meshes.map(m => [m.name, m])), n = k => engine.count[MESH[k].k];
const spot = (k, i, x, y, z) => { const m = MESH[k].matrix; return [0, 1, 2].map(j => m[i * 16 + j] * x + m[i * 16 + 4 + j] * y + m[i * 16 + 8 + j] * z + m[i * 16 + 12 + j]); }, all = (k, ...p) => Array.from({ length: n(k) }, (_, i) => spot(k, i, ...p));
const settle = (d, x0 = 0) => { engine.setGrid(d, x0); engine.x.rebuild(3, 0, 0); for (let j = 0; j < 60; j++) engine.x.update(.05, 9); };
const usage = (items, label) => items.reduce((n, i) => n + (i.usage.find(u => u.label === label)?.quantity ?? 0), 0);
const same = (d, code = D.encode(d)) => {
  const items = D.bom(d).items, u = l => usage(items, l), t = Object.fromEntries(PARTS.map((p, i) => [p, engine.x.count_type(i)])), j = u('Eckanschluss · je ein Innen- und Außenverbinder');
  assert.deepEqual([t.tube80 + t.tube40, t.shelf80 + t.shelf40, t.back80 + t.back40, t.side, t.door, t.drawh, t.drawf, t.flap + t.flapup, t.wall, t.base, n('cin'), n('cout')],
    [u('Verbindungsstangen'), u('Böden und Deckflächen'), u('Rückwände') + u('Rückwände am quadratischen Eckfeld'), u('Seitenwände'), u('Türen'), u('Schubladenfronten 20 cm'), u('Schubladenfronten 40 cm'), u('Klapptür inklusive Front und Scharnier'), u('Montage für Türen') + u('Montage für Doppelschubladen') + u('Montage für Einzelschubladen') + u('Montage für Klappen'), u('Regalleitern'), j, j], code);
};
test('Teile, Leitern und Eckverbinder = Stückliste, jedes Rohr endet an einem Holm, der innere Verbinder sitzt, wo drei Rohre zusammenkommen', () => {
  for (const d of many(250)) {
    const code = D.encode(d), x0 = centre(d); settle(d, x0); same(d, code); engine.x.bounds(); const io = [...engine.io.subarray(0, 10)], b = hull(runs(d, x0)); assert.ok(near([io[0], io[3], io[2], io[5] - .03, io[9]], [...b, b[3] - .19], 1e-5), code);
    const posts = [...all('base', 0, 0, .19), ...all('base', 0, 0, -.19)], ends = ['tube80', 'tube40'].flatMap(k => [-1, 1].flatMap(q => all(k, q * (k === 'tube80' ? W80 : W40) / 2, 0, 0))), low = Math.min(...ends.map(p => p[1])), level = p => Math.abs(p[1] - low) < .01, flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]) < .002;
    for (const p of ends) assert.ok(posts.some(q => flat(p, q)), `${code}: ein Rohr hängt in der Luft`); for (const [k, want] of [['cin', 3], ['cout', 2]]) for (const p of all(k, 0, 0, 0).filter(level)) assert.equal(ends.filter(q => level(q) && flat(p, q)).length, want, `${code}: ${k}`);
    // Jeder Strahl von vorn trifft genau die Spalte, vor der er steht
    const R = runs(d, x0), X = [x0]; d.cols.forEach(q => X.push(X.at(-1) + wide(q))); d.cols.forEach((q, c) => { if (q.k) return; const r = R[runOf(R, c)], [hx, hz] = HEAD[r.t], mid = (X[c] + X[c + 1]) / 2, a = place(r, mid, .26); assert.equal(engine.x.pick(a[0], .24, a[1], hz, 0, -hx), c, `${code}: Spalte ${c}`); });
  }
});
/** Spiegelbild: Reihenfolge umgekehrt, linke Ecken werden rechte */
const MIRROR = { true: 'l', l: true, R: 'L', L: 'R' }, mirror = d => ({ cols: d.cols.map(c => ({ ...c, ...(c.k ? { k: MIRROR[c.k] } : {}), cells: c.cells.map(m => ({ ...m, t: D.flip(m.t) })) })).reverse() });
test('Das Spiegelbild kostet gleich viel und steht gespiegelt', () => {
  let k = 0; for (const d of many(200)) {
    if (d.cols.some(c => c.cells.some(m => m.t === 13))) continue; k++; const m = mirror(d); assert.equal(D.bom(m).totalPrice, D.bom(d).totalPrice, D.encode(d));
    const spots = (d, s) => { settle(d, centre(d)); return ['tube80', 'tube40', 'seg40', 'cin', 'cout', 'shelf80', 'shelf40', 'back80', 'back40', 'side', 'front', 'door', 'fhalf', 'foot'].flatMap(k => all(k, 0, 0, 0).map(p => [k, ...p.map((v, j) => Math.round((j ? v : v * s) * 437.3) + 0)].join(' '))).sort(); }; assert.deepEqual(spots(m, -1), spots(d, 1), D.encode(d));
  } assert.ok(k > 100);
});
test('Kurzcodes: G und H sind Eckfelder nach außen, K steht vor einem direkten Anschluss, linke Ecken kommen zuerst', () => {
  for (const [code, name, w, side] of [['A430G430A430', 'Eck-Sideboard', 120, 120], ['A430H430A430', 'Eck-Sideboard', 120, 120], ['A430C430A430G430A430', 'Z-Sideboard', 200, 160], ['A430G430A430G430A430', 'U-Sideboard', 120, 160], ['A430C430A430G430A430C430A430', 'Sideboard mit 3 Ecken', 240, 240]]) {
    const d = D.decode(code); assert.ok(d, code); assert.equal(D.encode(d), code); assert.equal(D.kind(d), name, code); assert.deepEqual([D.size(d).w, D.size(d).side], [w, side], code); assert.deepEqual(cuts(d).map(k => d.cols[hanging(k)].w), cuts(d).map(() => 80));
  }
  for (const code of ['A430C430A430D430A430', 'A430G430A430H430A430', 'K0A430', 'A430K4A430C430A430D430A430', 'A430C430C430A430', 'C430A430', 'A430G430']) assert.equal(D.decode(code), null, code); // rechts vor links, ohne Reihe davor oder dahinter
  assert.equal(D.decode('A430C430A430C430A430C430A430C430A430'), null, 'der Kreis schließt sich nicht');
});
