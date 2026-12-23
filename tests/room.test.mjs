// Zimmerfoto: Kamera aus einem gezeichneten Raum zurücklesen, Bodenpunkte hin und zurück rechnen
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { createReader, focal, readExif, readLight } from '../src/web/photo.js'; import { across, align, along, dock, facing, ground, lead, outline, pivot, planes, settle, toFloor, toScreen } from '../src/web/place.js';
const RAD = Math.PI / 180, read = await createReader(readFileSync(new URL('../src/assets/room.wasm', import.meta.url)));

/** Zimmerecke mit Fenster, Tür, Bild und Dielen als Graubild, gesehen von einer bekannten Kamera */
function draw(w, h, f35, pitch, roll, yaw) {
  const f = focal(w, h, f35), g = new Float32Array(w * h).fill(150), p = { w, f, pitch, roll }, r = { x: 0, y: 0, w, h }, c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (a, y, b) => { const B = b - 2.4; return toScreen(p, r, c * a + s * B, s * a - c * B, y); }; // a entlang der Wand, b von der Wand weg
  const line = (A, B) => { const P = at(...A), Q = at(...B); if (P.z < .1 || Q.z < .1) return; const n = Math.ceil(Math.hypot(Q.x - P.x, Q.y - P.y) * 2); for (let i = 0; i <= n; i++) { const x = P.x + (Q.x - P.x) * i / n, y = P.y + (Q.y - P.y) * i / n; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const X = Math.round(x) + k, Y = Math.round(y) + j; if (X >= 0 && Y >= 0 && X < w && Y < h) { const d = Math.max(0, 1 - Math.hypot(X - x, Y - y) / 1.8); g[Y * w + X] = Math.min(g[Y * w + X], 150 - 120 * d); } } } };
  const box = (a0, a1, y0, y1, b) => { line([a0, y0, b], [a1, y0, b]); line([a0, y1, b], [a1, y1, b]); line([a0, y0, b], [a0, y1, b]); line([a1, y0, b], [a1, y1, b]); };
  box(-1.6, 1.6, 0, 1.7, 0); box(-.6, -.1, .8, 1.3, 0); box(.5, 1.1, .7, 1.2, 0); for (let i = 1; i < 9; i++) line([-1.6, 0, i * .16], [1.6, 0, i * .16]); for (const a of [-1.6, 1.6]) { line([a, 0, 0], [a, 0, 1.4]); line([a, 1.7, 0], [a, 1.7, 1.4]); line([a, .5, .3], [a, .5, .9]); line([a, 1.3, .3], [a, 1.3, .9]); line([a, .5, .3], [a, 1.3, .3]); line([a, .5, .9], [a, 1.3, .9]); }
  return Uint8Array.from(g);
}
for (const [n, w, h, f35, pitch, roll, yaw] of [['gerade', 480, 640, 26, 14, 0, 0], ['schräg', 480, 640, 26, 18, 1.5, -24], ['quer', 640, 480, 26, 8, -2, 17], ['Weitwinkel', 480, 640, 22, 11, 2, 27]])
  test(`Kamera im Foto: ${n}`, async () => { const q = await read(draw(w, h, f35, pitch * RAD, roll * RAD, yaw * RAD), w, h, { f35 }); assert.ok(q.sure); for (const [k, v] of [['pitch', pitch], ['roll', roll], ['yaw', yaw]]) assert.ok(Math.abs(q[k] / RAD - v) < .8, `${k} ${(q[k] / RAD).toFixed(2)} statt ${v}`); });
test('Brennweite findet sich ohne Bilddaten', async () => { const q = await read(draw(480, 640, 26, 15 * RAD, 1 * RAD, 25 * RAD), 480, 640); assert.ok(q.sure && q.f35 >= 24 && q.f35 <= 28, `f35 ${q.f35}`); });
test('Leeres Bild gibt sich nicht sicher', async () => { const q = await read(new Uint8Array(480 * 640).fill(120), 480, 640); assert.equal(q.sure, false); });

