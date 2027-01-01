import test from 'node:test';
import assert from 'node:assert/strict';
import { tempo } from '../src/web/tempo.js';
import { feinheit, lage, regler } from '../src/web/feinheit.js';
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

/** Die Bauansicht am PC mit allen drei Reglern. cost(ratio, k, level, t): Rechenzeit in ms. hz: Der Bildschirm zeigt nur volle Takte. rest: Anteil der Bilder in den letzten 30 Sekunden, die pünktlich waren */
function bau(cost, seconds, { top = 1.75, hz = 60, calm = () => true } = {}) {
  const S = sharpness(), T = tempo({ level: 1, max: 5, slow: 25, quick: 18.3 }), G = feinheit(), rule = regler(T, G), log = []; lage.an = false; lage.soll = 0; lage.top = 9; let r = top, l = 1, t = 0, size = 0, good = 0, n = 0, last = '';
  while (t < seconds * 1e3) { const d = Math.max(1, Math.ceil(cost(r, l < 0 ? 1 : G.k, l, t) * hz / 1e3 - .02)) * 1e3 / hz; t += d; if (r !== size) { size = r; T.settle(); G.settle(); } l = rule(d, t, calm(t), true); r = S.feed(d, t, r); if (t > (seconds - 30) * 1e3) { n++; if (d < 17) good++; }
    const z = [r.toFixed(2), G.k, l].join(' '); if (z !== last) log.push([+(t / 1e3).toFixed(1), last = z]); }
  lage.an = false; return { log, r, k: G.k, l, rest: good / n, zeig: JSON.stringify(log) };
}
/** Gemessen am 1. Januar 2027 auf einer Radeon 890M, 1536 × 830 CSS-Punkte. kraft 1: volle Leistung, .5: Flüstermodus mit ladendem Akku */
const radeon = (kraft, mp = 1.275) => (r, k, l) => (l < 0 ? 1.5 + .9 * mp * r * r : 2.8 + 1.25 * mp * r * r + 3.32 * mp * r * r * k * k + [1.2, 2, 3.4, 5, 7, 9][l]) / kraft;
test('Bauansicht: eine starke Karte zeichnet immer voll, mit dem feinsten Licht', () => { const r = bau(radeon(4), 120); assert.deepEqual([r.r, r.k, r.l], [1.75, 1, 5], r.zeig); assert.ok(r.log.every(q => q[1].startsWith('1.75 1 ')), r.zeig); });
test('Bauansicht: Die Karte des PCs schafft 60 Bilder mit voller Leinwand und verfolgtem Licht', () => { const r = bau(radeon(1), 300); assert.deepEqual([r.r, r.k, r.l], [1.75, .62, 1], r.zeig); assert.ok(r.rest > .97, String(r.rest)); });
test('Bauansicht: Auch mit halber Kraft werden es 60 Bilder, und gespart wird nicht mehr als nötig', () => { for (const kraft of [.85, .75, .65, .55, .5, .42]) for (const hz of [60, 120]) { const f = radeon(kraft), r = bau(f, 300, { hz }); assert.ok(f(r.r, r.k, r.l) < 18.3 && r.l >= 0, kraft + ' ' + r.zeig); assert.ok(r.rest > .9, kraft + ' ' + r.rest); assert.ok(r.log.length < 22, 'wechselt zu oft: ' + r.zeig); } });
test('Bauansicht: Nach dem Öffnen sind 60 Bilder in wenigen Sekunden gefunden', () => { for (const [kraft, sek] of [[1, 3], [.65, 4.5], [.5, 6.5]]) { const f = radeon(kraft), r = bau(f, 60), z = r.log.find(q => { const [a, k, l] = q[1].split(' ').map(Number); return f(a, k, l) < 16.6; }); assert.ok(z && z[0] <= sek, kraft + ' ' + r.zeig); } });
test('Bauansicht: War der Anfang nur schwer, ist nach zwölf Sekunden alles wieder fein', () => { const f = radeon(1.05), r = bau((a, k, l, t) => f(a, k, l) * (t < 3e3 ? 1.8 : 1), 12); assert.deepEqual([r.r, r.k], [1.75, .62], r.zeig); });
test('Bauansicht: War der Rechner nur kurz beschäftigt, kommt alles zurück', () => { const f = radeon(1.6), r = bau((...a) => f(...a) * (a[3] < 20e3 ? 3 : 1), 120); assert.deepEqual([r.r, r.k], [1.75, 1], r.zeig); assert.ok(r.l >= 1, r.zeig); });
test('Bauansicht: Bremst etwas anderes, bleibt fast immer alles fein', () => { let fein = 0, n = 0; const r = bau((a, k, l, t) => { n++; if (a === 1.75 && k === 1 && l > 0) fein++; return 30; }, 900); assert.ok(fein / n > .9, fein / n + ' ' + r.zeig); });
test('Bauansicht: Reicht es nirgends für 60 Bilder, gilt das Feinste, was genauso schnell ist', () => { const r = bau(radeon(.36), 100); assert.ok(r.l >= 0 && r.r > 1, r.zeig); assert.ok(radeon(.36)(r.r, r.k, r.l) < 33.4, r.zeig); });
test('Bauansicht: Ohne Grafikkarte geht das Licht nach wenigen Sekunden aus', () => { const r = bau(radeon(1 / 60), 60); assert.ok(r.log.find(q => / -1$/.test(q[1]))[0] < 25, r.zeig); });
test('Bauansicht: Auf einem Bildschirm mit wenig Punkten wird die Leinwand höchstens ein Fünftel kleiner', () => { const r = bau(radeon(.45), 200, { top: 1 }); assert.ok(r.r >= .8 && r.l >= 0, r.zeig); assert.ok(radeon(.45)(r.r, r.k, r.l) < 18.3, r.zeig); });
test('Bauansicht: Während gebaut wird, wird nicht ausprobiert, ob es feiner geht', () => { const f = radeon(1), r = bau((a, k, l, t) => f(a, k, l) * (t < 20e3 ? 1 : .2), 200, { calm: () => false }); assert.ok(r.k < 1, r.zeig); });
test('Schärfe: Nach dem Zimmer kommt in der Bauansicht die volle Leinwand zurück', () => { const s = sharpness(); lage.an = false; let r = 1.75, t = 0; for (let i = 0; i < 400; i++) { const d = 20 + 5 * r * r; t += d; r = s.feed(d, t, r); } assert.ok(r < 1.75); lage.an = true; lage.soll = 0; assert.equal(s.feed(16, t + 16, r), 1.75); lage.soll = 1.25; assert.equal(s.feed(16, t + 32, 1.75), 1.25); lage.an = false; });
test('Tempo: Solange das gröbere Zeichnen noch etwas bringen kann, bleibt das Licht, feiner werden darf es', () => { const g = tempo(PC); let t = 0; while (t < 30e3) { t += 50; g.feed(50, t, true, true); } assert.equal(g.level, tempo(PC).level); let least = 9; while (t < 40e3) { t += 50; least = Math.min(least, g.feed(50, t)); } assert.ok(least < tempo(PC).level); const h = tempo(PC); t = 0; while (t < 20e3) { t += 10; h.feed(10, t, true, true); } assert.ok(h.level > tempo(PC).level); });
