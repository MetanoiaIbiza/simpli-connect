// Raumstile und Zimmerpflanzen: vollständig, endlich und in Zimmergröße
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { grow, pot, POT } from '../src/web/plants.js'; import { STYLES } from '../src/web/styles.js'; import { decode, valid } from '../src/web/design.js';
const PLANTS = ['ficus', 'rubber', 'strel', 'snake', 'olive'], box = g => { g.computeBoundingBox(); return g.boundingBox; };

test('Pflanzen: jede Zahl endlich, Dreiecke gültig, Höhe zwischen 0,6 und 1,5 m', () => {
  for (const kind of PLANTS) { const { leaf, wood } = grow(kind);
    for (const g of [leaf, wood]) { const n = g.attributes.position.count; for (const k in g.attributes) assert.ok(g.attributes[k].array.every(Number.isFinite), `${kind} ${k}`); assert.ok(g.index.array.every(i => i < n), `${kind} Dreiecke`); }
    const b = box(leaf), r = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z); assert.ok(b.max.y > .6 && b.max.y < 1.5, `${kind} Höhe ${b.max.y}`); assert.ok(b.min.y > -.35 && r < .72, `${kind} Ausladung ${r}`); assert.ok(leaf.index.count / 3 < 20000, `${kind} zu fein für das Handy`); } });
test('Pflanzen wachsen bei jedem Besuch gleich', () => { for (const kind of PLANTS) assert.deepEqual([...grow(kind).leaf.attributes.position.array.slice(0, 300)], [...grow(kind).leaf.attributes.position.array.slice(0, 300)]); });
test('Übertöpfe stehen auf dem Boden', () => { for (const kind in POT) { const b = box(pot(kind)); assert.ok(Math.abs(b.max.y - POT[kind].h) < .02 && b.min.y > -.001, kind); } });
test('Sechs Raumstile, jeder vollständig', () => { const ids = Object.keys(STYLES); assert.equal(ids.length, 6);
  for (const id of ids) { const s = STYLES[id]; assert.equal(s.id, id); for (const k of ['floor', 'back', 'side', 'ceil']) assert.match(s[k].c0, /^#[0-9a-f]{6}$/, `${id} ${k}`); assert.ok(PLANTS.includes(s.set.plant[0]) && POT[s.set.plant[1]], `${id} Pflanze`); assert.ok(s.lamps.length >= 2); } });
test('Leuchten halten Abstand vom Möbel', () => { for (const id in STYLES) for (const l of STYLES[id].lamps) { if (l.from === 'c') assert.ok(l.out >= .6 || l.y > 1.9, `${id} ${l.t}: neben dem Möbel mindestens 60 cm, sonst an der Decke`); assert.ok(l.i > 0 && l.y > 0); } });
test('Eckmöbel für die Räume sind gültig', () => { for (const c of ['A930D430430A430430A530530', 'A930D430430A430430A530530C430430A430', 'A530530A430430C430430A730A430']) assert.ok(valid(decode(c)), c); });
