import test from 'node:test';
import assert from 'node:assert/strict';
import { tempo } from '../src/web/tempo.js';
import { feinheit, lage } from '../src/web/feinheit.js';
import { sharpness } from '../src/web/sharp.js';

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

/** Wie play, für die Feinheit der Bauansicht. cost(k, t): Bilddauer in ms. sync: Der Bildschirm zeigt nur alle 16,7 ms ein Bild */
function fine(cost, seconds, calm = () => true) { const g = feinheit(), log = [[0, 1]]; let t = 0; while (t < seconds * 1e3) { const d = Math.max(16.7, cost(g.k, t)); t += d; const k = g.feed(d, t, calm(t)); if (k !== log.at(-1)[1]) log.push([+(t / 1e3).toFixed(1), k]); } return { log, k: g.k, end: g.end, at: s => log.filter(q => q[0] <= s).at(-1)[1] }; }
test('Feinheit: eine starke Karte zeichnet immer voll', () => { const r = fine(() => 9, 600); assert.equal(r.log.length, 1); assert.equal(r.end, false); });
test('Feinheit: 24 ms werden zu 60 Bildern, und das bleibt so', () => { const cost = k => 9 + 15 * k * k, r = fine(cost, 900); assert.ok(r.at(4) === .77 || r.at(4) === .62, JSON.stringify(r.log)); assert.ok(Math.max(16.7, cost(r.k)) < 18.3, JSON.stringify(r.log)); assert.ok(r.log.length < 14, 'wechselt zu oft: ' + JSON.stringify(r.log)); });
test('Feinheit: Der Bildschirm zeigt nur volle Takte. Hilft eine Stufe allein nicht sichtbar, kommt auch die nächste dran', () => { const r = fine(k => Math.ceil((k === 1 ? 31 : k > .7 ? 19 : 14) / (50 / 3)) * 50 / 3, 50); assert.equal(r.k, .62, JSON.stringify(r.log)); assert.equal(r.log.length, 3, JSON.stringify(r.log)); });
test('Feinheit: Bremst etwas anderes, bleibt das Bild voll aufgelöst und das Licht darf sparen', () => { const g = feinheit(); let t = 0, less = 0, end = 0; while (t < 600e3) { t += 33.3; if (g.feed(33.3, t) < 1) less += 33.3; if (g.end) end += 33.3; } assert.ok(less < 20e3, String(less)); assert.ok(end > 400e3, String(end)); });
test('Feinheit: War der Rechner nur kurz beschäftigt, kommt die volle Auflösung zurück', () => { const r = fine((k, t) => t > 10e3 && t < 30e3 ? 20 + 20 * k * k : 9, 300); assert.equal(r.k, 1, JSON.stringify(r.log)); });
test('Feinheit: Während gebaut wird, wird nicht ausprobiert, ob es feiner geht', () => { const r = fine((k, t) => t < 20e3 ? 9 + 15 * k * k : 9, 300, () => false); assert.ok(r.k < 1, JSON.stringify(r.log)); });
test('Schärfe der Leinwand wartet, solange die Bauansicht gröber zeichnen kann', () => { const s = sharpness(); lage.an = lage.offen = true; let r = 1.75, t = 0; for (let i = 0; i < 400; i++) { t += 30; r = s.feed(30, t, r); } assert.equal(r, 1.75); lage.offen = false; for (let i = 0; i < 400; i++) { const d = 12 + 5 * r * r; t += d; r = s.feed(d, t, r); } lage.an = false; assert.ok(r < 1.75 && r >= 1.25, String(r)); });
test('Tempo: Solange das gröbere Zeichnen noch etwas bringen kann, bleibt das Licht, feiner werden darf es', () => { const g = tempo(PC); let t = 0; while (t < 30e3) { t += 50; g.feed(50, t, true, true); } assert.equal(g.level, tempo(PC).level); let least = 9; while (t < 40e3) { t += 50; least = Math.min(least, g.feed(50, t)); } assert.ok(least < tempo(PC).level); const h = tempo(PC); t = 0; while (t < 20e3) { t += 10; h.feed(10, t, true, true); } assert.ok(h.level > tempo(PC).level); });
