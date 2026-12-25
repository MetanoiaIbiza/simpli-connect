import test from 'node:test';
import assert from 'node:assert/strict';
import { sharpness } from '../src/web/sharp.js';

/** Spielt ein Gerät nach: cost(ratio, t) ist die Zeit für ein Bild in ms */
function play(cost, seconds, ratio = 2) {
  const g = sharpness(), log = [ratio]; let t = 0;
  while (t < seconds * 1000) { const ms = cost(ratio, t); t += ms; const r = g.feed(ms, t, ratio); if (r !== ratio) { ratio = r; log.push(+r.toFixed(3)); } }
  return { ratio, log };
}
const vsync = (ms, hz = 60) => Math.max(1, Math.ceil(ms / (1000 / hz) - .02)) * 1000 / hz;

test('Schnelles Gerät: Das Bild bleibt immer scharf', () => {
  assert.deepEqual(play(() => vsync(9), 120).log, [2]);
});
test('Langsame Grafik: weniger Bildpunkte, bis es flüssig läuft', () => {
  const { ratio } = play(r => vsync(11 * r * r / 2), 60); assert.ok(ratio < 1.75 && ratio >= .8, `${ratio}`); assert.ok(vsync(11 * ratio * ratio / 2) < 17);
});
test('Sehr langsame Grafik: nie unter die kleinste Schärfe', () => {
  assert.equal(play(r => 30 + 60 * r * r, 120).ratio, .8);
});
test('Stromsparmodus mit 30 Bildern pro Sekunde: Das Bild wird wieder scharf und bleibt es fast immer', () => {
  const g = sharpness(); let ratio = 2, t = 0, soft = 0; while (t < 600e3) { t += 33.3; ratio = g.feed(33.3, t, ratio); if (ratio < 2) soft += 33.3; }
  assert.equal(ratio, 2); assert.ok(soft < 25e3, `${soft / 1000} s unscharf`);
});
test('Nur kurz überlastet: Danach kommt die volle Schärfe zurück', () => {
  const { ratio, log } = play((r, t) => t < 12e3 ? 14 * r * r / 2 : vsync(6), 90); assert.ok(Math.min(...log) < 2); assert.equal(ratio, 2);
});
test('Verdecktes Fenster mit wenigen Bildern pro Sekunde ändert nichts', () => {
  assert.deepEqual(play(() => 1000, 300).log, [2]);
});
