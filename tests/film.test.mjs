// Filme und Heft: Alles, worauf die Seite verweist, gibt es, die Längen stimmen, und jedes Möbel bekommt genau die Filme, die zu ihm passen.
// Liegen die Filme nicht dabei (etwa in einer Kopie ohne site/filme), laufen nur die Prüfungen ohne Dateien.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import * as D from '../src/web/design.js'; import { parts, defaults, goods, shelf, pieces } from '../src/web/shop-data.js'; import { find } from '../src/web/find.js';
import { films, HIGH, STEPS, BUILD, WATCH, BOOK, reels, frame, near, stepOn, guide, howTo, tiles, chapters, clock, SHOT } from '../src/web/film-data.js';

const site = f => new URL(`../site/${f}`, import.meta.url), here = existsSync(site('filme/aufbau.mp4')), skip = !here && 'Die Filme liegen nicht dabei';
const rows = [...Object.values(reels).flatMap(r => r.rows), ...HIGH.flatMap(h => [frame(2, h), frame(3, h)])], clips = rows.filter(r => r.film);
/** Kästen einer MP4-Datei: Name, Anfang und Ende des Inhalts */
const atoms = (b, a = 0, z = b.length) => { const l = []; while (a + 8 <= z) { let n = b.readUInt32BE(a), k = 8; if (n === 1) { n = Number(b.readBigUInt64BE(a + 8)); k = 16; } if (!n) n = z - a; l.push([b.toString('latin1', a + 4, a + 8), a + k, a + n]); a += n; } return l; };
/** Länge, Breite durch Höhe und Ton einer MP4-Datei. quick: Das Verzeichnis steht vor den Bildern, der Film beginnt also, bevor er ganz geladen ist */
function movie(f) {
  const b = readFileSync(site(f)), top = atoms(b), at = n => top.findIndex(q => q[0] === n), [, a, z] = top[at('moov')], inner = atoms(b, a, z), h = inner.find(q => q[0] === 'mvhd')[1], long = b[h];
  const size = inner.filter(q => q[0] === 'trak').map(([, a, z]) => { const k = atoms(b, a, z).find(q => q[0] === 'tkhd')[1], w = k + (b[k] ? 88 : 76); return [b.readUInt32BE(w) / 65536, b.readUInt32BE(w + 4) / 65536]; }), [w, y] = size.find(q => q[0]);
  return { secs: long ? Number(b.readBigUInt64BE(h + 24)) / b.readUInt32BE(h + 20) : b.readUInt32BE(h + 16) / b.readUInt32BE(h + 12), wide: w / y, sound: size.some(q => !q[0]), quick: at('moov') < at('mdat') };
}

