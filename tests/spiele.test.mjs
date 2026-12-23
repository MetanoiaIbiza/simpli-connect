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
