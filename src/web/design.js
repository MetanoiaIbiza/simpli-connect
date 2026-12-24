// Entwurf: Datenmodell, Regeln, Preis. Die Preisrechnung ist unverändert euer Original (src/domain).
import { calculateReferenceBom, calculateCornerBom } from '../domain/reference-bom.mjs';

/** Farbwerte aus den Original-Dateien des Herstellers (Materialfarben der Teile), dieselben wie im Logo-Film */
export const COLORS = [
  { key: 'weiss', name: 'Weiß', hex: '#f0ede2' }, { key: 'grau', name: 'Schwarzgrau', hex: '#3e3e3c' }, { key: 'blau', name: 'Blau', hex: '#00baf6' },
  { key: 'gelb', name: 'Gelb', hex: '#f5df00' }, { key: 'gruen', name: 'Grün', hex: '#009e23' }, { key: 'orange', name: 'Orange', hex: '#f86b00' }, { key: 'rot', name: 'Rot', hex: '#eb2b18' },
];
export const MATERIALS = [
  { name: 'Metall', material: 'metal' }, { name: 'Satiniert', material: 'glass', glassFinish: 'satin' },
  { name: 'Klarglas', material: 'glass', glassFinish: 'clear' }, { name: 'Schwarzglas', material: 'glass', glassFinish: 'black' },
];
// Index = CellType im C++-Kern
export const TYPES = [null,
  { key: 'offenes-fach', name: 'Rahmen', many: 'Rahmen' }, { key: 'ohne-seitenwaende', name: 'Ohne Seiten', many: 'Fächer' }, { key: 'ohne-rueckwand', name: 'Ohne Rückwand', many: 'Fächer' },
  { key: 'mit-rueckwand', name: 'Offenes Fach', many: 'Fächer' }, { key: 'mit-klapptuer', name: 'Klappe', many: 'Klappen' }, { key: 'mit-klapptuer-oben', name: 'Klappe oben', many: 'Klappen' },
  { key: 'mit-doppelschublade', name: 'Doppelschublade', many: 'Schubladen' }, { key: 'mit-einzelschublade', name: 'Schublade', many: 'Schubladen' },
  { key: 'mit-tueren', name: 'Türen', many: 'Türen' }, { key: 'mit-tuere-links', name: 'Tür links', many: 'Türen' }, { key: 'mit-tuere-rechts', name: 'Tür rechts', many: 'Türen' },
  { key: 'abschliessbare-tueren', name: 'Abschließbar', many: 'Türen' }, { key: 'abschliessbar-rechts', name: 'Abschließbar', many: 'Türen' }];
export const hasFront = t => t >= 5;
const LIST = { metal: { 80: [4, 6, 5, 7, 9, 8, 12, 3, 2, 1], 40: [4, 10, 11, 13, 2, 1] }, glass: { 80: [4, 2, 3, 1], 40: [4, 2] } }; // ohne-rueckwand gibt es nur in 80
const rings = new Map(), one = (t, m, w) => ({ w, cells: [{ t, c: 3, m }] });
/** Reihenfolge im Karussell nach Preis: Das günstigste Modul steht beim Start in der Mitte, die nächsten abwechselnd rechts und links davon. Zu sehen sind am Anfang also die fünf günstigsten. */
function ring(key, list, cols) {
  if (!rings.has(key)) { const o = [], n = list.length; list.map(q => [bom({ cols: cols(q), ext: false }).totalPrice, q]).sort((a, b) => a[0] - b[0]).forEach(([, q], i) => { o[i % 2 ? (i + 1) / 2 : (n - i / 2) % n] = q; }); rings.set(key, o); }
  return rings.get(key);
}
export const carouselTypes = (w, m) => ring(`${w} ${m}`, LIST[m ? 'glass' : 'metal'][w], t => [one(t, m, w)]);
/** Eckstücke: Eckfeld plus Flügel. Der Name sagt, was der Flügel kann. */
const NOOKS = { metal: [[4, 80, 'Offene Ecke'], [9, 80, 'Ecke mit Türen'], [5, 80, 'Ecke mit Klappe'], [7, 80, 'Ecke, Doppelschublade'], [8, 80, 'Ecke mit Schublade'], [6, 80, 'Ecke, Klappe oben'], [12, 80, 'Ecke, abschließbar'], [4, 40, 'Kleine Ecke'], [11, 40, 'Kleine Ecke mit Tür']], // Türanschlag vorn, damit sie nicht vor der anderen Front aufgeht
  glass: [[4, 80, 'Offene Ecke'], [3, 80, 'Ecke ohne Rückwand'], [2, 80, 'Ecke ohne Seiten'], [4, 40, 'Kleine Ecke']] };
