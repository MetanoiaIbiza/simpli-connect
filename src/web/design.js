// Entwurf: Datenmodell, Regeln, Preis. Die Preisrechnung ist unverändert euer Original (src/domain).
import { calculateReferenceBom } from '../domain/reference-bom.mjs';

export const COLORS = [
  { key: 'weiss', name: 'Weiß', hex: '#f4f4ef' }, { key: 'grau', name: 'Schwarzgrau', hex: '#2b2c2f' }, { key: 'blau', name: 'Blau', hex: '#2b4bd0' },
  { key: 'gelb', name: 'Gelb', hex: '#eac443' }, { key: 'gruen', name: 'Grün', hex: '#3f8757' }, { key: 'orange', name: 'Orange', hex: '#e08237' }, { key: 'rot', name: 'Rot', hex: '#c93f34' },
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
  { key: 'mit-tueren', name: 'Türen', many: 'Türen' }, { key: 'mit-tuere-links', name: 'Tür links', many: 'Türen' }, { key: 'mit-tuere-rechts', name: 'Tür rechts', many: 'Türen' }];
export const hasFront = t => t >= 5;
const LIST = { metal: { 80: [4, 6, 5, 7, 9, 8], 40: [4, 10, 11] }, glass: { 80: [4, 2, 3, 1], 40: [4, 2] } }; // ohne-rueckwand gibt es nur in 80
export const carouselTypes = (w, m) => LIST[m ? 'glass' : 'metal'][w];
export const MAX_COLS = 12, MAX_ROWS = 10;
export const count = d => d.cols.reduce((n, c) => n + c.cells.length, 0) ;
export const height = d => Math.max(0, ...d.cols.map(c => c.cells.length));
export const size = d => ({ w: d.cols.reduce((n, c) => n + c.w, 0), h: height(d) * 40 + (d.ext ? 20 : 0), d: 40 });
export const clone = d => JSON.parse(JSON.stringify(d));
export const START = () => ({ cols: [0, 1].map(() => ({ w: 80, cells: [0, 1].map(() => ({ t: 5, c: 3, m: 0 })) })), ext: false });
export function kind(d) { const { w, h } = size(d), n = count(d); return n === 1 ? 'Würfel' : h <= 40 ? 'Lowboard' : h > w ? 'Regal' : h <= 100 ? 'Sideboard' : 'Highboard'; }
export function names(d) { const s = new Set(d.cols.flatMap(c => c.cells.map(m => TYPES[m.t].many))); return s.size === 1 ? [...s][0] : 'Module'; }

export function toConfig(d) {
  const rows = height(d) + (d.ext ? 1 : 0), cell = (r, col, m, bare) => m
    ? { row: r, col, type: bare ? 'offenes-fach' : TYPES[m.t].key, color: COLORS[m.c].key, material: MATERIALS[m.m].material, ...(m.m ? { glassFinish: MATERIALS[m.m].glassFinish } : {}) }
    : { row: r, col, type: 'empty', color: 'weiss' };
  return { columns: d.cols.length, rows, columnWidths: d.cols.map(c => c.w === 80 ? 75 : 38), rowHeights: Array.from({ length: rows }, (_, r) => d.ext && r === rows - 1 ? 20 : 38),
    material: 'metal', footType: 'black-plastic',
    grid: Array.from({ length: rows }, (_, r) => d.cols.map((c, i) => d.ext && r === rows - 1 ? cell(r, i, c.cells.length === rows - 1 && c.cells.at(-1), true) : cell(r, i, c.cells[r]))) };
}
export const bom = d => calculateReferenceBom(toConfig(d));

/** Kurzcode aus Buchstaben und Ziffern, passt in jeden Link */
export const encode = d => d.cols.map(c => (c.w === 80 ? 'A' : 'B') + c.cells.map(m => m.t.toString(16) + m.c + m.m).join('')).join('') + (d.ext ? 'X' : '');
export function decode(s) {
  try {
    s = String(s).trim().replace(/^.*#/, '').replace(/^m-/, '');
    const ext = s.endsWith('X'), cols = [];
    if (!/^([AB]([1-9ab][0-6][0-3])+)+X?$/.test(s)) return null;
    for (const [, w, body] of s.matchAll(/([AB])([0-9a-b]+)/g)) cols.push({ w: w === 'A' ? 80 : 40, cells: body.match(/.{3}/g).map(q => ({ t: parseInt(q[0], 16), c: +q[1], m: +q[2] })) });
    const d = { cols, ext };
    if (cols.length > MAX_COLS || height(d) + ext > MAX_ROWS) return null;
    bom(d); return d;
  } catch { return null; }
}
