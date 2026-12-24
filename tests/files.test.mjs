// Entwurf und Stückliste als Datei: Was gesichert wird, kommt genauso zurück, und Dateien und Links aus dem früheren Konfigurator lassen sich öffnen
import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as D from '../src/web/design.js'; import { toFile, read, csv, LIMIT } from '../src/web/files.js';
import { calculateCornerBom, calculateReferenceBom, createCornerConfig } from '../src/domain/reference-bom.mjs';
let s = 11; const rnd = n => (s = (s * 48271) % 2147483647) % n, pick = l => l[rnd(l.length)];
const CODES = ['A130', 'A530A530', 'A530530A530530', 'A530530A530530e30A530530', 'A530530B430430A530530F2', 'A400411422433', 'A430C430A530', 'A430400430A500530B400C400430A500530', 'A530D430430A430', 'A430D430A430C430A430', 'A430G430A430', 'A430H430A430', 'A430C430A430G430A430', 'A430C430A430G430A430C430A430',
  'A430K0A430', 'A430K1A430', 'A430K2A430', 'A430K3A430', 'K4A430A430', 'K5A430A430', 'K6A430A430', 'K7A430A430', 'A530A430K0A930', 'K5A430A430A430K1A930', 'A430K0B430', 'A530e30A530A430C430A530'];
/** Alles, was die Bestellung ausmacht */
const list = b => [b.totalPrice, b.knownSubtotal, ...b.items.map(i => `${i.id} ${i.quantity} ${i.requiredPieces}`).sort()];
const bare = d => { const { code, ...f } = JSON.parse(toFile(d, 'Test')); assert.equal(code, D.encode(d)); return f; };
const random = foot => { const d = { cols: Array.from({ length: 1 + rnd(6) }, () => { const w = rnd(3) ? 80 : 40; return { w, cells: Array.from({ length: 1 + rnd(4) }, () => { const m = rnd(3) ? 0 : 1 + rnd(3); return { t: pick(D.carouselTypes(w, m)), c: rnd(7), m }; }) }; }) }; if (foot) d.foot = foot; return d; };

test('Ein gesicherter Entwurf öffnet genau gleich, auch wenn nur das Raster in der Datei steht', () => {
  for (const code of CODES) {
    const d = D.decode(code); assert.ok(d, code); assert.deepEqual(read(toFile(d, 'Test')), { designs: [d], lost: 0, flat: false }, code);
    const { designs: [q], lost } = read('\uFEFF' + JSON.stringify(bare(d))); assert.equal(lost, 0); assert.deepEqual(list(D.bom(q)), list(D.bom(d)), code); assert.deepEqual(Object.values(D.size(q)).sort(), Object.values(D.size(d)).sort(), code); if (!/K[4-7]/.test(code)) assert.equal(D.encode(q), code); // ohne Eckfeld nennt das Raster keine Grundreihe
  }
  for (let i = 0; i < 60; i++) { const d = random(rnd(3)); assert.equal(D.encode(read(JSON.stringify(bare(d))).designs[0]), D.encode(d)); }
});
test('Eckmöbel stehen in der Datei so, dass der frühere Konfigurator sie liest', () => {
  const f = JSON.parse(toFile(D.decode('A530D430430A430'), 'Ecke')); assert.equal(f.format, 'simpli-connect-corner'); assert.equal(f.version, 1); assert.deepEqual(list(calculateCornerBom(f.config)), list(D.bom(D.decode('A530D430430A430'))));
});