const p = { w: 1200, h: 1600, f: focal(1200, 1600, 26), pitch: 12 * RAD, roll: 2 * RAD, yaw: .3 }, r = { x: 10, y: 60, w: 390, h: 520 };
test('Bodenpunkt und Bildpunkt passen zusammen', () => { for (const [u, d] of [[0, 2], [-.6, 1.7], [.9, 4]]) { const s = toScreen(p, r, u, d), [a, b] = toFloor(p, r, s.x, s.y); assert.ok(Math.hypot(a - u, b - d) < 1e-6); } assert.ok(Math.hypot(...toFloor(p, r, 200, 61)) < 7.01, 'über dem Horizont bleibt es im Zimmer'); });
test('Möbel steht ganz im Bild und bleibt beim Umsetzen des Drehpunkts stehen', () => {
  const q = { u: 0, d: 2, turn: 0, px: 0, pz: 0, h: 1.45 }, b = [-1.1, 0, -.19, .8, .81, .19], a = { x: 24, y: 80, w: 350, h: 360 }; assert.equal(settle(p, r, q, b, a), null, 'ohne Wand kein Platz an der Wand'); const o = outline(p, r, q, b); assert.ok(o.x0 >= a.x && o.x1 <= a.x + a.w && o.y1 <= a.y + a.h && o.y0 >= a.y); assert.equal(q.turn, .3);
  const before = ground(q, .8, .19); pivot(q, .4, .1); const after = ground(q, .8, .19); assert.ok(Math.hypot(before[0] - after[0], before[1] - after[1]) < 1e-9);
});
test('Drehen rastet an der Wand ein', () => { assert.deepEqual(align(.35, .3), [.3, true]); assert.equal(align(.3 + Math.PI / 2 - .05, .3)[1], true); assert.equal(align(.7, .3)[1], false); });
test('Licht kommt von der hellen Seite', () => { const w = 64, h = 48, px = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { const x = i % w, v = x < 14 && (i / w | 0) < 26 ? 250 : 120; px.set([v, v * .96, v * .88, 255], i * 4); } const l = readLight(px, w, h, 50, .1); assert.ok(l.side < -.5); assert.ok(l.tint[0] > l.tint[2]); assert.ok(l.wall > .15 && l.wall < .3 && l.fill > 0); assert.ok(l.env.every(Number.isFinite)); });
test('Bilddaten: Brennweite und Haltung lesen', () => {
  const b = new DataView(new ArrayBuffer(300)); let o = 0; const u8 = (...v) => v.forEach(x => b.setUint8(o++, x)), u16 = v => { b.setUint16(o, v); o += 2; }, u32 = v => { b.setUint32(o, v); o += 4; };
  u16(0xFFD8); u16(0xFFE1); u16(200); u8(...'Exif\0\0'.split('').map(c => c.charCodeAt(0))); u16(0x4D4D); u16(42); u32(8); u16(2); u16(0x0112); u16(3); u32(1); u16(6); u16(0); u16(0x8769); u16(4); u32(1); u32(38); u32(0);
  u16(2); u16(0xA405); u16(3); u32(1); u16(24); u16(0); u16(0x927C); u16(7); u32(60); u32(68); u32(0); u8(...'Apple iOS\0'.split('').map(c => c.charCodeAt(0)), 0, 1); u16(0x4D4D); u16(1); u16(8); u16(10); u32(3); u32(32); u32(0); for (const v of [0, -970, -243]) { b.setInt32(o, v); o += 4; u32(1000); }
  const e = readExif(b.buffer); assert.equal(e.f35, 24); assert.ok(Math.abs(e.pitch / RAD - 14.06) < .1, `${e.pitch / RAD}`); assert.ok(Math.abs(e.roll) < 1e-6); assert.deepEqual(readExif(new ArrayBuffer(40)), {});
});

