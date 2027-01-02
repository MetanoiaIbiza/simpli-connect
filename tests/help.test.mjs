// Hilfe: Handgriffe, Fragen und Anleitung sind vollständig, kurz genug für die Karte und stimmen mit den Regeln überein
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { FAQ, KEYS, moves, steps } from '../src/web/help.js'; import * as D from '../src/web/design.js';

const ui = readFileSync(new URL('../src/web/ui.js', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/web/main.js', import.meta.url), 'utf8');

test('die Anleitung hat mit Finger und Maus dieselben Schritte, jeder Satz passt auf die Karte', () => {
  const [a, b] = [steps(true), steps(false)]; assert.deepEqual(Object.keys(a), Object.keys(b));
  for (const s of [...Object.values(a), ...Object.values(b)]) { assert.ok(s.name && s.name.length <= 22, s.name); for (const t of [s.text, s.more].filter(v => v !== undefined)) assert.ok(t.length > 20 && t.length <= 130 && t.endsWith('.'), t); }
  for (const k of Object.keys(a)) assert.ok(main.includes(`...t.${k},`), `Schritt ${k} wird auf der Bühne gezeigt`);
  assert.ok(!/klick/i.test(JSON.stringify(a)), 'am Handy wird getippt'); assert.ok(!/tipp/i.test(JSON.stringify(b)), 'am PC wird geklickt');
});
test('jeder Handgriff hat ein Zeichen, eine Überschrift und einen Satz', () => {
  for (const l of [moves(true), moves(false)]) { assert.equal(l.length, 4); for (const [i, name, how] of l) { assert.ok(new RegExp(`\\b${i}: '<`).test(ui), i); assert.ok(name && how); } }
  for (const [k, what] of KEYS) assert.ok(k && what);
});
test('jede Frage hat eine Antwort und kommt nur einmal vor', () => {
  const all = FAQ.flatMap(([name, l]) => { assert.ok(name && l.length); return l; }); assert.equal(new Set(all.map(f => f[0])).size, all.length);
  for (const [q, a] of all) { assert.ok(q.endsWith('?'), q); assert.ok(a.length > 10 && a.endsWith('.'), a); }
});
test('die Größen in der Hilfe sind die des Konfigurators', () => { const a = FAQ[0][1][0][1]; assert.ok(a.includes(`${D.MAX_COLS} Spalten`) && a.includes(`${D.MAX_ROWS} Module`), a); });
