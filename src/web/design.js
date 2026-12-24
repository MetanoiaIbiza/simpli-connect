// Entwurf: Datenmodell, Regeln, Preis. Die Preisrechnung ist unverändert euer Original (src/domain).
import { calculateReferenceBom, calculateCornerBom } from '../domain/reference-bom.mjs';
import { CM, cuts, runs, box, hull, hanging } from './chain.js'; import { T } from './i18n.js';

/** Farbwerte aus den Original-Dateien des Herstellers (Materialfarben der Teile), dieselben wie im Logo-Film */
export const COLORS = [
  { key: 'weiss', name: T('Weiß'), hex: '#f0ede2' }, { key: 'grau', name: T('Schwarzgrau'), hex: '#3e3e3c' }, { key: 'blau', name: T('Blau'), hex: '#00baf6' },
  { key: 'gelb', name: T('Gelb'), hex: '#f5df00' }, { key: 'gruen', name: T('Grün'), hex: '#009e23' }, { key: 'orange', name: T('Orange'), hex: '#f86b00' }, { key: 'rot', name: T('Rot'), hex: '#eb2b18' },
];
export const MATERIALS = [
  { name: T('Metall'), material: 'metal' }, { name: T('Satiniert'), material: 'glass', glassFinish: 'satin' },
  { name: T('Klarglas'), material: 'glass', glassFinish: 'clear' }, { name: T('Schwarzglas'), material: 'glass', glassFinish: 'black' },
];
// Index = CellType im C++-Kern
export const TYPES = [null,
  { key: 'offenes-fach', name: T('Rahmen'), many: T('Rahmen') }, { key: 'ohne-seitenwaende', name: T('Ohne Seiten'), many: T('Fächer') }, { key: 'ohne-rueckwand', name: T('Ohne Rückwand'), many: T('Fächer') },
  { key: 'mit-rueckwand', name: T('Offenes Fach'), many: T('Fächer') }, { key: 'mit-klapptuer', name: T('Klappe'), many: T('Klappen') }, { key: 'mit-klapptuer-oben', name: T('Klappe oben'), many: T('Klappen') },
  { key: 'mit-doppelschublade', name: T('Doppelschublade'), many: T('Schubladen') }, { key: 'mit-einzelschublade', name: T('Schublade'), many: T('Schubladen') },
  { key: 'mit-tueren', name: T('Türen'), many: T('Türen') }, { key: 'mit-tuere-links', name: T('Tür links'), many: T('Türen') }, { key: 'mit-tuere-rechts', name: T('Tür rechts'), many: T('Türen') },
  { key: 'abschliessbare-tueren', name: T('Abschließbar'), many: T('Türen') }, { key: 'abschliessbar-rechts', name: T('Abschließbar'), many: T('Türen') },
  { key: 'offenes-fach', name: T('Aufsatz 20 cm') }];
