// Bleche und Beschläge: Steht jede Funktionswand richtig herum in ihrem Fach, arbeiten die Beschläge an den richtigen Stellen, sind die beweglichen Fronten innen geschlossen?
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createEngine, PARTS, W80, W40, H, base } from '../src/web/engine.js'; import { runs, runOf, place } from '../src/web/chain.js'; import { readParts } from '../src/web/parts.js';
import { carouselTypes, encode, hasFront, valid } from '../src/web/design.js';
let s = 23; const rnd = n => (s = (s * 48271) % 2147483647) % n, file = n => readFileSync(new URL('../src/assets/' + n, import.meta.url));
const e = await createEngine(file('engine.wasm')), X = e.x, MESH = Object.fromEntries(e.meshes.map(m => [m.name, m.k])), geo = readParts(new Uint8Array(file('parts.bin')));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], far = (a, b) => Math.hypot(...sub(a, b)), wide = q => q.w === 80 ? W80 : W40;
/** Alle gezeichneten Teile eines Netzes mit Lage und Achsen */
const list = name => { const k = MESH[name], m = e.meshes[k].matrix; return Array.from({ length: e.count[k] }, (_, i) => { const at = (x, y, z) => [0, 1, 2].map(j => m[i * 16 + j] * x + m[i * 16 + 4 + j] * y + m[i * 16 + 8 + j] * z + m[i * 16 + 12 + j]), o = at(0, 0, 0); return { name, at, o, x: sub(at(1, 0, 0), o), y: sub(at(0, 1, 0), o), z: sub(at(0, 0, 1), o) }; }); };
/** Sofort aufbauen und alle Fronten öffnen: Hinter einer geschlossenen zeichnet der Kern die Wand nicht */
function build(d, v = 1) { X.set_targets(0, 0); X.clear_open(); e.setGrid(d, 0); X.rebuild(3, 0, 0); d.cols.forEach((q, c) => q.cells.forEach((_, r) => X.set_open(r, c, v))); for (let i = 0; i < 90; i++) X.update(1 / 30, 8); }
/** Jedes Fach im Raum, gesehen von jemandem, der davor steht: Mitte, Breite, Richtung nach rechts */
const bays = d => { const R = runs(d); return d.cols.flatMap((q, c) => { const w = R[runOf(R, c)], x = d.cols.slice(w.from, c).reduce((n, k) => n + wide(k), w.X) + wide(q) / 2, [a, b] = place(w, x), [g, h] = place(w, x + 1); return q.cells.map((m, r) => ({ m, r, c, w: wide(q), o: [a, base(d) + (r + .5) * H, b], right: [g - a, 0, h - b] })); }); };
const column = (w, n) => ({ w, cells: Array.from({ length: n }, () => { const m = rnd(4) ? 0 : 1 + rnd(3), l = carouselTypes(w, m).filter(t => rnd(3) ? hasFront(t) : true), t = l[rnd(l.length)]; return t === undefined ? { t: 4, c: rnd(7), m: 0 } : { t, c: rnd(7), m }; }) });
/** Zufälliges Möbel mit vielen Fronten: gerade, mit Ecke links oder rechts, als U */
function random(k) {
  const col = () => column(rnd(3) ? 80 : 40, 1 + rnd(4)), d = { cols: Array.from({ length: 2 + rnd(4) }, col) }, field = k => ({ w: 40, k, cells: Array.from({ length: 1 + rnd(3) }, () => ({ t: 4, c: rnd(7), m: 0 })) });
  if (k & 1) d.cols.push(field(true), col()); if (k & 2) d.cols.unshift(col(), field('l')); return valid(d) ? d : null;
}
const CLAMP = [.1384, -.0752], WINDOW = .1687; // Mitte der zwei Fenster im Blech: Tiefe und Höhe über der Mitte des Fachs

