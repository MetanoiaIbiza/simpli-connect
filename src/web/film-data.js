// Filme und Anleitung: was es gibt, wo ein Abschnitt beginnt und welcher an welche Stelle der Seite passt. Das Fenster dazu ist filme.js.
import * as D from './design.js'; import { T } from './i18n.js';

/** In der einzelnen Datei zum Mitnehmen liegen keine Filme, dort ist alles hier aus. CINE setzt tools/build.mjs. */
export const CINE_ON = typeof CINE === 'undefined' || CINE;
/** 222 Sekunden sind 3:42 */
export const clock = s => { const n = Math.round(s); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

// ---------- Filme: Länge in Sekunden, wide = Breite durch Höhe, sound = hat Ton, words = deutsche Worte im Bild ----------
const film = (id, secs, q) => [id, { id, secs, src: `filme/${id}.mp4`, poster: `filme/${id}.webp`, wide: 16 / 9, words: true, ...q }];
/** Leiterhöhen, für die es einen Gestell-Film gibt. 240 steht für alles über 200 cm: Dort kommt ein Aufbaumodul dazu. */
export const HIGH = [40, 60, 80, 100, 120, 160, 200, 240];
const LONG = { 2: [98, 100.5, 100.5, 101, 101, 101.5, 102, 118.5], 3: [163, 168.5, 168.5, 172.5, 172.5, 175.5, 179, 203.5] };
export const films = Object.fromEntries([
  film('aufbau', 222.38, { sound: true, note: T('Die Person im Film ist mit KI erzeugt.') }),
  film('werbefilm', 20.01, { wide: 9 / 16, sound: true, note: T('Frau und Hand im Film sind mit KI erzeugt.') }),
  film('farben', 50.43, { wide: 4 / 3, words: false }),
  ['logo', { id: 'logo', secs: 18.2, src: 'intro/intro-quer.mp4', poster: 'intro/intro-quer-wort.webp', wide: 16 / 9, words: false, sound: true, tall: { src: 'intro/intro-hoch.mp4', poster: 'intro/intro-hoch-wort.webp', wide: 9 / 16 } }], // hochkant auf dem Handy
  ...[2, 3].flatMap(n => HIGH.map((h, i) => film(`gestell-${n}-${h}`, LONG[n][i]))),
  film('funktionswand', 72), film('funktionswand-doppelt', 82), film('klappe-oben', 137), film('klappe-unten', 99),
]);

// ---------- Listen: Eine Zeile ist ein Abschnitt aus einem Film (von a bis b) oder führt mit go zu einer anderen Liste oder ins Heft ----------
const clip = (key, f, name, q) => ({ key, film: films[f], name, a: 0, b: films[f].secs, pic: films[f].poster, ...q });
/** Kapitel im Film mit dem ganzen Aufbau: Beginn der Titelkarte, Seite im Heft, Name, Hinweis */
const CARDS = [
  ['feet', 2.67, 10, T('Füße und Kappen')], ['long', 16.29, 11, T('Stangen 80 ansetzen')], ['tight', 32.17, 12, T('Ausrichten und festziehen')], ['second', 47.71, 13, T('Zweite Leiter vorbereiten')], ['screws', 64.17, 14, T('Weiterbauschrauben eindrehen')],
  ['short', 77.33, 15, T('Stangen 40 ansetzen')], ['third', 92.04, 16, T('Dritte Leiter')], ['check', 108.17, 17, T('Alles prüfen')], ['plates', 126.5, 18, T('Flächen einlegen')], ['rivets', 142.38, 19, T('Spreiznieten'), T('zwei je Fläche 80')],
  ['sides', 153, 20, T('Seitenflächen')], ['rails', 165.67, 22, T('Schienen'), T('für Schubladen')], ['hinges', 182.92, 24, T('Scharniere'), T('für Türen')], ['walls', 202.25, 26, T('Funktionswände'), T('links und rechts')],
];
export const STEPS = { id: 'steps', name: T('Aufbau in 14 Schritten'), sub: T('Ein Regal mit einem 80er und einem 40er Feld'),
  rows: CARDS.map(([key, at, page, name, hint], i) => clip(key, 'aufbau', name, { a: i ? at + .35 : 0, b: CARDS[i + 1]?.[1] ?? films.aufbau.secs, pic: `filme/aufbau-${i + 1}.webp`, hint, page, nr: i + 1 })) };
const chapter = (key, hint) => { const q = STEPS.rows.find(r => r.key === key); return { ...q, nr: undefined, hint: hint ?? q.hint }; }; // außerhalb des ganzen Films ohne Nummer: Dort zählt die Reihenfolge der Liste
/** Gestell mit n Leitern in Höhe h */
export const frame = (n, h) => clip('frame', `gestell-${n}-${h}`, T('Gestell aufbauen'), { hint: T`${n} Leitern, ${h} cm hoch`, n, h });
/** Der Film zur höchsten Leiter eines Möbels */
export const near = top => HIGH.find(h => h >= top) || HIGH.at(-1);

/** Das Heft zum Aufbau: 28 Seiten im Format A4 */
export const BOOK = { id: 'book', name: T('Aufbauanleitung'), pages: 28, wide: 1240 / 1754, page: n => `heft/${n}.webp`, pic: 'heft/deckblatt.webp', pdf: 'heft/simpli-aufbauanleitung-regal-80-40.pdf',
  toc: [[2, T('Bevor du anfängst')], [3, T('14 Schritte auf einen Blick')], [4, T('So gehört alles zusammen')], [6, T('Große Teile')], [7, T('Kleine Teile')], [8, T('Welche Schraube wohin?')], [9, T('Auspacken')],
    ...STEPS.rows.flatMap(r => [...(r.page === 22 ? [[21, T('Welches Loch wofür?')]] : []), [r.page, r.name, r.nr]]), [27, T('Weiterbauen')], [28, T('Fertig')]] };
/** Welcher Schritt steht auf dieser Seite? */
export const stepOn = page => STEPS.rows.findLast(r => r.page <= page && page <= r.page + (r.page === 22 || r.page === 24)) || null; // Schritt 12 und 13 haben zwei Seiten

const toSteps = { key: 'steps', go: 'steps', name: STEPS.name, pic: 'filme/aufbau.webp', hint: T('Ein Regal von Anfang bis Ende'), secs: films.aufbau.secs }, toBook = { key: 'book', go: 'book', name: BOOK.name, pic: 'heft/offen.webp', hint: T`${BOOK.pages} Seiten zum Blättern` };
const wall = clip('wall', 'funktionswand', T('Funktionswand'), { hint: T('an der äußeren Leiter') }), pair = clip('pair', 'funktionswand-doppelt', T('Zwei Funktionswände'), { hint: T('an der mittleren Leiter') });
const up = clip('up', 'klappe-oben', T('Klappe nach oben'), { hint: T('mit Gasdruckdämpfern') }), down = clip('down', 'klappe-unten', T('Klappe nach unten'), { hint: T('Beschläge und Front') });
export const BUILD = { id: 'build', name: T('Aufbau'), rows: [toSteps, frame(2, 80), wall, pair, up, down, toBook] };
export const WATCH = { id: 'watch', name: T('Filme'), wide: 4 / 3, rows: [
  clip('spot', 'werbefilm', T('Erst hinstellen. Dann kaufen.'), { pic: 'filme/werbefilm-breit.webp', hint: T('So siehst du dein Möbel zu Hause'), act: 'room' }), clip('colors', 'farben', T('Vom Fach zum Eckregal'), { hint: T('Ein System in allen Farben'), act: 'build' }), clip('logo', 'logo', T('Logo-Film'), { hint: T('Der Vorspann zum Ansehen') })] };
STEPS.rows.push(toBook);
export const reels = { steps: STEPS, build: BUILD, watch: WATCH };

/** Der Aufbau genau dieses Möbels, in der Reihenfolge der Montage: Gestell, Flächen, Beschläge an die Funktionswände, dann die Wände selbst und zuletzt die Klappen */
export function guide(d, name) {
  if (D.empty(d)) return BUILD;
  const cells = d.cols.flatMap(c => c.cells.map(q => ({ ...q, w: c.w }))), has = (...t) => cells.some(q => t.includes(q.t)), top = Math.max(...d.cols.map(D.tall)), some = (f, r) => f ? [r] : [];
  const beside = d.cols.some((c, i) => i && c.cells.some((q, r) => D.hasFront(q.t) && d.cols[i - 1].cells[r] && D.hasFront(d.cols[i - 1].cells[r].t)));
  const missing = [...some(D.bent(d), T('Ecken')), ...some(cells.some(q => q.m), T('Glasflächen')), ...some(d.foot === 1, T('Chromfüße')), ...some(d.foot === 2, T('Rollen'))];
  return { id: 'guide', name: T('So baust du es auf'), sub: name, note: missing.length ? T`Das zeigen die Filme noch nicht: ${missing.join(', ')}.` : '', rows: [
    frame(d.cols.length > 1 ? 3 : 2, near(top)), ...some(cells.some(q => q.w === 40), chapter('short', T('für Felder mit 40 cm Breite'))),
    chapter('plates'), ...some(cells.some(q => q.w === 80 && !q.m), chapter('rivets')), ...some(cells.some(q => ![1, 2, D.LOW].includes(q.t)), chapter('sides')),
    ...some(has(7, 8), chapter('rails')), ...some(has(9, 10, 11, 12, 13), chapter('hinges')),
    ...some(cells.some(q => D.hasFront(q.t)), wall), ...some(beside, pair), ...some(has(5), down), ...some(has(6), up),
    ...some(d.cols.length > 2 || top > 200, { key: 'more', go: 'book', page: 27, name: T('Weiterbauen'), pic: 'heft/27.webp', hint: T('nach oben und zur Seite') }), toSteps, toBook] };
}
/** Welcher Abschnitt zeigt, wie dieses Einzelteil an seinen Platz kommt? Für Chromfüße, Rollen, Glas und Eckverbinder gibt es noch keinen. */
const SHOWN = { kappe: 'feet', leiter: 'frame', stangen: 'frame', aufsatz: 'frame', flaeche: 'plates', duebel: 'rivets', korpus: 'rails', sfront: 'rails', tuer: 'hinges', wand: 'wall', klapp: 'down', daempfer: 'up' };
export function howTo(id, o = {}) {
  const key = id === 'stangen' && o.w === 40 ? 'short' : SHOWN[id], reel = key && [STEPS, BUILD].find(r => r.rows.some(q => q.key === key)); if (!reel) return null;
  const i = reel.rows.findIndex(q => q.key === key), h = id === 'aufsatz' ? 240 : o.h; return { reel: reel.id, i, h, row: key === 'frame' ? frame(2, h || 80) : reel.rows[i] };
}

// ---------- Im Shop: Kacheln der Abteilung „Filme“. open sagt dem Fenster, was es zeigen soll. ----------
const SPAN = { W: [2, 1], H: [1, 2], S: [1, 1] }, MADE = 'Aufbau aufbauen Zusammenbau zusammenbauen Montage montieren Aufbaufilm Film Video assembly assemble fitting build'; // zum Suchen: top Worte, bei denen der Film vor den Waren steht, words worum es darin noch geht
export const tiles = [
  ['spot', 'H', 'see', T('Erst hinstellen. Dann kaufen.'), T('So siehst du dein Möbel zu Hause'), 'filme/werbefilm.webp', { reel: 'watch', i: 0 }, films.werbefilm.secs, 'Film Video Werbefilm Werbung advertising', 'Raum Kamera Zimmer Zuhause room camera home'],
  ['book', 'H', 'build', BOOK.name, T('Jeder Schritt gezeichnet'), BOOK.pic, { page: 1 }, 0, 'Anleitung Aufbauanleitung Heft Broschüre PDF Aufbau Zusammenbau Montage assembly instructions manual booklet leaflet', 'Seiten Plan pages'],
  ['steps', 'W', 'build', STEPS.name, T('Ein Regal von Anfang bis Ende'), 'filme/aufbau.webp', { reel: 'steps', i: 0 }, films.aufbau.secs, `${MADE} Anleitung instructions`, 'Schritte steps'],
  ['colors', 'W', 'see', T('Vom Fach zum Eckregal'), T('Ein System in allen Farben'), 'filme/farben-breit.webp', { reel: 'watch', i: 1 }, films.farben.secs, 'Film Video Produktfilm product', 'Farben System Ecke colours colors corner'],
  ['frame', 'W', 'build', T('Gestell aufbauen'), T('8 Höhen, 2 oder 3 Leitern'), 'filme/gestell-3-160.webp', { reel: 'build', i: 1, n: 3, h: 160 }, films['gestell-3-160'].secs, MADE, 'Leiter Stangen Rahmen ladder rods frame'],
  ['wall', 'S', 'build', wall.name, wall.hint, wall.pic, { reel: 'build', i: 2 }, wall.b, MADE, 'Seitenwand side panel'],
  ['pair', 'S', 'build', pair.name, pair.hint, pair.pic, { reel: 'build', i: 3 }, pair.b, MADE, 'Seitenwand side panel'],
  ['up', 'S', 'build', up.name, up.hint, up.pic, { reel: 'build', i: 4 }, up.b, MADE, 'Klapptür Dämpfer Gasfeder flap damper gas spring'],
  ['down', 'S', 'build', down.name, down.hint, down.pic, { reel: 'build', i: 5 }, down.b, MADE, 'Klapptür Beschlag flap fittings'],
  ['logo', 'W', 'see', T('Logo-Film'), T('Der Vorspann zum Ansehen'), films.logo.poster, { reel: 'watch', i: 2 }, films.logo.secs, 'Film Video Intro Vorspann opening', 'Logo'],
].map(([id, k, cat, name, sub, pic, open, secs, top, words]) => ({ kind: 'film', id, name, sub, cat, span: SPAN[k], pic, open, secs, top, words, long: secs ? clock(secs) : T`${BOOK.pages} Seiten` }));
/** Für die Suche dazu: jedes Kapitel des Aufbaufilms */
export const chapters = STEPS.rows.filter(r => r.nr).map((r, i) => ({ kind: 'film', id: r.key, name: r.name, sub: T`Schritt ${r.nr} im Aufbaufilm`, pic: r.pic, open: { reel: 'steps', i }, secs: r.b - r.a, long: clock(r.b - r.a), words: `${MADE} ${r.hint || ''}` }));

/** Bilder eines Möbels aus dem Shop in jeder Farbe, in der Reihenfolge von D.COLORS */
export const SHOT = { code: 'A530530A530530', pics: ['weiss', 'schwarzgrau', 'blau', 'gelb', 'gruen', 'orange', 'rot'].map(n => `farben/${n}.webp`) };
