// Die Spiele unter site/spiele sind eine eigene Seite ohne Bauschritt: Alles, was sie laden, muss im Ordner liegen
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), home = join(root, 'site/spiele'), read = f => readFileSync(join(home, f), 'utf8'), html = read('index.html'), css = read('stil.css'), app = readdirSync(join(home, 'app')).map(f => [`app/${f}`, read(`app/${f}`)]);
const here = (from, ref) => assert.ok(existsSync(join(home, dirname(from), ref)), `${from} verlangt ${ref}`);

test('Seite, Stil und Programm finden alle ihre Dateien', () => {
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) here('index.html', ref);
  for (const [, ref] of css.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)) if (!ref.startsWith('data:')) here('stil.css', ref);
  for (const [f, js] of app) for (const [, ref] of js.matchAll(/(?:from\s*|import\s*\(\s*|import\s+|new URL\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) here(f, ref);
  for (const f of ['daten/regal.json', 'daten/koerper.json', 'lib/vision_wasm_module_internal.js', 'lib/vision_wasm_module_internal.wasm', ...['A', 'B', 'C'].flatMap(v => [1024, 2048].map(px => `daten/licht_${v}_${px}.webp`)), ...['de', 'en', 'es'].map(l => `daten/stimme_${l}.mp3`)]) here('index.html', f);
});
test('Die Spiele führen zurück auf diese Website und laden nichts von fremden Servern', () => {
  assert.match(html, /<a class="marke" href="\.\.\/"/); assert.match(app.find(([f]) => f === 'app/haupt.js')[1], /PLANER = document\.body\.dataset\.planer \|\| '\.\.\/'/);
  for (const [f, text] of [['index.html', html], ['stil.css', css], ...app]) assert.deepEqual([...text.matchAll(/https?:\/\/[^\s'"`)]+/g)].map(m => m[0]).filter(u => !u.startsWith('http://www.w3.org/')), [], f);
});
test('Lizenzen liegen bei, keine Datei sprengt die Grenze von Cloudflare (25 MiB)', () => {
  for (const f of ['LIZENZEN.txt', 'lib/MEDIAPIPE-NOTICE.txt', 'schrift/OFL.txt']) here('index.html', f);
  for (const f of readdirSync(home, { recursive: true })) assert.ok(statSync(join(home, f)).size < 25 * 1024 * 1024, f);
});
test('Die Website verlinkt die Spiele im Kopf und in der Leiste', () => {
  for (const f of ['src/web/index.html', 'site/index.html']) assert.equal(readFileSync(join(root, f), 'utf8').match(/<a [^>]*href="spiele\/"/g)?.length, 2, f);
});
test('Alle drei Spiele sind auf der Seite verlinkt, in jeder Sprache mit denselben Texten', async () => {
  const haupt = app.find(([f]) => f === 'app/haupt.js')[1], ziele = haupt.match(/SPRUNG = \{([^}]+)\}/)[1];
  for (const z of ['4d', 'snake']) assert.equal(html.match(new RegExp(`href="#${z}"`, 'g'))?.length, 3, z);
  for (const z of ['sprint', "'4d'", 'snake']) assert.ok(ziele.includes(`${z}:`), z);
  const text = app.find(([f]) => f === 'app/sprache.js')[1], schluessel = l => [...text.matchAll(new RegExp(`\\b(${l}\\w*):`, 'g'))].map(m => m[1]).sort(), sn = schluessel('sn[A-Z]'); assert.equal(sn.length % 3, 0); for (const k of new Set(sn)) assert.equal(sn.filter(x => x === k).length, 3, k);
});
test('Snake: einsammeln macht länger, Wand und eigener Körper beenden die Runde, das offene Feld führt hinüber', async () => {
  const { Schlange } = await import('../site/spiele/app/schlange.js'), { wegDaten } = await import('../site/spiele/app/glieder.js'), T = await import('../site/spiele/lib/three.js');
  const bau = opt => {
    const post = [], s = Object.create(Schlange.prototype), leer = () => {}; Object.assign(s, { seiten: 1.8, ansicht: 'oben', echt: 0, melde: (a, b) => post.push([a, b]), ton: { spiel: leer, halt: leer, folgen: leer }, weg: wegDaten(), fL: [], fMax: 10, kam: new T.PerspectiveCamera(), lk: new T.OrthographicCamera(), rahmenBauen: leer, bild: leer, passK: null, bu: { uF: { value: new T.Vector2() }, uWeit: {}, uAuf: {}, uW: { value: [0, 1, 2].map(() => new T.Vector4()) }, uWF: { value: [0, 1, 2].map(() => new T.Color()) } } });
    s.start({ tempo: 'normal', rand: 'fest', ...opt }); s.wartet = 0; return { s, post, bis: (f, n = 4000) => { while (n-- && !f()) s.tick(0.01); assert.ok(n > 0, 'zu lange'); } };
  };
  { const { s, post, bis } = bau(), c = s.z(s.k); s.essen.x = c.x + 3; s.essen.z = c.z; bis(() => s.gesammelt === 1); assert.equal(s.koerper.length, 4); assert.equal(s.punkte, 15); assert.ok(post.some(([a, w]) => a === 'plus' && w.plus === 15)); s.essen.x = 0; s.essen.z = 0; bis(() => s.phase !== 'lauf'); assert.equal(s.z(s.k).x, s.nx - 1); bis(() => s.phase === 'ende'); const e = post.find(([a]) => a === 'ende')[1]; assert.equal(e.n, 5, 'vier Module und der Kopf'); assert.equal(e.n, post.filter(([a]) => a === 'stand').at(-1)[1].laenge, 'Ergebnis nennt dieselbe Länge wie die Anzeige im Spiel'); assert.equal(e.gewonnen, false); }
  { const { s, bis } = bau({ rand: 'offen' }); s.essen.x = 0; s.essen.z = 0; bis(() => s.z(s.k).x === s.nx - 1); bis(() => s.z(s.k).x === 1); assert.equal(s.phase, 'lauf'); }
  { const { s, bis } = bau({ rand: 'offen' }); s.essen.x = 0; s.essen.z = 0; const k = s.k; bis(() => s.k > k + 6); for (let i = 0; i < 5; i++) s.koerper.push({ ...s.koerper[0] }); s.lenke('links'); assert.equal(s.wartend.length, 0, 'umdrehen geht nicht'); s.lenke('runter'); s.lenke('links'); s.lenke('hoch'); bis(() => s.phase !== 'lauf', 300); assert.equal(s.koerper.length, 8); }
});
test('Snake: Der Weg ist an jeder Zellgrenze glatt, auch in Kurven', async () => {
  const { Schlange } = await import('../site/spiele/app/schlange.js'), { wegDaten } = await import('../site/spiele/app/glieder.js'), s = Object.create(Schlange.prototype); Object.assign(s, { nx: 17, nz: 11, zellen: [], weg: wegDaten() });
  s.zelle(10, 3, 3, 0, 0); s.zelle(11, 4, 3, 0, 1); s.zelle(12, 4, 4, 1, 2); s.zelle(13, 3, 4, 2, 2);
  for (const k of [10, 11, 12]) { const a = s.ort(k + 0.5 - 1e-6, k), b = s.ort(k + 0.5 + 1e-6, k + 1); for (const e of ['x', 'z', 'tx', 'tz']) assert.ok(Math.abs(a[e] - b[e]) < 1e-3, `${k} ${e}`); }
});
test('Shader: keine Potenz mit fester 2, sie ergibt bei negativen Zahlen auf echten Grafikchips Fehler', () => {
  for (const f of ['app/schlange.js', 'app/glieder.js']) assert.doesNotMatch(app.find(([n]) => n === f)[1], /pow\((?!max\(|clamp\(|1\.-clamp\()/, f);
});
