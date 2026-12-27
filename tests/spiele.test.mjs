// Die Spiele unter site/spiele sind eine eigene Seite ohne Bauschritt: Alles, was sie laden, muss im Ordner liegen
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), home = join(root, 'site/spiele'), read = f => readFileSync(join(home, f), 'utf8'), html = read('index.html'), css = read('stil.css'), app = readdirSync(join(home, 'app')).map(f => [`app/${f}`, read(`app/${f}`)]);
const here = (from, ref) => assert.ok(existsSync(join(home, dirname(from), ref)), `${from} verlangt ${ref}`);

test('Seite, Stil und Programm finden alle ihre Dateien', () => {
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) here('index.html', ref);
  for (const [, ref] of css.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)) if (!ref.startsWith('data:')) here('stil.css', ref);
  for (const [f, js] of app) for (const [, ref] of js.matchAll(/(?:from\s*|import\s*\(\s*|import\s+|new URL\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) here(f, ref);
  for (const f of ['daten/teile.bin', 'daten/kern.wasm', 'daten/schatten.webp', 'daten/regal.json', 'daten/koerper.json', 'lib/vision_wasm_module_internal.js', 'lib/vision_wasm_module_internal.wasm', ...['A', 'B', 'C'].flatMap(v => [1024, 2048].map(px => `daten/licht_${v}_${px}.webp`)), ...['de', 'en', 'es'].map(l => `daten/stimme_${l}.mp3`)]) here('index.html', f);
});
test('Die Spiele führen zurück auf diese Website und laden nichts von fremden Servern', () => {
  assert.match(html, /<a class="marke" href="\.\.\/"/); assert.match(app.find(([f]) => f === 'app/haupt.js')[1], /PLANER = document\.body\.dataset\.planer \|\| '\.\.\/'/);
  for (const [f, text] of [['index.html', html], ['stil.css', css], ...app]) assert.deepEqual([...text.matchAll(/https?:\/\/[^\s'"`)]+/g)].map(m => m[0]).filter(u => !u.startsWith('http://www.w3.org/')), [], f);
});
test('Lizenzen liegen bei, keine Datei sprengt die Grenze von Cloudflare (25 MiB)', () => {
  for (const f of ['LIZENZEN.txt', 'lib/MEDIAPIPE-NOTICE.txt', 'schrift/OFL.txt']) here('index.html', f);
  for (const f of readdirSync(home, { recursive: true })) assert.ok(statSync(join(home, f)).size < 25 * 1024 * 1024, f);
});
test('Die Website zeigt die Spiele unter dem Konfigurator, nicht mehr in seinen Leisten', () => {
  const seite = readFileSync(join(root, 'src/web/page.js'), 'utf8'), ziele = app.find(([f]) => f === 'app/haupt.js')[1].match(/SPRUNG = \{([^}]+)\}/)[1]; assert.doesNotMatch(readFileSync(join(root, 'src/web/index.html'), 'utf8'), /href="spiele\//);
  const l = [...seite.matchAll(/\['(\w+)', '(\w+)', \d, 'Simpli \w+'/g)]; assert.equal(l.length, 3); for (const [, ziel, bild] of l) { assert.ok(ziele.includes(`${/^\d/.test(ziel) ? `'${ziel}'` : ziel}:`), ziel); assert.ok(existsSync(join(root, `site/spiele/bilder/${bild}.webp`)), bild); }
});
test('Impressum und Datenschutz sind auch von den Spielen aus erreichbar, in jeder Sprache', () => { for (const s of ['impressum', 'datenschutz']) assert.equal(html.match(new RegExp(`href="\\.\\./${s}/(#en)?"`, 'g'))?.length, 3, s); });
test('Alle drei Spiele sind auf der Seite verlinkt, in jeder Sprache mit denselben Texten', async () => {
  const haupt = app.find(([f]) => f === 'app/haupt.js')[1], ziele = haupt.match(/SPRUNG = \{([^}]+)\}/)[1];
  for (const z of ['4d', 'snake']) assert.equal(html.match(new RegExp(`href="#${z}"`, 'g'))?.length, 3, z);
  for (const z of ['sprint', "'4d'", 'snake']) assert.ok(ziele.includes(`${z}:`), z);
  const text = app.find(([f]) => f === 'app/sprache.js')[1], schluessel = l => [...text.matchAll(new RegExp(`\\b(${l}\\w*):`, 'g'))].map(m => m[1]).sort(), sn = schluessel('sn[A-Z]'); assert.equal(sn.length % 3, 0); for (const k of new Set(sn)) assert.equal(sn.filter(x => x === k).length, 3, k);
});
const leer = () => {}, stumm = { spiel: leer, halt: leer, folgen: leer };
/** Snake ohne Bild: dieselben Regeln, nur Grafik und Ton sind durch leere Stücke ersetzt */
async function schlange(opt) {
  const { Schlange } = await import('../site/spiele/app/schlange.js'), { Bahn } = await import('../site/spiele/app/bahn.js'), T = await import('../site/spiele/lib/three.js'), post = [], brueche = [], s = Object.create(Schlange.prototype), w3 = () => [0, 1, 2];
  Object.assign(s, { seiten: 1.8, ansicht: 'oben', echt: 0, melde: (a, b) => post.push([a, b]), ton: stumm, bahn: new Bahn(), fL: [], fMax: 200, kam: new T.PerspectiveCamera(), lk: new T.OrthographicCamera(), rahmenBauen: leer, aufstellen: leer, bild: leer, bauTick: leer, passK: null, klipp: { value: new T.Vector2() }, tr: { leeren: leer, tick: leer, neu: a => brueche.push(a) }, bruch: { los: (...a) => brueche.push(a) },
    satz: { leer, zeige: leer, g: new T.Group() }, bu: { uF: { value: new T.Vector2() }, uWeit: {}, uAuf: {}, uW: { value: w3().map(() => new T.Vector4()) }, uWF: { value: w3().map(() => new T.Color()) } } });
  s.start({ tempo: 'normal', rand: 'fest', ...opt }); s.wartet = 0; return { s, post, brueche, bis: (f, n = 4000) => { while (n-- && !f()) s.tick(0.01); assert.ok(n > 0, 'zu lange'); } };
}
const beiseite = s => { s.essen.x = 0; s.essen.z = 0; };

test('Snake: einsammeln macht länger, Wand und eigener Körper beenden die Runde, das offene Feld führt hinüber', async () => {
  { const { s, post, bis } = await schlange(), c = s.z(s.k); s.essen.x = c.x + 3; s.essen.z = c.z; bis(() => s.gesammelt === 1); assert.equal(s.koerper.length, 4); assert.equal(s.punkte, 15); assert.ok(post.some(([a, w]) => a === 'plus' && w.plus === 15)); beiseite(s); bis(() => s.phase !== 'lauf'); assert.equal(s.z(s.k).x, s.nx - 1);
    bis(() => post.some(([a]) => a === 'ende')); const e = post.find(([a]) => a === 'ende')[1]; assert.equal(e.n, 5, 'vier Module und der Kopf'); assert.equal(e.n, post.filter(([a]) => a === 'stand').at(-1)[1].laenge, 'Ergebnis nennt dieselbe Länge wie die Anzeige im Spiel'); }
  { const { s, bis } = await schlange({ rand: 'offen' }); beiseite(s); bis(() => s.z(s.k).x === s.nx - 1); bis(() => s.z(s.k).x === 1); assert.equal(s.phase, 'lauf'); }
  { const { s, bis } = await schlange({ rand: 'offen' }); beiseite(s); const k = s.k; bis(() => s.k > k + 6); for (let i = 0; i < 5; i++) s.koerper.push({ ...s.koerper[0] }); s.lenke('links'); assert.equal(s.wartend.length, 0, 'umdrehen geht nicht'); s.lenke('runter'); s.lenke('links'); s.lenke('hoch'); bis(() => s.phase !== 'lauf', 300); assert.equal(s.koerper.length, 8); }
});
test('Snake: Ein Glaswürfel zerspringt und kostet 20 Punkte und zwei Module, mit zu kurzer Schlange endet die Runde', async () => {
  const { STRAFE, VERLUST } = await import('../site/spiele/app/schlange.js'); assert.deepEqual([STRAFE, VERLUST], [20, 2]);
  const lauf = async (laenge, punkte) => { const r = await schlange(), { s } = r, c = s.z(s.k); beiseite(s); while (s.koerper.length < laenge) s.koerper.push(s.glied('blau', 0, 1)); s.koerper.length = laenge; s.punkte = punkte; s.glaeser.push({ x: c.x + 3, z: c.z, vx: c.x + 3, vz: c.z, w: 1, alt: 0, art: 0, wann: 99 }); r.bis(() => s.zersprungen === 1); return r; };
  { const { s, post, brueche, bis } = await lauf(6, 45), vorher = s.k; assert.equal(s.phase, 'lauf'); assert.equal(s.koerper.length, 4); assert.equal(s.punkte, 25); assert.equal(s.glaeser.length, 0); assert.equal(brueche.length, 3, 'ein Bruch, zwei abgerissene Module'); const m = post.find(([a]) => a === 'glas')[1]; assert.deepEqual([m.minus, m.module], [20, 2]); bis(() => s.k > vorher + 2); assert.equal(s.phase, 'lauf', 'es geht weiter'); }
  { const { s } = await lauf(3, 5); assert.equal(s.punkte, 0, 'nie unter null'); assert.equal(s.phase, 'lauf'); }
  { const { s } = await lauf(1, 50); assert.equal(s.phase, 'bums'); }
});
test('Snake: Glaswürfel erscheinen erst nach zwei Modulen, mit Abstand zum Kopf und nie auf einem belegten Feld', async () => {
  const { s, post } = await schlange(); assert.equal(s.glasSoll, 0); s.gesammelt = 30; assert.ok(s.glasSoll >= 6);
  for (let i = 0; i < 200; i++) { s.glaeser = []; for (let j = 0; j < 7; j++) s.neuesGlas(); const orte = s.glaeser.map(g => `${g.x} ${g.z}`); assert.equal(new Set(orte).size, orte.length); for (const g of s.glaeser) { assert.ok(s.weit(g.x, g.z) >= 6); assert.ok(!s.besetzt(g.x, g.z, s.koerper.length + 2)); assert.ok(!(g.x === s.essen.x && g.z === s.essen.z)); } }
  assert.equal(post.filter(([a]) => a === 'glasda').length, 1, 'die Warnung kommt einmal');
});
test('Snake: Der Weg ist überall glatt und Module berühren sich auch in engen Kurven nicht', async () => {
  const { Bahn, RI } = await import('../site/spiele/app/bahn.js'), SEITE = 0.7; assert.match(app.find(([f]) => f === 'app/schlange.js')[1], /GR = 0\.7 \* Z \/ BREIT/, 'Seitenlänge eines Moduls: 0,7 Zellen');
  // Überlappung zweier gedrehter Quadrate in Zellen, negativ heißt Luft dazwischen
  const tief = (p, q, a, b) => Math.min(...[[p.tx, p.tz], [-p.tz, p.tx], [q.tx, q.tz], [-q.tz, q.tx]].map(([x, z]) => { const h = o => Math.abs(o.tx * x + o.tz * z) + Math.abs(o.tx * z - o.tz * x); return (a * h(p) + b * h(q)) / 2 - Math.abs((q.x - p.x) * x + (q.z - p.z) * z); }));
  for (const dreh of [[1, 1, 1, 1], [1, 0, 1, 0], [1, 2, 2, 2], [1, 2, 1, 0], [3, 2, 2, 3], [1, 0, 3, 0]]) {
    const b = new Bahn(), k = 2048; b.neu(k); let x = 5, z = 5, ein = 0, eng = -9; for (let i = k - 14; i <= k + 1; i++) { const aus = dreh[i - k + 10] ?? ein; b.setze(i, x, z, ein, aus); x += RI[aus][0]; z += RI[aus][1]; ein = aus; }
    for (let u = k - 12; u < k - 1; u += 0.05) { const p = b.spur(u), q = b.spur(u + 1e-4), n = b.spur(u + 1); for (const e of ['x', 'z', 'tx', 'tz']) assert.ok(Math.abs(p[e] - q[e]) < 2e-3, `${dreh}: Sprung bei ${u.toFixed(2)} in ${e}`); eng = Math.max(eng, tief(p, n, SEITE * b.eng(u), SEITE * b.eng(u + 1))); }
    assert.ok(eng < 0, `${dreh}: Module stecken ${eng.toFixed(3)} Zellen ineinander`);
  }
});
test('Snake zeigt die Original-Bauteile: Teile, Kern und Farben sind die des Konfigurators', async () => {
  const roh = f => readFileSync(join(root, f)); for (const [a, b] of [['src/assets/parts.bin', 'daten/teile.bin'], ['src/assets/engine.wasm', 'daten/kern.wasm'], ['src/assets/ao.webp', 'daten/schatten.webp']]) assert.ok(roh(a).equals(roh(`site/spiele/${b}`)), `${b} ist veraltet, bitte node tools/build.mjs ausführen`);
  const bau = await import('../site/spiele/lib/konfigurator.js'), { COLORS, encode, decode } = await import('../src/web/design.js'); assert.deepEqual(bau.COLORS, COLORS); assert.doesNotMatch(read('lib/konfigurator.js'), /preis|price|retail/i);
  const { Original, ARTEN, LACK } = await import('../site/spiele/app/original.js'), o = await Original.aus(new Uint8Array(roh('site/spiele/daten/teile.bin')), roh('site/spiele/daten/kern.wasm')); for (const c of COLORS) assert.equal(LACK[c.key].hex, c.hex);
  for (const a of ARTEN) { const m = o.modul(a); assert.ok(m.rumpf.index.count / 3 > 1000, `Modul ${a} hat alle Teile`); assert.equal(!!m.front, a !== 4, `Modul ${a}: Tür`); }
  const { s, post, bis } = await schlange(); beiseite(s); bis(() => post.some(([a]) => a === 'ende')); const code = post.find(([a]) => a === 'ende')[1].code, d = decode(code); assert.ok(d, 'der Planer kann das Möbel lesen'); assert.equal(d.cols.reduce((n, c) => n + c.cells.length, 0), 4); assert.equal(encode(d), code);
});
test('Snake: Das Sprungbild füllt die Scheibe ohne Lücke', async () => {
  const { sprungbild, flaeche } = await import('../site/spiele/app/glas.js'); for (let i = 0; i < 20; i++) { const l = sprungbild(); assert.ok(Math.abs(l.reduce((a, p) => a + flaeche(p), 0) - 4) < 1e-6); assert.ok(l.length >= 12); }
});
test('Snake mit Kamera: Die Lage des Handys wird zum Blick in den Raum, der Arm zur Richtung', async () => {
  globalThis.self ??= globalThis; const { lageZuDrehung, armRichtung } = await import('../site/spiele/app/umgebung.js'), T = await import('../site/spiele/lib/three.js');
  const blick = (...a) => new T.Vector3(0, 0, -1).applyQuaternion(lageZuDrehung(...a)), oben = (...a) => new T.Vector3(0, 1, 0).applyQuaternion(lageZuDrehung(...a)), W = Math.SQRT1_2;
  assert.ok(Math.abs(blick(0, 90, 0, 0).y) < 1e-6, 'aufrecht: Blick waagrecht'); assert.ok(blick(0, 0, 0, 0).y < -0.999, 'flach: Blick nach unten');
  for (const [a, w] of [[[0, 45, 0, 0], 'hochkant'], [[0, 0, -45, 90], 'quer links'], [[0, 0, 45, 270], 'quer rechts']]) { assert.ok(Math.abs(blick(...a).y + W) < 1e-6, w); assert.ok(Math.abs(oben(...a).y - W) < 1e-6, `${w}: oben bleibt oben`); }
  const u = [[-0.35, 1], [0.35, 1]]; assert.equal(armRichtung(u), null, 'hängende Arme lenken nicht'); assert.equal(armRichtung([[-1.4, 0], u[1]]), 'links'); assert.equal(armRichtung([u[0], [1.4, 0.1]]), 'rechts'); assert.equal(armRichtung([u[0], [0.3, -1.2]]), 'hoch');
});
test('Shader: keine Potenz mit fester 2, sie ergibt bei negativen Zahlen auf echten Grafikchips Fehler', () => {
  for (const f of ['schlange', 'original', 'glas', 'umgebung', 'buehne']) assert.doesNotMatch(app.find(([n]) => n === `app/${f}.js`)[1], /pow\((?!max\(|clamp\(|1\.-clamp\(|vec3\(max\(|\(v\+\.055\)\/1\.055)/, f);
});
