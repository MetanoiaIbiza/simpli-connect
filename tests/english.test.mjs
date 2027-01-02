// Englisch: Jeder deutsche Text im Programm hat eine Übersetzung, sie passt in dieselben Lücken, und Suche, Namen und Hilfe arbeiten auch auf Englisch.
// node:test startet jede Datei für sich, deshalb darf diese hier die Seite auf Englisch laden.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
globalThis.BOTH = true; globalThis.location = { search: '?lang=en' };
const { EN } = await import('../src/web/en.js'), { T, LANG, LOCALE, low } = await import('../src/web/i18n.js'), D = await import('../src/web/design.js'), { find, index } = await import('../src/web/find.js'), { FAQ, KEYS, moves, steps } = await import('../src/web/help.js');
const { allProducts } = await import('../src/domain/catalog.mjs'), read = f => readFileSync(new URL(`../src/web/${f}`, import.meta.url), 'utf8');

const cooked = s => (0, eval)(`\`${s.replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\``);
/** Ende einer Zeichenkette oder Vorlage, die bei i beginnt. holes sammelt die Lücken einer Vorlage. */
function end(s, i, holes) {
  const q = s[i++]; for (; s[i] !== q; i++) { if (s[i] === '\\') i++; else if (q === '`' && s[i] === '$' && s[i + 1] === '{') { const a = i; for (i += 2; s[i] !== '}'; i++) if (`'"\``.includes(s[i])) i = end(s, i) - 1; else if (s[i] === '{') for (let n = 1; n; ) { i++; if (s[i] === '{') n++; if (s[i] === '}') n--; } holes?.push([a, i + 1]); } } return i + 1;
}
/** Alle Texte, die eine Datei an T gibt: T('…'), T(a ? '…' : '…') und T`…${wert}…` */
function texts(src) {
  const l = []; for (const m of src.matchAll(/(?<![\w.$])T([(`])/g)) {
    let i = m.index + 1; if (m[1] === '`') { const holes = [], e = end(src, i, holes); let k = '', at = i + 1; holes.forEach(([a, b], n) => { k += cooked(src.slice(at, a)) + `\${${n}}`; at = b; }); l.push(k + cooked(src.slice(at, e - 1))); continue; }
    for (let n = 0, before = '('; ; i++) { const c = src[i]; if (`'"\``.includes(c)) { const e = end(src, i), next = src.slice(e).trimStart()[0]; if (n === 1 && '(?:'.includes(before) && '):'.includes(next)) l.push(cooked(src.slice(i + 1, e - 1).replace(/\\'/g, "'"))); i = e - 1; before = c; } else { if (c === '(') n++; if (c === ')' && !--n) break; if (c.trim()) before = c; } }
  } return l;
}
const tidy = s => s.replace(/&nbsp;/g, '\u00a0').replace(/\s+/g, ' ').trim(), page = read('index.html').replace(/^[\s\S]*?<body/, '<body').replace(/<script[\s\S]*$/, '');
const fixed = [...page.matchAll(/(?:aria-label|title|placeholder|data-drop)="([^"]+)"/g), ...page.matchAll(/>([^<>]+)</g)].map(m => tidy(m[1])).filter(s => /[a-zäöü]{2}/i.test(s) && !/^(SIMPLI|CONNECT|SIMPLI Connect|Deutsch|English|\S+@\S+)$/.test(s)); // Namen und Adressen bleiben
const used = new Map(); for (const f of readdirSync(new URL('../src/web/', import.meta.url)).filter(f => f.endsWith('.js') && f !== 'en.js' && f !== 'i18n.js')) for (const k of texts(read(f))) used.set(k, f);
const said = new Set(Object.keys(EN).map(tidy));

test('die Seite läuft auf Englisch', () => { assert.equal(LANG, 'en'); assert.equal(LOCALE, 'en-GB'); assert.ok(used.size > 500, `${used.size} Texte gefunden`); });
test('jeder Text im Programm hat eine englische Fassung', () => {
  const same = s => !/[a-zäöüß]{2}/.test(s.replace(/\$\{\d\}|\bcm\b/g, '')); // nur Zahlen, Zeichen und Einheiten
  assert.deepEqual([...used].filter(([k]) => !(k in EN) && !same(k)).map(([k, f]) => `${f}: ${k}`), []); assert.deepEqual(fixed.filter(k => !said.has(k)), [], 'index.html');
  assert.deepEqual(allProducts.filter(p => !p.includedOnly && p.price > 0 && !(p.name in EN)).map(p => p.name), [], 'Einzelteile');
});
test('auch jede Zeile der Stücklisten', () => {
  for (const code of ['A430K0B430', 'A430C430A430', 'A430D430A430', 'A430G430A430', 'A800A700e30', 'B400A760B400F1', 'A530A530F2', 'A420420B430', 'A630A730A830', 'A430430430430430430', 'C30B d30'.replace(' ', '')]) {
    const d = D.decode(code); if (!d) continue; for (const n of [...D.bom(d).items.map(i => i.name), ...D.asked(d).map(q => q[0])]) assert.ok(n in EN, `${code}: ${n}`);
  }
});
test('jede Übersetzung füllt dieselben Lücken und ist fertig', () => {
  const holes = s => [...new Set([...s.matchAll(/\$\{(\d)/g)].map(m => m[1]))].sort().join();
  for (const [de, full] of Object.entries(EN)) {
    const en = full.replace(/\b(Die|Der|Das|Den) [A-ZÄÖÜ][\wäöüß]+/g, 'It'); // Eigennamen der Möbel bleiben deutsch
    assert.ok(en.trim(), de); assert.equal(holes(en), holes(de), de); assert.ok(!/[„‚]|\s[.,;:!?]|\s\s/.test(en), en); assert.equal(/^\s|\s$/.test(de), /^\s|\s$/.test(en), `Leerzeichen am Rand: ${de}`);
    if (/[.!?]$/.test(de) && !/(St|ca|inkl|zzgl|MwSt)\.$/.test(de)) assert.match(en, /[.!?”]$/, de);
    assert.ok(!/[äöüß]|\b(und|oder|nicht|mit|dein|deine|das|der|ein|eine)\b/i.test(en), `noch deutsch: ${en}`);
  }
});
test('Zahlen wählen Einzahl und Mehrzahl', () => { assert.equal(T`${1} Module`, '1 module'); assert.equal(T`${3} Module`, '3 modules'); assert.equal(low('Chrome feet'), 'chrome feet'); });
test('die Hilfe ist kurz genug für die Karte und spricht Finger und Maus richtig an', () => {
  const [a, b] = [steps(true), steps(false)]; for (const s of [...Object.values(a), ...Object.values(b)]) { assert.ok(s.name.length <= 24, s.name); for (const t of [s.text, s.more].filter(Boolean)) assert.ok(t.length <= 130 && t.endsWith('.'), `${t.length} ${t}`); }
  assert.ok(!/\bclick/i.test(JSON.stringify([a, moves(true)])), 'am Handy wird getippt'); assert.ok(!/\btap/i.test(JSON.stringify([b, moves(false)])), 'am PC wird geklickt');
  for (const [q, t] of FAQ.flatMap(f => f[1])) { assert.ok(q.endsWith('?'), q); assert.ok(t.endsWith('.'), t); } for (const [k, what] of KEYS) assert.ok(k && what);
  const size = FAQ[0][1][0][1]; assert.ok(size.includes(`${D.MAX_COLS} columns`) && size.includes(`${D.MAX_ROWS} modules`), size);
});
test('jedes Modul hat einen eigenen Namen', () => {
  for (const list of [...[80, 40].map(w => D.carouselTypes(w, 0).map(t => D.TYPES[t].name)), ...[0, 1].map(m => D.nookTypes(m).map(q => q[2])), D.COLORS.map(c => c.name), D.MATERIALS.map(m => m.name), D.FEET.map(f => f.name)]) assert.equal(new Set(list).size, list.length, list.join());
});
test('die Suche versteht Englisch', () => {
  const first = (q, kind) => find(q)?.list.filter(e => !kind || e.kind === kind)[0]?.name, name = t => D.TYPES[t].name;
  for (const [q, t] of [['left door', 10], ['right-hinged door', 11], ['flap door', 5], ['single drawer', 8], ['double drawer', 7], ['drawers', 8], ['open compartment', 4], ['frame', 1], ['lockable', 12], ['doors', 9]]) assert.equal(first(q, 'module'), name(t), q);
  assert.equal(find('red drawer').color, 6); assert.equal(find('black glass').mat, 3); assert.equal(find('frosted glass').mat, 1); assert.equal(find('clear glass').mat, 2); assert.equal(find('grey shelf').color, 1);
  assert.equal(find('corner').direct, null); assert.equal(find('corner without corner module').direct, true); assert.equal(find('corner with corner module').direct, false); assert.ok(find('corner').list[0].nook);
  const l = find('ladder 160').list[0]; assert.equal(l.kind, 'part'); assert.equal(l.o.h, 160); assert.deepEqual(find('sofa').list, []); assert.equal(find('i need a module for my'), null);
  for (const [q, n] of [['shipping', 1], ['how long does delivery take', 2], ['tools', 1], ['balcony', 3]]) assert.ok(find(q).list.some(e => e.kind === 'help'), q); assert.ok(find('castors').list.some(e => e.foot === 2)); assert.ok(index().every(e => e.name && !/undefined/.test(e.name)));
});
test('Die Stückliste als Tabelle ist auf Englisch und beginnt jede Zeile groß', async () => {
  const { csv } = await import('../src/web/files.js'), rows = csv(D.decode('A430C430A430'), [1.154, .446, 1.15]).slice(1).trimEnd().split('\r\n').map(r => r.slice(1, -1).split('","'));
  assert.deepEqual(rows[0].slice(0, 3), ['Item no.', 'Description', 'Quantity']); assert.deepEqual(rows.find((r, i) => rows[i - 1]?.[0] === 'External dimensions').slice(1, 4), ['115.4', '44.6', '115']);
  const list = rows.slice(rows.findIndex(r => r[0] === 'Module') + 1); assert.deepEqual(list.map(r => r.slice(0, 3)), [['Open compartment', 'Yellow', 'Front'], ['Corner module', 'Yellow', 'Front'], ['Open compartment', 'Yellow', 'Right wing']]);
  for (const r of rows) for (const v of r) assert.ok(!/^[a-z]/.test(v), v);
});