test('jeder Film ist da, so lang wie angegeben und beginnt sofort', { skip }, () => {
  for (const f of Object.values(films)) for (const q of [f, f.tall].filter(Boolean)) {
    const m = movie(q.src); assert.ok(Math.abs(m.secs - f.secs) < .1, `${q.src}: ${m.secs} statt ${f.secs} Sekunden`); assert.ok(Math.abs(m.wide - q.wide) < .01, `${q.src}: ${m.wide}`); assert.equal(m.sound, !!f.sound, `${q.src}: Ton`); assert.ok(m.quick, `${q.src} beginnt erst, wenn er ganz geladen ist`);
  }
});
test('jedes Bild und jede Heftseite ist da, und nichts liegt ungenutzt herum', { skip }, () => {
  const used = new Set([...Object.values(films).flatMap(f => [f, f.tall].filter(Boolean).flatMap(q => [q.src, q.poster])), ...rows.map(r => r.pic), ...tiles.map(t => t.pic), ...chapters.map(c => c.pic), ...SHOT.pics, BOOK.pic, BOOK.pdf, ...Array.from({ length: BOOK.pages }, (_, i) => BOOK.page(i + 1))]);
  for (const f of ['main.js', 'shop.js', 'shop-data.js', 'camera.js', 'filme.js', 'help.js', 'styles.css']) for (const m of readFileSync(new URL(`../src/web/${f}`, import.meta.url), 'utf8').matchAll(/(?:filme|heft|farben)\/[\w-]+\.(?:webp|mp4|pdf)/g)) used.add(m[0]);
  for (const f of used) assert.ok(existsSync(site(f)) && statSync(site(f)).size > 500, f);
  for (const dir of ['filme', 'heft', 'farben']) assert.deepEqual(readdirSync(site(dir)).map(f => `${dir}/${f}`).filter(f => !used.has(f)), [], `ungenutzt in ${dir}`);
});
test('jeder Abschnitt liegt in seinem Film, die 14 Schritte folgen lückenlos aufeinander', () => {
  for (const r of clips) assert.ok(r.a >= 0 && r.b > r.a + 4 && r.b <= r.film.secs, `${r.name} ${r.a} ${r.b}`);
  const l = STEPS.rows.filter(r => r.nr); assert.deepEqual(l.map(r => r.nr), Array.from({ length: 14 }, (_, i) => i + 1)); assert.equal(l[0].a, 0); assert.equal(l.at(-1).b, films.aufbau.secs);
  l.forEach((r, i) => { if (i) assert.ok(r.a >= l[i - 1].b && r.a - l[i - 1].b < .5, r.name); }); for (const r of rows.filter(r => r.go)) assert.ok(r.go === 'book' || reels[r.go], r.go);
  for (const r of Object.values(reels)) assert.equal(new Set(r.rows.map(q => q.key)).size, r.rows.length, r.id); assert.deepEqual([0, 59.6, 222.38, 100.5].map(clock), ['0:00', '1:00', '3:42', '1:41']);
});
test('das Heft: Verzeichnis und Schritte treffen die richtigen Seiten', () => {
  const at = BOOK.toc.map(q => q[0]); assert.deepEqual(at, [...at].sort((a, b) => a - b)); assert.ok(at[0] >= 1 && at.at(-1) <= BOOK.pages); assert.equal(BOOK.toc.filter(q => q[2]).length, 14);
  assert.deepEqual([1, 9, 10, 20, 21, 22, 23, 24, 25, 26, 27, 28].map(n => stepOn(n)?.nr ?? 0), [0, 0, 1, 11, 0, 12, 12, 13, 13, 14, 0, 0]); for (const r of STEPS.rows.filter(r => r.nr)) assert.equal(stepOn(r.page), r);
});
test('jedes Möbel bekommt seinen eigenen Aufbau in der Reihenfolge der Montage', () => {
  const plan = code => guide(D.decode(code), 'Möbel').rows.map(r => r.n ? `${r.n} Leitern ${r.h}` : r.key).join(' '), note = code => guide(D.decode(code), 'Möbel').note;
  for (const [code, soll] of Object.entries({
    A130: '2 Leitern 40 plates rivets', A430A530: '3 Leitern 40 plates rivets sides wall down', A530530A530530: '3 Leitern 80 plates rivets sides wall pair down', A630: '2 Leitern 40 plates rivets sides wall up', A730A830: '3 Leitern 40 plates rivets sides rails wall pair',
    B430: '2 Leitern 40 short plates sides', Ba30: '2 Leitern 40 short plates sides hinges wall', A930: '2 Leitern 40 plates rivets sides hinges wall', A800A700e30: '3 Leitern 60 plates rivets sides rails wall pair', A430430430430430: '2 Leitern 200 plates rivets sides', A530A530A530: '3 Leitern 40 plates rivets sides wall pair down more',
  })) assert.equal(plan(code), `${soll} steps book`, code);
  assert.match(plan('A430430430430430430'), /^2 Leitern 240 .* more steps book$/); assert.equal(guide(D.EMPTY(), ''), BUILD); assert.equal(note('A430A530'), '');
  for (const [code, was] of [['A530D430A402A430', 'Ecken, Glasflächen'], ['A430F1', 'Chromfüße'], ['A430F2', 'Rollen'], ['A430C430A430', 'Ecken']]) assert.equal(note(code), `Das zeigen die Filme noch nicht: ${was}.`, code);
  for (const p of pieces) { const g = guide(p.d, p.name), top = Math.max(...p.d.cols.map(D.tall)), f = g.rows[0]; assert.equal(f.n, p.d.cols.length > 1 ? 3 : 2, p.name); assert.ok(f.h >= Math.min(top, 240) && (f.h === top || HIGH.find(h => h >= top) === f.h || top > 240), `${p.name}: ${top} cm, Film ${f.h}`); assert.equal(new Set(g.rows.map(r => r.key)).size, g.rows.length, p.name); }
  assert.deepEqual([40, 50, 80, 180, 200, 220, 400].map(near), [40, 60, 80, 200, 200, 240, 240]);
});
test('Einzelteile führen zu dem Abschnitt, der sie zeigt, oder zu keinem', () => {
  const to = (id, o) => { const q = howTo(id, o ?? defaults(parts.find(p => p.id === id))); return q && q.row.key + (q.row.h ? ` ${q.row.h}` : ''); };
  assert.deepEqual(Object.fromEntries(parts.map(p => [p.id, to(p.id)])), { leiter: 'frame 160', flaeche: 'plates', rollen: null, klapp: 'down', stangen: 'frame 80', tuer: 'hinges', glas: null, fuss: null, korpus: 'rails', sfront: 'rails', eck: null, front: null, wand: 'wall', aufsatz: 'frame 240', daempfer: 'up', griff: null, schloss: null, glasecke: null, kappe: 'feet', schiene: null, duebel: 'rivets' });
  for (const h of [40, 60, 80, 100, 120, 160, 200]) assert.equal(to('leiter', { h }), `frame ${h}`); assert.equal(to('stangen', { w: 40 }), 'short');
  for (const p of parts) { const q = howTo(p.id, defaults(p)); if (q) assert.equal(reels[q.reel].rows[q.i].key, q.row.key, p.id); }
});
test('jede Kachel öffnet, was sie zeigt, und das Farbbild gehört zu einem Möbel im Shop', () => {
  for (const { open: o, name, secs } of [...tiles, ...chapters]) if (o.page) assert.ok(o.page <= BOOK.pages, name); else { const r = reels[o.reel]?.rows[o.i]; assert.ok(r, name); if (o.reel !== 'steps' || o.i) assert.equal(r.name, name); if (r.nr && o.i) assert.equal(secs, r.b - r.a); }
  assert.deepEqual(tiles.filter(t => t.cat === 'see').map(t => t.id), WATCH.rows.map(r => r.key)); assert.equal(SHOT.pics.length, D.COLORS.length); assert.ok(pieces.some(p => p.code === SHOT.code), SHOT.code);
  assert.deepEqual(goods.film, tiles); const extra = shelf.piece.filter(q => !pieces.includes(q)); assert.deepEqual(extra.map(q => q.kind), ['film', 'shot']); assert.equal(shelf.piece.length, pieces.length + 2);
});
test('die Suche findet Filme, ohne die Waren zu verdrängen', () => {
  const first = q => { const e = find(q).list[0]; return `${e.kind} ${e.id ?? e.it?.id ?? e.name}`; };
  for (const [q, soll] of Object.entries({ Aufbau: 'film book', Anleitung: 'film book', Aufbauanleitung: 'film book', Montage: 'film book', Aufbaufilm: 'film steps', Video: 'film spot', Werbefilm: 'film spot', 'Klappe montieren': 'film up', 'Klappe unten': 'module Klappe', 'Gestell aufbauen': 'film frame', Vorspann: 'film logo', Spreiznieten: 'film rivets', Scharniere: 'film hinges' })) assert.equal(first(q), soll, q);
  for (const [q, kind] of Object.entries({ Klappe: 'module', Leiter: 'part', Türen: 'module', Stangen: 'part', Funktionswand: 'part', Schublade: 'module', Rollen: 'module', Ecke: 'module' })) assert.equal(find(q).list[0].kind, kind, q);
});