test('Jede Funktionswand steht aufrecht, zeigt die glatte Seite ins eigene Fach und hat ihre zwei Klemmschrauben oben', () => {
  let walls = 0, twins = 0; const kinds = [0, 0, 0, 0];
  for (let i = 0; i < 4000 && kinds.some(n => n < 60); i++) {
    const k = i % 4, d = kinds[k] < 60 && random(k); if (!d) continue; kinds[k]++; build(d);
    const code = encode(d), W = list('wall'), K = list('clamp'), B = bays(d).filter(b => hasFront(b.m.t)), seen = new Set(); walls += W.length;
    assert.equal(W.length, X.count_type(PARTS.indexOf('wall')), `${code}: Wände gezeichnet`); assert.equal(K.length, 2 * W.length, `${code}: zwei Schrauben je Wand`);
    for (const q of W) {
      assert.ok(far(q.y, [0, 1, 0]) < 1e-3, `${code}: Eine Wand steht nicht aufrecht`);
      const own = B.filter(b => far(q.o, b.o) < b.w / 2 + .003 && dot(q.x, sub(b.o, q.o)) > b.w / 2 - .003); assert.equal(own.length, 1, `${code}: Eine Wand zeigt ihre glatte Seite in kein Fach mit Front`);
      const [b] = own, side = dot(q.x, b.right) > 0 ? 'links' : 'rechts', key = [b.r, b.c, side].join(); assert.ok(!seen.has(key), `${code}: zwei Wände ${side}`); seen.add(key);
      assert.ok(Math.abs(Math.abs(dot(q.x, b.right)) - 1) < 1e-3, code);
      for (const z of CLAMP) assert.equal(K.filter(n => far(n.o, q.at(0, 0, z)) < 1e-3 && far(n.x, q.x) < 1e-3 && far(n.y, q.y) < 1e-3).length, 1, `${code}: Klemmschraube ${side} bei ${z}`);
    }
    for (const b of B) { const n = ['links', 'rechts'].filter(l => seen.has([b.r, b.c, l].join())).length; assert.ok(n > 0, `${code}: Fach ohne Funktionswand`); if (!k && b.w > .5) assert.equal(n, 2, `${code}: Fach mit nur einer Wand`); }
    // Rücken an Rücken an der mittleren Leiter: gleiche Lage, gegengleich gedreht, die Schrauben weit genug auseinander
    W.forEach((a, n) => W.slice(n + 1).forEach(b => { if (far(a.o, b.o) > .01) return; twins++; assert.ok(far(a.o, b.o) < 1e-3 && dot(a.x, b.x) < -.999, `${code}: Wände an einer Leiter`); for (const p of CLAMP) for (const q of CLAMP) assert.ok(far(a.at(0, .17, p), b.at(0, .17, q)) > .05, `${code}: Schrauben kollidieren`); }));
  }
  assert.ok(walls > 1500 && twins > 150 && kinds.every(n => n > 14), [walls, twins, ...kinds].join());
});

// ---------- Die Netze selbst ----------
const points = g => { const p = g.attributes.position.array, n = []; for (let i = 0; i < p.length; i += 3) n.push([p[i], p[i + 1], p[i + 2]]); return n; }, triangles = (g, move = p => p) => { const p = points(g).map(move), i = g.index.array, n = []; for (let k = 0; k < i.length; k += 3) n.push([p[i[k]], p[i[k + 1]], p[i[k + 2]]]); return n; };
/** Trifft die Strecke p–q das Dreieck? Gibt die Stelle auf der Strecke zurück oder null */
function cuts([a, b, c], p, q, rim = 1e-6) { const u = sub(b, a), v = sub(c, a), d = sub(q, p), h = cross(d, v), k = dot(u, h); if (Math.abs(k) < 1e-16) return null; const w = sub(p, a), x = dot(w, h) / k, j = cross(w, u), y = dot(d, j) / k, t = dot(v, j) / k; return x > rim && y > rim && x + y < 1 - rim && t > rim && t < 1 - rim ? t : null; }
const hull = t => [0, 1, 2].map(i => [Math.min(...t.map(p => p[i])), Math.max(...t.map(p => p[i]))]), meets = (a, b) => a.every(([l, h], i) => l <= b[i][1] && h >= b[i][0]);
/** Wie oft durchstößt eine Kante des einen Netzes eine Fläche des anderen? */
const hits = (A, B) => { const a = A.map(t => ({ t, h: hull(t) })), b = B.map(t => ({ t, h: hull(t) })); let n = 0; for (const p of a) for (const q of b) if (meets(p.h, q.h)) for (const [x, y] of [[p.t, q.t], [q.t, p.t]]) for (let i = 0; i < 3; i++) if (cuts(y, x[i], x[(i + 1) % 3]) !== null) n++; return n; };

test('Fenster im Blech und Klemmschrauben liegen zusammen oben, die Köpfe zeigen ins Fach, nichts durchdringt sich', () => {
  const sheet = triangles(geo.wall), open = (y, z) => !sheet.some(t => cuts(t, [-.05, y, z], [.05, y, z], 0) !== null), turn = ([x, y, z]) => [-x, y, -z], screw = z => triangles(geo.clamp, ([a, b, c]) => [a, b, c + z]);
  for (const z of CLAMP) { assert.ok(open(WINDOW, z), `kein Fenster oben bei ${z}`); assert.ok(!open(-WINDOW, z), `Fenster unten bei ${z}`); assert.ok(!open(WINDOW, -z), `Fenster gespiegelt bei ${-z}`); }
  const c = points(geo.clamp), y = c.map(p => p[1]), r = (from, to) => Math.max(...c.filter(p => p[0] >= from && p[0] < to).map(p => Math.abs(p[2]))); assert.ok(Math.min(...y) > .16 && Math.max(...y) < .1825, 'unter der oberen Sprosse'); assert.ok(Math.max(...c.map(p => p[0])) > .009, 'Der Kopf steht ins Fach'); assert.ok(r(.006, 1) > r(-1, .002) * 1.3, 'Der Kopf ist das dicke Ende');
  const other = triangles(geo.wall, turn); assert.equal(hits(sheet, other), 0, 'zwei Wände Rücken an Rücken');
  for (const z of CLAMP) { const a = screw(z); assert.equal(hits(a, other), 0, 'Schraube gegen die andere Wand'); for (const q of CLAMP) assert.equal(hits(a, triangles(geo.clamp, ([a, b, c]) => turn([a, b, c + q]))), 0, 'Schraube gegen Schraube'); }
});

