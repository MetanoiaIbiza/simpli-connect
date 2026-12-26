import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as D from '../src/web/design.js';
import { hue, shape, pieces, lookup, modules, article, parts, defaults, variants, origin, TABS, goods, shelf, pack } from '../src/web/shop-data.js';
import { delivery, beside, FREE, SHIP } from '../src/web/delivery.js';

const cents = n => Math.round(n * 100) / 100, price = code => cents(D.bom(D.decode(code)).totalPrice);

test('Jedes Möbel im Shop ist ein gültiger Entwurf und lässt sich wieder in seinen Code verwandeln', () => {
  assert.equal(pieces.length, 41);
  for (const p of pieces) { assert.ok(p.d, p.name); assert.equal(D.encode(D.decode(p.code)), p.code, p.name); assert.ok(p.text.length > 20 && p.name, p.name); assert.ok(price(p.code) > 50, p.name); }
});

test('Kein Aufbau steht doppelt im Regal, und jeder wird in jeder Farbe wiedererkannt', () => {
  assert.equal(new Set(pieces.map(p => shape(p.code))).size, pieces.length);
  for (const p of pieces) for (let c = 0; c < 7; c++) assert.equal(lookup(D.decode(hue(p.code, c))), p, `${p.name} ${c}`);
  for (const p of pieces) for (const f of ['F1', 'F2']) assert.equal(lookup(D.decode(p.code + f)), p, `${p.name} auf anderen Füßen`);
  assert.equal(lookup(D.decode('A110110110110110110')), null);
});

test('Preise der Kollektion in Weiß wie auf der vorigen Website', () => {
  const soll = { 'SR-SIDEBOARD-MIX-1x3': 601.90, 'SR-KLARLINIE-80-2x3': 485.52, 'SR-ORDNUNGSHUETER-80-2x3': 1501.78, 'SR-SCHAUFENSTER-80-2x3': 913.92, 'SR-BUECHERWAND-80-3x3': 619.99, 'SR-TREPPE-80-GESTAFFELT': 1022.21, 'SR-HOCHARCHIVATOR-80-4x3': 1833.79, 'SR-VERTIKALE-KLARHEIT-80-5x2': 947.24,
    'SR-SHOWTOWER-80-5x3': 1367.31, 'SR-LOFT-RIESE-80-4x3': 1416.10, 'SR-KOMPOSITION-80-5x3': 1506.54, 'SR-FAMILIEN-TOWER-80-4x4': 2258.62, 'SR-SYSTEM-MONOLITH-80-5x3': 2347.87, 'SR-LOWBOARD-KLASSIK-80-1x4': 1031.73, 'SR-MEDIENBOARD-80-1x4': 404.60, 'SR-WOHNSIDEBOARD-80-2x4': 1203.09 };
  assert.deepEqual(pieces.filter(p => p.sku).map(p => p.sku).sort(), Object.keys(soll).sort());
  for (const p of pieces) if (p.sku) assert.equal(price(hue(p.code, 0)), soll[p.sku], p.sku);
});

test('Preise der Module in Weiß', () => {
  const soll = { 'MOD-80-001': 99.96, 'MOD-80-002': 126.14, 'MOD-80-003': 117.81, 'MOD-80-004': 143.99, 'MOD-80-005': 298.69, 'MOD-80-006': 265.37, 'MOD-80-007': 309.41, 'MOD-80-008': 441.49, 'MOD-80-009': 364.14, 'MOD-80-010': 316.54, 'MOD-40-001': 72.47, 'MOD-40-002': 90.32, 'MOD-40-003': 108.17, 'MOD-40-004': 185.52, 'MOD-40-005': 185.52, 'MOD-40-007': 203.37 };
  assert.deepEqual(modules.map(m => m.sku).sort(), Object.keys(soll).sort()); for (const m of modules) assert.equal(price(hue(m.code, 0)), soll[m.sku], m.sku);
});

test('Jedes Einzelteil hat in jeder Auswahl und Farbe einen Artikel mit Preis', () => {
  assert.equal(parts.length, 21);
  for (const p of parts) for (const { key } of p.paint ? D.COLORS : [{ key: 'weiss' }]) { const l = variants(p, key); assert.ok(l.length); for (const a of l) { assert.ok(a?.price > 0, `${p.name} ${key}`); assert.equal(origin(a.artNr)?.part, p, a.artNr); } assert.ok(article(p.sku(defaults(p), key)), p.name); }
});

test('Reiter und Filter: Jede Ware ist über einen Filter zu finden', () => {
  for (const [k, , cats] of TABS) { const known = new Set(cats.map(c => c[0]).filter(Boolean)), used = new Set(goods[k].map(g => g.cat)); assert.deepEqual([...used].filter(c => !known.has(c)), [], k); assert.deepEqual([...known].filter(c => !used.has(c)), [], k); }
});

test('Kacheln liegen ohne Lücke und ohne Überlappung, bei jeder Spaltenzahl und jedem Filter', () => {
  for (let n = 2; n <= 8; n++) for (const [k, , cats] of TABS) for (const [c] of cats) {
    const l = shelf[k].filter(g => !c || g.cat === c), // shelf: wie es im Shop steht, mit Film und Farbbild zwischen den Möbeln
      { at, rows } = pack(l.map(g => g.span), n), g = new Map(); assert.equal(at.length, l.length);
    at.forEach(([x, y, w, h], i) => { assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= n && y + h <= rows, `${k} ${c} ${n}`); for (let a = x; a < x + w; a++) for (let b = y; b < y + h; b++) { const q = `${a} ${b}`; assert.ok(!g.has(q), `${k} ${c} ${n}: doppelt belegt`); g.set(q, i); } });
    assert.equal(g.size, n * rows, `${k} ${c || 'alle'} ${n} Spalten: Lücke`);
  }
});

test('Im Shop stehen nur Verkaufspreise, nichts aus dem Einkauf', async () => {
  const s = await readFile(new URL('../src/web/shop-data.js', import.meta.url), 'utf8') + await readFile(new URL('../src/domain/catalog.mjs', import.meta.url), 'utf8');
  for (const w of ['supplier', 'purchase', 'einkauf', 'lieferant', 'quotation', 'margin', 'marge']) assert.ok(!s.toLowerCase().includes(w), w);
});

test('Versand wie im bisherigen Warenkorb: 49 € unter 500 € Warenwert, ab 500 € gratis', () => {
  assert.deepEqual([FREE, SHIP], [500, 49]);
  for (const [sum, ship, gap, all] of [[476, 49, 24, 525], [499.99, 49, .01, 548.99], [500, 0, 0, 500], [505.75, 0, 0, 505.75], [99.96, 49, 400.04, 148.96]]) assert.deepEqual(delivery(sum), { goods: sum, ship, gap, all }, `${sum}`);
  assert.equal(delivery(.1 + .2 + 499.7).ship, 0); assert.equal(delivery(499.995).ship, 0); assert.equal(delivery(499.994).ship, 49); // gerechnet wird mit ganzen Cent
  assert.deepEqual(beside(476), ['inkl. MwSt.,', 'zzgl. Versand']); assert.deepEqual(beside(500), ['inkl. MwSt.,', 'Versand gratis']);
});
