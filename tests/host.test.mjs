// Der Cloudflare-Worker schickt die Filme abschnittsweise (Safari braucht das)
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'; import worker from '../src/host/worker.js';
const film = Uint8Array.from({ length: 1000 }, (_, i) => i % 251), etag = '"abc"';
let read = 0; const env = { ASSETS: { async fetch(r) {
  assert.equal(r.headers.get('Range'), null); if (!r.url.endsWith('/film.mp4')) return new Response(null, { status: 404, headers: { 'Cache-Control': 'max-age=9' } });
  if (r.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers: { ETag: etag } });
  const file = new Response(r.method === 'HEAD' ? null : film, { headers: { ETag: etag, 'Content-Type': 'video/mp4', 'Content-Length': '1000', 'Cache-Control': 'max-age=9' } }), all = file.arrayBuffer.bind(file); file.arrayBuffer = () => (read++, all()); return file;
} } };
const ask = async (headers = {}, path = '/film.mp4', method = 'GET') => { const r = await worker.fetch(new Request(`https://x.test${path}`, { method, headers }), env); return { r, h: n => r.headers.get(n), data: new Uint8Array(await r.arrayBuffer()) }; };

test('Abschnitte kommen als 206 mit den richtigen Bytes', async () => {
  for (const [range, from, to] of [['bytes=0-1', 0, 1], ['bytes=100-199', 100, 199], ['bytes=900-', 900, 999], ['bytes=-50', 950, 999], ['bytes=990-5000', 990, 999], ['bytes=-5000', 0, 999]]) {
    const { r, h, data } = await ask({ Range: range }); assert.equal(r.status, 206, range); assert.equal(h('Content-Range'), `bytes ${from}-${to}/1000`); assert.equal(h('Content-Length'), String(to - from + 1)); assert.deepEqual(data, film.slice(from, to + 1));
  }
});
test('Vom Anfang bis zum Ende läuft der Film durch, ohne ganz in den Speicher zu kommen', async () => {
  for (const [range, n] of [['bytes=0-', 0], ['bytes=0-999', 0], ['bytes=0-5000', 0], ['bytes=-1000', 0], ['bytes=1-', 1], ['bytes=0-998', 1]]) { read = 0; const { r, h, data } = await ask({ Range: range }); assert.equal(r.status, 206); assert.equal(read, n, range); if (!n) { assert.equal(h('Content-Range'), 'bytes 0-999/1000'); assert.equal(h('Content-Length'), '1000'); assert.deepEqual(data, film); } }
});
test('Jeder Film läuft über den Worker und keine Datei ist größer als die 25 MiB, die Cloudflare annimmt', () => {
  const root = new URL('../site/', import.meta.url), rules = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '')).assets.run_worker_first.map(s => new RegExp(`^${s.replace(/[.]/g, '\\.').replace('*', '[^]*')}$`));
  const walk = d => readdirSync(new URL(d, root), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}${e.name}/`) : [`${d}${e.name}`]), files = walk('./').map(f => f.slice(2)); assert.ok(files.length > 100);
  for (const f of files) { assert.ok(statSync(new URL(f, root)).size < 25 * 2 ** 20, f); if (f.endsWith('.mp4')) assert.ok(rules.some(r => r.test('/' + f)), f); }
  const head = readFileSync(new URL('_headers', root), 'utf8'); for (const d of ['intro', 'filme', 'heft', 'farben', 'zimmer']) if (existsSync(new URL(d, root))) assert.ok(head.includes(`/${d}/*\n  Cache-Control: public`), d);
});
test('Ohne oder mit unpassendem Abschnitt kommt der ganze Film', async () => {
  for (const headers of [{}, { Range: 'bytes=-' }, { Range: 'bytes=0-1,5-6' }, { Range: 'bytes=0-1', 'If-Range': '"alt"' }]) { const { r, h, data } = await ask(headers); assert.equal(r.status, 200); assert.equal(data.length, 1000); assert.equal(h('Accept-Ranges'), 'bytes'); }
  assert.equal((await ask({ Range: 'bytes=0-1', 'If-Range': etag })).r.status, 206);
});
test('Hinter dem Ende 416, unverändert 304, unbekannt 404 ohne Zwischenspeichern', async () => {
  const far = await ask({ Range: 'bytes=1000-' }); assert.equal(far.r.status, 416); assert.equal(far.h('Content-Range'), 'bytes */1000');
  assert.equal((await ask({ 'If-None-Match': etag })).r.status, 304); const none = await ask({}, '/fehlt.mp4'); assert.equal(none.r.status, 404); assert.equal(none.h('Cache-Control'), null);
  assert.equal((await ask({}, '/film.mp4', 'HEAD')).r.status, 200);
});
test('Links auf den früheren Konfigurator landen auf der Startseite, samt allem hinter dem Fragezeichen', async () => {
  for (const [path, to] of [['/konfigurator/', '/'], ['/konfigurator', '/'], ['/konfigurator/?ar=1&lang=de', '/?ar=1&lang=de']]) { const { r, h } = await ask({}, path); assert.equal(r.status, 302); assert.equal(h('Location'), 'https://x.test' + to); }
  assert.equal((await ask({}, '/konfigurator/alt.js')).r.status, 404);
});
test('Die Testadresse bleibt für Suchmaschinen gesperrt', async () => { assert.match((await ask()).h('X-Robots-Tag'), /noindex/); for (const f of ['src/host/_headers', 'site/_headers']) assert.match(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /X-Robots-Tag: noindex/); });