for (const [name, what] of [['front', 'Klappen und Einzelschublade'], ['door', 'Türen']]) test(`${what}: Die Front ist innen mit einem ebenen Blech geschlossen`, () => {
  const t = triangles(geo[name]), key = p => p.map(v => Math.round(v * 1e5)).join(), edges = new Map(); for (const q of t) for (let i = 0; i < 3; i++) { const k = [key(q[i]), key(q[(i + 1) % 3])]; if (k[0] !== k[1]) edges.set(k.sort().join(' '), (edges.get(k.join(' ')) || 0) + 1); }
  assert.equal([...edges.values()].filter(n => n < 2).length, 0, 'offene Kanten');
  // Blick von innen: überall dieselbe Ebene, kein Hohlraum hinter den umgelegten Rändern
  const [[x0, x1], [y0, y1], [z0]] = hull(points(geo[name])), depth = []; for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { const x = x0 + .003 + (x1 - x0 - .006) * (i + .31) / 40, y = y0 + .003 + (y1 - y0 - .006) * (j + .37) / 40; let z = 1; for (const q of t) { const k = cuts(q, [x, y, z0 - .01], [x, y, .05], 0); if (k !== null) z = Math.min(z, z0 - .01 + k * (.06 - z0)); } depth.push(z); }
  const mid = [...depth].sort((a, b) => a - b)[depth.length >> 1]; assert.ok(depth.filter(z => Math.abs(z - mid) < .0004).length / depth.length > .97, 'nicht eben: ' + depth.filter(z => Math.abs(z - mid) >= .0004).length); assert.ok(Math.max(...depth) < .006, 'Hohlraum'); assert.ok(mid < 0, 'liegt auf der Rückseite');
});

// ---------- Beschläge ----------
const FIT = ['plate', 'plater', 'bar', 'joint', 'bracket', 'hinge', 'cup', 'stay', 'slideO', 'slideC', 'slideI', 'tube40'];
const fittings = () => FIT.flatMap(list).map(q => ({ name: q.name === 'plater' ? 'plate' : q.name, p: [q.o, q.name === 'tube40' ? q.at(.1, 0, 0) : q.at(0, 0, .1), ...(q.name === 'bar' ? [q.at(0, 1, 0)] : [])] })); // das kurze Rohr ist hier die Gasfeder
const same = (a, b, why) => { assert.ok(a.length > 3, why); assert.equal(a.length, b.length, why); for (const q of a) assert.ok(b.some(k => k.name === q.name && q.p.every((p, i) => far(p, k.p[i]) < 1.5e-3)), `${why}: ${q.name} bei ${q.p[0].map(v => v.toFixed(3))}`); };
const flip = (l, w) => l.map(q => ({ ...q, p: q.p.map(([x, y, z]) => [w - x, y, z]) })), one = (t, w = 80) => ({ cols: [{ w, cells: [{ t, c: 1, m: 0 }] }] });
test('Beschläge links und rechts sind Spiegelbilder, bei jeder Öffnung, auch bei einzelnen Türen', () => {
  for (const v of [.3, .7, 1]) {
    for (const t of [5, 6, 7, 8, 9, 12]) { build(one(t), v); const l = fittings(); same(l, flip(l, W80), `Modul ${t}, ${v} offen`); }
    const door = t => { build(one(t, 40), v); return fittings().filter(q => q.name !== 'tube40'); }, l = door(10); same(l, flip(door(11), W40), `Türen links und rechts, ${v} offen`);
  }
});
test('Winkel, Scharniertöpfe und Gelenke bleiben beim Öffnen an ihrer Front', () => {
  for (const [t, front, parts] of [[5, 'front', ['bracket']], [6, 'front', ['bracket']], [9, 'door', ['cup']], [12, 'door', ['cup', 'lock']]]) {
    const seen = [.25, .6, 1].map(v => { build(one(t), v); const F = list(front); return parts.flatMap(list).map(q => { const f = F.map(f => [f, far(f.o, q.o)]).sort((a, b) => a[1] - b[1])[0][0], d = sub(q.o, f.o); return [q.name, ...[f.x, f.y, f.z].map(a => dot(d, a).toFixed(3)), ...[f.x, f.y, f.z].map(a => dot(q.z, a).toFixed(2))].join(' ').replace(/-(0\.0+)(?=\s|$)/g, '$1'); }).sort(); });
    assert.ok(seen[0].length >= 2); assert.deepEqual(seen[1], seen[0], `Modul ${t}`); assert.deepEqual(seen[2], seen[0], `Modul ${t}`);
  }
  // Verstärkungsprofile sieht man nur noch hinter den zwei niedrigen Fronten der Doppelschublade
  for (const t of [5, 6, 8, 9, 10, 11, 12]) { build(one(t, t === 10 || t === 11 ? 40 : 80)); assert.equal(e.count[MESH.strip], 0, `Modul ${t}`); } build(one(7)); assert.equal(e.count[MESH.strip], 4);
});