// ---------- Früherer Konfigurator ----------
const BACK = { 'offenes-fach': 'ohne-seitenwaende', 'ohne-seitenwaende': 'rueckwand-ohne-seiten', 'mit-tuere-links': 'mit-tuer-links', 'mit-tuere-rechts': 'mit-tuer-rechts', 'abschliessbar-rechts': 'mit-abschliessbarer-tuer-links' };
/** So hat er seine Entwürfe abgelegt: Ebenen von oben nach unten, eigene Namen für Module, Material und Füße */
function native(d) {
  const c = D.toConfig(d), glass = { satin: 'satiniert', clear: 'klar', black: 'schwarz' }, tops = D.lifted(d.cols[0]) || d.cols.some(D.lifted), rows = [...c.grid]; if (tops) rows.push(c.top20.map(q => q ? { type: 'offenes-fach', ...q } : { type: 'empty' })); rows.reverse();
  return { columns: c.columns, rows: rows.length, columnWidths: c.columnWidths, rowHeights: [...(tops ? [20] : []), ...c.rowHeights], shelfMaterial: 'metall', baseColor: 'weiss', accentColor: 'none', footType: ['standard', 'adjustable', 'casters'][d.foot || 0],
    grid: rows.map((row, r) => row.map((q, col) => q.type === 'empty' ? { id: `cell-${r}-${col}`, row: r, col, type: pick(['empty', 'ghost']) } : { id: `cell-${r}-${col}`, row: r, col, type: BACK[q.type] ?? q.type, ...(q.color === 'weiss' && rnd(2) ? {} : { color: q.color }), ...(q.material === 'glass' ? { shelfMaterial: 'glas', glassFinish: glass[q.glassFinish] } : rnd(2) ? { shelfMaterial: 'metall' } : {}) })) };
}
test('Gerade Entwürfe von früher öffnen Modul für Modul gleich, egal wie sie eingepackt sind', () => {
  for (const code of [...CODES.filter(c => !D.bent(D.decode(c))), 'A530e30A530e30', 'B430430e30', 'A130230330430']) for (const wrap of [v => v, v => ({ format: 'simpli', version: 3, state: { config: v } }), v => ({ design: v })]) assert.equal(D.encode(read(JSON.stringify(wrap(native(D.decode(code))))).designs[0]), code);
  for (let i = 0; i < 80; i++) { const d = random(rnd(3)); assert.equal(D.encode(read(JSON.stringify(native(d))).designs[0]), D.encode(d)); }
});
test('Früher galten Farbe und Glas oft für das ganze Möbel', () => {
  const v = native(D.decode('A130430')); for (const row of v.grid) for (const q of row) { delete q.color; delete q.shelfMaterial; } const code = o => D.encode(read(JSON.stringify({ ...v, ...o })).designs[0]);
  assert.equal(code({ accentColor: 'rot' }), 'A160460'); assert.equal(code({ baseColor: 'schwarz' }), 'A110410'); assert.equal(code({ shelfMaterial: 'glas' }), 'A101401'); assert.equal(code({ shelfMaterial: 'glas', baseColor: 'schwarz' }), 'A113413'); assert.equal(code({ shelfMaterial: 'glas', glassFinish: 'klar' }), 'A102402');
});
test('Lücken trennen Möbel, unpassende Aufsätze fallen weg, doppelt hohe Fächer werden normal', () => {
  const v = native(D.decode('A530A430430A530530A630')), hole = structuredClone(v); hole.grid.forEach(row => { row[1] = { ...row[1], type: 'empty' }; }); assert.deepEqual(read(JSON.stringify(hole)).designs.map(D.encode), ['A530530A630', 'A530']);
  const over = structuredClone(v); over.rowHeights.unshift(20); over.rows++; over.grid.unshift(over.columnWidths.map((_, col) => ({ row: 0, col, type: col === 1 ? 'ohne-seitenwaende' : 'empty', color: 'rot' }))); const r = read(JSON.stringify(over)); assert.equal(D.encode(r.designs[0]), 'A530A430430e60A530530A630'); assert.equal(r.lost, 0);
  const high = native(D.decode('A530530530A430')); high.rowHeights.unshift(20); high.grid.unshift(high.columnWidths.map((_, col) => ({ row: 0, col, type: col ? 'empty' : 'ohne-seitenwaende', color: 'rot' }))); const h = read(JSON.stringify(high)); assert.equal(D.encode(h.designs[0]), 'A530530530A430'); assert.equal(h.lost, 1);
  const flat = native(D.decode('A430')); flat.rowHeights = [76]; assert.deepEqual(read(JSON.stringify(flat)), { designs: [D.decode('A430')], lost: 0, flat: true });
});
test('Eckentwürfe von früher: gleiche Stückliste, gleiche Form', () => {
  const colors = D.COLORS.map(c => c.key), cell = (w, plain) => { const t = plain ? 4 : pick(D.carouselTypes(w, 0).filter(t => t !== 13)); return { type: D.TYPES[t].key, color: pick(colors) }; }, column = (w, n, plain) => ({ width: w === 80 ? 75 : 38, cells: Array.from({ length: n }, () => cell(w, plain)) }); let made = 0;
  for (let i = 0; i < 400; i++) {
    const variant = pick(['corner40', 'through-hole']), arm = () => Array.from({ length: 1 + rnd(3) }, (_, k) => column(k ? pick([80, 40]) : 80, 1 + rnd(3), rnd(2))), v = { ...createCornerConfig(variant), direction: pick(['left', 'right']), cornerHeight: 3, cornerColors: [pick(colors), pick(colors), pick(colors)], arms: { a: arm(), b: arm() }, ...(variant === 'corner40' ? {} : { hostArm: pick(['a', 'b']) }) }; let want;
    try { want = calculateCornerBom(v); } catch { continue; } const { designs: [d] } = read(JSON.stringify({ format: 'simpli-connect-corner', version: 1, config: v })); made++;
    assert.deepEqual(list(D.bom(d)), list(want), JSON.stringify(v)); const k = D.toCorner(d).joints; assert.equal(k.length, 1); assert.equal(k[0].direction, 'right'); assert.equal(k[0].variant, variant); // die alte Ecke ging immer nach innen
  }
  assert.ok(made > 100, `${made} gültige Ecken geprüft`); made = 0;
  for (let i = 0; i < 600; i++) {
    const n = 2 + rnd(3), runs = Array.from({ length: n }, () => ({ columns: Array.from({ length: 2 + rnd(2) }, () => ({ ...column(80, 2, rnd(2)), ...(rnd(2) ? { reverseFront: true } : {}) })) })), v = { layout: 'corner', version: 2, material: 'metal', footType: 'black-plastic', orientation: rnd(4), facing: pick(['left', 'right']), runs, joints: runs.slice(1).map(() => rnd(2) ? { variant: 'corner40', direction: pick(['left', 'right']), cornerHeight: 2, cornerColors: [pick(colors), pick(colors)] } : { variant: 'through-hole', direction: pick(['left', 'right']), hostArm: pick(['a', 'b']) }) }; let want;
    try { want = calculateCornerBom(v); } catch { continue; } if (runs.reduce((q, r) => q + r.columns.length, n - 1) > D.MAX_COLS) continue; const { designs: [d] } = read(JSON.stringify(v)); made++; assert.deepEqual(list(D.bom(d)), list(want), JSON.stringify(v));
    const turns = v.joints.map(k => k.direction === v.facing ? 'innen' : 'außen'), got = D.toCorner(d).joints.map(k => k.direction === 'right' ? 'innen' : 'außen'); assert.deepEqual(got, v.facing === 'left' ? turns.reverse() : turns);
  }
  assert.ok(made > 100, `${made} gültige Verläufe geprüft`);
});
test('Links und Codes von früher und heute', () => {
  const d = D.decode('A530530B430430A530530F2'), e = D.decode('A530D430430A430'), url = 'https://simpli-connect.com/konfigurator/', b64 = Buffer.from(JSON.stringify(D.toConfig(d))).toString('base64url');
  assert.deepEqual(read(`${url}#reference=${b64}`).designs, [d]); for (const q of '#?') assert.deepEqual(read(`${url}${q}eckentwurf=${encodeURIComponent(JSON.stringify(D.toCorner(e)))}`).designs, [e]);
  for (const code of CODES) for (const text of [code, `#m-${code}`, ` https://x.test/?intro=0#m-${code}\n`]) assert.equal(D.encode(read(text).designs[0]), code);
});
test('Fremde und kaputte Dateien bekommen einen verständlichen Satz', () => {
  const none = /Darin steckt kein Simpli-Entwurf/, v = native(D.decode('A530A530')), change = f => { const q = structuredClone(v); f(q); return JSON.stringify(q); };
  for (const text of ['', 'Hallo', '{}', '[]', 'null', '7', '"A530"x', '{"grid":[]}', '{"grid":[[1]],"columnWidths":[75]}', 'https://simpli-connect.com/', 'https://simpli-connect.com/#reference=abc', JSON.stringify({ grid: {}, columnWidths: 'x' }), change(q => { q.columnWidths[0] = 99; }), change(q => { q.grid[0][0].type = 'constructor'; }), change(q => { q.grid[0][0].color = 'lila'; }), change(q => { q.grid[0][0].glassFinish = 'constructor'; q.grid[0][0].shelfMaterial = 'glas'; })]) assert.throws(() => read(text), none, text);
  assert.throws(() => read(change(q => { q.grid[0].forEach(c => { c.type = 'empty'; }); })), /ist leer/); const air = native(D.decode('A530530')); air.grid[1][0].type = 'empty'; assert.throws(() => read(JSON.stringify(air)), /ohne Halt/);
  const wide = native({ cols: Array.from({ length: 25 }, () => ({ w: 80, cells: [{ t: 4, c: 3, m: 0 }] })) }); assert.throws(() => read(JSON.stringify(wide)), /25 Spalten.*bis zu 24/); assert.throws(() => read(change(q => { q.columnWidths[0] = 38; })), /Spaltenbreite/); assert.ok(LIMIT >= toFile({ cols: Array.from({ length: 24 }, () => ({ w: 80, cells: Array(10).fill({ t: 4, c: 3, m: 3 }) })) }, 'x').length);
});

