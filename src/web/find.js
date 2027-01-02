// Suche über alles, was es gibt: Module, Ecken, Extras, Möbel, Einzelteile, Filme und die Hilfe.
// Versteht Umlaute, Tippfehler und andere Wörter für dasselbe, dazu Farbe, Glas, Maße und Artikelnummern. Zeigt nichts an, das macht finder.js.
import * as D from './design.js'; import { pieces, modules, parts, variants, defaults, origins } from './shop-data.js'; import { FAQ } from './help.js'; import { CINE_ON, tiles, chapters } from './film-data.js'; import { T } from './i18n.js';

/** Klein geschrieben, ohne Punkte und Striche über den Buchstaben, Maße wie 160x80 in einem Stück */
export const plain = s => String(s).toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(\d)\s*[×x*]\s*(?=\d)/g, '$1x');
const split = s => plain(s).match(/\d+(?:x\d+)+|\d+|[a-z]+/g) || [], tight = s => plain(s).replace(/[^a-z0-9]/g, '');
/** Füllwörter, nach denen niemand sucht */
const STOP = new Set(split('mit und oder für der die das den ein eine einen einem cm er zum zur im in am an auf nach bitte ich suche möchte brauche will wie was wo wann welche welches modul module möbel the with and for a an of how what where which is are do does can my me you i we it to on need want looking show find module modules furniture'));
/** Farben und Glas, wie sie jemand tippt */
const HUES = ['weiss white', 'grau schwarzgrau dunkelgrau anthrazit schwarz grey gray black anthracite charcoal', 'blau hellblau turkis blue', 'gelb yellow', 'grun green', 'orange', 'rot red'].map(split);
const GLASS = ['metall metal blech lackiert', 'glas glass satiniert milchglas satin frosted', 'klarglas klar transparent clear', 'schwarzglas'].map(split);
/** Andere Wörter für ein Modul, nach Typ */
const ALSO = [, 'offen Gestell Regal Fach durchsichtig open frame shelf', 'offen Regal Fach Rückwand Seitenwände open shelf sides back panel', 'offen Regal Fach Seitenwände Durchreiche open shelf without back',
  'Regal Bücher Rückwand Seitenwände Bücherregal open compartment shelf back panel', 'Klapptür Klappfach nach unten geschlossen flap door down', 'Klapptür Hochklappe nach oben Dämpfer geschlossen flap door up lift', 'Schubladen Schubkasten Auszug zwei Kommode Schubfach double drawer drawers', 'Schubladen Schubkasten Auszug Einzelschublade Kommode Schubfach single drawer drawers',
  'Tür Doppeltür Flügeltüren Schrank geschlossen doors cabinet', 'Türen Schrank geschlossen Anschlag left door cabinet', 'Türen Schrank geschlossen Anschlag right door cabinet', 'Türen Tür Schloss Schlüssel Schrank sicher absperrbar verschließbar lockable doors lock key', 'Tür Türen Schloss Schlüssel Schrank sicher absperrbar verschließbar lockable door lock key'];
const WIDE = { 80: '80 75 breit groß wide large', 40: '40 38 schmal klein Nachttisch narrow small slim bedside' }, NOOK = 'Ecke Eckmodul Eckstück Eckregal Eckschrank über Eck Winkel Eckfeld corner';
/** Ecke ohne Eckfeld und mit, so ausgeschrieben */
const BARE = /\bohne eckfeld\b|\bdirekt\w*|\bwithout corner module\b|\bdirect\b/g, FIELD = /\bmit eckfeld\b|\bwith corner module\b/g;
/** Wofür jemand ein fertiges Möbel sucht, nach Höhe */
const USE = { low: 'niedrig TV Fernseher Fernsehschrank Bank Flur low television bench hallway', side: 'Kommode Anrichte Flur Esszimmer dresser hallway dining', high: 'Kommode halbhoch Büro dresser office', wall: 'hoch Bücherregal Bücher Büro Akten Raumteiler Schrankwand tall bookcase bookshelf books office files divider' };
/** Andere Wörter für ein Einzelteil */
const SPARE = { leiter: 'Leiter Seitenteil Gestell Rahmen ladder frame', flaeche: 'Boden Böden Rückwand Blech Platte Regalboden panel shelf', rollen: 'Räder Rad Füße castors casters wheels', klapp: 'Klappe flap door', stangen: 'Stange Rohr Querstange Gestell rod tube', tuer: 'Türen door', glas: 'Glasboden Glasplatte Boden Rückwand glass panel', fuss: 'Füße Fuß Chromfüße Standfüße Tellerfüße feet', korpus: 'Schublade Schubladen Auszug drawer', sfront: 'Schublade Schubladen Blende drawer', eck: 'Ecke Verbinder corner connector', front: 'Klappe Schublade Blende', wand: 'Seitenwand Wand wall', aufsatz: 'Leiter Verlängerung höher extension', daempfer: 'Klappe oben Gasfeder Lift damper', griff: 'Griffe Griffstange handle', schloss: 'Schlüssel abschließbar lock key', glasecke: 'Glashalter Halter corner', kappe: 'Abdeckung Stopfen cap', schiene: 'Akten Ordner Büro rail', duebel: 'Befestigung plug' };

