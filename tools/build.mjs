// Baut alles in eine einzige Datei: site/index.html (läuft auch offline per Doppelklick)
import { build } from 'esbuild'; import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path'; import { pages } from './legal.mjs';
// Der Logo-Film liegt neben der Seite in site/intro. Ohne Film (oder wenn nur eine Datei geöffnet wird) beginnt die Seite mit der Kamerafahrt.
// Die Fotoscans für die Zimmer liegen in site/zimmer und werden erst geladen, wenn man in ein Zimmer geht.
// node tools/build.mjs datei.html schreibt stattdessen eine einzelne Datei ohne Film, mit den Fotoscans darin, zum Weitergeben und für unterwegs.
const single = process.argv[2] && resolve(process.argv[2]); process.chdir(new URL('..', import.meta.url).pathname);
mkdirSync('site', { recursive: true }); cpSync('intro/player/intro', 'site/intro', { recursive: true, filter: f => !/\.gitignore$/.test(f) }); const FILMS = JSON.stringify(Object.fromEntries(['quer', 'hoch'].map(n => [n, !single && existsSync(`site/intro/intro-${n}.mp4`)])));
const GAMES = String(!single && existsSync('site/spiele/index.html')); // Die Spiele (site/spiele) sind eine eigene Seite ohne Bauschritt, eine einzelne Datei hat keinen Link dorthin
const CINE = String(!single && existsSync('site/filme/aufbau.mp4')); // Filme, Heft und Farbbilder liegen in site/filme, site/heft und site/farben. Eine einzelne Datei hat sie nicht dabei und zeigt nichts davon.
const LIVE = JSON.stringify(process.env.LIVE_URL || ''); // Adresse der Seite im Netz, für den QR-Code in der einzelnen Datei und in der Vorschau. Auf dem Server nimmt die Seite ihre eigene.
// BOTH: Die Seite gibt es auf Deutsch und Englisch, die Spiele nur auf Deutsch (src/web/i18n.js).
// XRWebGLBinding: Chrome bietet der Live-Kamera seit Version 147 einen zweiten Weg zum Zeichnen an (Projektionsebenen), den three.js sonst von selbst nimmt. Wir bleiben beim bewährten XRWebGLLayer, den alle Android-Browser mit AR können.
const o = { bundle: true, minify: true, write: false, logLevel: 'warning', target: 'es2022', define: { FILMS, GAMES, CINE, LIVE, SINGLE: String(!!single), BOTH: 'true', XRWebGLBinding: 'undefined' }, loader: { '.wasm': 'binary', '.bin': 'binary', '.webp': 'dataurl', '.woff2': 'dataurl' } };
const [js, css] = await Promise.all([build({ ...o, entryPoints: ['src/web/main.js'], format: 'iife', banner: { js: '"use strict";' }, legalComments: 'none' }), build({ ...o, entryPoints: ['src/web/styles.css'] })]);
const ROOMS = 'src/assets/zimmer/', names = readdirSync(ROOMS); if (!single) { rmSync('site/zimmer', { recursive: true, force: true }); cpSync(ROOMS, 'site/zimmer', { recursive: true }); }
const packed = single ? '<script>window.ZIMMER={' + names.map(n => JSON.stringify(n) + ':' + (n.endsWith('.json') ? readFileSync(ROOMS + n, 'utf8') : `"data:image/webp;base64,${readFileSync(ROOMS + n).toString('base64')}"`)).join() + '}</script>\n' : '';
const notes = ['three', 'uqr', '@fontsource-variable/archivo', '@fontsource-variable/inter'].map(n => `${n}\n\n${readFileSync(`node_modules/${n}/LICENSE`, 'utf8').trim()}`).join('\n\n\n').replaceAll('-->', '- ->'); // Lizenzen der eingebauten Bibliotheken und Schriften gehören in jede Kopie der Seite
const html = readFileSync('src/web/index.html', 'utf8').replace(single ? /, dazu Aufbaufilme[^."]*/ : '', '').replace(/<script[^>]*>\s*\/\*JS\*\//, m => packed + m).replace('/*FILM*/', String(Object.values(JSON.parse(FILMS)).some(Boolean))).replace('/*CSS*/', () => css.outputFiles[0].text).replace('/*JS*/', () => js.outputFiles[0].text.replaceAll('</script', '<\\/script')).replace('</body>', () => `<!--\nVerwendete Bibliotheken und Schriften\n\n${notes}\n-->\n</body>`);
if (!single) cpSync('src/host/_headers', 'site/_headers'); // Antwort-Kopfzeilen für Cloudflare
if (!single) pages(); // Impressum, Datenschutz und die anderen Rechtstexte als eigene, einfache Seiten
// Die Spiele haben keinen eigenen Bauschritt, bekommen von hier aber die Original-Bauteile samt Kern, damit Snake dieselben Module zeigt wie der Konfigurator
if (!single) {
  const kit = await build({ ...o, define: { ...o.define, BOTH: 'false' }, entryPoints: ['src/web/spielteile.js'], format: 'esm', alias: { three: './three.js' }, external: ['./three.js'], plugins: [{ name: 'ohne-preise', setup: b => b.onResolve({ filter: /reference-bom/ }, a => ({ path: resolve(a.resolveDir, a.path), sideEffects: false })) }], banner: { js: '// Gebaut von tools/build.mjs aus src/web/spielteile.js, nicht von Hand ändern' } });
  writeFileSync('site/spiele/lib/konfigurator.js', kit.outputFiles[0].text); for (const [from, to] of [['parts.bin', 'teile.bin'], ['engine.wasm', 'kern.wasm'], ['ao.webp', 'schatten.webp']]) cpSync(`src/assets/${from}`, `site/spiele/daten/${to}`);
}
const out = single || 'site/index.html'; writeFileSync(out, html); console.log(`${out} ${(html.length / 1024).toFixed(0)} KB, Film ${FILMS}`);