// ---------- Wände ----------
/** Bunt gemaltes Zimmer: Dielen, Fußleisten, Bild, Fenster. Wände in Kamerahöhen, Decke bei 1,75 */
function paint(w, h, f35, pitch, roll, yaw, { back, left, right }) {
  const p = { w, f: focal(w, h, f35), pitch: pitch * RAD, roll: roll * RAD }, cr = Math.cos(p.roll), sr = Math.sin(p.roll), ct = Math.cos(p.pitch), st = Math.sin(p.pitch), R = [cr, -sr, 0], F = [sr * st, cr * st, -ct], U = [sr * ct, cr * ct, st], rgba = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let c = [0, 0, 0]; for (const [ox, oy] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) { const v = [(i + ox - w / 2) / p.f, (h / 2 - j - oy) / p.f, -1], dot = a => a[0] * v[0] + a[1] * v[1] + a[2] * v[2], y = dot(U), [a, b] = along(yaw * RAD, dot(R), dot(F));
      const hits = [[-1 / y, 'floor'], [.75 / y, 'top'], [back / b, 'back'], [left / a, 'left'], [right / a, 'right']].filter(q => q[0] > 0).sort((m, n) => m[0] - n[0]), [t, k] = hits[0], A = a * t, B = b * t, Y = 1 + y * t; let q;
      if (k === 'floor') q = (((A % .16) + .16) % .16) < .012 ? [70, 52, 40] : [150, 116, 88]; else if (k === 'top') q = [236, 235, 232]; else { q = { back: [206, 203, 198], left: [172, 170, 167], right: [222, 220, 214] }[k]; if (Y < .07) q = q.map(v => v + 26); const m = k === 'back' ? A : B; if (Y > .85 && Y < 1.3 && Math.abs(m - (k === 'back' ? .1 : back - 1)) < .32) q = k === 'back' ? [60, 66, 90] : [246, 249, 252]; }
      for (let n = 0; n < 3; n++) c[n] += q[n] / 4; } rgba.set([...c, 255], (j * w + i) * 4); }
  return rgba;
}
const grey = px => Uint8Array.from({ length: px.length / 4 }, (_, i) => (px[i * 4] * 77 + px[i * 4 + 1] * 150 + px[i * 4 + 2] * 29) >> 8);
for (const [n, w, h, view, o] of [['gerade von vorn', 640, 480, [26, 12, 0, 0], { back: 3.2, left: -1.6, right: 1.7 }], ['Hochformat, schräg', 480, 640, [26, 15, 1, 22], { back: 2.6, left: -2.4, right: 1.5 }], ['Weitwinkel', 640, 480, [22, 10, -1, -20], { back: 2.9, left: -1.9, right: 2.6 }]])
  test(`Wände im Foto: ${n}`, async () => { const k = w > h ? 160 / w : 160 / h, tw = Math.round(w * k), th = Math.round(h * k), q = await read(grey(paint(w, h, ...view, o)), w, h, { f35: view[0] }, undefined, { data: paint(tw, th, ...view, o), w: tw, h: th }); assert.ok(q.room, 'Rückwand erkannt'); assert.ok(Math.abs(q.room.back / o.back - 1) < .05, `hinten ${q.room.back} statt ${o.back}`);
    for (const s of ['left', 'right']) if (Number.isFinite(q.room[s])) assert.ok(Math.abs(q.room[s] / o[s] - 1) < .08, `${s} ${q.room[s]} statt ${o[s]}`); assert.ok(Number.isFinite(q.room.left) || Number.isFinite(q.room.right), 'mindestens eine Seitenwand'); assert.deepEqual(read.room(q), q.room, 'zweites Mal gelesen, gleiches Ergebnis'); });
test('Ohne Farbbild und bei leerem Bild gibt es keine Wand', async () => { const q = await read(draw(480, 640, 26, 14 * RAD, 0, 0), 480, 640, { f35: 26 }); assert.equal(q.room, null); assert.equal(read.room(q), null); });