const field = (weight, ...text) => [weight, [...new Set(text.flatMap(split))].filter(w => !STOP.has(w))];
const one = (t, w, m) => ({ cols: [{ w, cells: [{ t, c: 0, m }] }] });
/** Module in der Reihenfolge ihres Preises, das günstigste zuerst. row: Knopf unter dem Karussell. mats: gibt es das aus Metall, aus Glas? */
function build() {
  const cheap = l => l.map(q => ({ ...q, price: D.cost(q.nook ? { cols: [{ w: 80, cells: [{ t: 4, c: 0, m: 0 }] }, { w: 40, k: true, cells: [{ t: 4, c: 0, m: 0 }] }, one(q.t, q.w, +!q.mats[0]).cols[0]] } : one(q.t, q.w, +!q.mats[0])).sum })).sort((a, b) => a.price - b.price);
  const sku = (t, w) => modules.find(q => q.t === t && q.w === w)?.sku || '';
  const plainMods = [80, 40].flatMap((w, row) => cheap(D.carouselTypes(w, 0).map(t => ({ kind: 'module', row, t, w, name: D.TYPES[t].name, mats: [true, D.carouselTypes(w, 1).includes(t)], fields: [field(10, D.TYPES[t].name), field(6, ALSO[t], WIDE[w], sku(t, w))] }))));
  const metal = D.nookTypes(0), clear = D.nookTypes(1), nooks = cheap([...metal, ...clear.filter(([t, w]) => !metal.some(q => q[0] === t && q[1] === w))].map(([t, w, name]) => ({ kind: 'module', row: 2, t, w, name, nook: true, mats: [metal, clear].map(l => l.some(q => q[0] === t && q[1] === w)), fields: [field(10, name), field(6, ALSO[t], WIDE[w], NOOK)] })));
  const top = { kind: 'module', row: 3, t: D.LOW, w: 80, name: T('+20 cm'), mats: [true, true], fields: [field(10, '20 Aufsatz'), field(6, 'Extras oben halb flach zwanzig Zentimeter 60 100 top extension')] };
  const feet = [1, 2, 0].map(foot => ({ kind: 'module', row: 3, t: `fuss${foot}`, w: 80, foot, name: D.FEET[foot].name, fields: [field(10, D.FEET[foot].name), field(6, 'Extras Füße Fuß Standfüße feet', ['Standard Kunststoff black', 'Stellfüße Tellerfüße Chrom silber chrome adjustable', 'Räder Rad rollbar fahrbar mobil Rollenset castors casters wheels'][foot])] }));
  const inside = d => [...new Set(d.cols.flatMap(c => c.cells.flatMap(m => [D.TYPES[m.t].name, ALSO[m.t], m.m ? 'Glas glass' : ''])))];
  return [...plainMods, ...nooks, top, ...feet,
    ...pieces.map(it => ({ kind: 'piece', it, name: it.name, fields: [field(10, it.name), field(6, it.size, it.sku, D.kind(it.d), USE[it.cat]), field(4, ...inside(it.d)), field(2, it.text)] })),
    ...parts.map(it => ({ kind: 'part', it, name: it.name, paint: it.paint, fields: [field(10, it.name), field(6, SPARE[it.id], ...it.opts.flatMap(([, n, l]) => [n, ...l.map(q => q[1])]), ...variants(it, 'weiss').map(a => a.artNr)), field(2, typeof it.text === 'function' ? it.text(Object.fromEntries(it.opts.map(([k, , , v]) => [k, v]))) : it.text)] })),
    ...(CINE_ON ? [...tiles, ...chapters] : []).map(q => ({ ...q, fields: [field(9, q.top || ''), field(6, q.name), field(5, q.words), field(4, q.sub)] })),
    ...FAQ.flatMap(([group, l]) => l.map(([q, a, also]) => ({ kind: 'help', name: q, text: a, fields: [field(6, q), field(5, also, group), field(2, a)] }))),
  ].map((e, i) => ({ ...e, i, fields: e.fields.map(([k, l]) => [k, l.map(w => [w, stem(w)])]) }));
}
let all; export const index = () => all ||= build();

