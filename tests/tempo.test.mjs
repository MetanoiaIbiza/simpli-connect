import test from 'node:test';
import assert from 'node:assert/strict';
import { tempo } from '../src/web/tempo.js';

/** cost(level, t): Bilddauer in ms. Gibt den Verlauf der Stufen und die letzte Stufe zurück */
function play(cost, seconds, opt) { const g = tempo(opt), log = [[0, g.level]]; let t = 0; while (t < seconds * 1e3) { const d = cost(g.level, t); t += d; const l = g.feed(d, t); if (l !== log.at(-1)[1]) log.push([+(t / 1e3).toFixed(1), l]); } return { log, last: g.level, at: s => log.filter(q => q[0] <= s).at(-1)[1] }; }
const PC = { level: 2, max: 5, slow: 25 }, HANDY = { level: 1, max: 3, slow: 30 };

test('ein schnelles Gerät steigt bis zur höchsten Stufe und bleibt dort', () => { const r = play(() => 16.7, 60, PC); assert.equal(r.last, 5); assert.ok(r.log.length === 4, JSON.stringify(r.log)); });
test('eine Stufe zu viel: zurück, und erst nach einer Pause wieder ein Versuch', () => { const r = play(l => l > 3 ? 28 : 16.7, 600, PC); assert.equal(r.at(40), 3); assert.equal(r.last, 3); assert.ok(r.log.filter(q => q[1] === 4).length <= 4, JSON.stringify(r.log)); });
test('ist der Rechner nur kurz beschäftigt, kommt das Licht zurück', () => { const r = play((l, t) => t > 10e3 && t < 40e3 ? 45 : 16.7, 240, PC); assert.equal(r.last, 5, JSON.stringify(r.log)); });
test('bremst etwas anderes dauerhaft, bleibt das Licht fast immer an', () => { const g = tempo(PC); let t = 0, out = 0; while (t < 600e3) { t += 45; if (g.feed(45, t) < 0) out += 45; } assert.ok(out < 20e3, String(out)); assert.ok(g.level >= 0); });
test('im Stromsparmodus mit 30 Bildern je Sekunde geht es nie aus', () => { const r = play(() => 33.3, 600, HANDY); assert.ok(r.log.every(q => q[1] >= 0), JSON.stringify(r.log)); assert.equal(r.last, 1); });
test('ohne Grafikkarte ist es nach spätestens 20 Sekunden aus', () => { const r = play(l => l < 0 ? 550 : l ? 1900 : 1300, 60, PC); assert.equal(r.at(20), -1, JSON.stringify(r.log)); assert.equal(r.last, -1); });
test('ein schwaches Handy schaltet aus und versucht es selten wieder', () => { const g = tempo(HANDY); let t = 0, on = 0; while (t < 900e3) { const l = g.level, d = l < 0 ? 16.7 : 50 + l * 10; t += d; g.feed(d, t); if (t > 20e3 && l >= 0) on += d; } assert.equal(g.level, -1); assert.ok(on < 20e3, String(on)); });
test('hilft die kleinere Stufe, bleibt sie', () => { const r = play(l => l > 0 ? 40 : 24, 40, HANDY); assert.equal(r.last, 0, JSON.stringify(r.log)); });
test('Ruckler beim Laden und ein Reiterwechsel ändern nichts auf Dauer', () => { let n = 0; const r = play(() => { n++; return n < 5 ? 1000 : n === 400 ? 6e5 : 16.7; }, 700, HANDY); assert.equal(r.last, 3, JSON.stringify(r.log)); assert.ok(r.log.every(q => q[1] >= 0)); });
test('auch bei über drei Sekunden je Bild geht es aus', () => { const r = play(l => l < 0 ? 900 : 3400, 90, PC); assert.equal(r.at(60), -1, JSON.stringify(r.log)); assert.equal(r.last, -1); });