/** Der 20er-Aufsatz sitzt als letztes Fach oben auf seiner Spalte, ist offen und nur 20 cm hoch */
export const LOW = 14;
/** Füße: Die schwarzen gehören zu jeder Leiter. Die beiden anderen ersetzen sie am ganzen Möbel und kommen in Vierersets (src/domain). */
export const FEET = [{ name: T('Schwarze Füße'), key: 'black-plastic' }, { name: T('Chromfüße'), key: 'chrome-adjustable' }, { name: T('Rollen'), key: 'casters' }];
export const hasFront = t => t >= 5 && t !== LOW;
const LIST = { metal: { 80: [4, 6, 5, 7, 9, 8, 12, 3, 2, 1], 40: [4, 10, 11, 13, 2, 1] }, glass: { 80: [4, 2, 3, 1], 40: [4, 2, 1] } }; // ohne-rueckwand gibt es nur in 80
const rings = new Map(), one = (t, m, w) => ({ w, cells: [{ t, c: 3, m }] });
/** Reihenfolge im Karussell nach Preis: Das günstigste Modul steht beim Start in der Mitte, die nächsten abwechselnd rechts und links davon. Zu sehen sind am Anfang also die fünf günstigsten. */
function ring(key, list, cols) {
  if (!rings.has(key)) { const o = [], n = list.length; list.map(q => [cost({ cols: cols(q) }).sum, q]).sort((a, b) => a[0] - b[0]).forEach(([, q], i) => { o[i % 2 ? (i + 1) / 2 : (n - i / 2) % n] = q; }); rings.set(key, o); }
  return rings.get(key);
}
export const carouselTypes = (w, m) => ring(`${w} ${m}`, LIST[m ? 'glass' : 'metal'][w], t => [one(t, m, w)]);
/** Eckstücke: Eckfeld plus Flügel. Der Name sagt, was der Flügel kann. */
const NOOKS = { metal: [[4, 80, T('Offene Ecke')], [9, 80, T('Ecke mit Türen')], [5, 80, T('Ecke mit Klappe')], [7, 80, T('Ecke, Doppelschublade')], [8, 80, T('Ecke mit Schublade')], [6, 80, T('Ecke, Klappe oben')], [12, 80, T('Ecke, abschließbar')], [4, 40, T('Kleine Ecke')], [11, 40, T('Kleine Ecke mit Tür')]], // Türanschlag vorn, damit sie nicht vor der anderen Front aufgeht
  glass: [[4, 80, T('Offene Ecke')], [3, 80, T('Ecke ohne Rückwand')], [2, 80, T('Ecke ohne Seiten')], [4, 40, T('Kleine Ecke')]] };
export const nookTypes = m => ring(`k ${m}`, NOOKS[m ? 'glass' : 'metal'], ([t, w]) => [one(4, 0, 80), { ...one(4, 0, 40), k: true }, one(t, m, w)]);
/** Spiegelbild: Tür links wird Tür rechts */
export const flip = t => t === 10 ? 11 : t === 11 ? 10 : t;
export const MAX_COLS = 24, MAX_ROWS = 10;
export const lifted = c => c.cells.at(-1)?.t === LOW;
/** Module einer Spalte, ihr Aufsatz zählt nicht mit */
export const own = c => c.cells.length - lifted(c);
/** Höhe einer Spalte in cm, mit Aufsatz */
export const tall = c => own(c) * 40 + (lifted(c) ? 20 : 0);
export const count = d => d.cols.reduce((n, c) => n + own(c), 0);
/** Module übereinander in der höchsten Spalte */
export const height = d => Math.max(0, ...d.cols.map(own));
/** Geht das Möbel um eine Ecke? Den Verlauf rechnet chain.js. */
export const bent = d => d.cols.some(c => c.k || c.j !== undefined);
/** Außenmaße in cm: Breite, Höhe, bei Eckmöbeln dazu die Tiefe des ganzen Möbels */
export function size(d) { const [x0, x1, z0, z1] = hull(runs(d, 0, CM), CM); return { w: x1 - x0, side: bent(d) ? z1 - z0 : 0, h: Math.max(0, ...d.cols.map(tall)), d: 40 }; }
/** Leitern gibt es ganz in 40, 80, 120, 160 und 200 cm, darüber geht es mit 40er-Aufbaumodulen weiter. Dazu kommen die Sonderleitern 60 und 100 cm.
 *  Ein 20er-Aufsatz passt deshalb nur auf eine Spalte mit 40 oder 80 cm, 140, 180 oder 220 cm gibt es nicht.
 *  Eine Sonderleiter verbindet sich nur mit gleich großen oder kleineren Nachbarn, nie mit einem größeren: Links und rechts daneben darf nichts höher sein,
 *  sonst stünde dort eine Leiter ohne Sprosse auf 60 oder 100 cm. Das Eckfeld selbst trägt keinen Aufsatz, ebenso eine Spalte, die ohne eigene Leiter an der Ecke hängt. */
