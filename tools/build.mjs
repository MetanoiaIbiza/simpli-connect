// Baut alles in eine einzige Datei: site/index.html (läuft auch offline per Doppelklick)
import { build } from 'esbuild'; import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
process.chdir(new URL('..', import.meta.url).pathname);
// Der Logo-Film liegt neben der Seite in site/intro. Ohne Film (oder wenn nur eine Datei geöffnet wird) beginnt die Seite mit der Kamerafahrt.
mkdirSync('site', { recursive: true }); cpSync('intro/player/intro', 'site/intro', { recursive: true, filter: f => !/\.gitignore$/.test(f) }); const FILMS = JSON.stringify(Object.fromEntries(['quer', 'hoch'].map(n => [n, existsSync(`site/intro/intro-${n}.mp4`)])));
const o = { bundle: true, minify: true, write: false, logLevel: 'warning', target: 'es2022', define: { FILMS }, loader: { '.wasm': 'binary', '.bin': 'binary', '.webp': 'dataurl', '.woff2': 'dataurl' } };
const [js, css] = await Promise.all([build({ ...o, entryPoints: ['src/web/main.js'], format: 'iife', banner: { js: '"use strict";' }, legalComments: 'none' }), build({ ...o, entryPoints: ['src/web/styles.css'] })]);
const html = readFileSync('src/web/index.html', 'utf8').replace('/*CSS*/', () => css.outputFiles[0].text).replace('/*JS*/', () => js.outputFiles[0].text.replaceAll('</script', '<\\/script'));
writeFileSync('site/index.html', html); console.log(`site/index.html ${(html.length / 1024).toFixed(0)} KB, Film ${FILMS}`);