const room = { yaw: .3, back: 3, left: -1.8, right: 2.1 }, box = [-.75, 0, -.19, .75, .81, .22];
const free = (q, o = room) => planes(q, o).map(([nx, nz, c]) => c - Math.max(...[box[0], box[3]].flatMap(x => [box[2], box[5]].map(z => nx * x + nz * z)))); // Abstand zu hinten, links, rechts in Metern
test('Möbel bleibt in jeder Lage im Zimmer', () => { for (let i = 0; i < 400; i++) { const q = { u: Math.sin(i * 7.1) * 4, d: 2 + Math.sin(i * 3.3) * 4, turn: i * .37, px: Math.sin(i) * .5, pz: Math.cos(i) * .1, h: .9 + (i % 7) * .2 }, wide = { ...room, left: -2.4, right: 2.6 }; dock(q, box, wide); assert.ok(Math.min(...free(q, wide)) > .0099, `${i}: ${free(q, wide)}`); } });
test('Rastet nur gerade und nur in der Nähe an, mit 1 cm Luft', () => {
  const at = (a, b, turn) => { const [u, d] = across(room.yaw, a, b); return { u, d, turn: room.yaw + turn, px: 0, pz: 0, h: 1.45 }; }, near = (k, a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .2;
  let q = at(0, 2.8, 0), on = dock(q, box, room, near); assert.deepEqual(Object.keys(on), ['back']); assert.ok(Math.abs(free(q)[0] - .01) < 1e-9); q = at(0, 2.62, .4); assert.deepEqual(dock(q, box, room, near), {}, 'schräg rastet nichts'); q = at(0, 2, 0); assert.deepEqual(dock(q, box, room, near), {});
  for (const [k, i, a] of [['left', 1, -1.6], ['right', 2, 1.9]]) { q = at(a, 1.8, facing[k]); on = dock(q, box, room, near); assert.deepEqual(Object.keys(on), [k]); assert.ok(Math.abs(free(q)[i] - .01) < 1e-9); const s = ground(q, 0, box[2]), m = ground(q, 0, box[5]); assert.ok(Math.abs(along(room.yaw, ...s)[0]) > Math.abs(along(room.yaw, ...m)[0]), 'der Rücken zeigt zur Wand'); }
});
test('Hinter der Wand gleitet das Möbel dorthin, wo es dem Finger im Bild am nächsten ist', () => {
  const o = { ...room, yaw: p.yaw }, q = { u: 0, d: 2, turn: p.yaw, px: 0, pz: 0, h: 1.45 };
  for (const [x, y] of [[180, 90], [260, 200], [320, 120]]) { const off = lead(p, r, q, box, o, x, y); assert.ok(off.back > 0); const [a, t] = along(o.yaw, q.u, q.d), far = i => { const s = toScreen(p, r, ...across(o.yaw, a + i, t)); return Math.hypot(s.x - x, s.y - y); }; assert.ok(Math.abs(free(q, o)[0] - .01) < 1e-6); if (!off.left && !off.right) { assert.ok(Math.abs(far(0) - off.back) < 1e-6); assert.ok(far(0) <= far(.05) && far(0) <= far(-.05)); } }
  const s = toScreen(p, r, ...across(o.yaw, 0, 1.6)); assert.deepEqual(lead(p, r, q, box, o, s.x, s.y), {}); assert.ok(Math.hypot(...along(o.yaw, q.u, q.d).map((v, i) => v - [0, 1.6][i])) < 1e-6, 'im freien Raum folgt es genau');
});
test('Erste Aufstellung kennt den Platz an der Wand', () => { const o = { yaw: .3, back: 3.4, left: -Infinity, right: Infinity }, q = { u: 0, d: 2, turn: 0, px: 0, pz: 0, h: 1.45 }, to = settle({ ...p, room: o }, r, q, box, { x: 24, y: 80, w: 350, h: 360 }); assert.ok(to); assert.ok(along(o.yaw, q.u, q.d)[1] < along(o.yaw, ...to)[1] - .3, 'vorn beginnt es groß'); [q.u, q.d] = to; assert.ok(Math.abs(free(q, o)[0] - .01) < 1e-6); });
