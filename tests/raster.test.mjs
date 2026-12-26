import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { bake } from '../src/web/raster.js';

/** Offenes Fach, 80 × 40 × 40 cm: Boden, Deckel, Rückwand, zwei Seiten. Die Öffnung zeigt nach +z, eine Leuchte hängt darüber */
const plate = (x, y, z, a, b, c) => [a, 0, 0, 0, b, 0, 0, 0, c, x, y, z], T = .004;
const box = [plate(0, .1, 0, .4, T, .2), plate(0, .5, 0, .4, T, .2), plate(0, .3, -.2, .4, .2, T), plate(-.4, .3, 0, T, .2, .2), plate(.4, .3, 0, T, .2, .2)];
const job = (parts, colour = [.8, .8, .8]) => ({ M: new Float32Array(parts.flat()), C: new Float32Array(parts.flatMap(() => colour)), K: parts.length, lo: [-.6, 0, -.4], n: [24, 14, 16], step: .05, lamp: new Float32Array([0, 2.5, .6, .8, 0, 0, 0, 0, .5, 0, -1, 0, 1, 2, 0, 0]), tent: [.1, .3, .5], floor: { lo: [-2, -2], n: [40, 40], step: .1 } });
const run = (j, f = bake) => { const g = f(j); let r, k = 0; do { r = g.next(); k++; } while (!r.done); return { ...r.value, k }; };
/** Wert des Rasters teil (0 offen, 1 Leuchten, 2 Widerschein) am Ort, 0 bis 1 */
const at = (j, r, teil, x, y, z, c) => { const [a, b, d] = [x, y, z].map((v, i) => Math.floor((v - j.lo[i]) / j.step)), N = j.n[0] * j.n[1] * j.n[2]; return r.vol[((teil * N) + (d * j.n[1] + b) * j.n[0] + a) * 4 + c] / 255; };
const boden = (j, r, x, z) => { const [a, b] = [x, z].map((v, i) => Math.floor((v - j.floor.lo[i]) / j.floor.step)); return (r.map[(b * j.floor.n[0] + a) * 4] / 255) ** 2 * 1.5; };

test('im Fach ist es dunkler als davor, und das Licht kommt von vorn', () => {
  const j = job(box), r = run(j), innen = at(j, r, 0, 0, .3, -.1, 3), aussen = at(j, r, 0, 0, .3, .38, 3);
  assert.ok(innen < .4 && aussen > .5, `${innen} ${aussen}`); assert.ok(at(j, r, 0, 0, .3, -.1, 2) > .55, 'Richtung zur Öffnung');
  assert.ok(at(j, r, 1, 0, .3, -.1, 0) < .1, 'der Deckel verdeckt die Leuchte'); assert.ok(at(j, r, 1, 0, .62, 0, 0) > .9, 'über dem Deckel ist sie zu sehen');
});
test('unter dem Möbel liegt Schatten, weit weg ist der Boden unverändert', () => {
  const j = job(box), r = run(j); assert.ok(boden(j, r, 0, 0) < .35, String(boden(j, r, 0, 0))); assert.ok(Math.abs(boden(j, r, -1.9, 1.9) - 1) < .08, String(boden(j, r, -1.9, 1.9)));
});
test('gelbe Bleche werfen gelbes Licht in ihr Fach', () => { const j = job(box, [.9, .7, .02]), r = run(j), v = c => at(j, r, 2, 0, .3, -.1, c); assert.ok(v(0) > .05 && v(0) > v(2) * 1.8, `${v(0)} ${v(2)}`); });
test('jeder Auftrag gibt dasselbe Ergebnis und rechnet in kleinen Happen', () => { const a = run(job(box)), b = run(job(box)); assert.deepEqual(a.vol, b.vol); assert.deepEqual(a.map, b.map); assert.ok(a.k > 50, String(a.k)); });
test('der Quelltext steht für sich allein, denn er geht als Text an den Helfer', () => { const f = vm.runInNewContext(`(${bake})`), j = job(box), r = run(j, f), q = run(j); assert.deepEqual([...r.map], [...q.map]); assert.deepEqual([...r.vol], [...q.vol]); });