export const fitsLow = (d, c) => { const q = d.cols[c], n = own(q); return !q.k && (n === 1 || n === 2) && !cuts(d).some(k => hanging(k) === c) && [-1, 1].every(k => !d.cols[c + k] || tall(d.cols[c + k]) <= n * 40 + 20); };
/** Spalten, auf die noch ein Aufsatz passt */
export const lowSpots = d => d.cols.flatMap((c, i) => !lifted(c) && fitsLow(d, i) ? [i] : []);
/** Setzt ein Modul oben auf eine Spalte. Ihr Aufsatz rückt mit nach oben. Rückgabe: die Ebene des Moduls */
export function stack(c, m) { const cap = lifted(c) ? [c.cells.pop()] : [], r = c.cells.push(m) - 1; c.cells.push(...cap); return r; }
/** Nimmt nach einem Umbau die Aufsätze weg, die nicht mehr passen, die niedrigsten zuerst. Rückgabe: ihre Spalten */
export function tidy(d) {
  for (const gone = []; ;) { const bad = d.cols.map((c, i) => i).filter(i => lifted(d.cols[i]) && !fitsLow(d, i)); if (!bad.length) return gone; const i = bad.sort((a, b) => tall(d.cols[a]) - tall(d.cols[b]))[0]; d.cols[i].cells.pop(); gone.push(i); }
}
/** Was es in der anderen Breite nicht gibt, wird dort zum nächsten Verwandten: aus Klappen und Schubladen eine Tür, aus einer Tür ein Türenpaar */
const KIN = { 40: { 3: 4, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 12: 13 }, 80: { 10: 9, 11: 9, 13: 12 } };
/** Schaltet eine Spalte auf die andere Breite um. Rückgabe: [vorher, nachher] für jedes Modul, das dabei ein anderes wurde */
export function widen(d, c) {
  const q = d.cols[c], k = cuts(d).findLast(k => !k.left && k.b <= c), to = q.w === 80 ? 40 : 80, made = []; if (q.k) throw new TypeError('Das Eckfeld bleibt 40 cm breit'); q.w = to;
  q.cells.forEach(m => { let t = KIN[to][m.t]; if (!t) return; if (t === 10 && k && !k.out) t = flip(t); made.push([m.t, t]); m.t = t; }); return made; // im rechten Flügel sitzt der Anschlag vorn
}
/** Vor jeder Front bleiben 40 cm frei, damit sie noch aufgeht: Zwei Reihen, die nicht an derselben Ecke hängen, kommen sich davor nicht in die Quere. Zwischen zwei Flügeln sind es also 80 cm. */
export function roomy(d) {
  const zone = r => { const b = box(r, CM); b[[3, 0, 2, 1][r.t]] += [40, -40, -40, 40][r.t]; return b; }, Z = runs(d, 0, CM).map(zone);
  return Z.every((a, i) => Z.every((b, j) => j < i + 2 || Math.min(a[1], b[1]) - Math.max(a[0], b[0]) <= 0 || Math.min(a[3], b[3]) - Math.max(a[2], b[2]) <= 0));
}
/** Kann das tragende Modul eines direkten Eckanschlusses ihn nach einem Umbau nicht mehr halten, trägt ihn das andere, wenn es das darf */
export function mend(d) { for (const q of d.cols) if (q.j !== undefined && !valid(d)) { q.j ^= 2; if (!valid(d)) q.j ^= 2; } }
export const clone = d => JSON.parse(JSON.stringify(d));
/** Leere Bühne: Das Hologramm zeigt den Platz für das erste Modul */
export const EMPTY = () => ({ cols: [] });
export const empty = d => !d.cols.length;
export const START = () => ({ cols: [0, 1].map(() => ({ w: 80, cells: [0, 1].map(() => ({ t: 5, c: 3, m: 0 })) })) });
/** Grundform eines Eckmöbels, kurz genug für die Zeile neben dem Preis */
export function shape(d) { const k = cuts(d); return k.length > 2 ? T`${k.length} Ecken` : k.length < 2 ? T('Ecke') : k[0].out === k[1].out ? 'U' : 'Z'; }
export function kind(d) {
  const k = cuts(d), up = height(d) > 2, form = shape(d), { w, h } = size(d), n = count(d); if (k.length > 2) return up ? T`Regal mit ${form}` : T`Sideboard mit ${form}`;
  if (k.length > 1) return up ? T`${form}-Regal` : T`${form}-Sideboard`; if (k.length) return up ? T('Eckregal') : T('Eck-Sideboard');
  return !n ? T('Noch leer') : n === 1 ? T('Würfel') : h <= 40 ? T('Lowboard') : h > w ? T('Regal') : h <= 100 ? T('Sideboard') : T('Highboard');
}
export function names(d) { const s = new Set(d.cols.flatMap(c => c.cells.filter(m => m.t !== LOW).map(m => TYPES[m.t].many))); return s.size === 1 ? [...s][0] : T('Module'); }