export const nookTypes = m => ring(`k ${m}`, NOOKS[m ? 'glass' : 'metal'], ([t, w]) => [one(4, 0, 80), { ...one(4, 0, 40), k: true }, one(t, m, w)]);
/** Spiegelbild: Tür links wird Tür rechts */
export const flip = t => t === 10 ? 11 : t === 11 ? 10 : t;
export const MAX_COLS = 12, MAX_ROWS = 10;
export const count = d => d.cols.reduce((n, c) => n + c.cells.length, 0) ;
export const height = d => Math.max(0, ...d.cols.map(c => c.cells.length));
/** Eckfelder [links, rechts], -1 heißt keins. Die Spalten stehen von links nach rechts abgewickelt: linker Flügel (vorn beginnend), Eckfeld, Reihe, Eckfeld, rechter Flügel. */
export const corners = d => [d.cols.findIndex(c => c.k === 'l'), d.cols.findIndex(c => c.k === true)];
export const bent = d => d.cols.some(c => c.k);
const sum = l => l.reduce((n, c) => n + c.w, 0);
/** Außenmaße in cm: Breite, Höhe, längere Seite über Eck, beide Seiten [links, rechts] */
export function size(d) { const [l, r] = corners(d), sides = [l < 0 ? 0 : sum(d.cols.slice(0, l + 1)), r < 0 ? 0 : sum(d.cols.slice(r))]; return { w: sum(d.cols.slice(Math.max(0, l), r < 0 ? undefined : r + 1)), side: Math.max(...sides), sides, h: height(d) * 40 + (d.ext ? 20 : 0), d: 40 }; }
/** Leitern gibt es ganz in 40, 80, 120, 160 und 200 cm, darüber geht es mit 40er-Aufbaumodulen weiter. Dazu kommen die Sonderleitern 60 und 100 cm.
 *  Einen 20er-Aufsatz trägt deshalb nur ein Möbel mit 40 oder 80 cm Höhe. 140, 180 oder 220 cm gibt es nicht. */
export const canExt = d => !bent(d) && [1, 2].includes(height(d));
export const clone = d => JSON.parse(JSON.stringify(d));
/** Leere Bühne: Das Hologramm zeigt den Platz für das erste Modul */
export const EMPTY = () => ({ cols: [], ext: false });
export const empty = d => !d.cols.length;
export const START = () => ({ cols: [0, 1].map(() => ({ w: 80, cells: [0, 1].map(() => ({ t: 5, c: 3, m: 0 })) })), ext: false });
export function kind(d) { const k = corners(d).filter(i => i >= 0).length; if (k) return (k > 1 ? 'U-' : 'Eck') + (height(d) > 2 ? k > 1 ? 'Regal' : 'regal' : k > 1 ? 'Sideboard' : '-Sideboard'); const { w, h } = size(d), n = count(d); return !n ? 'Noch leer' : n === 1 ? 'Würfel' : h <= 40 ? 'Lowboard' : h > w ? 'Regal' : h <= 100 ? 'Sideboard' : 'Highboard'; }
export function names(d) { const s = new Set(d.cols.flatMap(c => c.cells.map(m => TYPES[m.t].many))); return s.size === 1 ? [...s][0] : 'Module'; }

