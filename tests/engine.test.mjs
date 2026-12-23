// Zählt der C++-Kern dieselben Teile wie die Original-Stückliste? 400 zufällige Möbel.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createEngine, PARTS } from '../src/web/engine.js';
import { valid, bom, encode, decode, carouselTypes, START } from '../src/web/design.js';
let s = 11; const rnd = n => (s = (s * 48271) % 2147483647) % n;
export function random() {
  const cols = Array.from({ length: 1 + rnd(6) }, () => { const w = rnd(3) ? 80 : 40; return { w, cells: Array.from({ length: 1 + rnd(5) }, () => { const m = rnd(3) ? 0 : 1 + rnd(3), l = carouselTypes(w, m); return { t: l[rnd(l.length)], c: rnd(7), m }; }) }; });
  return { cols, ext: !rnd(3) };
}
const engine = await createEngine(readFileSync(new URL('../src/assets/engine.wasm', import.meta.url)));
const usage = (items, label) => items.reduce((n, i) => n + (i.usage.find(u => u.label === label)?.quantity ?? 0), 0);
const pieces = d => { const items = bom(d).items; const u = l => usage(items, l);
  return { tube: u('Verbindungsstangen'), shelf: u('Böden und Deckflächen'), back: u('Rückwände') + u('Rückwände am quadratischen Eckfeld'), side: u('Seitenwände'), door: u('Türen'), drawh: u('Schubladenfronten 20 cm'), drawf: u('Schubladenfronten 40 cm'),
    flaps: u('Klapptür inklusive Front und Scharnier'), wall: u('Montage für Türen') + u('Montage für Doppelschubladen') + u('Montage für Einzelschubladen') + u('Montage für Klappen'), damper: 0 }; };
const drawn = () => { const c = Object.fromEntries(PARTS.map((p, i) => [p, engine.x.count_type(i)]));
  return { tube: c.tube80 + c.tube40, shelf: c.shelf80 + c.shelf40, back: c.back80 + c.back40, side: c.side, door: c.door, drawh: c.drawh, drawf: c.drawf, flaps: c.flap + c.flapup, wall: c.wall, damper: 0 }; };
