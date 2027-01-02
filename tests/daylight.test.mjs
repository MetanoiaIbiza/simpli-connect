// Tag und Nacht: Beim Öffnen entscheidet die Uhr des Besuchers, die eigene Wahl hat Vorrang. Das Ladebild folgt derselben Regel wie die Seite.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { RISE, SET, lit, sunny, wish } from '../src/web/daylight.js';
const at = (h, m = 0) => new Date(2026, 5, 15, h, m), hours = [...Array(24).keys()];

test('von 7 bis 19 Uhr ist es hell, davor und danach dunkel', () => {
  assert.deepEqual(hours.filter(h => sunny(at(h))), [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]); assert.equal(sunny(at(6, 59)), false); assert.equal(sunny(at(7)), true); assert.equal(sunny(at(18, 59)), true); assert.equal(sunny(at(19)), false);
});
test('ohne eigene Wahl zählt die Uhr, mit eigener Wahl zählt nur sie', () => { for (const h of hours) { for (const none of [null, undefined, 'x', 1]) assert.equal(lit(none, at(h)), sunny(at(h))); assert.equal(lit(true, at(h)), true); assert.equal(lit(false, at(h)), false); } });
test('gemerkt wird nur eine Wahl gegen die Uhr, wer zur Uhrzeit zurückschaltet, folgt ihr wieder', () => {
  assert.equal(wish(true, at(22)), true); assert.equal(wish(false, at(12)), false); assert.equal(wish(true, at(12)), null); assert.equal(wish(false, at(22)), null);
  for (const h of hours) for (const day of [true, false]) assert.equal(lit(wish(day, at(h)), at(h)), day, 'direkt nach dem Umschalten gilt die Wahl');
});
test('das Ladebild beginnt so hell wie die Seite, vor dem Logofilm bleibt es dunkel', () => {
  const html = readFileSync(new URL('../src/web/index.html', import.meta.url), 'utf8'), code = html.match(/<script>\n(\/\/ Am Tag[\s\S]*?)<\/script>/)[1]; assert.ok(code.includes('/*FILM*/'));
  const run = (own, h, { film = false, seen = true, hash = '', search = '', calm = false, blocked = false } = {}) => {
    const cls = new Set(), meta = { content: '#0a0b0f' }, box = o => ({ getItem: k => { if (blocked) throw Error('gesperrt'); return o[k] ?? null; } });
    new Function('Date', 'localStorage', 'sessionStorage', 'location', 'matchMedia', 'document', code.replace('/*FILM*/', String(film)))(class { getHours() { return h; } }, box({ 'simpli.light': own === null ? null : JSON.stringify(own) }), box({ simpliIntro: seen ? '1' : null }), { hash, search }, () => ({ matches: calm }), { body: { classList: { add: c => cls.add(c) } }, querySelector: () => meta });
    assert.equal(meta.content, cls.has('day') ? '#e4e3dd' : '#0a0b0f'); return cls.has('day');
  };
  for (const h of hours) for (const own of [null, true, false]) { assert.equal(run(own, h), lit(own, at(h)), `${own} um ${h} Uhr`); assert.equal(run(own, h, { film: true }), lit(own, at(h)), 'Film schon gesehen'); assert.equal(run(own, h, { film: true, seen: false }), false, 'vor dem Film dunkel'); assert.equal(run(null, h, { blocked: true }), sunny(at(h)), 'Speicher gesperrt'); }
  for (const o of [{ hash: '#m-A430' }, { search: '?intro=0' }, { calm: true }]) assert.equal(run(null, 12, { film: true, seen: false, ...o }), true, 'ohne Film gleich hell'); assert.deepEqual([RISE, SET], [7, 19]);
});
