// Die Seite unter dem Konfigurator: der Shop zuerst, die Spiele zuletzt. Abschnitte, Sprunglinks, Beschriftung und Adressen gehören zusammen, und offen deckt sie die Bedienung der Bühne ab.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { EN } from '../src/web/en.js'; import { pieces } from '../src/web/shop-data.js';
const read = f => readFileSync(new URL('../src/web/' + f, import.meta.url), 'utf8'), page = read('page.js'), index = read('index.html'), css = read('page.css'), main = read('main.js');
const ORDER = ['ideen', 'prinzip', 'filme', 'fragen', 'spiele', 'fuss'], below = index.slice(index.indexOf('<div id="below"')), hrefs = t => [...t.matchAll(/href="#(\w+)"/g)].map(m => m[1]), sorted = l => [...l].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));

test('Shop mit Möbelideen, Prinzip, Filme, Fragen, Spiele und zuletzt der Fuß', () => {
  const made = [...page.slice(page.indexOf('const html =')).matchAll(/<section id="(\w+)"/g)].map(m => m[1]); assert.deepEqual([...made, 'fuss'], ORDER);
  assert.match(below, /<main id="more" inert>\s*<footer id="fuss">/, 'die Abschnitte kommen vor den Fuß'); assert.match(page, /main\.insertAdjacentHTML\('afterbegin', html\(\)\)/);
});
test('Der erste Abschnitt zeigt drei Möbel mit Preis und öffnet den ganzen Shop, die Anzahl kommt aus dem Shop', () => {
  const first = page.slice(page.indexOf('<section id="ideen">'), page.indexOf('<section id="prinzip">')); assert.match(first, /data-go="shop">\$\{T`Alle \$\{pieces\.length\} Möbel ansehen`\}/); assert.match(first, /euro\(priceOf\(p\.code\)\)/); assert.match(first, /data-idea=/);
  assert.ok(first.indexOf('data-go="shop"') < first.indexOf('data-idea='), 'der Weg in den Shop steht vor den Ideen'); assert.ok(pieces.length > 3); assert.ok(EN['Alle ${0} Möbel ansehen'], 'auch auf Englisch');
});
test('Sprunglinks und Beschriftung folgen der Reihenfolge, auf Deutsch und Englisch', () => {
  const tab = below.slice(below.indexOf('<div id="tab">'), below.indexOf('<main')), foot = below.slice(below.indexOf('<footer')), nav = hrefs(tab); assert.deepEqual(nav, sorted(nav)); assert.equal(nav[0], 'ideen'); assert.deepEqual(nav.slice(-2), ['spiele', 'fuss']); assert.deepEqual(hrefs(foot), sorted(hrefs(foot)));
  assert.equal(tab.match(/href="#ideen">([^<]+)/)[1], 'Shop'); const label = tab.match(/class="u">([^<]+)/)[1], bare = page.match(/T\('(Shop, [^']+)'\)/)[1]; assert.match(label, /^Shop, /);
  for (const s of [label, bare, ...[...tab.matchAll(/<a [^>]+>([^<]+)/g)].map(m => m[1])]) assert.ok(EN[s], s); for (const s of [label, bare]) assert.match(EN[s], /^Shop, /);
});
test('Jeder Abschnitt hat eine Adresse, die eines Entwurfs und die des Shops bleiben frei', () => {
  const at = new RegExp(page.match(/export const PLACES = \/(.+)\/;/)[1]); for (const id of ORDER) assert.ok(at.test('#' + id), id); for (const no of ['#shop', '#m-A530620A860900', '#', '', '#ideenx', '#more', '#design=ideen']) assert.ok(!at.test(no), no); assert.match(main, /addEventListener\('hashchange'/);
});
test('Ist die Seite offen, sind alle Knöpfe und Leisten der Bühne weg, auch die Einzelteile beim Zerlegen', () => {
  const hidden = css.match(/body\.under :is\(([^)]+)\)\{visibility:hidden\}/)[1].split(','), own = ['#below', '#load', '#dlg', '#cine', '#live', '#gl', '#toast', '#film', '#drop'];
  for (const id of ['#top', '#rail', '#price', '#nav', '#chip', '#rooms', '#parts', '#swaps', '#colors', '#sockets', '#pop', '#fit', '#tuneBox']) { assert.ok(hidden.includes(id), id); assert.ok(index.includes(`id="${id.slice(1)}"`), `${id} gibt es noch`); } for (const id of own) assert.ok(!hidden.includes(id), id);
});