/** Endung ab: Türen, Tür und Klappen, Klappe sind dasselbe */
const stem = w => /\d/.test(w) ? w : w.replace(/^(.{3,}?)(nen|en|er|es|em|e|n|s)$/, (all, a, b) => b === 's' && a.endsWith('s') ? all : a); // weiß bleibt weiss
/** Tippfehler zwischen t und dem ähnlichsten Anfang von w: falsche, fehlende, doppelte oder vertauschte Buchstaben */
export function slips(t, w) {
  let p = [], a = Array.from({ length: w.length + 1 }, (_, j) => j);
  for (let i = 1; i <= t.length; i++) { const b = [i]; for (let j = 1; j <= w.length; j++) { b[j] = Math.min(a[j] + 1, b[j - 1] + 1, a[j - 1] + (t[i - 1] !== w[j - 1])); if (i > 1 && j > 1 && t[i - 1] === w[j - 2] && t[i - 2] === w[j - 1]) b[j] = Math.min(b[j], p[j - 2] + 1); } p = a; a = b; }
  return Math.min(...a.slice(Math.max(1, t.length - 1)), 99);
}
const NUM = /\d/;
/** Wie gut passt das getippte Wort t auf das Wort w? 0 gar nicht, 1 genau. a und b: beide ohne Endung */
function like(t, a, w, b) {
  if (t === w) return 1; if (NUM.test(t) || NUM.test(w)) return t.length > 1 && w.startsWith(t) ? .8 : 0;
  if (a === b) return .95; if (w.startsWith(t) || a.length > 3 && w.startsWith(a)) return .8; if (a.length > 3 && w.includes(a) && !w.startsWith('ge' + a)) return .55; /* „Schloss“ meint nicht „geschlossen“ */ if (b.length > 2 && t.startsWith(b) || b.length > 4 && t.includes(b)) return .4; // unser Wort steckt in einem längeren: Eckregal, Schubladenschrank
  const k = t.length > 7 ? 2 : t.length > 3 ? 1 : 0; return k && t[0] === w[0] && slips(t, w) <= k ? .3 : 0;
}
/** ä darf auch ae heißen */
const forms = t => [...new Set([t, t.replace(/([aou])e/g, '$1')])];
const hit = (l, t) => l.findIndex(ws => ws.some(w => forms(t).some(f => f === w || stem(f) === stem(w))));

/** Auswahl eines Einzelteils, wie sie im Text steht: „Leiter 160“, „Glasflächen klar“ oder gleich die Artikelnummer */
function chosen(e, ts, mat, sku) {
  const own = sku && origins.get(sku); if (own?.part === e.it) return { ...e, o: own.o, c: e.paint && /-/.test(sku) ? own.c : null }; const o = defaults(e.it);
  for (const [k, , l] of e.it.opts) for (const [v, name] of l) if (k === 'f' ? v === ['', 'satin', 'clear', 'black'][mat] : ts.some(t => like(t, stem(t), plain(name), stem(plain(name))) >= .8)) o[k] = v; return { ...e, o, c: null };
}

/** @returns null, wenn nichts Suchbares dasteht, sonst { list, color, mat, direct }: Treffer, die besten zuerst (sum: wie gut sie passen, Einzelteile mit ihrer Auswahl o, c), dazu Farbe, Material und Eckbauart aus dem Text, null ohne Angabe */
export function find(text) {
  const all = plain(text), bare = all.replace(BARE, ' '), rest = bare.replace(FIELD, ' '), direct = bare !== all ? true : rest !== bare ? false : null, ts = split(rest).filter(t => !STOP.has(t)); if (direct !== null && !ts.some(t => stem(t) === 'eck')) ts.push('ecke'); if (!ts.length) return null;
  const hues = ts.map(t => hit(HUES, t)), mats = ts.map(t => hit(GLASS, t)), dark = hues.includes(1) && mats.includes(1), color = dark ? null : hues.find(i => i >= 0) ?? null, mat = dark ? 3 : Math.max(...mats) < 0 ? null : Math.max(...mats);
  const flat = tight(text), sku = [...origins.keys()].filter(k => flat.includes(tight(k))).sort((a, b) => b.length - a.length)[0], words = ts.map(t => forms(t).map(f => [f, stem(f)]));
  const rows = index().map(e => {
    const build = e.kind === 'module' && e.foot === undefined; let sum = sku && origins.get(sku).part === e.it ? 20 : 0, n = 0, real = 0;
    for (const [k, fs] of words.entries()) {
      let s = 0; for (const [weight, ws] of e.fields) for (const [w, b] of ws) for (const [f, a] of fs) s = Math.max(s, weight * like(f, a, w, b)); if (mats[k] >= 0 && build && e.mats[+(mats[k] > 0)]) s = Math.max(s, 5); if (s) real++;
      if (hues[k] >= 0 && (build || e.kind === 'piece' || e.paint)) s = Math.max(s, 1); if (s) n++; sum += s;
    } return { e, sum, n, real };
  });
  const most = Math.max(...rows.map(q => q.n)), need = most === ts.length ? 0 : 1; // passt nichts auf alle Wörter, zählt, was auf die meisten passt. Eine Farbe allein reicht dann nicht.
  const list = rows.filter(q => q.n && q.n === most && q.real >= need).sort((a, b) => b.sum - a.sum || a.e.i - b.e.i).map(({ e, sum }) => ({ ...(e.kind === 'part' ? chosen(e, ts, mat, sku) : e), sum }));
  return { list, color, mat, direct };
}