const look = m => ({ color: COLORS[m.c].key, material: MATERIALS[m.m].material, ...(m.m ? { glassFinish: MATERIALS[m.m].glassFinish } : {}) });
export function toConfig(d) {
  const rows = height(d), cell = (row, col, m) => m && m.t !== LOW ? { row, col, type: TYPES[m.t].key, ...look(m) } : { row, col, type: 'empty', color: 'weiss' };
  return { columns: d.cols.length, rows, columnWidths: d.cols.map(c => c.w === 80 ? 75 : 38), rowHeights: Array(rows).fill(38), material: 'metal', footType: FEET[d.foot || 0].key,
    ...(d.cols.some(lifted) ? { top20: d.cols.map(c => lifted(c) ? look(c.cells.at(-1)) : null) } : {}),
    grid: Array.from({ length: rows }, (_, r) => d.cols.map((c, i) => cell(r, i, c.cells[r]))) };
}
/** Eckmöbel nach euren Originalregeln: Reihen von links nach rechts, dazwischen je ein Eckanschluss. Das Eckfeld gehört zu der Reihe, die näher an der Grundreihe liegt, die andere hängt mit Eckverbindern daran. */
export function toCorner(d) {
  const q = d.cols, C = cuts(d), at = [0, ...C.map(k => k.b), q.length], arm = l => l.filter(c => !c.k).map(c => ({ width: c.w === 80 ? 75 : 38, cells: c.cells.filter(m => m.t !== LOW).map(m => ({ type: TYPES[m.t].key, ...look(m) })), ...(lifted(c) ? { top20: look(c.cells.at(-1)) } : {}) }));
  return { layout: 'corner', version: 2, material: 'metal', footType: 'black-plastic',
    runs: at.slice(1).map((b, i) => ({ columns: arm(q.slice(at[i], b)) })),
    joints: C.map(k => ({ direction: k.out ? 'left' : 'right', ...(k.field < 0 ? { variant: 'through-hole', hostArm: k.far === k.left ? 'a' : 'b' } : { variant: 'corner40', fieldArm: k.left ? 'b' : 'a', cornerHeight: q[k.field].cells.length, cornerColors: q[k.field].cells.map(m => COLORS[m.c].key) }) })) };
}
export const bom = d => { if (empty(d)) return { items: [], totalPrice: 0 }; if (d.cols.some((c, i) => lifted(c) && !fitsLow(d, i))) throw new TypeError('Hier passt kein 20er-Aufsatz'); if (d.foot && bent(d)) throw new TypeError('An der Ecke gibt es nur schwarze Füße'); return bent(d) ? calculateCornerBom(toCorner(d)) : calculateReferenceBom(toConfig(d)); };
/** Preis aus der Stückliste. open: Ein direkter Eckanschluss braucht gebohrte Stangen und einzelne Verbinder, die gibt es nur auf Anfrage. sum ist dann der Preis der bekannten Teile. */
export const cost = d => { const b = bom(d), open = b.totalPrice === null; return { sum: open ? b.knownSubtotal : b.totalPrice, open }; };
/** Was es dafür nur auf Anfrage gibt: [Name, Stückzahl] */
export const asked = d => [...(bom(d).manufacturingRequirements || []).reduce((m, q) => m.set(q.name, (m.get(q.name) || 0) + q.quantity), new Map())];
/** Was die Füße an diesem Möbel kosten */
export const footPrice = (d, foot) => Math.round((cost({ ...d, foot }).sum - cost(d).sum) * 100) / 100;
export const valid = d => { try { bom(d); return true; } catch { return false; } };

