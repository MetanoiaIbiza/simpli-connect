// Das Modell für die Kamera: Stimmen die Maße in Metern, steht es auf dem Boden, fehlt nichts?
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { freeze } from '../src/web/model.js'; import { readParts, mirrored, mat } from '../src/web/parts.js'; import { createEngine, palette, centre, rise, base, W80, W40, Z } from '../src/web/engine.js'; import * as D from '../src/web/design.js';
let s = 7; const rnd = n => (s = (s * 48271) % 2147483647) % n;
const random = () => { const low = !rnd(3), d = { cols: Array.from({ length: 1 + rnd(4) }, () => { const w = rnd(3) ? 80 : 40; return { w, cells: Array.from({ length: 1 + rnd(low ? 2 : 4) }, () => { const m = rnd(3) ? 0 : 1 + rnd(3), l = D.carouselTypes(w, m); return { t: l[rnd(l.length)], c: rnd(7), m }; }) }; }) }; for (let n = low ? rnd(4) : 0; n > 0; n--) { const l = D.lowSpots(d); if (l.length) d.cols[l[rnd(l.length)]].cells.push({ t: D.LOW, c: rnd(7), m: rnd(3) ? 0 : 1 + rnd(3) }); } return d; }; // 20er-Aufsätze nur, wo sie passen
const file = n => readFileSync(new URL('../src/assets/' + n, import.meta.url)), wasm = file('engine.wasm'), geo = readParts(new Uint8Array(file('parts.bin'))); geo.plater = mirrored(geo.plate);
/** Umriss aller Punkte, wahlweise nur ab einer Höhe: Teller und Rollen sind breiter als die Leiter */
const box = (f, from = -1) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const { geometry: g } of f.groups) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) if (p[i + 1] >= from) for (let c = 0; c < 3; c++) { if (p[i + c] < lo[c]) lo[c] = p[i + c]; if (p[i + c] > hi[c]) hi[c] = p[i + c]; } } return { lo, hi }; };
const near = (a, b, e, why) => assert.ok(Math.abs(a - b) <= e, `${why}: ${a.toFixed(4)} statt ${b.toFixed(4)}`);
const wide = c => c.w === 80 ? W80 : W40, tall = d => base(d) + Math.max(...d.cols.map(rise)), tube = .019;

test('Gerade Möbel: echte Breite, Höhe und Tiefe, Füße auf dem Boden, Standfläche mittig', async () => {
  for (const code of ['A530A530', 'A530530A530530', 'Bd30', 'A530530530530530B430430430430430', 'A730830A411413X', 'A530530A530530e30A530530', 'B430e30A430', 'A930D430430A430430A530530', 'A530530A530530F1', 'A530530B430430A530530F2', 'B430e30A430F2']) {
    const d = D.decode(code), f = await freeze({ wasm, geo }, d), { lo, hi } = box(f), bent = D.bent(d); assert.ok(d, code);
    near(lo[1], 0, .003, code + ' Füße'); near(hi[1], tall(d) + .018, .012, code + ' Höhe'); if (bent) continue; const { lo: a, hi: b } = box(f, base(d) - .011);
    const w = d.cols.reduce((n, c) => n + wide(c), 0) + tube; near(b[0] - a[0], w, .008, code + ' Breite'); near(b[0] + a[0], 0, .006, code + ' Mitte'); near(a[2], -Z - .0095, .006, code + ' Rückseite'); near(b[2], Z + .02, .025, code + ' Vorderseite');
  }
});
test('Alle Netze sind vollständig, Schattenflächen liegen im Bild, jede Farbe ist ein eigenes Netz', async () => {
  for (let i = 0; i < 25; i++) {
    const d = random(), f = await freeze({ wasm, geo }, d), code = D.encode(d), colors = new Set(d.cols.flatMap(q => q.cells.filter(m => !m.m || D.hasFront(m.t)).map(m => m.c)));
    assert.equal(f.groups.filter(g => g.kind === 'paint').length, colors.size, code);
    for (const { geometry: g, kind } of f.groups) { const n = g.attributes.position.count, u = g.attributes.uv.array; assert.ok(n > 0 && g.index.count % 3 === 0, kind); assert.ok(g.index.array.every(k => k < n)); assert.ok(u.every(v => v >= -1e-6 && v <= 1.000001)); assert.ok(g.attributes.normal.array.every(Number.isFinite)); }
  }
});
test('Vorhandene Teile bleiben alle im Modell; nur ein riesiges Möbel verliert Kleinteile, nie Flächen', async () => {
  const count = async d => { const e = await createEngine(wasm); palette(e); e.setGrid(d, centre(d)); e.x.rebuild(3, 0, 0); e.x.update(9, 9); return e.meshes.reduce((n, { name, k }) => n + (name === 'thread' ? 0 : e.count[k] * geo[name].index.count), 0); };
  const corners = f => f.groups.reduce((n, g) => n + g.geometry.index.count, 0), d = D.decode('A530530A730830'); assert.equal(corners(await freeze({ wasm, geo }, d)), await count(d));
  const big = { cols: Array.from({ length: 6 }, () => ({ w: 80, cells: Array.from({ length: 6 }, () => ({ t: 4, c: 3, m: 0 })) })) }, f = await freeze({ wasm, geo }, big, [], 150000), full = await freeze({ wasm, geo }, big, [], 1e9);
  assert.ok(corners(f) < corners(full)); const area = q => q.groups.find(g => g.kind === 'paint').geometry.index.count; assert.equal(area(f), area(full));
});
test('Geöffnete Fächer sind auch im Modell offen', async () => {
  const d = D.decode('A530'), shut = box(await freeze({ wasm, geo }, d)), open = box(await freeze({ wasm, geo }, d, [[0, 0]])); assert.ok(open.hi[2] > shut.hi[2] + .15);
});
