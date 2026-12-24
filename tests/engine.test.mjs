// Zählt der C++-Kern dieselben Teile wie die Original-Stückliste? 400 zufällige Möbel.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createEngine, PARTS } from '../src/web/engine.js';
import { valid, bom, encode, decode, carouselTypes, START, canExt, size } from '../src/web/design.js';
let s = 11; const rnd = n => (s = (s * 48271) % 2147483647) % n;
export function random() {
  const low = !rnd(3), cols = Array.from({ length: 1 + rnd(6) }, () => { const w = rnd(3) ? 80 : 40; return { w, cells: Array.from({ length: 1 + rnd(low ? 2 : 5) }, () => { const m = rnd(3) ? 0 : 1 + rnd(3), l = carouselTypes(w, m); return { t: l[rnd(l.length)], c: rnd(7), m }; }) }; });
  return { cols, ext: low && !!rnd(4) }; // den 20er-Aufsatz tragen nur 40 und 80 cm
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

// ---------- Leitern sind ganze, fertige Teile ----------
const LAD = ['base', 'seg40', 'seg20', 'cap', 'foot', 'plug'].map(n => engine.meshes.find(m => m.name === n));
const pt = (m, i, x, y, z) => [0, 1, 2].map(k => m[i * 16 + k] * x + m[i * 16 + 4 + k] * y + m[i * 16 + 8 + k] * z + m[i * 16 + 12 + k]), gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Hängt jedes gezeichnete Leiterstück starr an seinem Nachbarn? Gibt den Fehler zurück oder null. */
function loose() {
  const [base, seg40, seg20, cap, foot, plug] = LAD.map(m => Array.from({ length: engine.count[m.k] }, (_, i) => ({ at: (x, y, z) => pt(m.matrix, i, x, y, z), n: m.name })));
  const segs = [...seg40.map(s => ({ ...s, h: .38 })), ...seg20.map(s => ({ ...s, h: .20 }))], O = q => q.at(0, 0, 0), ON = [...segs, ...cap], fits = (a, b, dy) => gap(a.at(0, dy, 0), O(b)) < 1e-3 && gap(a.at(0, dy, .19), b.at(0, 0, .19)) < 1e-3; // gleiche Lage und gleiche Drehung
  if (foot.length !== 2 * base.length || plug.length !== 2 * cap.length) return 'Füße oder Kappen fehlen';
  for (const [host, small] of [[base, foot], [cap, plug]]) for (const h of host) for (const s of [-1, 1]) if (!small.some(q => gap(O(q), h.at(0, 0, s * .19)) < 1e-3)) return `${small[0].n} sitzt nicht an der Leiter`;
  for (const b of base) if (!segs.some(s => fits(b, s, 0))) return 'Fußstück ohne Leiter';
  for (const c of cap) if (!segs.some(s => fits(s, c, s.h))) return 'Kappe ohne Leiter';
  for (const s of segs) if (!ON.some(q => fits(s, q, s.h)) && !segs.some(q => q !== s && gap(s.at(0, s.h, 0), O(q)) < .03)) return `${s.n} ist oben offen`; // außer der Aufsatz sitzt gleich
  return null;
}
test('Leitern fliegen, stehen und gehen nur als ganzes, fertiges Teil', () => {
  const X = engine.x, wide = q => q.w === 80 ? .75 : .38; let d = random(), x0 = 0, seen = 0, step = 0; d.ext = false; X.set_open(0, 0, 0); X.jump_hover(0); X.set_targets(0, 0); engine.setGrid(d, x0); X.rebuild(1, 0, 0);
  const run = (sec, what) => { for (let t = 0; t < sec; t += 1 / 60) { X.update(1 / 60, 8); step++; const e = loose(); assert.equal(e, null, `Schritt ${step}, nach ${what}, ${encode(d)}: ${e}`); seen += engine.count[LAD[0].k]; } };
  for (let i = 0; i < 260; i++) {
    const op = rnd(9), m = () => ({ t: 4, c: rnd(7), m: 0 }); let what = '';
    if (op > 3 && op < 8 && d.cols.some(c => c.k)) continue; // Eckmöbel nur laden, aufstocken, zerlegen
    if (op === 0) { d = rnd(3) ? random() : nook(rnd(3)) ?? random(); x0 = 0; engine.setGrid(d, x0); X.rebuild(1 + rnd(2), 0, 0); what = 'Laden'; }
    else if (op < 4) { const c = rnd(d.cols.length); if (d.cols[c].cells.length > 5) continue; const r = d.cols[c].cells.push(m()) - 1; d.ext &&= canExt(d); if (!valid(d)) { d.cols[c].cells.pop(); continue; } engine.io.set([.3, -.6, 2.2, 0, 0, 0, 1, .35, 0]); engine.setGrid(d, x0); X.rebuild(0, r, c); what = 'oben anbauen'; }
    else if (op === 4 && d.cols.length < 8) { d.cols.push({ w: rnd(2) ? 80 : 40, cells: [m()] }); engine.io.set([.3, -.6, 2.2, 0, .1, 0, .995, .35, 0]); engine.setGrid(d, x0); X.rebuild(0, 0, d.cols.length - 1); what = 'rechts anbauen'; }
    else if (op === 5 && d.cols.length < 8) { d.cols.unshift({ w: rnd(2) ? 80 : 40, cells: [m()] }); x0 -= wide(d.cols[0]); engine.io.set([-.3, -.6, 2.2, 0, 0, 0, 1, .35, 0]); engine.setGrid(d, x0); X.rebuild(0, 0, 0); what = 'links anbauen'; }
    else if (op === 6) { const c = rnd(d.cols.length); if (d.cols[c].cells.length > 1) d.cols[c].cells.pop(); else if (d.cols.length > 1) { const xr = d.cols.slice(0, c + 1).reduce((n, q) => n + wide(q), x0), w = wide(d.cols[c]); d.cols.splice(c, 1); if (c) X.shift_right_of(xr - .002, -w); else x0 += w; } engine.setGrid(d, x0); X.rebuild(2, 0, 0); what = 'wegnehmen'; }
    else if (op === 7) { if (!canExt(d)) continue; d.ext = !d.ext; engine.setGrid(d, x0); X.rebuild(2, 0, 0); what = 'Aufsatz'; }
    else { X.set_targets(rnd(2), 0); X.nudge(x0, .3, .4, .05); what = 'Zerlegen'; }
    run(rnd(3) ? rnd(100) / 100 : 3.2, what); // mal mitten im Flug weiter, mal ausschwingen lassen
  }
  assert.ok(seen > 5000); X.set_targets(0, 0); for (let i = 0; i < 400; i++) X.update(1 / 60, 8); assert.deepEqual(drawn(), pieces(d));
});

// ---------- Welche Leiter steht wo: ganze in 40, 80, 120, 160 und 200 cm, die Sonderleitern 60 und 100, darüber 40er-Aufbaumodule ----------
const KIT = { SIM001: 2, SIM060: 3, SIM002: 4, SIM100: 5, SIM003: 6, SIM004: 8, SIM005: 10, SIM001A: 22 };
const ordered = d => { const l = bom(d).items; return Object.fromEntries(Object.keys(KIT).map(id => [id, l.filter(q => q.id === id).reduce((n, q) => n + q.quantity, 0)])); }, built = () => Object.fromEntries(Object.entries(KIT).map(([id, k]) => [id, engine.x.count_kit(k)]));
test('Jede Leiter hat die Größe aus der Stückliste, auch mitten im Umbau', () => {
  const seen = new Set(), tall = () => { const d = random(); for (const c of d.cols) for (let n = rnd(4); n > 0 && c.cells.length < 8; n--) c.cells.push({ t: 4, c: rnd(7), m: 0 }); d.ext &&= canExt(d); return d; };
  for (let i = 0; i < 500; i++) {
    const d = rnd(4) ? tall() : nook(rnd(3)) ?? tall(); if (!valid(d)) continue; engine.setGrid(d, 0); engine.x.rebuild(1 + rnd(3), 0, 0); for (let k = rnd(50); k > 0; k--) engine.x.update(1 / 30, 8);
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
  const d = { cols: [2, 1].map(n => ({ w: 80, cells: Array.from({ length: n }, cell) })), ext: false }, stack = d.cols[0].cells; settle(d); let before = ordered(d);
  const step = (mode, r, what) => { engine.io.set([.3, -.6, 2.2, 0, 0, 0, 1, .35, 0]); engine.setGrid(d, 0); X.rebuild(mode, r, 0); let left = 1, t = 0; const bare = [0, 0];
    while (left && t < 6) { left = X.update(1 / 60, 8); t += 1 / 60; const e = loose(), air = clearance(); assert.equal(e, null, `${what}: ${e}`); assert.ok(air > 0, `${what}: Leitern stoßen nach ${t.toFixed(2)} s zusammen, ${(air * 100).toFixed(1)} cm`); const l = bases(); [0, .75].forEach((x, i) => { if (!l.some(p => Math.hypot(p[0] - x, p[2]) < .02 && p[1] < .06)) bare[i] += 1 / 60; }); }
    assert.equal(left, 0, what); assert.ok(Math.max(...bare) < .95, `${what}: ${Math.max(...bare).toFixed(2)} s ohne Leiter`); const now = ordered(d); assert.deepEqual(built(), now, what); assert.notDeepEqual(now, before, what); before = now; };
  const up = () => { stack.push(cell()); d.ext &&= canExt(d); step(0, stack.length - 1, `auf ${size(d).h} cm`); }, down = () => { stack.pop(); step(2, 0, `zurück auf ${size(d).h} cm`); }, ext = () => { d.ext = !d.ext; step(2, 0, `Aufsatz ${d.ext ? 'auf' : 'weg, wieder'} ${size(d).h} cm`); };
  for (let n = 3; n <= 7; n++) up(); for (let n = 6; n >= 2; n--) down();
  // 20er-Aufsatz: Aus 80 wird die ganze 100, aus 40 die ganze 60. Kommt ein Fach auf 60, sind es 100, auf 100 sind es 120 ohne Aufsatz.
  const at = (h, ...l) => { assert.equal(size(d).h, h); for (const id of l) assert.ok(before[id], `${h} cm: ${id} fehlt`); assert.equal(before.SIM060 > 0, h === 60); assert.equal(before.SIM100 > 0, h === 100); };
  ext(); at(100, 'SIM100'); ext(); at(80, 'SIM002'); down(); at(40, 'SIM001'); ext(); at(60, 'SIM060'); up(); at(100, 'SIM100'); up(); at(120, 'SIM003'); assert.equal(d.ext, false); down(); at(80, 'SIM002'); ext(); down(); at(60, 'SIM060'); ext(); at(40, 'SIM001');
});
test('Einen 20er-Aufsatz gibt es nur auf 40 und 80 cm, nie ein 20er-Aufbaumodul', () => {
  for (const w of [80, 40]) for (let n = 1; n <= 10; n++) {
    const cells = Array.from({ length: n }, () => ({ t: 4, c: 3, m: 0 })), d = { cols: [{ w, cells }], ext: true }, ok = n < 3; assert.equal(canExt(d), ok, `${n * 40} cm`); assert.equal(valid(d), ok, `${n * 40} cm`);
    const open = decode(`${w === 80 ? 'A' : 'B'}${'430'.repeat(n)}X`), l = ordered(open), tall = Math.max(0, n - 5); assert.equal(open.ext, ok); assert.equal(size(open).h, n * 40 + (ok ? 20 : 0)); // alte Links öffnen ohne Aufsatz
    const id = ok ? ['SIM060', 'SIM100'][n - 1] : ['SIM003', 'SIM004', 'SIM005'][Math.min(n, 5) - 3]; for (const k in l) assert.equal(l[k], k === id ? 2 : k === 'SIM001A' ? 2 * tall : 0, `${n * 40} cm, ${k}`);
  }
  for (let i = 0; i < 400; i++) { const d = rnd(4) ? random() : nook(rnd(3)) ?? random(); assert.ok(!bom(d).items.some(q => q.id === 'SIM001B'), encode(d)); assert.ok(!d.ext || [60, 100].includes(size(d).h), encode(d)); }
  assert.equal(decode('A430430C430430A430430X').ext, false, 'an der Ecke nie');
});

test('Schraubenlöcher: vertieft ist immer die freie Seite, vorn ist keine Leiter gelocht', () => {
  const [base] = LAD; engine.x.set_targets(0, 0);
  for (let i = 0; i < 60; i++) {
    const d = random(); d.ext = false; engine.setGrid(d, 0); engine.x.rebuild(3, 0, 0); for (let k = 0; k < 60; k++) engine.x.update(1 / 30, 8);
    const h = [0, ...d.cols.map(c => c.cells.length), 0], w = d.cols.map(c => c.w === 80 ? .75 : .38);
    for (let k = 0; k < engine.count[base.k]; k++) {
      const o = pt(base.matrix, k, 0, 0, 0), e = pt(base.matrix, k, 1, 0, 0), side = e[0] - o[0]; // die vertiefte Seite zeigt im Bauteil nach +x
      assert.ok(Math.abs(e[2] - o[2]) < 1e-3, 'Löcher zeigen nie nach vorn oder hinten');
      let x = 0, b = 0; while (Math.abs(x - o[0]) > .01) x += w[b++]; if (h[b] !== h[b + 1]) assert.equal(Math.sign(side), h[b] < h[b + 1] ? -1 : 1, `${encode(d)}, Leiter ${b}`);
    }
  }
});