export function toConfig(d) {
  const rows = height(d) + (d.ext ? 1 : 0), cell = (r, col, m, bare) => m
    ? { row: r, col, type: bare ? 'offenes-fach' : TYPES[m.t].key, color: COLORS[m.c].key, material: MATERIALS[m.m].material, ...(m.m ? { glassFinish: MATERIALS[m.m].glassFinish } : {}) }
    : { row: r, col, type: 'empty', color: 'weiss' };
  return { columns: d.cols.length, rows, columnWidths: d.cols.map(c => c.w === 80 ? 75 : 38), rowHeights: Array.from({ length: rows }, (_, r) => d.ext && r === rows - 1 ? 20 : 38),
    material: 'metal', footType: 'black-plastic',
    grid: Array.from({ length: rows }, (_, r) => d.cols.map((c, i) => d.ext && r === rows - 1 ? cell(r, i, c.cells.length === rows - 1 && c.cells.at(-1), true) : cell(r, i, c.cells[r]))) };
}
/** Eckmöbel nach euren Originalregeln: Schenkel ab dem quadratischen Eckfeld. Das Eckfeld gehört immer zur geraden Reihe, die Flügel hängen mit Eckverbindern daran.
 *  Die linke Ecke ist das Spiegelbild der rechten, für die Stückliste reicht dafür die andere Richtung. */
function toCorner(d) {
  const [l, r] = corners(d), q = d.cols, joint = (k, direction) => ({ variant: 'corner40', direction, cornerHeight: q[k].cells.length, cornerColors: q[k].cells.map(m => COLORS[m.c].key) }), arm = l => l.map(c => ({ width: c.w === 80 ? 75 : 38, cells: c.cells.map(m => ({ type: TYPES[m.t].key, color: COLORS[m.c].key, material: MATERIALS[m.m].material, ...(m.m ? { glassFinish: MATERIALS[m.m].glassFinish } : {}) })) }));
  return { layout: 'corner', version: 2, material: 'metal', footType: 'black-plastic',
    runs: [...(l < 0 ? [] : [q.slice(0, l)]), q.slice(l + 1, r < 0 ? undefined : r), ...(r < 0 ? [] : [q.slice(r + 1)])].map(c => ({ columns: arm(c) })),
    joints: [...(l < 0 ? [] : [joint(l, 'left')]), ...(r < 0 ? [] : [joint(r, 'right')])] };
}
export const bom = d => { if (empty(d)) return { items: [], totalPrice: 0 }; if (d.ext && !canExt(d)) throw new TypeError('Einen 20er-Aufsatz gibt es nur auf 40 und 80 cm Höhe'); return bent(d) ? calculateCornerBom(toCorner(d)) : calculateReferenceBom(toConfig(d)); };
export const valid = d => { try { bom(d); return true; } catch { return false; } };

/** Kurzcode aus Buchstaben und Ziffern, passt in jeden Link */
export const encode = d => d.cols.map(c => (c.k === 'l' ? 'D' : c.k ? 'C' : c.w === 80 ? 'A' : 'B') + c.cells.map(m => m.t.toString(16) + m.c + m.m).join('')).join('') + (d.ext ? 'X' : '');
export function decode(s) {
  try {
    s = String(s).trim().replace(/^.*#/, '').replace(/^m-/, '');
    const cols = [];
    if (!/^([ABCD]([1-9a-d][0-6][0-3])+)+X?$/.test(s)) return null;
    for (const [, w, body] of s.matchAll(/([ABCD])([0-9a-d]+)/g)) cols.push({ w: w === 'A' ? 80 : 40, ...(w === 'C' ? { k: true } : w === 'D' ? { k: 'l' } : {}), cells: body.match(/.{3}/g).map(q => ({ t: parseInt(q[0], 16), c: +q[1], m: +q[2] })) });
    const d = { cols, ext: false }; d.ext = s.endsWith('X') && canExt(d); // ältere Links mit 140 cm und mehr öffnen ohne Aufsatz
    if (cols.length > MAX_COLS || height(d) > MAX_ROWS) return null;
    const [l, r] = corners(d); if (cols.filter(c => c.k).length !== (l >= 0) + (r >= 0) || r >= 0 && l > r || cols.some(c => c.k && c.cells.some(m => m.t !== 4 || m.m))) return null;
    bom(d); return d;
  } catch { return null; }
}
