// Rechtstexte und die Seite unter dem Konfigurator: vollständig in beiden Sprachen, überall dieselben Angaben, und was über Technik und Versand darin steht, stimmt mit dem Programm überein.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto'; import { existsSync, readFileSync, readdirSync } from 'node:fs'; import { FIRM, LEGAL, NOTICE, WORDS, legal } from '../src/web/legal.js'; import { page } from '../tools/legal.mjs'; import { EN } from '../src/web/en.js'; import { FREE, SHIP, TIMES } from '../src/web/delivery.js'; import { FAQ } from '../src/web/help.js'; import { pieces } from '../src/web/shop-data.js';
const root = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8'), files = (dir, end = '.js') => readdirSync(new URL(dir, root)).filter(f => f.endsWith(end)).map(f => dir + f), index = read('src/web/index.html'), below = read('src/web/page.js');
const pairs = l => l.flatMap(([k, ...a]) => k === 'h' || k === 'p' || k === 'gap' || k === 'notice' ? [a] : k === 'ul' || k === 'ol' || k === 'form' ? a : k === 'more' ? [a[0], ...pairs(a[1])] : []), all = LEGAL.flatMap(q => [q.name, ...pairs(q.body)]);

test('sechs Texte, jeder Satz auf Deutsch und Englisch', () => {
  assert.deepEqual(LEGAL.map(q => q.id), ['impressum', 'datenschutz', 'widerruf', 'versand', 'produktsicherheit', 'barrierefreiheit']); assert.ok(all.length > 100, `${all.length} Sätze`);
  for (const p of [...all, ...Object.values(WORDS)]) {
    const [de, en] = p; assert.equal(p.length, 2, de); assert.ok(de?.trim() && en?.trim(), de); assert.equal(de.match(/\]\(/g)?.length, en.match(/\]\(/g)?.length, `Links: ${de}`); assert.equal(de.match(/\*\*/g)?.length, en.match(/\*\*/g)?.length, `fett: ${de}`);
    const plain = en.replace(/Amtsgericht|TRB [^,]+|\]\([^)]+\)/g, ''); assert.doesNotMatch(plain, /[äöüß„‚]|\b(und|oder|nicht|mit|dein|deine|das|der|ein|eine)\b|\s[.,;:!?]|\s\s/i, en); assert.equal(/[.:]$/.test(de), /[.:]$/.test(en), en);
  }
  for (const q of LEGAL) for (const l of [0, 1]) assert.doesNotMatch(legal(q.id, l), /undefined|\[object|\*\*|\]\(/, `${q.id} ${l}`);
});
test('die Texte verraten nichts, was nicht ins Impressum gehört', () => { for (const t of [read('src/web/legal.js'), ...LEGAL.map(q => read(`site/${q.id}/index.html`))]) assert.doesNotMatch(t, /Steuernummer|Finanzamt|geboren|\b\d{2,3}\/\d{3}\/\d{4,5}\b|\b\d{11}\b(?!")|reviewNote|sources/i); });
test('eigene Seiten: aktuell, ohne JavaScript, ohne fremde Server, untereinander verlinkt', () => {
  const ok = ['https://www.cloudflare.com/trust-hub/gdpr/', 'https://europa.eu/youreurope/garantien', 'https://www.datenschutz.hessen.de'];
  for (const q of LEGAL) {
    const t = read(`site/${q.id}/index.html`); assert.equal(t, page(q), `site/${q.id}/ ist veraltet, bitte node tools/build.mjs ausführen`); assert.doesNotMatch(t, /<script|\son\w+=|src="http|url\(["']?http|@import/i, q.id); for (const [, u] of t.matchAll(/href="(https?:[^"]+)"/g)) assert.ok(ok.includes(u), u);
    for (const [, u] of t.matchAll(/(?:href|src)="((?!https?:|mailto:|tel:|#)[^"]+)"/g)) assert.ok(existsSync(new URL(u.endsWith('/') ? `${u}index.html` : u, new URL(`site/${q.id}/`, root))), `${q.id}: ${u}`); assert.ok(existsSync(new URL('site/spiele/schrift/archivo.woff2', root))); assert.equal(t.match(/<h1>/g).length, 1); assert.ok(t.includes('id="en" lang="en"'));
  }
});
test('die amtliche Mitteilung der EU ist unverändert', () => { assert.equal(createHash('sha256').update(readFileSync(new URL(`site/versand/${NOTICE}`, root))).digest('hex'), 'fd39364dbe42fa775ff55fb9b7aa80c377a5d04219929fef86a8522eed486b1a'); assert.ok(legal('versand', 0).includes(NOTICE)); assert.ok(!legal('versand', 0, { notice: null }).includes(NOTICE)); });
test('Fuß, Shop und Rechtstexte nennen dieselben Seiten und Angaben', () => {
  const foot = index.slice(index.indexOf('<footer')), links = t => [...t.matchAll(/<a href="([\w-]+)\/" data-law="([\w-]+)">([^<]+)</g)]; assert.deepEqual(links(foot).map(m => m[2]), LEGAL.map(q => q.id)); assert.ok(links(index).length > 6);
  for (const [, href, id, name] of links(index)) { const q = LEGAL.find(q => q.id === id); assert.equal(href, id); assert.equal(name, q.name[0]); assert.equal(EN[name], q.name[1]); }
  assert.ok(foot.includes(`href="mailto:${FIRM.mail}">${FIRM.mail}<`)); assert.ok(foot.includes(`href="tel:${FIRM.phone.replace(/ /g, '')}">${FIRM.phone}<`));
});
test('Versandkosten und Lieferzeit im Text sind die des Warenkorbs', () => {
  const t = legal('versand', 0).replace(/\u00a0/g, ' '), en = legal('versand', 1).replace(/\u00a0/g, ' '), days = TIMES.long.match(/(\d+) Tage/)[1], weeks = TIMES.long.match(/(\d+) Wochen/)[1];
  for (const s of [`${SHIP} € Versand`, `ab ${FREE} €`, `${days} Tagen`, `${weeks} Wochen`]) assert.ok(t.includes(s), s); for (const s of [`€${SHIP}`, `€${FREE}`, `${days} days`, `${weeks} weeks`]) assert.ok(en.includes(s), s);
});
test('was der Datenschutztext verspricht, hält das Programm', () => {
  const code = [...files('src/web/'), ...files('site/spiele/app/'), ...files('intro/player/intro/'), 'src/host/worker.js'].filter(f => !/\/(legal|en)\.js$/.test(f)).map(f => [f, read(f)]), t = legal('datenschutz', 0); assert.ok(code.length > 40);
  for (const [f, s] of code) { assert.doesNotMatch(s, /document\.cookie|Set-Cookie|indexedDB|sendBeacon|XMLHttpRequest|gtag|googletagmanager|new WebSocket/i, f); assert.doesNotMatch(s, /(?:fetch|import|src\s*=|new Worker)\s*\(?\s*['"`]https?:/, f); assert.doesNotMatch(s, /audio:\s*true/, `${f} nimmt Ton auf`); }
  for (const s of ['keine Cookies', 'Bewegungssensor', 'Kamera', 'Warenkorb', 'Logofilm', 'Rekorde']) assert.ok(t.includes(s), s);
  // Neuer Eintrag im Browserspeicher? Dann bitte auch in legal.js beschreiben und hier ergänzen.
  const keys = new Set(code.flatMap(([f, s]) => f.startsWith('src/web/') ? [...s.matchAll(/store\.(?:get|set)\('(\w+)'/g)].map(m => m[1]) : [])); assert.deepEqual([...keys].sort(), ['bullet', 'cart', 'designs', 'hint', 'lang', 'last', 'light', 'parts', 'style', 'tone']);
});
test('die Seite unter dem Konfigurator findet Ideen, Fragen und ihre Abschnitte', () => {
  const skus = below.match(/const ideas = \[([^\]]+)\]/)[1].match(/SR-[\w-]+/g); assert.equal(skus.length, 3); for (const s of skus) assert.ok(pieces.some(p => p.sku === s), s);
  const asks = JSON.parse(below.match(/const asks = (\[\[.+?\]\])\.map/)[1]); assert.equal(asks.length, 7); for (const [g, i] of asks) assert.ok(FAQ[g][1][i], `${g} ${i}`);
  for (const [, id] of index.slice(index.indexOf('<div id="tab">')).matchAll(/href="#(\w+)"/g)) assert.ok(below.includes(`<section id="${id}">`) || index.includes(`id="${id}"`), id); assert.match(below, /data-go="shop"/);
});