test('3D-Teile = Stückliste, auch nach laufendem Umbau', () => {
  for (let i = 0; i < 400; i++) {
    const d = random(); engine.setGrid(d, 0); engine.x.rebuild(i % 2 ? 2 : 3, 0, 0); for (let k = 0; k < i % 30; k++) engine.x.update(1 / 30, 8);
    assert.deepEqual(drawn(), pieces(d), encode(d));
  }
});
const field = k => ({ w: 40, k, cells: Array.from({ length: 1 + rnd(5) }, () => ({ t: 4, c: rnd(7), m: 0 })) });
/** Zufälliges Eckmöbel: side 0 links, 1 rechts, 2 beides */
function nook(side) {
  const d = random(); d.ext = false; const n = d.cols.length, l = side !== 1, r = side !== 0; if (n < 2 + (side === 2)) return null;
  const a = l ? 1 + rnd(n - 1 - (side === 2)) : 0, b = r ? a + 1 + rnd(n - a - 1) : n; if (r) d.cols.splice(b, 0, field(true)); if (l) d.cols.splice(a, 0, field('l')); return valid(d) ? d : null;
}
const MESH = Object.fromEntries(engine.meshes.map(m => [m.name, m.k]));
/** Sofort aufbauen und warten, bis die Teile des vorigen Möbels verschwunden sind */
const settle = d => { engine.setGrid(d, 0); engine.x.rebuild(3, 0, 0); for (let j = 0; j < 150; j++) engine.x.update(.03, 8); };
for (const [side, name] of ['links', 'rechts', 'beidseitig'].entries()) test(`Eckmöbel ${name}: 3D-Teile und Eckverbinder = Stückliste`, () => {
  let n = 0; for (let i = 0; i < 9000 && n < 200; i++) {
    const d = nook(side); if (!d) continue; n++; settle(d); assert.deepEqual(drawn(), pieces(d), encode(d)); assert.deepEqual(decode(encode(d)), d);
    const joints = usage(bom(d).items, 'Eckanschluss · je ein Innen- und Außenverbinder'); assert.equal(engine.count[MESH.cin], joints, encode(d)); assert.equal(engine.count[MESH.cout], joints, encode(d));
  } assert.ok(n >= 200, `nur ${n}`);
});
/** Spiegelbild eines Eckmöbels: Reihenfolge umgekehrt, Tür links wird Tür rechts */
const mirror = d => ({ ...d, cols: d.cols.map(c => ({ ...c, ...(c.k ? { k: c.k === 'l' ? true : 'l' } : {}), cells: c.cells.map(m => ({ ...m, t: m.t === 10 ? 11 : m.t === 11 ? 10 : m.t })) })).reverse() });
test('Linke Ecke ist das Spiegelbild der rechten: gleicher Preis, gleiche Lage der Teile', () => {
  let n = 0; for (let i = 0; i < 4000 && n < 60; i++) {
    const d = nook(1); if (!d || d.cols.some(c => c.cells.some(m => m.t === 13))) continue; n++; const m = mirror(d); assert.equal(bom(m).totalPrice, bom(d).totalPrice, encode(d));
    const spots = (d, s) => { settle(d); engine.x.bounds(); const mid = (engine.io[0] + engine.io[3]) / 2, l = []; for (const q of engine.meshes) if (['tube80', 'tube40', 'seg40', 'cin', 'cout', 'shelf80', 'shelf40', 'back80', 'back40', 'side', 'front', 'door', 'fhalf'].includes(q.name)) for (let i = 0; i < engine.count[q.k]; i++) l.push([q.name, ...[12, 13, 14].map((k, j) => { const v = Math.round(((q.matrix[i * 16 + k]) - (j ? 0 : mid)) * (j ? 1 : s) * 437.3); return v === 0 ? 0 : v; })].join(' ')); return l.sort(); };
    assert.deepEqual(spots(m, -1), spots(d, 1), encode(d));
  } assert.ok(n >= 60, `nur ${n}`);
});
test('Eckstück fliegt ein und sitzt danach genau wie neu aufgebaut', () => {
  const row = { cols: [{ w: 80, cells: [{ t: 4, c: 3, m: 0 }, { t: 9, c: 3, m: 0 }] }], ext: false }, wing = { w: 80, cells: [{ t: 9, c: 2, m: 0 }] }, k = side => ({ w: 40, k: side, cells: [0, 1].map(() => ({ t: 4, c: 2, m: 0 })) });
  for (const [d, x0, c, io] of [[{ ...row, cols: [row.cols[0], k(true), wing] }, 0, 2, 1], [{ ...row, cols: [wing, k('l'), row.cols[0]] }, -1.13, 0, 2]]) {
    engine.setGrid(row, 0); engine.x.rebuild(3, 0, 0); engine.x.update(.03, 8); engine.io.set([.2, -1, 3, 0, 0, 0, 1, .4, io]); engine.setGrid(d, x0); engine.x.rebuild(0, 0, c); let left = 1, t = 0; while (left && t < 9) { left = engine.x.update(1 / 60, 8); t += 1 / 60; } assert.equal(left, 0, 'kommt nicht an'); for (let i = 0; i < 90; i++) engine.x.update(1 / 60, 8);
    const list = () => engine.meshes.flatMap(q => Array.from({ length: engine.count[q.k] }, (_, i) => [q.name, ...[12, 13, 14].map(j => Math.round(q.matrix[i * 16 + j] * 200) + 0)].join(' '))).sort(), flown = list(); engine.setGrid(d, x0); engine.x.rebuild(3, 0, 0); for (let i = 0; i < 20; i++) engine.x.update(.03, 8); assert.deepEqual(flown, list(), encode(d)); assert.deepEqual(drawn(), pieces(d));
    // Anklicken trifft im Flügel genau das Fach vor dem Strahl
    engine.x.bounds(); const X = io === 1 ? engine.io[3] - .19 : engine.io[0] + .19; assert.equal(engine.x.pick(io === 1 ? X - 2 : X + 2, .24, .55, io === 1 ? 1 : -1, 0, 0), c, 'Flügel'); assert.equal(engine.x.pick(.375, .24, 3, 0, 0, -1), io === 1 ? 0 : 2, 'Reihe');
  }
});
test('Alle Teile kommen an und bleiben endlich', () => {
  engine.setGrid(START(), 0); engine.x.rebuild(1, 0, 0); let left = 1, t = 0; while (left && t < 8) { left = engine.x.update(1 / 60, 8); t += 1 / 60; }
  assert.equal(left, 0); assert.ok(t < 4, `Auftritt dauert ${t.toFixed(1)} s`);
  for (const m of engine.meshes) for (let i = 0; i < engine.count[m.k] * 16; i++) assert.ok(Number.isFinite(m.matrix[i]), m.name);
});
test('Code hin und zurück', () => { for (let i = 0; i < 100; i++) { const d = random(); assert.deepEqual(decode(encode(d)), d); } assert.equal(decode('<script>'), null); assert.equal(decode('A000'), null); });
