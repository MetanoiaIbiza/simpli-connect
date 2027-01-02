// Zählt der C++-Kern dieselben Teile wie die Original-Stückliste? 400 zufällige Möbel.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createEngine, PARTS, base } from '../src/web/engine.js';
import { valid, bom, encode, decode, carouselTypes, START, LOW, lifted, own, tall, fitsLow, lowSpots, stack, tidy, size, bent, clone, footPrice, widen, roomy, swaps, mend, cost } from '../src/web/design.js'; import { first } from '../src/web/chain.js'; import { readParts } from '../src/web/parts.js';
let s = 11; const rnd = n => (s = (s * 48271) % 2147483647) % n;
export function random() {
  const low = !rnd(3), cols = Array.from({ length: 1 + rnd(6) }, () => { const w = rnd(3) ? 80 : 40; return { w, cells: Array.from({ length: 1 + rnd(low ? 2 : 5) }, () => { const m = rnd(3) ? 0 : 1 + rnd(3), l = carouselTypes(w, m); return { t: l[rnd(l.length)], c: rnd(7), m }; }) }; });
  return low ? crown({ cols }) : { cols }; // den 20er-Aufsatz tragen nur 40 und 80 cm
}
/** Setzt bis zu drei 20er-Aufsätze auf Spalten, die einen tragen dürfen */
const crown = d => { for (let n = rnd(4); n > 0; n--) { const l = lowSpots(d); if (l.length) d.cols[l[rnd(l.length)]].cells.push({ t: LOW, c: rnd(7), m: rnd(3) ? 0 : 1 + rnd(3) }); } return d; };
const bare = d => { d.cols.forEach(c => { if (lifted(c)) c.cells.pop(); }); return d; };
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
test('Bis 24 Spalten und 10 Ebenen: jedes Teil hat Platz, die Stückliste stimmt, eine 25. Spalte gibt es nicht', () => {
  const row = (n, rows, f) => ({ cols: Array.from({ length: n }, (_, i) => { const w = f ? f(i) : rnd(3) ? 80 : 40; return { w, cells: Array.from({ length: rows }, () => { const m = rnd(3) ? 0 : 1 + rnd(3), l = carouselTypes(w, m); return { t: l[rnd(l.length)], c: rnd(7), m }; }) }; }) });
  const room = d => { engine.setGrid(d, 0); engine.x.rebuild(3, 0, 0); for (let i = 0; i < 24; i++) engine.x.update(.08, 9); assert.deepEqual(drawn(), pieces(d), encode(d)); engine.count.forEach((n, k) => { const cap = engine.meshes[k].matrix.length / 16; assert.ok(n < cap, `Netz ${k}: ${n} von ${cap}`); }); };
  for (const w of [80, 40]) for (const m of [0, 1]) for (const t of carouselTypes(w, m)) room({ cols: Array.from({ length: 24 }, () => ({ w, cells: Array.from({ length: 10 }, () => ({ t, c: 1, m })) })), foot: 2 }); // je Modul das dichteste Möbel
  for (let i = 0; i < 20; i++) { const d = row(24, 1 + rnd(10)); room(d); assert.ok(valid(d)); assert.deepEqual(decode(encode(d)), d); }
  assert.equal(decode(encode(row(25, 1))), null);
  const nook = (a, b) => { const l = row(a, 2, () => 80), r = row(b, 2, () => 80), t = c => c.cells.forEach(m => { m.t = 4; m.m = 0; }); [...l.cols, ...r.cols].forEach(t); return { cols: [...l.cols, { w: 40, k: true, cells: [{ t: 4, c: 1, m: 0 }, { t: 4, c: 1, m: 0 }] }, ...r.cols] }; };
  assert.ok(valid(nook(12, 11))); assert.ok(!valid(nook(13, 2))); room(nook(12, 11)); // ein Schenkel über Eck hat höchstens 12 Spalten
});
test('Ein neues Modul startet dort, wo es im Karussell steht, und macht bis zum Losfliegen die Fahrt der Kamera mit', () => {
  const x = engine.x, one = { cols: [{ w: 80, cells: [{ t: 1, c: 3, m: 0 }] }] }, two = { cols: [...clone(one).cols, { w: 80, cells: [{ t: 1, c: 3, m: 0 }] }] };
  const all = () => engine.meshes.flatMap((m, i) => Array.from({ length: engine.count[m.k ?? i] }, (_, j) => ({ p: [...m.matrix.subarray(j * 16 + 12, j * 16 + 15)] })));
  const mid = l => [0, 1, 2].map(i => l.reduce((n, q) => n + q.p[i], 0) / l.length), near = (a, b, e, t) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${t}: ${a} statt ${b}`));
  const rest = d => { engine.setGrid(d, 0); x.rebuild(3, 0, 0); for (let i = 0; i < 90; i++) x.update(.03, 9); };
  rest(two); const place = () => all().map(q => q.p.map(v => (Math.round(v * 1e3) / 1e3 + 0).toFixed(3)).join()).sort(), goal = place();
  rest(one); const still = all().length; engine.setGrid(two, 0); engine.io.set([.5, .3, 2, 0, 0, 0, 1, .25, 0]); x.rebuild(0, 0, 1); x.update(.004, 9);
  const round = c => all().filter(q => Math.hypot(...q.p.map((v, i) => v - c[i])) < .3), a = round([.5, .3, 2]); assert.ok(a.length > 10 && all().length > still); near(mid(a), [.5, .3, 2], .06, 'Start');
  engine.io.set([.1, .2, -.3, 0, Math.SQRT1_2, 0, Math.SQRT1_2]); assert.ok(x.carry() > 0); x.update(0, 0); const [u, v, w] = mid(a), b = round([w + .1, v + .2, -u - .3]); assert.equal(b.length, a.length); near(mid(b), [w + .1, v + .2, -u - .3], .02, 'nach der Vierteldrehung'); // Vierteldrehung: x wird z, z wird -x
  for (let i = 0; i < 200; i++) x.update(.03, 9); assert.deepEqual(place(), goal); engine.io.set([1, 1, 1, 0, 0, 0, 1]); assert.equal(x.carry(), 0); // ist alles eingerastet, bewegt die Kamera nichts mehr
});
test('Nach dem Mitführen mit der Kamera kennt jedes fliegende Teil seine Geschwindigkeit', () => {
  const one = { cols: [{ w: 80, cells: [{ t: 1, c: 3, m: 0 }] }] }, two = { cols: [...one.cols, { w: 80, cells: [{ t: 4, c: 3, m: 0 }] }] }, x = engine.x, DT = .02;
  const list = () => engine.meshes.flatMap(({ k, matrix, vel }) => Array.from({ length: engine.count[k] }, (_, i) => ({ p: [...matrix.subarray(i * 16 + 12, i * 16 + 15)], v: [...vel.subarray(i * 3, i * 3 + 3)] })));
  engine.setGrid(one, 0); x.rebuild(3, 0, 0); for (let i = 0; i < 150; i++) x.update(.03, 9); engine.setGrid(two, 0); engine.io.set([.5, .3, 2, 0, 0, 0, 1, .25, 0]); x.rebuild(0, 0, 1); for (let i = 0; i < 12; i++) x.update(DT, 9);
  const before = list(); x.update(DT, 9); engine.io.set([.01, 0, 0, 0, 0, 0, 1]); assert.ok(x.carry() > 0); x.update(0, 0); const after = list(); assert.equal(after.length, before.length); let fast = 0;
  after.forEach(({ p, v }, i) => { const way = Math.hypot(...p.map((q, j) => (q - before[i].p[j]) / DT)), told = Math.hypot(...v); if (way > .3) fast++; assert.ok(Math.abs(way - told) < .25 + way * .5, `Teil ${i}: ${way} ${told}`); }); assert.ok(fast > 10, 'fliegt ' + fast);
  x.update(0, 0); assert.ok(list().every(q => !Math.hypot(...q.v)), 'ohne Zeit und ohne Mitführen steht alles');
});
const field = k => ({ w: 40, k, cells: Array.from({ length: 1 + rnd(5) }, () => ({ t: 4, c: rnd(7), m: 0 })) });
/** Zufälliges Eckmöbel: side 0 links, 1 rechts, 2 beides */
function nook(side) {
  const d = bare(random()), n = d.cols.length, l = side !== 1, r = side !== 0; if (n < 2 + (side === 2)) return null;
  const a = l ? 1 + rnd(n - 1 - (side === 2)) : 0, b = r ? a + 1 + rnd(n - a - 1) : n; if (r) d.cols.splice(b, 0, field(true)); if (l) d.cols.splice(a, 0, field('l')); return valid(d) ? rnd(2) ? crown(d) : d : null; // jedes zweite darf Aufsätze tragen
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
    const spots = (d, s) => { settle(d); engine.x.bounds(); const mid = (engine.io[0] + engine.io[3]) / 2, l = []; for (const q of engine.meshes) if (['tube80', 'tube80d', 'tube40', 'seg40', 'cin', 'cout', 'shelf80', 'shelf40', 'back80', 'back40', 'side', 'front', 'door', 'fhalf'].includes(q.name)) for (let i = 0; i < engine.count[q.k]; i++) l.push([q.name, ...[12, 13, 14].map((k, j) => { const v = Math.round(((q.matrix[i * 16 + k]) - (j ? 0 : mid)) * (j ? 1 : s) * 437.3); return v === 0 ? 0 : v; })].join(' ')); return l.sort(); };
    assert.deepEqual(spots(m, -1), spots(d, 1), encode(d));
  } assert.ok(n >= 60, `nur ${n}`);
});
test('Eckstück fliegt ein und sitzt danach genau wie neu aufgebaut', () => {
  const row = { cols: [{ w: 80, cells: [{ t: 4, c: 3, m: 0 }, { t: 9, c: 3, m: 0 }] }] }, wing = { w: 80, cells: [{ t: 9, c: 2, m: 0 }] }, k = side => ({ w: 40, k: side, cells: [0, 1].map(() => ({ t: 4, c: 2, m: 0 })) });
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

// ---------- Leitern sind ganze, fertige Teile ----------
const LAD = ['base', 'seg40', 'seg20', 'cap', 'foot', 'plug'].map(n => engine.meshes.find(m => m.name === n));
const pt = (m, i, x, y, z) => [0, 1, 2].map(k => m[i * 16 + k] * x + m[i * 16 + 4 + k] * y + m[i * 16 + 8 + k] * z + m[i * 16 + 12 + k]), gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const GAP = .24; let seams = []; // Luft über der ganzen Leiter und über jedem Aufsatz, wie sie dieses Bild zeigt
/** Hängt jedes gezeichnete Leiterstück starr an seinem Nachbarn? Zerlegt darf zwischen einer Leiter und jedem Aufsatz Luft sein, aber nur genau entlang der Holme. Gibt den Fehler zurück oder null. */
function loose(feet = true) {
  const [base, seg40, seg20, cap, foot, plug] = LAD.map(m => Array.from({ length: engine.count[m.k] }, (_, i) => ({ at: (x, y, z) => pt(m.matrix, i, x, y, z), n: m.name })));
  const segs = [...seg40.map(s => ({ ...s, h: .38 })), ...seg20.map(s => ({ ...s, h: .20 }))], O = q => q.at(0, 0, 0), ON = [...segs, ...cap], fits = (a, b, dy) => gap(a.at(0, dy, 0), O(b)) < 1e-3 && gap(a.at(0, dy, .19), b.at(0, 0, .19)) < 1e-3; // gleiche Lage und gleiche Drehung
  if (feet && foot.length !== 2 * base.length || plug.length !== 2 * cap.length) return 'Füße oder Kappen fehlen';
  for (const [host, small] of feet ? [[base, foot], [cap, plug]] : [[cap, plug]]) for (const h of host) for (const s of [-1, 1]) if (!small.some(q => gap(O(q), h.at(0, 0, s * .19)) < 1e-3)) return `${small[0].n} sitzt nicht an der Leiter`;
  for (const b of base) if (!segs.some(s => fits(b, s, 0))) return 'Fußstück ohne Leiter';
  for (const c of cap) if (!segs.some(s => fits(s, c, s.h))) return 'Kappe ohne Leiter';
  const minus = (a, b) => a.map((v, i) => v - b[i]), above = (s, q, near) => { const o = O(s), up = minus(s.at(0, 1, 0), o), k = up.reduce((n, v) => n + v * v, 0), v = minus(O(q), s.at(0, s.h, 0)), a = v.reduce((n, w, i) => n + w * up[i], 0) / k; return q !== s && a > 0 && a < GAP + (near || 1e-4) && Math.hypot(...v.map((w, i) => w - a * up[i])) < (near || 1e-3) && (near || gap(minus(q.at(0, 0, .19), O(q)), minus(s.at(0, 0, .19), o)) < 1e-3) ? a : 0; };
  seams = []; for (const s of segs) if (!ON.some(q => fits(s, q, s.h)) && !segs.some(q => q !== s && gap(s.at(0, s.h, 0), O(q)) < .03)) { const a = Math.max(...segs.map(q => above(s, q))); if (a) seams.push(a); else if (!segs.some(q => above(s, q, .03))) return `${s.n} ist oben offen`; } // außer der Aufsatz sitzt gleich, zerlegt mit etwas Luft
  return null;
}
test('Leitern fliegen, stehen und gehen nur als ganzes, fertiges Teil', () => {
  const X = engine.x, wide = q => q.w === 80 ? .75 : .38; let d = random(), x0 = 0, seen = 0, step = 0; X.set_open(0, 0, 0); X.jump_hover(0); X.set_targets(0, 0); engine.setGrid(d, x0); X.rebuild(1, 0, 0);
  const run = (sec, what) => { for (let t = 0; t < sec; t += 1 / 60) { X.update(1 / 60, 8); step++; const e = loose(); assert.equal(e, null, `Schritt ${step}, nach ${what}, ${encode(d)}: ${e}`); seen += engine.count[LAD[0].k]; } };
  for (let i = 0; i < 260; i++) {
    const op = rnd(10), m = () => ({ t: 4, c: rnd(7), m: 0 }); let what = '';
    if (op > 3 && op < 8 && d.cols.some(c => c.k)) continue; // Eckmöbel nur laden, aufstocken, zerlegen, Breite umschalten
    if (op === 0) { d = rnd(3) ? random() : nook(rnd(3)) ?? random(); x0 = 0; engine.setGrid(d, x0); X.rebuild(1 + rnd(2), 0, 0); what = 'Laden'; }
    else if (op < 4) { const c = rnd(d.cols.length); if (d.cols[c].cells.length > 5) continue; const r = stack(d.cols[c], m()); tidy(d); if (!valid(d)) { d.cols[c].cells.pop(); continue; } engine.io.set([.3, -.6, 2.2, 0, 0, 0, 1, .35, 0]); engine.setGrid(d, x0); X.rebuild(0, r, c); what = 'oben anbauen'; }
    else if (op === 4 && d.cols.length < 8) { d.cols.push({ w: rnd(2) ? 80 : 40, cells: [m()] }); engine.io.set([.3, -.6, 2.2, 0, .1, 0, .995, .35, 0]); engine.setGrid(d, x0); X.rebuild(0, 0, d.cols.length - 1); what = 'rechts anbauen'; }
    else if (op === 5 && d.cols.length < 8) { d.cols.unshift({ w: rnd(2) ? 80 : 40, cells: [m()] }); x0 -= wide(d.cols[0]); engine.io.set([-.3, -.6, 2.2, 0, 0, 0, 1, .35, 0]); engine.setGrid(d, x0); X.rebuild(0, 0, 0); what = 'links anbauen'; }
    else if (op === 6) { const c = rnd(d.cols.length); if (own(d.cols[c]) > 1) { d.cols[c].cells.splice(own(d.cols[c]) - 1, 1); tidy(d); } else if (d.cols.length > 1) { const w = wide(d.cols[c]); d.cols.splice(c, 1); tidy(d); if (c) X.shift_from(c, -w); else x0 += w; } engine.setGrid(d, x0); X.rebuild(2, 0, 0); what = 'wegnehmen'; }
    else if (op === 7) { const l = lowSpots(d), on = d.cols.filter(lifted); if (on.length && (!l.length || rnd(2))) { on[rnd(on.length)].cells.pop(); engine.setGrid(d, x0); X.rebuild(2, 0, 0); what = 'Aufsatz weg'; } else if (l.length) { const c = l[rnd(l.length)], r = d.cols[c].cells.push({ t: LOW, c: rnd(7), m: 0 }) - 1; engine.io.set([.3, -.6, 2.2, 0, 0, 0, 1, .35, 0]); engine.setGrid(d, x0); X.rebuild(0, r, c); what = 'Aufsatz'; } else continue; }
    else if (op === 8) { const c = rnd(d.cols.length); if (d.cols[c].k) continue; const was = wide(d.cols[c]), next = clone(d); widen(next, c); if (!valid(next)) continue; d = next; const dx = wide(d.cols[c]) - was; X.shift_from(c, dx); if (c < first(d)) x0 -= dx; engine.setGrid(d, x0); X.rebuild(2, 0, 0); what = 'Breite'; }
    else { X.set_targets(rnd(2), 0); X.nudge(x0, .3, .4, .05); what = 'Zerlegen'; }
    run(rnd(3) ? rnd(100) / 100 : 3.2, what); // mal mitten im Flug weiter, mal ausschwingen lassen
  }
  assert.ok(seen > 5000); X.set_targets(0, 0); for (let i = 0; i < 400; i++) X.update(1 / 60, 8); assert.deepEqual(drawn(), pieces(d));
});

// ---------- Breite einer fertigen Spalte: 80 oder 40 ----------
test('Breite umschalten: jedes Modul findet seinen Verwandten, Farbe und Glas bleiben, die Stückliste rechnet', () => {
  for (const w of [80, 40]) for (const m of [0, 1]) for (const t of carouselTypes(w, m)) {
    const d = { cols: [{ w, cells: [{ t, c: 2, m }] }, { w: 80, cells: [{ t: 4, c: 1, m: 0 }] }] }, was = encode(d), made = widen(d, 0), now = d.cols[0].cells[0]; assert.equal(d.cols[0].w, 120 - w);
    assert.ok(carouselTypes(120 - w, m).includes(now.t), `${w}: ${t} wird ${now.t}`); assert.deepEqual([now.c, now.m], [2, m]); assert.ok(valid(d), encode(d)); assert.deepEqual(made, now.t === t ? [] : [[t, now.t]]); assert.notEqual(encode(d), was); assert.equal(size(d).w, 200 - w);
  }
  const d = decode('A530530B430A530'); widen(d, 0); assert.equal(encode(d), 'Ba30a30B430A530'); widen(d, 1); assert.equal(encode(d), 'Ba30a30A430A530'); widen(d, 0); assert.equal(encode(d), 'A930930A430A530');
  const low = decode('A430e30A430'); widen(low, 0); assert.equal(encode(low), 'B430e30A430'); assert.ok(valid(low)); // der Aufsatz bleibt oben drauf
});
test('Breite umschalten am Eckmöbel: Türen gehen von der Ecke weg auf, das Eckfeld bleibt, ein U behält Platz', () => {
  const l = decode('A930D430A430'), r = decode('A430C430A930'); widen(l, 0); widen(r, 2); assert.equal(encode(l), 'Ba30D430A430'); assert.equal(encode(r), 'A430C430Bb30'); assert.ok(valid(l) && valid(r)); assert.throws(() => widen(r, 1), /Eckfeld/);
  const u = decode('A430D430A430C430A430'); assert.ok(roomy(u)); widen(u, 0); assert.ok(roomy(u)); widen(u, 2); assert.ok(!roomy(u)); assert.ok(roomy(decode('A430D430B430B430C430A430')));
});
// ---------- Tauschen: Was passt an diese Stelle, und was ändert sich am Preis? ----------
const diff = (d, r, c, t) => { const q = clone(d); q.cols[c].cells[r].t = t; mend(q); return Math.round((cost(q).sum - cost(d).sum) * 100) / 100; };
test('Tauschen: alle Module dieser Breite mit dem echten Preisunterschied, das Günstigste zuerst, der Entwurf bleibt unberührt', () => {
  for (const [code, r, c] of [['A430A530', 0, 1], ['B430Ba30', 0, 1], ['A431A231', 0, 0], ['B431B231', 0, 1], ['A430430430A530B430430', 1, 0]]) {
    const d = decode(code), m = d.cols[c].cells[r], l = swaps(d, r, c), up = q => [...q].sort((a, b) => a - b); assert.equal(encode(d), code);
    assert.deepEqual(up(l.map(e => e[0])), up(carouselTypes(d.cols[c].w, m.m)), code); assert.deepEqual(l.find(e => e[0] === m.t), [m.t, 0], code);
    l.forEach(([t, p], i) => { assert.equal(p, diff(d, r, c, t), `${code}: ${t}`); assert.ok(!i || p >= l[i - 1][1], code); });
  }
});
test('Tauschen an der Ecke: Es steht nur da, was wirklich passt. Eckfeld und Aufsatz haben nichts zum Tauschen', () => {
  const kinds = (code, r, c) => swaps(decode(code), r, c).map(e => e[0]).sort((a, b) => a - b);
  assert.deepEqual(kinds('A530C430A430', 0, 2), [1, 2, 3, 4]); assert.deepEqual(kinds('A430C430A530', 0, 0), [1, 2, 3, 4]); // eine Klappe am anderen Flügel lässt hier nur offene Fächer
  assert.deepEqual(kinds('A530C430A430', 0, 1), []); assert.deepEqual(kinds('A430e30A430', 1, 0), []); assert.equal(kinds('A430e30A430', 0, 0).length, 10);
});

test('Breite umschalten: alles daneben rückt am Stück nach, ohne zu springen, und steht danach wie neu gebaut', () => {
  const X = engine.x, wide = q => q.w === 80 ? .75 : .38, list = () => engine.meshes.flatMap(q => Array.from({ length: engine.count[q.k] }, (_, i) => [q.name, ...[12, 13, 14].map(j => Math.round(q.matrix[i * 16 + j] * 200) + 0)].join(' '))).sort(), feet = () => Array.from({ length: num('foot') }, (_, i) => [12, 13, 14].map(j => spot('foot', i, j)));
  for (const [code, c] of [['A530530A430B430A930', 1], ['A530530A430B430A930', 2], ['A430Ba30', 0], ['A430C430A930A430B430', 3], ['A430C430A930A430B430', 0], ['B430A430D430A430', 1], ['A430A930D430A430A430C430A430A430', 3], ['A430A930D430A430A430C430A430A430', 1]]) {
    const d = decode(code); let x0 = 0; settle(d); const was = feet(), old = wide(d.cols[c]); widen(d, c); const dx = wide(d.cols[c]) - old; X.shift_from(c, dx); if (c < first(d)) x0 -= dx; engine.setGrid(d, x0); X.rebuild(2, 0, 0); X.update(1 / 60, 8);
    for (const a of was) assert.ok(feet().some(b => gap(a, b) < .03), `${code}, Spalte ${c}: ein Fuß springt`); assert.equal(num('foot'), was.length, `${code}: keine Leiter geht weg`);
    let left = 1, t = 0; while (left && t < 6) { left = X.update(1 / 60, 8); t += 1 / 60; assert.equal(loose(), null, code); } assert.equal(left, 0, 'kommt nicht an'); for (let i = 0; i < 120; i++) X.update(1 / 60, 8); assert.deepEqual(drawn(), pieces(d)); const after = list(); engine.setGrid(d, x0); X.rebuild(3, 0, 0); for (let i = 0; i < 20; i++) X.update(.03, 8); assert.deepEqual(after, list(), `${code}, Spalte ${c}`);
  }
});

// ---------- Füße: schwarz (dabei), verchromt oder Rollen (im Viererset) ----------
const SETS = [null, 'SIM030', 'SIM029'], SHAPES = [['foot'], ['teller_c', 'teller_b'], ['rolle_c', 'rolle_b']], num = k => engine.count[MESH[k]], spot = (k, i, j) => engine.meshes[MESH[k]].matrix[i * 16 + j];
const straight = () => { let d; do d = random(); while (bent(d)); return d; }, lowest = () => Math.min(...['tube80', 'tube80d', 'tube40'].flatMap(k => Array.from({ length: num(k) }, (_, i) => spot(k, i, 13))));
test('Füße: zwei an jeder Leiter, passende Vierersets in der Stückliste, richtige Höhe', () => {
  for (let i = 0; i < 150; i++) {
    const d = straight(), foot = rnd(3), feet = 2 * (d.cols.length + 1); if (foot) d.foot = foot; settle(d); const items = bom(d).items, code = encode(d);
    SHAPES.forEach((l, k) => l.forEach(q => assert.equal(num(q), k === foot ? feet : 0, `${code} ${q}`))); assert.equal(num('bremse_b'), foot === 2 ? feet / 2 : 0, code + ' Bremsen');
    SETS.forEach((id, k) => { if (id) assert.equal(items.filter(q => q.id === id).reduce((n, q) => n + q.quantity, 0), k === foot ? Math.ceil(feet / 4) : 0, code + ' ' + id); });
    assert.ok(Math.abs(lowest() - base(d)) < 1e-4, `${code}: unterste Stange auf ${lowest().toFixed(4)} statt ${base(d).toFixed(4)}`); SHAPES[foot].forEach(q => { for (let j = 0; j < feet; j++) if (foot) assert.ok(Math.abs(spot(q, j, 13)) < 1e-4, code + ' Fuß steht nicht auf dem Boden'); });
    assert.deepEqual(decode(code), d); assert.equal(/F[12]$/.test(code), foot > 0);
  }
});
test('Fußwechsel: Leitern bleiben ganz, nichts taucht in den Boden, danach sitzt alles wie neu aufgebaut', () => {
  const X = engine.x, list = () => engine.meshes.flatMap(q => Array.from({ length: engine.count[q.k] }, (_, i) => [q.name, ...[12, 13, 14].map(j => Math.round(q.matrix[i * 16 + j] * 500) + 0)].join(' '))).sort();
  for (let i = 0; i < 24; i++) {
    const d = straight(), from = rnd(3), to = (from + 1 + rnd(2)) % 3; d.foot = from; settle(d); const now = { ...clone(d), foot: to }; engine.setGrid(now, 0, [rnd(300) / 100, .19, 4.5]); X.rebuild(2, 0, 0); let left = 1, t = 0;
    while (left && t < 6) { left = X.update(1 / 60, 8); t += 1 / 60; assert.equal(loose(false), null, encode(now)); assert.ok(lowest() > Math.min(base(d), base(now)) - .002, 'Möbel sackt ab'); if (i % 6 === 5 && t > .4 && t < .42) { now.foot = from; engine.setGrid(now, 0, [0, .19, 4.5]); X.rebuild(2, 0, 0); } } // jedes sechste Mal mitten im Wechsel zurück
    assert.equal(left, 0, 'kommt nicht an'); assert.ok(t < 3.6, `dauert ${t.toFixed(1)} s`); for (let k = 0; k < 60; k++) X.update(1 / 60, 8); const after = list(); settle(now); assert.deepEqual(after, list(), encode(now));
  }
});
test('Füße: Aufpreis zum jetzigen Stand, an der Ecke nur schwarze', () => {
  const d = START(); assert.equal(footPrice(d, 1), 28.56); assert.equal(footPrice(d, 2), 83.3); assert.equal(footPrice({ ...d, foot: 1 }, 2), 54.74); assert.equal(footPrice({ ...d, foot: 2 }, 0), -83.3); assert.equal(footPrice(d, 0), 0);
  const k = decode('A430C430A530'); for (const foot of [1, 2]) assert.throws(() => bom({ ...k, foot }), /schwarze Füße/); assert.deepEqual(decode('A430C430A530F2'), k); assert.equal(encode({ cols: [], foot: 2 }), ''); assert.equal(decode('A530F3'), null); assert.equal(decode('A530F'), null);
});

// ---------- Welche Leiter steht wo: ganze in 40, 80, 120, 160 und 200 cm, die Sonderleitern 60 und 100, darüber 40er-Aufbaumodule ----------
const KIT = { SIM001: 2, SIM060: 3, SIM002: 4, SIM100: 5, SIM003: 6, SIM004: 8, SIM005: 10, SIM001A: 22 };
const ordered = d => { const l = bom(d).items; return Object.fromEntries(Object.keys(KIT).map(id => [id, l.filter(q => q.id === id).reduce((n, q) => n + q.quantity, 0)])); }, built = () => Object.fromEntries(Object.entries(KIT).map(([id, k]) => [id, engine.x.count_kit(k)]));
test('Jede Leiter hat die Größe aus der Stückliste, auch mitten im Umbau', () => {
  const seen = new Set(), high = () => { const d = random(); if (rnd(2)) return d; for (const c of d.cols) for (let n = rnd(4); n > 0 && c.cells.length < 8; n--) stack(c, { t: 4, c: rnd(7), m: 0 }); tidy(d); return d; };
  for (let i = 0; i < 500; i++) {
    const d = rnd(4) ? high() : nook(rnd(3)) ?? high(); assert.ok(valid(d), encode(d)); engine.setGrid(d, 0); engine.x.rebuild(1 + rnd(3), 0, 0); for (let k = rnd(50); k > 0; k--) engine.x.update(1 / 30, 8);
    const want = ordered(d); assert.deepEqual(built(), want, encode(d)); for (const id in want) if (want[id]) seen.add(id);
  } assert.deepEqual([...seen].sort(), Object.keys(KIT).sort(), 'jede Größe kam vor');
});
/** Abstand zweier Strecken */
function between([p, q], [r, s]) {
  const d = q.map((v, i) => v - p[i]), e = s.map((v, i) => v - r[i]), w = p.map((v, i) => v - r[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], in01 = v => Math.max(0, Math.min(1, v)), A = dot(d, d), B = dot(d, e), C = dot(e, e), D = dot(d, w), E = dot(e, w), den = A * C - B * B;
  let u = den > 1e-9 ? in01((B * E - C * D) / den) : 0, v = (B * u + E) / C; if (v < 0 || v > 1) { v = in01(v); u = in01((B * v - D) / A); } return gap(p.map((x, i) => x + d[i] * u), r.map((x, i) => x + e[i] * v));
}
/** Luft zwischen einer Leiter, die geht oder kommt, und allen anderen. Wer unterwegs ist, wird kleiner gezeichnet, unter halber Größe ist die Leiter schon fast weg. */
function clearance() {
  const base = LAD[0], moving = Array.from({ length: engine.count[base.k] }, (_, i) => { const o = pt(base.matrix, i, 0, 0, 0); return { o, k: gap(pt(base.matrix, i, 0, 0, 1), o), up: pt(base.matrix, i, 0, 1, 0).map((v, j) => v - o[j]) }; }).filter(q => q.k > .5 && q.k < .999); if (!moving.length) return 1;
  const goes = a => moving.some(({ o, k, up }) => { const h = gap(a.rods[2][0].map((v, j) => (v + a.rods[2][1][j]) / 2), o) / k; return Math.abs(k - a.k) < 1e-4 && gap(o.map((v, j) => v + up[j] * h), a.rods[2][0].map((v, j) => (v + a.rods[2][1][j]) / 2)) < 3e-3; }); // steht auf diesem Fußstück
  const l = LAD.slice(1, 3).flatMap(m => Array.from({ length: engine.count[m.k] }, (_, i) => { const at = (y, z) => pt(m.matrix, i, 0, y, z), h = m.name === 'seg40' ? .38 : .2; return { k: gap(at(0, .5), at(0, -.5)), rods: [[at(0, -.19), at(h, -.19)], [at(0, .19), at(h, .19)], [at(0, -.19), at(0, .19)], [at(h, -.19), at(h, .19)]] }; }));
  let least = 1; for (const a of l) if (goes(a)) for (const b of l) if (b.k > .999) for (const r of a.rods) for (const q of b.rods) least = Math.min(least, between(r, q) - .0095 * (a.k + b.k)); return least;
}
test('Beim Aufstocken und Abnehmen wird die ganze Leiter getauscht, die alte steht, bis die neue da ist, und beide berühren sich nicht', () => {
  const X = engine.x, bases = () => Array.from({ length: engine.count[LAD[0].k] }, (_, i) => pt(LAD[0].matrix, i, 0, 0, 0)), cell = () => ({ t: 4, c: 3, m: 0 }); X.set_targets(0, 0);
  const d = { cols: [2, 1].map(n => ({ w: 80, cells: Array.from({ length: n }, cell) })) }, q = d.cols[0]; settle(d); let before = ordered(d);
  const step = (mode, r, what) => { engine.io.set([.3, -.6, 2.2, 0, 0, 0, 1, .35, 0]); engine.setGrid(d, 0); X.rebuild(mode, r, 0); let left = 1, t = 0; const bare = [0, 0];
    while (left && t < 6) { left = X.update(1 / 60, 8); t += 1 / 60; const e = loose(), air = clearance(); assert.equal(e, null, `${what}: ${e}`); assert.ok(air > 0, `${what}: Leitern stoßen nach ${t.toFixed(2)} s zusammen, ${(air * 100).toFixed(1)} cm`); const l = bases(); [0, .75].forEach((x, i) => { if (!l.some(p => Math.hypot(p[0] - x, p[2]) < .02 && p[1] < .06)) bare[i] += 1 / 60; }); }
    assert.equal(left, 0, what); assert.ok(Math.max(...bare) < .95, `${what}: ${Math.max(...bare).toFixed(2)} s ohne Leiter`); const now = ordered(d); assert.deepEqual(built(), now, what); assert.notDeepEqual(now, before, what); before = now; };
  const up = () => { const r = stack(q, cell()); tidy(d); step(0, r, `auf ${size(d).h} cm`); }, down = () => { q.cells.splice(own(q) - 1, 1); tidy(d); step(2, 0, `zurück auf ${size(d).h} cm`); }, ext = () => { if (lifted(q)) { q.cells.pop(); step(2, 0, `Aufsatz weg, wieder ${size(d).h} cm`); } else { assert.ok(fitsLow(d, 0)); step(0, q.cells.push({ t: LOW, c: 3, m: 0 }) - 1, `Aufsatz auf ${size(d).h} cm`); } };
  for (let n = 3; n <= 7; n++) up(); for (let n = 6; n >= 2; n--) down();
  // 20er-Aufsatz: Aus 80 wird die ganze 100, aus 40 die ganze 60. Kommt ein Fach auf 60, sind es 100, auf 100 sind es 120 ohne Aufsatz.
  const at = (h, ...l) => { assert.equal(size(d).h, h); for (const id of l) assert.ok(before[id], `${h} cm: ${id} fehlt`); assert.equal(before.SIM060 > 0, h === 60); assert.equal(before.SIM100 > 0, h === 100); };
  ext(); at(100, 'SIM100'); ext(); at(80, 'SIM002'); down(); at(40, 'SIM001'); ext(); at(60, 'SIM060'); up(); at(100, 'SIM100'); up(); at(120, 'SIM003'); assert.equal(lifted(q), false); down(); at(80, 'SIM002'); ext(); down(); at(60, 'SIM060'); ext(); at(40, 'SIM001');
});
test('Einen 20er-Aufsatz gibt es nur auf 40 und 80 cm, nie ein 20er-Aufbaumodul', () => {
  for (const w of [80, 40]) for (let n = 1; n <= 10; n++) {
    const code = `${w === 80 ? 'A' : 'B'}${'430'.repeat(n)}`, d = decode(code), ok = n < 3; assert.equal(fitsLow(d, 0), ok, `${n * 40} cm`); d.cols[0].cells.push({ t: LOW, c: 3, m: 0 }); assert.equal(valid(d), ok, `${n * 40} cm`);
    const open = decode(code + 'X'), l = ordered(open), over = Math.max(0, n - 5); assert.equal(lifted(open.cols[0]), ok); assert.equal(size(open).h, n * 40 + (ok ? 20 : 0)); // alte Links öffnen ohne Aufsatz
    const id = ok ? ['SIM060', 'SIM100'][n - 1] : ['SIM003', 'SIM004', 'SIM005'][Math.min(n, 5) - 3]; for (const k in l) assert.equal(l[k], k === id ? 2 : k === 'SIM001A' ? 2 * over : 0, `${n * 40} cm, ${k}`);
  }
  for (let i = 0; i < 400; i++) { const d = rnd(4) ? random() : nook(rnd(3)) ?? random(); assert.ok(!bom(d).items.some(q => q.id === 'SIM001B'), encode(d)); for (const c of d.cols) assert.ok(!lifted(c) || [60, 100].includes(tall(c)), encode(d)); }
  assert.equal(encode(decode('A430430C430430A430430X')), 'A430430e30C430430A430430', 'Eckfeld und erste Spalte des Flügels tragen nie einen');
});
/** Möbel aus lauter 80er-Rahmen mit diesen Spaltenhöhen in cm */
// ---------- Zerlegt: die ganze Leiter und jeder 40er-Aufsatz für sich ----------
const NOMINAL = { SIM001: 40, SIM060: 60, SIM002: 80, SIM100: 100, SIM003: 120, SIM004: 160, SIM005: 200 };
/** Jede Leiter von unten nach oben gelesen. Was ohne Luft aufeinander sitzt, ist eine Baugruppe: [200, 40, 40] ist die 2-m-Leiter mit zwei einzelnen Aufsätzen */
function units() {
  const [base, seg40, seg20, cap] = LAD.map(m => Array.from({ length: engine.count[m.k] }, (_, i) => (x, y, z) => pt(m.matrix, i, x, y, z))), segs = [...seg40.map(at => ({ at, h: .38, cm: 40 })), ...seg20.map(at => ({ at, h: .20, cm: 20 }))], on = p => segs.find(s => gap(s.at(0, 0, 0), p) < 1e-3);
  return base.map(b => {
    const out = [], o = b(0, 0, 0), up = b(0, 1, 0).map((v, i) => v - o[i]); let p = o, s = on(p); assert.ok(s, 'Fußstück ohne Leiter');
    while (s) { let cm = 0; for (; s; s = on(p)) { cm += s.cm; p = s.at(0, s.h, 0); } out.push(cm); s = on(p.map((v, i) => v + up[i] * GAP)); if (s) p = s.at(0, 0, 0); }
    assert.ok(cap.some(c => gap(c(0, 0, 0), p) < 1e-3), 'Die Kappe sitzt nicht auf der obersten Baugruppe'); return out;
  });
}
const pull = (on, n = 260) => { engine.x.set_targets(on, 0); for (let i = 0; i < n; i++) engine.x.update(.03, 8); }, shot = () => LAD.map(m => Array.from(m.matrix.subarray(0, engine.count[m.k] * 16)));
const same = (a, b) => a.every((l, k) => l.length === b[k].length && l.every((v, i) => Math.abs(v - b[k][i]) < 1e-3)), text = l => l.map(u => u.join('+')).sort().join(' ');
test('Ein 40er-Stück der Leiter ist ein unten offenes U: zwei Holme, die einzige Sprosse oben', () => {
  const g = readParts(new Uint8Array(readFileSync(new URL('../src/assets/parts.bin', import.meta.url)))), rungs = n => { // Höhen, in denen das Netz die Mitte zwischen den Holmen kreuzt
    const p = g[n].attributes.position, ix = g[n].index.array, l = []; for (let i = 0; i < ix.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const u = ix[i + a], v = ix[i + b], zu = p.getZ(u), zv = p.getZ(v); if (zu * zv < 0) l.push(p.getY(u) + (p.getY(v) - p.getY(u)) * zu / (zu - zv)); } return l; };
  const top = rungs('seg40'), low = rungs('base'); assert.ok(top.length > 20 && Math.min(...top) > .34 && Math.max(...top) < .40, `Sprosse des Aufsatzes ${Math.min(...top)} bis ${Math.max(...top)}`); assert.ok(low.length > 20 && Math.max(...low) < .06, 'die unterste Sprosse gehört zur ganzen Leiter');
});
test('Zerlegt bleibt die Leiter bis 2 m am Stück, jeder 40er-Aufsatz hängt mit Luft für sich darüber, zusammengebaut sitzt alles bündig', () => {
  const free = /* bei geraden Möbeln kennt man jede Leiter */ l => Array.from({ length: l.length + 1 }, (_, b) => Math.max(l[b - 1] ?? 0, l[b] ?? 0)).map(h => h <= 200 ? [h] : [200, ...Array((h - 200) / 40).fill(40)]);
  const check = (d, want) => {
    settle(d); const code = encode(d), still = shot(), q = ordered(d), n = Object.keys(NOMINAL).reduce((n, id) => n + q[id], 0); assert.equal(loose(), null, code); assert.equal(seams.length, 0, `${code}: zusammengebaut ohne Luft`);
    pull(1); assert.equal(loose(), null, code); assert.equal(seams.length, q.SIM001A, `${code}: eine Fuge je Aufsatz`); for (const a of seams) assert.ok(Math.abs(a - GAP) < 1e-3, `${code}: Luft ${a}`);
    const l = units(); if (want) assert.equal(text(l), text(want), code); assert.equal(l.length, n, code); assert.equal(engine.count[MESH.base], n, code); assert.equal(engine.count[MESH.cap], n, `${code}: je Leiter eine Kappe`); assert.equal(engine.count[MESH.foot], 2 * n, `${code}: nur die Füße der ganzen Leiter`);
    for (const [id, cm] of Object.entries(NOMINAL)) assert.equal(l.filter(u => u[0] === cm).length, q[id], `${code}: ${id}`); assert.ok(l.every(u => u.slice(1).every(h => h === 40) && (u.length < 2 || u[0] === 200)), `${code}: ${text(l)}`);
    for (let k = 0; k < 24; k++) { engine.x.set_targets(rnd(2) ? 1 : rnd(100) / 100, 0); for (let i = 1 + rnd(14); i > 0; i--) engine.x.update(1 / 60, 8); assert.equal(loose(), null, `${code}: mitten im Hin und Her`); } // vor, zurück, schnell gewechselt
    pull(0); assert.equal(loose(), null, code); assert.equal(seams.length, 0, `${code}: wieder zusammen`); assert.ok(same(shot(), still), `${code}: nach dem Zusammenbau wieder genau am Platz`); return q.SIM001A;
  };
  for (const l of [[40], [60], [80], [100], [120], [160], [200], [240], [280], [320], [360], [400], [80, 240, 160], [240, 280, 320, 200], [100, 80, 240], [320, 40, 280], [40, 60, 40]]) { const d = skyline(l); assert.ok(valid(d), l.join()); check(d, free(l)); }
  const kinds = [0, 0, 0], grow = d => { for (const c of d.cols) if (rnd(2) && !lifted(c)) for (let n = rnd(6); n > 0 && c.cells.length < 9; n--) stack(c, { t: 4, c: rnd(7), m: 0 }); tidy(d); return valid(d) ? d : null; }; let parts = 0;
  for (let i = 0; i < 6000 && kinds.some(n => n < 30); i++) { const k = rnd(3); if (kinds[k] >= 30) continue; let d = nook(k); d = d && grow(d); if (!d) continue; kinds[k]++; parts += check(d); } // Eckmöbel, auch gestufte mit gemeinsamen Leitern
  assert.ok(kinds.every(n => n === 30) && parts > 60, [...kinds, parts].join());
});
const skyline = l => ({ cols: l.map(h => ({ w: 80, cells: [...Array.from({ length: h / 40 | 0 }, () => ({ t: 4, c: 3, m: 0 })), ...(h % 40 ? [{ t: LOW, c: 3, m: 0 }] : [])] })) });
test('Leitern mit 60 und 100 cm stehen nur neben gleich großen oder kleineren Spalten, nie neben einer größeren', () => {
  let yes = 0, no = 0; const H = [40, 60, 80, 100, 120, 160]; // alle Möbel mit ein bis vier Spalten
  for (let n = 1; n <= 4; n++) for (let i = 0; i < H.length ** n; i++) {
    const l = Array.from({ length: n }, (_, k) => H[Math.floor(i / H.length ** k) % H.length]), d = skyline(l), ladder = Array.from({ length: n + 1 }, (_, b) => Math.max(l[b - 1] ?? 0, l[b] ?? 0));
    const ok = l.every((h, c) => h % 40 === 0 || ladder[c] === h && ladder[c + 1] === h); // ein Aufsatz braucht links und rechts seine Sonderleiter
    assert.equal(valid(d), ok, l.join(' ')); if (!ok) { no++; const e = tidy(d); assert.ok(e.length && valid(d), l.join(' ')); assert.deepEqual(d.cols.map(own), l.map(h => h / 40 | 0), 'die Module bleiben stehen'); continue; }
    yes++; assert.deepEqual(tidy(d), []); const want = ordered(d); for (const [id, h] of [['SIM001', 40], ['SIM060', 60], ['SIM002', 80], ['SIM100', 100], ['SIM003', 120], ['SIM004', 160]]) assert.equal(want[id], ladder.filter(q => q === h).length, `${l.join(' ')}: ${id}`);
    if (rnd(6) === 0) { settle(d); assert.deepEqual(built(), want, l.join(' ')); assert.deepEqual(drawn(), pieces(d), l.join(' ')); }
  } assert.ok(yes > 250 && no > 500, `${yes} ${no}`);
  for (const [l, ok] of [[[80, 100, 80], 1], [[100, 80, 100], 1], [[40, 60, 40], 1], [[100, 40], 1], [[100, 80, 80, 120], 1], [[60, 80], 0], [[60, 100], 0], [[100, 120], 0], [[120, 100, 120], 0], [[100, 80, 120], 1], [[60, 40, 80], 1], [[40, 60, 80], 0], [[60, 40, 60], 1]]) assert.equal(valid(skyline(l)), !!ok, l.join(' '));
});
test('Screenshot vom 24.12.: Neben 1,20 m passt kein Aufsatz, steht ganz links nur ein 40er-Modul, passt er genau dort', () => {
  const eck = l => { const d = skyline(l); d.cols.splice(l.length - 2, 0, { w: 40, k: true, cells: [0, 1, 2].map(() => ({ t: 4, c: 5, m: 0 })) }); return d; };
  const d = eck([120, 40, 120, 120, 160, 120, 120, 120, 120]); assert.ok(valid(d)); assert.deepEqual(lowSpots(d), []);
  const e = eck([40, 40, 120, 120, 160, 120, 120, 120, 120]), was = ordered(e); assert.deepEqual(lowSpots(e), [0]); e.cols[0].cells.push({ t: LOW, c: 0, m: 0 });
  assert.deepEqual(ordered(e), { ...was, SIM001: 0, SIM060: 2 }, 'zwei 40er-Leitern werden zu zwei 60ern'); assert.deepEqual(lowSpots(e), []); settle(e); assert.deepEqual(built(), ordered(e)); assert.deepEqual(drawn(), pieces(e));
});
test('Aufsatz am Eckmöbel: nie auf dem Eckfeld und nie auf der ersten Spalte eines Flügels', () => {
  for (const [code, spots] of [['A430C430A430', [0]], ['A430C430A430A430', [0, 3]], ['A430D430A430', [2]], ['A430A430D430A430C430A430A430', [0, 3, 6]], ['A430C430430A430430A430', []], ['A430430C430430A430A430', [0, 3]]]) assert.deepEqual(lowSpots(decode(code)), spots, code);
});
test('Aufsatz nur in der Mitte: Zwei Leitern werden getauscht, die äußeren bleiben stehen', () => {
  const d = skyline([80, 80, 80]), X = engine.x; settle(d); assert.deepEqual(lowSpots(d), [0, 1, 2]); const stands = x => Array.from({ length: engine.count[LAD[0].k] }, (_, i) => pt(LAD[0].matrix, i, 0, 0, 0)).some(p => gap(p, [x, .0473, 0]) < .015); // beim Anbauen rückt alles kurz ein paar Millimeter auseinander
  const r = d.cols[1].cells.push({ t: LOW, c: 1, m: 0 }) - 1; engine.io.set([.3, -.6, 2.2, 0, 0, 0, 1, .35, 0]); engine.setGrid(d, 0); X.rebuild(0, r, 1); assert.deepEqual(built(), { ...ordered(skyline([80])), SIM002: 2, SIM100: 2 });
  let left = 1, t = 0; while (left && t < 6) { left = X.update(1 / 60, 8); t += 1 / 60; const e = loose(), air = clearance(); assert.equal(e, null, `${e}`); assert.ok(air > 0, `Leitern stoßen nach ${t.toFixed(2)} s zusammen`); for (const x of [0, 2.25]) assert.ok(stands(x), `Leiter bei ${x} m steht nach ${t.toFixed(2)} s nicht mehr`); } assert.equal(left, 0);
  for (let i = 0; i < 60; i++) X.update(1 / 60, 8); assert.deepEqual(drawn(), pieces(d)); X.bounds(); assert.ok(Math.abs(engine.io[4] - 1.03) < .04, `${engine.io[4]} m hoch`);
  // Anklicken trifft den Aufsatz nur dort, wo er sitzt
  assert.equal(X.pick(1.125, .90, 3, 0, 0, -1), 2 << 5 | 1); for (const x of [.375, 1.875]) assert.ok(X.pick(x, .90, 3, 0, 0, -1) < 0, 'neben dem Aufsatz ist nichts');
});

test('Schraubenlöcher: vertieft ist immer die freie Seite, vorn ist keine Leiter gelocht', () => {
  const [base] = LAD; engine.x.set_targets(0, 0);
  for (let i = 0; i < 60; i++) {
    const d = random(); engine.setGrid(d, 0); engine.x.rebuild(3, 0, 0); for (let k = 0; k < 60; k++) engine.x.update(1 / 30, 8);
    const h = [0, ...d.cols.map(tall), 0], w = d.cols.map(c => c.w === 80 ? .75 : .38);
    for (let k = 0; k < engine.count[base.k]; k++) {
      const o = pt(base.matrix, k, 0, 0, 0), e = pt(base.matrix, k, 1, 0, 0), side = e[0] - o[0]; // die vertiefte Seite zeigt im Bauteil nach +x
      assert.ok(Math.abs(e[2] - o[2]) < 1e-3, 'Löcher zeigen nie nach vorn oder hinten');
      let x = 0, b = 0; while (Math.abs(x - o[0]) > .01) x += w[b++]; if (h[b] !== h[b + 1]) assert.equal(Math.sign(side), h[b] < h[b + 1] ? -1 : 1, `${encode(d)}, Leiter ${b}`);
    }
  }
});
