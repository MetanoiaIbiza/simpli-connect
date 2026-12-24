// Suche: findet Module, Ecken, Extras, Möbel, Einzelteile und Hilfe, auch mit Tippfehlern, anderen Wörtern, Farbe, Glas und Artikelnummer
import test from 'node:test'; import assert from 'node:assert/strict';
import { find, index, slips } from '../src/web/find.js'; import * as D from '../src/web/design.js'; import { origins } from '../src/web/shop-data.js';

const names = (text, kind) => find(text).list.filter(e => !kind || e.kind === kind).map(e => e.name), first = (text, kind) => names(text, kind)[0];

test('jedes Modul, jedes Eckstück und jedes Extra steht genau einmal in der Übersicht', () => {
  const all = index().filter(e => e.kind === 'module'), key = e => `${e.row} ${e.t} ${e.w}`, want = new Set([[80, 0], [40, 1]].flatMap(([w, r]) => [0, 1].flatMap(m => D.carouselTypes(w, m).map(t => `${r} ${t} ${w}`))));
  for (const m of [0, 1]) for (const [t, w] of D.nookTypes(m)) want.add(`2 ${t} ${w}`);
  assert.deepEqual(new Set(all.filter(e => e.row < 3).map(key)), want); assert.equal(new Set(all.map(key)).size, all.length);
  assert.deepEqual(all.filter(e => e.row === 3).map(e => e.name).sort(), ['+20 cm', 'Chromfüße', 'Rollen', 'Schwarze Füße'].sort());
  for (const r of [0, 1, 2]) { const l = all.filter(e => e.row === r).map(e => e.price); assert.deepEqual(l, [...l].sort((a, b) => a - b), 'günstige zuerst'); }
});
test('ohne Suchwort gibt es keine Treffer, sondern die Übersicht', () => { for (const q of ['', '  ', 'mit', 'ein Modul für', '?!']) assert.equal(find(q), null, q); });
test('Umlaute, Mehrzahl und Schreibweisen finden dasselbe', () => {
  for (const q of ['Tür links', 'tuer links', 'TÜREN LINKS', 'tur links']) assert.equal(first(q), 'Tür links', q);
  for (const q of ['Schublade', 'schubladen', 'shublade', 'schubalde', 'schublden']) assert.equal(first(q, 'module'), 'Schublade', q);
  for (const q of ['Rollen', 'Räder', 'raeder', 'castors']) assert.equal(first(q), 'Rollen', q);
  assert.equal(first('Nachtisch', 'module'), first('Nachttisch', 'module'));
});
test('Farbe und Glas werden aus dem Text gelesen und grenzen nur ein, wo es sie gibt', () => {
  assert.equal(find('rote Schublade').color, 6); assert.equal(find('Schublade').color, null); assert.equal(find('weißes Regal').color, 0);
  for (const [q, m] of [['Milchglas', 1], ['satiniert', 1], ['Klarglas', 2], ['Schwarzglas', 3], ['schwarzes Glas', 3], ['Glas', 1], ['Metall', 0]]) assert.equal(find(q).mat, m, q);
  assert.equal(find('schwarzes Glas').color, null, 'meint das Glas, nicht die Farbe'); assert.ok(find('Klarglas').list.filter(e => e.kind === 'module' && e.row < 3).every(e => e.mats[1]));
  const red = find('rot').list; assert.ok(red.some(e => e.kind === 'piece') && red.every(e => e.kind !== 'help'));
});
test('Ecken mit und ohne Eckfeld', () => {
  assert.equal(find('Ecke').direct, null); assert.equal(find('Ecke ohne Eckfeld').direct, true); assert.equal(find('direkt').direct, true); assert.equal(find('mit Eckfeld').direct, false);
  for (const q of ['Ecke', 'Eckregal', 'über Eck', 'Ecke ohne Eckfeld', 'mit Eckfeld']) assert.ok(find(q).list[0].nook, q); assert.equal(first('Ecke mit Türen'), 'Ecke mit Türen');
});
test('Maße und Artikelnummern', () => {
  assert.ok(find('160x80').list.length > 2 && find('160 × 80').list.every(e => e.it?.size === '160 × 80')); assert.equal(first('SR-KLARLINIE-80-2x3'), 'Die Klarlinie');
  const l = find('Leiter 160').list[0]; assert.equal(l.name, 'Regalleiter'); assert.equal(l.o.h, 160); assert.equal(find('Leiter 60').list[0].o.h, 60); assert.equal(find('Glasflächen satiniert').list[0].o.f, 'satin'); assert.equal(find('verschiedene Schlösser').list[0].o.k, 'b');
  for (const [sku, { part, o, c }] of origins) { const e = find(sku).list[0]; assert.equal(e.it, part, sku); assert.deepEqual(e.o, o, sku); if (part.paint) assert.equal(e.c, c, sku); }
});
test('„Schloss“ meint nicht „geschlossen“', () => { const l = find('Schloss').list; assert.equal(l[0].name, 'Schloss'); assert.ok(l.filter(e => e.kind === 'module').every(e => /bschließbar/.test(e.name))); });
test('Fragen führen zur Hilfe', () => {
  for (const [q, a] of [['Versand', 'Was kostet der Versand?'], ['wie lange dauert die Lieferung', 'Wie lange dauert die Lieferung?'], ['Lieferzeit', 'Wie lange dauert die Lieferung?'], ['Werkzeug', 'Welches Werkzeug brauche ich?'], ['Österreich', 'Wohin liefert ihr?'], ['Balkon', 'Wo darf mein Möbel stehen?']]) assert.equal(first(q, 'help'), a, q);
});
test('ein Wort zu viel führt nicht ins Leere, ein fremdes schon', () => {
  assert.match(first('ich möchte ein Sideboard mit zwei Türen'), /Sideboard mit Türen/); assert.deepEqual(find('Sofa').list, []); assert.deepEqual(find('rotes Sofa').list, [], 'die Farbe allein zählt dann nicht');
});
test('Tippfehler werden bis zum ähnlichsten Wortanfang gezählt', () => { assert.equal(slips('klappe', 'klappe'), 0); assert.equal(slips('kalppe', 'klappe'), 1); assert.equal(slips('klape', 'klappe'), 1); assert.equal(slips('schubl', 'schublade'), 0); });
