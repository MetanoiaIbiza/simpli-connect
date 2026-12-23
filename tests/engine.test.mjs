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
  return { tube: c.tube80 + c.tube40, shelf: c.shelf80 + c.shelf40, back: c.back80 + c.back40, side: c.side, door: c.door, drawh: c.drawh, drawf: c.drawf, flaps: c.flap + c.flapup, wall: c.wall + c.wallh, damper: 0 }; };
test('3D-Teile = Stückliste, auch nach laufendem Umbau', () => {
  for (let i = 0; i < 400; i++) {
    const d = random(); engine.setGrid(d, 0); engine.x.rebuild(i % 2 ? 2 : 3, 0, 0); for (let k = 0; k < i % 30; k++) engine.x.update(1 / 30, 8);
    assert.deepEqual(drawn(), pieces(d), encode(d));
  }
});
test('Eckmöbel: 3D-Teile = Stückliste', () => {
  let n = 0; for (let i = 0; i < 4000 && n < 300; i++) {
    const d = random(); d.ext = false; const k = 1 + rnd(3), c = { w: 40, k: true, cells: Array.from({ length: 1 + rnd(5) }, () => ({ t: 4, c: rnd(7), m: 0 })) }; if (k >= d.cols.length) continue; d.cols.splice(k, 0, c); if (!valid(d)) continue; n++;
    engine.setGrid(d, 0); engine.x.rebuild(3, 0, 0); for (let j = 0; j < 20; j++) engine.x.update(.03, 8); assert.deepEqual(drawn(), pieces(d), encode(d)); assert.deepEqual(decode(encode(d)), d);
  } assert.ok(n >= 300, `nur ${n}`);
});
test('Alle Teile kommen an und bleiben endlich', () => {
  engine.setGrid(START(), 0); engine.x.rebuild(1, 0, 0); let left = 1, t = 0; while (left && t < 8) { left = engine.x.update(1 / 60, 8); t += 1 / 60; }
  assert.equal(left, 0); assert.ok(t < 4, `Auftritt dauert ${t.toFixed(1)} s`);
  for (const m of engine.meshes) for (let i = 0; i < engine.count[m.k] * 16; i++) assert.ok(Number.isFinite(m.matrix[i]), m.name);
});
test('Code hin und zurück', () => { for (let i = 0; i < 100; i++) { const d = random(); assert.deepEqual(decode(encode(d)), d); } assert.equal(decode('<script>'), null); assert.equal(decode('A000'), null); });