// ---------- Stückliste ----------
test('Die Tabelle hat jede Position, rechnet auf und öffnet in Excel ohne Umwege', () => {
  for (const code of ['A830A730', 'A530530A530530e30A530530', 'K5A430A430', 'A530530B430430A530530F2']) {
    const d = D.decode(code), b = D.bom(d), text = csv(d); assert.equal(text[0], '\uFEFF'); assert.ok(text.endsWith('\r\n')); const rows = text.slice(1).trimEnd().split('\r\n').map(r => r.slice(1, -1).split('";"')), num = v => +v.replace(',', '.'); assert.ok(rows.every(r => r.length === 7), code);
    const goods = rows.slice(1, 1 + b.items.length), last = rows.at(-1); assert.deepEqual(goods.map(r => r[0]), b.items.map(i => i.id)); for (const r of goods) assert.ok(Math.abs(num(r[2]) * num(r[4]) - num(r[5])) < .011, r.join()); assert.equal(Math.round(goods.reduce((n, r) => n + num(r[5]) * 100, 0)), Math.round(num(last[5]) * 100)); assert.equal(num(last[5]), D.cost(d).sum); assert.doesNotMatch(text, /undefined|NaN|\d\.\d/);
    const open = D.cost(d).open; assert.equal(/Preis auf Anfrage/.test(text), open); assert.match(last[1], open ? /^Bekannte Teile/ : /^Gesamt/); assert.equal(/Durchgangsbohrung, in den Sets/.test(text), open);
  }
  assert.match(csv(D.decode('A830A730')), /"SIM018";[^\r]*;"1,5";"Set"/); // ein halbes Schubladenset
});
