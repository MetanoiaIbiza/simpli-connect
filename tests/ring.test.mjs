// Der Farbring und der Farbfächer auf seinem Knopf: Plätze, Aufstellung und angemischte Farben
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { apart, slots, plan, MIX } from '../src/web/ring.js'; import { COLORS } from '../src/web/design.js'; import { seat, others, createFan } from '../src/web/faecher.js';
const WIDE = .38, D = 9, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Flächen des Rings auf echten Geräten: Bildhöhe, Fläche, Reichweite */
const BOXES = { 'Handy 390x844': [844, { x: 12, y: 192, w: 366, h: 279 }, 1.98], 'kleines Handy 360x640': [640, { x: 8, y: 130, w: 344, h: 179 }, 1.98], 'quer 844x390': [390, { x: 0, y: 180, w: 560, h: 160 }, 2.2], 'Fold 1095x707': [707, { x: 270, y: 370, w: 555, h: 205 }, 2.2], 'Computer 1920x1080': [1080, { x: 300, y: 650, w: 1320, h: 290 }, 2.2] };

test('Auf dem Ring geht es immer auf dem kürzesten Weg zur nächsten Farbe', () => {
  assert.equal(apart(1, 0, 10), 1); assert.equal(apart(9, 0, 10), -1); assert.equal(apart(0, 9, 10), 1); assert.equal(apart(3, 23, 10), 0); assert.equal(apart(2, -8, 10), 0);
  for (let i = 0; i < 10; i++) for (let p = -14; p < 14; p += .5) assert.ok(Math.abs(apart(i, p, 10)) <= 5);
});

test('Fallen die Gläser weg, schließt sich der Ring', () => {
  assert.deepEqual(slots(Array(10).fill(1)), { at: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], n: 10 });
  const q = slots([1, 1, 1, 1, 1, 1, 1, 0, 0, 0]); assert.equal(q.n, 7); assert.deepEqual(q.at.slice(0, 7), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(slots(Array(10).fill(0)).n, 1); // nie durch null
});

test('Die Muster stehen einzeln: Nachbarn berühren sich auf keinem Gerät', () => {
  for (const [name, [H, box, reach]] of Object.entries(BOXES)) for (const n of [10, 7]) {
    const unit = 2 * D / (3.73 * H), p = plan(box, { tall: .4455, yc: box.y - 40, unit, deep: D, n, reach }), at = [];
    for (let i = 0; i < n; i++) { const a = apart(i, 0, n) * Math.PI * 2 / n, turn = Math.sin(a) * .66, big = i ? 1 : 1.07, half = WIDE / 2 * Math.cos(turn) * big; at.push({ x: p.R * Math.sin(a), z: p.R * (Math.cos(a) - 1), half, a }); }
    const [front, next] = at; assert.ok(next.x - next.half - (front.x + front.half) > .035, `${name}, ${n} Muster: ${(next.x - next.half - front.half).toFixed(3)} m Abstand`);
    for (let i = 0; i < n; i++) { const a = at[i], b = at[(i + 1) % n]; assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > WIDE + .02, `${name}: Muster ${i} und ${i + 1}`); }
    assert.ok(p.k * .4455 <= box.h * .58 + 1e-9 && p.k > 0 && p.tilt >= .05 && p.tilt <= .42, name); assert.ok(p.foot <= box.y + box.h, name);
  }
});

test('Die Muster sind auf die Farbwerte des Herstellers angemischt, in derselben Reihenfolge', () => {
  assert.equal(MIX.length, COLORS.length);
  MIX.forEach((m, i) => { const far = COLORS.map(c => Math.hypot(...rgb(c.hex).map((v, j) => v - rgb(m)[j]))); assert.equal(far.indexOf(Math.min(...far)), i, COLORS[i].name); assert.ok(far[i] < 34, `${COLORS[i].name}: ${far[i].toFixed(0)} daneben`); });
});

test('Im Farbfächer hat jede Farbe ihren eigenen Platz, die gewählte steht vorn', () => {
  for (let c = 0; c < COLORS.length; c++) {
    assert.equal(seat(c, c), 0); assert.deepEqual(COLORS.map((_, i) => seat(i, c)).sort((a, b) => a - b), [-3, -2, -1, 0, 1, 2, 3]);
    const q = others(c); assert.equal(q.length, COLORS.length - 1); assert.ok(!q.includes(c)); // die Farbprobe zeigt jede andere Farbe genau einmal …
    assert.deepEqual(q.map(i => seat(i, c)), [-3, -2, -1, 1, 2, 3]); // … in der Reihenfolge, in der die Blätter liegen
  }
});

test('Der Farbfächer geht Blatt für Blatt auf und zeigt Glas als eigenes Blatt davor', () => {
  const leaf = () => { const on = new Set(), vars = {}; return { on, vars, style: { setProperty: (k, v) => { vars[k] = v; } }, set className(v) { on.clear(); v.split(' ').forEach(k => k && on.add(k)); }, classList: { add: (...k) => k.forEach(q => on.add(q)), remove: (...k) => k.forEach(q => on.delete(q)), toggle: (k, v) => v ? on.add(k) : on.delete(k) } }; };
  const before = globalThis.document, leaves = []; globalThis.document = { createElement: leaf };
  try {
    const fan = createFan({ appendChild: e => (leaves.push(e), e), classList: leaf().classList }, true), sheets = leaves.slice(0, COLORS.length), glass = leaves.at(-1), shut = () => sheets.filter(e => e.on.has('zu')).length;
    assert.equal(leaves.length, COLORS.length + 1); assert.deepEqual(sheets.map(e => e.style.background), COLORS.map(q => q.hex)); // die Farbwerte des Herstellers
    fan.set(3, 0); assert.equal(shut(), COLORS.length); assert.ok(glass.hidden); assert.deepEqual(sheets.map(e => e.on.has('vorn')), COLORS.map((_, i) => i === 3));
    others(3).forEach((i, k) => { fan.deal(i); assert.equal(shut(), COLORS.length - 1 - k); }); fan.open(); assert.equal(shut(), 0);
    fan.set(3, 2); assert.ok(!glass.hidden && glass.on.has('m2')); assert.ok(!sheets.some(e => e.on.has('vorn'))); assert.equal(shut(), 0);
  } finally { globalThis.document = before; }
});
