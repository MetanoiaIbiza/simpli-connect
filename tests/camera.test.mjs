// Rund um die Kamera: QR-Code, Außenmaße und Grundriss des Möbels
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { encode } from 'uqr';
import { qr } from '../src/web/qr.js'; import { freeze } from '../src/web/model.js'; import { readParts, mirrored } from '../src/web/parts.js'; import { createEngine, palette, centre, solids, outer, W80, W40, H, Y0 } from '../src/web/engine.js'; import * as D from '../src/web/design.js'; import { first } from '../src/web/chain.js';
const file = n => readFileSync(new URL('../src/assets/' + n, import.meta.url)), wasm = file('engine.wasm'), geo = readParts(new Uint8Array(file('parts.bin'))); geo.plater = mirrored(geo.plate);

test('Der QR-Code zeigt jedes Feld, hat Suchmuster und einen hellen Rand', () => {
  for (const text of ['https://example.org/?ar=1#m-A530A530', 'https://example.org/?ar=1#m-' + 'A930D430430A430430A530530'.repeat(4)]) {
    const s = qr(text), size = +s.match(/viewBox="0 0 (\d+) /)[1], m = Array.from({ length: size }, () => Array(size).fill(false)); let dark = 0;
    for (const [, x, y, n] of s.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) for (let i = 0; i < +n; i++) { assert.ok(!m[+y][+x + i], 'doppelt'); m[+y][+x + i] = true; dark++; }
    assert.deepEqual(m, encode(text, { ecc: 'M', border: 3 }).data); assert.ok(dark > size);
    const ring = (x, y) => [0, 1, 2, 3, 4, 5, 6].every(i => m[y][x + i] && m[y + 6][x + i] && m[y + i][x] && m[y + i][x + 6]) && m[y + 3][x + 3] && !m[y + 1][x + 1]; assert.ok(ring(3, 3) && ring(size - 10, 3) && ring(3, size - 10), 'Suchmuster');
    for (let i = 0; i < size; i++) for (let k = 0; k < 3; k++) assert.ok(!m[k][i] && !m[i][k] && !m[size - 1 - k][i] && !m[i][size - 1 - k], 'Rand');
  }
});
test('Außenmaße stimmen mit dem Modell überein, der Grundriss liegt darin und lässt keine Lücke', async () => {
  for (const code of ['A530', 'Bd30', 'A530A530', 'A530530A530530', 'A530530A430430C430430A730A430', 'A930D430430A430430A530530', 'A930D430430A430430A530530C430430A430']) {
    const d = D.decode(code), x0 = centre(d), e = await createEngine(wasm); assert.ok(d, code); palette(e); e.setGrid(d, x0); e.x.rebuild(3, 0, 0); e.x.update(9, 9); const size = outer(e), io = [...e.io.subarray(0, 6)];
    const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const { geometry: g, kind } of (await freeze({ wasm, geo }, d)).groups) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]); } }
    assert.ok(Math.abs(hi[0] - lo[0] - size[0]) < .02 && Math.abs(hi[1] - size[1]) < .02 && Math.abs(hi[2] - lo[2] - size[2]) < .045, `${code}: ${size.map(v => v.toFixed(3))} statt ${hi.map((v, i) => (v - lo[i]).toFixed(3))}`);
    const list = solids(d, x0), l = first(d); assert.equal(list.length, d.cols.length + (l > 0 ? 1 : 0), 'das linke Eckfeld gehört zu beiden Flügeln'); assert.deepEqual([...new Set(list.map(q => q[5]))].sort((a, b) => a - b), d.cols.map((_, i) => i));
    for (const [a, b, z0, z1, y, c] of list) { assert.ok(b > a && z1 > z0 && Math.abs(y - Y0 - d.cols[c].cells.length * H) < 1e-9); assert.ok(a > io[0] - .03 && b < io[3] + .03 && z0 > io[2] - .03 && z1 < io[5] + .03, `${code} Spalte ${c}`); const w = d.cols[c].w === 80 ? W80 : W40; assert.ok(Math.abs((b - a) * (z1 - z0) - w * .38) < 1e-9); }
    for (let i = 1; i < list.length; i++) { const [p, q] = [list[i - 1], list[i]]; if (Math.abs(p[5] - q[5]) !== 1) { assert.ok(p[5] === 0 && q[5] === l, code + ' Reihenfolge'); continue; } assert.ok(Math.max(p[0], q[0]) <= Math.min(p[1], q[1]) + 1e-6 && Math.max(p[2], q[2]) <= Math.min(p[3], q[3]) + 1e-6, `${code}: Lücke vor Spalte ${q[5]}`); }
  }
});
