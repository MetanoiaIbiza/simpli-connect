// Der Cloudflare-Worker schickt die Logo-Filme abschnittsweise (Safari braucht das)
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import worker from '../src/host/worker.js';
const film = Uint8Array.from({ length: 1000 }, (_, i) => i % 251), etag = '"abc"';
const env = { ASSETS: { async fetch(r) {
  assert.equal(r.headers.get('Range'), null); if (!r.url.endsWith('/film.mp4')) return new Response(null, { status: 404, headers: { 'Cache-Control': 'max-age=9' } });
  if (r.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers: { ETag: etag } });
  return new Response(r.method === 'HEAD' ? null : film, { headers: { ETag: etag, 'Content-Type': 'video/mp4', 'Content-Length': '1000', 'Cache-Control': 'max-age=9' } });
} } };
const ask = async (headers = {}, path = '/film.mp4', method = 'GET') => { const r = await worker.fetch(new Request(`https://x.test${path}`, { method, headers }), env); return { r, h: n => r.headers.get(n), data: new Uint8Array(await r.arrayBuffer()) }; };

test('Abschnitte kommen als 206 mit den richtigen Bytes', async () => {
  for (const [range, from, to] of [['bytes=0-1', 0, 1], ['bytes=100-199', 100, 199], ['bytes=900-', 900, 999], ['bytes=-50', 950, 999], ['bytes=990-5000', 990, 999], ['bytes=-5000', 0, 999]]) {
    const { r, h, data } = await ask({ Range: range }); assert.equal(r.status, 206, range); assert.equal(h('Content-Range'), `bytes ${from}-${to}/1000`); assert.equal(h('Content-Length'), String(to - from + 1)); assert.deepEqual(data, film.slice(from, to + 1));
  }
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