/** Was an der Stelle r, c stehen kann, das Günstigste zuerst: [Art, Preisunterschied am ganzen Möbel]. Das jetzige Modul ist dabei. Farbe, Material und Breite bleiben. Das Eckfeld und der 20er-Aufsatz sind immer offen, da gibt es nichts zu tauschen. */
export function swaps(d, r, c) {
  const q = d.cols[c], m = q.cells[r]; if (q.k || m.t === LOW) return []; const now = cost(d).sum;
  return carouselTypes(q.w, m.m).flatMap(t => { const n = clone(d); n.cols[c].cells[r].t = t; mend(n); return valid(n) && roomy(n) ? [[t, Math.round((cost(n).sum - now) * 100) / 100]] : []; }).sort((a, b) => a[1] - b[1]);
}

/** Kurzcode aus Buchstaben und Ziffern, passt in jeden Link. A und B sind Spalten, C, D, G und H Eckfelder, K mit Ziffer steht vor einer Spalte mit direktem Eckanschluss. */
const NOOK = { C: true, D: 'l', G: 'R', H: 'L' };
export const encode = d => d.cols.map(c => (c.j === undefined ? '' : 'K' + c.j) + (c.k ? Object.keys(NOOK).find(n => NOOK[n] === c.k) : c.w === 80 ? 'A' : 'B') + c.cells.map(m => m.t.toString(16) + m.c + m.m).join('')).join('') + (d.foot && !empty(d) ? 'F' + d.foot : '');
export function decode(s) {
  try {
    s = String(s).trim().replace(/^.*#/, '').replace(/^m-/, '');
    const cols = [];
    if (!/^((K[0-7])?[ABCDGH]([1-9a-d][0-6][0-3])+(e[0-6][0-3])?)+X?(F[12])?$/.test(s)) return null; // e: 20er-Aufsatz, F: andere Füße
    const foot = +(/F(.)$/.exec(s)?.[1] || 0); s = s.replace(/F.$/, '');
    for (const [, j, w, body] of s.matchAll(/(?:K(.))?([ABCDGH])([0-9a-e]+)/g)) cols.push({ w: w === 'A' ? 80 : 40, ...(NOOK[w] ? { k: NOOK[w] } : {}), ...(j ? { j: +j } : {}), cells: body.match(/.{3}/g).map(q => ({ t: parseInt(q[0], 16), c: +q[1], m: +q[2] })) });
    const d = { cols }, n = height(d); if (s.endsWith('X')) cols.forEach(c => { if (own(c) === n && !lifted(c)) c.cells.push({ ...c.cells.at(-1), t: LOW }); }); tidy(d); // X stand früher für den Aufsatz über alle höchsten Spalten. Was nicht passt, öffnet ohne.
    if (cols.length > MAX_COLS || n > MAX_ROWS) return null;
    if (cuts(d).some((k, i, l) => k.left && l[i - 1]?.left === false) || cols.some(c => c.k && (c.j !== undefined || c.cells.some(m => m.t !== 4 || m.m)))) return null; // erst alle linken Ecken, dann alle rechten
    if (foot && !bent(d)) d.foot = foot; bom(d); return d;
  } catch { return null; }
}
